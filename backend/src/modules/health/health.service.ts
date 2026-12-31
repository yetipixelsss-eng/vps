import { Injectable } from '@nestjs/common';
import { CloudinaryService } from '../../core/cloudinary/cloudinary.service';
import { DatabaseService } from '../../core/database/database.service';

export interface HealthStatus {
  status: 'ok' | 'degraded';
  service: string;
  database: 'connected' | 'disconnected';
  cloudinary: 'configured' | 'not_configured';
  timestamp: string;
}

/**
 * Verifies API liveness, PostgreSQL connectivity, and Cloudinary configuration.
 */
@Injectable()
export class HealthService {
  constructor(
    private readonly db: DatabaseService,
    private readonly cloudinary: CloudinaryService,
  ) {}

  async check(): Promise<HealthStatus> {
    const dbOk = await this.db.ping();

    return {
      status: dbOk ? 'ok' : 'degraded',
      service: 'vps-backend',
      database: dbOk ? 'connected' : 'disconnected',
      cloudinary: this.cloudinary.isConfigured() ? 'configured' : 'not_configured',
      timestamp: new Date().toISOString(),
    };
  }
}
