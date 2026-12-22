import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { AuditService } from '../../core/audit/audit.service';
import { DatabaseService } from '../../core/database/database.service';
import { UpdateSystemSettingDto } from './dto/system-settings.dto';

export interface SystemSettingRecord {
  key: string;
  value: unknown;
  description: string | null;
  updated_at: Date;
}

const SYSTEM_SETTING_KEYS = [
  'require_buyer_admin_approval',
  'default_currency',
  'quotation_validity_days',
] as const;

@Injectable()
export class SystemSettingsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly audit: AuditService,
  ) {}

  async list(): Promise<SystemSettingRecord[]> {
    const res = await this.db.query<SystemSettingRecord>(
      `SELECT key, value, description, updated_at
       FROM system_settings
       WHERE key = ANY($1::text[])
       ORDER BY key`,
      [SYSTEM_SETTING_KEYS],
    );
    return res.rows;
  }

  async update(
    key: string,
    dto: UpdateSystemSettingDto,
    actor: AuthenticatedUser,
    ipAddress?: string,
  ): Promise<SystemSettingRecord> {
    const isSupportedSetting = SYSTEM_SETTING_KEYS.some(
      (settingKey) => settingKey === key,
    );
    if (!isSupportedSetting) {
      throw new BadRequestException('Unsupported system setting');
    }

    const isValidValue =
      (key === 'require_buyer_admin_approval' &&
        typeof dto.value === 'boolean') ||
      (key === 'default_currency' &&
        typeof dto.value === 'string' &&
        /^[A-Z]{3}$/.test(dto.value)) ||
      (key === 'quotation_validity_days' &&
        typeof dto.value === 'number' &&
        Number.isSafeInteger(dto.value) &&
        dto.value > 0);
    if (!isValidValue) {
      throw new BadRequestException('Invalid value for system setting');
    }

    const res = await this.db.query<SystemSettingRecord>(
      `UPDATE system_settings
       SET value = $1::jsonb, updated_at = NOW()
       WHERE key = $2
       RETURNING key, value, description, updated_at`,
      [JSON.stringify(dto.value), key],
    );
    if (res.rowCount === 0) throw new NotFoundException('System setting not found');

    await this.audit.log({
      actorUserId: actor.id,
      actorRole: actor.role,
      action: 'SYSTEM_SETTING_UPDATED',
      entityType: 'system_setting',
      entityId: key,
      metadata: { key, value: dto.value },
      ipAddress,
    });

    return res.rows[0];
  }
}
