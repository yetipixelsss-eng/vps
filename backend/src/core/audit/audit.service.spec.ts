import { AuditService } from './audit.service';

describe('AuditService', () => {
  it('writes normalized audit entries to the database', async () => {
    const query = jest.fn().mockResolvedValue({ rowCount: 1, rows: [] });
    const service = new AuditService({ query } as any);

    await service.log({
      actorUserId: 'user-1',
      actorRole: 'admin',
      action: 'TEST_ACTION',
      entityType: 'test',
      entityId: 'entity-1',
    });

    expect(query).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO activity_logs'),
      ['user-1', 'admin', 'TEST_ACTION', 'test', 'entity-1', '{}', null],
    );
  });

  it('logs database failures without breaking the caller', async () => {
    const query = jest.fn().mockRejectedValue(new Error('database unavailable'));
    const service = new AuditService({ query } as any);
    const logger = (service as any).logger;
    const errorLog = jest.spyOn(logger, 'error').mockImplementation();

    await expect(
      service.log({ action: 'TEST_ACTION', entityType: 'test' }),
    ).resolves.toBeUndefined();
    expect(errorLog).toHaveBeenCalledWith(
      'Failed to write audit log',
      expect.any(String),
    );
  });
});
