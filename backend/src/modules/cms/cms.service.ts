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
  UpdateCmsPageDto,
} from './dto/cms.dto';

@Injectable()
export class CmsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly config: ConfigService,
    private readonly audit: AuditService,
  ) {}

  // ---------- Public CMS & SEO ----------

  async listPublishedPages(pageType?: string) {
    const params: unknown[] = [];
    const typeFilter = pageType ? (params.push(pageType), 'AND page_type = $1') : '';
    const res = await this.db.query(
      `SELECT id, slug, page_type, title, summary, seo_title, seo_description, published_at
       FROM cms_pages
       WHERE status = 'Published' ${typeFilter}
       ORDER BY published_at DESC NULLS LAST, title ASC`,
      params,
    );
    return res.rows;
  }

  async getPublishedBySlug(slug: string) {
    const res = await this.db.query(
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

  async getMenus() {
    const res = await this.db.query('SELECT location, items, updated_at FROM cms_menus');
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
    return `User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /portal/\nSitemap: ${baseUrl}/api/v1/cms/sitemap.xml\n`;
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

  async submitIpComplaint(dto: SubmitIpComplaintDto) {
    const year = new Date().getUTCFullYear();
    const countRes = await this.db.query<{ next_num: string }>(
      `SELECT COALESCE(MAX(CAST(SPLIT_PART(complaint_number, '-', 3) AS INT)), 0) + 1 AS next_num
       FROM ip_complaints WHERE complaint_number LIKE $1`,
      [`IPC-${year}-%`],
    );
    const num = Number(countRes.rows[0]?.next_num || 1);
    const complaintNumber = `IPC-${year}-${String(num).padStart(4, '0')}`;

    const res = await this.db.query(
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
    return res.rows[0];
  }

  // ---------- Admin CMS, Redirects & IP Investigation ----------

  async listAdminPages(pageType?: string) {
    const params: unknown[] = [];
    const where = pageType ? (params.push(pageType), 'WHERE page_type = $1') : '';
    const res = await this.db.query(
      `SELECT * FROM cms_pages ${where} ORDER BY updated_at DESC`,
      params,
    );
    return res.rows;
  }

  async createPage(dto: CreateCmsPageDto, actor: AuthenticatedUser) {
    const slug = dto.slug.trim().toLowerCase();
    const exists = await this.db.query('SELECT id FROM cms_pages WHERE slug = $1', [slug]);
    if ((exists.rowCount ?? 0) > 0) {
      throw new ConflictException(`CMS slug "${slug}" already exists`);
    }

    const previewToken = crypto.randomBytes(16).toString('hex');
    const res = await this.db.query(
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

  async updatePage(id: string, dto: UpdateCmsPageDto, actor: AuthenticatedUser) {
    const res = await this.db.query(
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

  async previewPage(id: string) {
    const res = await this.db.query('SELECT * FROM cms_pages WHERE id = $1 LIMIT 1', [id]);
    if (res.rowCount === 0) throw new NotFoundException('CMS page not found');
    return res.rows[0];
  }

  async setPublishStatus(id: string, publish: boolean, actor: AuthenticatedUser) {
    const res = await this.db.query(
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

  async updateMenu(location: 'header' | 'footer', items: unknown, actor: AuthenticatedUser) {
    const res = await this.db.query(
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

  async listRedirects() {
    const res = await this.db.query('SELECT * FROM seo_redirects ORDER BY created_at DESC');
    return res.rows;
  }

  async createRedirect(dto: CreateRedirectDto) {
    const res = await this.db.query(
      `INSERT INTO seo_redirects (from_path, to_path, status_code)
       VALUES ($1, $2, $3)
       ON CONFLICT (from_path) DO UPDATE SET to_path = EXCLUDED.to_path, status_code = EXCLUDED.status_code
       RETURNING *`,
      [dto.fromPath.trim(), dto.toPath.trim(), dto.statusCode ?? 301],
    );
    return res.rows[0];
  }

  async listIpComplaints() {
    const res = await this.db.query('SELECT * FROM ip_complaints ORDER BY created_at DESC');
    return res.rows;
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
