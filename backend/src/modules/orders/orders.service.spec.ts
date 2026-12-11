import { BadRequestException } from '@nestjs/common';
import { RoleCode } from '../../common/constants/roles.enum';
import { OrdersService } from './orders.service';

describe('OrdersService (Commercial Control & Buyer Privacy)', () => {
  let service: OrdersService;
  let dbMock: { query: jest.Mock; transaction: jest.Mock };

  beforeEach(() => {
    dbMock = { query: jest.fn(), transaction: jest.fn() };
    service = new OrdersService(dbMock as any, { log: jest.fn() } as any);
  });

  it('blocks order creation when commercial control flags are false', async () => {
    await expect(
      service.confirmFromQuotation(
        {
          quotationId: '00000000-0000-4000-8000-000000000001',
          buyerPoReference: 'PO-101',
          deliveryDestination: 'Berlin',
          incoterms: 'FOB Mundra',
          paymentTerms: '30/70',
          commercialTermsConfirmed: false,
          supplierAvailabilityConfirmed: true,
        },
        { id: 'u1', email: 'a@vps.com', fullName: 'Admin', role: RoleCode.ADMIN, companyId: null },
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('blocks order creation when quotation is not Accepted or Partially Accepted', async () => {
    dbMock.query.mockResolvedValueOnce({
      rowCount: 1,
      rows: [{ id: 'q1', status: 'Sent' }],
    });

    await expect(
      service.confirmFromQuotation(
        {
          quotationId: '00000000-0000-4000-8000-000000000001',
          buyerPoReference: 'PO-101',
          deliveryDestination: 'Berlin',
          incoterms: 'FOB Mundra',
          paymentTerms: '30/70',
          commercialTermsConfirmed: true,
          supplierAvailabilityConfirmed: true,
        },
        { id: 'u1', email: 'a@vps.com', fullName: 'Admin', role: RoleCode.ADMIN, companyId: null },
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('buyer order tracking filters buyer-visible milestones/docs and hides supplier_id', async () => {
    dbMock.query
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 'ord-1', order_number: 'ORD-2026-0001' }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] });

    await service.getBuyerOrder('ord-1', {
      id: 'b1',
      email: 'b@co.com',
      fullName: 'Buyer',
      role: RoleCode.BUYER,
      companyId: 'comp-1',
    });

    const itemsSql: string = dbMock.query.mock.calls[1][0];
    const milestonesSql: string = dbMock.query.mock.calls[2][0];
    const docsSql: string = dbMock.query.mock.calls[3][0];

    expect(itemsSql).not.toContain('supplier_id');
    expect(milestonesSql).toContain('is_buyer_visible = true');
    expect(docsSql).toContain('is_buyer_visible = true');
  });
});
