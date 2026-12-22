import { describe, expect, it, jest } from "@jest/globals";
import { ConfigService } from "@nestjs/config";
import { Test } from "@nestjs/testing";
import { RoleCode } from "../../src/common/constants/roles.enum";
import type { AuthenticatedUser } from "../../src/common/decorators/current-user.decorator";
import { AuditService } from "../../src/core/audit/audit.service";
import { DatabaseService } from "../../src/core/database/database.service";
import { SystemSettingsService } from "../../src/modules/system-settings/system-settings.service";

describe("System settings database integration", () => {
  it("updates a supported setting and writes its audit row through the shared database provider", async () => {
    const config = new ConfigService({
      DATABASE_URL: "postgres://test:test@127.0.0.1:5432/vps_test",
      databaseSsl: false,
    });
    const release = jest.fn();
    const query = jest.fn(async (sql: string) => {
      if (sql.includes("UPDATE system_settings")) {
        return {
          rowCount: 1,
          rows: [
            {
              key: "default_currency",
              value: "EUR",
              description: "Default currency",
            },
          ],
        };
      }
      if (sql.includes("INSERT INTO activity_logs")) {
        return { rowCount: 1, rows: [] };
      }
      throw new Error(`Unexpected SQL in integration test: ${sql}`);
    });
    const moduleRef = await Test.createTestingModule({
      providers: [
        SystemSettingsService,
        AuditService,
        DatabaseService,
        { provide: ConfigService, useValue: config },
      ],
    }).compile();
    const database = moduleRef.get(DatabaseService);
    const poolEnd = jest.fn();
    Object.defineProperty(database, "pool", {
      value: {
        connect: jest.fn(async () => ({ query, release })),
        end: poolEnd,
      },
    });

    try {
      const service = moduleRef.get(SystemSettingsService);
      const result = await service.update(
        "default_currency",
        { value: "EUR" },
        {
          id: "admin-user",
          email: "admin@example.com",
          fullName: "Admin",
          role: RoleCode.ADMIN,
          companyId: null,
        } satisfies AuthenticatedUser,
        "127.0.0.1",
      );

      expect(result).toMatchObject({
        key: "default_currency",
        value: "EUR",
      });
      expect(query).toHaveBeenNthCalledWith(
        1,
        expect.stringContaining("UPDATE system_settings"),
        ['"EUR"', "default_currency"],
      );
      expect(query).toHaveBeenNthCalledWith(
        2,
        expect.stringContaining("INSERT INTO activity_logs"),
        [
          "admin-user",
          RoleCode.ADMIN,
          "SYSTEM_SETTING_UPDATED",
          "system_setting",
          "default_currency",
          JSON.stringify({ key: "default_currency", value: "EUR" }),
          "127.0.0.1",
        ],
      );
      expect(release).toHaveBeenCalledTimes(2);
    } finally {
      await moduleRef.close();
    }

    expect(poolEnd).toHaveBeenCalledTimes(1);
  });
});
