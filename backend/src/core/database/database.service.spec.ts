import { ConfigService } from "@nestjs/config";
import type { PoolClient } from "pg";
import { DatabaseService } from "./database.service";

describe("DatabaseService", () => {
  it("allocates the next value with one atomic upsert", async () => {
    const config = new ConfigService({
      DATABASE_URL: "postgres://user:password@localhost:5432/database",
      databaseSsl: false,
    });
    const database = new DatabaseService(config);
    const query = jest.fn().mockResolvedValue({ rows: [{ last_value: "42" }] });
    const client = { query } as unknown as PoolClient;

    try {
      await expect(
        database.nextDocumentSequence(client, "RFQ", 2026),
      ).resolves.toBe(42);
      expect(query).toHaveBeenCalledWith(
        expect.stringContaining("ON CONFLICT (prefix, document_year)"),
        ["RFQ", 2026],
      );
      expect(query.mock.calls[0][0]).toContain(
        "DO UPDATE SET last_value = document_number_counters.last_value + 1",
      );
    } finally {
      await database.onModuleDestroy();
    }
  });

  it("fails application startup when the database cannot be reached", async () => {
    const config = new ConfigService({
      DATABASE_URL: "postgres://user:password@localhost:5432/database",
      databaseSsl: false,
    });
    const database = new DatabaseService(config);
    const connectionError = new Error("database unavailable");
    jest.spyOn(database, "query").mockRejectedValue(connectionError);

    try {
      await expect(database.onModuleInit()).rejects.toBe(connectionError);
    } finally {
      await database.onModuleDestroy();
    }
  });

  it("preserves the transaction error and discards a client when rollback fails", async () => {
    const config = new ConfigService({
      DATABASE_URL: "postgres://user:password@localhost:5432/database",
      databaseSsl: false,
    });
    const database = new DatabaseService(config);
    const transactionError = new Error("transaction failed");
    const query = jest
      .fn()
      .mockResolvedValueOnce({})
      .mockRejectedValueOnce(new Error("rollback failed"));
    const release = jest.fn();
    const end = jest.fn();
    Object.defineProperty(database, "pool", {
      value: {
        connect: jest.fn().mockResolvedValue({ query, release }),
        end,
      },
    });

    await expect(
      database.transaction(async () => {
        throw transactionError;
      }),
    ).rejects.toBe(transactionError);
    expect(release).toHaveBeenCalledWith(expect.any(Error));

    await database.onModuleDestroy();
  });

  it("sets a custom schema locally for each query", async () => {
    const config = new ConfigService({
      DATABASE_URL: "postgres://user:password@localhost:6543/database",
      DATABASE_SCHEMA: "tenant",
      databaseSsl: false,
    });
    const database = new DatabaseService(config);
    const query = jest.fn().mockResolvedValue({ rows: [] });
    const release = jest.fn();
    (database as any).pool = {
      connect: jest.fn().mockResolvedValue({ query, release }),
      end: jest.fn(),
    };

    try {
      await database.query("SELECT * FROM companies");

      expect(query.mock.calls.map(([sql]) => sql)).toEqual([
        "BEGIN",
        'SET LOCAL search_path TO "tenant", public',
        "SELECT * FROM companies",
        "COMMIT",
      ]);
      expect(release).toHaveBeenCalledTimes(1);
    } finally {
      await database.onModuleDestroy();
    }
  });
});
