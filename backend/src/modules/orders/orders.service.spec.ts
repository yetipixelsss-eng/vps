import { BadRequestException, ConflictException } from '@nestjs/common';
import { RoleCode } from '../../common/constants/roles.enum';
import { OrdersService } from './orders.service';

describe('OrdersService (Commercial Control & Buyer Privacy)', () => {
  let service: OrdersService;
  let dbMock: {
    query: jest.Mock;
    transaction: jest.Mock;
    nextDocumentSequence: jest.Mock;
  };
  let mailMock: { dispatchToBuyerCompany: jest.Mock };

  beforeEach(() => {
    dbMock = {
      query: jest.fn(),
      transaction: jest.fn(),
      nextDocumentSequence: jest.fn().mockResolvedValue(1),
    };
    mailMock = { dispatchToBuyerCompany: jest.fn().mockResolvedValue(undefined) };
    service = new OrdersService(
      dbMock as any,
      { log: jest.fn() } as any,
      mailMock as any,
    );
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

  it('notifies buyer users when a confirmed order is created', async () => {
    const transactionQuery = jest.fn().mockImplementation(async (sql: string) => {
      if (sql.includes('FROM quotations') && sql.includes('FOR UPDATE')) {
        return {
          rowCount: 1,
          rows: [
            {
              id: 'q1',
              status: 'Accepted',
              current_version: 1,
              buyer_company_id: 'buyer-company',
              rfq_id: null,
              currency: 'USD',
            },
          ],
        };
      }
      if (sql.includes('FROM quotation_versions')) {
        return { rowCount: 1, rows: [{ id: 'version-1' }] };
      }
      if (sql.includes('FROM quotation_items')) {
        return {
          rowCount: 1,
          rows: [
            {
              id: 'quotation-item-1',
              buyer_confirmed_quantity: 10,
              quoted_quantity: 10,
              product_id: 'product-1',
              vps_sku: 'VPS-001',
              product_description: 'Product',
              unit_price: 5,
              currency: 'USD',
            },
          ],
        };
      }
      if (sql.includes('FROM orders WHERE quotation_id')) {
        return { rowCount: 0, rows: [] };
      }
      if (sql.includes('INSERT INTO orders')) {
        return { rowCount: 1, rows: [{ id: 'order-1' }] };
      }
      return { rowCount: 1, rows: [] };
    });
    dbMock.transaction.mockImplementation((callback) => callback({ query: transactionQuery }));
    jest.spyOn(service, 'getAdminOrder').mockResolvedValue({ id: 'order-1' } as any);

    await service.confirmFromQuotation(
      {
        quotationId: 'q1',
        buyerPoReference: 'PO-101',
        deliveryDestination: 'Berlin',
        incoterms: 'FOB',
        paymentTerms: '30/70',
        commercialTermsConfirmed: true,
        supplierAvailabilityConfirmed: true,
      },
      {
        id: 'admin-1',
        email: 'admin@example.com',
        fullName: 'Admin',
        role: RoleCode.ADMIN,
        companyId: null,
      },
    );

    const currentYear = new Date().getUTCFullYear();
    expect(mailMock.dispatchToBuyerCompany).toHaveBeenCalledWith(
      'buyer-company',
      expect.objectContaining({
        triggerKey: 'order_confirmed',
        variables: {
          orderNumber: `ORD-${currentYear}-0001`,
          buyerPoReference: 'PO-101',
        },
      }),
    );
    expect(transactionQuery).toHaveBeenCalledWith(
      'SELECT * FROM quotations WHERE id = $1 FOR UPDATE',
      ['q1'],
    );
  });

  it('rejects a second order for a quotation that already has an order', async () => {
    const transactionQuery = jest.fn().mockImplementation(async (sql: string) => {
      if (sql.includes('FROM quotations') && sql.includes('FOR UPDATE')) {
        return {
          rowCount: 1,
          rows: [{ id: 'q1', status: 'Accepted', current_version: 1 }],
        };
      }
      if (sql.includes('FROM orders WHERE quotation_id')) {
        return {
          rowCount: 1,
          rows: [{ id: 'existing-order', idempotency_key: null }],
        };
      }
      return { rowCount: 0, rows: [] };
    });
    dbMock.transaction.mockImplementation((callback) => callback({ query: transactionQuery }));

    await expect(
      service.confirmFromQuotation(
        {
          quotationId: 'q1',
          buyerPoReference: 'PO-102',
          deliveryDestination: 'Berlin',
          incoterms: 'FOB',
          paymentTerms: '30/70',
          commercialTermsConfirmed: true,
          supplierAvailabilityConfirmed: true,
        },
        {
          id: 'admin-1',
          email: 'admin@example.com',
          fullName: 'Admin',
          role: RoleCode.ADMIN,
          companyId: null,
        },
      ),
    ).rejects.toThrow(ConflictException);

    expect(transactionQuery).not.toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO orders'),
      expect.anything(),
    );
  });

  it('blocks order creation when quotation is not Accepted or Partially Accepted', async () => {
    dbMock.transaction.mockImplementation((callback) =>
      callback({
        query: jest.fn().mockImplementation(async (sql: string) =>
          sql.includes('FROM quotations')
            ? { rowCount: 1, rows: [{ id: 'q1', status: 'Sent' }] }
            : { rowCount: 0, rows: [] },
        ),
      }),
    );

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

  it('notifies buyer users only for buyer-visible order milestones', async () => {
    dbMock.query.mockResolvedValueOnce({
      rowCount: 1,
      rows: [
        {
          id: 'order-1',
          order_number: 'ORD-2026-0001',
          buyer_company_id: 'buyer-company',
        },
      ],
    });
    dbMock.transaction.mockImplementation((callback) =>
      callback({ query: jest.fn().mockResolvedValue({ rowCount: 1, rows: [] }) }),
    );
    jest.spyOn(service, 'getAdminOrder').mockResolvedValue({ id: 'order-1' } as any);

    await service.updateStatus(
      'order-1',
      {
        status: 'Dispatched',
        milestoneTitle: 'Shipment dispatched',
        isBuyerVisible: true,
      },
      {
        id: 'logistics-1',
        email: 'logistics@example.com',
        fullName: 'Logistics',
        role: RoleCode.LOGISTICS_STAFF,
        companyId: null,
      },
    );

    expect(mailMock.dispatchToBuyerCompany).toHaveBeenCalledWith(
      'buyer-company',
      expect.objectContaining({
        triggerKey: 'order_milestone_updated',
        variables: {
          orderNumber: 'ORD-2026-0001',
          milestone: 'Shipment dispatched',
        },
      }),
    );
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

  it('paginates buyer orders and reports the full matching total', async () => {
    dbMock.query
      .mockResolvedValueOnce({ rows: [{ id: 'order-1' }] })
      .mockResolvedValueOnce({ rows: [{ total: '4' }] });

    await expect(
      service.listBuyerOrders(
        {
          id: 'buyer-1',
          email: 'buyer@example.com',
          fullName: 'Buyer',
          role: RoleCode.BUYER,
          companyId: 'company-1',
        },
        3,
        2,
      ),
    ).resolves.toEqual({
      items: [{ id: 'order-1' }],
      total: 4,
      page: 3,
      limit: 2,
    });

    expect(dbMock.query).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining('LIMIT $2 OFFSET $3'),
      ['company-1', 2, 4],
    );
    expect(dbMock.query).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining('COUNT(*) AS total FROM orders'),
      ['company-1'],
    );
  });
});
