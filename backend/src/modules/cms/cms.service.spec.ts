import { ConfigService } from '@nestjs/config';
import { CmsService } from './cms.service';

describe('CmsService (Public Filter & Sitemap)', () => {
  let service: CmsService;
  let dbMock: { query: jest.Mock; transaction: jest.Mock };

  beforeEach(() => {
    dbMock = { query: jest.fn(), transaction: jest.fn() };
    service = new CmsService(
      dbMock as any,
      new ConfigService({ FRONTEND_URL: 'https://vps-sourcing.com' }),
      { log: jest.fn() } as any,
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
});
