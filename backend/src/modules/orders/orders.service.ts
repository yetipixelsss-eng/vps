import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { PoolClient } from 'pg';
import { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { AuditService } from '../../core/audit/audit.service';
import { DatabaseService } from '../../core/database/database.service';
import { MailService } from '../../core/mail/mail.service';
import {
  AttachOrderDocumentDto,
  BUYER_VISIBLE_ORDER_STATUSES,
  ConfirmOrderFromQuotationDto,
  UpdateOrderStatusDto,
} from './dto/orders.dto';

export interface OrderRecord {
  id: string;
  order_number: string;
  idempotency_key: string | null;
  buyer_company_id: string;
  rfq_id: string | null;
  quotation_id: string;
  quotation_version_id: string;
  buyer_po_reference: string;
  confirmed_by_user_id: string;
  order_date: string;
  production_deadline: string | null;
  delivery_destination: string;
  incoterms: string;
  payment_terms: string;
  currency: string;
  order_remarks: string | null;
  internal_notes: string | null;
  status: string;
  created_at: Date;
  updated_at: Date;
}

export interface AdminOrderListItem extends OrderRecord {
  buyer_company_name: string;
  quotation_number: string;
}

export interface BuyerOrderListItem {
  id: string;
  order_number: string;
  buyer_po_reference: string;
  order_date: string;
  production_deadline: string | null;
  delivery_destination: string;
  incoterms: string;
  payment_terms: string;
  currency: string;
  status: string;
  created_at: Date;
  updated_at: Date;
  quotation_number: string;
}

export interface OrderPage<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

export interface OrderItemRecord {
  id: string;
  order_id: string;
  quotation_item_id: string | null;
  product_id: string | null;
  vps_sku: string;
  product_description: string;
  confirmed_quantity: number;
  confirmed_unit_price: string;
  currency: string;
  supplier_id: string | null;
  created_at: Date;
}

export interface AdminOrderItem extends OrderItemRecord {
  supplier_code: string | null;
  supplier_name: string | null;
}

export interface BuyerOrderItem {
  id: string;
  product_id: string | null;
  vps_sku: string;
  product_description: string;
  confirmed_quantity: number;
  confirmed_unit_price: string;
  currency: string;
}

export interface OrderMilestone {
  id: string;
  order_id: string;
  status: string;
  title: string;
  notes: string | null;
  is_buyer_visible: boolean;
  updated_by_user_id: string | null;
  created_at: Date;
}

export interface AdminOrderMilestone extends OrderMilestone {
  updated_by_name: string | null;
}

export interface AdminOrderSummary extends OrderRecord {
  buyer_company_name: string;
  quotation_number: string;
  rfq_number: string | null;
}

export interface BuyerOrderMilestone {
  id: string;
  status: string;
  title: string;
  notes: string | null;
  created_at: Date;
}

export interface OrderDocument {
  id: string;
  entity_type: string;
  entity_id: string;
  document_type: string;
  title: string;
  file_url: string;
  mime_type: string | null;
  is_buyer_visible: boolean;
  uploaded_by_user_id: string | null;
  created_at: Date;
}

export interface BuyerOrderDocument {
  id: string;
  document_type: string;
  title: string;
  file_url: string;
  mime_type: string | null;
  created_at: Date;
}

export interface AdminOrderDetails extends AdminOrderSummary {
  items: AdminOrderItem[];
  milestones: AdminOrderMilestone[];
  documents: OrderDocument[];
}

export interface BuyerOrderDetails {
  id: string;
  order_number: string;
  buyer_po_reference: string;
  order_date: string;
  production_deadline: string | null;
  delivery_destination: string;
  incoterms: string;
  payment_terms: string;
  currency: string;
  order_remarks: string | null;
  status: string;
  created_at: Date;
  updated_at: Date;
  quotation_number: string;
  rfq_number: string | null;
  items: BuyerOrderItem[];
  milestones: BuyerOrderMilestone[];
  documents: BuyerOrderDocument[];
}

@Injectable()
export class OrdersService {
  constructor(
    private readonly db: DatabaseService,
    private readonly audit: AuditService,
    private readonly mail: MailService,
  ) {}

  private async nextOrderNumber(client: PoolClient): Promise<string> {
    const year = new Date().getUTCFullYear();
    const num = await this.db.nextDocumentSequence(client, 'ORD', year);
    return `ORD-${year}-${String(num).padStart(4, '0')}`;
  }

  /**
   * Converts an Accepted / Partially Accepted quotation into an Order ONLY after
   * VPS confirms commercial terms, supplier availability, and buyer PO (BRD §9.6 & §12.1).
   */
  async confirmFromQuotation(
    dto: ConfirmOrderFromQuotationDto,
    actor: AuthenticatedUser,
    headerIdempotencyKey?: string,
    ipAddress?: string,
  ): Promise<AdminOrderDetails> {
    if (!dto.commercialTermsConfirmed || !dto.supplierAvailabilityConfirmed) {
      throw new BadRequestException(
        'Commercial Control Gate: commercialTermsConfirmed and supplierAvailabilityConfirmed must both be true',
      );
    }

    const idemKey = (headerIdempotencyKey || dto.idempotencyKey || '').trim() || null;
    if (idemKey) {
      const existing = await this.db.query<{ id: string }>(
        'SELECT id FROM orders WHERE idempotency_key = $1 LIMIT 1',
        [idemKey],
      );
      if ((existing.rowCount ?? 0) > 0) {
        return this.getAdminOrder(existing.rows[0].id);
      }
    }

    const allocMap = new Map<string, string | null>();
    for (const a of dto.supplierAllocations ?? []) {
      allocMap.set(a.quotationItemId, a.supplierId ?? null);
    }

    const createdOrder = await this.db.transaction(async (client) => {
      const qRes = await client.query<any>(
        'SELECT * FROM quotations WHERE id = $1 FOR UPDATE',
        [dto.quotationId],
      );
      if (qRes.rowCount === 0) throw new NotFoundException('Quotation not found');
      const quotation = qRes.rows[0];

      const existingOrderRes = await client.query<{
        id: string;
        idempotency_key: string | null;
      }>(
        'SELECT id, idempotency_key FROM orders WHERE quotation_id = $1 LIMIT 1',
        [quotation.id],
      );
      if ((existingOrderRes.rowCount ?? 0) > 0) {
        const existingOrder = existingOrderRes.rows[0];
        if (idemKey && existingOrder.idempotency_key === idemKey) {
          return { id: existingOrder.id, alreadyExists: true as const };
        }
        throw new ConflictException('An order already exists for this quotation');
      }

      if (!['Accepted', 'Partially Accepted'].includes(quotation.status)) {
        throw new BadRequestException(
          `Quotation must be Accepted or Partially Accepted before creating an order (current: ${quotation.status})`,
        );
      }

      const vRes = await client.query<{ id: string }>(
        `SELECT id FROM quotation_versions
         WHERE quotation_id = $1 AND version_number = $2 LIMIT 1`,
        [quotation.id, quotation.current_version],
      );
      const versionId = vRes.rows[0]?.id;
      if (!versionId) throw new NotFoundException('Active quotation version not found');

      const itemsRes = await client.query<any>(
        `SELECT * FROM quotation_items
         WHERE quotation_version_id = $1 AND buyer_decision = 'Approved'
         ORDER BY line_number ASC`,
        [versionId],
      );
      if (itemsRes.rowCount === 0) {
        throw new BadRequestException('No buyer-approved line items found on this quotation');
      }

      const orderNumber = await this.nextOrderNumber(client);
      const ordRes = await client.query<{ id: string }>(
        `INSERT INTO orders (
          order_number, idempotency_key, buyer_company_id, rfq_id, quotation_id,
          quotation_version_id, buyer_po_reference, confirmed_by_user_id,
          production_deadline, delivery_destination, incoterms, payment_terms,
          currency, order_remarks, internal_notes, status
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,'Confirmed')
        RETURNING id`,
        [
          orderNumber,
          idemKey,
          quotation.buyer_company_id,
          quotation.rfq_id ?? null,
          quotation.id,
          versionId,
          dto.buyerPoReference.trim(),
          actor.id,
          dto.productionDeadline ?? null,
          dto.deliveryDestination.trim(),
          dto.incoterms.trim(),
          dto.paymentTerms.trim(),
          quotation.currency,
          dto.orderRemarks ?? null,
          dto.internalNotes ?? null,
        ],
      );

      const newOrderId = ordRes.rows[0].id;
      for (const qi of itemsRes.rows) {
        const qty = qi.buyer_confirmed_quantity ?? qi.quoted_quantity;
        await client.query(
          `INSERT INTO order_items (
            order_id, quotation_item_id, product_id, vps_sku, product_description,
            confirmed_quantity, confirmed_unit_price, currency, supplier_id
          )
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
          [
            newOrderId,
            qi.id,
            qi.product_id ?? null,
            qi.vps_sku,
            qi.product_description,
            qty,
            qi.unit_price,
            qi.currency,
            allocMap.get(qi.id) ?? null,
          ],
        );
      }

      await client.query(
        `INSERT INTO order_milestones (order_id, status, title, notes, is_buyer_visible, updated_by_user_id)
         VALUES ($1, 'Confirmed', 'Order confirmed', $2, true, $3)`,
        [newOrderId, `Confirmed against PO ${dto.buyerPoReference}`, actor.id],
      );

      if (quotation.rfq_id) {
        await client.query(
          `UPDATE rfqs SET status = 'Converted', updated_at = NOW() WHERE id = $1`,
          [quotation.rfq_id],
        );
        await client.query(
          `INSERT INTO rfq_status_history (rfq_id, to_status, changed_by_user_id, remarks)
           VALUES ($1, 'Converted', $2, $3)`,
          [quotation.rfq_id, actor.id, `Converted to order ${orderNumber}`],
        );
      }

      return { id: newOrderId, orderNumber, quotation, alreadyExists: false as const };
    });

    if (createdOrder.alreadyExists) {
      return this.getAdminOrder(createdOrder.id);
    }

    await this.audit.log({
      actorUserId: actor.id,
      actorRole: actor.role,
      action: 'ORDER_CONFIRMED',
      entityType: 'order',
      entityId: createdOrder.id,
      metadata: {
        quotationId: dto.quotationId,
        buyerPoReference: dto.buyerPoReference,
      },
      ipAddress,
    });

    await this.mail.dispatchToBuyerCompany(createdOrder.quotation.buyer_company_id, {
      triggerKey: 'order_confirmed',
      title: `Order ${createdOrder.orderNumber} confirmed`,
      variables: {
        orderNumber: createdOrder.orderNumber,
        buyerPoReference: dto.buyerPoReference,
      },
      entityType: 'order',
      entityId: createdOrder.id,
    });

    return this.getAdminOrder(createdOrder.id);
  }

  // ---------- Internal CRM Order Execution ----------

  async listAdminOrders(
    status?: string,
    page = 1,
    limit = 20,
  ): Promise<OrderPage<AdminOrderListItem>> {
    const offset = (page - 1) * limit;
    const params: unknown[] = [];
    const where = status ? (params.push(status), 'WHERE o.status = $1') : '';

    const [itemsRes, countRes] = await Promise.all([
      this.db.query<AdminOrderListItem>(
        `SELECT o.*, c.company_name AS buyer_company_name, q.quotation_number
         FROM orders o
         JOIN companies c ON c.id = o.buyer_company_id
         JOIN quotations q ON q.id = o.quotation_id
         ${where}
         ORDER BY o.created_at DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset],
      ),
      this.db.query<{ total: string }>(`SELECT COUNT(*) AS total FROM orders o ${where}`, params),
    ]);

    return { items: itemsRes.rows, total: Number(countRes.rows[0].total), page, limit };
  }

  async getAdminOrder(id: string): Promise<AdminOrderDetails> {
    const oRes = await this.db.query<AdminOrderSummary>(
      `SELECT o.*, c.company_name AS buyer_company_name, q.quotation_number, r.rfq_number
       FROM orders o
       JOIN companies c ON c.id = o.buyer_company_id
       JOIN quotations q ON q.id = o.quotation_id
       LEFT JOIN rfqs r ON r.id = o.rfq_id
       WHERE o.id = $1
       LIMIT 1`,
      [id],
    );
    if (oRes.rowCount === 0) throw new NotFoundException('Order not found');

    const [itemsRes, milestonesRes, docsRes] = await Promise.all([
      this.db.query<AdminOrderItem>(
        `SELECT oi.*, s.supplier_code, s.company_name AS supplier_name
         FROM order_items oi
         LEFT JOIN suppliers s ON s.id = oi.supplier_id
         WHERE oi.order_id = $1
         ORDER BY oi.created_at ASC`,
        [id],
      ),
      this.db.query<AdminOrderMilestone>(
        `SELECT m.*, u.full_name AS updated_by_name
         FROM order_milestones m
         LEFT JOIN users u ON u.id = m.updated_by_user_id
         WHERE m.order_id = $1
         ORDER BY m.created_at ASC`,
        [id],
      ),
      this.db.query<OrderDocument>(
        `SELECT * FROM documents WHERE entity_type = 'order' AND entity_id = $1 ORDER BY created_at DESC`,
        [id],
      ),
    ]);

    return {
      ...oRes.rows[0],
      items: itemsRes.rows,
      milestones: milestonesRes.rows,
      documents: docsRes.rows,
    };
  }

  async updateStatus(
    id: string,
    dto: UpdateOrderStatusDto,
    actor: AuthenticatedUser,
    ipAddress?: string,
  ): Promise<AdminOrderDetails> {
    const existing = await this.db.query<{
      id: string;
      order_number: string;
      buyer_company_id: string;
    }>(
      'SELECT id, order_number, buyer_company_id FROM orders WHERE id = $1 LIMIT 1',
      [id],
    );
    if (existing.rowCount === 0) throw new NotFoundException('Order not found');

    const isBuyerVisible =
      dto.isBuyerVisible ?? BUYER_VISIBLE_ORDER_STATUSES.has(dto.status);

    await this.db.transaction(async (client) => {
      await client.query(
        'UPDATE orders SET status = $1, updated_at = NOW() WHERE id = $2',
        [dto.status, id],
      );
      await client.query(
        `INSERT INTO order_milestones (order_id, status, title, notes, is_buyer_visible, updated_by_user_id)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          id,
          dto.status,
          dto.milestoneTitle || dto.status,
          dto.notes ?? null,
          isBuyerVisible,
          actor.id,
        ],
      );
    });

    await this.audit.log({
      actorUserId: actor.id,
      actorRole: actor.role,
      action: 'ORDER_STATUS_UPDATED',
      entityType: 'order',
      entityId: id,
      metadata: { status: dto.status, isBuyerVisible },
      ipAddress,
    });

    if (isBuyerVisible) {
      await this.mail.dispatchToBuyerCompany(existing.rows[0].buyer_company_id, {
        triggerKey: 'order_milestone_updated',
        title: `Order ${existing.rows[0].order_number} milestone updated`,
        variables: {
          orderNumber: existing.rows[0].order_number,
          milestone: dto.milestoneTitle || dto.status,
        },
        entityType: 'order',
        entityId: id,
      });
    }

    return this.getAdminOrder(id);
  }

  async attachDocument(
    id: string,
    dto: AttachOrderDocumentDto,
    actor: AuthenticatedUser,
  ): Promise<OrderDocument> {
    const existing = await this.db.query('SELECT id FROM orders WHERE id = $1 LIMIT 1', [id]);
    if (existing.rowCount === 0) throw new NotFoundException('Order not found');

    const res = await this.db.query<OrderDocument>(
      `INSERT INTO documents (
        entity_type, entity_id, document_type, title, file_url, mime_type,
        is_buyer_visible, uploaded_by_user_id
      )
      VALUES ('order', $1, $2, $3, $4, $5, $6, $7)
      RETURNING *`,
      [
        id,
        dto.documentType,
        dto.title.trim(),
        dto.fileUrl.trim(),
        dto.mimeType ?? null,
        dto.isBuyerVisible ?? false,
        actor.id,
      ],
    );

    await this.audit.log({
      actorUserId: actor.id,
      actorRole: actor.role,
      action: 'ORDER_DOCUMENT_ATTACHED',
      entityType: 'order',
      entityId: id,
      metadata: { documentType: dto.documentType, isBuyerVisible: dto.isBuyerVisible ?? false },
    });

    return res.rows[0];
  }

  // ---------- Buyer Portal Order Tracking (Strictly Authorized Data Only) ----------

  async listBuyerOrders(
    buyer: AuthenticatedUser,
    page = 1,
    limit = 20,
  ): Promise<OrderPage<BuyerOrderListItem>> {
    if (!buyer.companyId) return { items: [], total: 0, page, limit };
    const offset = (page - 1) * limit;
    const [itemsRes, countRes] = await Promise.all([
      this.db.query<BuyerOrderListItem>(
        `SELECT o.id, o.order_number, o.buyer_po_reference, o.order_date,
                o.production_deadline, o.delivery_destination, o.incoterms,
                o.payment_terms, o.currency, o.status, o.created_at, o.updated_at,
                q.quotation_number
         FROM orders o
         JOIN quotations q ON q.id = o.quotation_id
         WHERE o.buyer_company_id = $1
         ORDER BY o.created_at DESC, o.id DESC
         LIMIT $2 OFFSET $3`,
        [buyer.companyId, limit, offset],
      ),
      this.db.query<{ total: string }>(
        'SELECT COUNT(*) AS total FROM orders WHERE buyer_company_id = $1',
        [buyer.companyId],
      ),
    ]);
    return { items: itemsRes.rows, total: Number(countRes.rows[0].total), page, limit };
  }

  async getBuyerOrder(
    id: string,
    buyer: AuthenticatedUser,
  ): Promise<BuyerOrderDetails> {
    const oRes = await this.db.query<Omit<
      BuyerOrderDetails,
      'items' | 'milestones' | 'documents'
    >>(
      `SELECT o.id, o.order_number, o.buyer_po_reference, o.order_date,
              o.production_deadline, o.delivery_destination, o.incoterms,
              o.payment_terms, o.currency, o.order_remarks, o.status,
              o.created_at, o.updated_at, q.quotation_number, r.rfq_number
       FROM orders o
       JOIN quotations q ON q.id = o.quotation_id
       LEFT JOIN rfqs r ON r.id = o.rfq_id
       WHERE o.id = $1 AND o.buyer_company_id = $2
       LIMIT 1`,
      [id, buyer.companyId],
    );
    if (oRes.rowCount === 0) throw new NotFoundException('Order not found');

    // Never select supplier_id on order_items; only select buyer-visible milestones & documents
    const [itemsRes, milestonesRes, docsRes] = await Promise.all([
      this.db.query<BuyerOrderItem>(
        `SELECT id, product_id, vps_sku, product_description,
                confirmed_quantity, confirmed_unit_price, currency
         FROM order_items
         WHERE order_id = $1
         ORDER BY created_at ASC`,
        [id],
      ),
      this.db.query<BuyerOrderMilestone>(
        `SELECT id, status, title, notes, created_at
         FROM order_milestones
         WHERE order_id = $1 AND is_buyer_visible = true
         ORDER BY created_at ASC`,
        [id],
      ),
      this.db.query<BuyerOrderDocument>(
        `SELECT id, document_type, title, file_url, mime_type, created_at
         FROM documents
         WHERE entity_type = 'order' AND entity_id = $1 AND is_buyer_visible = true
         ORDER BY created_at DESC`,
        [id],
      ),
    ]);

    return {
      ...oRes.rows[0],
      items: itemsRes.rows,
      milestones: milestonesRes.rows,
      documents: docsRes.rows,
    };
  }
}
