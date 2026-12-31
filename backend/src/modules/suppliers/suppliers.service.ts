import { Injectable, NotFoundException } from "@nestjs/common";
import { AuthenticatedUser } from "../../common/decorators/current-user.decorator";
import { AuditService } from "../../core/audit/audit.service";
import { DatabaseService } from "../../core/database/database.service";
import {
  CreateSupplierDto,
  CreateSupplierQuotationDto,
  UpdateSupplierDto,
} from "./dto/suppliers.dto";

export type SupplierRecord = Record<string, unknown>;

export interface SupplierPage {
  items: SupplierRecord[];
  total: number;
  page: number;
  limit: number;
}

@Injectable()
export class SuppliersService {
  constructor(
    private readonly db: DatabaseService,
    private readonly audit: AuditService,
  ) {}

  async list(
    search?: string,
    status?: string,
    page = 1,
    limit = 20,
  ): Promise<SupplierPage> {
    const offset = (page - 1) * limit;
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (search) {
      params.push(`%${search.trim()}%`);
      conditions.push(
        `(company_name ILIKE $${params.length} OR supplier_code ILIKE $${params.length} OR city ILIKE $${params.length})`,
      );
    }
    if (status) {
      params.push(status);
      conditions.push(`status = $${params.length}`);
    }

    const where =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const [itemsRes, countRes] = await Promise.all([
      this.db.query<SupplierRecord>(
        `SELECT * FROM suppliers ${where} ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset],
      ),
      this.db.query<{ total: string }>(
        `SELECT COUNT(*) AS total FROM suppliers ${where}`,
        params,
      ),
    ]);

    return {
      items: itemsRes.rows,
      total: Number(countRes.rows[0].total),
      page,
      limit,
    };
  }

  async findOne(id: string): Promise<SupplierRecord> {
    const res = await this.db.query<SupplierRecord>(
      "SELECT * FROM suppliers WHERE id = $1 LIMIT 1",
      [id],
    );
    if (res.rowCount === 0) throw new NotFoundException("Supplier not found");
    return res.rows[0];
  }

  async getPortalProfile(userId: string): Promise<SupplierRecord> {
    const result = await this.db.query<SupplierRecord>(
      `SELECT s.id, s.supplier_code, s.company_name, s.contact_person, s.email,
              s.phone, s.address, s.city, s.state, s.country, s.product_categories,
              s.manufacturing_capacity, s.moq, s.payment_terms, s.lead_time_days, s.status
       FROM users u
       JOIN suppliers s ON s.id = u.supplier_id
       WHERE u.id = $1
       LIMIT 1`,
      [userId],
    );
    if (!result.rowCount)
      throw new NotFoundException("Supplier profile not found");
    return result.rows[0];
  }

  async listPortalProducts(
    userId: string,
    page = 1,
    limit = 20,
  ): Promise<SupplierPage> {
    const offset = (page - 1) * limit;
    const relation = `FROM products p
      JOIN users u ON u.supplier_id = p.supplier_id
      LEFT JOIN categories c ON c.id = p.category_id
      WHERE u.id = $1`;
    const [itemsResult, countResult] = await Promise.all([
      this.db.query<SupplierRecord>(
        `SELECT p.id, p.vps_sku, p.slug, p.name, c.name AS category_name,
                p.short_description, p.material, p.finish, p.colour,
                p.length, p.width, p.height, p.dimension_unit, p.weight,
                p.moq, p.status, p.created_at, p.updated_at
         ${relation}
         ORDER BY p.updated_at DESC, p.id DESC
         LIMIT $2 OFFSET $3`,
        [userId, limit, offset],
      ),
      this.db.query<{ total: string }>(`SELECT COUNT(*) AS total ${relation}`, [
        userId,
      ]),
    ]);
    return {
      items: itemsResult.rows,
      total: Number(countResult.rows[0].total),
      page,
      limit,
    };
  }

  async create(
    dto: CreateSupplierDto,
    actor: AuthenticatedUser,
    ipAddress?: string,
  ) {
    const res = await this.db.transaction(async (client) => {
      const seq = await this.db.nextDocumentSequence(client, "SUP");
      const supplierCode = `SUP-${String(seq).padStart(4, "0")}`;

      return client.query(
        `INSERT INTO suppliers (
          supplier_code, company_name, contact_person, email, phone, address,
          city, state, country, product_categories, manufacturing_capacity,
          moq, payment_terms, lead_time_days, status, internal_remarks, ip_declaration_url
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
        RETURNING *`,
        [
          supplierCode,
          dto.companyName.trim(),
          dto.contactPerson.trim(),
          dto.email ?? null,
          dto.phone ?? null,
          dto.address ?? null,
          dto.city ?? null,
          dto.state ?? null,
          dto.country ?? "India",
          dto.productCategories ?? [],
          dto.manufacturingCapacity ?? null,
          dto.moq ?? null,
          dto.paymentTerms ?? null,
          dto.leadTimeDays ?? null,
          dto.status ?? "Active",
          dto.internalRemarks ?? null,
          dto.ipDeclarationUrl ?? null,
        ],
      );
    });
    const supplierCode = res.rows[0].supplier_code;

    await this.audit.log({
      actorUserId: actor.id,
      actorRole: actor.role,
      action: "SUPPLIER_CREATED",
      entityType: "supplier",
      entityId: res.rows[0].id,
      metadata: { supplierCode, companyName: dto.companyName },
      ipAddress,
    });

    return res.rows[0];
  }

  async update(
    id: string,
    dto: UpdateSupplierDto,
    actor: AuthenticatedUser,
    ipAddress?: string,
  ): Promise<SupplierRecord> {
    await this.findOne(id);
    const res = await this.db.transaction(async (client) => {
      const updated = await client.query<SupplierRecord>(
        `UPDATE suppliers
         SET company_name = COALESCE($1, company_name),
             contact_person = COALESCE($2, contact_person),
             email = COALESCE($3, email),
             phone = COALESCE($4, phone),
             address = COALESCE($5, address),
             city = COALESCE($6, city),
             state = COALESCE($7, state),
             country = COALESCE($8, country),
             product_categories = COALESCE($9, product_categories),
             manufacturing_capacity = COALESCE($10, manufacturing_capacity),
             moq = COALESCE($11, moq),
             payment_terms = COALESCE($12, payment_terms),
             lead_time_days = COALESCE($13, lead_time_days),
             status = COALESCE($14, status),
             internal_remarks = COALESCE($15, internal_remarks),
             ip_declaration_url = COALESCE($16, ip_declaration_url),
             updated_at = NOW()
         WHERE id = $17
         RETURNING *`,
        [
          dto.companyName ?? null,
          dto.contactPerson ?? null,
          dto.email ?? null,
          dto.phone ?? null,
          dto.address ?? null,
          dto.city ?? null,
          dto.state ?? null,
          dto.country ?? null,
          dto.productCategories ?? null,
          dto.manufacturingCapacity ?? null,
          dto.moq ?? null,
          dto.paymentTerms ?? null,
          dto.leadTimeDays ?? null,
          dto.status ?? null,
          dto.internalRemarks ?? null,
          dto.ipDeclarationUrl ?? null,
          id,
        ],
      );

      if (dto.status && dto.status !== "Active") {
        await client.query(
          `UPDATE user_sessions
           SET revoked_at = NOW()
           WHERE revoked_at IS NULL
             AND user_id IN (SELECT id FROM users WHERE supplier_id = $1)`,
          [id],
        );
      }

      return updated;
    });

    await this.audit.log({
      actorUserId: actor.id,
      actorRole: actor.role,
      action: "SUPPLIER_UPDATED",
      entityType: "supplier",
      entityId: id,
      ipAddress,
    });

    return res.rows[0];
  }

  async listProductQuotes(productId: string): Promise<SupplierRecord[]> {
    const res = await this.db.query<SupplierRecord>(
      `SELECT sq.*, s.supplier_code, s.company_name AS supplier_name, s.city, s.country
       FROM supplier_quotations sq
       JOIN suppliers s ON s.id = sq.supplier_id
       WHERE sq.product_id = $1
       ORDER BY sq.is_preferred DESC, COALESCE(sq.negotiated_price, sq.source_price) ASC`,
      [productId],
    );
    return res.rows;
  }

  async addProductQuote(
    productId: string,
    dto: CreateSupplierQuotationDto,
    actor: AuthenticatedUser,
    ipAddress?: string,
  ) {
    const prodRes = await this.db.query(
      "SELECT id FROM products WHERE id = $1 LIMIT 1",
      [productId],
    );
    if (prodRes.rowCount === 0)
      throw new NotFoundException("Product not found");
    await this.findOne(dto.supplierId);

    const created = await this.db.transaction(async (client) => {
      if (dto.isPreferred) {
        await client.query(
          "UPDATE supplier_quotations SET is_preferred = false WHERE product_id = $1",
          [productId],
        );
      }

      const inserted = await client.query(
        `INSERT INTO supplier_quotations (
          product_id, supplier_id, source_price, negotiated_price, currency,
          moq, lead_time_days, document_url, is_preferred, notes, created_by
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
        RETURNING *`,
        [
          productId,
          dto.supplierId,
          dto.sourcePrice,
          dto.negotiatedPrice ?? null,
          dto.currency ?? "USD",
          dto.moq ?? null,
          dto.leadTimeDays ?? null,
          dto.documentUrl ?? null,
          dto.isPreferred ?? false,
          dto.notes ?? null,
          actor.id,
        ],
      );

      if (dto.isPreferred) {
        await client.query(
          `UPDATE products
           SET supplier_id = $1,
               source_cost = COALESCE($2, $3),
               source_currency = $4,
               updated_at = NOW()
           WHERE id = $5`,
          [
            dto.supplierId,
            dto.negotiatedPrice ?? null,
            dto.sourcePrice,
            dto.currency ?? "USD",
            productId,
          ],
        );
      }

      return inserted.rows[0];
    });

    await this.audit.log({
      actorUserId: actor.id,
      actorRole: actor.role,
      action: "SUPPLIER_QUOTE_ADDED",
      entityType: "supplier_quotation",
      entityId: created.id,
      metadata: {
        productId,
        supplierId: dto.supplierId,
        isPreferred: dto.isPreferred ?? false,
      },
      ipAddress,
    });

    return created;
  }

  async markPreferredQuote(quoteId: string, actor: AuthenticatedUser) {
    const existing = await this.db.query<{
      id: string;
      product_id: string;
      supplier_id: string;
      source_price: number;
      negotiated_price: number | null;
      currency: string;
    }>("SELECT * FROM supplier_quotations WHERE id = $1 LIMIT 1", [quoteId]);

    if (existing.rowCount === 0)
      throw new NotFoundException("Supplier quotation not found");
    const q = existing.rows[0];

    await this.db.transaction(async (client) => {
      await client.query(
        "UPDATE supplier_quotations SET is_preferred = false WHERE product_id = $1",
        [q.product_id],
      );
      await client.query(
        "UPDATE supplier_quotations SET is_preferred = true, updated_at = NOW() WHERE id = $1",
        [quoteId],
      );
      await client.query(
        `UPDATE products
         SET supplier_id = $1, source_cost = $2, source_currency = $3, updated_at = NOW()
         WHERE id = $4`,
        [
          q.supplier_id,
          q.negotiated_price ?? q.source_price,
          q.currency,
          q.product_id,
        ],
      );
    });

    await this.audit.log({
      actorUserId: actor.id,
      actorRole: actor.role,
      action: "SUPPLIER_QUOTE_PREFERRED",
      entityType: "supplier_quotation",
      entityId: quoteId,
      metadata: { productId: q.product_id, supplierId: q.supplier_id },
    });

    return {
      message: "Preferred supplier updated",
      quoteId,
      productId: q.product_id,
    };
  }
}
