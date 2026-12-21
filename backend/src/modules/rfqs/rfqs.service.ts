import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { PoolClient } from 'pg';
import { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { AuditService } from '../../core/audit/audit.service';
import { DatabaseService } from '../../core/database/database.service';
import { MailService } from '../../core/mail/mail.service';
import {
  ConvertCustomSourcingDto,
  CreateCustomSourcingDto,
  CreateRfqDto,
  UpdateCustomSourcingCrmDto,
  UpdateRfqStatusDto,
} from './dto/rfqs.dto';

const BUYER_SAFE_RFQ_COLUMNS = `
  r.id, r.rfq_number, r.buyer_company_id, r.contact_person, r.email,
  r.destination_country, r.required_delivery_date, r.customization_requirements,
  r.packaging_requirements, r.comments, r.reference_files, r.status,
  r.submitted_at, r.created_at, r.updated_at
`;

const BUYER_SAFE_CSR_COLUMNS = `
  id, request_number, buyer_company_id, product_description, material_preference,
  dimensions, finish_preference, estimated_quantity, target_price,
  destination_country, additional_requirements, reference_files, status,
  converted_rfq_id, created_at, updated_at
`;

@Injectable()
export class RfqsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly audit: AuditService,
    private readonly mail: MailService,
  ) {}

  private async nextSequenceNumber(
    client: PoolClient,
    prefix: 'RFQ' | 'CSR',
  ): Promise<string> {
    const year = new Date().getUTCFullYear();
    const num = await this.db.nextDocumentSequence(client, prefix, year);
    return `${prefix}-${year}-${String(num).padStart(4, '0')}`;
  }

  async createRfq(
    dto: CreateRfqDto,
    buyer: AuthenticatedUser,
    headerIdempotencyKey?: string,
    ipAddress?: string,
  ) {
    if (!buyer.companyId) {
      throw new BadRequestException('Buyer company account is required to submit an RFQ');
    }

    const idemKey = (headerIdempotencyKey || dto.idempotencyKey || '').trim() || null;
    if (idemKey) {
      const existing = await this.db.query(
        `SELECT ${BUYER_SAFE_RFQ_COLUMNS} FROM rfqs r WHERE r.idempotency_key = $1 AND r.buyer_company_id = $2 LIMIT 1`,
        [idemKey, buyer.companyId],
      );
      if ((existing.rowCount ?? 0) > 0) {
        return this.getBuyerRfq(existing.rows[0].id, buyer);
      }
    }

    const productIds = dto.items.map((i) => i.productId);
    const activeRes = await this.db.query<{ id: string }>(
      `SELECT id FROM products WHERE id = ANY($1::uuid[]) AND status = 'Active'`,
      [productIds],
    );
    const activeSet = new Set(activeRes.rows.map((r) => r.id));
    for (const pid of productIds) {
      if (!activeSet.has(pid)) {
        throw new BadRequestException(`Product ${pid} is not an active catalogue item`);
      }
    }

    const status = dto.status ?? 'Submitted';

    const created = await this.db.transaction(async (client) => {
      const rfqNumber = await this.nextSequenceNumber(client, 'RFQ');
      const rfqRes = await client.query(
        `INSERT INTO rfqs (
          rfq_number, idempotency_key, buyer_company_id, submitted_by_user_id,
          contact_person, email, destination_country, required_delivery_date,
          customization_requirements, packaging_requirements, comments,
          reference_files, status, submitted_at
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb,$13,$14)
        RETURNING id, rfq_number, status`,
        [
          rfqNumber,
          idemKey,
          buyer.companyId,
          buyer.id,
          (dto.contactPerson || buyer.fullName).trim(),
          (dto.email || buyer.email).trim().toLowerCase(),
          dto.destinationCountry.trim(),
          dto.requiredDeliveryDate ?? null,
          dto.customizationRequirements ?? null,
          dto.packagingRequirements ?? null,
          dto.comments ?? null,
          JSON.stringify(dto.referenceFiles ?? []),
          status,
          status === 'Submitted' ? new Date() : null,
        ],
      );

      const rfqId = rfqRes.rows[0].id;
      for (const item of dto.items) {
        await client.query(
          `INSERT INTO rfq_items (rfq_id, product_id, quantity, target_price, notes)
           VALUES ($1, $2, $3, $4, $5)`,
          [rfqId, item.productId, item.quantity, item.targetPrice ?? null, item.notes ?? null],
        );
      }

      await client.query(
        `INSERT INTO rfq_status_history (rfq_id, from_status, to_status, changed_by_user_id, remarks)
         VALUES ($1, NULL, $2, $3, 'RFQ created')`,
        [rfqId, status, buyer.id],
      );

      return rfqRes.rows[0];
    });

    await this.audit.log({
      actorUserId: buyer.id,
      actorRole: buyer.role,
      action: 'RFQ_CREATED',
      entityType: 'rfq',
      entityId: created.id,
      metadata: { rfqNumber: created.rfq_number, status, itemCount: dto.items.length },
      ipAddress,
    });

    if (status === 'Submitted') {
      await this.mail.dispatchToInternalTeam({
        triggerKey: 'rfq_submitted',
        title: `New RFQ received: ${created.rfq_number}`,
        variables: {
          rfqNumber: created.rfq_number,
          itemCount: dto.items.length,
        },
        entityType: 'rfq',
        entityId: created.id,
      });
    }

    return this.getBuyerRfq(created.id, buyer);
  }

  async listBuyerRfqs(buyer: AuthenticatedUser, page = 1, limit = 20) {
    if (!buyer.companyId) return { items: [], total: 0, page, limit };
    const offset = (page - 1) * limit;
    const [itemsRes, countRes] = await Promise.all([
      this.db.query(
        `SELECT ${BUYER_SAFE_RFQ_COLUMNS},
                (SELECT COUNT(*) FROM rfq_items ri WHERE ri.rfq_id = r.id) AS item_count
         FROM rfqs r
         WHERE r.buyer_company_id = $1
         ORDER BY r.created_at DESC
         LIMIT $2 OFFSET $3`,
        [buyer.companyId, limit, offset],
      ),
      this.db.query<{ total: string }>(
        'SELECT COUNT(*) AS total FROM rfqs WHERE buyer_company_id = $1',
        [buyer.companyId],
      ),
    ]);

    return {
      items: itemsRes.rows,
      total: Number(countRes.rows[0].total),
      page,
      limit,
    };
  }

  async getBuyerRfq(id: string, buyer: AuthenticatedUser) {
    const res = await this.db.query(
      `SELECT ${BUYER_SAFE_RFQ_COLUMNS}
       FROM rfqs r
       WHERE r.id = $1 AND r.buyer_company_id = $2
       LIMIT 1`,
      [id, buyer.companyId],
    );
    if (res.rowCount === 0) throw new NotFoundException('RFQ not found');

    const [itemsRes, historyRes] = await Promise.all([
      this.db.query(
        `SELECT ri.id, ri.product_id, ri.quantity, ri.target_price, ri.notes,
                p.vps_sku, p.name AS product_name, p.material, p.finish, p.moq
         FROM rfq_items ri
         JOIN products p ON p.id = ri.product_id
         WHERE ri.rfq_id = $1
         ORDER BY ri.created_at ASC`,
        [id],
      ),
      this.db.query(
        `SELECT id, from_status, to_status, created_at
         FROM rfq_status_history
         WHERE rfq_id = $1
         ORDER BY created_at ASC`,
        [id],
      ),
    ]);

    return {
      ...res.rows[0],
      items: itemsRes.rows,
      statusHistory: historyRes.rows,
    };
  }

  // ---------- Internal CRM RFQ Management ----------

  async listAdminRfqs(status?: string, assignedTo?: string, page = 1, limit = 20) {
    const offset = (page - 1) * limit;
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (status) {
      params.push(status);
      conditions.push(`r.status = $${params.length}`);
    }
    if (assignedTo) {
      params.push(assignedTo);
      conditions.push(`r.assigned_to_user_id = $${params.length}`);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const [itemsRes, countRes] = await Promise.all([
      this.db.query(
        `SELECT r.*, c.company_name AS buyer_company_name, c.country AS buyer_country,
                au.full_name AS assigned_to_name,
                (SELECT COUNT(*) FROM rfq_items ri WHERE ri.rfq_id = r.id) AS item_count
         FROM rfqs r
         JOIN companies c ON c.id = r.buyer_company_id
         LEFT JOIN users au ON au.id = r.assigned_to_user_id
         ${where}
         ORDER BY r.created_at DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset],
      ),
      this.db.query<{ total: string }>(`SELECT COUNT(*) AS total FROM rfqs r ${where}`, params),
    ]);

    return {
      items: itemsRes.rows,
      total: Number(countRes.rows[0].total),
      page,
      limit,
    };
  }

  async getAdminRfq(id: string) {
    const res = await this.db.query(
      `SELECT r.*, c.company_name AS buyer_company_name, c.country AS buyer_country,
              au.full_name AS assigned_to_name
       FROM rfqs r
       JOIN companies c ON c.id = r.buyer_company_id
       LEFT JOIN users au ON au.id = r.assigned_to_user_id
       WHERE r.id = $1
       LIMIT 1`,
      [id],
    );
    if (res.rowCount === 0) throw new NotFoundException('RFQ not found');

    const [itemsRes, historyRes] = await Promise.all([
      this.db.query(
        `SELECT ri.*, p.vps_sku, p.name AS product_name, p.material, p.finish,
                p.length, p.width, p.height, p.dimension_unit, p.moq,
                p.source_cost, p.source_currency, p.supplier_id
         FROM rfq_items ri
         JOIN products p ON p.id = ri.product_id
         WHERE ri.rfq_id = $1
         ORDER BY ri.created_at ASC`,
        [id],
      ),
      this.db.query(
        `SELECT h.*, u.full_name AS changed_by_name
         FROM rfq_status_history h
         LEFT JOIN users u ON u.id = h.changed_by_user_id
         WHERE h.rfq_id = $1
         ORDER BY h.created_at ASC`,
        [id],
      ),
    ]);

    return {
      ...res.rows[0],
      items: itemsRes.rows,
      statusHistory: historyRes.rows,
    };
  }

  async assignRfq(id: string, assignedToUserId: string, actor: AuthenticatedUser) {
    const { employee, updated } = await this.db.transaction(async (client) => {
      const emp = await client.query(
        `SELECT u.id, u.full_name
         FROM users u
         JOIN roles r ON r.id = u.role_id
         WHERE u.id = $1 AND u.is_active = true AND r.is_internal = true
         FOR UPDATE OF u`,
        [assignedToUserId],
      );
      if (emp.rowCount === 0) {
        throw new NotFoundException('Active internal employee not found');
      }

      const rfq = await client.query(
        `UPDATE rfqs
         SET assigned_to_user_id = $1, updated_at = NOW()
         WHERE id = $2
         RETURNING id, rfq_number`,
        [assignedToUserId, id],
      );
      if (rfq.rowCount === 0) throw new NotFoundException('RFQ not found');

      return { employee: emp.rows[0], updated: rfq.rows[0] };
    });

    await this.audit.log({
      actorUserId: actor.id,
      actorRole: actor.role,
      action: 'RFQ_ASSIGNED',
      entityType: 'rfq',
      entityId: id,
      metadata: { assignedToUserId, assignedToName: employee.full_name },
    });

    return {
      message: 'RFQ assigned',
      id,
      rfqNumber: updated.rfq_number,
      assignedTo: employee,
    };
  }

  async updateRfqStatus(
    id: string,
    dto: UpdateRfqStatusDto,
    actor: AuthenticatedUser,
    ipAddress?: string,
  ) {
    const existing = await this.db.query<{ status: string }>(
      'SELECT status FROM rfqs WHERE id = $1 LIMIT 1',
      [id],
    );
    if (existing.rowCount === 0) throw new NotFoundException('RFQ not found');
    const prevStatus = existing.rows[0].status;

    await this.db.transaction(async (client) => {
      await client.query(
        `UPDATE rfqs
         SET status = $1,
             internal_notes = COALESCE($2, internal_notes),
             submitted_at = CASE WHEN $1 = 'Submitted' AND submitted_at IS NULL THEN NOW() ELSE submitted_at END,
             updated_at = NOW()
         WHERE id = $3`,
        [dto.status, dto.internalNotes ?? null, id],
      );

      await client.query(
        `INSERT INTO rfq_status_history (rfq_id, from_status, to_status, changed_by_user_id, remarks)
         VALUES ($1, $2, $3, $4, $5)`,
        [id, prevStatus, dto.status, actor.id, dto.remarks ?? null],
      );
    });

    await this.audit.log({
      actorUserId: actor.id,
      actorRole: actor.role,
      action: 'RFQ_STATUS_UPDATED',
      entityType: 'rfq',
      entityId: id,
      metadata: { fromStatus: prevStatus, toStatus: dto.status },
      ipAddress,
    });

    return this.getAdminRfq(id);
  }

  // ---------- Custom Sourcing Requests (BRD §10) ----------

  async createCustomSourcing(
    dto: CreateCustomSourcingDto,
    buyer: AuthenticatedUser,
    headerIdempotencyKey?: string,
  ) {
    if (!buyer.companyId) {
      throw new BadRequestException('Buyer company required');
    }

    const idemKey = (headerIdempotencyKey || dto.idempotencyKey || '').trim() || null;
    if (idemKey) {
      const existing = await this.db.query(
        `SELECT ${BUYER_SAFE_CSR_COLUMNS} FROM custom_sourcing_requests WHERE idempotency_key = $1 AND buyer_company_id = $2 LIMIT 1`,
        [idemKey, buyer.companyId],
      );
      if ((existing.rowCount ?? 0) > 0) return existing.rows[0];
    }

    const created = await this.db.transaction(async (client) => {
      const reqNumber = await this.nextSequenceNumber(
        client,
        'CSR',
      );
      const inserted = await client.query(
        `INSERT INTO custom_sourcing_requests (
          request_number, idempotency_key, buyer_company_id, submitted_by_user_id,
          product_description, material_preference, dimensions, finish_preference,
          estimated_quantity, target_price, destination_country, additional_requirements, reference_files
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::jsonb)
        RETURNING ${BUYER_SAFE_CSR_COLUMNS}`,
        [
          reqNumber,
          idemKey,
          buyer.companyId,
          buyer.id,
          dto.productDescription.trim(),
          dto.materialPreference ?? null,
          dto.dimensions ?? null,
          dto.finishPreference ?? null,
          dto.estimatedQuantity ?? null,
          dto.targetPrice ?? null,
          dto.destinationCountry.trim(),
          dto.additionalRequirements ?? null,
          JSON.stringify(dto.referenceFiles ?? []),
        ],
      );
      return inserted.rows[0];
    });

    await this.audit.log({
      actorUserId: buyer.id,
      actorRole: buyer.role,
      action: 'CUSTOM_SOURCING_CREATED',
      entityType: 'custom_sourcing',
      entityId: created.id,
      metadata: { requestNumber: created.request_number },
    });

    await this.mail.dispatchToInternalTeam({
      triggerKey: 'custom_sourcing_submitted',
      title: `New custom sourcing request: ${created.request_number}`,
      variables: { requestNumber: created.request_number },
      entityType: 'custom_sourcing',
      entityId: created.id,
    });

    return created;
  }

  async listBuyerCustomSourcing(buyer: AuthenticatedUser, page = 1, limit = 20) {
    if (!buyer.companyId) return { items: [], total: 0, page, limit };
    const offset = (page - 1) * limit;
    const [itemsRes, countRes] = await Promise.all([
      this.db.query(
        `SELECT ${BUYER_SAFE_CSR_COLUMNS}
         FROM custom_sourcing_requests
         WHERE buyer_company_id = $1
         ORDER BY created_at DESC, id DESC
         LIMIT $2 OFFSET $3`,
        [buyer.companyId, limit, offset],
      ),
      this.db.query<{ total: string }>(
        'SELECT COUNT(*) AS total FROM custom_sourcing_requests WHERE buyer_company_id = $1',
        [buyer.companyId],
      ),
    ]);
    return { items: itemsRes.rows, total: Number(countRes.rows[0].total), page, limit };
  }

  async listAdminCustomSourcing(page = 1, limit = 20) {
    const offset = (page - 1) * limit;
    const [itemsRes, countRes] = await Promise.all([
      this.db.query(
        `SELECT csr.*, c.company_name AS buyer_company_name
         FROM custom_sourcing_requests csr
         JOIN companies c ON c.id = csr.buyer_company_id
         ORDER BY csr.created_at DESC
         LIMIT $1 OFFSET $2`,
        [limit, offset],
      ),
      this.db.query<{ total: string }>('SELECT COUNT(*) AS total FROM custom_sourcing_requests'),
    ]);
    return { items: itemsRes.rows, total: Number(countRes.rows[0].total), page, limit };
  }

  async updateAdminCustomSourcing(
    id: string,
    dto: UpdateCustomSourcingCrmDto,
    actor: AuthenticatedUser,
  ) {
    const res = await this.db.query(
      `UPDATE custom_sourcing_requests
       SET status = COALESCE($1, status),
           assigned_to_user_id = COALESCE($2, assigned_to_user_id),
           supplier_candidate_ids = COALESCE($3, supplier_candidate_ids),
           supplier_quote_files = COALESCE($4::jsonb, supplier_quote_files),
           internal_notes = COALESCE($5, internal_notes),
           updated_at = NOW()
       WHERE id = $6
       RETURNING *`,
      [
        dto.status ?? null,
        dto.assignedToUserId ?? null,
        dto.supplierCandidateIds ?? null,
        dto.supplierQuoteFiles ? JSON.stringify(dto.supplierQuoteFiles) : null,
        dto.internalNotes ?? null,
        id,
      ],
    );
    if (res.rowCount === 0) throw new NotFoundException('Custom sourcing request not found');

    await this.audit.log({
      actorUserId: actor.id,
      actorRole: actor.role,
      action: 'CUSTOM_SOURCING_UPDATED',
      entityType: 'custom_sourcing',
      entityId: id,
    });
    return res.rows[0];
  }

  async convertCustomSourcingToRfq(
    id: string,
    dto: ConvertCustomSourcingDto,
    actor: AuthenticatedUser,
  ) {
    const csrRes = await this.db.query<any>(
      'SELECT * FROM custom_sourcing_requests WHERE id = $1 LIMIT 1',
      [id],
    );
    if (csrRes.rowCount === 0) throw new NotFoundException('Custom sourcing request not found');
    const csr = csrRes.rows[0];

    if (csr.converted_rfq_id) {
      return this.getAdminRfq(csr.converted_rfq_id);
    }

    const userRes = await this.db.query<{ full_name: string; email: string }>(
      'SELECT full_name, email FROM users WHERE id = $1 LIMIT 1',
      [csr.submitted_by_user_id],
    );

    const rfqId = await this.db.transaction(async (client) => {
      const rfqNumber = await this.nextSequenceNumber(client, 'RFQ');
      const rfqRes = await client.query<{ id: string }>(
        `INSERT INTO rfqs (
          rfq_number, buyer_company_id, submitted_by_user_id, assigned_to_user_id,
          contact_person, email, destination_country, comments, reference_files,
          status, submitted_at
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,'Quotation Preparation',NOW())
        RETURNING id`,
        [
          rfqNumber,
          csr.buyer_company_id,
          csr.submitted_by_user_id,
          csr.assigned_to_user_id ?? actor.id,
          userRes.rows[0]?.full_name ?? 'Buyer Contact',
          userRes.rows[0]?.email ?? 'buyer@company.com',
          csr.destination_country,
          `Converted from ${csr.request_number}: ${csr.product_description}`,
          JSON.stringify(csr.reference_files ?? []),
        ],
      );

      await client.query(
        `INSERT INTO rfq_items (rfq_id, product_id, quantity, target_price, notes)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          rfqRes.rows[0].id,
          dto.productId,
          dto.quantity ?? csr.estimated_quantity ?? 1,
          csr.target_price ?? null,
          csr.additional_requirements ?? null,
        ],
      );

      await client.query(
        `UPDATE custom_sourcing_requests
         SET converted_rfq_id = $1, status = 'Quotation Preparation', updated_at = NOW()
         WHERE id = $2`,
        [rfqRes.rows[0].id, id],
      );

      return rfqRes.rows[0].id;
    });

    await this.audit.log({
      actorUserId: actor.id,
      actorRole: actor.role,
      action: 'CUSTOM_SOURCING_CONVERTED',
      entityType: 'custom_sourcing',
      entityId: id,
      metadata: { rfqId },
    });

    return this.getAdminRfq(rfqId);
  }
}
