import { afterAll, beforeAll, describe, expect, it, jest } from "@jest/globals";
import { INestApplication, ValidationPipe } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtModule, JwtService } from "@nestjs/jwt";
import { PassportModule } from "@nestjs/passport";
import { Test } from "@nestjs/testing";
import { AllExceptionsFilter } from "../../src/common/filters/http-exception.filter";
import { JwtAuthGuard } from "../../src/common/guards/jwt-auth.guard";
import { RolesGuard } from "../../src/common/guards/roles.guard";
import { RoleCode } from "../../src/common/constants/roles.enum";
import { AuditService } from "../../src/core/audit/audit.service";
import { DatabaseService } from "../../src/core/database/database.service";
import { StorageController } from "../../src/core/storage/storage.controller";
import { StorageService } from "../../src/core/storage/storage.service";
import { BuyersController } from "../../src/modules/buyers/buyers.controller";
import { BuyersService } from "../../src/modules/buyers/buyers.service";
import { OperationsController } from "../../src/modules/operations/operations.controller";
import { OperationsService } from "../../src/modules/operations/operations.service";
import { SuppliersController } from "../../src/modules/suppliers/suppliers.controller";
import { SuppliersService } from "../../src/modules/suppliers/suppliers.service";
import { CmsController } from "../../src/modules/cms/cms.controller";
import { CmsService } from "../../src/modules/cms/cms.service";
import { JwtStrategy } from "../../src/modules/auth/strategies/jwt.strategy";
import { SystemSettingsController } from "../../src/modules/system-settings/system-settings.controller";
import { SystemSettingsService } from "../../src/modules/system-settings/system-settings.service";

describe("Backend HTTP E2E", () => {
  const secret = "integration-test-secret-that-is-long-enough";
  const usersById = new Map<
    string,
    {
      id: string;
      email: string;
      full_name: string;
      company_id: string | null;
      supplier_id: string | null;
      supplier_status: string | null;
      is_active: boolean;
      is_approved: boolean;
      role_code: RoleCode;
    }
  >();
  const userIdByRole = new Map<RoleCode, string>();
  for (const role of Object.values(RoleCode)) {
    const id = `user-${role}`;
    userIdByRole.set(role, id);
    usersById.set(id, {
      id,
      email: `${role}@example.com`,
      full_name: role,
      company_id: role === RoleCode.BUYER ? "company-1" : null,
      supplier_id: role === RoleCode.SUPPLIER ? "supplier-1" : null,
      supplier_status: role === RoleCode.SUPPLIER ? "Active" : null,
      is_active: true,
      is_approved: true,
      role_code: role,
    });
  }
  usersById.set("user-buyer-other", {
    id: "user-buyer-other",
    email: "buyer-other@example.com",
    full_name: "Other Buyer",
    company_id: "company-2",
    supplier_id: null,
    supplier_status: null,
    is_active: true,
    is_approved: true,
    role_code: RoleCode.BUYER,
  });
  const contact = {
    id: "00000000-0000-4000-8000-000000000001",
    status: "New",
  };
  const audit = { log: jest.fn(async () => undefined) };
  const storage = {
    uploadFile: jest.fn(async () => ({ key: "products/sample.png" })),
  };
  const suppliers = {
    list: jest.fn(async () => ({ items: [], total: 0, page: 1, limit: 20 })),
    getPortalProfile: jest.fn(async () => ({ supplier_code: "SUP-0001" })),
    listPortalProducts: jest.fn(async () => ({
      items: [],
      total: 0,
      page: 1,
      limit: 20,
    })),
  };
  const operations = {
    listInspections: jest.fn(async () => ({
      items: [],
      total: 0,
      page: 1,
      limit: 20,
    })),
  };
  const database = {
    query: jest.fn(async (sql: string, params: unknown[] = []) => {
      if (sql.includes("FROM users u")) {
        const user = usersById.get(String(params[0]));
        return { rowCount: user ? 1 : 0, rows: user ? [user] : [] };
      }
      if (sql.includes("FROM companies") && sql.includes("WHERE id = $1")) {
        const companyId = String(params[0]);
        return {
          rowCount: 1,
          rows: [
            {
              id: companyId,
              company_name:
                companyId === "company-1"
                  ? "Buyer Company"
                  : "Other Buyer Company",
              business_type: null,
              country: "US",
              website: null,
              address: null,
              product_interest: null,
              is_active: true,
              created_at: new Date("2026-01-01T00:00:00.000Z"),
              updated_at: new Date("2026-01-01T00:00:00.000Z"),
            },
          ],
        };
      }
      if (sql.includes("UPDATE contact_enquiries")) {
        return { rowCount: 1, rows: [{ id: contact.id, status: params[0] }] };
      }
      if (sql.includes("UPDATE system_settings")) {
        return {
          rowCount: 1,
          rows: [{ key: params[1], value: JSON.parse(String(params[0])) }],
        };
      }
      if (sql.includes("FROM system_settings")) {
        return {
          rowCount: 1,
          rows: [{ key: "require_buyer_admin_approval", value: false }],
        };
      }
      if (sql.includes("FROM contact_enquiries") && sql.includes("COUNT(*)")) {
        return { rowCount: 1, rows: [{ total: "1" }] };
      }
      if (sql.includes("FROM contact_enquiries")) {
        return { rowCount: 1, rows: [contact] };
      }
      return { rowCount: 0, rows: [] };
    }),
  };

  let baseUrl = "";
  let app: INestApplication | undefined;
  let adminToken = "";
  let buyerToken = "";
  let otherBuyerToken = "";
  const roleTokens = new Map<RoleCode, string>();

  beforeAll(async () => {
    const config = new ConfigService({
      JWT_ACCESS_SECRET: secret,
      FRONTEND_URL: "https://vps-sourcing.com",
    });
    const moduleRef = await Test.createTestingModule({
      imports: [PassportModule, JwtModule.register({ secret })],
      controllers: [
        BuyersController,
        CmsController,
        OperationsController,
        StorageController,
        SuppliersController,
        SystemSettingsController,
      ],
      providers: [
        BuyersService,
        CmsService,
        { provide: OperationsService, useValue: operations },
        SystemSettingsService,
        { provide: SuppliersService, useValue: suppliers },
        JwtStrategy,
        JwtAuthGuard,
        RolesGuard,
        { provide: ConfigService, useValue: config },
        { provide: DatabaseService, useValue: database },
        { provide: AuditService, useValue: audit },
        { provide: StorageService, useValue: storage },
      ],
    }).compile();

    const appInstance = moduleRef.createNestApplication();
    app = appInstance;
    appInstance.setGlobalPrefix("api/v1");
    appInstance.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    appInstance.useGlobalFilters(new AllExceptionsFilter());
    appInstance.useGlobalGuards(
      appInstance.get(JwtAuthGuard),
      appInstance.get(RolesGuard),
    );
    const jwt = moduleRef.get(JwtService);
    await appInstance.listen(0);
    baseUrl = await appInstance.getUrl();
    for (const role of Object.values(RoleCode)) {
      const id = userIdByRole.get(role);
      if (!id) throw new Error(`Missing fixture user for role "${role}"`);
      roleTokens.set(role, await jwt.signAsync({ sub: id }));
    }
    adminToken = roleTokens.get(RoleCode.ADMIN) ?? "";
    buyerToken = roleTokens.get(RoleCode.BUYER) ?? "";
    otherBuyerToken = await jwt.signAsync({ sub: "user-buyer-other" });
  });

  afterAll(async () => {
    await app?.close();
  });

  it("enforces authentication, roles, and query DTO validation over HTTP", async () => {
    const anonymous = await fetch(`${baseUrl}/api/v1/cms/admin/contacts`);
    expect(anonymous.status).toBe(401);

    const buyerDenied = await fetch(`${baseUrl}/api/v1/cms/admin/contacts`, {
      headers: { authorization: `Bearer ${buyerToken}` },
    });
    expect(buyerDenied.status).toBe(403);

    const invalidFilter = await fetch(
      `${baseUrl}/api/v1/cms/admin/contacts?status=Unsupported`,
      { headers: { authorization: `Bearer ${adminToken}` } },
    );
    expect(invalidFilter.status).toBe(400);

    const list = await fetch(
      `${baseUrl}/api/v1/cms/admin/contacts?status=New&page=2&limit=5`,
      { headers: { authorization: `Bearer ${adminToken}` } },
    );
    expect(list.status).toBe(200);
    await expect(list.json()).resolves.toMatchObject({
      items: [{ id: contact.id }],
      total: 1,
      page: 2,
      limit: 5,
    });
  });

  it("validates contact updates and handles multipart uploads over HTTP", async () => {
    const invalidUpdate = await fetch(
      `${baseUrl}/api/v1/cms/admin/contacts/${contact.id}`,
      {
        method: "PATCH",
        headers: {
          authorization: `Bearer ${adminToken}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({ status: "Unsupported" }),
      },
    );
    expect(invalidUpdate.status).toBe(400);

    const validUpdate = await fetch(
      `${baseUrl}/api/v1/cms/admin/contacts/${contact.id}`,
      {
        method: "PATCH",
        headers: {
          authorization: `Bearer ${adminToken}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({ status: "Closed" }),
      },
    );
    expect(validUpdate.status).toBe(200);
    await expect(validUpdate.json()).resolves.toMatchObject({
      status: "Closed",
    });

    const boundary = "----vps-e2e-boundary";
    const multipartBody = [
      `--${boundary}`,
      'Content-Disposition: form-data; name="file"; filename="sample.png"',
      "Content-Type: image/png",
      "",
      "image bytes",
      `--${boundary}--`,
      "",
    ].join("\r\n");
    const upload = await fetch(
      `${baseUrl}/api/v1/storage/upload?folder=products`,
      {
        method: "POST",
        headers: {
          authorization: `Bearer ${adminToken}`,
          "content-type": `multipart/form-data; boundary=${boundary}`,
        },
        body: multipartBody,
      },
    );
    expect(upload.status).toBe(201);
    expect(storage.uploadFile).toHaveBeenCalledWith(
      expect.objectContaining({
        originalname: "sample.png",
        mimetype: "image/png",
      }),
      "products",
      expect.objectContaining({
        id: userIdByRole.get(RoleCode.ADMIN),
        role: RoleCode.ADMIN,
      }),
    );
  });

  it("serves the corrected robots.txt path without authentication", async () => {
    const response = await fetch(`${baseUrl}/api/v1/cms/robots.txt`);
    expect(response.status).toBe(200);
    await expect(response.text()).resolves.toContain("Disallow: /crm/");

    const supplierToken = roleTokens.get(RoleCode.SUPPLIER);
    const supplierResponse = await fetch(`${baseUrl}/api/v1/cms/robots.txt`, {
      headers: { authorization: `Bearer ${supplierToken}` },
    });
    expect(supplierResponse.status).toBe(200);
  });

  it("enforces representative route permissions for all nine platform roles", async () => {
    const roleCases = [
      {
        path: "/api/v1/system-settings",
        allowed: [RoleCode.SUPER_ADMIN, RoleCode.ADMIN],
      },
      {
        path: "/api/v1/suppliers",
        allowed: [
          RoleCode.SUPER_ADMIN,
          RoleCode.ADMIN,
          RoleCode.PROCUREMENT_MANAGER,
          RoleCode.MERCHANDISER,
        ],
      },
      {
        path: "/api/v1/suppliers/me/profile",
        allowed: [RoleCode.SUPPLIER],
      },
      {
        path: "/api/v1/suppliers/me/products?page=1&limit=10",
        allowed: [RoleCode.SUPPLIER],
      },
      {
        path: "/api/v1/operations/inspections",
        allowed: [
          RoleCode.SUPER_ADMIN,
          RoleCode.ADMIN,
          RoleCode.QC_STAFF,
          RoleCode.MERCHANDISER,
        ],
      },
      {
        path: "/api/v1/buyers/me/profile",
        allowed: [RoleCode.BUYER],
      },
    ];

    for (const role of Object.values(RoleCode)) {
      const token = roleTokens.get(role);
      expect(token).toBeDefined();
      for (const route of roleCases) {
        const response = await fetch(`${baseUrl}${route.path}`, {
          headers: { authorization: `Bearer ${token}` },
        });
        expect(response.status).toBe(route.allowed.includes(role) ? 200 : 403);
      }
    }
  });

  it("scopes buyer self-service profiles to the authenticated buyer company", async () => {
    const ownProfile = await fetch(`${baseUrl}/api/v1/buyers/me/profile`, {
      headers: { authorization: `Bearer ${buyerToken}` },
    });
    expect(ownProfile.status).toBe(200);
    await expect(ownProfile.json()).resolves.toMatchObject({
      id: "company-1",
      company_name: "Buyer Company",
    });

    const otherProfile = await fetch(`${baseUrl}/api/v1/buyers/me/profile`, {
      headers: { authorization: `Bearer ${otherBuyerToken}` },
    });
    expect(otherProfile.status).toBe(200);
    await expect(otherProfile.json()).resolves.toMatchObject({
      id: "company-2",
      company_name: "Other Buyer Company",
    });

    const companyQueries = database.query.mock.calls.filter(
      ([sql]) => typeof sql === "string" && sql.includes("FROM companies"),
    );
    expect(companyQueries.map(([, params]) => params)).toEqual([
      ["company-1"],
      ["company-2"],
    ]);
    expect(
      companyQueries.every(([sql]) => !String(sql).includes("internal_notes")),
    ).toBe(true);
  });

  it("exposes system settings only to authorized internal users", async () => {
    const denied = await fetch(`${baseUrl}/api/v1/system-settings`, {
      headers: { authorization: `Bearer ${buyerToken}` },
    });
    expect(denied.status).toBe(403);

    const allowed = await fetch(`${baseUrl}/api/v1/system-settings`, {
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(allowed.status).toBe(200);
    await expect(allowed.json()).resolves.toMatchObject([
      { key: "require_buyer_admin_approval", value: false },
    ]);

    const updated = await fetch(
      `${baseUrl}/api/v1/system-settings/require_buyer_admin_approval`,
      {
        method: "PATCH",
        headers: {
          authorization: `Bearer ${adminToken}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({ value: true }),
      },
    );
    expect(updated.status).toBe(200);
    await expect(updated.json()).resolves.toMatchObject({
      key: "require_buyer_admin_approval",
      value: true,
    });
  });
});
