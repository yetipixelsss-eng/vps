import { BadGatewayException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v2 as cloudinary } from 'cloudinary';
import { CloudinaryService } from './cloudinary.service';

describe('CloudinaryService', () => {
  let service: CloudinaryService;

  beforeEach(() => {
    service = new CloudinaryService(
      new ConfigService({
        CLOUDINARY_CLOUD_NAME: 'test-cloud',
        CLOUDINARY_API_KEY: 'test-key',
        CLOUDINARY_API_SECRET: 'test-secret',
      }),
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('matches image display names to SKUs across Cloudinary asset-folder pages', async () => {
    const resources = jest
      .spyOn(cloudinary.api, 'resources_by_asset_folder')
      .mockResolvedValueOnce({
        resources: [
          {
            display_name: 'vps-001',
            resource_type: 'image',
            type: 'upload',
            secure_url: 'https://res.cloudinary.com/test-cloud/image/upload/reindeer.jpg',
          },
        ],
        next_cursor: 'next-page',
      } as never)
      .mockResolvedValueOnce({
        resources: [
          {
            display_name: 'VPS-002',
            resource_type: 'image',
            type: 'upload',
            secure_url: 'https://res.cloudinary.com/test-cloud/image/upload/vanity-set.jpg',
          },
        ],
      } as never);

    await expect(
      service.getProductImageUrls(['VPS-001', 'vps-002']),
    ).resolves.toEqual(
      new Map([
        [
          'VPS-001',
          'https://res.cloudinary.com/test-cloud/image/upload/reindeer.jpg',
        ],
        [
          'VPS-002',
          'https://res.cloudinary.com/test-cloud/image/upload/vanity-set.jpg',
        ],
      ]),
    );
    expect(resources).toHaveBeenNthCalledWith(1, 'products', {
      resource_type: 'image',
      type: 'upload',
      max_results: 500,
    });
    expect(resources).toHaveBeenNthCalledWith(2, 'products', {
      resource_type: 'image',
      type: 'upload',
      max_results: 500,
      next_cursor: 'next-page',
    });
  });

  it('returns no matches when the requested SKU display name is absent', async () => {
    jest.spyOn(cloudinary.api, 'resources_by_asset_folder').mockResolvedValue({
      resources: [],
    } as never);

    await expect(service.getProductImageUrls(['VPS-001'])).resolves.toEqual(
      new Map(),
    );
  });

  it('reports Cloudinary API failures instead of treating them as missing images', async () => {
    jest.spyOn(cloudinary.api, 'resources_by_asset_folder').mockRejectedValue({
      error: { http_code: 401, message: 'Unauthorized' },
    });

    await expect(service.getProductImageUrls(['VPS-001'])).rejects.toThrow(
      BadGatewayException,
    );
  });

  it('rejects duplicate matching SKU display names instead of choosing an arbitrary image', async () => {
    jest.spyOn(cloudinary.api, 'resources_by_asset_folder').mockResolvedValue({
      resources: [
        {
          display_name: 'VPS-001',
          resource_type: 'image',
          type: 'upload',
          secure_url: 'https://res.cloudinary.com/test-cloud/image/upload/first.jpg',
        },
        {
          display_name: 'vps-001',
          resource_type: 'image',
          type: 'upload',
          secure_url: 'https://res.cloudinary.com/test-cloud/image/upload/second.jpg',
        },
      ],
    } as never);

    await expect(service.getProductImageUrls(['VPS-001'])).rejects.toThrow(
      BadGatewayException,
    );
  });
});
