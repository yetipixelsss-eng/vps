import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { AuditService } from '../../core/audit/audit.service';
import { DatabaseService } from '../../core/database/database.service';
import {
  ConvertDevToProductDto,
  CreateDevelopmentDto,
  CreateInspectionDto,
  CreateShipmentDto,
  DashboardFilterDto,
  UpdateDevelopmentDto,
  UpdateInspectionDto,
  UpdateShipmentDto,
} from './dto/operations.dto';

export interface DevelopmentRecord {
  id: string;
  dev_code: string;
  buyer_company_id: string | null;
  reference_product_id: string | null;
  merchandiser_user_id: string | null;
  supplier_id: string | null;
  title: string;
  material: string | null;
  finish: string | null;
  dimensions: string | null;
  specifications: string | null;
  drawings_images: unknown;
  sample_status: string | null;
  buyer_approved: boolean;
  supplier_communication: string | null;
  status: string;
  converted_product_id: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface DevelopmentListRecord extends DevelopmentRecord {
  buyer_company_name: string | null;
  merchandiser_name: string | null;
}

export interface OperationsPage<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

export interface InspectionRecord {
  id: string;
  order_id: string;
  product_id: string | null;
  inspector_user_id: string | null;
  inspection_date: Date;
  inspected_quantity: number;
  defects_found: string | null;
  corrective_actions: string | null;
  outcome: string;
  images: unknown;
  report_url: string | null;
  notes: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface InspectionListRecord extends InspectionRecord {
  order_number: string;
  inspector_name: string | null;
}

export interface ShipmentRecord {
  id: string;
  order_id: string;
  destination: string;
  estimated_dispatch_date: Date | null;
  actual_dispatch_date: Date | null;
  carrier_name: string | null;
  tracking_number: string | null;
  status: string;
  notes: string | null;
  updated_by_user_id: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface ShipmentListRecord extends ShipmentRecord {
  order_number: string;
}

@Injectable()
export class OperationsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly audit: AuditService,
  ) {}

  // ---------- 11-KPI Filterable CRM Dashboard (BRD §11.1) ----------

  async getDashboardMetrics(filter: DashboardFilterDto) {
    const from = filter.from ? new Date(filter.from) : new Date(Date.now() - 30 * 86400_000);
    const to = filter.to
      ? new Date(
          /^\d{4}-\d{2}-\d{2}$/.test(filter.to)
            ? `${filter.to}T23:59:59.999Z`
            : filter.to,
        )
      : new Date();

    const res = await this.db.query(
      `SELECT
        (SELECT COUNT(*) FROM companies WHERE company_type = 'BUYER')::int AS total_buyers,
        (SELECT COUNT(*) FROM companies WHERE company_type = 'BUYER' AND created_at BETWEEN $1 AND $2)::int AS new_buyers,
        (SELECT COUNT(*) FROM rfqs WHERE created_at BETWEEN $1 AND $2)::int AS total_rfqs,
        (SELECT COUNT(*) FROM rfqs WHERE status IN ('Submitted', 'Under Review', 'Supplier Enquiry', 'Revision Requested'))::int AS pending_rfqs,
        (SELECT COUNT(*) FROM quotations WHERE sent_at IS NOT NULL AND sent_at BETWEEN $1 AND $2)::int AS quotations_sent,
        (SELECT COUNT(*) FROM quotations WHERE status IN ('Sent', 'Viewed', 'Revision Requested'))::int AS pending_quotations,
        (SELECT COUNT(*) FROM quotations WHERE status IN ('Accepted', 'Partially Accepted'))::int AS approved_quotations,
        (SELECT COUNT(*) FROM orders WHERE status NOT IN ('Closed', 'Delivered'))::int AS active_orders,
        (SELECT COUNT(*) FROM orders WHERE status IN ('Confirmed', 'Supplier Assigned', 'Production Pending'))::int AS pending_production,
        (SELECT COUNT(*) FROM orders WHERE status IN ('Production Completed', 'Quality Inspection', 'Rework Required'))::int AS pending_inspection,
        (SELECT COUNT(*) FROM orders WHERE status IN ('Dispatched', 'Delivered') AND updated_at BETWEEN $1 AND $2)::int AS shipments_dispatched`,
      [from, to],
    );

    const row = res.rows[0];
    return {
      period: { from: from.toISOString(), to: to.toISOString() },
      totalBuyers: row.total_buyers,
      newBuyers: row.new_buyers,
      totalRfqs: row.total_rfqs,
      pendingRfqs: row.pending_rfqs,
      quotationsSent: row.quotations_sent,
      pendingQuotations: row.pending_quotations,
      approvedQuotations: row.approved_quotations,
      activeOrders: row.active_orders,
      pendingProduction: row.pending_production,
      pendingInspection: row.pending_inspection,
      shipmentsDispatched: row.shipments_dispatched,
    };
  }

  // ---------- Merchandising & Product Development (BRD §13) ----------

  async listDevelopment(
    page = 1,
    limit = 20,
  ): Promise<OperationsPage<DevelopmentListRecord>> {
    const offset = (page - 1) * limit;
    const [itemsRes, countRes] = await Promise.all([
      this.db.query<DevelopmentListRecord>(
        `SELECT d.*, c.company_name AS buyer_company_name, u.full_name AS merchandiser_name
         FROM development_records d
         LEFT JOIN companies c ON c.id = d.buyer_company_id
         LEFT JOIN users u ON u.id = d.merchandiser_user_id
         ORDER BY d.created_at DESC, d.id DESC
         LIMIT $1 OFFSET $2`,
        [limit, offset],
      ),
      this.db.query<{ total: string }>(
        'SELECT COUNT(*) AS total FROM development_records',
      ),
    ]);
    return { items: itemsRes.rows, total: Number(countRes.rows[0].total), page, limit };
  }

  async createDevelopment(
    dto: CreateDevelopmentDto,
    actor: AuthenticatedUser,
  ): Promise<DevelopmentRecord> {
    const res = await this.db.transaction(async (client) => {
      const seq = await this.db.nextDocumentSequence(client, 'DEV');
      const devCode = `DEV-${String(seq).padStart(4, '0')}`;

      return client.query<DevelopmentRecord>(
        `INSERT INTO development_records (
          dev_code, buyer_company_id, reference_product_id, merchandiser_user_id,
          supplier_id, title, material, finish, dimensions, specifications,
          drawings_images, sample_status
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12)
        RETURNING *`,
        [
          devCode,
          dto.buyerCompanyId ?? null,
          dto.referenceProductId ?? null,
          dto.merchandiserUserId ?? actor.id,
          dto.supplierId ?? null,
          dto.title.trim(),
          dto.material ?? null,
          dto.finish ?? null,
          dto.dimensions ?? null,
          dto.specifications ?? null,
          JSON.stringify(dto.drawingsImages ?? []),
          dto.sampleStatus ?? null,
        ],
      );
    });
    const devCode = res.rows[0].dev_code;

    await this.audit.log({
      actorUserId: actor.id,
      actorRole: actor.role,
      action: 'DEVELOPMENT_CREATED',
      entityType: 'development_record',
      entityId: res.rows[0].id,
      metadata: { devCode },
    });
    return res.rows[0];
  }

  async updateDevelopment(
    id: string,
    dto: UpdateDevelopmentDto,
    actor: AuthenticatedUser,
  ): Promise<DevelopmentRecord> {
    const res = await this.db.query<DevelopmentRecord>(
      `UPDATE development_records
       SET status = COALESCE($1, status),
           sample_status = COALESCE($2, sample_status),
           buyer_approved = COALESCE($3, buyer_approved),
           supplier_communication = COALESCE($4, supplier_communication),
           merchandiser_user_id = COALESCE($5, merchandiser_user_id),
           supplier_id = COALESCE($6, supplier_id),
           updated_at = NOW()
       WHERE id = $7
       RETURNING *`,
      [
        dto.status ?? null,
        dto.sampleStatus ?? null,
        dto.buyerApproved ?? null,
        dto.supplierCommunication ?? null,
        dto.merchandiserUserId ?? null,
        dto.supplierId ?? null,
        id,
      ],
    );
    if (res.rowCount === 0) throw new NotFoundException('Development record not found');

    await this.audit.log({
      actorUserId: actor.id,
      actorRole: actor.role,
      action: 'DEVELOPMENT_UPDATED',
      entityType: 'development_record',
      entityId: id,
    });
    return res.rows[0];
  }

  async convertDevelopmentToProduct(
    id: string,
    dto: ConvertDevToProductDto,
    actor: AuthenticatedUser,
  ) {
    const devRes = await this.db.query<any>(
      'SELECT * FROM development_records WHERE id = $1 LIMIT 1',
      [id],
    );
    if (devRes.rowCount === 0) throw new NotFoundException('Development record not found');
    const dev = devRes.rows[0];
    if (dev.status !== 'Approved' && !dev.buyer_approved) {
      throw new BadRequestException('Development record must be Approved before converting to catalogue product');
    }

    const sku = dto.vpsSku.trim().toUpperCase();
    const slug = `${dev.title}-${sku}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

    const product = await this.db.transaction(async (client) => {
      const inserted = await client.query(
        `INSERT INTO products (
          vps_sku, slug, name, category_id, full_description, material, finish,
          status, supplier_id
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, 'Draft', $8)
        RETURNING *`,
        [
          sku,
          slug,
          dev.title,
          dto.categoryId,
          dev.specifications ?? null,
          dev.material ?? null,
          dev.finish ?? null,
          dev.supplier_id ?? null,
        ],
      );
      await client.query(
        `UPDATE development_records SET converted_product_id = $1, updated_at = NOW() WHERE id = $2`,
        [inserted.rows[0].id, id],
      );
      return inserted.rows[0];
    });

    await this.audit.log({
      actorUserId: actor.id,
      actorRole: actor.role,
      action: 'DEVELOPMENT_CONVERTED_TO_PRODUCT',
      entityType: 'development_record',
      entityId: id,
      metadata: { productId: product.id, vpsSku: sku },
    });
    return product;
  }

  // ---------- Quality Control Inspections (BRD §14) ----------

  async listInspections(
    orderId?: string,
    page = 1,
    limit = 20,
  ): Promise<OperationsPage<InspectionListRecord>> {
    const params: unknown[] = [];
    const where = orderId ? (params.push(orderId), 'WHERE i.order_id = $1') : '';
    const offset = (page - 1) * limit;
    const [itemsRes, countRes] = await Promise.all([
      this.db.query<InspectionListRecord>(
        `SELECT i.*, o.order_number, u.full_name AS inspector_name
         FROM inspections i
         JOIN orders o ON o.id = i.order_id
         LEFT JOIN users u ON u.id = i.inspector_user_id
         ${where}
         ORDER BY i.inspection_date DESC, i.created_at DESC, i.id DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset],
      ),
      this.db.query<{ total: string }>(
        `SELECT COUNT(*) AS total FROM inspections i ${where}`,
        params,
      ),
    ]);
    return { items: itemsRes.rows, total: Number(countRes.rows[0].total), page, limit };
  }

  async createInspection(
    dto: CreateInspectionDto,
    actor: AuthenticatedUser,
  ): Promise<InspectionRecord> {
    const ord = await this.db.query('SELECT id FROM orders WHERE id = $1', [dto.orderId]);
    if (ord.rowCount === 0) throw new NotFoundException('Order not found');

    const res = await this.db.query<InspectionRecord>(
      `INSERT INTO inspections (
        order_id, product_id, inspector_user_id, inspection_date,
        inspected_quantity, defects_found, corrective_actions, outcome,
        images, report_url, notes
      )
      VALUES ($1,$2,$3,COALESCE($4::date, CURRENT_DATE),$5,$6,$7,$8,$9::jsonb,$10,$11)
      RETURNING *`,
      [
        dto.orderId,
        dto.productId ?? null,
        actor.id,
        dto.inspectionDate ?? null,
        dto.inspectedQuantity,
        dto.defectsFound ?? null,
        dto.correctiveActions ?? null,
        dto.outcome ?? 'Pending',
        JSON.stringify(dto.images ?? []),
        dto.reportUrl ?? null,
        dto.notes ?? null,
      ],
    );

    await this.audit.log({
      actorUserId: actor.id,
      actorRole: actor.role,
      action: 'QC_INSPECTION_CREATED',
      entityType: 'inspection',
      entityId: res.rows[0].id,
      metadata: { orderId: dto.orderId, outcome: res.rows[0].outcome },
    });
    return res.rows[0];
  }

  async updateInspection(
    id: string,
    dto: UpdateInspectionDto,
    actor: AuthenticatedUser,
  ): Promise<InspectionRecord> {
    const res = await this.db.query<InspectionRecord>(
      `UPDATE inspections
       SET outcome = COALESCE($1, outcome),
           defects_found = COALESCE($2, defects_found),
           corrective_actions = COALESCE($3, corrective_actions),
           report_url = COALESCE($4, report_url),
           notes = COALESCE($5, notes),
           updated_at = NOW()
       WHERE id = $6
       RETURNING *`,
      [
        dto.outcome ?? null,
        dto.defectsFound ?? null,
        dto.correctiveActions ?? null,
        dto.reportUrl ?? null,
        dto.notes ?? null,
        id,
      ],
    );
    if (res.rowCount === 0) throw new NotFoundException('Inspection record not found');

    await this.audit.log({
      actorUserId: actor.id,
      actorRole: actor.role,
      action: 'QC_INSPECTION_UPDATED',
      entityType: 'inspection',
      entityId: id,
      metadata: { outcome: res.rows[0].outcome },
    });
    return res.rows[0];
  }

  // ---------- Logistics & Shipments (BRD §15) ----------

  async listShipments(
    orderId?: string,
    page = 1,
    limit = 20,
  ): Promise<OperationsPage<ShipmentListRecord>> {
    const params: unknown[] = [];
    const where = orderId ? (params.push(orderId), 'WHERE s.order_id = $1') : '';
    const offset = (page - 1) * limit;
    const [itemsRes, countRes] = await Promise.all([
      this.db.query<ShipmentListRecord>(
        `SELECT s.*, o.order_number
         FROM shipments s
         JOIN orders o ON o.id = s.order_id
         ${where}
         ORDER BY s.created_at DESC, s.id DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset],
      ),
      this.db.query<{ total: string }>(
        `SELECT COUNT(*) AS total FROM shipments s ${where}`,
        params,
      ),
    ]);
    return { items: itemsRes.rows, total: Number(countRes.rows[0].total), page, limit };
  }

  async createShipment(
    dto: CreateShipmentDto,
    actor: AuthenticatedUser,
  ): Promise<ShipmentRecord> {
    const ord = await this.db.query('SELECT id FROM orders WHERE id = $1', [dto.orderId]);
    if (ord.rowCount === 0) throw new NotFoundException('Order not found');

    const res = await this.db.query<ShipmentRecord>(
      `INSERT INTO shipments (
        order_id, destination, estimated_dispatch_date, actual_dispatch_date,
        carrier_name, tracking_number, status, notes, updated_by_user_id
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
      RETURNING *`,
      [
        dto.orderId,
        dto.destination.trim(),
        dto.estimatedDispatchDate ?? null,
        dto.actualDispatchDate ?? null,
        dto.carrierName ?? null,
        dto.trackingNumber ?? null,
        dto.status ?? 'Pending',
        dto.notes ?? null,
        actor.id,
      ],
    );

    await this.audit.log({
      actorUserId: actor.id,
      actorRole: actor.role,
      action: 'SHIPMENT_CREATED',
      entityType: 'shipment',
      entityId: res.rows[0].id,
      metadata: { orderId: dto.orderId, status: res.rows[0].status },
    });
    return res.rows[0];
  }

  async updateShipment(
    id: string,
    dto: UpdateShipmentDto,
    actor: AuthenticatedUser,
  ): Promise<ShipmentRecord> {
    const res = await this.db.query<ShipmentRecord>(
      `UPDATE shipments
       SET status = COALESCE($1, status),
           actual_dispatch_date = COALESCE($2, actual_dispatch_date),
           carrier_name = COALESCE($3, carrier_name),
           tracking_number = COALESCE($4, tracking_number),
           notes = COALESCE($5, notes),
           updated_by_user_id = $6,
           updated_at = NOW()
       WHERE id = $7
       RETURNING *`,
      [
        dto.status ?? null,
        dto.actualDispatchDate ?? null,
        dto.carrierName ?? null,
        dto.trackingNumber ?? null,
        dto.notes ?? null,
        actor.id,
        id,
      ],
    );
    if (res.rowCount === 0) throw new NotFoundException('Shipment record not found');

    await this.audit.log({
      actorUserId: actor.id,
      actorRole: actor.role,
      action: 'SHIPMENT_UPDATED',
      entityType: 'shipment',
      entityId: id,
      metadata: { status: res.rows[0].status },
    });
    return res.rows[0];
  }
}
