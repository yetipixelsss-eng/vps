import { ForbiddenException } from '@nestjs/common';
import { RoleCode } from '../../common/constants/roles.enum';
import { QuotationsService } from './quotations.service';

describe('QuotationsService (PDF & Access Control)', () => {
  let service: QuotationsService;
  let dbMock: { query: jest.Mock; transaction: jest.Mock };

  beforeEach(() => {
    dbMock = { query: jest.fn(), transaction: jest.fn() };
    service = new QuotationsService(dbMock as any, { log: jest.fn() } as any);
  });

  it('blocks buyers from downloading another company quotation PDF', async () => {
    dbMock.query
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [{ id: 'q1', buyer_company_id: 'comp-other', quotation_number: 'QTN-2026-0001' }],
      })
      .mockResolvedValueOnce({ rows: [{ id: 'v1', version_number: 1 }] })
      .mockResolvedValueOnce({ rows: [] });

    await expect(
      service.generatePdf('q1', {
        id: 'b1',
        email: 'b@co.com',
        fullName: 'Buyer',
        role: RoleCode.BUYER,
        companyId: 'comp-mine',
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('generates a valid 12-column Quotation PDF buffer', async () => {
    dbMock.query
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [
          {
            id: 'q1',
            quotation_number: 'QTN-2026-0001',
            rfq_number: 'RFQ-2026-0001',
            buyer_company_id: 'comp-mine',
            buyer_company_name: 'Nordic Living GmbH',
            buyer_country: 'Germany',
            created_at: new Date(),
          },
        ],
      })
      .mockResolvedValueOnce({
        rows: [
          {
            id: 'v1',
            version_number: 1,
            currency: 'USD',
            incoterms: 'FOB Mundra',
            payment_terms: '30/70',
          },
        ],
      })
      .mockResolvedValueOnce({
        rows: [
          {
            quotation_version_id: 'v1',
            line_number: 1,
            vps_sku: 'VPS-HD-001',
            product_description: 'Brass Vase',
            material: 'Solid Brass',
            dimensions: '20x20x30 cm',
            quoted_quantity: 200,
            moq: 100,
            unit_price: 15.5,
            currency: 'USD',
            lead_time: '40 days',
            remarks: 'Master carton',
          },
        ],
      });

    const pdf = await service.generatePdf('q1', {
      id: 'b1',
      email: 'b@co.com',
      fullName: 'Buyer',
      role: RoleCode.BUYER,
      companyId: 'comp-mine',
    });

    expect(pdf.filename).toBe('QTN-2026-0001-v1.pdf');
    expect(pdf.buffer.subarray(0, 5).toString('utf8')).toBe('%PDF-');
  });
});
