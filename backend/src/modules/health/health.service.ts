import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../core/database/database.service';
import { SupabaseService } from '../../core/supabase/supabase.service';

export interface HealthStatus {
  status: 'ok' | 'degraded';
  service: string;
  database: 'connected' | 'disconnected';
  supabase: 'configured' | 'not_configured';
  timestamp: string;
}

/**
 * Verifies API liveness, PostgreSQL connectivity, and Supabase configuration.
 */
@Injectable()
export class HealthService {
  constructor(
    private readonly db: DatabaseService,
    private readonly supabase: SupabaseService,
  ) {}

  async check(): Promise<HealthStatus> {
    const dbOk = await this.db.ping();

    return {
      status: dbOk ? 'ok' : 'degraded',
      service: 'vps-backend',
      database: dbOk ? 'connected' : 'disconnected',
      supabase: this.supabase.isConfigured() ? 'configured' : 'not_configured',
      timestamp: new Date().toISOString(),
    };
  }
}
