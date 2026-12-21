import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { v4 as uuidv4 } from 'uuid';
import { INTERNAL_ROLES, RoleCode } from '../../common/constants/roles.enum';
import { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { DatabaseService } from '../database/database.service';
import { SupabaseService } from '../supabase/supabase.service';

const MIME_BY_EXTENSION: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

const CONTENT_TYPE_BY_EXTENSION: Record<string, string> = {
  ...MIME_BY_EXTENSION,
};

interface FolderPolicy {
  visibility: 'public' | 'private';
  uploadRoles: readonly RoleCode[];
  readRoles: readonly RoleCode[];
}

const ADMIN_AND_STAFF: readonly RoleCode[] = INTERNAL_ROLES;

const FOLDER_POLICIES: Record<string, FolderPolicy> = {
  products: {
    visibility: 'public',
    uploadRoles: [
      RoleCode.SUPER_ADMIN,
      RoleCode.ADMIN,
      RoleCode.MERCHANDISER,
      RoleCode.PROCUREMENT_MANAGER,
    ],
    readRoles: [RoleCode.BUYER, ...ADMIN_AND_STAFF],
  },
  cms: {
    visibility: 'public',
    uploadRoles: [RoleCode.SUPER_ADMIN, RoleCode.ADMIN],
    readRoles: [RoleCode.BUYER, ...ADMIN_AND_STAFF],
  },
  general: {
    visibility: 'private',
    uploadRoles: [RoleCode.BUYER, ...ADMIN_AND_STAFF],
    readRoles: [RoleCode.BUYER, ...ADMIN_AND_STAFF],
  },
  rfqs: {
    visibility: 'private',
    uploadRoles: [
      RoleCode.BUYER,
      RoleCode.SUPER_ADMIN,
      RoleCode.ADMIN,
      RoleCode.SALES_MANAGER,
      RoleCode.PROCUREMENT_MANAGER,
      RoleCode.MERCHANDISER,
    ],
    readRoles: [
      RoleCode.BUYER,
      RoleCode.SUPER_ADMIN,
      RoleCode.ADMIN,
      RoleCode.SALES_MANAGER,
      RoleCode.PROCUREMENT_MANAGER,
      RoleCode.MERCHANDISER,
    ],
  },
  'custom-sourcing': {
    visibility: 'private',
    uploadRoles: [
      RoleCode.BUYER,
      RoleCode.SUPER_ADMIN,
      RoleCode.ADMIN,
      RoleCode.SALES_MANAGER,
      RoleCode.PROCUREMENT_MANAGER,
      RoleCode.MERCHANDISER,
    ],
    readRoles: [
      RoleCode.BUYER,
      RoleCode.SUPER_ADMIN,
      RoleCode.ADMIN,
      RoleCode.SALES_MANAGER,
      RoleCode.PROCUREMENT_MANAGER,
      RoleCode.MERCHANDISER,
    ],
  },
  quotations: {
    visibility: 'private',
    uploadRoles: [
      RoleCode.SUPER_ADMIN,
      RoleCode.ADMIN,
      RoleCode.SALES_MANAGER,
      RoleCode.PROCUREMENT_MANAGER,
    ],
    readRoles: [
      RoleCode.BUYER,
      RoleCode.SUPER_ADMIN,
      RoleCode.ADMIN,
      RoleCode.SALES_MANAGER,
      RoleCode.PROCUREMENT_MANAGER,
    ],
  },
  orders: {
    visibility: 'private',
    uploadRoles: [
      RoleCode.SUPER_ADMIN,
      RoleCode.ADMIN,
      RoleCode.SALES_MANAGER,
      RoleCode.MERCHANDISER,
      RoleCode.QC_STAFF,
      RoleCode.LOGISTICS_STAFF,
    ],
    readRoles: [
      RoleCode.BUYER,
      RoleCode.SUPER_ADMIN,
      RoleCode.ADMIN,
      RoleCode.SALES_MANAGER,
      RoleCode.MERCHANDISER,
      RoleCode.QC_STAFF,
      RoleCode.LOGISTICS_STAFF,
    ],
  },
  inspections: {
    visibility: 'private',
    uploadRoles: [
      RoleCode.SUPER_ADMIN,
      RoleCode.ADMIN,
      RoleCode.QC_STAFF,
      RoleCode.MERCHANDISER,
    ],
    readRoles: [
      RoleCode.SUPER_ADMIN,
      RoleCode.ADMIN,
      RoleCode.QC_STAFF,
      RoleCode.MERCHANDISER,
    ],
  },
  suppliers: {
    visibility: 'private',
    uploadRoles: [
      RoleCode.SUPER_ADMIN,
      RoleCode.ADMIN,
      RoleCode.PROCUREMENT_MANAGER,
      RoleCode.MERCHANDISER,
    ],
    readRoles: [
      RoleCode.SUPER_ADMIN,
      RoleCode.ADMIN,
      RoleCode.PROCUREMENT_MANAGER,
      RoleCode.MERCHANDISER,
    ],
  },
};

export const SIGNED_URL_TTL_SECONDS = 900;

export function getMaxUploadBytes(): number {
  const maxMb = Number(process.env.MAX_FILE_SIZE_MB);
  const validMb = Number.isFinite(maxMb) && maxMb > 0 ? maxMb : 15;
  return validMb * 1024 * 1024;
}

export interface StoredFileResult {
  driver: 'supabase' | 'local';
  visibility: 'public' | 'private';
  bucket?: string;
  key: string;
  url: string;
  signedUrl?: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
}

/**
 * Unified file upload adapter: validates file types, magic bytes & sizes (BRD §8.2 & §22),
 * enforces folder RBAC, separates public assets from private procurement documents,
 * and falls back safely to local disk when Supabase keys are omitted.
 */
@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly maxBytes: number;
  private readonly localDir: string;
  private readonly ensuredBuckets = new Set<string>();

  constructor(
    private readonly supabase: SupabaseService,
    private readonly config: ConfigService,
    @Optional() @Inject(DatabaseService) private readonly db?: DatabaseService,
  ) {
    const maxMb = Number(this.config.get('MAX_FILE_SIZE_MB', 15));
    this.maxBytes = (Number.isFinite(maxMb) && maxMb > 0 ? maxMb : 15) * 1024 * 1024;
    this.localDir = path.resolve(process.cwd(), this.config.get('LOCAL_UPLOAD_DIR', './uploads'));
  }

  private matchesMagicSignature(ext: string, buffer?: Buffer): boolean {
    if (!buffer || buffer.length < 4) return false;

    switch (ext) {
      case '.pdf':
        return buffer.subarray(0, 5).toString('ascii') === '%PDF-';
      case '.png':
        return (
          buffer.length >= 8 &&
          buffer[0] === 0x89 &&
          buffer[1] === 0x50 &&
          buffer[2] === 0x4e &&
          buffer[3] === 0x47 &&
          buffer[4] === 0x0d &&
          buffer[5] === 0x0a &&
          buffer[6] === 0x1a &&
          buffer[7] === 0x0a
        );
      case '.jpg':
      case '.jpeg':
        return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
      case '.xlsx':
      case '.docx':
        return (
          buffer[0] === 0x50 &&
          buffer[1] === 0x4b &&
          (buffer[2] === 0x03 || buffer[2] === 0x05) &&
          (buffer[3] === 0x04 || buffer[3] === 0x06)
        );
      default:
        return false;
    }
  }

  validateFile(file: Express.Multer.File): void {
    if (!file) {
      throw new BadRequestException('File is required');
    }
    if (file.size > this.maxBytes) {
      throw new BadRequestException(
        `File exceeds maximum allowed size (${this.maxBytes / (1024 * 1024)} MB)`,
      );
    }

    const ext = path.extname(file.originalname || '').toLowerCase();
    const expectedMime = MIME_BY_EXTENSION[ext];
    if (!expectedMime || file.mimetype !== expectedMime) {
      throw new BadRequestException(
        'Unsupported or mismatched file format. Allowed formats: PDF, JPG, PNG, XLSX, DOCX',
      );
    }

    if (!this.matchesMagicSignature(ext, file.buffer)) {
      throw new BadRequestException(
        'File content signature does not match the declared file format',
      );
    }
  }

  private getFolderPolicy(folder: string): { normalizedFolder: string; policy: FolderPolicy } {
    const normalizedFolder = (folder || 'general').trim().toLowerCase();
    const policy = FOLDER_POLICIES[normalizedFolder];
    if (!policy) {
      throw new BadRequestException(`Unsupported upload folder "${folder}"`);
    }
    return { normalizedFolder, policy };
  }

  private assertCleanKey(rawKey: string): string {
    const normalized = (rawKey || '').trim().replace(/^\/+/, '');
    if (
      !normalized ||
      normalized.includes('..') ||
      normalized.includes('\\') ||
      normalized.includes('\0')
    ) {
      throw new BadRequestException('Invalid storage object key');
    }
    return normalized;
  }

  private async ensureSupabaseBucket(bucket: string, isPublic: boolean): Promise<void> {
    if (this.ensuredBuckets.has(bucket)) return;
    const client = this.supabase.getClient();
    const { data: buckets } = await client.storage.listBuckets();
    const existing = (buckets ?? []).find((b) => b.name === bucket);
    if (!existing) {
      await client.storage.createBucket(bucket, { public: isPublic });
      this.logger.log(`Created Supabase Storage bucket "${bucket}" (public=${isPublic})`);
    }
    this.ensuredBuckets.add(bucket);
  }

  private resolveLocalSafePath(visibility: 'public' | 'private', objectKey: string): string {
    const baseDir = path.resolve(this.localDir, visibility);
    const resolved = path.resolve(baseDir, objectKey);
    if (resolved !== baseDir && !resolved.startsWith(`${baseDir}${path.sep}`)) {
      throw new BadRequestException('Invalid file path');
    }
    return resolved;
  }

  async uploadFile(
    file: Express.Multer.File,
    folder = 'general',
    actor?: AuthenticatedUser,
  ): Promise<StoredFileResult> {
    this.validateFile(file);

    const { normalizedFolder, policy } = this.getFolderPolicy(folder);
    if (actor && !policy.uploadRoles.includes(actor.role)) {
      throw new ForbiddenException(
        `Role "${actor.role}" is not permitted to upload to folder "${normalizedFolder}"`,
      );
    }

    const ext = path.extname(file.originalname).toLowerCase();
    const scopedPrefix =
      policy.visibility === 'private' &&
      actor?.role === RoleCode.BUYER &&
      actor.companyId
        ? `${normalizedFolder}/${actor.companyId}`
        : normalizedFolder;
    const objectKey = `${scopedPrefix}/${uuidv4()}${ext}`;

    if (this.supabase.isConfigured()) {
      const isPublic = policy.visibility === 'public';
      const bucket = isPublic
        ? this.supabase.getPublicBucket()
        : this.supabase.getPrivateBucket();
      await this.ensureSupabaseBucket(bucket, isPublic);
      const client = this.supabase.getClient();

      const { error } = await client.storage.from(bucket).upload(objectKey, file.buffer, {
        contentType: file.mimetype,
        upsert: false,
      });

      if (error) {
        throw new BadRequestException(`Supabase upload failed: ${error.message}`);
      }

      if (isPublic) {
        const { data } = client.storage.from(bucket).getPublicUrl(objectKey);
        return {
          driver: 'supabase',
          visibility: 'public',
          bucket,
          key: objectKey,
          url: data.publicUrl,
          originalName: file.originalname,
          mimeType: file.mimetype,
          sizeBytes: file.size,
        };
      }

      const { data: signedData, error: signedError } = await client.storage
        .from(bucket)
        .createSignedUrl(objectKey, SIGNED_URL_TTL_SECONDS);
      if (signedError) {
        throw new BadRequestException(`Failed to generate signed URL: ${signedError.message}`);
      }

      const apiPrefix = this.config.get<string>('API_PREFIX', 'api/v1');
      return {
        driver: 'supabase',
        visibility: 'private',
        bucket,
        key: objectKey,
        url: `/${apiPrefix}/storage/download?key=${encodeURIComponent(objectKey)}`,
        signedUrl: signedData.signedUrl,
        originalName: file.originalname,
        mimeType: file.mimetype,
        sizeBytes: file.size,
      };
    }

    // Fallback to local filesystem when Supabase keys are not present
    const targetPath = this.resolveLocalSafePath(policy.visibility, objectKey);
    await fs.mkdir(path.dirname(targetPath), { recursive: true });
    await fs.writeFile(targetPath, file.buffer);

    const apiPrefix = this.config.get<string>('API_PREFIX', 'api/v1');
    const url =
      policy.visibility === 'public'
        ? `/${apiPrefix}/storage/public/${objectKey}`
        : `/${apiPrefix}/storage/download?key=${encodeURIComponent(objectKey)}`;

    return {
      driver: 'local',
      visibility: policy.visibility,
      key: objectKey,
      url,
      originalName: file.originalname,
      mimeType: file.mimetype,
      sizeBytes: file.size,
    };
  }

  private async assertReadAuthorized(
    objectKey: string,
    actor: AuthenticatedUser,
  ): Promise<{ normalizedFolder: string; policy: FolderPolicy }> {
    const segments = objectKey.split('/');
    const { normalizedFolder, policy } = this.getFolderPolicy(segments[0] || '');

    if (!policy.readRoles.includes(actor.role)) {
      throw new ForbiddenException('You do not have permission to access this file');
    }

    if (policy.visibility === 'private' && actor.role === RoleCode.BUYER) {
      if (!actor.companyId) {
        throw new ForbiddenException('Buyer company required');
      }

      const isOwnCompanyUpload =
        segments.length >= 3 && segments[1] === actor.companyId;

      if (isOwnCompanyUpload) {
        return { normalizedFolder, policy };
      }

      // Allow buyer access to order/quotation files explicitly marked buyer-visible
      if (this.db && (normalizedFolder === 'orders' || normalizedFolder === 'quotations')) {
        const docRes = await this.db.query(
          `SELECT d.id
           FROM documents d
           JOIN orders o ON d.entity_type = 'order' AND o.id = d.entity_id
           WHERE d.is_buyer_visible = true
             AND o.buyer_company_id = $1
             AND d.file_url LIKE $2
           LIMIT 1`,
          [actor.companyId, `%${objectKey}%`],
        );
        if ((docRes.rowCount ?? 0) > 0) {
          return { normalizedFolder, policy };
        }
      }

      throw new ForbiddenException('You do not have permission to access this private file');
    }

    return { normalizedFolder, policy };
  }

  async getSignedUrl(
    rawKey: string,
    actor: AuthenticatedUser,
  ): Promise<{ signedUrl: string; expiresInSeconds: number; visibility: 'public' | 'private' }> {
    const objectKey = this.assertCleanKey(rawKey);
    const { policy } = await this.assertReadAuthorized(objectKey, actor);

    if (this.supabase.isConfigured()) {
      const bucket =
        policy.visibility === 'public'
          ? this.supabase.getPublicBucket()
          : this.supabase.getPrivateBucket();
      const client = this.supabase.getClient();

      if (policy.visibility === 'public') {
        const { data } = client.storage.from(bucket).getPublicUrl(objectKey);
        return {
          signedUrl: data.publicUrl,
          expiresInSeconds: SIGNED_URL_TTL_SECONDS,
          visibility: 'public',
        };
      }

      const { data, error } = await client.storage
        .from(bucket)
        .createSignedUrl(objectKey, SIGNED_URL_TTL_SECONDS);
      if (error) {
        throw new NotFoundException(`Unable to create signed URL: ${error.message}`);
      }
      return {
        signedUrl: data.signedUrl,
        expiresInSeconds: SIGNED_URL_TTL_SECONDS,
        visibility: 'private',
      };
    }

    const apiPrefix = this.config.get<string>('API_PREFIX', 'api/v1');
    return {
      signedUrl:
        policy.visibility === 'public'
          ? `/${apiPrefix}/storage/public/${objectKey}`
          : `/${apiPrefix}/storage/download?key=${encodeURIComponent(objectKey)}`,
      expiresInSeconds: SIGNED_URL_TTL_SECONDS,
      visibility: policy.visibility,
    };
  }

  async readFileForDownload(
    rawKey: string,
    actor?: AuthenticatedUser,
    requirePublic = false,
  ): Promise<{ buffer: Buffer; contentType: string; filename: string; redirectUrl?: string }> {
    const objectKey = this.assertCleanKey(rawKey);
    const { policy } = requirePublic
      ? (() => {
          const folderRes = this.getFolderPolicy(objectKey.split('/')[0] || '');
          if (folderRes.policy.visibility !== 'public') {
            throw new ForbiddenException('Private files require authenticated download');
          }
          return folderRes;
        })()
      : await this.assertReadAuthorized(objectKey, actor!);

    const ext = path.extname(objectKey).toLowerCase();
    const contentType = CONTENT_TYPE_BY_EXTENSION[ext] || 'application/octet-stream';
    const filename = path.basename(objectKey);

    if (this.supabase.isConfigured()) {
      const signed = await this.getSignedUrl(
        objectKey,
        actor ?? {
          id: 'public',
          email: 'public',
          fullName: 'Public',
          role: RoleCode.BUYER,
          companyId: null,
        },
      );
      return { buffer: Buffer.alloc(0), contentType, filename, redirectUrl: signed.signedUrl };
    }

    const targetPath = this.resolveLocalSafePath(policy.visibility, objectKey);
    try {
      const buffer = await fs.readFile(targetPath);
      return { buffer, contentType, filename };
    } catch {
      throw new NotFoundException('File not found');
    }
  }
}
