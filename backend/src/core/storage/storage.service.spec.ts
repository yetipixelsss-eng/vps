import { BadRequestException, ForbiddenException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { RoleCode } from "../../common/constants/roles.enum";
import { StorageService } from "./storage.service";

const VALID_PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00,
]);
const VALID_JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const VALID_WEBP = Buffer.from("RIFF\x00\x00\x00\x00WEBPVP8 ");
const VALID_ZIP = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]);

describe("StorageService", () => {
  let service: StorageService;
  let tempUploadDir: string;

  beforeEach(async () => {
    tempUploadDir = await fs.mkdtemp(
      path.join(os.tmpdir(), "vps-storage-test-"),
    );
    service = new StorageService(
      { isConfigured: () => false } as any,
      new ConfigService({
        MAX_FILE_SIZE_MB: 5,
        LOCAL_UPLOAD_DIR: tempUploadDir,
      }),
    );
  });

  afterEach(async () => {
    await fs.rm(tempUploadDir, { recursive: true, force: true });
  });

  it("accepts allowed PDF, PNG, JPG, WebP, and XLSX files with valid magic signatures", () => {
    expect(() =>
      service.validateFile({
        originalname: "spec.pdf",
        mimetype: "application/pdf",
        size: 1024,
        buffer: Buffer.from("%PDF-1.4"),
      } as Express.Multer.File),
    ).not.toThrow();

    expect(() =>
      service.validateFile({
        originalname: "photo.png",
        mimetype: "image/png",
        size: 1024,
        buffer: VALID_PNG,
      } as Express.Multer.File),
    ).not.toThrow();

    expect(() =>
      service.validateFile({
        originalname: "photo.jpg",
        mimetype: "image/jpeg",
        size: 1024,
        buffer: VALID_JPG,
      } as Express.Multer.File),
    ).not.toThrow();

    expect(() =>
      service.validateFile({
        originalname: "photo.webp",
        mimetype: "image/webp",
        size: 1024,
        buffer: VALID_WEBP,
      } as Express.Multer.File),
    ).not.toThrow();

    expect(() =>
      service.validateFile({
        originalname: "sheet.xlsx",
        mimetype:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        size: 1024,
        buffer: VALID_ZIP,
      } as Express.Multer.File),
    ).not.toThrow();
  });

  it("rejects disallowed executables, mismatched MIME/extensions, and spoofed magic bytes", () => {
    expect(() =>
      service.validateFile({
        originalname: "malware.exe",
        mimetype: "application/x-msdownload",
        size: 1024,
        buffer: Buffer.from("MZ\x00\x00"),
      } as Express.Multer.File),
    ).toThrow(BadRequestException);

    // Mismatched extension vs mimetype
    expect(() =>
      service.validateFile({
        originalname: "fake.pdf",
        mimetype: "image/png",
        size: 1024,
        buffer: VALID_PNG,
      } as Express.Multer.File),
    ).toThrow(BadRequestException);

    // Spoofed magic bytes claiming PNG
    expect(() =>
      service.validateFile({
        originalname: "spoof.png",
        mimetype: "image/png",
        size: 1024,
        buffer: Buffer.from("MZ-not-a-png"),
      } as Express.Multer.File),
    ).toThrow(BadRequestException);
  });

  it("rejects files exceeding max size", () => {
    expect(() =>
      service.validateFile({
        originalname: "large.png",
        mimetype: "image/png",
        size: 6 * 1024 * 1024,
        buffer: VALID_PNG,
      } as Express.Multer.File),
    ).toThrow(BadRequestException);
  });

  it("enforces folder RBAC and blocks unsupported folders", async () => {
    const buyer = {
      id: "b-1",
      email: "buyer@test.com",
      fullName: "Buyer",
      role: RoleCode.BUYER,
      companyId: "comp-a",
    };
    const validFile = {
      originalname: "rfq.pdf",
      mimetype: "application/pdf",
      size: 128,
      buffer: Buffer.from("%PDF-1.4\n"),
    } as Express.Multer.File;

    await expect(
      service.uploadFile(validFile, "products", buyer),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      service.uploadFile(validFile, "suppliers", buyer),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      service.uploadFile(validFile, "../etc", buyer),
    ).rejects.toThrow(BadRequestException);
  });

  it("rejects document formats in public image folders", async () => {
    const admin = {
      id: "admin-1",
      email: "admin@test.com",
      fullName: "Admin",
      role: RoleCode.ADMIN,
      companyId: null,
    };

    await expect(
      service.uploadFile(
        {
          originalname: "private.pdf",
          mimetype: "application/pdf",
          size: 128,
          buffer: Buffer.from("%PDF-1.4\n"),
        } as Express.Multer.File,
        "products",
        admin,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it("isolates buyer private uploads by companyId and serves local fallback downloads safely", async () => {
    const buyerA = {
      id: "b-a",
      email: "a@buyer.com",
      fullName: "Buyer A",
      role: RoleCode.BUYER,
      companyId: "comp-a",
    };
    const buyerB = {
      id: "b-b",
      email: "b@buyer.com",
      fullName: "Buyer B",
      role: RoleCode.BUYER,
      companyId: "comp-b",
    };

    const uploaded = await service.uploadFile(
      {
        originalname: "drawings.pdf",
        mimetype: "application/pdf",
        size: 128,
        buffer: Buffer.from("%PDF-1.4\ncontent"),
      } as Express.Multer.File,
      "rfqs",
      buyerA,
    );

    expect(uploaded.driver).toBe("local");
    expect(uploaded.visibility).toBe("private");
    expect(uploaded.key.startsWith("rfqs/comp-a/")).toBe(true);
    expect(uploaded.url).toContain("/storage/download?key=");

    const downloaded = await service.readFileForDownload(
      uploaded.key,
      buyerA,
      false,
    );
    expect(downloaded.buffer.toString("utf8")).toContain("%PDF-1.4");

    // Cross-tenant buyer download must be blocked
    await expect(
      service.readFileForDownload(uploaded.key, buyerB, false),
    ).rejects.toThrow(ForbiddenException);
    // Unauthenticated public route must block private folders
    await expect(
      service.readFileForDownload(uploaded.key, undefined, true),
    ).rejects.toThrow(ForbiddenException);
    // Path traversal blocked
    await expect(
      service.readFileForDownload(
        "rfqs/comp-a/../../secret.txt",
        buyerA,
        false,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it("routes public photos and private documents to Cloudinary with protected downloads", async () => {
    const cloudinaryMock = {
      isConfigured: jest.fn().mockReturnValue(true),
      uploadBuffer: jest.fn(
        async (buffer, publicId, resourceType, visibility) => ({
          public_id: publicId,
          resource_type: resourceType,
          type: visibility === "private" ? "authenticated" : "upload",
          secure_url: `https://res.cloudinary.com/test/${resourceType}/upload/${publicId}`,
          bytes: buffer.length,
        }),
      ),
      publicUrl: jest.fn(
        (publicId) =>
          `https://res.cloudinary.com/test/image/upload/${publicId}`,
      ),
      privateDownloadUrl: jest.fn(
        (publicId) =>
          `https://api.cloudinary.com/download?public_id=${publicId}&expires_at=123`,
      ),
    };

    const cloudinaryStorage = new StorageService(
      cloudinaryMock as any,
      new ConfigService({ MAX_FILE_SIZE_MB: 5 }),
    );

    const admin = {
      id: "adm-1",
      email: "admin@vps-sourcing.com",
      fullName: "Admin",
      role: RoleCode.ADMIN,
      companyId: null,
    };
    const buyer = {
      id: "b-1",
      email: "buyer@test.com",
      fullName: "Buyer",
      role: RoleCode.BUYER,
      companyId: "comp-1",
    };

    const pubRes = await cloudinaryStorage.uploadFile(
      {
        originalname: "vase.png",
        mimetype: "image/png",
        size: 100,
        buffer: VALID_PNG,
      } as Express.Multer.File,
      "products",
      admin,
    );
    expect(pubRes.driver).toBe("cloudinary");
    expect(pubRes.visibility).toBe("public");
    expect(pubRes.url).toContain(
      "https://res.cloudinary.com/test/image/upload/products/",
    );
    expect(cloudinaryMock.uploadBuffer).toHaveBeenLastCalledWith(
      expect.any(Buffer),
      expect.stringMatching(/^products\//),
      "image",
      "public",
    );

    const privRes = await cloudinaryStorage.uploadFile(
      {
        originalname: "rfq.pdf",
        mimetype: "application/pdf",
        size: 100,
        buffer: Buffer.from("%PDF-1.4\n"),
      } as Express.Multer.File,
      "rfqs",
      buyer,
    );
    expect(privRes.driver).toBe("cloudinary");
    expect(privRes.visibility).toBe("private");
    expect(privRes.signedUrl).toContain(
      "https://api.cloudinary.com/download?public_id=rfqs/comp-1/",
    );
    expect(cloudinaryMock.uploadBuffer).toHaveBeenLastCalledWith(
      expect.any(Buffer),
      expect.stringMatching(/^rfqs\/comp-1\/.*\.pdf$/),
      "raw",
      "private",
    );
    expect(cloudinaryMock.privateDownloadUrl).toHaveBeenLastCalledWith(
      privRes.key,
      "pdf",
      "raw",
      900,
    );
  });

  it("stores generated audit reports as private Cloudinary PDFs", async () => {
    const cloudinaryMock = {
      isConfigured: jest.fn().mockReturnValue(true),
      uploadBuffer: jest.fn(async (buffer, publicId) => ({
        public_id: publicId,
        secure_url: `https://res.cloudinary.com/test/raw/upload/${publicId}`,
        bytes: buffer.length,
      })),
      privateDownloadUrl: jest
        .fn()
        .mockReturnValue("https://cloudinary.example/private.pdf"),
    };
    const cloudinaryStorage = new StorageService(
      cloudinaryMock as any,
      new ConfigService({ MAX_FILE_SIZE_MB: 5 }),
    );

    const result = await cloudinaryStorage.storeGeneratedFile(
      Buffer.from("%PDF-1.4 report"),
      "vps-audit-report.pdf",
      "application/pdf",
      "general",
    );

    expect(result.driver).toBe("cloudinary");
    expect(result.visibility).toBe("private");
    expect(result.key).toMatch(/^general\/generated\/.*\.pdf$/);
    expect(cloudinaryMock.uploadBuffer).toHaveBeenCalledWith(
      expect.any(Buffer),
      expect.stringMatching(/^general\/generated\/.*\.pdf$/),
      "raw",
      "private",
    );
  });
});
