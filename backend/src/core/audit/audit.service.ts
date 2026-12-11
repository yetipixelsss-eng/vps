import { Injectable, Logger } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';

export interface AuditEntry {
  actorUserId?: string | null;
  actorRole?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
}

/**
 * Records security and commercial audit events into `activity_logs` (BRD §3.2 & §21.3).
 */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly db: DatabaseService) {}

  async log(entry: AuditEntry): Promise<void> {
    try {
      await this.db.query(
        `INSERT INTO activity_logs
          (actor_user_id, actor_role, action, entity_type, entity_id, metadata, ip_address)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7)`,
        [
          entry.actorUserId ?? null,
          entry.actorRole ?? null,
          entry.action,
          entry.entityType,
          entry.entityId ?? null,
          JSON.stringify(entry.metadata ?? {}),
          entry.ipAddress ?? null,
        ],
      );
    } catch (err) {
      // Never crash a business flow if audit insertion fails, but log loudly
      this.logger.error('Failed to write audit log', err instanceof Error ? err.stack : err);
    }
  }
}
