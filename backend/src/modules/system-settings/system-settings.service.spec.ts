import { BadRequestException } from '@nestjs/common';
import { RoleCode } from '../../common/constants/roles.enum';
import { SystemSettingsService } from './system-settings.service';

describe('SystemSettingsService', () => {
  it('lists only supported operational settings', async () => {
    const query = jest.fn().mockResolvedValue({ rows: [{ key: 'default_currency' }] });
    const service = new SystemSettingsService(
      { query } as any,
      { log: jest.fn() } as any,
    );

    await expect(service.list()).resolves.toEqual([
      { key: 'default_currency' },
    ]);
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining('WHERE key = ANY($1::text[])'),
      [[
        'require_buyer_admin_approval',
        'default_currency',
        'quotation_validity_days',
      ]],
    );
  });

  it('validates and audits supported setting updates', async () => {
    const query = jest.fn().mockResolvedValue({
      rowCount: 1,
      rows: [{ key: 'require_buyer_admin_approval', value: true }],
    });
    const audit = { log: jest.fn().mockResolvedValue(undefined) };
    const service = new SystemSettingsService({ query } as any, audit as any);
    const actor = {
      id: 'admin-1',
      email: 'admin@example.com',
      fullName: 'Admin',
      role: RoleCode.ADMIN,
      companyId: null,
    };

    await expect(
      service.update(
        'require_buyer_admin_approval',
        { value: true },
        actor,
        '192.0.2.1',
      ),
    ).resolves.toMatchObject({
      key: 'require_buyer_admin_approval',
      value: true,
    });
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining('UPDATE system_settings'),
      ['true', 'require_buyer_admin_approval'],
    );
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'SYSTEM_SETTING_UPDATED',
        entityId: 'require_buyer_admin_approval',
        metadata: { key: 'require_buyer_admin_approval', value: true },
        ipAddress: '192.0.2.1',
      }),
    );
  });

  it('rejects unknown keys and values with the wrong setting type', async () => {
    const query = jest.fn();
    const service = new SystemSettingsService(
      { query } as any,
      { log: jest.fn() } as any,
    );
    const actor = {
      id: 'admin-1',
      email: 'admin@example.com',
      fullName: 'Admin',
      role: RoleCode.ADMIN,
      companyId: null,
    };

    await expect(
      service.update('unknown_setting', { value: true }, actor),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.update('require_buyer_admin_approval', { value: 'true' }, actor),
    ).rejects.toThrow(BadRequestException);
    expect(query).not.toHaveBeenCalled();
  });
});
