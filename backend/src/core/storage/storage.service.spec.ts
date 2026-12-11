import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { StorageService } from './storage.service';

describe('StorageService', () => {
  let service: StorageService;

  beforeEach(() => {
    service = new StorageService(
      { isConfigured: () => false } as any,
      new ConfigService({ MAX_FILE_SIZE_MB: 5 }),
    );
  });

  it('accepts allowed PDF and image files within size limit', () => {
    expect(() =>
      service.validateFile({
        originalname: 'spec.pdf',
        mimetype: 'application/pdf',
        size: 1024,
        buffer: Buffer.from('%PDF-1.4'),
      } as Express.Multer.File),
    ).not.toThrow();
  });

  it('rejects disallowed executables or mismatched MIME types', () => {
    expect(() =>
      service.validateFile({
        originalname: 'malware.exe',
        mimetype: 'application/x-msdownload',
        size: 1024,
        buffer: Buffer.from('MZ'),
      } as Express.Multer.File),
    ).toThrow(BadRequestException);
  });

  it('rejects files exceeding max size', () => {
    expect(() =>
      service.validateFile({
        originalname: 'large.png',
        mimetype: 'image/png',
        size: 6 * 1024 * 1024,
        buffer: Buffer.alloc(10),
      } as Express.Multer.File),
    ).toThrow(BadRequestException);
  });
});
