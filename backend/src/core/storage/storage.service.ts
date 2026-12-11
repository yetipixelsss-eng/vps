import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { v4 as uuidv4 } from 'uuid';
import { SupabaseService } from '../supabase/supabase.service';

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.jpg', '.jpeg', '.png', '.xlsx', '.docx']);
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

export interface StoredFileResult {
  driver: 'supabase' | 'local';
  bucket?: string;
  key: string;
  url: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
}

/**
 * Unified file upload adapter: validates file types/sizes (BRD §8.2 & §22),
 * stores into Supabase Storage when configured, and falls back safely to local disk.
 */
@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly maxBytes: number;
  private readonly localDir: string;
  private bucketEnsured = false;

  constructor(
    private readonly supabase: SupabaseService,
    private readonly config: ConfigService,
  ) {
    const maxMb = Number(this.config.get('MAX_FILE_SIZE_MB', 15));
    this.maxBytes = maxMb * 1024 * 1024;
    this.localDir = path.resolve(process.cwd(), this.config.get('LOCAL_UPLOAD_DIR', './uploads'));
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
    if (!ALLOWED_EXTENSIONS.has(ext) || !ALLOWED_MIME_TYPES.has(file.mimetype)) {
      throw new BadRequestException(
        'Unsupported file format. Allowed formats: PDF, JPG, PNG, XLSX, DOCX',
      );
    }
  }

  private async ensureSupabaseBucket(bucket: string): Promise<void> {
    if (this.bucketEnsured) return;
    const client = this.supabase.getClient();
    const { data: buckets } = await client.storage.listBuckets();
    const exists = (buckets ?? []).some((b) => b.name === bucket);
    if (!exists) {
      await client.storage.createBucket(bucket, { public: true });
      this.logger.log(`Created Supabase Storage bucket "${bucket}"`);
    }
    this.bucketEnsured = true;
  }

  async uploadFile(file: Express.Multer.File, folder = 'general'): Promise<StoredFileResult> {
    this.validateFile(file);
    const safeFolder = folder.replace(/[^a-zA-Z0-9_-]/g, '');
    const ext = path.extname(file.originalname).toLowerCase();
    const objectKey = `${safeFolder}/${uuidv4()}${ext}`;

    if (this.supabase.isConfigured()) {
      const bucket = this.supabase.getDefaultBucket();
      await this.ensureSupabaseBucket(bucket);
      const client = this.supabase.getClient();

      const { error } = await client.storage.from(bucket).upload(objectKey, file.buffer, {
        contentType: file.mimetype,
        upsert: false,
      });

      if (error) {
        throw new BadRequestException(`Supabase upload failed: ${error.message}`);
      }

      const { data } = client.storage.from(bucket).getPublicUrl(objectKey);
      return {
        driver: 'supabase',
        bucket,
        key: objectKey,
        url: data.publicUrl,
        originalName: file.originalname,
        mimeType: file.mimetype,
        sizeBytes: file.size,
      };
    }

    // Fallback to local filesystem when Supabase keys are not present
    const targetPath = path.join(this.localDir, objectKey);
    await fs.mkdir(path.dirname(targetPath), { recursive: true });
    await fs.writeFile(targetPath, file.buffer);

    return {
      driver: 'local',
      key: objectKey,
      url: `/uploads/${objectKey}`,
      originalName: file.originalname,
      mimeType: file.mimetype,
      sizeBytes: file.size,
    };
  }
}
