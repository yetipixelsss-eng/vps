import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { RoleCode } from '../../common/constants/roles.enum';
import { QuotationsService } from './quotations.service';

describe('QuotationsService (PDF & Access Control)', () => {
  let service: QuotationsService;
  let dbMock: { query: jest.Mock; transaction: jest.Mock };
  let mailMock: {
    dispatchToBuyerCompany: jest.Mock;
    dispatchToUser: jest.Mock;
  };

  beforeEach(() => {
    dbMock = { query: jest.fn(), transaction: jest.fn() };
    mailMock = {
      dispatchToBuyerCompany: jest.fn().mockResolvedValue(undefined),
      dispatchToUser: jest.fn().mockResolvedValue(undefined),
    };
    service = new QuotationsService(
      dbMock as any,
      { log: jest.fn() } as any,
      mailMock as any,
    );
  });

  it('rejects an RFQ that does not belong to the quotation buyer company', async () => {
    dbMock.query.mockResolvedValueOnce({
      rowCount: 1,
      rows: [{ id: 'buyer-company' }],
    });
    const transactionQuery = jest.fn().mockResolvedValue({ rowCount: 0, rows: [] });
    dbMock.transaction.mockImplementation((callback) =>
      callback({ query: transactionQuery }),
    );

    await expect(
      service.create(
        {
          rfqId: '00000000-0000-4000-8000-000000000001',
          buyerCompanyId: 'buyer-company',
          items: [{}],
        } as any,
        {
          id: 'sales-1',
          email: 'sales@example.com',
          fullName: 'Sales',
          role: RoleCode.SALES_MANAGER,
          companyId: null,
        },
      ),
    ).rejects.toThrow(NotFoundException);

    expect(transactionQuery).toHaveBeenCalledWith(
      expect.stringContaining('buyer_company_id = $2'),
      ['00000000-0000-4000-8000-000000000001', 'buyer-company'],
    );
    expect(transactionQuery).not.toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO quotations'),
      expect.anything(),
    );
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

  it('hides draft quotation PDFs from buyers', async () => {
    jest.spyOn(service, 'getById').mockResolvedValue({
      id: 'q1',
      buyer_company_id: 'comp-mine',
      status: 'Draft',
    } as any);

    await expect(
      service.generatePdf('q1', {
        id: 'b1',
        email: 'b@co.com',
        fullName: 'Buyer',
        role: RoleCode.BUYER,
        companyId: 'comp-mine',
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('notifies buyer users after a quotation is sent', async () => {
    const quotation = {
      id: 'q1',
      status: 'Draft',
      rfq_id: null,
      buyer_company_id: 'buyer-company',
      quotation_number: 'QTN-2026-0001',
      current_version: 2,
    };
    jest.spyOn(service, 'getById').mockResolvedValue(quotation as any);
    const transactionQuery = jest.fn().mockResolvedValue({ rowCount: 1, rows: [] });
    dbMock.transaction.mockImplementation((callback) =>
      callback({ query: transactionQuery }),
    );

    await service.send('q1', {
      id: 'sales-1',
      email: 'sales@example.com',
      fullName: 'Sales',
      role: RoleCode.SALES_MANAGER,
      companyId: null,
    });

    expect(mailMock.dispatchToBuyerCompany).toHaveBeenCalledWith(
      'buyer-company',
      expect.objectContaining({
        triggerKey: 'quotation_sent',
        variables: { quotationNumber: 'QTN-2026-0001', version: 2 },
      }),
    );
    expect(transactionQuery).toHaveBeenCalledWith(
      expect.stringContaining('viewed_at = NULL'),
      ['q1'],
    );
  });

  it('notifies the quotation creator when the buyer responds', async () => {
    const quotation = {
      id: 'q1',
      status: 'Viewed',
      rfq_id: null,
      quotation_number: 'QTN-2026-0001',
      created_by_user_id: 'sales-1',
      versions: [{ id: 'version-1', items: [{ id: 'item-1' }] }],
    };
    jest.spyOn(service, 'getBuyerQuotation').mockResolvedValue(quotation as any);
    dbMock.transaction.mockImplementation((callback) =>
      callback({
        query: jest.fn().mockImplementation(async (sql: string) =>
          sql.includes('valid_until < CURRENT_DATE')
            ? { rowCount: 1, rows: [{ expired: false }] }
            : sql.includes('SELECT buyer_decision')
            ? { rowCount: 1, rows: [{ buyer_decision: 'Approved' }] }
            : { rowCount: 1, rows: [] },
        ),
      }),
    );

    await service.buyerRespond(
      'q1',
      { decisions: [{ itemId: 'item-1', decision: 'Approved' }] },
      {
        id: 'buyer-1',
        email: 'buyer@example.com',
        fullName: 'Buyer',
        role: RoleCode.BUYER,
        companyId: 'buyer-company',
      },
    );

    expect(mailMock.dispatchToUser).toHaveBeenCalledWith(
      'sales-1',
      expect.objectContaining({
        triggerKey: 'quotation_responded',
        variables: { quotationNumber: 'QTN-2026-0001', status: 'Accepted' },
      }),
    );
  });

  it('rejects buyer responses when the quotation validity date has passed', async () => {
    const quotation = {
      id: 'q1',
      status: 'Viewed',
      rfq_id: null,
      quotation_number: 'QTN-2026-0001',
      created_by_user_id: 'sales-1',
      versions: [{ id: 'version-1', items: [{ id: 'item-1' }] }],
    };
    jest.spyOn(service, 'getBuyerQuotation').mockResolvedValue(quotation as any);
    const transactionQuery = jest.fn().mockResolvedValue({
      rowCount: 1,
      rows: [{ expired: true }],
    });
    dbMock.transaction.mockImplementation((callback) =>
      callback({ query: transactionQuery }),
    );

    await expect(
      service.buyerRespond(
        'q1',
        { decisions: [{ itemId: 'item-1', decision: 'Approved' }] },
        {
          id: 'buyer-1',
          email: 'buyer@example.com',
          fullName: 'Buyer',
          role: RoleCode.BUYER,
          companyId: 'buyer-company',
        },
      ),
    ).rejects.toThrow('Cannot respond to an expired quotation');

    expect(transactionQuery).toHaveBeenCalledWith(
      expect.stringContaining('valid_until < CURRENT_DATE'),
      ['q1'],
    );
    expect(transactionQuery).toHaveBeenCalledTimes(1);
    expect(mailMock.dispatchToUser).not.toHaveBeenCalled();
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
            status: 'Sent',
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

  it('paginates buyer quotations and reports the full matching total', async () => {
    dbMock.query
      .mockResolvedValueOnce({ rows: [{ id: 'quotation-1' }] })
      .mockResolvedValueOnce({ rows: [{ total: '7' }] });

    await expect(
      service.listBuyerQuotations(
        {
          id: 'buyer-1',
          email: 'buyer@example.com',
          fullName: 'Buyer',
          role: RoleCode.BUYER,
          companyId: 'company-1',
        },
        2,
        5,
      ),
    ).resolves.toEqual({
      items: [{ id: 'quotation-1' }],
      total: 7,
      page: 2,
      limit: 5,
    });

    expect(dbMock.query).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining('LIMIT $2 OFFSET $3'),
      ['company-1', 5, 5],
    );
    expect(dbMock.query).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining("status <> 'Draft'"),
      ['company-1'],
    );
  });
});
