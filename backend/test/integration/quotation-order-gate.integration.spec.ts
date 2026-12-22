import { describe, expect, it, jest } from "@jest/globals";
import { Test } from "@nestjs/testing";
import { RoleCode } from "../../src/common/constants/roles.enum";
import type { AuthenticatedUser } from "../../src/common/decorators/current-user.decorator";
import { AuditService } from "../../src/core/audit/audit.service";
import { DatabaseService } from "../../src/core/database/database.service";
import { MailService } from "../../src/core/mail/mail.service";
import { QuotationsService } from "../../src/modules/quotations/quotations.service";

describe("Quotation to order workflow integration", () => {
  it("records buyer acceptance without creating an order", async () => {
    const quotation = {
      id: "quotation-1",
      quotation_number: "QTN-1",
      buyer_company_id: "company-1",
      created_by_user_id: null,
      current_version: 1,
      rfq_id: "rfq-1",
      status: "Sent",
      versions: [],
    };
    const item = {
      id: "item-1",
      quotation_version_id: "version-1",
      buyer_decision: null as string | null,
      quoted_quantity: 10,
    };
    const sqlCalls: Array<{ sql: string; params: unknown[] }> = [];
    const execute = async (sql: string, params: unknown[] = []) => {
      sqlCalls.push({ sql, params });

      if (sql.includes("SELECT q.*,") && sql.includes("FROM quotations q")) {
        return { rowCount: 1, rows: [{ ...quotation }] };
      }
      if (sql.includes("FROM quotation_versions")) {
        return {
          rowCount: 1,
          rows: [
            { id: "version-1", quotation_id: "quotation-1", version_number: 1 },
          ],
        };
      }
      if (
        sql.includes("FROM quotation_items") &&
        sql.includes("ANY($1::uuid[])")
      ) {
        return { rowCount: 1, rows: [{ ...item }] };
      }
      if (sql.includes("SET status = 'Viewed'")) {
        quotation.status = "Viewed";
        return { rowCount: 1, rows: [] };
      }
      if (sql.includes("SELECT COALESCE(valid_until < CURRENT_DATE")) {
        return { rowCount: 1, rows: [{ expired: false }] };
      }
      if (sql.includes("UPDATE quotation_items")) {
        item.buyer_decision = String(params[0]);
        return { rowCount: 1, rows: [] };
      }
      if (sql.includes("SELECT buyer_decision FROM quotation_items")) {
        return { rowCount: 1, rows: [{ buyer_decision: item.buyer_decision }] };
      }
      if (sql.includes("UPDATE quotations SET status = $1")) {
        quotation.status = String(params[0]);
        return { rowCount: 1, rows: [] };
      }
      if (sql.includes("UPDATE rfqs SET status = $1")) {
        return { rowCount: 1, rows: [] };
      }

      throw new Error(`Unexpected SQL in workflow integration test: ${sql}`);
    };
    const clientQuery = jest.fn(execute);
    const client = { query: clientQuery };
    const database = {
      query: jest.fn(execute),
      transaction: jest.fn(
        async (
          work: (transactionClient: {
            query: typeof clientQuery;
          }) => Promise<unknown>,
        ) => work(client),
      ),
    };
    const audit = { log: jest.fn(async () => undefined) };
    const mail = { dispatchToUser: jest.fn(async () => undefined) };

    const moduleRef = await Test.createTestingModule({
      providers: [
        QuotationsService,
        { provide: DatabaseService, useValue: database },
        { provide: AuditService, useValue: audit },
        { provide: MailService, useValue: mail },
      ],
    }).compile();

    try {
      const service = moduleRef.get(QuotationsService);
      const buyer: AuthenticatedUser = {
        id: "buyer-1",
        email: "buyer@example.com",
        fullName: "Buyer",
        role: RoleCode.BUYER,
        companyId: "company-1",
      };
      const result = await service.buyerRespond(
        "quotation-1",
        { decisions: [{ itemId: "item-1", decision: "Approved" }] },
        buyer,
      );

      expect(result.status).toBe("Accepted");
      expect(item.buyer_decision).toBe("Approved");
      expect(
        sqlCalls.some(({ sql }) => sql.includes("INSERT INTO orders")),
      ).toBe(false);
      expect(audit.log).toHaveBeenCalledWith(
        expect.objectContaining({ action: "QUOTATION_BUYER_RESPONDED" }),
      );
    } finally {
      await moduleRef.close();
    }
  });
});
