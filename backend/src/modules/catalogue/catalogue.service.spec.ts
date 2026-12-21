import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  ValidationPipe,
} from '@nestjs/common';
import { RoleCode } from '../../common/constants/roles.enum';
import { CatalogueService } from './catalogue.service';
import { UpdateProductDto } from './dto/catalogue.dto';

describe('CatalogueService (Confidentiality & PDF)', () => {
  let service: CatalogueService;
  let dbMock: { query: jest.Mock; transaction: jest.Mock };

  beforeEach(() => {
    dbMock = { query: jest.fn(), transaction: jest.fn() };
    service = new CatalogueService(dbMock as any, { log: jest.fn() } as any);
  });

  it('public product listing filters Active status and omits supplier/cost columns', async () => {
    dbMock.query
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ total: '0' }] });

    await service.listPublicProducts({ page: 1, limit: 20 } as any);

    const selectSql: string = dbMock.query.mock.calls[0][0];
    expect(selectSql).toContain("p.status = 'Active'");
    expect(selectSql).not.toContain('source_cost');
    expect(selectSql).not.toContain('supplier_id');
    expect(selectSql).not.toContain('supplier_reference');
    expect(selectSql).not.toContain('internal_margin');
    expect(selectSql).not.toContain('internal_remarks');
  });

  it('requires 2-5 IDs for product comparison', async () => {
    await expect(service.comparePublicProducts(['only-one'])).rejects.toThrow(
      BadRequestException,
    );
  });

  it('generates a valid PDF spec sheet without supplier fields', async () => {
    dbMock.query
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [
          {
            id: '00000000-0000-4000-8000-000000000001',
            vps_sku: 'VPS-HD-001',
            name: 'Brass Vase',
            category_name: 'Home Décor',
            material: 'Solid Brass',
            finish: 'Brushed',
            colour: 'Gold',
            moq: 50,
            short_description: 'Handcrafted brass vase',
          },
        ],
      })
      .mockResolvedValueOnce({ rows: [] });

    const pdf = await service.generatePublicSpecPdf(
      '00000000-0000-4000-8000-000000000001',
    );
    expect(pdf.filename).toBe('VPS-HD-001-spec.pdf');
    expect(pdf.buffer.subarray(0, 5).toString('utf8')).toBe('%PDF-');
  });

  it('forces Draft/Under Review on createProduct for non-admin roles even when status=Active is passed', async () => {
    const merchActor = {
      id: 'u-merch',
      email: 'merch@vps-sourcing.com',
      fullName: 'Merchandiser',
      role: RoleCode.MERCHANDISER,
      companyId: null,
    };

    dbMock.query
      .mockResolvedValueOnce({ rowCount: 0, rows: [] }) // duplicate SKU check
      .mockResolvedValueOnce({ rows: [] }); // attachImages

    const insertedStatuses: string[] = [];
    dbMock.transaction.mockImplementation(async (cb: (c: any) => Promise<any>) => {
      const client = {
        query: jest.fn(async (sql: string, params: unknown[]) => {
          if (sql.includes('INSERT INTO products')) {
            insertedStatuses.push(String(params[16]));
            return { rows: [{ id: 'prod-1', vps_sku: 'VPS-NEW-1', status: params[16] }] };
          }
          return { rows: [] };
        }),
      };
      return cb(client);
    });

    const created = await service.createProduct(
      { vpsSku: 'VPS-NEW-1', name: 'Test Brass Lamp', categoryId: 'cat-1', status: 'Active' },
      merchActor,
    );

    expect(insertedStatuses[0]).toBe('Draft');
    expect(created.status).toBe('Draft');

    dbMock.query
      .mockResolvedValueOnce({ rowCount: 0, rows: [] })
      .mockResolvedValueOnce({ rows: [] });

    await service.createProduct(
      { vpsSku: 'VPS-NEW-2', name: 'Test Wood Tray', categoryId: 'cat-1', status: 'Under Review' },
      merchActor,
    );
    expect(insertedStatuses[1]).toBe('Under Review');
  });

  it('allows Admin to create Active products directly', async () => {
    const adminActor = {
      id: 'u-admin',
      email: 'admin@vps-sourcing.com',
      fullName: 'Admin',
      role: RoleCode.ADMIN,
      companyId: null,
    };

    dbMock.query
      .mockResolvedValueOnce({ rowCount: 0, rows: [] })
      .mockResolvedValueOnce({ rows: [] });

    dbMock.transaction.mockImplementation(async (cb: (c: any) => Promise<any>) => {
      const client = {
        query: jest.fn(async (_sql: string, params: unknown[]) => ({
          rows: [{ id: 'prod-2', vps_sku: 'VPS-ADM-1', status: params[16] }],
        })),
      };
      return cb(client);
    });

    const created = await service.createProduct(
      { vpsSku: 'VPS-ADM-1', name: 'Approved Product', categoryId: 'cat-1', status: 'Active' },
      adminActor,
    );
    expect(created.status).toBe('Active');
  });

  it('rejects status field on UpdateProductDto and blocks non-admin updateProductStatus', async () => {
    const pipe = new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true });
    await expect(
      pipe.transform(
        { name: 'Updated Name', status: 'Active' },
        { type: 'body', metatype: UpdateProductDto },
      ),
    ).rejects.toThrow(BadRequestException);

    const procActor = {
      id: 'u-proc',
      email: 'proc@vps-sourcing.com',
      fullName: 'Procurement',
      role: RoleCode.PROCUREMENT_MANAGER,
      companyId: null,
    };
    await expect(
      service.updateProductStatus('prod-1', 'Active', procActor),
    ).rejects.toThrow(ForbiddenException);
  });

  it('prevents non-admin CSV import from publishing or changing existing product status', async () => {
    const merchActor = {
      id: 'u-merch',
      email: 'merch@vps-sourcing.com',
      fullName: 'Merchandiser',
      role: RoleCode.MERCHANDISER,
      companyId: null,
    };

    dbMock.query.mockResolvedValueOnce({
      rows: [{ id: 'cat-other', slug: 'other', name: 'Other' }],
    });

    let capturedParams: unknown[] = [];
    dbMock.transaction.mockImplementation(async (cb: (c: any) => Promise<any>) => {
      const client = {
        query: jest.fn(async (_sql: string, params: unknown[]) => {
          capturedParams = params;
          return { rows: [] };
        }),
      };
      return cb(client);
    });

    const csv = Buffer.from('vps_sku,name,category,status\nVPS-CSV-1,Brass Tray,other,Active\n');
    await service.importCsv(csv, merchActor);

    expect(capturedParams[9]).toBe('Draft');
    expect(capturedParams[12]).toBe(false);
  });

  it('escapes spreadsheet formulas in the catalogue CSV export', async () => {
    dbMock.query.mockResolvedValueOnce({
      rows: [{ vps_sku: 'VPS-CSV-2', name: '+SUM(1,1)', category: 'Other' }],
    });

    const csv = await service.exportCsv();

    expect(csv).toContain("'+SUM(1,1)");
  });

  it('rejects unknown status values in CSV imports before upserting', async () => {
    dbMock.query.mockResolvedValueOnce({
      rows: [{ id: 'cat-other', slug: 'other', name: 'Other' }],
    });
    const clientQuery = jest.fn().mockResolvedValue({ rowCount: 1, rows: [] });
    dbMock.transaction.mockImplementation((cb: (client: any) => Promise<any>) =>
      cb({ query: clientQuery }),
    );

    await expect(
      service.importCsv(
        Buffer.from('vps_sku,name,category,status\nVPS-CSV-3,Brass Tray,other,Published'),
        {
          id: 'u-admin',
          email: 'admin@vps-sourcing.com',
          fullName: 'Admin',
          role: RoleCode.ADMIN,
          companyId: null,
        },
      ),
    ).rejects.toThrow(BadRequestException);

    expect(clientQuery).not.toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO products'),
      expect.anything(),
    );
  });

  it('rejects CSV rows with unknown categories instead of falling back to Other', async () => {
    dbMock.query.mockResolvedValueOnce({
      rows: [{ id: 'cat-other', slug: 'other', name: 'Other' }],
    });
    const clientQuery = jest.fn();
    dbMock.transaction.mockImplementation((cb: (client: any) => Promise<any>) =>
      cb({ query: clientQuery }),
    );

    await expect(
      service.importCsv(
        Buffer.from('vps_sku,name,category\nVPS-CSV-4,Brass Tray,unknown-category'),
        {
          id: 'u-admin',
          email: 'admin@vps-sourcing.com',
          fullName: 'Admin',
          role: RoleCode.ADMIN,
          companyId: null,
        },
      ),
    ).rejects.toThrow(BadRequestException);

    expect(clientQuery).not.toHaveBeenCalled();
  });

  it('does not upsert a SKU into a different category', async () => {
    dbMock.query.mockResolvedValueOnce({
      rows: [{ id: 'cat-other', slug: 'other', name: 'Other' }],
    });
    const clientQuery = jest.fn().mockResolvedValue({ rowCount: 0, rows: [] });
    dbMock.transaction.mockImplementation((cb: (client: any) => Promise<any>) =>
      cb({ query: clientQuery }),
    );

    await expect(
      service.importCsv(
        Buffer.from('vps_sku,name,category\nVPS-CSV-5,Brass Tray,other'),
        {
          id: 'u-admin',
          email: 'admin@vps-sourcing.com',
          fullName: 'Admin',
          role: RoleCode.ADMIN,
          companyId: null,
        },
      ),
    ).rejects.toThrow(ConflictException);

    expect(clientQuery.mock.calls[0][0]).toContain(
      'WHERE products.category_id = EXCLUDED.category_id',
    );
  });
});
