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

export interface BuyerSelfProfile {
  id: string;
  company_name: string;
  business_type: string | null;
  country: string;
  website: string | null;
  address: string | null;
  product_interest: string | null;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface BuyerSelfProfileUpdate {
  id: string;
  company_name: string;
  business_type: string | null;
  country: string;
  website: string | null;
  address: string | null;
  product_interest: string | null;
  updated_at: Date;
}

export interface BuyerSavedProduct {
  id: string;
  vps_sku: string;
  slug: string;
  name: string;
  material: string | null;
  finish: string | null;
  colour: string | null;
  moq: number | null;
  short_description: string | null;
  saved_at: Date;
  primary_image: string | null;
}

export interface BuyerSavedProductsPage {
  items: BuyerSavedProduct[];
  total: number;
  page: number;
  limit: number;
}

export interface BuyerCrmCompany {
  id: string;
  company_type: string;
  company_name: string;
  business_type: string | null;
  country: string;
  website: string | null;
  address: string | null;
  product_interest: string | null;
  account_manager_id: string | null;
  internal_notes: string | null;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
  account_manager_name: string | null;
}

export interface BuyerCrmListRow extends BuyerCrmCompany {
  user_count: string;
}

export interface BuyerCrmContact {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  email_verified: boolean;
  is_active: boolean;
  is_approved: boolean;
  last_login_at: Date | null;
  created_at: Date;
}

export interface BuyerCrmProfile extends BuyerCrmCompany {
  contacts: BuyerCrmContact[];
}

export interface BuyerCrmPage {
  items: BuyerCrmListRow[];
  total: number;
  page: number;
  limit: number;
}

@Injectable()
export class BuyersService {
  constructor(
    private readonly db: DatabaseService,
    private readonly audit: AuditService,
  ) {}

  // ---------- Buyer Self-Service Portal (Never exposes internal_notes) ----------

  async getMyProfile(user: AuthenticatedUser): Promise<BuyerSelfProfile> {
    if (!user.companyId) {
      throw new NotFoundException('No buyer company linked to this account');
    }
    const res = await this.db.query<BuyerSelfProfile>(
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

  async updateMyProfile(
    user: AuthenticatedUser,
    dto: UpdateMyBuyerProfileDto,
  ): Promise<BuyerSelfProfileUpdate> {
    if (!user.companyId) {
      throw new NotFoundException('No buyer company linked to this account');
    }
    const res = await this.db.query<BuyerSelfProfileUpdate>(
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

  async listSavedProducts(
    user: AuthenticatedUser,
    page = 1,
    limit = 20,
  ): Promise<BuyerSavedProductsPage> {
    if (!user.companyId) return { items: [], total: 0, page, limit };
    const offset = (page - 1) * limit;
    const [itemsRes, countRes] = await Promise.all([
      this.db.query<BuyerSavedProduct>(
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

  async listBuyersCrm(
    search?: string,
    country?: string,
    activeOnly = false,
    page = 1,
    limit = 20,
  ): Promise<BuyerCrmPage> {
    const offset = (page - 1) * limit;
    const params: unknown[] = [];
    const conditions = ["c.company_type = 'BUYER'"];
    if (search?.trim()) {
      params.push(`%${search.trim()}%`);
      conditions.push(
        `(c.company_name ILIKE $${params.length} OR c.country ILIKE $${params.length})`,
      );
    }
    if (country?.trim()) {
      params.push(country.trim());
      conditions.push(`c.country = $${params.length}`);
    }
    if (activeOnly) conditions.push('c.is_active = true');
    const whereSql = conditions.join(' AND ');

    const [itemsRes, countRes] = await Promise.all([
      this.db.query<BuyerCrmListRow>(
        `SELECT c.*,
                am.full_name AS account_manager_name,
                (SELECT COUNT(*) FROM users u WHERE u.company_id = c.id) AS user_count
         FROM companies c
         LEFT JOIN users am ON am.id = c.account_manager_id
         WHERE ${whereSql}
         ORDER BY c.created_at DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset],
      ),
      this.db.query<{ total: string }>(
        `SELECT COUNT(*) AS total FROM companies c WHERE ${whereSql}`,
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

  async listBuyerCountries(): Promise<string[]> {
    const result = await this.db.query<{ country: string }>(
      `SELECT DISTINCT country
       FROM companies
       WHERE company_type = 'BUYER'
         AND is_active = true
         AND country IS NOT NULL
         AND BTRIM(country) <> ''
       ORDER BY country ASC`,
    );
    return result.rows.map(({ country }) => country);
  }

  async getBuyerCrm(companyId: string): Promise<BuyerCrmProfile> {
    const companyRes = await this.db.query<BuyerCrmCompany>(
      `SELECT c.*, am.full_name AS account_manager_name
       FROM companies c
       LEFT JOIN users am ON am.id = c.account_manager_id
       WHERE c.id = $1 AND c.company_type = 'BUYER'
       LIMIT 1`,
      [companyId],
    );
    if (companyRes.rowCount === 0) throw new NotFoundException('Buyer company not found');

    const contactsRes = await this.db.query<BuyerCrmContact>(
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
