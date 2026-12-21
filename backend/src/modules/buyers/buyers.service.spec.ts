import { NotFoundException } from '@nestjs/common';
import { RoleCode } from '../../common/constants/roles.enum';
import { BuyersService } from './buyers.service';

describe('BuyersService CRM account manager validation', () => {
  it('escapes spreadsheet formulas in the buyer CSV export', async () => {
    const db = {
      query: jest.fn().mockResolvedValue({
        rows: [{ company_name: '=1+1', primary_contact: '@SUM(1,1)' }],
      }),
    };
    const service = new BuyersService(db as any, { log: jest.fn() } as any);

    const csv = await service.exportBuyersCsv();

    expect(csv).toContain("'=1+1");
    expect(csv).toContain("'@SUM(1,1)");
  });

  it('rejects account managers who are inactive or not internal', async () => {
    const query = jest.fn().mockResolvedValue({ rowCount: 0, rows: [] });
    const db = {
      transaction: jest.fn((callback) => callback({ query })),
    };
    const service = new BuyersService(db as any, { log: jest.fn() } as any);

    await expect(
      service.updateBuyerCrm(
        'buyer-company',
        { accountManagerId: '00000000-0000-4000-8000-000000000001' },
        {
          id: 'admin-1',
          email: 'admin@example.com',
          fullName: 'Admin',
          role: RoleCode.ADMIN,
          companyId: null,
        },
      ),
    ).rejects.toThrow(NotFoundException);

    expect(query).toHaveBeenCalledWith(
      expect.stringContaining('u.is_active = true AND r.is_internal = true'),
      ['00000000-0000-4000-8000-000000000001'],
    );
    expect(query).not.toHaveBeenCalledWith(
      expect.stringContaining('UPDATE companies'),
      expect.anything(),
    );
  });

  it('paginates active saved products with a matching total', async () => {
    const query = jest
      .fn()
      .mockResolvedValueOnce({ rows: [{ id: 'product-1' }] })
      .mockResolvedValueOnce({ rows: [{ total: '3' }] });
    const service = new BuyersService({ query } as any, { log: jest.fn() } as any);

    await expect(
      service.listSavedProducts(
        {
          id: 'buyer-1',
          email: 'buyer@example.com',
          fullName: 'Buyer',
          role: RoleCode.BUYER,
          companyId: 'company-1',
        },
        2,
        10,
      ),
    ).resolves.toEqual({
      items: [{ id: 'product-1' }],
      total: 3,
      page: 2,
      limit: 10,
    });

    expect(query).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining('LIMIT $2 OFFSET $3'),
      ['company-1', 10, 10],
    );
    expect(query).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining("p.status = 'Active'"),
      ['company-1'],
    );
  });

  it('returns an empty pagination envelope when the buyer has no company', async () => {
    const query = jest.fn();
    const service = new BuyersService({ query } as any, { log: jest.fn() } as any);

    await expect(
      service.listSavedProducts(
        {
          id: 'buyer-1',
          email: 'buyer@example.com',
          fullName: 'Buyer',
          role: RoleCode.BUYER,
          companyId: null,
        },
        3,
        5,
      ),
    ).resolves.toEqual({ items: [], total: 0, page: 3, limit: 5 });
    expect(query).not.toHaveBeenCalled();
  });
});
