import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'node:crypto';
import { authenticator } from 'otplib';
import { RoleCode } from '../../common/constants/roles.enum';
import { AuditService } from '../../core/audit/audit.service';
import { DatabaseService } from '../../core/database/database.service';
import { LoginDto } from './dto/auth.dto';
import { RegisterBuyerDto } from './dto/register-buyer.dto';
import { parseDurationToSeconds } from '../../config/env.config';

interface UserRow {
  id: string;
  role_id: string;
  role_code: RoleCode;
  company_id: string | null;
  full_name: string;
  email: string;
  phone: string | null;
  password_hash: string;
  email_verified: boolean;
  is_active: boolean;
  is_approved: boolean;
  failed_login_attempts: number;
  locked_until: Date | null;
  two_factor_enabled: boolean;
  two_factor_secret: string | null;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly db: DatabaseService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly audit: AuditService,
  ) {}

  private hashToken(raw: string): string {
    return crypto.createHash('sha256').update(raw).digest('hex');
  }

  private async getBooleanSetting(key: string, fallback: boolean): Promise<boolean> {
    const res = await this.db.query<{ value: unknown }>(
      'SELECT value FROM system_settings WHERE key = $1 LIMIT 1',
      [key],
    );
    if (res.rowCount === 0) return fallback;
    return res.rows[0].value === true || res.rows[0].value === 'true';
  }

  async registerBuyer(dto: RegisterBuyerDto, ipAddress?: string) {
    if (!dto.termsAccepted || !dto.privacyAccepted) {
      throw new BadRequestException(
        'Both Terms and Privacy Policy consent are required',
      );
    }

    const email = dto.email.trim().toLowerCase();
    const existing = await this.db.query('SELECT id FROM users WHERE email = $1', [email]);
    if ((existing.rowCount ?? 0) > 0) {
      throw new ConflictException('An account with this email already exists');
    }

    const requireApproval = await this.getBooleanSetting(
      'require_buyer_admin_approval',
      false,
    );
    const rounds = Number(this.config.get('BCRYPT_ROUNDS', 10));
    const passwordHash = await bcrypt.hash(dto.password, rounds);
    const verificationToken = crypto.randomBytes(24).toString('hex');

    const created = await this.db.transaction(async (client) => {
      const roleRes = await client.query<{ id: string }>(
        'SELECT id FROM roles WHERE code = $1 LIMIT 1',
        [RoleCode.BUYER],
      );
      if (roleRes.rowCount === 0) {
        throw new Error('Buyer role missing; run database seed first');
      }

      const companyRes = await client.query<{ id: string; company_name: string }>(
        `INSERT INTO companies (
          company_type, company_name, business_type, country, website, address, product_interest
        )
        VALUES ('BUYER', $1, $2, $3, $4, $5, $6)
        RETURNING id, company_name`,
        [
          dto.companyName.trim(),
          dto.businessType,
          dto.country.trim(),
          dto.website ?? null,
          dto.address ?? null,
          dto.productInterest ?? null,
        ],
      );

      const userRes = await client.query<{ id: string; email: string; full_name: string }>(
        `INSERT INTO users (
          role_id, company_id, full_name, email, phone, password_hash,
          email_verified, email_verification_token, is_approved,
          terms_accepted_at, privacy_accepted_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, false, $7, $8, NOW(), NOW())
        RETURNING id, email, full_name`,
        [
          roleRes.rows[0].id,
          companyRes.rows[0].id,
          dto.contactPerson.trim(),
          email,
          dto.phone.trim(),
          passwordHash,
          this.hashToken(verificationToken),
          !requireApproval,
        ],
      );

      return { company: companyRes.rows[0], user: userRes.rows[0] };
    });

    await this.audit.log({
      actorUserId: created.user.id,
      actorRole: RoleCode.BUYER,
      action: 'BUYER_REGISTERED',
      entityType: 'user',
      entityId: created.user.id,
      metadata: { companyId: created.company.id, companyName: created.company.company_name },
      ipAddress,
    });

    const isDev = this.config.get<string>('NODE_ENV') !== 'production';
    return {
      message: requireApproval
        ? 'Registration received. Verify your email and await administrator approval.'
        : 'Registration received. Please verify your email to log in.',
      userId: created.user.id,
      companyId: created.company.id,
      ...(isDev ? { devVerificationToken: verificationToken } : {}),
    };
  }

  async verifyEmail(rawToken: string, ipAddress?: string) {
    const tokenHash = this.hashToken(rawToken);
    const res = await this.db.query<{ id: string; email: string }>(
      `UPDATE users
       SET email_verified = true, email_verification_token = NULL, updated_at = NOW()
       WHERE email_verification_token = $1
       RETURNING id, email`,
      [tokenHash],
    );

    if (res.rowCount === 0) {
      throw new BadRequestException('Invalid or already used verification token');
    }

    await this.audit.log({
      actorUserId: res.rows[0].id,
      action: 'EMAIL_VERIFIED',
      entityType: 'user',
      entityId: res.rows[0].id,
      ipAddress,
    });

    return { message: 'Email verified successfully', email: res.rows[0].email };
  }

  async login(dto: LoginDto, ipAddress?: string, userAgent?: string) {
    const email = dto.email.trim().toLowerCase();
    const res = await this.db.query<UserRow>(
      `SELECT u.*, r.code AS role_code
       FROM users u
       JOIN roles r ON r.id = u.role_id
       WHERE u.email = $1
       LIMIT 1`,
      [email],
    );

    const user = res.rows[0];
    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (user.role_code === RoleCode.SUPPLIER) {
      throw new ForbiddenException('Supplier portal access is not enabled in MVP');
    }

    if (user.locked_until && new Date(user.locked_until) > new Date()) {
      throw new ForbiddenException(
        'Account temporarily locked due to failed login attempts. Try again later.',
      );
    }

    const passwordValid = await bcrypt.compare(dto.password, user.password_hash);
    if (!passwordValid) {
      const maxAttempts = Number(this.config.get('MAX_LOGIN_ATTEMPTS', 5));
      const lockMinutes = Number(this.config.get('LOCKOUT_MINUTES', 15));
      const nextAttempts = user.failed_login_attempts + 1;
      const shouldLock = nextAttempts >= maxAttempts;

      await this.db.query(
        `UPDATE users
         SET failed_login_attempts = $1,
             locked_until = CASE WHEN $2 THEN NOW() + ($3 || ' minutes')::interval ELSE NULL END,
             updated_at = NOW()
         WHERE id = $4`,
        [nextAttempts, shouldLock, String(lockMinutes), user.id],
      );

      await this.audit.log({
        actorUserId: user.id,
        actorRole: user.role_code,
        action: shouldLock ? 'AUTH_LOCKED' : 'AUTH_LOGIN_FAILED',
        entityType: 'user',
        entityId: user.id,
        ipAddress,
      });

      throw new UnauthorizedException('Invalid email or password');
    }

    if (!user.is_active) {
      throw new ForbiddenException('Account is deactivated');
    }
    if (!user.email_verified) {
      throw new ForbiddenException('Please verify your email before logging in');
    }
    if (!user.is_approved) {
      throw new ForbiddenException('Account is pending administrator approval');
    }

    if (user.two_factor_enabled) {
      if (!dto.totpCode || !user.two_factor_secret) {
        throw new UnauthorizedException('2FA verification code required');
      }
      const totpValid = authenticator.verify({
        token: dto.totpCode,
        secret: user.two_factor_secret,
      });
      if (!totpValid) {
        throw new UnauthorizedException('Invalid 2FA verification code');
      }
    }

    await this.db.query(
      `UPDATE users
       SET failed_login_attempts = 0, locked_until = NULL, last_login_at = NOW(), updated_at = NOW()
       WHERE id = $1`,
      [user.id],
    );

    const tokens = await this.issueSessionTokens(user, ipAddress, userAgent);

    await this.audit.log({
      actorUserId: user.id,
      actorRole: user.role_code,
      action: 'AUTH_LOGIN',
      entityType: 'user',
      entityId: user.id,
      ipAddress,
    });

    return {
      ...tokens,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.full_name,
        role: user.role_code,
        companyId: user.company_id,
      },
    };
  }

  private async issueSessionTokens(
    user: { id: string; email: string; role_code: RoleCode },
    ipAddress?: string,
    userAgent?: string,
  ) {
    const payload = { sub: user.id, email: user.email, role: user.role_code };
    const accessToken = await this.jwt.signAsync(payload, {
      secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
      expiresIn: this.config.get<string>('JWT_ACCESS_EXPIRES_IN', '15m') as any,
    });

    const refreshToken = crypto.randomBytes(36).toString('hex');
    const refreshHash = this.hashToken(refreshToken);
    const refreshTtlSeconds = parseDurationToSeconds(
      this.config.get<string>('JWT_REFRESH_EXPIRES_IN', '7d'),
    );

    await this.db.query(
      `INSERT INTO user_sessions (user_id, refresh_token_hash, user_agent, ip_address, expires_at)
       VALUES ($1, $2, $3, $4, NOW() + ($5 * INTERVAL '1 second'))`,
      [user.id, refreshHash, userAgent ?? null, ipAddress ?? null, refreshTtlSeconds],
    );

    return { accessToken, refreshToken };
  }

  async refresh(rawRefreshToken: string, ipAddress?: string, userAgent?: string) {
    const hash = this.hashToken(rawRefreshToken);
    const res = await this.db.query<{
      session_id: string;
      user_id: string;
      email: string;
      role_code: RoleCode;
      is_active: boolean;
      is_approved: boolean;
    }>(
      `SELECT s.id AS session_id, u.id AS user_id, u.email, r.code AS role_code, u.is_active, u.is_approved
       FROM user_sessions s
       JOIN users u ON u.id = s.user_id
       JOIN roles r ON r.id = u.role_id
       WHERE s.refresh_token_hash = $1
         AND s.revoked_at IS NULL
         AND s.expires_at > NOW()
       LIMIT 1`,
      [hash],
    );

    const row = res.rows[0];
    if (!row || !row.is_active || !row.is_approved) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    await this.db.query('UPDATE user_sessions SET revoked_at = NOW() WHERE id = $1', [
      row.session_id,
    ]);

    return this.issueSessionTokens(
      { id: row.user_id, email: row.email, role_code: row.role_code },
      ipAddress,
      userAgent,
    );
  }

  async logout(rawRefreshToken: string): Promise<{ message: string }> {
    const hash = this.hashToken(rawRefreshToken);
    await this.db.query(
      'UPDATE user_sessions SET revoked_at = NOW() WHERE refresh_token_hash = $1 AND revoked_at IS NULL',
      [hash],
    );
    return { message: 'Logged out' };
  }

  async forgotPassword(rawEmail: string) {
    const email = rawEmail.trim().toLowerCase();
    const res = await this.db.query<{ id: string }>(
      'SELECT id FROM users WHERE email = $1 AND is_active = true LIMIT 1',
      [email],
    );

    const resetToken = crypto.randomBytes(24).toString('hex');
    if ((res.rowCount ?? 0) > 0) {
      await this.db.query(
        `UPDATE users
         SET password_reset_token = $1,
             password_reset_expires_at = NOW() + interval '1 hour',
             updated_at = NOW()
         WHERE id = $2`,
        [this.hashToken(resetToken), res.rows[0].id],
      );
    }

    const isDev = this.config.get<string>('NODE_ENV') !== 'production';
    return {
      message: 'If the account exists, a password reset instruction has been generated.',
      ...(isDev && (res.rowCount ?? 0) > 0 ? { devResetToken: resetToken } : {}),
    };
  }

  async resetPassword(token: string, newPassword: string, ipAddress?: string) {
    if (newPassword.length < 8) {
      throw new BadRequestException('Password must be at least 8 characters');
    }

    const rounds = Number(this.config.get('BCRYPT_ROUNDS', 10));
    const passwordHash = await bcrypt.hash(newPassword, rounds);

    const res = await this.db.query<{ id: string }>(
      `UPDATE users
       SET password_hash = $1,
           password_reset_token = NULL,
           password_reset_expires_at = NULL,
           failed_login_attempts = 0,
           locked_until = NULL,
           updated_at = NOW()
       WHERE password_reset_token = $2
         AND password_reset_expires_at > NOW()
       RETURNING id`,
      [passwordHash, this.hashToken(token)],
    );

    if (res.rowCount === 0) {
      throw new BadRequestException('Invalid or expired password reset token');
    }

    await this.db.query('UPDATE user_sessions SET revoked_at = NOW() WHERE user_id = $1', [
      res.rows[0].id,
    ]);

    await this.audit.log({
      actorUserId: res.rows[0].id,
      action: 'PASSWORD_RESET',
      entityType: 'user',
      entityId: res.rows[0].id,
      ipAddress,
    });

    return { message: 'Password updated successfully' };
  }

  async setup2fa(userId: string, email: string) {
    const secret = authenticator.generateSecret();
    const otpauthUrl = authenticator.keyuri(email, 'VPS Sourcing Platform', secret);

    await this.db.query(
      'UPDATE users SET two_factor_secret = $1, updated_at = NOW() WHERE id = $2',
      [secret, userId],
    );

    return { secret, otpauthUrl };
  }

  async enable2fa(userId: string, totpCode: string, ipAddress?: string) {
    const res = await this.db.query<{ two_factor_secret: string | null }>(
      'SELECT two_factor_secret FROM users WHERE id = $1 LIMIT 1',
      [userId],
    );
    const secret = res.rows[0]?.two_factor_secret;
    if (!secret) {
      throw new BadRequestException('Run 2FA setup first');
    }

    const valid = authenticator.verify({ token: totpCode, secret });
    if (!valid) {
      throw new BadRequestException('Invalid TOTP code');
    }

    await this.db.query(
      'UPDATE users SET two_factor_enabled = true, updated_at = NOW() WHERE id = $1',
      [userId],
    );

    await this.audit.log({
      actorUserId: userId,
      action: 'TWO_FACTOR_ENABLED',
      entityType: 'user',
      entityId: userId,
      ipAddress,
    });

    return { message: 'Two-factor authentication enabled' };
  }

  async getProfile(userId: string) {
    const res = await this.db.query(
      `SELECT u.id, u.full_name, u.email, u.phone, u.email_verified,
              u.is_active, u.is_approved, u.two_factor_enabled, u.last_login_at,
              r.code AS role, r.name AS role_name,
              c.id AS company_id, c.company_name, c.company_type, c.business_type, c.country
       FROM users u
       JOIN roles r ON r.id = u.role_id
       LEFT JOIN companies c ON c.id = u.company_id
       WHERE u.id = $1
       LIMIT 1`,
      [userId],
    );
    return res.rows[0];
  }
}
