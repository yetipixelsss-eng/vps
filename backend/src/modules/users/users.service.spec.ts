import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RoleCode } from '../../common/constants/roles.enum';
import { UsersService } from './users.service';

describe('UsersService', () => {
  let service: UsersService;
  let dbMock: { query: jest.Mock };
  let mailMock: { dispatch: jest.Mock };

  beforeEach(() => {
    dbMock = { query: jest.fn() };
    mailMock = { dispatch: jest.fn().mockResolvedValue(undefined) };
    service = new UsersService(
      dbMock as any,
      new ConfigService({}),
      { log: jest.fn() } as any,
      mailMock as any,
    );
  });

  it.each(['short1', 'password', '12345678'])(
    'rejects internal-user passwords that do not meet the registration policy: %s',
    async (password) => {
      await expect(
        service.createUser(
          {
            fullName: 'Staff Member',
            email: 'staff@example.com',
            role: RoleCode.SALES_MANAGER,
            password,
          },
          {
            id: 'admin-id',
            email: 'admin@example.com',
            fullName: 'Admin',
            role: RoleCode.ADMIN,
            companyId: null,
          },
        ),
      ).rejects.toThrow(BadRequestException);

      expect(dbMock.query).not.toHaveBeenCalled();
    },
  );

  it('notifies a buyer when an admin approves the account', async () => {
    dbMock.query
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [{ is_approved: false, role_code: RoleCode.BUYER }],
      })
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [{
          id: 'buyer-1',
          email: 'buyer@example.com',
          full_name: 'Buyer User',
          is_active: true,
          is_approved: true,
        }],
      });

    await service.updateStatus(
      'buyer-1',
      { isApproved: true },
      {
        id: 'admin-id',
        email: 'admin@example.com',
        fullName: 'Admin',
        role: RoleCode.ADMIN,
        companyId: null,
      },
    );

    expect(mailMock.dispatch).toHaveBeenCalledWith(
      expect.objectContaining({
        triggerKey: 'buyer_approved',
        recipientUserId: 'buyer-1',
        recipientEmail: 'buyer@example.com',
      }),
    );
  });
});
