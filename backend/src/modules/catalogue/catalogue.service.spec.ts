import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  ValidationPipe,
} from "@nestjs/common";
import { RoleCode } from "../../common/constants/roles.enum";
import { CatalogueService } from "./catalogue.service";
import { UpdateProductDto } from "./dto/catalogue.dto";

describe("CatalogueService (Confidentiality & PDF)", () => {
  let service: CatalogueService;
  let dbMock: { query: jest.Mock; transaction: jest.Mock };
  let cacheMock: { get: jest.Mock; set: jest.Mock; delete: jest.Mock };
  let cloudinaryMock: {
    isConfigured: jest.Mock;
    getProductImageUrls: jest.Mock;
  };

  beforeEach(() => {
    dbMock = { query: jest.fn(), transaction: jest.fn() };
    cacheMock = {
      get: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue(undefined),
      delete: jest.fn().mockResolvedValue(undefined),
    };
    cloudinaryMock = {
      isConfigured: jest.fn().mockReturnValue(true),
      getProductImageUrls: jest.fn().mockResolvedValue(new Map()),
    };
    service = new CatalogueService(
      dbMock as any,
      { log: jest.fn() } as any,
      cloudinaryMock as any,
      cacheMock as any,
    );
  });

  it("caches category trees separately for active and inactive views", async () => {
    const categoryRows = [
      { id: "root", parent_id: null, name: "Home", is_active: true },
      { id: "child", parent_id: "root", name: "Decor", is_active: true },
    ];
    const cachedCategories = [
      { ...categoryRows[0], subcategories: [categoryRows[1]] },
    ];
    dbMock.query
      .mockResolvedValueOnce({ rows: categoryRows })
      .mockResolvedValueOnce({ rows: [] });
    cacheMock.get
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(cachedCategories)
      .mockResolvedValueOnce(null);

    await expect(service.listCategories()).resolves.toEqual(cachedCategories);
    await expect(service.listCategories()).resolves.toBe(cachedCategories);
    await service.listCategories(true);

    expect(dbMock.query).toHaveBeenCalledTimes(2);
    expect(cacheMock.set).toHaveBeenCalledWith(
      "catalogue:categories:active",
      cachedCategories,
    );
    expect(dbMock.query.mock.calls[1][0]).not.toContain("WHERE is_active = true");
    expect(cacheMock.get.mock.calls.map(([key]) => key)).toEqual([
      "catalogue:categories:active",
      "catalogue:categories:active",
      "catalogue:categories:all",
    ]);
  });

  it("invalidates both category views after a successful category update", async () => {
    dbMock.query.mockResolvedValueOnce({ rowCount: 1, rows: [{ id: "category-1" }] });

    await service.updateCategory(
      "category-1",
      { isActive: false } as any,
      { id: "admin-1", role: RoleCode.ADMIN } as any,
    );

    expect(cacheMock.delete).toHaveBeenCalledWith("catalogue:categories:active");
    expect(cacheMock.delete).toHaveBeenCalledWith("catalogue:categories:all");
  });

  it("invalidates category lists after a successful category creation", async () => {
    dbMock.query
      .mockResolvedValueOnce({ rowCount: 0, rows: [] })
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: "category-1" }] });

    await service.createCategory(
      { name: "Home Decor" } as any,
      { id: "admin-1", role: RoleCode.ADMIN } as any,
    );

    expect(cacheMock.delete).toHaveBeenCalledWith("catalogue:categories:active");
    expect(cacheMock.delete).toHaveBeenCalledWith("catalogue:categories:all");
  });

  it("public product listing filters Active status and omits supplier/cost columns", async () => {
    dbMock.query
      .mockResolvedValueOnce({
        rows: [
          {
            id: "product-1",
            total_count: "1",
            images: [
              {
                id: "image-1",
                image_url: "https://example.com/image.webp",
                is_primary: true,
              },
            ],
          },
        ],
      });

    const result = await service.listPublicProducts({
      page: 1,
      limit: 20,
    } as any);

    const selectSql: string = dbMock.query.mock.calls[0][0];
    expect(selectSql).toContain("p.status = 'Active'");
    expect(selectSql).toContain("LEFT JOIN LATERAL");
    expect(selectSql).toContain("json_agg");
    expect(selectSql).toContain("COUNT(*) OVER() AS total_count");
    expect(dbMock.query).toHaveBeenCalledTimes(1);
    expect(result.total).toBe(1);
    expect(result.items[0].images).toEqual([
      {
        id: "image-1",
        image_url: "https://example.com/image.webp",
        is_primary: true,
      },
    ]);
    expect(selectSql).not.toContain("source_cost");
    expect(selectSql).not.toContain("supplier_id");
    expect(selectSql).not.toContain("supplier_reference");
    expect(selectSql).not.toContain("internal_margin");
    expect(selectSql).not.toContain("internal_remarks");
    expect(result.items[0]).not.toHaveProperty("total_count");
  });

  it("counts matching products when the requested page is empty", async () => {
    dbMock.query
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ total: "3" }] });

    const result = await service.listPublicProducts({
      page: 2,
      limit: 20,
    } as any);

    expect(result).toMatchObject({ items: [], total: 3, page: 2, limit: 20 });
    expect(dbMock.query).toHaveBeenCalledTimes(2);
  });

  it("loads admin products, images, and the total count in one query when rows exist", async () => {
    dbMock.query.mockResolvedValueOnce({
      rows: [
        {
          id: "product-1",
          images: [{ id: "image-1", image_url: "https://example.com/image.webp" }],
          total_count: "1",
        },
      ],
    });

    const result = await service.listAdminProducts({
      page: 1,
      limit: 10,
    } as any);

    const selectSql: string = dbMock.query.mock.calls[0][0];
    expect(dbMock.query).toHaveBeenCalledTimes(1);
    expect(selectSql).toContain("LEFT JOIN LATERAL");
    expect(selectSql).toContain("COUNT(*) OVER() AS total_count");
    expect(result).toMatchObject({
      total: 1,
      page: 1,
      limit: 10,
      items: [{ id: "product-1", images: [{ id: "image-1" }] }],
    });
    expect(result.items[0]).not.toHaveProperty("total_count");
  });

  it("counts admin products when the requested page has no rows", async () => {
    dbMock.query
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ total: "3" }] });

    const result = await service.listAdminProducts({
      page: 2,
      limit: 10,
    } as any);

    expect(result).toMatchObject({ items: [], total: 3, page: 2, limit: 10 });
    expect(dbMock.query).toHaveBeenCalledTimes(2);
  });

  it("requires 2-5 IDs for product comparison", async () => {
    await expect(service.comparePublicProducts(["only-one"])).rejects.toThrow(
      BadRequestException,
    );
  });

  it("returns a public product and its images from one database query", async () => {
    const product = {
      id: "product-1",
      slug: "brass-lamp",
      images: [
        {
          id: "image-1",
          image_url: "https://example.com/lamp.webp",
          is_primary: true,
        },
      ],
    };
    dbMock.query.mockResolvedValueOnce({ rowCount: 1, rows: [product] });

    await expect(service.getPublicProduct("brass-lamp")).resolves.toEqual(
      product,
    );

    expect(dbMock.query).toHaveBeenCalledTimes(1);
    expect(dbMock.query.mock.calls[0][0]).toContain("LEFT JOIN LATERAL");
  });

  it("generates a valid PDF spec sheet without supplier fields", async () => {
    dbMock.query
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [
          {
            id: "00000000-0000-4000-8000-000000000001",
            vps_sku: "VPS-HD-001",
            name: "Brass Vase",
            category_name: "Home Décor",
            material: "Solid Brass",
            finish: "Brushed",
            colour: "Gold",
            moq: 50,
            short_description: "Handcrafted brass vase",
          },
        ],
      })
      .mockResolvedValueOnce({ rows: [] });

    const pdf = await service.generatePublicSpecPdf(
      "00000000-0000-4000-8000-000000000001",
    );
    expect(pdf.filename).toBe("VPS-HD-001-spec.pdf");
    expect(pdf.buffer.subarray(0, 5).toString("utf8")).toBe("%PDF-");
  });

  it("forces Draft/Under Review on createProduct for non-admin roles even when status=Active is passed", async () => {
    const merchActor = {
      id: "u-merch",
      email: "merch@vps-sourcing.com",
      fullName: "Merchandiser",
      role: RoleCode.MERCHANDISER,
      companyId: null,
    };

    dbMock.query
      .mockResolvedValueOnce({ rowCount: 0, rows: [] }) // duplicate SKU check
      .mockResolvedValueOnce({ rows: [] }); // attachImages

    const insertedStatuses: string[] = [];
    dbMock.transaction.mockImplementation(
      async (cb: (c: any) => Promise<any>) => {
        const client = {
          query: jest.fn(async (sql: string, params: unknown[]) => {
            if (sql.includes("INSERT INTO products")) {
              insertedStatuses.push(String(params[16]));
              return {
                rows: [
                  { id: "prod-1", vps_sku: "VPS-NEW-1", status: params[16] },
                ],
              };
            }
            return { rows: [] };
          }),
        };
        return cb(client);
      },
    );

    const created = await service.createProduct(
      {
        vpsSku: "VPS-NEW-1",
        name: "Test Brass Lamp",
        categoryId: "cat-1",
        status: "Active",
      },
      merchActor,
    );

    expect(insertedStatuses[0]).toBe("Draft");
    expect(created.status).toBe("Draft");

    dbMock.query
      .mockResolvedValueOnce({ rowCount: 0, rows: [] })
      .mockResolvedValueOnce({ rows: [] });

    await service.createProduct(
      {
        vpsSku: "VPS-NEW-2",
        name: "Test Wood Tray",
        categoryId: "cat-1",
        status: "Under Review",
      },
      merchActor,
    );
    expect(insertedStatuses[1]).toBe("Under Review");
  });

  it("allows Admin to create Active products directly", async () => {
    const adminActor = {
      id: "u-admin",
      email: "admin@vps-sourcing.com",
      fullName: "Admin",
      role: RoleCode.ADMIN,
      companyId: null,
    };

    dbMock.query
      .mockResolvedValueOnce({ rowCount: 0, rows: [] })
      .mockResolvedValueOnce({ rows: [] });

    dbMock.transaction.mockImplementation(
      async (cb: (c: any) => Promise<any>) => {
        const client = {
          query: jest.fn(async (_sql: string, params: unknown[]) => ({
            rows: [{ id: "prod-2", vps_sku: "VPS-ADM-1", status: params[16] }],
          })),
        };
        return cb(client);
      },
    );

    const created = await service.createProduct(
      {
        vpsSku: "VPS-ADM-1",
        name: "Approved Product",
        categoryId: "cat-1",
        status: "Active",
      },
      adminActor,
    );
    expect(created.status).toBe("Active");
  });

  it("rejects status field on UpdateProductDto and blocks non-admin updateProductStatus", async () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });
    await expect(
      pipe.transform(
        { name: "Updated Name", status: "Active" },
        { type: "body", metatype: UpdateProductDto },
      ),
    ).rejects.toThrow(BadRequestException);

    const procActor = {
      id: "u-proc",
      email: "proc@vps-sourcing.com",
      fullName: "Procurement",
      role: RoleCode.PROCUREMENT_MANAGER,
      companyId: null,
    };
    await expect(
      service.updateProductStatus("prod-1", "Active", procActor),
    ).rejects.toThrow(ForbiddenException);
  });

  it("prevents non-admin CSV import from publishing or changing existing product status", async () => {
    const merchActor = {
      id: "u-merch",
      email: "merch@vps-sourcing.com",
      fullName: "Merchandiser",
      role: RoleCode.MERCHANDISER,
      companyId: null,
    };

    dbMock.query.mockResolvedValueOnce({
      rows: [{ id: "cat-other", slug: "other", name: "Other" }],
    });

    let capturedParams: unknown[] = [];
    dbMock.transaction.mockImplementation(
      async (cb: (c: any) => Promise<any>) => {
        const client = {
          query: jest.fn(async (_sql: string, params: unknown[]) => {
            capturedParams = params;
            return { rows: [] };
          }),
        };
        return cb(client);
      },
    );

    const csv = Buffer.from(
      "vps_sku,name,category,status\nVPS-CSV-1,Brass Tray,other,Active\n",
    );
    await service.importCsv(csv, merchActor);

    expect(capturedParams[9]).toBe("Draft");
    expect(capturedParams[12]).toBe(false);
  });

  it("links the matching public Cloudinary image to an imported product by SKU", async () => {
    dbMock.query.mockResolvedValueOnce({
      rows: [{ id: "cat-other", slug: "other", name: "Other" }],
    });
    cloudinaryMock.getProductImageUrls.mockResolvedValueOnce(
      new Map([
        [
          "VPS-CSV-IMAGE",
          "https://res.cloudinary.com/demo/image/upload/item.jpg",
        ],
      ]),
    );
    const clientQuery = jest.fn(async (sql: string) => {
      if (sql.includes("INSERT INTO products")) {
        return { rowCount: 1, rows: [{ id: "product-1" }] };
      }
      return { rowCount: 1, rows: [{ id: "image-1" }] };
    });
    dbMock.transaction.mockImplementation((cb: (client: any) => Promise<any>) =>
      cb({ query: clientQuery }),
    );

    const result = await service.importCsv(
      Buffer.from("vps_sku,name,category\nVPS-CSV-IMAGE,Brass Tray,other"),
      {
        id: "u-admin",
        email: "admin@vps-sourcing.com",
        fullName: "Admin",
        role: RoleCode.ADMIN,
        companyId: null,
      },
    );

    expect(cloudinaryMock.getProductImageUrls).toHaveBeenCalledWith([
      "VPS-CSV-IMAGE",
    ]);
    expect(clientQuery).toHaveBeenCalledWith(
      expect.stringContaining("INSERT INTO product_images"),
      [
        "product-1",
        "https://res.cloudinary.com/demo/image/upload/item.jpg",
        "Brass Tray",
      ],
    );
    expect(result).toMatchObject({
      count: 1,
      imagesLinked: 1,
      missingImageSkus: [],
      imageLookupSkipped: false,
    });
  });

  it("imports product details and reports SKUs whose Cloudinary image is missing", async () => {
    dbMock.query.mockResolvedValueOnce({
      rows: [{ id: "cat-other", slug: "other", name: "Other" }],
    });
    const clientQuery = jest.fn().mockResolvedValue({
      rowCount: 1,
      rows: [{ id: "product-2" }],
    });
    dbMock.transaction.mockImplementation((cb: (client: any) => Promise<any>) =>
      cb({ query: clientQuery }),
    );

    const result = await service.importCsv(
      Buffer.from("vps_sku,name,category\nVPS-CSV-NO-IMAGE,Brass Tray,other"),
      {
        id: "u-admin",
        email: "admin@vps-sourcing.com",
        fullName: "Admin",
        role: RoleCode.ADMIN,
        companyId: null,
      },
    );

    expect(clientQuery).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({
      count: 1,
      imagesLinked: 0,
      missingImageSkus: ["VPS-CSV-NO-IMAGE"],
      imageLookupSkipped: false,
    });
  });

  it("normalizes CSV headers, SKU, category, and status casing", async () => {
    dbMock.query.mockResolvedValueOnce({
      rows: [{ id: "cat-other", slug: "other", name: "Other" }],
    });
    const clientQuery = jest.fn().mockResolvedValue({
      rowCount: 1,
      rows: [{ id: "product-case-normalized" }],
    });
    dbMock.transaction.mockImplementation((cb: (client: any) => Promise<any>) =>
      cb({ query: clientQuery }),
    );

    await service.importCsv(
      Buffer.from(
        "VPS_SKU,NAME,CATEGORY,STATUS\nvps-case-1,Brass Tray,OTHER,aCtIvE",
      ),
      {
        id: "u-admin",
        email: "admin@vps-sourcing.com",
        fullName: "Admin",
        role: RoleCode.ADMIN,
        companyId: null,
      },
    );

    expect(cloudinaryMock.getProductImageUrls).toHaveBeenCalledWith([
      "VPS-CASE-1",
    ]);
    expect(clientQuery.mock.calls[0][1]).toEqual(
      expect.arrayContaining(["VPS-CASE-1", "Active", true]),
    );
  });

  it("imports product details and reports when Cloudinary image lookup is unavailable", async () => {
    cloudinaryMock.isConfigured.mockReturnValue(false);
    dbMock.query.mockResolvedValueOnce({
      rows: [{ id: "cat-other", slug: "other", name: "Other" }],
    });
    const clientQuery = jest.fn().mockResolvedValue({
      rowCount: 1,
      rows: [{ id: "product-3" }],
    });
    dbMock.transaction.mockImplementation((cb: (client: any) => Promise<any>) =>
      cb({ query: clientQuery }),
    );

    const result = await service.importCsv(
      Buffer.from(
        "vps_sku,name,category\nVPS-CSV-NO-CLOUDINARY,Brass Tray,other",
      ),
      {
        id: "u-admin",
        email: "admin@vps-sourcing.com",
        fullName: "Admin",
        role: RoleCode.ADMIN,
        companyId: null,
      },
    );

    expect(cloudinaryMock.getProductImageUrls).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      count: 1,
      imagesLinked: 0,
      missingImageSkus: [],
      imageLookupSkipped: true,
    });
  });

  it("escapes spreadsheet formulas in the catalogue CSV export", async () => {
    dbMock.query.mockResolvedValueOnce({
      rows: [{ vps_sku: "VPS-CSV-2", name: "+SUM(1,1)", category: "Other" }],
    });

    const csv = await service.exportCsv();

    expect(csv).toContain("'+SUM(1,1)");
  });

  it("rejects unknown status values in CSV imports before upserting", async () => {
    dbMock.query.mockResolvedValueOnce({
      rows: [{ id: "cat-other", slug: "other", name: "Other" }],
    });
    const clientQuery = jest.fn().mockResolvedValue({ rowCount: 1, rows: [] });
    dbMock.transaction.mockImplementation((cb: (client: any) => Promise<any>) =>
      cb({ query: clientQuery }),
    );

    await expect(
      service.importCsv(
        Buffer.from(
          "vps_sku,name,category,status\nVPS-CSV-3,Brass Tray,other,Published",
        ),
        {
          id: "u-admin",
          email: "admin@vps-sourcing.com",
          fullName: "Admin",
          role: RoleCode.ADMIN,
          companyId: null,
        },
      ),
    ).rejects.toThrow(BadRequestException);

    expect(clientQuery).not.toHaveBeenCalledWith(
      expect.stringContaining("INSERT INTO products"),
      expect.anything(),
    );
  });

  it("rejects CSV rows with unknown categories instead of falling back to Other", async () => {
    dbMock.query.mockResolvedValueOnce({
      rows: [{ id: "cat-other", slug: "other", name: "Other" }],
    });
    const clientQuery = jest.fn();
    dbMock.transaction.mockImplementation((cb: (client: any) => Promise<any>) =>
      cb({ query: clientQuery }),
    );

    await expect(
      service.importCsv(
        Buffer.from(
          "vps_sku,name,category\nVPS-CSV-4,Brass Tray,unknown-category",
        ),
        {
          id: "u-admin",
          email: "admin@vps-sourcing.com",
          fullName: "Admin",
          role: RoleCode.ADMIN,
          companyId: null,
        },
      ),
    ).rejects.toThrow(BadRequestException);

    expect(clientQuery).not.toHaveBeenCalled();
  });

  it("does not upsert a SKU into a different category", async () => {
    dbMock.query.mockResolvedValueOnce({
      rows: [{ id: "cat-other", slug: "other", name: "Other" }],
    });
    const clientQuery = jest.fn().mockResolvedValue({ rowCount: 0, rows: [] });
    dbMock.transaction.mockImplementation((cb: (client: any) => Promise<any>) =>
      cb({ query: clientQuery }),
    );

    await expect(
      service.importCsv(
        Buffer.from("vps_sku,name,category\nVPS-CSV-5,Brass Tray,other"),
        {
          id: "u-admin",
          email: "admin@vps-sourcing.com",
          fullName: "Admin",
          role: RoleCode.ADMIN,
          companyId: null,
        },
      ),
    ).rejects.toThrow(ConflictException);

    expect(clientQuery.mock.calls[0][0]).toContain(
      "WHERE products.category_id = EXCLUDED.category_id",
    );
  });
});
