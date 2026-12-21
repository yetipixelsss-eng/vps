import { NotFoundException } from '@nestjs/common';
import { RoleCode } from '../../common/constants/roles.enum';
import { RfqsService } from './rfqs.service';

describe('RfqsService notifications', () => {
  let service: RfqsService;
  let dbMock: {
    query: jest.Mock;
    transaction: jest.Mock;
    nextDocumentSequence: jest.Mock;
  };
  let mailMock: { dispatchToInternalTeam: jest.Mock };
  let auditMock: { log: jest.Mock };

  beforeEach(() => {
    dbMock = {
      query: jest.fn(),
      transaction: jest.fn(),
      nextDocumentSequence: jest.fn().mockResolvedValue(1),
    };
    mailMock = { dispatchToInternalTeam: jest.fn().mockResolvedValue(undefined) };
    auditMock = { log: jest.fn().mockResolvedValue(undefined) };
    service = new RfqsService(
      dbMock as any,
      auditMock as any,
      mailMock as any,
    );
  });

  it('rejects assignments to inactive or non-internal users', async () => {
    const transactionQuery = jest.fn().mockResolvedValue({ rowCount: 0, rows: [] });
    dbMock.transaction.mockImplementation((callback) =>
      callback({ query: transactionQuery }),
    );

    await expect(
      service.assignRfq(
        'rfq-1',
        '00000000-0000-4000-8000-000000000001',
        {
          id: 'admin-1',
          email: 'admin@example.com',
          fullName: 'Admin',
          role: RoleCode.ADMIN,
          companyId: null,
        },
      ),
    ).rejects.toThrow(NotFoundException);

    expect(transactionQuery).toHaveBeenCalledWith(
      expect.stringContaining('u.is_active = true AND r.is_internal = true'),
      ['00000000-0000-4000-8000-000000000001'],
    );
    expect(transactionQuery).not.toHaveBeenCalledWith(
      expect.stringContaining('UPDATE rfqs'),
      expect.anything(),
    );
    expect(auditMock.log).not.toHaveBeenCalled();
  });

  it('notifies the internal team after a buyer submits an RFQ', async () => {
    dbMock.query.mockResolvedValueOnce({
      rowCount: 1,
      rows: [{ id: 'product-1' }],
    });
    const clientQuery = jest.fn().mockImplementation(async (sql: string) => {
      if (sql.includes('INSERT INTO rfqs')) {
        return {
          rowCount: 1,
          rows: [{ id: 'rfq-1', rfq_number: 'RFQ-2026-0001', status: 'Submitted' }],
        };
      }
      return { rowCount: 1, rows: [] };
    });
    dbMock.transaction.mockImplementation((callback) => callback({ query: clientQuery }));
    jest.spyOn(service, 'getBuyerRfq').mockResolvedValue({ id: 'rfq-1' } as any);

    await service.createRfq(
      {
        destinationCountry: 'Germany',
        items: [{ productId: 'product-1', quantity: 50 }],
      } as any,
      {
        id: 'buyer-1',
        email: 'buyer@example.com',
        fullName: 'Buyer',
        role: RoleCode.BUYER,
        companyId: 'buyer-company',
      },
    );

    expect(mailMock.dispatchToInternalTeam).toHaveBeenCalledWith(
      expect.objectContaining({
        triggerKey: 'rfq_submitted',
        variables: { rfqNumber: 'RFQ-2026-0001', itemCount: 1 },
        entityId: 'rfq-1',
      }),
    );
    expect(dbMock.nextDocumentSequence).toHaveBeenCalledWith(
      expect.anything(),
      'RFQ',
      new Date().getUTCFullYear(),
    );
  });

  it('paginates buyer custom-sourcing requests', async () => {
    dbMock.query
      .mockResolvedValueOnce({ rows: [{ id: 'csr-1' }] })
      .mockResolvedValueOnce({ rows: [{ total: '6' }] });

    await expect(
      service.listBuyerCustomSourcing(
        {
          id: 'buyer-1',
          email: 'buyer@example.com',
          fullName: 'Buyer',
          role: RoleCode.BUYER,
          companyId: 'company-1',
        },
        2,
        3,
      ),
    ).resolves.toEqual({
      items: [{ id: 'csr-1' }],
      total: 6,
      page: 2,
      limit: 3,
    });

    expect(dbMock.query).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining('LIMIT $2 OFFSET $3'),
      ['company-1', 3, 3],
    );
    expect(dbMock.query).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining('COUNT(*) AS total FROM custom_sourcing_requests'),
      ['company-1'],
    );
  });
});
