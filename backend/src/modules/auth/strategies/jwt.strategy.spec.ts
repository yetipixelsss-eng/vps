import { describe, expect, it, jest } from "@jest/globals";
import { UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { RoleCode } from "../../../common/constants/roles.enum";
import { JwtStrategy } from "./jwt.strategy";

describe("JwtStrategy", () => {
  it("loads the current active user from the database", async () => {
    const query = jest.fn(async () => ({
      rows: [
        {
          id: "user-1",
          email: "buyer@example.com",
          full_name: "Buyer",
          company_id: "company-1",
          supplier_id: null,
          supplier_status: null,
          is_active: true,
          is_approved: true,
          role_code: RoleCode.BUYER,
        },
      ],
    }));
    const strategy = new JwtStrategy(
      new ConfigService({ JWT_ACCESS_SECRET: "test-secret" }),
      { query } as any,
    );

    await expect(
      strategy.validate({
        sub: "user-1",
        email: "buyer@example.com",
        role: RoleCode.BUYER,
      }),
    ).resolves.toEqual({
      id: "user-1",
      email: "buyer@example.com",
      fullName: "Buyer",
      role: RoleCode.BUYER,
      companyId: "company-1",
    });
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining("WHERE u.id = $1"),
      ["user-1"],
    );
  });

  it("rejects inactive or unapproved users", async () => {
    const strategy = new JwtStrategy(
      new ConfigService({ JWT_ACCESS_SECRET: "test-secret" }),
      {
        query: jest.fn(async () => ({
          rows: [
            {
              id: "user-1",
              email: "buyer@example.com",
              full_name: "Buyer",
              company_id: "company-1",
              supplier_id: null,
              supplier_status: null,
              is_active: false,
              is_approved: true,
              role_code: RoleCode.BUYER,
            },
          ],
        })),
      } as any,
    );

    await expect(
      strategy.validate({
        sub: "user-1",
        email: "buyer@example.com",
        role: RoleCode.BUYER,
      }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it("rejects supplier users linked to inactive supplier records", async () => {
    const strategy = new JwtStrategy(
      new ConfigService({ JWT_ACCESS_SECRET: "test-secret" }),
      {
        query: jest.fn(async () => ({
          rows: [
            {
              id: "supplier-user",
              email: "supplier@example.com",
              full_name: "Supplier",
              company_id: null,
              supplier_id: "supplier-1",
              supplier_status: "Inactive",
              is_active: true,
              is_approved: true,
              role_code: RoleCode.SUPPLIER,
            },
          ],
        })),
      } as any,
    );

    await expect(
      strategy.validate({
        sub: "supplier-user",
        email: "supplier@example.com",
        role: RoleCode.SUPPLIER,
      }),
    ).rejects.toThrow(UnauthorizedException);
  });
});
