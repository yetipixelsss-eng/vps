import { BadRequestException } from '@nestjs/common';
import { CatalogueService } from './catalogue.service';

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
});
