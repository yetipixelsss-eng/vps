import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import PDFDocument = require('pdfkit');
import { RoleCode } from '../../common/constants/roles.enum';
import { isValidPassword } from '../../common/validation/password-policy';
import { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { AuditService } from '../../core/audit/audit.service';
import { DatabaseService } from '../../core/database/database.service';
import { MailService } from '../../core/mail/mail.service';
import {
  CreateInternalUserDto,
  UpdateUserRoleDto,
  UpdateUserStatusDto,
} from './dto/users.dto';

export interface UserPage<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

export interface UserRoleRecord {
  id: string;
  code: string;
  name: string;
  description: string | null;
  permissions: unknown;
  is_internal: boolean;
}

export interface UserListRecord {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  email_verified: boolean;
  is_active: boolean;
  is_approved: boolean;
  two_factor_enabled: boolean;
  last_login_at: Date | null;
  created_at: Date;
  role: string;
  role_name: string;
  company_id: string | null;
  company_name: string | null;
  company_type: string | null;
}

export interface AuditLogRecord {
  id: string;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  actor_role: string | null;
  metadata: unknown;
  ip_address: string | null;
  created_at: Date;
  actor_email: string | null;
  actor_name: string | null;
}

export interface UserStatusRecord {
  id: string;
  email: string;
  full_name: string;
  is_active: boolean;
  is_approved: boolean;
}

@Injectable()
export class UsersService {
  constructor(
    private readonly db: DatabaseService,
    private readonly config: ConfigService,
    private readonly audit: AuditService,
    private readonly mail: MailService,
  ) {}

  async listRoles(): Promise<UserRoleRecord[]> {
    const res = await this.db.query<UserRoleRecord>(
      'SELECT id, code, name, description, permissions, is_internal FROM roles ORDER BY is_internal DESC, name ASC',
    );
    return res.rows;
  }

  async listUsers(page = 1, limit = 20): Promise<UserPage<UserListRecord>> {
    const offset = (page - 1) * limit;
    const [itemsRes, countRes] = await Promise.all([
      this.db.query<UserListRecord>(
        `SELECT u.id, u.full_name, u.email, u.phone, u.email_verified,
                u.is_active, u.is_approved, u.two_factor_enabled, u.last_login_at, u.created_at,
                r.code AS role, r.name AS role_name,
                c.id AS company_id, c.company_name, c.company_type
         FROM users u
         JOIN roles r ON r.id = u.role_id
         LEFT JOIN companies c ON c.id = u.company_id
         ORDER BY u.created_at DESC
         LIMIT $1 OFFSET $2`,
        [limit, offset],
      ),
      this.db.query<{ total: string }>('SELECT COUNT(*) AS total FROM users'),
    ]);

    return {
      items: itemsRes.rows,
      total: Number(countRes.rows[0].total),
      page,
      limit,
    };
  }

  async createUser(
    dto: CreateInternalUserDto,
    actor: AuthenticatedUser,
    ipAddress?: string,
  ) {
    if (
      dto.role === RoleCode.SUPER_ADMIN &&
      actor.role !== RoleCode.SUPER_ADMIN
    ) {
      throw new ForbiddenException('Only Super Administrator can create a Super Admin');
    }
    if (!isValidPassword(dto.password)) {
      throw new BadRequestException(
        'Password must be at least 8 characters and contain at least one letter and one number',
      );
    }
    if (dto.role === RoleCode.SUPPLIER) {
      if (!dto.supplierId || dto.companyId) {
        throw new BadRequestException('A supplier account must be linked to one supplier record.');
      }
      const supplier = await this.db.query(
        `SELECT id FROM suppliers WHERE id = $1 AND status = 'Active' LIMIT 1`,
        [dto.supplierId],
      );
      if (!supplier.rowCount) {
        throw new BadRequestException('The selected supplier does not exist or is inactive.');
      }
    } else if (dto.supplierId) {
      throw new BadRequestException('Supplier ID can only be assigned to a supplier account.');
    }

    const email = dto.email.trim().toLowerCase();
    const exists = await this.db.query('SELECT id FROM users WHERE email = $1', [email]);
    if ((exists.rowCount ?? 0) > 0) {
      throw new ConflictException('Email is already registered');
    }

    const roleRes = await this.db.query<{ id: string }>(
      'SELECT id FROM roles WHERE code = $1 LIMIT 1',
      [dto.role],
    );
    if (roleRes.rowCount === 0) {
      throw new BadRequestException(`Unknown role: ${dto.role}`);
    }

    let companyId = dto.companyId ?? null;
    if (!companyId && dto.role !== RoleCode.BUYER && dto.role !== RoleCode.SUPPLIER) {
      const internal = await this.db.query<{ id: string }>(
        `SELECT id FROM companies WHERE company_type = 'INTERNAL' ORDER BY created_at ASC LIMIT 1`,
      );
      companyId = internal.rows[0]?.id ?? null;
    }

    const rounds = Number(this.config.get('BCRYPT_ROUNDS', 10));
    const passwordHash = await bcrypt.hash(dto.password, rounds);

    const created = await this.db.query(
      `INSERT INTO users (
        role_id, company_id, supplier_id, full_name, email, phone, password_hash,
        email_verified, is_active, is_approved, terms_accepted_at, privacy_accepted_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, true, true, true, NOW(), NOW())
      RETURNING id, full_name, email, phone, company_id, supplier_id, is_active, is_approved, created_at`,
      [
        roleRes.rows[0].id,
        companyId,
        dto.role === RoleCode.SUPPLIER ? dto.supplierId : null,
        dto.fullName.trim(),
        email,
        dto.phone ?? null,
        passwordHash,
      ],
    );

    await this.audit.log({
      actorUserId: actor.id,
      actorRole: actor.role,
      action: 'USER_CREATED',
      entityType: 'user',
      entityId: created.rows[0].id,
      metadata: { role: dto.role, email },
      ipAddress,
    });

    return { ...created.rows[0], role: dto.role };
  }

  async updateRole(
    targetUserId: string,
    dto: UpdateUserRoleDto,
    actor: AuthenticatedUser,
    ipAddress?: string,
  ) {
    if (dto.role === RoleCode.SUPPLIER) {
      throw new BadRequestException('Create supplier accounts with a linked supplier record.');
    }

    if (
      dto.role === RoleCode.SUPER_ADMIN &&
      actor.role !== RoleCode.SUPER_ADMIN
    ) {
      throw new ForbiddenException('Only Super Administrator can assign Super Admin role');
    }

    const roleRes = await this.db.query<{ id: string }>(
      'SELECT id FROM roles WHERE code = $1 LIMIT 1',
      [dto.role],
    );
    if (roleRes.rowCount === 0) {
      throw new BadRequestException(`Unknown role: ${dto.role}`);
    }

    const updated = await this.db.query(
      `UPDATE users AS target SET role_id = $1, supplier_id = NULL, updated_at = NOW()
       WHERE target.id = $2
         AND ($3::boolean OR NOT EXISTS (
           SELECT 1 FROM roles current_role
           WHERE current_role.id = target.role_id
             AND current_role.code = 'super_admin'
         ))
       RETURNING id, email, full_name`,
      [roleRes.rows[0].id, targetUserId, actor.role === RoleCode.SUPER_ADMIN],
    );
    if (updated.rowCount === 0) {
      const target = await this.db.query<{ role_code: RoleCode }>(
        `SELECT r.code AS role_code
         FROM users u
         JOIN roles r ON r.id = u.role_id
         WHERE u.id = $1
         LIMIT 1`,
        [targetUserId],
      );
      if (
        target.rowCount &&
        target.rows[0].role_code === RoleCode.SUPER_ADMIN &&
        actor.role !== RoleCode.SUPER_ADMIN
      ) {
        throw new ForbiddenException('Only Super Administrator can change a Super Admin account');
      }
      throw new NotFoundException('User not found');
    }

    await this.audit.log({
      actorUserId: actor.id,
      actorRole: actor.role,
      action: 'USER_ROLE_UPDATED',
      entityType: 'user',
      entityId: targetUserId,
      metadata: { newRole: dto.role },
      ipAddress,
    });

    return { ...updated.rows[0], role: dto.role };
  }

  async updateStatus(
    targetUserId: string,
    dto: UpdateUserStatusDto,
    actor: AuthenticatedUser,
    ipAddress?: string,
  ): Promise<UserStatusRecord> {
    if (dto.isActive === undefined && dto.isApproved === undefined) {
      throw new BadRequestException('Provide isActive or isApproved to update');
    }
    if (targetUserId === actor.id && dto.isActive === false) {
      throw new BadRequestException('You cannot deactivate your own active session');
    }

    let approvalState:
      | { is_approved: boolean; role_code: RoleCode }
      | undefined;
    if (dto.isApproved === true) {
      const current = await this.db.query<{
        is_approved: boolean;
        role_code: RoleCode;
      }>(
        `SELECT u.is_approved, r.code AS role_code
         FROM users u
         JOIN roles r ON r.id = u.role_id
         WHERE u.id = $1
         LIMIT 1`,
        [targetUserId],
      );
      if (current.rowCount === 0) throw new NotFoundException('User not found');
      approvalState = current.rows[0];
    }

    const updated = await this.db.query<UserStatusRecord>(
      `UPDATE users AS target
       SET is_active = COALESCE($1, is_active),
           is_approved = COALESCE($2, is_approved),
           updated_at = NOW()
       WHERE target.id = $3
         AND ($4::boolean OR NOT EXISTS (
           SELECT 1 FROM roles current_role
           WHERE current_role.id = target.role_id
             AND current_role.code = 'super_admin'
         ))
       RETURNING id, email, full_name, is_active, is_approved`,
      [
        dto.isActive ?? null,
        dto.isApproved ?? null,
        targetUserId,
        actor.role === RoleCode.SUPER_ADMIN,
      ],
    );
    if (updated.rowCount === 0) {
      const target = await this.db.query<{ role_code: RoleCode }>(
        `SELECT r.code AS role_code
         FROM users u
         JOIN roles r ON r.id = u.role_id
         WHERE u.id = $1
         LIMIT 1`,
        [targetUserId],
      );
      if (
        target.rowCount &&
        target.rows[0].role_code === RoleCode.SUPER_ADMIN &&
        actor.role !== RoleCode.SUPER_ADMIN
      ) {
        throw new ForbiddenException('Only Super Administrator can change a Super Admin account');
      }
      throw new NotFoundException('User not found');
    }

    if (dto.isActive === false) {
      await this.db.query('UPDATE user_sessions SET revoked_at = NOW() WHERE user_id = $1', [
        targetUserId,
      ]);
    }

    await this.audit.log({
      actorUserId: actor.id,
      actorRole: actor.role,
      action: 'USER_STATUS_UPDATED',
      entityType: 'user',
      entityId: targetUserId,
      metadata: { isActive: dto.isActive, isApproved: dto.isApproved },
      ipAddress,
    });

    if (
      approvalState &&
      !approvalState.is_approved &&
      approvalState.role_code === RoleCode.BUYER
    ) {
      await this.mail.dispatch({
        triggerKey: 'buyer_approved',
        recipientUserId: updated.rows[0].id,
        recipientEmail: updated.rows[0].email,
        title: 'Your buyer account has been approved',
        variables: {
          fullName: updated.rows[0].full_name,
          loginUrl: new URL(
            '/login',
            this.config.get<string>('FRONTEND_URL', 'http://localhost:3000'),
          ).toString(),
        },
        entityType: 'user',
        entityId: updated.rows[0].id,
      });
    }

    return updated.rows[0];
  }

  async listAuditLogs(page = 1, limit = 25): Promise<UserPage<AuditLogRecord>> {
    const offset = (page - 1) * limit;
    const [itemsRes, countRes] = await Promise.all([
      this.db.query<AuditLogRecord>(
        `SELECT a.id, a.action, a.entity_type, a.entity_id, a.actor_role,
                a.metadata, a.ip_address, a.created_at,
                u.email AS actor_email, u.full_name AS actor_name
         FROM activity_logs a
         LEFT JOIN users u ON u.id = a.actor_user_id
         ORDER BY a.created_at DESC
         LIMIT $1 OFFSET $2`,
        [limit, offset],
      ),
      this.db.query<{ total: string }>('SELECT COUNT(*) AS total FROM activity_logs'),
    ]);

    return {
      items: itemsRes.rows,
      total: Number(countRes.rows[0].total),
      page,
      limit,
    };
  }

  async generateAuditReportPdf(): Promise<{ filename: string; buffer: Buffer }> {
    const res = await this.db.query<AuditLogRecord>(
      `SELECT a.id, a.action, a.entity_type, a.entity_id, a.actor_role,
              a.metadata, a.ip_address, a.created_at,
              u.email AS actor_email, u.full_name AS actor_name
       FROM activity_logs a
       LEFT JOIN users u ON u.id = a.actor_user_id
       ORDER BY a.created_at DESC`,
    );
    const generatedAt = new Date();
    const filename = `vps-audit-report-${generatedAt.toISOString().replace(/[:.]/g, '-')}.pdf`;
    const buffer = await new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({ margin: 40, size: 'A4' });
      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      doc.fontSize(18).text('VPS Audit Report');
      doc.fontSize(9).text(`Generated: ${generatedAt.toISOString()}`);
      doc.text(`Records: ${res.rows.length}`);
      doc.moveDown();

      if (res.rows.length === 0) {
        doc.fontSize(10).text('No audit records found.');
      }

      for (const record of res.rows) {
        const metadata =
          typeof record.metadata === 'string'
            ? record.metadata
            : JSON.stringify(record.metadata ?? {});
        const actor = record.actor_name || record.actor_email || 'System';
        const details = [
          `Date: ${new Date(record.created_at).toISOString()}`,
          `Action: ${record.action}`,
          `Actor: ${actor} (${record.actor_role || 'unknown role'})`,
          `Entity: ${record.entity_type || '-'} ${record.entity_id || ''}`.trim(),
          `IP: ${record.ip_address || '-'}`,
          `Metadata: ${metadata}`,
        ];

        if (doc.y > doc.page.height - 100) {
          doc.addPage();
        }
        doc.fontSize(8).text(details.join('\n'), { width: doc.page.width - 80 });
        doc.moveDown(0.7);
      }

      doc.end();
    });

    return { filename, buffer };
  }
}
