import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import * as bcrypt from "bcryptjs";
import * as crypto from "node:crypto";
import { authenticator } from "otplib";
import type { PoolClient } from "pg";
import { RoleCode } from "../../common/constants/roles.enum";
import { AuthenticatedUser } from "../../common/decorators/current-user.decorator";
import { isValidPassword } from "../../common/validation/password-policy";
import { AuditService } from "../../core/audit/audit.service";
import { DatabaseService } from "../../core/database/database.service";
import { MailService } from "../../core/mail/mail.service";
import { LoginDto } from "./dto/auth.dto";
import { RegisterBuyerDto } from "./dto/register-buyer.dto";
import { parseDurationToSeconds } from "../../config/env.config";

interface UserRow {
  id: string;
  role_id: string;
  role_code: RoleCode;
  company_id: string | null;
  supplier_id: string | null;
  supplier_status: string | null;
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
  pending_two_factor_secret?: string | null;
}

export interface AuthProfile {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  email_verified: boolean;
  is_active: boolean;
  is_approved: boolean;
  two_factor_enabled: boolean;
  last_login_at: Date | null;
  role: RoleCode;
  role_name: string;
  company_id: string | null;
  supplier_id: string | null;
  company_name: string | null;
  company_type: string | null;
  business_type: string | null;
  country: string | null;
}

export interface AuthSession {
  id: string;
  user_agent: string | null;
  ip_address: string | null;
  created_at: Date;
  expires_at: Date;
}

export interface AuthSessionList {
  items: AuthSession[];
  total: number;
  page: number;
  limit: number;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly db: DatabaseService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly audit: AuditService,
    private readonly mail: MailService,
  ) {}

  private hashToken(raw: string): string {
    return crypto.createHash("sha256").update(raw).digest("hex");
  }

  private frontendActionUrl(path: string, token: string): string {
    const url = new URL(
      path,
      this.config.get<string>("FRONTEND_URL", "http://localhost:3000"),
    );
    url.searchParams.set("token", token);
    return url.toString();
  }

  private getTotpCipherKey(): Buffer {
    const keyMaterial =
      this.config.get<string>("TOTP_ENCRYPTION_KEY")?.trim() ||
      this.config.get<string>("JWT_ACCESS_SECRET")?.trim();
    if (!keyMaterial) {
      throw new Error(
        "TOTP_ENCRYPTION_KEY or JWT_ACCESS_SECRET must be configured for 2FA",
      );
    }
    return crypto.createHash("sha256").update(keyMaterial).digest();
  }

  private encryptTotpSecret(plainSecret: string): string {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv(
      "aes-256-gcm",
      this.getTotpCipherKey(),
      iv,
    );
    const encrypted = Buffer.concat([
      cipher.update(plainSecret, "utf8"),
      cipher.final(),
    ]);
    const tag = cipher.getAuthTag();
    return `enc:v1:${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
  }

  private decryptTotpSecret(stored: string): string {
    if (!stored.startsWith("enc:v1:")) {
      return stored;
    }
    const parts = stored.split(":");
    if (parts.length !== 5) {
      throw new UnauthorizedException("Corrupted 2FA secret format");
    }
    const [, , ivHex, tagHex, dataHex] = parts;
    const decipher = crypto.createDecipheriv(
      "aes-256-gcm",
      this.getTotpCipherKey(),
      Buffer.from(ivHex, "hex"),
    );
    decipher.setAuthTag(Buffer.from(tagHex, "hex"));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataHex, "hex")),
      decipher.final(),
    ]);
    return decrypted.toString("utf8");
  }

  private async getBooleanSetting(
    key: string,
    fallback: boolean,
  ): Promise<boolean> {
    const res = await this.db.query<{ value: unknown }>(
      "SELECT value FROM system_settings WHERE key = $1 LIMIT 1",
      [key],
    );
    if (res.rowCount === 0) return fallback;
    return res.rows[0].value === true || res.rows[0].value === "true";
  }

  async registerBuyer(dto: RegisterBuyerDto, ipAddress?: string) {
    if (!dto.termsAccepted || !dto.privacyAccepted) {
      throw new BadRequestException(
        "Both Terms and Privacy Policy consent are required",
      );
    }

    const email = dto.email.trim().toLowerCase();
    const existing = await this.db.query(
      "SELECT id FROM users WHERE email = $1",
      [email],
    );
    if ((existing.rowCount ?? 0) > 0) {
      throw new ConflictException("An account with this email already exists");
    }

    const requireApproval = await this.getBooleanSetting(
      "require_buyer_admin_approval",
      false,
    );
    const rounds = Number(this.config.get("BCRYPT_ROUNDS", 10));
    const passwordHash = await bcrypt.hash(dto.password, rounds);
    const verificationToken = crypto.randomBytes(24).toString("hex");

    const created = await this.db.transaction(async (client) => {
      const roleRes = await client.query<{ id: string }>(
        "SELECT id FROM roles WHERE code = $1 LIMIT 1",
        [RoleCode.BUYER],
      );
      if (roleRes.rowCount === 0) {
        throw new Error("Buyer role missing; run database seed first");
      }

      const companyRes = await client.query<{
        id: string;
        company_name: string;
      }>(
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

      const userRes = await client.query<{
        id: string;
        email: string;
        full_name: string;
      }>(
        `INSERT INTO users (
          role_id, company_id, full_name, email, phone, password_hash,
          email_verified, email_verification_token, email_verification_expires_at, is_approved,
          terms_accepted_at, privacy_accepted_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, false, $7, NOW() + interval '24 hours', $8, NOW(), NOW())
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
      action: "BUYER_REGISTERED",
      entityType: "user",
      entityId: created.user.id,
      metadata: {
        companyId: created.company.id,
        companyName: created.company.company_name,
      },
      ipAddress,
    });

    await Promise.all([
      this.mail.dispatch({
        triggerKey: "buyer_welcome",
        recipientUserId: created.user.id,
        recipientEmail: created.user.email,
        title: "Verify your VPS account",
        variables: {
          contactPerson: created.user.full_name,
          companyName: created.company.company_name,
          verificationUrl: this.frontendActionUrl(
            "/verify-email",
            verificationToken,
          ),
        },
        entityType: "user",
        entityId: created.user.id,
      }),
      this.mail.dispatchToInternalTeam({
        triggerKey: "admin_new_buyer",
        title: "New buyer registration",
        variables: {
          companyName: created.company.company_name,
          country: dto.country.trim(),
        },
        entityType: "user",
        entityId: created.user.id,
      }),
    ]);

    const isDev = this.config.get<string>("NODE_ENV") !== "production";
    return {
      message: requireApproval
        ? "Registration received. Verify your email and await administrator approval."
        : "Registration received. Please verify your email to log in.",
      userId: created.user.id,
      companyId: created.company.id,
      ...(isDev ? { devVerificationToken: verificationToken } : {}),
    };
  }

  async verifyEmail(rawToken: string, ipAddress?: string) {
    const tokenHash = this.hashToken(rawToken);
    const res = await this.db.query<{ id: string; email: string }>(
      `UPDATE users
       SET email_verified = true, email_verification_token = NULL,
           email_verification_expires_at = NULL, updated_at = NOW()
       WHERE email_verification_token = $1
         AND email_verification_expires_at > NOW()
       RETURNING id, email`,
      [tokenHash],
    );

    if (res.rowCount === 0) {
      throw new BadRequestException(
        "Invalid or already used verification token",
      );
    }

    await this.audit.log({
      actorUserId: res.rows[0].id,
      action: "EMAIL_VERIFIED",
      entityType: "user",
      entityId: res.rows[0].id,
      ipAddress,
    });

    return { message: "Email verified successfully", email: res.rows[0].email };
  }

  async resendVerificationEmail(rawEmail: string) {
    const token = crypto.randomBytes(24).toString("hex");
    const res = await this.db.query<{
      id: string;
      email: string;
      full_name: string;
      company_name: string;
    }>(
      `UPDATE users u
       SET email_verification_token = $2,
           email_verification_expires_at = NOW() + interval '24 hours',
           updated_at = NOW()
       FROM roles r, companies c
       WHERE u.email = $1
         AND u.email_verified = false
         AND u.is_active = true
         AND r.id = u.role_id
         AND r.code = 'buyer'
         AND c.id = u.company_id
       RETURNING u.id, u.email, u.full_name, c.company_name`,
      [rawEmail.trim().toLowerCase(), this.hashToken(token)],
    );

    if ((res.rowCount ?? 0) > 0) {
      const user = res.rows[0];
      await this.mail.dispatch({
        triggerKey: "buyer_welcome",
        recipientUserId: user.id,
        recipientEmail: user.email,
        title: "Verify your VPS account",
        variables: {
          contactPerson: user.full_name,
          companyName: user.company_name,
          verificationUrl: this.frontendActionUrl("/verify-email", token),
        },
        entityType: "user",
        entityId: user.id,
      });
    }

    return {
      message:
        "If the account is eligible, verification instructions have been sent.",
    };
  }

  async login(dto: LoginDto, ipAddress?: string, userAgent?: string) {
    const email = dto.email.trim().toLowerCase();
    const res = await this.db.query<UserRow>(
      `SELECT u.*, r.code AS role_code, s.status AS supplier_status
       FROM users u
       JOIN roles r ON r.id = u.role_id
       LEFT JOIN suppliers s ON s.id = u.supplier_id
       WHERE u.email = $1
       LIMIT 1`,
      [email],
    );

    const user = res.rows[0];
    if (!user) {
      throw new UnauthorizedException("Invalid email or password");
    }

    if (user.locked_until && new Date(user.locked_until) > new Date()) {
      throw new ForbiddenException(
        "Account temporarily locked due to failed login attempts. Try again later.",
      );
    }

    const passwordValid = await bcrypt.compare(
      dto.password,
      user.password_hash,
    );
    if (!passwordValid) {
      await this.recordFailedLoginAttempt(user, "invalid_password", ipAddress);
      throw new UnauthorizedException("Invalid email or password");
    }

    if (!user.is_active) {
      throw new ForbiddenException("Account is deactivated");
    }
    if (!user.email_verified) {
      throw new ForbiddenException(
        "Please verify your email before logging in",
      );
    }
    if (!user.is_approved) {
      throw new ForbiddenException("Account is pending administrator approval");
    }
    if (
      user.role_code === RoleCode.SUPPLIER &&
      (!user.supplier_id || user.supplier_status !== "Active")
    ) {
      throw new ForbiddenException(
        "Supplier account is not linked to an active supplier record",
      );
    }

    if (user.two_factor_enabled) {
      if (!dto.totpCode || !user.two_factor_secret) {
        throw new UnauthorizedException("2FA verification code required");
      }
      const decryptedSecret = this.decryptTotpSecret(user.two_factor_secret);
      const totpValid = authenticator.verify({
        token: dto.totpCode,
        secret: decryptedSecret,
      });
      if (!totpValid) {
        await this.recordFailedLoginAttempt(user, "invalid_totp", ipAddress);
        throw new UnauthorizedException("Invalid 2FA verification code");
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
      action: "AUTH_LOGIN",
      entityType: "user",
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

  private async recordFailedLoginAttempt(
    user: Pick<
      UserRow,
      "id" | "role_code" | "failed_login_attempts" | "locked_until"
    >,
    reason: "invalid_password" | "invalid_totp",
    ipAddress?: string,
  ): Promise<void> {
    const maxAttempts = Number(this.config.get("MAX_LOGIN_ATTEMPTS", 5));
    const lockMinutes = Number(this.config.get("LOCKOUT_MINUTES", 5));
    const lockExpired =
      user.locked_until !== null &&
      new Date(user.locked_until).getTime() <= Date.now();
    const previousAttempts = lockExpired ? 0 : user.failed_login_attempts;
    const nextAttempts = previousAttempts + 1;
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
      action: shouldLock ? "AUTH_LOCKED" : "AUTH_LOGIN_FAILED",
      entityType: "user",
      entityId: user.id,
      metadata: { reason, failedAttempts: nextAttempts },
      ipAddress,
    });
  }

  private async issueSessionTokens(
    user: { id: string; email: string; role_code: RoleCode },
    ipAddress?: string,
    userAgent?: string,
    client?: PoolClient,
  ) {
    const payload = { sub: user.id, email: user.email, role: user.role_code };
    const accessToken = await this.jwt.signAsync(payload, {
      secret: this.config.getOrThrow<string>("JWT_ACCESS_SECRET"),
      expiresIn: this.config.get<string>("JWT_ACCESS_EXPIRES_IN", "15m") as any,
    });

    const refreshToken = crypto.randomBytes(36).toString("hex");
    const refreshHash = this.hashToken(refreshToken);
    const refreshTtlSeconds = parseDurationToSeconds(
      this.config.get<string>("JWT_REFRESH_EXPIRES_IN", "7d"),
    );

    const insertSession = `INSERT INTO user_sessions
      (user_id, refresh_token_hash, user_agent, ip_address, expires_at)
     VALUES ($1, $2, $3, $4, NOW() + ($5 * INTERVAL '1 second'))`;
    const params = [
      user.id,
      refreshHash,
      userAgent ?? null,
      ipAddress ?? null,
      refreshTtlSeconds,
    ];
    if (client) {
      await client.query(insertSession, params);
    } else {
      await this.db.query(insertSession, params);
    }

    return { accessToken, refreshToken };
  }

  async refresh(
    rawRefreshToken: string,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const hash = this.hashToken(rawRefreshToken);
    const outcome = await this.db.transaction(async (client) => {
      const res = await client.query<{
        session_id: string;
        user_id: string;
        email: string;
        role_code: RoleCode;
        is_active: boolean;
        is_approved: boolean;
        supplier_id: string | null;
        supplier_status: string | null;
        revoked_at: Date | null;
        expires_at: Date;
      }>(
        `SELECT s.id AS session_id, u.id AS user_id, u.email, r.code AS role_code,
                u.is_active, u.is_approved, u.supplier_id, sup.status AS supplier_status,
                s.revoked_at, s.expires_at
         FROM user_sessions s
         JOIN users u ON u.id = s.user_id
         JOIN roles r ON r.id = u.role_id
         LEFT JOIN suppliers sup ON sup.id = u.supplier_id
         WHERE s.refresh_token_hash = $1
         LIMIT 1
         FOR UPDATE OF s`,
        [hash],
      );

      const row = res.rows[0];
      if (!row || new Date(row.expires_at).getTime() <= Date.now()) {
        return { type: "invalid" as const };
      }

      if (row.revoked_at) {
        await client.query(
          `UPDATE user_sessions
           SET revoked_at = NOW()
           WHERE user_id = $1 AND revoked_at IS NULL`,
          [row.user_id],
        );
        return {
          type: "reused" as const,
          userId: row.user_id,
          role: row.role_code,
          sessionId: row.session_id,
        };
      }

      if (!row.is_active || !row.is_approved) {
        return { type: "invalid" as const };
      }
      if (
        row.role_code === RoleCode.SUPPLIER &&
        (!row.supplier_id || row.supplier_status !== "Active")
      ) {
        await client.query(
          `UPDATE user_sessions
           SET revoked_at = NOW()
           WHERE user_id = $1 AND revoked_at IS NULL`,
          [row.user_id],
        );
        return { type: "invalid" as const };
      }

      await client.query(
        "UPDATE user_sessions SET revoked_at = NOW() WHERE id = $1",
        [row.session_id],
      );

      const tokens = await this.issueSessionTokens(
        { id: row.user_id, email: row.email, role_code: row.role_code },
        ipAddress,
        userAgent,
        client,
      );
      return { type: "rotated" as const, tokens };
    });

    if (outcome.type === "reused") {
      await this.audit.log({
        actorUserId: outcome.userId,
        actorRole: outcome.role,
        action: "AUTH_REFRESH_TOKEN_REUSE",
        entityType: "user_session",
        entityId: outcome.sessionId,
        ipAddress,
      });
      throw new UnauthorizedException(
        "Refresh token reuse detected; all sessions were revoked",
      );
    }
    if (outcome.type === "invalid") {
      throw new UnauthorizedException("Invalid or expired refresh token");
    }

    return outcome.tokens;
  }

  async logout(rawRefreshToken: string): Promise<{ message: string }> {
    const hash = this.hashToken(rawRefreshToken);
    await this.db.query(
      "UPDATE user_sessions SET revoked_at = NOW() WHERE refresh_token_hash = $1 AND revoked_at IS NULL",
      [hash],
    );
    return { message: "Logged out" };
  }

  async listSessions(
    userId: string,
    page = 1,
    limit = 20,
  ): Promise<AuthSessionList> {
    const offset = (page - 1) * limit;
    const [itemsRes, countRes] = await Promise.all([
      this.db.query<AuthSession>(
        `SELECT id, user_agent, ip_address, created_at, expires_at
         FROM user_sessions
         WHERE user_id = $1 AND revoked_at IS NULL AND expires_at > NOW()
         ORDER BY created_at DESC, id DESC
         LIMIT $2 OFFSET $3`,
        [userId, limit, offset],
      ),
      this.db.query<{ total: string }>(
        `SELECT COUNT(*) AS total
         FROM user_sessions
         WHERE user_id = $1 AND revoked_at IS NULL AND expires_at > NOW()`,
        [userId],
      ),
    ]);

    return {
      items: itemsRes.rows,
      total: Number(countRes.rows[0].total),
      page,
      limit,
    };
  }

  async logoutAll(
    user: AuthenticatedUser,
    ipAddress?: string,
  ): Promise<{ message: string; revokedCount: number }> {
    const res = await this.db.query<{ id: string }>(
      `UPDATE user_sessions
       SET revoked_at = NOW()
       WHERE user_id = $1 AND revoked_at IS NULL
       RETURNING id`,
      [user.id],
    );
    const revokedCount = res.rowCount ?? 0;

    await this.audit.log({
      actorUserId: user.id,
      actorRole: user.role,
      action: "AUTH_LOGOUT_ALL",
      entityType: "user_session",
      entityId: user.id,
      metadata: { revokedCount },
      ipAddress,
    });

    return { message: "All refresh-token sessions revoked", revokedCount };
  }

  async forgotPassword(rawEmail: string) {
    const email = rawEmail.trim().toLowerCase();
    const res = await this.db.query<{
      id: string;
      email: string;
      full_name: string;
    }>(
      "SELECT id, email, full_name FROM users WHERE email = $1 AND is_active = true LIMIT 1",
      [email],
    );

    const resetToken = crypto.randomBytes(24).toString("hex");
    if ((res.rowCount ?? 0) > 0) {
      const user = res.rows[0];
      await this.db.query(
        `UPDATE users
         SET password_reset_token = $1,
             password_reset_expires_at = NOW() + interval '1 hour',
             updated_at = NOW()
         WHERE id = $2`,
        [this.hashToken(resetToken), user.id],
      );
      await this.mail.dispatch({
        triggerKey: "password_reset",
        recipientUserId: user.id,
        recipientEmail: user.email,
        title: "Reset your VPS password",
        variables: {
          fullName: user.full_name,
          resetUrl: this.frontendActionUrl("/reset-password", resetToken),
        },
        entityType: "user",
        entityId: user.id,
      });
    }

    const isDev = this.config.get<string>("NODE_ENV") !== "production";
    return {
      message:
        "If the account exists, a password reset instruction has been generated.",
      ...(isDev && (res.rowCount ?? 0) > 0
        ? { devResetToken: resetToken }
        : {}),
    };
  }

  async resetPassword(token: string, newPassword: string, ipAddress?: string) {
    if (!isValidPassword(newPassword)) {
      throw new BadRequestException(
        "Password must be at least 8 characters and contain at least one letter and one number",
      );
    }

    const rounds = Number(this.config.get("BCRYPT_ROUNDS", 10));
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
      throw new BadRequestException("Invalid or expired password reset token");
    }

    await this.db.query(
      "UPDATE user_sessions SET revoked_at = NOW() WHERE user_id = $1",
      [res.rows[0].id],
    );

    await this.audit.log({
      actorUserId: res.rows[0].id,
      action: "PASSWORD_RESET",
      entityType: "user",
      entityId: res.rows[0].id,
      ipAddress,
    });

    return { message: "Password updated successfully" };
  }

  async setup2fa(userId: string, email: string) {
    const secret = authenticator.generateSecret();
    const otpauthUrl = authenticator.keyuri(
      email,
      "VPS Sourcing Platform",
      secret,
    );
    const encryptedPending = this.encryptTotpSecret(secret);

    await this.db.query(
      "UPDATE users SET pending_two_factor_secret = $1, updated_at = NOW() WHERE id = $2",
      [encryptedPending, userId],
    );

    return { secret, otpauthUrl };
  }

  async enable2fa(userId: string, totpCode: string, ipAddress?: string) {
    const res = await this.db.query<{
      pending_two_factor_secret: string | null;
    }>("SELECT pending_two_factor_secret FROM users WHERE id = $1 LIMIT 1", [
      userId,
    ]);
    const encryptedPending = res.rows[0]?.pending_two_factor_secret;
    if (!encryptedPending) {
      throw new BadRequestException("Run 2FA setup first");
    }

    const secret = this.decryptTotpSecret(encryptedPending);
    const valid = authenticator.verify({ token: totpCode, secret });
    if (!valid) {
      throw new BadRequestException("Invalid TOTP code");
    }

    await this.db.query(
      `UPDATE users
       SET two_factor_secret = pending_two_factor_secret,
           pending_two_factor_secret = NULL,
           two_factor_enabled = true,
           updated_at = NOW()
       WHERE id = $1`,
      [userId],
    );

    await this.audit.log({
      actorUserId: userId,
      action: "TWO_FACTOR_ENABLED",
      entityType: "user",
      entityId: userId,
      ipAddress,
    });

    return { message: "Two-factor authentication enabled" };
  }

  async disable2fa(
    userId: string,
    password: string,
    totpCode: string,
    ipAddress?: string,
  ) {
    const res = await this.db.query<{
      password_hash: string;
      two_factor_enabled: boolean;
      two_factor_secret: string | null;
    }>(
      `SELECT password_hash, two_factor_enabled, two_factor_secret
       FROM users
       WHERE id = $1
       LIMIT 1`,
      [userId],
    );
    const user = res.rows[0];
    if (!user || !user.two_factor_enabled || !user.two_factor_secret) {
      throw new BadRequestException("Two-factor authentication is not enabled");
    }

    const passwordValid = await bcrypt.compare(password, user.password_hash);
    if (!passwordValid) {
      throw new UnauthorizedException("Invalid password");
    }

    const secret = this.decryptTotpSecret(user.two_factor_secret);
    const valid = authenticator.verify({ token: totpCode, secret });
    if (!valid) {
      throw new UnauthorizedException("Invalid 2FA verification code");
    }

    await this.db.query(
      `UPDATE users
       SET two_factor_enabled = false,
           two_factor_secret = NULL,
           pending_two_factor_secret = NULL,
           updated_at = NOW()
       WHERE id = $1`,
      [userId],
    );

    await this.audit.log({
      actorUserId: userId,
      action: "TWO_FACTOR_DISABLED",
      entityType: "user",
      entityId: userId,
      ipAddress,
    });

    return { message: "Two-factor authentication disabled" };
  }

  async getProfile(userId: string): Promise<AuthProfile | undefined> {
    const res = await this.db.query<AuthProfile>(
      `SELECT u.id, u.full_name, u.email, u.phone, u.email_verified,
              u.is_active, u.is_approved, u.two_factor_enabled, u.last_login_at,
              r.code AS role, r.name AS role_name,
              c.id AS company_id, s.id AS supplier_id,
              COALESCE(s.company_name, c.company_name) AS company_name,
              CASE WHEN s.id IS NOT NULL THEN 'SUPPLIER' ELSE c.company_type END AS company_type,
              c.business_type, COALESCE(s.country, c.country) AS country
       FROM users u
       JOIN roles r ON r.id = u.role_id
       LEFT JOIN companies c ON c.id = u.company_id
       LEFT JOIN suppliers s ON s.id = u.supplier_id
       WHERE u.id = $1
       LIMIT 1`,
      [userId],
    );
    return res.rows[0];
  }
}
