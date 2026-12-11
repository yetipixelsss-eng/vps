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
});
