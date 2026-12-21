import { BadRequestException } from '@nestjs/common';
import { RoleCode } from '../../common/constants/roles.enum';
import { OperationsService } from './operations.service';

describe('OperationsService (11-KPI Dashboard & P1 Ops)', () => {
  let service: OperationsService;
  let dbMock: { query: jest.Mock; transaction: jest.Mock };

  beforeEach(() => {
    dbMock = { query: jest.fn(), transaction: jest.fn() };
    service = new OperationsService(dbMock as any, { log: jest.fn() } as any);
  });

  it('returns all 11 BRD CRM dashboard KPIs', async () => {
    dbMock.query.mockResolvedValueOnce({
      rows: [
        {
          total_buyers: 10,
          new_buyers: 3,
          total_rfqs: 12,
          pending_rfqs: 4,
          quotations_sent: 8,
          pending_quotations: 2,
          approved_quotations: 5,
          active_orders: 6,
          pending_production: 2,
          pending_inspection: 1,
          shipments_dispatched: 3,
        },
      ],
    });

    const metrics = await service.getDashboardMetrics({});
    expect(metrics).toMatchObject({
      totalBuyers: 10,
      newBuyers: 3,
      totalRfqs: 12,
      pendingRfqs: 4,
      quotationsSent: 8,
      pendingQuotations: 2,
      approvedQuotations: 5,
      activeOrders: 6,
      pendingProduction: 2,
      pendingInspection: 1,
      shipmentsDispatched: 3,
    });
  });

  it.each([
    ['date-only', '2026-12-08', '2026-12-08T23:59:59.999Z'],
    ['ISO timestamp', '2026-12-08T00:00:00Z', '2026-12-08T00:00:00.000Z'],
  ])('normalizes the dashboard to filter when provided as %s', async (_label, to, expectedTo) => {
    dbMock.query.mockResolvedValueOnce({ rows: [{}] });

    const metrics = await service.getDashboardMetrics({ to });

    expect(dbMock.query.mock.calls[0][1][1]).toEqual(new Date(expectedTo));
    expect(metrics.period.to).toBe(expectedTo);
  });

  it('requires development record approval before converting to catalogue product', async () => {
    dbMock.query.mockResolvedValueOnce({
      rowCount: 1,
      rows: [{ id: 'd1', status: 'Sample in Progress', buyer_approved: false }],
    });

    await expect(
      service.convertDevelopmentToProduct(
        'd1',
        { vpsSku: 'VPS-DEV-1', categoryId: 'c1' },
        { id: 'u1', email: 'm@vps.com', fullName: 'M', role: RoleCode.MERCHANDISER, companyId: null },
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('paginates development, inspection, and shipment lists while preserving filters', async () => {
    dbMock.query
      .mockResolvedValueOnce({ rows: [{ id: 'development-1' }] })
      .mockResolvedValueOnce({ rows: [{ total: '8' }] })
      .mockResolvedValueOnce({ rows: [{ id: 'inspection-1' }] })
      .mockResolvedValueOnce({ rows: [{ total: '2' }] })
      .mockResolvedValueOnce({ rows: [{ id: 'shipment-1' }] })
      .mockResolvedValueOnce({ rows: [{ total: '9' }] });

    await expect(service.listDevelopment(2, 4)).resolves.toEqual({
      items: [{ id: 'development-1' }],
      total: 8,
      page: 2,
      limit: 4,
    });
    await expect(service.listInspections('order-1', 2, 4)).resolves.toEqual({
      items: [{ id: 'inspection-1' }],
      total: 2,
      page: 2,
      limit: 4,
    });
    await expect(service.listShipments('order-1', 2, 4)).resolves.toEqual({
      items: [{ id: 'shipment-1' }],
      total: 9,
      page: 2,
      limit: 4,
    });

    expect(dbMock.query).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining('LIMIT $1 OFFSET $2'),
      [4, 4],
    );
    expect(dbMock.query).toHaveBeenNthCalledWith(
      3,
      expect.stringContaining('i.order_id = $1'),
      ['order-1', 4, 4],
    );
    expect(dbMock.query).toHaveBeenNthCalledWith(
      4,
      expect.stringContaining('WHERE i.order_id = $1'),
      ['order-1'],
    );
    expect(dbMock.query).toHaveBeenNthCalledWith(
      5,
      expect.stringContaining('s.order_id = $1'),
      ['order-1', 4, 4],
    );
    expect(dbMock.query).toHaveBeenNthCalledWith(
      6,
      expect.stringContaining('WHERE s.order_id = $1'),
      ['order-1'],
    );
  });
});
