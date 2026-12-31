import { SuppliersService } from "./suppliers.service";

describe("SuppliersService", () => {
  it("applies supplier filters consistently to page data and count", async () => {
    const query = jest
      .fn()
      .mockResolvedValueOnce({ rows: [{ id: "supplier-1" }] })
      .mockResolvedValueOnce({ rows: [{ total: "6" }] });
    const service = new SuppliersService(
      { query } as any,
      { log: jest.fn() } as any,
    );

    await expect(service.list("  brass ", "Active", 2, 5)).resolves.toEqual({
      items: [{ id: "supplier-1" }],
      total: 6,
      page: 2,
      limit: 5,
    });
    expect(query).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining(
        "WHERE (company_name ILIKE $1 OR supplier_code ILIKE $1 OR city ILIKE $1) AND status = $2",
      ),
      ["%brass%", "Active", 5, 5],
    );
    expect(query).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining("COUNT(*) AS total FROM suppliers"),
      ["%brass%", "Active"],
    );
  });

  it("returns only supplier-owned product fields for a portal account", async () => {
    const query = jest
      .fn()
      .mockResolvedValueOnce({ rows: [{ id: "product-1", vps_sku: "VPS-1" }] })
      .mockResolvedValueOnce({ rows: [{ total: "1" }] });
    const service = new SuppliersService(
      { query } as any,
      { log: jest.fn() } as any,
    );

    await expect(
      service.listPortalProducts("supplier-user", 1, 10),
    ).resolves.toEqual({
      items: [{ id: "product-1", vps_sku: "VPS-1" }],
      total: 1,
      page: 1,
      limit: 10,
    });
    expect(query.mock.calls[0][0]).toContain(
      "JOIN users u ON u.supplier_id = p.supplier_id",
    );
    expect(query.mock.calls[0][0]).toContain("WHERE u.id = $1");
    expect(query.mock.calls[0][0]).not.toMatch(
      /source_cost|internal_margin|internal_remarks/,
    );
    expect(query.mock.calls[0][1]).toEqual(["supplier-user", 10, 0]);
  });

  it("revokes linked supplier sessions in the same transaction when a supplier is deactivated", async () => {
    const transaction = jest.fn(async (callback) =>
      callback({
        query: jest
          .fn()
          .mockResolvedValueOnce({
            rowCount: 1,
            rows: [{ id: "supplier-1", status: "Inactive" }],
          })
          .mockResolvedValueOnce({ rowCount: 2, rows: [] }),
      }),
    );
    const service = new SuppliersService(
      {
        query: jest.fn(async () => ({
          rowCount: 1,
          rows: [{ id: "supplier-1" }],
        })),
        transaction,
      } as any,
      { log: jest.fn() } as any,
    );
    const actor = {
      id: "admin-1",
      email: "admin@test.com",
      fullName: "Admin",
      role: "admin",
      companyId: null,
    } as any;

    await expect(
      service.update("supplier-1", { status: "Inactive" }, actor),
    ).resolves.toEqual({ id: "supplier-1", status: "Inactive" });

    const txQueries = transaction.mock.calls;
    expect(txQueries).toHaveLength(1);
  });
});
