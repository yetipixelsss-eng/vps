import { BadGatewayException, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v2 as cloudinary } from 'cloudinary';
import type { UploadApiResponse } from 'cloudinary';

export type CloudinaryResourceType = 'image' | 'raw';
export type CloudinaryVisibility = 'public' | 'private';

function getCloudinaryErrorMessage(error: unknown): string {
  if (typeof error !== 'object' || error === null) return String(error);
  if (
    'error' in error &&
    typeof error.error === 'object' &&
    error.error !== null &&
    'message' in error.error &&
    typeof error.error.message === 'string'
  ) {
    return error.error.message;
  }
  return 'message' in error && typeof error.message === 'string'
    ? error.message
    : 'Unknown Cloudinary error';
}

@Injectable()
export class CloudinaryService {
  private readonly logger = new Logger(CloudinaryService.name);
  private readonly configured: boolean;

  constructor(private readonly config: ConfigService) {
    const cloudName = this.config.get<string>('CLOUDINARY_CLOUD_NAME')?.trim();
    const apiKey = this.config.get<string>('CLOUDINARY_API_KEY')?.trim();
    const apiSecret = this.config.get<string>('CLOUDINARY_API_SECRET')?.trim();

    this.configured = Boolean(cloudName && apiKey && apiSecret);
    if (this.configured) {
      cloudinary.config({
        cloud_name: cloudName,
        api_key: apiKey,
        api_secret: apiSecret,
        secure: true,
      });
    } else {
      this.logger.warn('Cloudinary is not configured; local file storage is active.');
    }
  }

  isConfigured(): boolean {
    return this.configured;
  }

  async getProductImageUrls(skus: string[]): Promise<Map<string, string>> {
    if (!this.configured) {
      throw new ServiceUnavailableException('Cloudinary storage is not configured');
    }

    const requestedSkus = new Set(skus.map((sku) => sku.trim().toUpperCase()));
    const imageUrls = new Map<string, string>();
    const duplicateSkus = new Set<string>();
    if (requestedSkus.size === 0) return imageUrls;

    try {
      let nextCursor: string | undefined;
      do {
        const response = await cloudinary.api.resources_by_asset_folder(
          'products',
          {
            resource_type: 'image',
            type: 'upload',
            max_results: 500,
            ...(nextCursor ? { next_cursor: nextCursor } : {}),
          },
        );

        for (const result of response.resources ?? []) {
          const resource: unknown = result;
          if (
            typeof resource !== 'object' ||
            resource === null ||
            !('display_name' in resource) ||
            typeof resource.display_name !== 'string'
          ) {
            continue;
          }

          const sku = resource.display_name.trim().toUpperCase();
          if (!requestedSkus.has(sku)) continue;
          if (imageUrls.has(sku)) {
            duplicateSkus.add(sku);
            continue;
          }
          if (
            !('resource_type' in resource) ||
            resource.resource_type !== 'image' ||
            !('type' in resource) ||
            resource.type !== 'upload' ||
            !('secure_url' in resource) ||
            typeof resource.secure_url !== 'string' ||
            !resource.secure_url.startsWith('https://')
          ) {
            throw new BadGatewayException(
              'Cloudinary returned invalid product image details',
            );
          }

          imageUrls.set(sku, resource.secure_url);
        }

        nextCursor = response.next_cursor;
      } while (nextCursor);

      if (duplicateSkus.size > 0) {
        throw new BadGatewayException(
          'Multiple Cloudinary product images have the same SKU display name',
        );
      }

      return imageUrls;
    } catch (error) {
      if (error instanceof BadGatewayException) {
        throw error;
      }
      this.logger.error('Cloudinary product image lookup failed', getCloudinaryErrorMessage(error));
      throw new BadGatewayException('Cloudinary product image lookup failed');
    }
  }

  async uploadBuffer(
    buffer: Buffer,
    publicId: string,
    resourceType: CloudinaryResourceType,
    visibility: CloudinaryVisibility,
  ): Promise<UploadApiResponse> {
    if (!this.configured) {
      throw new ServiceUnavailableException('Cloudinary storage is not configured');
    }

    return new Promise<UploadApiResponse>((resolve, reject) => {
      const upload = cloudinary.uploader.upload_stream(
        {
          public_id: publicId,
          resource_type: resourceType,
          type: visibility === 'private' ? 'authenticated' : 'upload',
          overwrite: false,
          unique_filename: false,
          use_filename: false,
        },
        (error, result) => {
          if (error) {
            this.logger.error(
              'Cloudinary upload failed',
              error instanceof Error ? error.message : String(error),
            );
            reject(new BadGatewayException('Cloudinary file upload failed'));
            return;
          }
          if (!result) {
            reject(new BadGatewayException('Cloudinary returned no upload result'));
            return;
          }
          resolve(result);
        },
      );
      upload.end(buffer);
    });
  }

  publicUrl(
    publicId: string,
    resourceType: CloudinaryResourceType,
    format: string,
  ): string {
    if (!this.configured) {
      throw new ServiceUnavailableException('Cloudinary storage is not configured');
    }
    return cloudinary.url(publicId, {
      secure: true,
      resource_type: resourceType,
      type: 'upload',
      ...(resourceType === 'image' ? { format } : {}),
    });
  }

  privateDownloadUrl(
    publicId: string,
    format: string,
    resourceType: CloudinaryResourceType,
    expiresInSeconds: number,
  ): string {
    if (!this.configured) {
      throw new ServiceUnavailableException('Cloudinary storage is not configured');
    }
    return cloudinary.utils.private_download_url(publicId, format, {
      resource_type: resourceType,
      type: 'authenticated',
      expires_at: Math.floor(Date.now() / 1000) + expiresInSeconds,
      attachment: true,
    });
  }
}
