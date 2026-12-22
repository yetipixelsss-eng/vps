import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import { DatabaseService } from '../database/database.service';

export interface NotifyPayload {
  triggerKey: string;
  recipientUserId?: string;
  recipientEmail?: string;
  title: string;
  variables?: Record<string, string | number>;
  entityType?: string;
  entityId?: string;
}

export type NotificationContent = Omit<
  NotifyPayload,
  'recipientUserId' | 'recipientEmail'
>;

interface NotificationRecipient {
  id: string;
  email: string;
}

export type NotificationRecord = Record<string, unknown>;

export interface NotificationPage {
  items: NotificationRecord[];
  total: number;
  page: number;
  limit: number;
}

/**
 * Renders editable notification templates, persists in-platform notifications,
 * and sends SMTP emails when MAIL_ENABLED=true (BRD §17).
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: nodemailer.Transporter | null = null;
  private readonly mailFrom: string;

  constructor(
    private readonly db: DatabaseService,
    private readonly config: ConfigService,
  ) {
    this.mailFrom = this.config.get<string>(
      'MAIL_FROM',
      'Variant Products Sourcing <noreply@vps-sourcing.com>',
    );

    if (this.config.get<string>('MAIL_ENABLED') === 'true') {
      this.transporter = nodemailer.createTransport({
        host: this.config.get<string>('SMTP_HOST', 'localhost'),
        port: Number(this.config.get('SMTP_PORT', 1025)),
        secure: this.config.get<string>('SMTP_SECURE') === 'true',
        auth: this.config.get<string>('SMTP_USER')
          ? {
              user: this.config.get<string>('SMTP_USER'),
              pass: this.config.get<string>('SMTP_PASS'),
            }
          : undefined,
      });
    }
  }

  private render(
    template: string,
    vars: Record<string, string | number> = {},
    escapeHtml = false,
  ): string {
    return template.replace(/\{\{(\w+)\}\}/g, (_, k) =>
      vars[k] !== undefined
        ? escapeHtml
          ? String(vars[k]).replace(/[&<>"']/g, (char) => {
              const entities: Record<string, string> = {
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#39;',
              };
              return entities[char];
            })
          : String(vars[k])
        : `{{${k}}}`,
    );
  }

  private logDispatchFailure(err: unknown): void {
    this.logger.error(
      'Notification dispatch failed',
      err instanceof Error ? err.stack : err,
    );
  }

  async dispatch(payload: NotifyPayload): Promise<void> {
    try {
      const tplRes = await this.db.query<{
        subject: string;
        body_html: string;
        is_active: boolean;
      }>('SELECT subject, body_html, is_active FROM email_templates WHERE trigger_key = $1 LIMIT 1', [
        payload.triggerKey,
      ]);

      const tpl = tplRes.rows[0];
      const subject = tpl ? this.render(tpl.subject, payload.variables) : payload.title;
      const bodyHtml = tpl
        ? this.render(tpl.body_html, payload.variables, true)
        : this.render(payload.title, payload.variables, true);

      if (payload.recipientUserId) {
        await this.db.query(
          `INSERT INTO notifications (user_id, trigger_key, title, message, entity_type, entity_id)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [
            payload.recipientUserId,
            payload.triggerKey,
            subject,
            bodyHtml.replace(/<[^>]+>/g, ''),
            payload.entityType ?? null,
            payload.entityId ?? null,
          ],
        );
      }

      if (payload.recipientEmail && tpl?.is_active !== false) {
        if (this.transporter) {
          await this.transporter.sendMail({
            from: this.mailFrom,
            to: payload.recipientEmail,
            subject,
            html: bodyHtml,
          });
        } else {
          this.logger.debug(`[DEV MAIL] To=${payload.recipientEmail} | Subject="${subject}"`);
        }
      }
    } catch (err) {
      this.logDispatchFailure(err);
    }
  }

  async dispatchToUser(
    userId: string,
    payload: NotificationContent,
  ): Promise<void> {
    try {
      const res = await this.db.query<NotificationRecipient>(
        `SELECT id, email
         FROM users
         WHERE id = $1 AND is_active = true AND is_approved = true
         LIMIT 1`,
        [userId],
      );
      await Promise.all(
        res.rows.map((recipient) =>
          this.dispatch({
            ...payload,
            recipientUserId: recipient.id,
            recipientEmail: recipient.email,
          }),
        ),
      );
    } catch (err) {
      this.logDispatchFailure(err);
    }
  }

  async dispatchToBuyerCompany(
    companyId: string,
    payload: NotificationContent,
  ): Promise<void> {
    try {
      const res = await this.db.query<NotificationRecipient>(
        `SELECT u.id, u.email
         FROM users u
         JOIN roles r ON r.id = u.role_id
         WHERE u.company_id = $1
           AND r.code = 'buyer'
           AND u.is_active = true
           AND u.is_approved = true
           AND u.email_verified = true`,
        [companyId],
      );
      await Promise.all(
        res.rows.map((recipient) =>
          this.dispatch({
            ...payload,
            recipientUserId: recipient.id,
            recipientEmail: recipient.email,
          }),
        ),
      );
    } catch (err) {
      this.logDispatchFailure(err);
    }
  }

  async dispatchToInternalTeam(payload: NotificationContent): Promise<void> {
    try {
      const res = await this.db.query<NotificationRecipient>(
        `SELECT u.id, u.email
         FROM users u
         JOIN roles r ON r.id = u.role_id
         WHERE r.code IN ('super_admin', 'admin', 'sales_manager', 'procurement_manager', 'merchandiser')
           AND u.is_active = true
           AND u.is_approved = true`,
      );
      await Promise.all(
        res.rows.map((recipient) =>
          this.dispatch({
            ...payload,
            recipientUserId: recipient.id,
            recipientEmail: recipient.email,
          }),
        ),
      );
    } catch (err) {
      this.logDispatchFailure(err);
    }
  }

  async listMyNotifications(
    userId: string,
    page = 1,
    limit = 20,
  ): Promise<NotificationPage> {
    const offset = (page - 1) * limit;
    const [itemsRes, countRes] = await Promise.all([
      this.db.query<NotificationRecord>(
        `SELECT * FROM notifications
         WHERE user_id = $1
         ORDER BY created_at DESC, id DESC
         LIMIT $2 OFFSET $3`,
        [userId, limit, offset],
      ),
      this.db.query<{ total: string }>(
        'SELECT COUNT(*) AS total FROM notifications WHERE user_id = $1',
        [userId],
      ),
    ]);
    return { items: itemsRes.rows, total: Number(countRes.rows[0].total), page, limit };
  }

  async markRead(
    notificationId: string,
    userId: string,
  ): Promise<NotificationRecord> {
    const res = await this.db.query<NotificationRecord>(
      `UPDATE notifications
       SET is_read = true, read_at = NOW()
       WHERE id = $1 AND user_id = $2
       RETURNING *`,
      [notificationId, userId],
    );
    if (res.rowCount === 0) throw new NotFoundException('Notification not found');
    return res.rows[0];
  }

  async listTemplates(): Promise<NotificationRecord[]> {
    const res = await this.db.query<NotificationRecord>(
      'SELECT * FROM email_templates ORDER BY trigger_key ASC',
    );
    return res.rows;
  }

  async updateTemplate(
    triggerKey: string,
    data: { subject?: string; bodyHtml?: string; isActive?: boolean },
  ): Promise<NotificationRecord> {
    const res = await this.db.query<NotificationRecord>(
      `UPDATE email_templates
       SET subject = COALESCE($1, subject),
           body_html = COALESCE($2, body_html),
           is_active = COALESCE($3, is_active),
           updated_at = NOW()
       WHERE trigger_key = $4
       RETURNING *`,
      [data.subject ?? null, data.bodyHtml ?? null, data.isActive ?? null, triggerKey],
    );
    if (res.rowCount === 0) throw new NotFoundException('Email template not found');
    return res.rows[0];
  }
}
