import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { stringify } from 'csv-stringify/sync';
import { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { AuditService } from '../../core/audit/audit.service';
import { DatabaseService } from '../../core/database/database.service';
import { UpdateBuyerCrmDto, UpdateMyBuyerProfileDto } from './dto/buyers.dto';

@Injectable()
export class BuyersService {
  constructor(
    private readonly db: DatabaseService,
    private readonly audit: AuditService,
  ) {}

  // ---------- Buyer Self-Service Portal (Never exposes internal_notes) ----------

  async getMyProfile(user: AuthenticatedUser) {
    if (!user.companyId) {
      throw new NotFoundException('No buyer company linked to this account');
    }
    const res = await this.db.query(
      `SELECT id, company_name, business_type, country, website, address,
              product_interest, is_active, created_at, updated_at
       FROM companies
       WHERE id = $1 AND company_type = 'BUYER'
       LIMIT 1`,
      [user.companyId],
    );
    if (res.rowCount === 0) throw new NotFoundException('Buyer company not found');
    return res.rows[0];
  }

  async updateMyProfile(user: AuthenticatedUser, dto: UpdateMyBuyerProfileDto) {
    if (!user.companyId) {
      throw new NotFoundException('No buyer company linked to this account');
    }
    const res = await this.db.query(
      `UPDATE companies
       SET company_name = COALESCE($1, company_name),
           business_type = COALESCE($2, business_type),
           country = COALESCE($3, country),
           website = COALESCE($4, website),
           address = COALESCE($5, address),
           product_interest = COALESCE($6, product_interest),
           updated_at = NOW()
       WHERE id = $7 AND company_type = 'BUYER'
       RETURNING id, company_name, business_type, country, website, address, product_interest, updated_at`,
      [
        dto.companyName ?? null,
        dto.businessType ?? null,
        dto.country ?? null,
        dto.website ?? null,
        dto.address ?? null,
        dto.productInterest ?? null,
        user.companyId,
      ],
    );
    return res.rows[0];
  }

  async listSavedProducts(user: AuthenticatedUser, page = 1, limit = 20) {
    if (!user.companyId) return { items: [], total: 0, page, limit };
    const offset = (page - 1) * limit;
    const [itemsRes, countRes] = await Promise.all([
      this.db.query(
        `SELECT p.id, p.vps_sku, p.slug, p.name, p.material, p.finish, p.colour,
                p.moq, p.short_description, bsp.created_at AS saved_at,
                (SELECT image_url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC, pi.sort_order ASC LIMIT 1) AS primary_image
         FROM buyer_saved_products bsp
         JOIN products p ON p.id = bsp.product_id
         WHERE bsp.company_id = $1 AND p.status = 'Active'
         ORDER BY bsp.created_at DESC, p.id DESC
         LIMIT $2 OFFSET $3`,
        [user.companyId, limit, offset],
      ),
      this.db.query<{ total: string }>(
        `SELECT COUNT(*) AS total
         FROM buyer_saved_products bsp
         JOIN products p ON p.id = bsp.product_id
         WHERE bsp.company_id = $1 AND p.status = 'Active'`,
        [user.companyId],
      ),
    ]);
    return { items: itemsRes.rows, total: Number(countRes.rows[0].total), page, limit };
  }

  async saveProduct(user: AuthenticatedUser, productId: string) {
    if (!user.companyId) {
      throw new BadRequestException('Buyer company required to save products');
    }
    const prod = await this.db.query(
      `SELECT id FROM products WHERE id = $1 AND status = 'Active' LIMIT 1`,
      [productId],
    );
    if (prod.rowCount === 0) throw new NotFoundException('Active product not found');

    await this.db.query(
      `INSERT INTO buyer_saved_products (company_id, user_id, product_id)
       VALUES ($1, $2, $3)
       ON CONFLICT (company_id, product_id) DO NOTHING`,
      [user.companyId, user.id, productId],
    );
    return { message: 'Product saved to shortlist', productId };
  }

  async removeSavedProduct(user: AuthenticatedUser, productId: string) {
    if (!user.companyId) return { message: 'Removed' };
    await this.db.query(
      'DELETE FROM buyer_saved_products WHERE company_id = $1 AND product_id = $2',
      [user.companyId, productId],
    );
    return { message: 'Product removed from shortlist', productId };
  }

  // ---------- Internal VPS CRM Buyer Management ----------

  async listBuyersCrm(search?: string, page = 1, limit = 20) {
    const offset = (page - 1) * limit;
    const params: unknown[] = [];
    let searchSql = '';
    if (search) {
      params.push(`%${search.trim()}%`);
      searchSql = `AND (c.company_name ILIKE $1 OR c.country ILIKE $1)`;
    }

    const [itemsRes, countRes] = await Promise.all([
      this.db.query(
        `SELECT c.*,
                am.full_name AS account_manager_name,
                (SELECT COUNT(*) FROM users u WHERE u.company_id = c.id) AS user_count
         FROM companies c
         LEFT JOIN users am ON am.id = c.account_manager_id
         WHERE c.company_type = 'BUYER' ${searchSql}
         ORDER BY c.created_at DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset],
      ),
      this.db.query<{ total: string }>(
        `SELECT COUNT(*) AS total FROM companies c WHERE c.company_type = 'BUYER' ${searchSql}`,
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

  async getBuyerCrm(companyId: string) {
    const companyRes = await this.db.query(
      `SELECT c.*, am.full_name AS account_manager_name
       FROM companies c
       LEFT JOIN users am ON am.id = c.account_manager_id
       WHERE c.id = $1 AND c.company_type = 'BUYER'
       LIMIT 1`,
      [companyId],
    );
    if (companyRes.rowCount === 0) throw new NotFoundException('Buyer company not found');

    const contactsRes = await this.db.query(
      `SELECT id, full_name, email, phone, email_verified, is_active, is_approved, last_login_at, created_at
       FROM users
       WHERE company_id = $1
       ORDER BY created_at ASC`,
      [companyId],
    );

    return { ...companyRes.rows[0], contacts: contactsRes.rows };
  }

  async updateBuyerCrm(
    companyId: string,
    dto: UpdateBuyerCrmDto,
    actor: AuthenticatedUser,
    ipAddress?: string,
  ) {
    const res = await this.db.transaction(async (client) => {
      if (dto.accountManagerId != null) {
        const accountManager = await client.query(
          `SELECT u.id
           FROM users u
           JOIN roles r ON r.id = u.role_id
           WHERE u.id = $1 AND u.is_active = true AND r.is_internal = true
           FOR UPDATE OF u`,
          [dto.accountManagerId],
        );
        if (accountManager.rowCount === 0) {
          throw new NotFoundException('Active internal account manager not found');
        }
      }

      return client.query(
        `UPDATE companies
         SET company_name = COALESCE($1, company_name),
             business_type = COALESCE($2, business_type),
             country = COALESCE($3, country),
             website = COALESCE($4, website),
             address = COALESCE($5, address),
             product_interest = COALESCE($6, product_interest),
             account_manager_id = COALESCE($7, account_manager_id),
             internal_notes = COALESCE($8, internal_notes),
             is_active = COALESCE($9, is_active),
             updated_at = NOW()
         WHERE id = $10 AND company_type = 'BUYER'
         RETURNING *`,
        [
          dto.companyName ?? null,
          dto.businessType ?? null,
          dto.country ?? null,
          dto.website ?? null,
          dto.address ?? null,
          dto.productInterest ?? null,
          dto.accountManagerId ?? null,
          dto.internalNotes ?? null,
          dto.isActive ?? null,
          companyId,
        ],
      );
    });
    if (res.rowCount === 0) throw new NotFoundException('Buyer company not found');

    await this.audit.log({
      actorUserId: actor.id,
      actorRole: actor.role,
      action: 'BUYER_CRM_UPDATED',
      entityType: 'company',
      entityId: companyId,
      ipAddress,
    });

    return res.rows[0];
  }

  async exportBuyersCsv(): Promise<string> {
    const res = await this.db.query(
      `SELECT c.id, c.company_name, c.business_type, c.country, c.website,
              c.product_interest, c.is_active, c.created_at,
              u.full_name AS primary_contact, u.email AS primary_email, u.phone AS primary_phone
       FROM companies c
       LEFT JOIN LATERAL (
         SELECT full_name, email, phone FROM users WHERE company_id = c.id ORDER BY created_at ASC LIMIT 1
       ) u ON true
       WHERE c.company_type = 'BUYER'
       ORDER BY c.created_at DESC`,
    );
    return stringify(res.rows, { header: true, escape_formulas: true });
  }
}
