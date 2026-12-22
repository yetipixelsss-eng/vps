import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { parse } from 'csv-parse/sync';
import { stringify } from 'csv-stringify/sync';
import PDFDocument = require('pdfkit');
import { RoleCode } from '../../common/constants/roles.enum';
import { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { AuditService } from '../../core/audit/audit.service';
import { DatabaseService } from '../../core/database/database.service';
import {
  AddProductImageDto,
  AdminProductQueryDto,
  CreateCategoryDto,
  CreateProductDto,
  PRODUCT_STATUSES,
  PublicProductQueryDto,
  UpdateCategoryDto,
  UpdateProductDto,
} from './dto/catalogue.dto';

/**
 * Explicitly enumerates public-safe product columns so supplier identity,
 * supplier reference, source cost, and internal remarks can NEVER leak (BRD §6.6).
 */
const PUBLIC_PRODUCT_SELECT = `
  p.id, p.vps_sku, p.slug, p.name, p.category_id, p.subcategory_id,
  c.name AS category_name, sc.name AS subcategory_name,
  p.short_description, p.full_description, p.material, p.finish, p.colour,
  p.length, p.width, p.height, p.dimension_unit, p.weight, p.moq,
  p.status, p.is_featured, p.spec_pdf_url, p.seo_title, p.seo_description,
  p.created_at, p.updated_at
`;

export interface CategoryRecord {
  id: string;
  parent_id: string | null;
  name: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  sort_order: number;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface ProductImageRecord {
  id: string;
  product_id: string;
  image_url: string;
  alt_text: string | null;
  sort_order: number;
  is_primary: boolean;
  created_at: Date;
}

@Injectable()
export class CatalogueService {
  constructor(
    private readonly db: DatabaseService,
    private readonly audit: AuditService,
  ) {}

  private toSlug(input: string): string {
    return input
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  private isStatusAdmin(actor: AuthenticatedUser): boolean {
    return actor.role === RoleCode.SUPER_ADMIN || actor.role === RoleCode.ADMIN;
  }

  /**
   * Only Admin / Super Admin may publish or deactivate catalogue items;
   * merchandising and procurement roles are restricted to Draft / Under Review.
   */
  private resolveCreateStatus(
    requested: string | undefined,
    actor: AuthenticatedUser,
  ): (typeof PRODUCT_STATUSES)[number] {
    const normalized = requested?.trim();
    if (this.isStatusAdmin(actor)) {
      return PRODUCT_STATUSES.includes(normalized as (typeof PRODUCT_STATUSES)[number])
        ? (normalized as (typeof PRODUCT_STATUSES)[number])
        : 'Draft';
    }
    return normalized === 'Under Review' ? 'Under Review' : 'Draft';
  }

  private sortClause(sort?: string): string {
    switch (sort) {
      case 'name_asc':
        return 'ORDER BY p.name ASC';
      case 'name_desc':
        return 'ORDER BY p.name DESC';
      case 'moq_asc':
        return 'ORDER BY p.moq ASC NULLS LAST, p.created_at DESC';
      default:
        return 'ORDER BY p.is_featured DESC, p.created_at DESC';
    }
  }

  // ---------- Categories ----------

  async listCategories(includeInactive = false) {
    const where = includeInactive ? '' : 'WHERE is_active = true';
    const res = await this.db.query(
      `SELECT id, parent_id, name, slug, description, image_url, sort_order, is_active
       FROM categories ${where}
       ORDER BY sort_order ASC, name ASC`,
    );

    const rows = res.rows;
    const byParent = new Map<string, any[]>();
    const roots: any[] = [];

    for (const row of rows) {
      if (row.parent_id) {
        const list = byParent.get(row.parent_id) ?? [];
        list.push(row);
        byParent.set(row.parent_id, list);
      } else {
        roots.push({ ...row, subcategories: [] });
      }
    }

    for (const root of roots) {
      root.subcategories = byParent.get(root.id) ?? [];
    }
    return roots;
  }

  async createCategory(
    dto: CreateCategoryDto,
    actor: AuthenticatedUser,
  ): Promise<CategoryRecord> {
    const slug = this.toSlug(dto.slug || dto.name);
    const exists = await this.db.query('SELECT id FROM categories WHERE slug = $1', [slug]);
    if ((exists.rowCount ?? 0) > 0) {
      throw new ConflictException(`Category slug "${slug}" already exists`);
    }

    const res = await this.db.query<CategoryRecord>(
      `INSERT INTO categories (parent_id, name, slug, description, image_url, sort_order)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        dto.parentId ?? null,
        dto.name.trim(),
        slug,
        dto.description ?? null,
        dto.imageUrl ?? null,
        dto.sortOrder ?? 0,
      ],
    );

    await this.audit.log({
      actorUserId: actor.id,
      actorRole: actor.role,
      action: 'CATEGORY_CREATED',
      entityType: 'category',
      entityId: res.rows[0].id,
      metadata: { name: dto.name, slug },
    });

    return res.rows[0];
  }

  async updateCategory(
    id: string,
    dto: UpdateCategoryDto,
    actor: AuthenticatedUser,
  ): Promise<CategoryRecord> {
    const res = await this.db.query<CategoryRecord>(
      `UPDATE categories
       SET name = COALESCE($1, name),
           parent_id = COALESCE($2, parent_id),
           description = COALESCE($3, description),
           image_url = COALESCE($4, image_url),
           sort_order = COALESCE($5, sort_order),
           is_active = COALESCE($6, is_active),
           updated_at = NOW()
       WHERE id = $7
       RETURNING *`,
      [
        dto.name ?? null,
        dto.parentId ?? null,
        dto.description ?? null,
        dto.imageUrl ?? null,
        dto.sortOrder ?? null,
        dto.isActive ?? null,
        id,
      ],
    );
    if (res.rowCount === 0) throw new NotFoundException('Category not found');

    await this.audit.log({
      actorUserId: actor.id,
      actorRole: actor.role,
      action: 'CATEGORY_UPDATED',
      entityType: 'category',
      entityId: id,
    });

    return res.rows[0];
  }

  // ---------- Public Catalogue (Active Only, No Supplier/Cost Fields) ----------

  private buildProductFilter(query: AdminProductQueryDto, publicOnly: boolean) {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (publicOnly) {
      conditions.push(`p.status = 'Active'`);
    } else if (query.status) {
      params.push(query.status);
      conditions.push(`p.status = $${params.length}`);
    }

    if (query.search) {
      params.push(`%${query.search.trim()}%`);
      conditions.push(
        `(p.name ILIKE $${params.length} OR p.vps_sku ILIKE $${params.length} OR COALESCE(p.short_description, '') ILIKE $${params.length} OR COALESCE(p.material, '') ILIKE $${params.length})`,
      );
    }
    if (query.categoryId) {
      params.push(query.categoryId);
      conditions.push(`p.category_id = $${params.length}`);
    }
    if (query.subcategoryId) {
      params.push(query.subcategoryId);
      conditions.push(`p.subcategory_id = $${params.length}`);
    }
    if (query.material) {
      params.push(query.material.trim());
      conditions.push(`p.material ILIKE $${params.length}`);
    }
    if (query.finish) {
      params.push(query.finish.trim());
      conditions.push(`p.finish ILIKE $${params.length}`);
    }
    if (query.colour) {
      params.push(query.colour.trim());
      conditions.push(`p.colour ILIKE $${params.length}`);
    }
    if (query.featured !== undefined) {
      params.push(query.featured);
      conditions.push(`p.is_featured = $${params.length}`);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    return { where, params };
  }

  private async attachImages(products: any[]) {
    if (products.length === 0) return products;
    const ids = products.map((p) => p.id);
    const imgRes = await this.db.query(
      `SELECT id, product_id, image_url, alt_text, sort_order, is_primary
       FROM product_images
       WHERE product_id = ANY($1::uuid[])
       ORDER BY is_primary DESC, sort_order ASC, created_at ASC`,
      [ids],
    );

    const map = new Map<string, any[]>();
    for (const img of imgRes.rows) {
      const list = map.get(img.product_id) ?? [];
      list.push(img);
      map.set(img.product_id, list);
    }

    return products.map((p) => ({ ...p, images: map.get(p.id) ?? [] }));
  }

  async listPublicProducts(query: PublicProductQueryDto) {
    const { where, params } = this.buildProductFilter(query, true);
    const offset = (query.page - 1) * query.limit;
    const orderBy = this.sortClause(query.sort);

    const [itemsRes, countRes] = await Promise.all([
      this.db.query(
        `SELECT ${PUBLIC_PRODUCT_SELECT}
         FROM products p
         JOIN categories c ON c.id = p.category_id
         LEFT JOIN categories sc ON sc.id = p.subcategory_id
         ${where}
         ${orderBy}
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, query.limit, offset],
      ),
      this.db.query<{ total: string }>(
        `SELECT COUNT(*) AS total FROM products p ${where}`,
        params,
      ),
    ]);

    return {
      items: await this.attachImages(itemsRes.rows),
      total: Number(countRes.rows[0].total),
      page: query.page,
      limit: query.limit,
    };
  }

  async getPublicProduct(idOrSlug: string) {
    const isUuid = /^[0-9a-f-]{36}$/i.test(idOrSlug);
    const res = await this.db.query(
      `SELECT ${PUBLIC_PRODUCT_SELECT}
       FROM products p
       JOIN categories c ON c.id = p.category_id
       LEFT JOIN categories sc ON sc.id = p.subcategory_id
       WHERE p.status = 'Active' AND ${isUuid ? 'p.id = $1' : 'p.slug = $1'}
       LIMIT 1`,
      [idOrSlug],
    );
    if (res.rowCount === 0) throw new NotFoundException('Active product not found');
    const [withImages] = await this.attachImages(res.rows);
    return withImages;
  }

  async comparePublicProducts(ids: string[]) {
    if (ids.length < 2 || ids.length > 5) {
      throw new BadRequestException('Provide between 2 and 5 product IDs to compare');
    }
    const res = await this.db.query(
      `SELECT ${PUBLIC_PRODUCT_SELECT}
       FROM products p
       JOIN categories c ON c.id = p.category_id
       LEFT JOIN categories sc ON sc.id = p.subcategory_id
       WHERE p.status = 'Active' AND p.id = ANY($1::uuid[])`,
      [ids],
    );
    return this.attachImages(res.rows);
  }

  async generatePublicSpecPdf(id: string): Promise<{ filename: string; buffer: Buffer }> {
    const product = await this.getPublicProduct(id);

    const buffer = await new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({ margin: 48, size: 'A4' });
      const chunks: Buffer[] = [];
      doc.on('data', (c) => chunks.push(c));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      doc.fontSize(18).fillColor('#0F172A').text('VARIANT PRODUCTS SOURCING INC.');
      doc.fontSize(10).fillColor('#475569').text('Product Specification Sheet (B2B Reference)');
      doc.moveDown(1);

      doc.fontSize(16).fillColor('#1E3A8A').text(product.name);
      doc.fontSize(11).fillColor('#334155').text(`VPS SKU: ${product.vps_sku}`);
      doc.text(`Category: ${product.category_name}${product.subcategory_name ? ` / ${product.subcategory_name}` : ''}`);
      doc.moveDown(0.8);

      const specs: Array<[string, string]> = [
        ['Material', product.material || '—'],
        ['Finish', product.finish || '—'],
        ['Colour', product.colour || '—'],
        [
          'Dimensions',
          product.length || product.width || product.height
            ? `${product.length ?? '-'} × ${product.width ?? '-'} × ${product.height ?? '-'} ${product.dimension_unit ?? 'cm'}`
            : '—',
        ],
        ['Weight', product.weight ? `${product.weight}` : '—'],
        ['Minimum Order Qty (MOQ)', product.moq ? `${product.moq} units` : '—'],
      ];

      for (const [label, val] of specs) {
        doc.fontSize(10).fillColor('#64748B').text(`${label}: `, { continued: true });
        doc.fillColor('#0F172A').text(val);
      }

      if (product.short_description || product.full_description) {
        doc.moveDown(0.8);
        doc.fontSize(12).fillColor('#0F172A').text('Description');
        doc.fontSize(10).fillColor('#334155').text(product.full_description || product.short_description);
      }

      doc.moveDown(1.5);
      doc
        .fontSize(8)
        .fillColor('#64748B')
        .text(
          'Disclaimer: Displayed for B2B discovery and sourcing reference. Availability and final specifications are subject to confirmation via official VPS quotation.',
        );

      doc.end();
    });

    return { filename: `${product.vps_sku}-spec.pdf`, buffer };
  }

  // ---------- Admin Product Management (Includes Restricted Fields) ----------

  async listAdminProducts(query: AdminProductQueryDto) {
    const { where, params } = this.buildProductFilter(query, false);
    const offset = (query.page - 1) * query.limit;
    const orderBy = this.sortClause(query.sort);

    const [itemsRes, countRes] = await Promise.all([
      this.db.query(
        `SELECT p.*, c.name AS category_name, sc.name AS subcategory_name,
                s.supplier_code, s.company_name AS supplier_name
         FROM products p
         JOIN categories c ON c.id = p.category_id
         LEFT JOIN categories sc ON sc.id = p.subcategory_id
         LEFT JOIN suppliers s ON s.id = p.supplier_id
         ${where}
         ${orderBy}
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, query.limit, offset],
      ),
      this.db.query<{ total: string }>(
        `SELECT COUNT(*) AS total FROM products p ${where}`,
        params,
      ),
    ]);

    return {
      items: await this.attachImages(itemsRes.rows),
      total: Number(countRes.rows[0].total),
      page: query.page,
      limit: query.limit,
    };
  }

  async createProduct(dto: CreateProductDto, actor: AuthenticatedUser, ipAddress?: string) {
    const sku = dto.vpsSku.trim().toUpperCase();
    const existing = await this.db.query('SELECT id FROM products WHERE vps_sku = $1', [sku]);
    if ((existing.rowCount ?? 0) > 0) {
      throw new ConflictException(`VPS SKU "${sku}" already exists`);
    }

    const baseSlug = this.toSlug(`${dto.name}-${sku}`);

    const created = await this.db.transaction(async (client) => {
      const inserted = await client.query(
        `INSERT INTO products (
          vps_sku, slug, name, category_id, subcategory_id, short_description, full_description,
          material, finish, colour, length, width, height, dimension_unit, weight, moq,
          status, is_featured, seo_title, seo_description,
          supplier_id, supplier_reference, source_cost, source_currency, internal_margin, internal_remarks
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26)
        RETURNING *`,
        [
          sku,
          baseSlug,
          dto.name.trim(),
          dto.categoryId,
          dto.subcategoryId ?? null,
          dto.shortDescription ?? null,
          dto.fullDescription ?? null,
          dto.material ?? null,
          dto.finish ?? null,
          dto.colour ?? null,
          dto.length ?? null,
          dto.width ?? null,
          dto.height ?? null,
          dto.dimensionUnit ?? null,
          dto.weight ?? null,
          dto.moq ?? null,
          this.resolveCreateStatus(dto.status, actor),
          dto.isFeatured ?? false,
          dto.seoTitle ?? dto.name.trim(),
          dto.seoDescription ?? dto.shortDescription ?? null,
          dto.supplierId ?? null,
          dto.supplierReference ?? null,
          dto.sourceCost ?? null,
          dto.sourceCurrency ?? 'INR',
          dto.internalMargin ?? null,
          dto.internalRemarks ?? null,
        ],
      );

      const productId = inserted.rows[0].id;
      if (dto.imageUrls && dto.imageUrls.length > 0) {
        for (let i = 0; i < dto.imageUrls.length; i++) {
          await client.query(
            `INSERT INTO product_images (product_id, image_url, alt_text, sort_order, is_primary)
             VALUES ($1, $2, $3, $4, $5)`,
            [productId, dto.imageUrls[i], dto.name.trim(), i, i === 0],
          );
        }
      }
      return inserted.rows[0];
    });

    await this.audit.log({
      actorUserId: actor.id,
      actorRole: actor.role,
      action: 'PRODUCT_CREATED',
      entityType: 'product',
      entityId: created.id,
      metadata: { vpsSku: sku, status: created.status },
      ipAddress,
    });

    const [withImages] = await this.attachImages([created]);
    return withImages;
  }

  async updateProduct(
    id: string,
    dto: UpdateProductDto,
    actor: AuthenticatedUser,
    ipAddress?: string,
  ) {
    const res = await this.db.query(
      `UPDATE products
       SET name = COALESCE($1, name),
           category_id = COALESCE($2, category_id),
           subcategory_id = COALESCE($3, subcategory_id),
           short_description = COALESCE($4, short_description),
           full_description = COALESCE($5, full_description),
           material = COALESCE($6, material),
           finish = COALESCE($7, finish),
           colour = COALESCE($8, colour),
           length = COALESCE($9, length),
           width = COALESCE($10, width),
           height = COALESCE($11, height),
           dimension_unit = COALESCE($12, dimension_unit),
           weight = COALESCE($13, weight),
           moq = COALESCE($14, moq),
           is_featured = COALESCE($15, is_featured),
           seo_title = COALESCE($16, seo_title),
           seo_description = COALESCE($17, seo_description),
           supplier_id = COALESCE($18, supplier_id),
           supplier_reference = COALESCE($19, supplier_reference),
           source_cost = COALESCE($20, source_cost),
           source_currency = COALESCE($21, source_currency),
           internal_margin = COALESCE($22, internal_margin),
           internal_remarks = COALESCE($23, internal_remarks),
           updated_at = NOW()
       WHERE id = $24
       RETURNING *`,
      [
        dto.name ?? null,
        dto.categoryId ?? null,
        dto.subcategoryId ?? null,
        dto.shortDescription ?? null,
        dto.fullDescription ?? null,
        dto.material ?? null,
        dto.finish ?? null,
        dto.colour ?? null,
        dto.length ?? null,
        dto.width ?? null,
        dto.height ?? null,
        dto.dimensionUnit ?? null,
        dto.weight ?? null,
        dto.moq ?? null,
        dto.isFeatured ?? null,
        dto.seoTitle ?? null,
        dto.seoDescription ?? null,
        dto.supplierId ?? null,
        dto.supplierReference ?? null,
        dto.sourceCost ?? null,
        dto.sourceCurrency ?? null,
        dto.internalMargin ?? null,
        dto.internalRemarks ?? null,
        id,
      ],
    );
    if (res.rowCount === 0) throw new NotFoundException('Product not found');

    await this.audit.log({
      actorUserId: actor.id,
      actorRole: actor.role,
      action: 'PRODUCT_UPDATED',
      entityType: 'product',
      entityId: id,
      ipAddress,
    });

    const [withImages] = await this.attachImages(res.rows);
    return withImages;
  }

  async updateProductStatus(
    id: string,
    status: (typeof PRODUCT_STATUSES)[number],
    actor: AuthenticatedUser,
    ipAddress?: string,
  ) {
    if (!this.isStatusAdmin(actor)) {
      throw new ForbiddenException('Only Admin or Super Admin can change product publication status');
    }

    const res = await this.db.query(
      `UPDATE products
       SET status = $1,
           updated_at = NOW()
       WHERE id = $2
       RETURNING *`,
      [status, id],
    );
    if (res.rowCount === 0) throw new NotFoundException('Product not found');

    await this.audit.log({
      actorUserId: actor.id,
      actorRole: actor.role,
      action: 'PRODUCT_STATUS_UPDATED',
      entityType: 'product',
      entityId: id,
      metadata: { status },
      ipAddress,
    });

    const [withImages] = await this.attachImages(res.rows);
    return withImages;
  }

  async addProductImage(
    productId: string,
    dto: AddProductImageDto,
  ): Promise<ProductImageRecord> {
    const exists = await this.db.query('SELECT id FROM products WHERE id = $1', [productId]);
    if (exists.rowCount === 0) throw new NotFoundException('Product not found');

    if (dto.isPrimary) {
      await this.db.query('UPDATE product_images SET is_primary = false WHERE product_id = $1', [
        productId,
      ]);
    }
    const orderRes = await this.db.query<{ max_order: number | null }>(
      'SELECT MAX(sort_order) AS max_order FROM product_images WHERE product_id = $1',
      [productId],
    );
    const nextOrder = (orderRes.rows[0].max_order ?? -1) + 1;

    const inserted = await this.db.query<ProductImageRecord>(
      `INSERT INTO product_images (product_id, image_url, alt_text, sort_order, is_primary)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [productId, dto.imageUrl, dto.altText ?? null, nextOrder, dto.isPrimary ?? nextOrder === 0],
    );
    return inserted.rows[0];
  }

  async reorderImages(productId: string, imageIds: string[]) {
    await this.db.transaction(async (client) => {
      for (let i = 0; i < imageIds.length; i++) {
        await client.query(
          `UPDATE product_images
           SET sort_order = $1, is_primary = $2
           WHERE id = $3 AND product_id = $4`,
          [i, i === 0, imageIds[i], productId],
        );
      }
    });
    return { message: 'Images reordered', imageIds };
  }

  async deleteImage(productId: string, imageId: string) {
    const res = await this.db.query(
      'DELETE FROM product_images WHERE id = $1 AND product_id = $2 RETURNING id',
      [imageId, productId],
    );
    if (res.rowCount === 0) throw new NotFoundException('Image not found');
    return { message: 'Image removed' };
  }

  async importCsv(buffer: Buffer, actor: AuthenticatedUser) {
    const rows = parse(buffer.toString('utf8'), {
      columns: true,
      skip_empty_lines: true,
      trim: true,
    }) as Record<string, string>[];

    if (rows.length === 0) {
      throw new BadRequestException('CSV file contains no rows');
    }

    const catRes = await this.db.query<{ id: string; slug: string; name: string }>(
      'SELECT id, slug, name FROM categories',
    );
    const catMap = new Map<string, string>();
    for (const c of catRes.rows) {
      catMap.set(c.slug.toLowerCase(), c.id);
      catMap.set(c.name.toLowerCase(), c.id);
    }

    const isAdmin = this.isStatusAdmin(actor);
    let upserted = 0;
    await this.db.transaction(async (client) => {
      for (const row of rows) {
        const sku = (row.vps_sku || row.sku || '').trim().toUpperCase();
        const name = (row.name || row.product_name || '').trim();
        const categoryValue = (
          row.category?.trim() ||
          row.category_slug?.trim() ||
          ''
        ).toLowerCase();
        const catKey = categoryValue || 'other';
        const categoryId = catMap.get(catKey);

        if (!sku || !name || !categoryId) {
          throw new BadRequestException(
            `Invalid CSV row (missing vps_sku, name, or valid category): ${JSON.stringify(row)}`,
          );
        }

        const requestedStatus = (row.status || '').trim();
        if (
          requestedStatus &&
          !PRODUCT_STATUSES.includes(requestedStatus as (typeof PRODUCT_STATUSES)[number])
        ) {
          throw new BadRequestException(
            `Invalid product status "${requestedStatus}" in CSV row ${upserted + 1}`,
          );
        }
        const insertStatus = this.resolveCreateStatus(requestedStatus, actor);
        const allowUpdateStatus =
          isAdmin &&
          PRODUCT_STATUSES.includes(requestedStatus as (typeof PRODUCT_STATUSES)[number]);

        const slug = this.toSlug(`${name}-${sku}`);
        const result = await client.query(
          `INSERT INTO products (
            vps_sku, slug, name, category_id, short_description, material, finish, colour,
            moq, status, source_cost, internal_remarks
          )
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
          ON CONFLICT (vps_sku) DO UPDATE SET
            name = EXCLUDED.name,
            short_description = COALESCE(EXCLUDED.short_description, products.short_description),
            material = COALESCE(EXCLUDED.material, products.material),
            finish = COALESCE(EXCLUDED.finish, products.finish),
            colour = COALESCE(EXCLUDED.colour, products.colour),
            moq = COALESCE(EXCLUDED.moq, products.moq),
            status = CASE WHEN $13 THEN EXCLUDED.status ELSE products.status END,
            updated_at = NOW()
          WHERE products.category_id = EXCLUDED.category_id
          RETURNING id`,
          [
            sku,
            slug,
            name,
            categoryId,
            row.short_description || null,
            row.material || null,
            row.finish || null,
            row.colour || null,
            row.moq ? Number(row.moq) : null,
            insertStatus,
            row.source_cost ? Number(row.source_cost) : null,
            row.internal_remarks || null,
            allowUpdateStatus,
          ],
        );
        if (result.rowCount === 0) {
          throw new ConflictException(
            `Product SKU "${sku}" already belongs to a different category`,
          );
        }
        upserted++;
      }
    });

    await this.audit.log({
      actorUserId: actor.id,
      actorRole: actor.role,
      action: 'PRODUCTS_CSV_IMPORTED',
      entityType: 'product',
      metadata: { rowsUpserted: upserted },
    });

    return { message: `Imported ${upserted} product records`, count: upserted };
  }

  async exportCsv(): Promise<string> {
    const res = await this.db.query(
      `SELECT p.vps_sku, p.name, c.name AS category, p.material, p.finish, p.colour,
              p.length, p.width, p.height, p.dimension_unit, p.weight, p.moq, p.status,
              p.source_cost, p.source_currency, p.internal_margin, p.supplier_reference
       FROM products p
       JOIN categories c ON c.id = p.category_id
       ORDER BY p.created_at DESC`,
    );

    return stringify(res.rows, { header: true, escape_formulas: true });
  }
}
