import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'node:crypto';
import { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { AuditService } from '../../core/audit/audit.service';
import { DatabaseService } from '../../core/database/database.service';
import {
  CreateCmsPageDto,
  CreateRedirectDto,
  ResolveIpComplaintDto,
  SubmitContactDto,
  SubmitIpComplaintDto,
  UpdateContactEnquiryDto,
  UpdateCmsPageDto,
} from './dto/cms.dto';

export interface CmsPublishedPageSummary {
  id: string;
  slug: string;
  page_type: string;
  title: string;
  summary: string | null;
  seo_title: string | null;
  seo_description: string | null;
  published_at: Date | null;
}

export interface CmsPublishedPage extends CmsPublishedPageSummary {
  content: Record<string, unknown>;
  canonical_url: string | null;
  og_image_url: string | null;
  no_index: boolean;
}

export interface CmsPage extends CmsPublishedPage {
  status: string;
  preview_token: string | null;
  author_user_id: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface CmsPageList {
  items: CmsPage[];
  total: number;
  page: number;
  limit: number;
}

export interface CmsMenu {
  location: string;
  items: unknown;
  updated_at: Date;
}

export interface ContactEnquiry {
  id: string;
  full_name: string;
  company_name: string | null;
  email: string;
  phone: string | null;
  country: string | null;
  subject: string | null;
  message: string;
  status: string;
  created_at: Date;
}

export interface ContactEnquiryList {
  items: ContactEnquiry[];
  total: number;
  page: number;
  limit: number;
}

export interface SeoRedirect {
  id: string;
  from_path: string;
  to_path: string;
  status_code: number;
  is_active: boolean;
  created_at: Date;
}

export interface IpComplaint {
  id: string;
  complaint_number: string;
  product_id: string | null;
  product_reference: string;
  complainant_name: string;
  complainant_email: string;
  complainant_company: string | null;
  description: string;
  evidence_files: unknown;
  status: string;
  investigation_notes: string | null;
  resolution_notes: string | null;
  resolved_by_user_id: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface IpComplaintList {
  items: IpComplaint[];
  total: number;
  page: number;
  limit: number;
}

@Injectable()
export class CmsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly config: ConfigService,
    private readonly audit: AuditService,
  ) {}

  // ---------- Public CMS & SEO ----------

  async listPublishedPages(
    pageType?: string,
  ): Promise<CmsPublishedPageSummary[]> {
    const params: unknown[] = [];
    const typeFilter = pageType ? (params.push(pageType), 'AND page_type = $1') : '';
    const res = await this.db.query<CmsPublishedPageSummary>(
      `SELECT id, slug, page_type, title, summary, seo_title, seo_description, published_at
       FROM cms_pages
       WHERE status = 'Published' ${typeFilter}
       ORDER BY published_at DESC NULLS LAST, title ASC`,
      params,
    );
    return res.rows;
  }

  async getPublishedBySlug(slug: string): Promise<CmsPublishedPage> {
    const res = await this.db.query<CmsPublishedPage>(
      `SELECT id, slug, page_type, title, summary, content,
              seo_title, seo_description, canonical_url, og_image_url, no_index, published_at
       FROM cms_pages
       WHERE slug = $1 AND status = 'Published'
       LIMIT 1`,
      [slug],
    );
    if (res.rowCount === 0) throw new NotFoundException('Published page not found');
    return res.rows[0];
  }

  async getMenus(): Promise<Record<string, unknown>> {
    const res = await this.db.query<CmsMenu>(
      'SELECT location, items, updated_at FROM cms_menus',
    );
    const result: Record<string, unknown> = {};
    for (const row of res.rows) {
      result[row.location] = row.items;
    }
    return result;
  }

  async generateSitemapXml(): Promise<string> {
    const baseUrl = this.config.get<string>('FRONTEND_URL', 'https://vps-sourcing.com').replace(/\/$/, '');
    const [pagesRes, productsRes] = await Promise.all([
      this.db.query<{ slug: string; page_type: string; updated_at: Date }>(
        `SELECT slug, page_type, updated_at FROM cms_pages WHERE status = 'Published' AND no_index = false`,
      ),
      this.db.query<{ slug: string; updated_at: Date }>(
        `SELECT slug, updated_at FROM products WHERE status = 'Active'`,
      ),
    ]);

    const urls: string[] = [];
    for (const p of pagesRes.rows) {
      const loc =
        p.page_type === 'homepage'
          ? baseUrl
          : p.page_type === 'blog'
            ? `${baseUrl}/blog/${p.slug}`
            : p.page_type === 'legal'
              ? `${baseUrl}/legal/${p.slug}`
              : `${baseUrl}/${p.slug}`;
      urls.push(
        `<url><loc>${loc}</loc><lastmod>${new Date(p.updated_at).toISOString().slice(0, 10)}</lastmod></url>`,
      );
    }
    for (const prod of productsRes.rows) {
      urls.push(
        `<url><loc>${baseUrl}/catalogue/${prod.slug}</loc><lastmod>${new Date(prod.updated_at).toISOString().slice(0, 10)}</lastmod></url>`,
      );
    }

    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`;
  }

  getRobotsTxt(): string {
    const baseUrl = this.config.get<string>('FRONTEND_URL', 'https://vps-sourcing.com').replace(/\/$/, '');
    return `User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /crm/\nDisallow: /portal/\nSitemap: ${baseUrl}/api/v1/cms/sitemap.xml\n`;
  }

  async submitContact(dto: SubmitContactDto) {
    const res = await this.db.query(
      `INSERT INTO contact_enquiries (full_name, company_name, email, phone, country, subject, message)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       RETURNING id, status, created_at`,
      [
        dto.fullName.trim(),
        dto.companyName ?? null,
        dto.email.trim().toLowerCase(),
        dto.phone ?? null,
        dto.country ?? null,
        dto.subject ?? null,
        dto.message.trim(),
      ],
    );
    return { message: 'Enquiry submitted successfully', ...res.rows[0] };
  }

  async listContactEnquiries(
    status?: string,
    page = 1,
    limit = 20,
  ): Promise<ContactEnquiryList> {
    const params: unknown[] = [];
    const where = status ? (params.push(status), 'WHERE status = $1') : '';
    const offset = (page - 1) * limit;
    const [itemsRes, countRes] = await Promise.all([
      this.db.query<ContactEnquiry>(
        `SELECT id, full_name, company_name, email, phone, country, subject,
                message, status, created_at
         FROM contact_enquiries ${where}
         ORDER BY created_at DESC, id DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset],
      ),
      this.db.query<{ total: string }>(
        `SELECT COUNT(*) AS total FROM contact_enquiries ${where}`,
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

  async updateContactEnquiry(
    id: string,
    dto: UpdateContactEnquiryDto,
    actor: AuthenticatedUser,
  ) {
    const res = await this.db.query<{
      id: string;
      status: string;
      created_at: Date;
    }>(
      `UPDATE contact_enquiries
       SET status = $1
       WHERE id = $2
       RETURNING id, status, created_at`,
      [dto.status, id],
    );
    if (res.rowCount === 0) throw new NotFoundException('Contact enquiry not found');

    await this.audit.log({
      actorUserId: actor.id,
      actorRole: actor.role,
      action: 'CONTACT_ENQUIRY_STATUS_UPDATED',
      entityType: 'contact_enquiry',
      entityId: id,
      metadata: { status: dto.status },
    });

    return res.rows[0];
  }

  async submitIpComplaint(dto: SubmitIpComplaintDto) {
    const res = await this.db.transaction(async (client) => {
      const year = new Date().getUTCFullYear();
      const num = await this.db.nextDocumentSequence(client, 'IPC', year);
      const complaintNumber = `IPC-${year}-${String(num).padStart(4, '0')}`;

      return client.query(
        `INSERT INTO ip_complaints (
          complaint_number, product_id, product_reference, complainant_name,
          complainant_email, complainant_company, description, evidence_files
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb)
        RETURNING id, complaint_number, status, created_at`,
        [
          complaintNumber,
          dto.productId ?? null,
          dto.productReference.trim(),
          dto.complainantName.trim(),
          dto.complainantEmail.trim().toLowerCase(),
          dto.complainantCompany ?? null,
          dto.description.trim(),
          JSON.stringify(dto.evidenceFiles ?? []),
        ],
      );
    });
    return res.rows[0];
  }

  // ---------- Admin CMS, Redirects & IP Investigation ----------

  async listAdminPages(
    pageType?: string,
    page = 1,
    limit = 20,
  ): Promise<CmsPageList> {
    const params: unknown[] = [];
    const where = pageType ? (params.push(pageType), 'WHERE page_type = $1') : '';
    const offset = (page - 1) * limit;
    const [itemsRes, countRes] = await Promise.all([
      this.db.query<CmsPage>(
        `SELECT * FROM cms_pages ${where}
         ORDER BY updated_at DESC, id DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset],
      ),
      this.db.query<{ total: string }>(
        `SELECT COUNT(*) AS total FROM cms_pages ${where}`,
        params,
      ),
    ]);
    return { items: itemsRes.rows, total: Number(countRes.rows[0].total), page, limit };
  }

  async createPage(
    dto: CreateCmsPageDto,
    actor: AuthenticatedUser,
  ): Promise<CmsPage> {
    const slug = dto.slug.trim().toLowerCase();
    const exists = await this.db.query('SELECT id FROM cms_pages WHERE slug = $1', [slug]);
    if ((exists.rowCount ?? 0) > 0) {
      throw new ConflictException(`CMS slug "${slug}" already exists`);
    }

    const previewToken = crypto.randomBytes(16).toString('hex');
    const res = await this.db.query<CmsPage>(
      `INSERT INTO cms_pages (
        slug, page_type, title, summary, content, seo_title, seo_description,
        canonical_url, og_image_url, no_index, status, preview_token, author_user_id
      )
      VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9,$10,'Draft',$11,$12)
      RETURNING *`,
      [
        slug,
        dto.pageType ?? 'page',
        dto.title.trim(),
        dto.summary ?? null,
        JSON.stringify(dto.content ?? {}),
        dto.seoTitle ?? dto.title.trim(),
        dto.seoDescription ?? dto.summary ?? null,
        dto.canonicalUrl ?? null,
        dto.ogImageUrl ?? null,
        dto.noIndex ?? false,
        previewToken,
        actor.id,
      ],
    );

    await this.audit.log({
      actorUserId: actor.id,
      actorRole: actor.role,
      action: 'CMS_PAGE_CREATED',
      entityType: 'cms_page',
      entityId: res.rows[0].id,
      metadata: { slug },
    });
    return res.rows[0];
  }

  async updatePage(
    id: string,
    dto: UpdateCmsPageDto,
    actor: AuthenticatedUser,
  ): Promise<CmsPage> {
    const res = await this.db.query<CmsPage>(
      `UPDATE cms_pages
       SET title = COALESCE($1, title),
           summary = COALESCE($2, summary),
           content = COALESCE($3::jsonb, content),
           seo_title = COALESCE($4, seo_title),
           seo_description = COALESCE($5, seo_description),
           canonical_url = COALESCE($6, canonical_url),
           og_image_url = COALESCE($7, og_image_url),
           no_index = COALESCE($8, no_index),
           updated_at = NOW()
       WHERE id = $9
       RETURNING *`,
      [
        dto.title ?? null,
        dto.summary ?? null,
        dto.content ? JSON.stringify(dto.content) : null,
        dto.seoTitle ?? null,
        dto.seoDescription ?? null,
        dto.canonicalUrl ?? null,
        dto.ogImageUrl ?? null,
        dto.noIndex ?? null,
        id,
      ],
    );
    if (res.rowCount === 0) throw new NotFoundException('CMS page not found');

    await this.audit.log({
      actorUserId: actor.id,
      actorRole: actor.role,
      action: 'CMS_PAGE_UPDATED',
      entityType: 'cms_page',
      entityId: id,
    });
    return res.rows[0];
  }

  async previewPage(id: string): Promise<CmsPage> {
    const res = await this.db.query<CmsPage>(
      'SELECT * FROM cms_pages WHERE id = $1 LIMIT 1',
      [id],
    );
    if (res.rowCount === 0) throw new NotFoundException('CMS page not found');
    return res.rows[0];
  }

  async setPublishStatus(
    id: string,
    publish: boolean,
    actor: AuthenticatedUser,
  ): Promise<CmsPage> {
    const res = await this.db.query<CmsPage>(
      `UPDATE cms_pages
       SET status = $1,
           published_at = CASE WHEN $2 THEN COALESCE(published_at, NOW()) ELSE published_at END,
           updated_at = NOW()
       WHERE id = $3
       RETURNING *`,
      [publish ? 'Published' : 'Draft', publish, id],
    );
    if (res.rowCount === 0) throw new NotFoundException('CMS page not found');

    await this.audit.log({
      actorUserId: actor.id,
      actorRole: actor.role,
      action: publish ? 'CMS_PAGE_PUBLISHED' : 'CMS_PAGE_UNPUBLISHED',
      entityType: 'cms_page',
      entityId: id,
    });
    return res.rows[0];
  }

  async updateMenu(
    location: 'header' | 'footer',
    items: unknown,
    actor: AuthenticatedUser,
  ): Promise<CmsMenu> {
    const res = await this.db.query<CmsMenu>(
      `INSERT INTO cms_menus (location, items, updated_at)
       VALUES ($1, $2::jsonb, NOW())
       ON CONFLICT (location) DO UPDATE SET items = EXCLUDED.items, updated_at = NOW()
       RETURNING *`,
      [location, JSON.stringify(items)],
    );
    await this.audit.log({
      actorUserId: actor.id,
      actorRole: actor.role,
      action: 'CMS_MENU_UPDATED',
      entityType: 'cms_menu',
      metadata: { location },
    });
    return res.rows[0];
  }

  async listRedirects(): Promise<SeoRedirect[]> {
    const res = await this.db.query<SeoRedirect>(
      'SELECT * FROM seo_redirects ORDER BY created_at DESC',
    );
    return res.rows;
  }

  async createRedirect(dto: CreateRedirectDto): Promise<SeoRedirect> {
    const res = await this.db.query<SeoRedirect>(
      `INSERT INTO seo_redirects (from_path, to_path, status_code)
       VALUES ($1, $2, $3)
       ON CONFLICT (from_path) DO UPDATE SET to_path = EXCLUDED.to_path, status_code = EXCLUDED.status_code
       RETURNING *`,
      [dto.fromPath.trim(), dto.toPath.trim(), dto.statusCode ?? 301],
    );
    return res.rows[0];
  }

  async listIpComplaints(
    page = 1,
    limit = 20,
  ): Promise<IpComplaintList> {
    const offset = (page - 1) * limit;
    const [itemsRes, countRes] = await Promise.all([
      this.db.query<IpComplaint>(
        `SELECT * FROM ip_complaints
         ORDER BY created_at DESC, id DESC
         LIMIT $1 OFFSET $2`,
        [limit, offset],
      ),
      this.db.query<{ total: string }>('SELECT COUNT(*) AS total FROM ip_complaints'),
    ]);
    return { items: itemsRes.rows, total: Number(countRes.rows[0].total), page, limit };
  }

  async resolveIpComplaint(
    id: string,
    dto: ResolveIpComplaintDto,
    actor: AuthenticatedUser,
  ) {
    const complaint = await this.db.transaction(async (client) => {
      const updated = await client.query<{ id: string; product_id: string | null }>(
        `UPDATE ip_complaints
         SET status = $1,
             investigation_notes = COALESCE($2, investigation_notes),
             resolution_notes = COALESCE($3, resolution_notes),
             resolved_by_user_id = $4,
             updated_at = NOW()
         WHERE id = $5
         RETURNING *`,
        [
          dto.status,
          dto.investigationNotes ?? null,
          dto.resolutionNotes ?? null,
          actor.id,
          id,
        ],
      );
      if (updated.rowCount === 0) throw new NotFoundException('IP complaint not found');

      if (dto.suspendProduct && updated.rows[0].product_id) {
        await client.query(
          `UPDATE products SET status = 'Inactive', updated_at = NOW() WHERE id = $1`,
          [updated.rows[0].product_id],
        );
      }
      return updated.rows[0];
    });

    await this.audit.log({
      actorUserId: actor.id,
      actorRole: actor.role,
      action: 'IP_COMPLAINT_UPDATED',
      entityType: 'ip_complaint',
      entityId: id,
      metadata: { status: dto.status, suspendProduct: dto.suspendProduct ?? false },
    });

    return complaint;
  }
}
