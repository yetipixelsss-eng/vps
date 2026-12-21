import { SuppliersService } from './suppliers.service';

describe('SuppliersService', () => {
  it('applies supplier filters consistently to page data and count', async () => {
    const query = jest
      .fn()
      .mockResolvedValueOnce({ rows: [{ id: 'supplier-1' }] })
      .mockResolvedValueOnce({ rows: [{ total: '6' }] });
    const service = new SuppliersService(
      { query } as any,
      { log: jest.fn() } as any,
    );

    await expect(service.list('  brass ', 'Active', 2, 5)).resolves.toEqual({
      items: [{ id: 'supplier-1' }],
      total: 6,
      page: 2,
      limit: 5,
    });
    expect(query).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining('WHERE (company_name ILIKE $1 OR supplier_code ILIKE $1 OR city ILIKE $1) AND status = $2'),
      ['%brass%', 'Active', 5, 5],
    );
    expect(query).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining('COUNT(*) AS total FROM suppliers'),
      ['%brass%', 'Active'],
    );
  });
});
