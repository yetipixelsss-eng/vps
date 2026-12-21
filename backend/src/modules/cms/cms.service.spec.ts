import { ConfigService } from '@nestjs/config';
import { RoleCode } from '../../common/constants/roles.enum';
import { CmsService } from './cms.service';

describe('CmsService (Public Filter & Sitemap)', () => {
  let service: CmsService;
  let dbMock: { query: jest.Mock; transaction: jest.Mock };
  let auditMock: { log: jest.Mock };

  beforeEach(() => {
    dbMock = { query: jest.fn(), transaction: jest.fn() };
    auditMock = { log: jest.fn() };
    service = new CmsService(
      dbMock as any,
      new ConfigService({ FRONTEND_URL: 'https://vps-sourcing.com' }),
      auditMock as any,
    );
  });

  it('public slug lookup queries only Published pages', async () => {
    dbMock.query.mockResolvedValueOnce({ rowCount: 1, rows: [{ slug: 'privacy-policy' }] });
    await service.getPublishedBySlug('privacy-policy');

    const sql: string = dbMock.query.mock.calls[0][0];
    expect(sql).toContain("status = 'Published'");
  });

  it('generates valid XML sitemap for published pages and active products', async () => {
    dbMock.query
      .mockResolvedValueOnce({
        rows: [
          { slug: 'home', page_type: 'homepage', updated_at: new Date('2026-12-01') },
          { slug: 'privacy-policy', page_type: 'legal', updated_at: new Date('2026-12-01') },
        ],
      })
      .mockResolvedValueOnce({
        rows: [{ slug: 'brass-vase', updated_at: new Date('2026-12-02') }],
      });

    const xml = await service.generateSitemapXml();
    expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    expect(xml).toContain('<loc>https://vps-sourcing.com</loc>');
    expect(xml).toContain('<loc>https://vps-sourcing.com/legal/privacy-policy</loc>');
    expect(xml).toContain('<loc>https://vps-sourcing.com/catalogue/brass-vase</loc>');
  });

  it('paginates admin pages and IP complaints without dropping page filters', async () => {
    dbMock.query
      .mockResolvedValueOnce({ rows: [{ id: 'page-1' }] })
      .mockResolvedValueOnce({ rows: [{ total: '12' }] })
      .mockResolvedValueOnce({ rows: [{ id: 'complaint-1' }] })
      .mockResolvedValueOnce({ rows: [{ total: '22' }] });

    await expect(service.listAdminPages('legal', 2, 5)).resolves.toEqual({
      items: [{ id: 'page-1' }],
      total: 12,
      page: 2,
      limit: 5,
    });
    await expect(service.listIpComplaints(3, 10)).resolves.toEqual({
      items: [{ id: 'complaint-1' }],
      total: 22,
      page: 3,
      limit: 10,
    });

    expect(dbMock.query).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining('WHERE page_type = $1'),
      ['legal', 5, 5],
    );
    expect(dbMock.query).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining('COUNT(*) AS total FROM cms_pages WHERE page_type = $1'),
      ['legal'],
    );
    expect(dbMock.query).toHaveBeenNthCalledWith(
      3,
      expect.stringContaining('LIMIT $1 OFFSET $2'),
      [10, 20],
    );
  });

  it('disallows the frontend CRM path in robots.txt', () => {
    expect(service.getRobotsTxt()).toContain('Disallow: /crm/');
  });

  it('filters and paginates contact enquiries', async () => {
    dbMock.query
      .mockResolvedValueOnce({ rows: [{ id: 'contact-1' }] })
      .mockResolvedValueOnce({ rows: [{ total: '9' }] });

    await expect(service.listContactEnquiries('New', 2, 5)).resolves.toEqual({
      items: [{ id: 'contact-1' }],
      total: 9,
      page: 2,
      limit: 5,
    });

    expect(dbMock.query).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining('WHERE status = $1'),
      ['New', 5, 5],
    );
    expect(dbMock.query).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining('COUNT(*) AS total FROM contact_enquiries WHERE status = $1'),
      ['New'],
    );
  });

  it('updates and audits contact enquiry status changes', async () => {
    dbMock.query.mockResolvedValueOnce({
      rowCount: 1,
      rows: [{ id: 'contact-1', status: 'Closed' }],
    });
    const actor = {
      id: 'sales-1',
      email: 'sales@example.com',
      fullName: 'Sales',
      role: RoleCode.SALES_MANAGER,
      companyId: null,
    };

    await expect(
      service.updateContactEnquiry('contact-1', { status: 'Closed' }, actor),
    ).resolves.toMatchObject({ id: 'contact-1', status: 'Closed' });
    expect(dbMock.query).toHaveBeenCalledWith(
      expect.stringContaining('UPDATE contact_enquiries'),
      ['Closed', 'contact-1'],
    );
    expect(auditMock.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'CONTACT_ENQUIRY_STATUS_UPDATED',
        entityId: 'contact-1',
        metadata: { status: 'Closed' },
      }),
    );
  });
});
