import { ConfigService } from '@nestjs/config';
import { MailService } from './mail.service';

describe('MailService dispatch', () => {
  let service: MailService;
  let dbMock: { query: jest.Mock };

  beforeEach(() => {
    dbMock = { query: jest.fn() };
    service = new MailService(
      dbMock as any,
      new ConfigService({ MAIL_ENABLED: 'false' }),
    );
  });

  it('escapes template variables in HTML before creating an in-app notification', async () => {
    dbMock.query
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [
          {
            subject: 'Welcome {{name}}',
            body_html: '<p>Hello {{name}}</p>',
            is_active: true,
          },
        ],
      })
      .mockResolvedValueOnce({ rowCount: 1, rows: [] });

    await service.dispatch({
      triggerKey: 'buyer_welcome',
      recipientUserId: 'user-1',
      recipientEmail: 'buyer@example.com',
      title: 'Welcome',
      variables: { name: '<script>alert(1)</script>' },
    });

    expect(dbMock.query).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining('INSERT INTO notifications'),
      [
        'user-1',
        'buyer_welcome',
        'Welcome <script>alert(1)</script>',
        'Hello &lt;script&gt;alert(1)&lt;/script&gt;',
        null,
        null,
      ],
    );
  });

  it('dispatches notifications to each active, verified buyer in a company', async () => {
    dbMock.query
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [{ id: 'buyer-1', email: 'buyer@example.com' }],
      })
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [{ subject: 'Order {{orderNumber}}', body_html: '<p>{{orderNumber}}</p>', is_active: true }],
      })
      .mockResolvedValueOnce({ rowCount: 1, rows: [] });

    await service.dispatchToBuyerCompany('company-1', {
      triggerKey: 'order_confirmed',
      title: 'Order confirmed',
      variables: { orderNumber: 'ORD-1' },
      entityType: 'order',
      entityId: 'order-1',
    });

    expect(dbMock.query).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining("r.code = 'buyer'"),
      ['company-1'],
    );
    expect(dbMock.query).toHaveBeenNthCalledWith(
      3,
      expect.stringContaining('INSERT INTO notifications'),
      [
        'buyer-1',
        'order_confirmed',
        'Order ORD-1',
        'ORD-1',
        'order',
        'order-1',
      ],
    );
  });

  it('paginates notifications and returns their full total', async () => {
    dbMock.query
      .mockResolvedValueOnce({ rows: [{ id: 'notification-1' }] })
      .mockResolvedValueOnce({ rows: [{ total: '52' }] });

    await expect(service.listMyNotifications('user-1', 2, 20)).resolves.toEqual({
      items: [{ id: 'notification-1' }],
      total: 52,
      page: 2,
      limit: 20,
    });

    expect(dbMock.query).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining('LIMIT $2 OFFSET $3'),
      ['user-1', 20, 20],
    );
    expect(dbMock.query).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining('COUNT(*) AS total'),
      ['user-1'],
    );
  });
});
