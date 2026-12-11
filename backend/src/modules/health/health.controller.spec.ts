import { Test, TestingModule } from '@nestjs/testing';
import { HealthController } from './health.controller';
import { HealthService } from './health.service';
import { DatabaseService } from '../../core/database/database.service';
import { SupabaseService } from '../../core/supabase/supabase.service';

describe('HealthController', () => {
  let controller: HealthController;
  let dbMock: { ping: jest.Mock };
  let supabaseMock: { isConfigured: jest.Mock };

  beforeEach(async () => {
    dbMock = { ping: jest.fn() };
    supabaseMock = { isConfigured: jest.fn().mockReturnValue(false) };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        HealthService,
        { provide: DatabaseService, useValue: dbMock },
        { provide: SupabaseService, useValue: supabaseMock },
      ],
    }).compile();

    controller = module.get<HealthController>(HealthController);
  });

  it('returns ok when PostgreSQL responds', async () => {
    dbMock.ping.mockResolvedValue(true);
    supabaseMock.isConfigured.mockReturnValue(true);

    const result = await controller.check();

    expect(result.status).toBe('ok');
    expect(result.database).toBe('connected');
    expect(result.supabase).toBe('configured');
  });

  it('returns degraded when PostgreSQL is unreachable', async () => {
    dbMock.ping.mockResolvedValue(false);

    const result = await controller.check();

    expect(result.status).toBe('degraded');
    expect(result.database).toBe('disconnected');
    expect(result.supabase).toBe('not_configured');
  });
});
