import { BadRequestException, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { authenticator } from 'otplib';
import { RoleCode } from '../../common/constants/roles.enum';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let dbMock: { query: jest.Mock; transaction: jest.Mock };
  let auditMock: { log: jest.Mock };
  let mailMock: {
    dispatch: jest.Mock;
    dispatchToInternalTeam: jest.Mock;
  };

  beforeEach(() => {
    dbMock = { query: jest.fn(), transaction: jest.fn() };
    auditMock = { log: jest.fn().mockResolvedValue(undefined) };
    mailMock = {
      dispatch: jest.fn().mockResolvedValue(undefined),
      dispatchToInternalTeam: jest.fn().mockResolvedValue(undefined),
    };

    service = new AuthService(
      dbMock as any,
      new JwtService({}),
      new ConfigService({
        MAX_LOGIN_ATTEMPTS: 5,
        LOCKOUT_MINUTES: 5,
        JWT_ACCESS_SECRET: 'test-jwt-access-secret-minimum-32-chars',
        TOTP_ENCRYPTION_KEY: 'test-totp-encryption-key-minimum-32-chars',
      }),
      auditMock as any,
      mailMock as any,
    );
  });

  it('requires both termsAccepted and privacyAccepted during registration', async () => {
    await expect(
      service.registerBuyer({
        companyName: 'Test Co',
        contactPerson: 'Jane',
        email: 'jane@test.com',
        phone: '+123456',
        country: 'USA',
        businessType: 'Importer',
        password: 'Password1',
        termsAccepted: true,
        privacyAccepted: false,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('creates email-verification tokens that expire after 24 hours', async () => {
    dbMock.query
      .mockResolvedValueOnce({ rowCount: 0, rows: [] })
      .mockResolvedValueOnce({ rowCount: 0, rows: [] });
    const clientQuery = jest
      .fn()
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 'buyer-role' }] })
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [{ id: 'company-1', company_name: 'Test Co' }],
      })
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [{ id: 'user-1', email: 'jane@test.com', full_name: 'Jane' }],
      });
    dbMock.transaction.mockImplementation((callback) => callback({ query: clientQuery }));

    await service.registerBuyer({
      companyName: 'Test Co',
      contactPerson: 'Jane',
      email: 'jane@test.com',
      phone: '+123456',
      country: 'USA',
      businessType: 'Importer',
      password: 'Password1',
      termsAccepted: true,
      privacyAccepted: true,
    });

    expect(clientQuery.mock.calls[2][0]).toContain('email_verification_expires_at');
    expect(clientQuery.mock.calls[2][0]).toContain("NOW() + interval '24 hours'");
    expect(mailMock.dispatch).toHaveBeenCalledWith(
      expect.objectContaining({
        triggerKey: 'buyer_welcome',
        recipientEmail: 'jane@test.com',
        variables: expect.objectContaining({
          verificationUrl: expect.stringContaining('/verify-email?token='),
        }),
      }),
    );
    expect(mailMock.dispatchToInternalTeam).toHaveBeenCalledWith(
      expect.objectContaining({ triggerKey: 'admin_new_buyer' }),
    );
  });

  it('sends password-reset instructions without exposing account existence', async () => {
    dbMock.query
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [{ id: 'user-1', email: 'jane@test.com', full_name: 'Jane' }],
      })
      .mockResolvedValueOnce({ rowCount: 1, rows: [] });

    const result = await service.forgotPassword('jane@test.com');

    expect(result.message).toContain('If the account exists');
    expect(mailMock.dispatch).toHaveBeenCalledWith(
      expect.objectContaining({
        triggerKey: 'password_reset',
        recipientUserId: 'user-1',
        recipientEmail: 'jane@test.com',
        variables: expect.objectContaining({
          resetUrl: expect.stringContaining('/reset-password?token='),
        }),
      }),
    );
  });

  it('rejects expired email-verification tokens', async () => {
    dbMock.query.mockResolvedValueOnce({ rowCount: 0, rows: [] });

    await expect(service.verifyEmail('expired-token')).rejects.toThrow(
      BadRequestException,
    );

    expect(dbMock.query).toHaveBeenCalledWith(
      expect.stringContaining('email_verification_expires_at > NOW()'),
      [expect.any(String)],
    );
  });

  it('revokes all active sessions and audits reuse of an unexpired refresh token', async () => {
    const clientQuery = jest
      .fn()
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [
          {
            session_id: 'session-revoked',
            user_id: 'user-1',
            email: 'jane@test.com',
            role_code: RoleCode.BUYER,
            is_active: true,
            is_approved: true,
            revoked_at: new Date(),
            expires_at: new Date(Date.now() + 60_000),
          },
        ],
      })
      .mockResolvedValueOnce({ rowCount: 1, rows: [] });
    dbMock.transaction.mockImplementation((callback) => callback({ query: clientQuery }));

    await expect(service.refresh('replayed-token', '192.0.2.1')).rejects.toThrow(
      UnauthorizedException,
    );

    expect(clientQuery.mock.calls[1][0]).toContain(
      'WHERE user_id = $1 AND revoked_at IS NULL',
    );
    expect(clientQuery.mock.calls[1][1]).toEqual(['user-1']);
    expect(auditMock.log).toHaveBeenCalledWith(
      expect.objectContaining({
        actorUserId: 'user-1',
        action: 'AUTH_REFRESH_TOKEN_REUSE',
        entityId: 'session-revoked',
        ipAddress: '192.0.2.1',
      }),
    );
  });

  it('rotates an active refresh token and inserts its replacement in the same transaction', async () => {
    const clientQuery = jest.fn().mockImplementation(async (sql: string) => {
      if (sql.includes('FROM user_sessions s')) {
        return {
          rowCount: 1,
          rows: [
            {
              session_id: 'session-1',
              user_id: 'user-1',
              email: 'jane@test.com',
              role_code: RoleCode.BUYER,
              is_active: true,
              is_approved: true,
              revoked_at: null,
              expires_at: new Date(Date.now() + 60_000),
            },
          ],
        };
      }
      return { rowCount: 1, rows: [] };
    });
    dbMock.transaction.mockImplementation((callback) => callback({ query: clientQuery }));

    const tokens = await service.refresh('active-token');

    expect(tokens.accessToken).toBeDefined();
    expect(tokens.refreshToken).toBeDefined();
    expect(clientQuery).toHaveBeenCalledTimes(3);
    expect(clientQuery.mock.calls[2][0]).toContain('INSERT INTO user_sessions');
  });

  it.each(['short1', 'password', '12345678'])(
    'rejects reset passwords that do not meet the registration policy: %s',
    async (password) => {
      await expect(service.resetPassword('reset-token', password)).rejects.toThrow(
        BadRequestException,
      );
      expect(dbMock.query).not.toHaveBeenCalled();
    },
  );

  it('blocks login until email is verified', async () => {
    const hash = await bcrypt.hash('Password1', 4);
    dbMock.query.mockResolvedValueOnce({
      rowCount: 1,
      rows: [
        {
          id: 'u-1',
          email: 'buyer@test.com',
          role_code: RoleCode.BUYER,
          password_hash: hash,
          email_verified: false,
          is_active: true,
          is_approved: true,
          failed_login_attempts: 0,
          locked_until: null,
          two_factor_enabled: false,
        },
      ],
    });

    await expect(
      service.login({ email: 'buyer@test.com', password: 'Password1' }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('allows an active supplier account linked to a supplier record to log in', async () => {
    const hash = await bcrypt.hash('SupplierPass1', 4);
    dbMock.query.mockResolvedValue({
      rowCount: 1,
      rows: [],
    });
    dbMock.query.mockResolvedValueOnce({
      rowCount: 1,
      rows: [{
        id: 'supplier-user',
        email: 'supplier@test.com',
        full_name: 'Supplier User',
        role_code: RoleCode.SUPPLIER,
        company_id: null,
        supplier_id: 'supplier-1',
        supplier_status: 'Active',
        password_hash: hash,
        email_verified: true,
        is_active: true,
        is_approved: true,
        failed_login_attempts: 0,
        locked_until: null,
        two_factor_enabled: false,
      }],
    });

    const result = await service.login({
      email: 'supplier@test.com',
      password: 'SupplierPass1',
    });

    expect(result.accessToken).toBeDefined();
    expect(result.user.role).toBe(RoleCode.SUPPLIER);
    expect(dbMock.query.mock.calls[0][0]).toContain('s.status AS supplier_status');
  });

  it('stages encrypted pending 2FA secret without overwriting active secret until enabled', async () => {
    let storedPending = '';
    let storedActive = '';

    dbMock.query.mockImplementation(async (sql: string, params: unknown[]) => {
      if (sql.includes('SET pending_two_factor_secret')) {
        storedPending = String(params[0]);
        return { rowCount: 1, rows: [] };
      }
      if (sql.includes('SELECT pending_two_factor_secret')) {
        return { rowCount: 1, rows: [{ pending_two_factor_secret: storedPending }] };
      }
      if (sql.includes('SET two_factor_secret = pending_two_factor_secret')) {
        storedActive = storedPending;
        storedPending = '';
        return { rowCount: 1, rows: [] };
      }
      return { rowCount: 1, rows: [] };
    });

    // Step 1: initial setup stages encrypted secret in pending_two_factor_secret
    const setup1 = await service.setup2fa('u-admin', 'admin@vps-sourcing.com');
    expect(storedPending.startsWith('enc:v1:')).toBe(true);
    expect(storedPending).not.toContain(setup1.secret);
    expect(storedActive).toBe('');

    // Step 2: confirm setup1 with valid TOTP
    await service.enable2fa('u-admin', authenticator.generate(setup1.secret));
    const activeAfterFirstEnable = storedActive;
    expect(activeAfterFirstEnable.startsWith('enc:v1:')).toBe(true);
    expect(storedPending).toBe('');

    // Step 3: calling setup2fa again must NOT overwrite storedActive
    const setup2 = await service.setup2fa('u-admin', 'admin@vps-sourcing.com');
    expect(setup2.secret).not.toBe(setup1.secret);
    expect(storedActive).toBe(activeAfterFirstEnable);

    // Step 4: active login still works with setup1 secret using encrypted DB value
    const hash = await bcrypt.hash('AdminPass1', 4);
    dbMock.query.mockResolvedValueOnce({
      rowCount: 1,
      rows: [
        {
          id: 'u-admin',
          email: 'admin@vps-sourcing.com',
          full_name: 'Admin',
          role_code: RoleCode.ADMIN,
          company_id: null,
          password_hash: hash,
          email_verified: true,
          is_active: true,
          is_approved: true,
          failed_login_attempts: 0,
          locked_until: null,
          two_factor_enabled: true,
          two_factor_secret: activeAfterFirstEnable,
        },
      ],
    });
    dbMock.query.mockResolvedValue({ rowCount: 1, rows: [] });

    const loginRes = await service.login({
      email: 'admin@vps-sourcing.com',
      password: 'AdminPass1',
      totpCode: authenticator.generate(setup1.secret),
    });
    expect(loginRes.accessToken).toBeDefined();
  });

  it('requires valid password and TOTP to disable 2FA', async () => {
    const setup = await (async () => {
      let pending = '';
      dbMock.query.mockImplementationOnce(async (_s: string, p: unknown[]) => {
        pending = String(p[0]);
        return { rowCount: 1, rows: [] };
      });
      const res = await service.setup2fa('u-admin', 'admin@vps-sourcing.com');
      return { plain: res.secret, encrypted: pending };
    })();

    const hash = await bcrypt.hash('AdminPass1', 4);
    const activeRow = {
      password_hash: hash,
      two_factor_enabled: true,
      two_factor_secret: setup.encrypted,
    };

    dbMock.query.mockResolvedValueOnce({ rowCount: 1, rows: [activeRow] });
    await expect(
      service.disable2fa('u-admin', 'WrongPass', authenticator.generate(setup.plain)),
    ).rejects.toThrow(UnauthorizedException);

    dbMock.query.mockResolvedValueOnce({ rowCount: 1, rows: [activeRow] });
    await expect(
      service.disable2fa('u-admin', 'AdminPass1', '000000'),
    ).rejects.toThrow(UnauthorizedException);

    dbMock.query
      .mockResolvedValueOnce({ rowCount: 1, rows: [activeRow] })
      .mockResolvedValueOnce({ rowCount: 1, rows: [] });
    const disabled = await service.disable2fa(
      'u-admin',
      'AdminPass1',
      authenticator.generate(setup.plain),
    );
    expect(disabled.message).toMatch(/disabled/i);
    expect(auditMock.log).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'TWO_FACTOR_DISABLED' }),
    );
  });

  it('counts invalid TOTP attempts toward failed_login_attempts and locks account at threshold', async () => {
    const secret = authenticator.generateSecret();
    const hash = await bcrypt.hash('AdminPass1', 4);

    // Attempt 1 (failed_login_attempts 0 -> 1): AUTH_LOGIN_FAILED
    dbMock.query
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [
          {
            id: 'u-admin',
            email: 'admin@vps-sourcing.com',
            role_code: RoleCode.ADMIN,
            password_hash: hash,
            email_verified: true,
            is_active: true,
            is_approved: true,
            failed_login_attempts: 0,
            locked_until: null,
            two_factor_enabled: true,
            two_factor_secret: secret,
          },
        ],
      })
      .mockResolvedValueOnce({ rowCount: 1, rows: [] });

    await expect(
      service.login({
        email: 'admin@vps-sourcing.com',
        password: 'AdminPass1',
        totpCode: '000000',
      }),
    ).rejects.toThrow(UnauthorizedException);

    expect(dbMock.query).toHaveBeenLastCalledWith(
      expect.stringContaining('SET failed_login_attempts = $1'),
      [1, false, '5', 'u-admin'],
    );
    expect(auditMock.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'AUTH_LOGIN_FAILED',
        metadata: { reason: 'invalid_totp', failedAttempts: 1 },
      }),
    );

    // Attempt 5 (failed_login_attempts 4 -> 5): AUTH_LOCKED
    dbMock.query
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [
          {
            id: 'u-admin',
            email: 'admin@vps-sourcing.com',
            role_code: RoleCode.ADMIN,
            password_hash: hash,
            email_verified: true,
            is_active: true,
            is_approved: true,
            failed_login_attempts: 4,
            locked_until: null,
            two_factor_enabled: true,
            two_factor_secret: secret,
          },
        ],
      })
      .mockResolvedValueOnce({ rowCount: 1, rows: [] });

    await expect(
      service.login({
        email: 'admin@vps-sourcing.com',
        password: 'AdminPass1',
        totpCode: '000000',
      }),
    ).rejects.toThrow(UnauthorizedException);

    expect(dbMock.query).toHaveBeenLastCalledWith(
      expect.stringContaining('SET failed_login_attempts = $1'),
      [5, true, '5', 'u-admin'],
    );
    expect(auditMock.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'AUTH_LOCKED',
        metadata: { reason: 'invalid_totp', failedAttempts: 5 },
      }),
    );
  });

  it('starts a new five-attempt batch after a previous lock expires', async () => {
    const hash = await bcrypt.hash('AdminPass1', 4);
    dbMock.query
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [
          {
            id: 'u-admin',
            email: 'admin@vps-sourcing.com',
            role_code: RoleCode.ADMIN,
            password_hash: hash,
            email_verified: true,
            is_active: true,
            is_approved: true,
            failed_login_attempts: 5,
            locked_until: new Date(Date.now() - 60_000),
            two_factor_enabled: false,
          },
        ],
      })
      .mockResolvedValueOnce({ rowCount: 1, rows: [] });

    await expect(
      service.login({
        email: 'admin@vps-sourcing.com',
        password: 'WrongPass1',
      }),
    ).rejects.toThrow(UnauthorizedException);

    expect(dbMock.query).toHaveBeenLastCalledWith(
      expect.stringContaining('SET failed_login_attempts = $1'),
      [1, false, '5', 'u-admin'],
    );
    expect(auditMock.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'AUTH_LOGIN_FAILED',
        metadata: { reason: 'invalid_password', failedAttempts: 1 },
      }),
    );
  });

  it('does not increment failed_login_attempts when login prompts for initial missing TOTP code', async () => {
    const hash = await bcrypt.hash('AdminPass1', 4);
    dbMock.query.mockResolvedValueOnce({
      rowCount: 1,
      rows: [
        {
          id: 'u-admin',
          email: 'admin@vps-sourcing.com',
          role_code: RoleCode.ADMIN,
          password_hash: hash,
          email_verified: true,
          is_active: true,
          is_approved: true,
          failed_login_attempts: 0,
          locked_until: null,
          two_factor_enabled: true,
          two_factor_secret: authenticator.generateSecret(),
        },
      ],
    });

    await expect(
      service.login({ email: 'admin@vps-sourcing.com', password: 'AdminPass1' }),
    ).rejects.toThrow('2FA verification code required');

    expect(dbMock.query).toHaveBeenCalledTimes(1);
    expect(auditMock.log).not.toHaveBeenCalled();
  });

  it('resends verification instructions without revealing account eligibility', async () => {
    dbMock.query
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [
          {
            id: 'buyer-1',
            email: 'buyer@example.com',
            full_name: 'Buyer',
            company_name: 'Buyer Co',
          },
        ],
      })
      .mockResolvedValueOnce({ rowCount: 0, rows: [] });

    const result = await service.resendVerificationEmail(' BUYER@example.com ');
    const ineligibleResult =
      await service.resendVerificationEmail('unknown@example.com');

    expect(result).toEqual(ineligibleResult);
    expect(result.message).toMatch(/If the account is eligible/);
    expect(dbMock.query.mock.calls[0][0]).toContain("r.code = 'buyer'");
    expect(dbMock.query.mock.calls[0][0]).toContain("NOW() + interval '24 hours'");
    expect(dbMock.query.mock.calls[0][1][0]).toBe('buyer@example.com');
    expect(mailMock.dispatch).toHaveBeenCalledWith(
      expect.objectContaining({
        triggerKey: 'buyer_welcome',
        recipientEmail: 'buyer@example.com',
        variables: expect.objectContaining({
          verificationUrl: expect.stringContaining('/verify-email?token='),
        }),
      }),
    );
    expect(mailMock.dispatch).toHaveBeenCalledTimes(1);
  });

  it('lists only the authenticated user active sessions with pagination metadata', async () => {
    dbMock.query
      .mockResolvedValueOnce({ rows: [{ id: 'session-1' }] })
      .mockResolvedValueOnce({ rows: [{ total: '4' }] });

    await expect(service.listSessions('user-1', 2, 2)).resolves.toEqual({
      items: [{ id: 'session-1' }],
      total: 4,
      page: 2,
      limit: 2,
    });

    expect(dbMock.query).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining('revoked_at IS NULL AND expires_at > NOW()'),
      ['user-1', 2, 2],
    );
    expect(dbMock.query).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining('COUNT(*) AS total'),
      ['user-1'],
    );
  });

  it('revokes and audits all active sessions for the authenticated user', async () => {
    dbMock.query.mockResolvedValueOnce({
      rowCount: 2,
      rows: [{ id: 'session-1' }, { id: 'session-2' }],
    });
    const user = {
      id: 'user-1',
      email: 'buyer@example.com',
      fullName: 'Buyer',
      role: RoleCode.BUYER,
      companyId: 'company-1',
    };

    await expect(service.logoutAll(user, '192.0.2.1')).resolves.toEqual({
      message: 'All refresh-token sessions revoked',
      revokedCount: 2,
    });
    expect(dbMock.query).toHaveBeenCalledWith(
      expect.stringContaining('WHERE user_id = $1 AND revoked_at IS NULL'),
      ['user-1'],
    );
    expect(auditMock.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'AUTH_LOGOUT_ALL',
        actorUserId: 'user-1',
        metadata: { revokedCount: 2 },
        ipAddress: '192.0.2.1',
      }),
    );
  });
});
