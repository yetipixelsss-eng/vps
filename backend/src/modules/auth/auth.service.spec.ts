import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { RoleCode } from '../../common/constants/roles.enum';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let dbMock: { query: jest.Mock; transaction: jest.Mock };
  let auditMock: { log: jest.Mock };

  beforeEach(() => {
    dbMock = { query: jest.fn(), transaction: jest.fn() };
    auditMock = { log: jest.fn().mockResolvedValue(undefined) };

    service = new AuthService(
      dbMock as any,
      new JwtService({}),
      new ConfigService({ MAX_LOGIN_ATTEMPTS: 5, LOCKOUT_MINUTES: 15 }),
      auditMock as any,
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
});
