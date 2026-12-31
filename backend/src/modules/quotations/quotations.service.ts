import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import PDFDocument = require('pdfkit');
import type { PoolClient } from 'pg';
import { RoleCode } from '../../common/constants/roles.enum';
import { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { AuditService } from '../../core/audit/audit.service';
import { DatabaseService } from '../../core/database/database.service';
import { MailService } from '../../core/mail/mail.service';
import {
  CreateQuotationDto,
  RespondQuotationDto,
  ReviseQuotationDto,
} from './dto/quotations.dto';

export interface AdminQuotationListItem {
  id: string;
  quotation_number: string;
  rfq_id: string | null;
  custom_sourcing_id: string | null;
  buyer_company_id: string;
  created_by_user_id: string;
  current_version: number;
  status: string;
  currency: string;
  incoterms: string | null;
  payment_terms: string | null;
  packaging_conditions: string | null;
  general_remarks: string | null;
  valid_until: string | null;
  sent_at: Date | null;
  viewed_at: Date | null;
  created_at: Date;
  updated_at: Date;
  buyer_company_name: string;
  rfq_number: string | null;
}

export interface BuyerQuotationListItem {
  id: string;
  quotation_number: string;
  rfq_id: string | null;
  rfq_number: string | null;
  current_version: number;
  status: string;
  currency: string;
  incoterms: string | null;
  payment_terms: string | null;
  valid_until: string | null;
  sent_at: Date | null;
  viewed_at: Date | null;
  created_at: Date;
}

export interface QuotationPage<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

@Injectable()
export class QuotationsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly audit: AuditService,
    private readonly mail: MailService,
  ) {}

  private async nextQuotationNumber(client: PoolClient): Promise<string> {
    const year = new Date().getUTCFullYear();
    const num = await this.db.nextDocumentSequence(client, 'QTN', year);
    return `QTN-${year}-${String(num).padStart(4, '0')}`;
  }

  async create(dto: CreateQuotationDto, actor: AuthenticatedUser, ipAddress?: string) {
    const comp = await this.db.query(
      `SELECT id FROM companies WHERE id = $1 AND company_type = 'BUYER' LIMIT 1`,
      [dto.buyerCompanyId],
    );
    if (comp.rowCount === 0) throw new NotFoundException('Buyer company not found');

    const created = await this.db.transaction(async (client) => {
      if (dto.rfqId) {
        const rfq = await client.query<{ id: string }>(
          `SELECT id FROM rfqs
           WHERE id = $1 AND buyer_company_id = $2
           LIMIT 1`,
          [dto.rfqId, dto.buyerCompanyId],
        );
        if (rfq.rowCount === 0) {
          throw new NotFoundException('RFQ not found for this buyer company');
        }
      }

      const qNumber = await this.nextQuotationNumber(client);
      const qRes = await client.query<{ id: string }>(
        `INSERT INTO quotations (
          quotation_number, rfq_id, custom_sourcing_id, buyer_company_id, created_by_user_id,
          current_version, status, currency, incoterms, payment_terms, packaging_conditions,
          general_remarks, valid_until
        )
        VALUES ($1,$2,$3,$4,$5,1,'Draft',$6,$7,$8,$9,$10,$11)
        RETURNING id`,
        [
          qNumber,
          dto.rfqId ?? null,
          dto.customSourcingId ?? null,
          dto.buyerCompanyId,
          actor.id,
          dto.currency ?? 'USD',
          dto.incoterms ?? null,
          dto.paymentTerms ?? null,
          dto.packagingConditions ?? null,
          dto.generalRemarks ?? null,
          dto.validUntil ?? null,
        ],
      );

      const quotationId = qRes.rows[0].id;
      const vRes = await client.query<{ id: string }>(
        `INSERT INTO quotation_versions (
          quotation_id, version_number, created_by_user_id, revision_reason,
          currency, incoterms, payment_terms, packaging_conditions, general_remarks, valid_until
        )
        VALUES ($1, 1, $2, 'Initial quotation', $3, $4, $5, $6, $7, $8)
        RETURNING id`,
        [
          quotationId,
          actor.id,
          dto.currency ?? 'USD',
          dto.incoterms ?? null,
          dto.paymentTerms ?? null,
          dto.packagingConditions ?? null,
          dto.generalRemarks ?? null,
          dto.validUntil ?? null,
        ],
      );

      const versionId = vRes.rows[0].id;
      for (let i = 0; i < dto.items.length; i++) {
        const it = dto.items[i];
        await client.query(
          `INSERT INTO quotation_items (
            quotation_version_id, rfq_item_id, product_id, line_number, vps_sku,
            product_description, material, dimensions, thumbnail_url,
            quoted_quantity, moq, unit_price, currency, lead_time, remarks
          )
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
          [
            versionId,
            it.rfqItemId ?? null,
            it.productId ?? null,
            i + 1,
            it.vpsSku.trim(),
            it.productDescription.trim(),
            it.material ?? null,
            it.dimensions ?? null,
            it.thumbnailUrl ?? null,
            it.quotedQuantity,
            it.moq ?? null,
            it.unitPrice,
            it.currency ?? dto.currency ?? 'USD',
            it.leadTime ?? null,
            it.remarks ?? null,
          ],
        );
      }

      if (dto.rfqId) {
        await client.query(
          `UPDATE rfqs SET status = 'Quotation Preparation', updated_at = NOW() WHERE id = $1`,
          [dto.rfqId],
        );
      }
      return quotationId;
    });

    await this.audit.log({
      actorUserId: actor.id,
      actorRole: actor.role,
      action: 'QUOTATION_CREATED',
      entityType: 'quotation',
      entityId: created,
      ipAddress,
    });

    return this.getById(created);
  }

  async listAdmin(
    status?: string,
    page = 1,
    limit = 20,
  ): Promise<QuotationPage<AdminQuotationListItem>> {
    const offset = (page - 1) * limit;
    const params: unknown[] = [];
    const where = status ? (params.push(status), 'WHERE q.status = $1') : '';

    const [itemsRes, countRes] = await Promise.all([
      this.db.query<AdminQuotationListItem>(
        `SELECT q.*, c.company_name AS buyer_company_name, r.rfq_number
         FROM quotations q
         JOIN companies c ON c.id = q.buyer_company_id
         LEFT JOIN rfqs r ON r.id = q.rfq_id
         ${where}
         ORDER BY q.created_at DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset],
      ),
      this.db.query<{ total: string }>(`SELECT COUNT(*) AS total FROM quotations q ${where}`, params),
    ]);

    return { items: itemsRes.rows, total: Number(countRes.rows[0].total), page, limit };
  }

  async getById(id: string): Promise<any> {
    const qRes = await this.db.query<any>(
      `SELECT q.*, c.company_name AS buyer_company_name, c.country AS buyer_country,
              c.address AS buyer_address, r.rfq_number
       FROM quotations q
       JOIN companies c ON c.id = q.buyer_company_id
       LEFT JOIN rfqs r ON r.id = q.rfq_id
       WHERE q.id = $1
       LIMIT 1`,
      [id],
    );
    if (qRes.rowCount === 0) throw new NotFoundException('Quotation not found');

    const versionsRes = await this.db.query<any>(
      `SELECT * FROM quotation_versions WHERE quotation_id = $1 ORDER BY version_number DESC`,
      [id],
    );

    const versionIds = versionsRes.rows.map((v) => v.id);
    const itemsRes =
      versionIds.length > 0
        ? await this.db.query(
            `SELECT * FROM quotation_items WHERE quotation_version_id = ANY($1::uuid[]) ORDER BY line_number ASC`,
            [versionIds],
          )
        : { rows: [] };

    const itemsByVersion = new Map<string, any[]>();
    for (const item of itemsRes.rows) {
      const list = itemsByVersion.get(item.quotation_version_id) ?? [];
      list.push(item);
      itemsByVersion.set(item.quotation_version_id, list);
    }

    const versions = versionsRes.rows.map((v) => ({
      ...v,
      items: itemsByVersion.get(v.id) ?? [],
    }));

    return { ...qRes.rows[0], versions };
  }

  async send(id: string, actor: AuthenticatedUser) {
    const q = await this.getById(id);
    if (q.status === 'Withdrawn') {
      throw new BadRequestException('Cannot send a withdrawn quotation');
    }

    await this.db.transaction(async (client) => {
      await client.query(
        `UPDATE quotations
         SET status = 'Sent', sent_at = NOW(), viewed_at = NULL, updated_at = NOW()
         WHERE id = $1`,
        [id],
      );
      if (q.rfq_id) {
        await client.query(
          `UPDATE rfqs SET status = 'Quotation Sent', updated_at = NOW() WHERE id = $1`,
          [q.rfq_id],
        );
        await client.query(
          `INSERT INTO rfq_status_history (rfq_id, to_status, changed_by_user_id, remarks)
           VALUES ($1, 'Quotation Sent', $2, $3)`,
          [q.rfq_id, actor.id, `Quotation ${q.quotation_number} v${q.current_version} sent`],
        );
      }
    });

    await this.audit.log({
      actorUserId: actor.id,
      actorRole: actor.role,
      action: 'QUOTATION_SENT',
      entityType: 'quotation',
      entityId: id,
    });

    await this.mail.dispatchToBuyerCompany(q.buyer_company_id, {
      triggerKey: 'quotation_sent',
      title: `Quotation ${q.quotation_number} is ready`,
      variables: {
        quotationNumber: q.quotation_number,
        version: q.current_version,
      },
      entityType: 'quotation',
      entityId: id,
    });

    return this.getById(id);
  }

  async withdraw(id: string, actor: AuthenticatedUser) {
    const res = await this.db.query(
      `UPDATE quotations SET status = 'Withdrawn', updated_at = NOW() WHERE id = $1 RETURNING id`,
      [id],
    );
    if (res.rowCount === 0) throw new NotFoundException('Quotation not found');

    await this.audit.log({
      actorUserId: actor.id,
      actorRole: actor.role,
      action: 'QUOTATION_WITHDRAWN',
      entityType: 'quotation',
      entityId: id,
    });
    return { message: 'Quotation withdrawn', id };
  }

  async revise(id: string, dto: ReviseQuotationDto, actor: AuthenticatedUser) {
    const existing = await this.getById(id);
    const nextVersion = Number(existing.current_version) + 1;

    await this.db.transaction(async (client) => {
      const vRes = await client.query<{ id: string }>(
        `INSERT INTO quotation_versions (
          quotation_id, version_number, created_by_user_id, revision_reason,
          currency, incoterms, payment_terms, packaging_conditions, general_remarks, valid_until
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
        RETURNING id`,
        [
          id,
          nextVersion,
          actor.id,
          dto.revisionReason ?? 'Revised quotation',
          dto.currency ?? existing.currency,
          dto.incoterms ?? existing.incoterms,
          dto.paymentTerms ?? existing.payment_terms,
          dto.packagingConditions ?? existing.packaging_conditions,
          dto.generalRemarks ?? existing.general_remarks,
          dto.validUntil ?? existing.valid_until,
        ],
      );

      for (let i = 0; i < dto.items.length; i++) {
        const it = dto.items[i];
        await client.query(
          `INSERT INTO quotation_items (
            quotation_version_id, rfq_item_id, product_id, line_number, vps_sku,
            product_description, material, dimensions, thumbnail_url,
            quoted_quantity, moq, unit_price, currency, lead_time, remarks
          )
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
          [
            vRes.rows[0].id,
            it.rfqItemId ?? null,
            it.productId ?? null,
            i + 1,
            it.vpsSku.trim(),
            it.productDescription.trim(),
            it.material ?? null,
            it.dimensions ?? null,
            it.thumbnailUrl ?? null,
            it.quotedQuantity,
            it.moq ?? null,
            it.unitPrice,
            it.currency ?? dto.currency ?? existing.currency,
            it.leadTime ?? null,
            it.remarks ?? null,
          ],
        );
      }

      await client.query(
        `UPDATE quotations
         SET current_version = $1,
             status = 'Draft',
             currency = COALESCE($2, currency),
             incoterms = COALESCE($3, incoterms),
             payment_terms = COALESCE($4, payment_terms),
             packaging_conditions = COALESCE($5, packaging_conditions),
             general_remarks = COALESCE($6, general_remarks),
             valid_until = COALESCE($7, valid_until),
             updated_at = NOW()
         WHERE id = $8`,
        [
          nextVersion,
          dto.currency ?? null,
          dto.incoterms ?? null,
          dto.paymentTerms ?? null,
          dto.packagingConditions ?? null,
          dto.generalRemarks ?? null,
          dto.validUntil ?? null,
          id,
        ],
      );
    });

    await this.audit.log({
      actorUserId: actor.id,
      actorRole: actor.role,
      action: 'QUOTATION_REVISED',
      entityType: 'quotation',
      entityId: id,
      metadata: { version: nextVersion },
    });

    return this.getById(id);
  }

  async duplicate(id: string, actor: AuthenticatedUser) {
    const src = await this.getById(id);
    const latest = src.versions[0];
    return this.create(
      {
        rfqId: src.rfq_id ?? undefined,
        customSourcingId: src.custom_sourcing_id ?? undefined,
        buyerCompanyId: src.buyer_company_id,
        currency: latest.currency,
        incoterms: latest.incoterms ?? undefined,
        paymentTerms: latest.payment_terms ?? undefined,
        packagingConditions: latest.packaging_conditions ?? undefined,
        generalRemarks: latest.general_remarks ?? undefined,
        validUntil: latest.valid_until ? String(latest.valid_until).slice(0, 10) : undefined,
        items: latest.items.map((it: any) => ({
          rfqItemId: it.rfq_item_id ?? undefined,
          productId: it.product_id ?? undefined,
          vpsSku: it.vps_sku,
          productDescription: it.product_description,
          material: it.material ?? undefined,
          dimensions: it.dimensions ?? undefined,
          thumbnailUrl: it.thumbnail_url ?? undefined,
          quotedQuantity: it.quoted_quantity,
          moq: it.moq ?? undefined,
          unitPrice: Number(it.unit_price),
          currency: it.currency,
          leadTime: it.lead_time ?? undefined,
          remarks: it.remarks ?? undefined,
        })),
      },
      actor,
    );
  }

  // ---------- Buyer Portal Quotation Interface ----------

  async listBuyerQuotations(
    buyer: AuthenticatedUser,
    page = 1,
    limit = 20,
  ): Promise<QuotationPage<BuyerQuotationListItem>> {
    if (!buyer.companyId) return { items: [], total: 0, page, limit };
    const offset = (page - 1) * limit;
    const [itemsRes, countRes] = await Promise.all([
      this.db.query<BuyerQuotationListItem>(
        `SELECT q.id, q.quotation_number, q.rfq_id, r.rfq_number, q.current_version,
                q.status, q.currency, q.incoterms, q.payment_terms, q.valid_until,
                q.sent_at, q.viewed_at, q.created_at
         FROM quotations q
         LEFT JOIN rfqs r ON r.id = q.rfq_id
         WHERE q.buyer_company_id = $1 AND q.status <> 'Draft'
         ORDER BY q.created_at DESC, q.id DESC
         LIMIT $2 OFFSET $3`,
        [buyer.companyId, limit, offset],
      ),
      this.db.query<{ total: string }>(
        `SELECT COUNT(*) AS total
         FROM quotations
         WHERE buyer_company_id = $1 AND status <> 'Draft'`,
        [buyer.companyId],
      ),
    ]);
    return { items: itemsRes.rows, total: Number(countRes.rows[0].total), page, limit };
  }

  async getBuyerQuotation(id: string, buyer: AuthenticatedUser) {
    const q = await this.getById(id);
    if (q.buyer_company_id !== buyer.companyId || q.status === 'Draft') {
      throw new NotFoundException('Quotation not found');
    }

    if (q.status === 'Sent') {
      await this.db.query(
        `UPDATE quotations SET status = 'Viewed', viewed_at = NOW(), updated_at = NOW() WHERE id = $1`,
        [id],
      );
      q.status = 'Viewed';
    }
    return q;
  }

  /**
   * Records line-item buyer approvals/rejections/revision requests (BRD §9.4 & §9.6).
   * Mandatory Commercial Control: NEVER auto-creates an order.
   */
  async buyerRespond(id: string, dto: RespondQuotationDto, buyer: AuthenticatedUser) {
    const q = await this.getBuyerQuotation(id, buyer);
    if (['Withdrawn', 'Expired'].includes(q.status)) {
      throw new BadRequestException(`Cannot respond to a ${q.status} quotation`);
    }

    const latestVersion = q.versions[0];
    const validItemIds = new Set(latestVersion.items.map((i: any) => i.id));
    for (const d of dto.decisions) {
      if (!validItemIds.has(d.itemId)) {
        throw new BadRequestException(`Item ${d.itemId} does not belong to latest quotation version`);
      }
    }

    const nextQuotationStatus = await this.db.transaction(async (client) => {
      const expiryRes = await client.query<{ expired: boolean }>(
        `SELECT COALESCE(valid_until < CURRENT_DATE, false) AS expired
         FROM quotations
         WHERE id = $1
         FOR UPDATE`,
        [id],
      );
      if (expiryRes.rowCount === 0) throw new NotFoundException('Quotation not found');
      if (expiryRes.rows[0].expired) {
        throw new BadRequestException('Cannot respond to an expired quotation');
      }

      for (const d of dto.decisions) {
        await client.query(
          `UPDATE quotation_items
           SET buyer_decision = $1,
               buyer_confirmed_quantity = COALESCE($2, buyer_confirmed_quantity),
               buyer_comment = COALESCE($3, buyer_comment),
               decided_at = NOW()
           WHERE id = $4`,
          [d.decision, d.confirmedQuantity ?? null, d.comment ?? null, d.itemId],
        );
      }

      const allItemsRes = await client.query<{ buyer_decision: string }>(
        'SELECT buyer_decision FROM quotation_items WHERE quotation_version_id = $1',
        [latestVersion.id],
      );
      const decisions = allItemsRes.rows.map((r) => r.buyer_decision);

      let nextStatus = 'Viewed';
      if (decisions.some((d) => d === 'Revision Requested')) {
        nextStatus = 'Revision Requested';
      } else if (decisions.every((d) => d === 'Approved')) {
        nextStatus = 'Accepted';
      } else if (decisions.every((d) => d === 'Rejected')) {
        nextStatus = 'Rejected';
      } else if (decisions.some((d) => d === 'Approved')) {
        nextStatus = 'Partially Accepted';
      }

      await client.query(
        'UPDATE quotations SET status = $1, updated_at = NOW() WHERE id = $2',
        [nextStatus, id],
      );

      if (q.rfq_id) {
        const rfqStatus =
          nextStatus === 'Revision Requested'
            ? 'Revision Requested'
            : nextStatus === 'Accepted' || nextStatus === 'Partially Accepted'
              ? 'Approved'
              : nextStatus === 'Rejected'
                ? 'Rejected'
                : null;
        if (rfqStatus) {
          await client.query('UPDATE rfqs SET status = $1, updated_at = NOW() WHERE id = $2', [
            rfqStatus,
            q.rfq_id,
          ]);
        }
      }

      return nextStatus;
    });

    await this.audit.log({
      actorUserId: buyer.id,
      actorRole: buyer.role,
      action: 'QUOTATION_BUYER_RESPONDED',
      entityType: 'quotation',
      entityId: id,
      metadata: { status: nextQuotationStatus, decisionCount: dto.decisions.length },
    });

    if (q.created_by_user_id) {
      await this.mail.dispatchToUser(q.created_by_user_id, {
        triggerKey: 'quotation_responded',
        title: `Buyer responded to quotation ${q.quotation_number}`,
        variables: {
          quotationNumber: q.quotation_number,
          status: nextQuotationStatus,
        },
        entityType: 'quotation',
        entityId: id,
      });
    }

    return this.getBuyerQuotation(id, buyer);
  }

  /**
   * Generates the 12-column Quotation Sheet PDF (BRD §9.2) with zero internal supplier data.
   */
  async generatePdf(
    id: string,
    caller: AuthenticatedUser,
  ): Promise<{ filename: string; buffer: Buffer }> {
    const q = await this.getById(id);
    if (caller.role === RoleCode.BUYER) {
      if (q.buyer_company_id !== caller.companyId) {
        throw new ForbiddenException('You do not have access to this quotation');
      }
      if (q.status === 'Draft') {
        throw new NotFoundException('Quotation not found');
      }
    }

    const latest = q.versions[0];
    const buffer = await new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({ margin: 32, size: 'A4', layout: 'landscape' });
      const chunks: Buffer[] = [];
      doc.on('data', (c) => chunks.push(c));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      // Header
      doc.fontSize(16).fillColor('#0F172A').text('VARIANT PRODUCTS SOURCING INC.');
      doc.fontSize(9).fillColor('#475569').text('B2B Commercial Quotation Sheet (India Sourcing Origin)');
      doc.moveDown(0.5);

      const metaY = doc.y;
      doc.fontSize(9).fillColor('#0F172A');
      doc.text(`Quotation #: ${q.quotation_number} (v${latest.version_number})`, 32, metaY);
      doc.text(`RFQ #: ${q.rfq_number || 'N/A'}`, 32, metaY + 13);
      doc.text(`Date: ${new Date(q.created_at).toISOString().slice(0, 10)}`, 32, metaY + 26);
      doc.text(
        `Valid Until: ${latest.valid_until ? String(latest.valid_until).slice(0, 10) : '30 days'}`,
        32,
        metaY + 39,
      );

      doc.text(`Buyer: ${q.buyer_company_name}`, 420, metaY);
      doc.text(`Country: ${q.buyer_country || '-'}`, 420, metaY + 13);
      doc.text(`Incoterms: ${latest.incoterms || '-'}`, 420, metaY + 26);
      doc.text(`Payment Terms: ${latest.payment_terms || '-'}`, 420, metaY + 39);

      doc.y = metaY + 58;
      if (latest.packaging_conditions) {
        doc.text(`Packaging: ${latest.packaging_conditions}`, 32);
      }
      if (latest.general_remarks) {
        doc.text(`Remarks: ${latest.general_remarks}`, 32);
      }
      doc.moveDown(0.6);

      // 12-Column Table Header (BRD §9.2)
      const cols = [
        { label: 'Sr.', x: 32, w: 24 },
        { label: 'Img', x: 56, w: 36 },
        { label: 'VPS SKU', x: 92, w: 68 },
        { label: 'Product Description', x: 160, w: 140 },
        { label: 'Material', x: 300, w: 65 },
        { label: 'Dimensions', x: 365, w: 65 },
        { label: 'Qty', x: 430, w: 40 },
        { label: 'MOQ', x: 470, w: 40 },
        { label: 'Unit Price', x: 510, w: 58 },
        { label: 'Curr', x: 568, w: 36 },
        { label: 'Lead Time', x: 604, w: 65 },
        { label: 'Remarks', x: 669, w: 140 },
      ];

      let y = doc.y;
      doc.rect(32, y, 777, 18).fill('#0F172A');
      doc.fontSize(7.5).fillColor('#FFFFFF');
      for (const c of cols) {
        doc.text(c.label, c.x + 2, y + 5, { width: c.w - 4, lineBreak: false });
      }
      y += 22;

      doc.fontSize(7.5).fillColor('#0F172A');
      for (const item of latest.items) {
        if (y > 520) {
          doc.addPage();
          y = 32;
        }
        const values = [
          String(item.line_number),
          item.thumbnail_url ? 'Image' : '-',
          item.vps_sku,
          item.product_description,
          item.material || '-',
          item.dimensions || '-',
          String(item.quoted_quantity),
          item.moq ? String(item.moq) : '-',
          Number(item.unit_price).toFixed(2),
          item.currency,
          item.lead_time || '-',
          item.remarks || '-',
        ];
        values.forEach((v, idx) => {
          doc.text(v, cols[idx].x + 2, y, { width: cols[idx].w - 4, height: 22 });
        });
        y += 24;
      }

      doc.moveDown(1.5);
      doc
        .fontSize(7.5)
        .fillColor('#64748B')
        .text(
          'Commercial Control Notice: Buyer approval of quoted items does not create a binding Purchase Order until confirmed by Variant Products Sourcing Inc.',
          32,
        );
      doc.end();
    });

    return {
      filename: `${q.quotation_number}-v${latest.version_number}.pdf`,
      buffer,
    };
  }
}
