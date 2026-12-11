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

  private render(template: string, vars: Record<string, string | number> = {}): string {
    return template.replace(/\{\{(\w+)\}\}/g, (_, k) =>
      vars[k] !== undefined ? String(vars[k]) : `{{${k}}}`,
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
      const bodyHtml = tpl ? this.render(tpl.body_html, payload.variables) : payload.title;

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
      this.logger.error('Notification dispatch failed', err instanceof Error ? err.stack : err);
    }
  }

  async listMyNotifications(userId: string) {
    const res = await this.db.query(
      `SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50`,
      [userId],
    );
    return res.rows;
  }

  async markRead(notificationId: string, userId: string) {
    const res = await this.db.query(
      `UPDATE notifications
       SET is_read = true, read_at = NOW()
       WHERE id = $1 AND user_id = $2
       RETURNING *`,
      [notificationId, userId],
    );
    if (res.rowCount === 0) throw new NotFoundException('Notification not found');
    return res.rows[0];
  }

  async listTemplates() {
    const res = await this.db.query('SELECT * FROM email_templates ORDER BY trigger_key ASC');
    return res.rows;
  }

  async updateTemplate(
    triggerKey: string,
    data: { subject?: string; bodyHtml?: string; isActive?: boolean },
  ) {
    const res = await this.db.query(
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
