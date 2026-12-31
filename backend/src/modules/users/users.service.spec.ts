import { BadRequestException, ForbiddenException } from '@nestjs/common';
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

  it('requires a supplier record link when creating a supplier account', async () => {
    await expect(
      service.createUser(
        {
          fullName: 'Supplier User',
          email: 'supplier@example.com',
          role: RoleCode.SUPPLIER,
          password: 'SupplierPass1',
        },
        {
          id: 'admin-id',
          email: 'admin@example.com',
          fullName: 'Admin',
          role: RoleCode.ADMIN,
          companyId: null,
        },
      ),
    ).rejects.toThrow('A supplier account must be linked to one supplier record.');

    expect(dbMock.query).not.toHaveBeenCalled();
  });

  it('creates supplier accounts linked to an active supplier record', async () => {
    dbMock.query
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 'supplier-1' }] })
      .mockResolvedValueOnce({ rowCount: 0, rows: [] })
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 'supplier-role' }] })
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [{ id: 'user-1', supplier_id: 'supplier-1' }],
      });

    await service.createUser(
      {
        fullName: 'Supplier User',
        email: 'supplier@example.com',
        role: RoleCode.SUPPLIER,
        supplierId: 'supplier-1',
        password: 'SupplierPass1',
      },
      {
        id: 'admin-id',
        email: 'admin@example.com',
        fullName: 'Admin',
        role: RoleCode.ADMIN,
        companyId: null,
      },
    );

    expect(dbMock.query.mock.calls[0][0]).toContain("status = 'Active'");
    expect(dbMock.query.mock.calls[3][0]).toContain('role_id, company_id, supplier_id');
    expect(dbMock.query.mock.calls[3][1]).toEqual([
      'supplier-role',
      null,
      'supplier-1',
      'Supplier User',
      'supplier@example.com',
      null,
      expect.any(String),
    ]);
  });

  it('prevents admins from changing a Super Admin role', async () => {
    dbMock.query
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 'admin-role' }] })
      .mockResolvedValueOnce({ rowCount: 0, rows: [] })
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [{ role_code: RoleCode.SUPER_ADMIN }],
      });

    await expect(
      service.updateRole(
        'super-admin-user',
        { role: RoleCode.ADMIN },
        {
          id: 'admin-id',
          email: 'admin@example.com',
          fullName: 'Admin',
          role: RoleCode.ADMIN,
          companyId: null,
        },
      ),
    ).rejects.toThrow(ForbiddenException);

    expect(dbMock.query.mock.calls[1][0]).toContain("current_role.code = 'super_admin'");
  });

  it('prevents admins from deactivating a Super Admin account', async () => {
    dbMock.query
      .mockResolvedValueOnce({ rowCount: 0, rows: [] })
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [{ role_code: RoleCode.SUPER_ADMIN }],
      });

    await expect(
      service.updateStatus(
        'super-admin-user',
        { isActive: false },
        {
          id: 'admin-id',
          email: 'admin@example.com',
          fullName: 'Admin',
          role: RoleCode.ADMIN,
          companyId: null,
        },
      ),
    ).rejects.toThrow(ForbiddenException);

    expect(dbMock.query.mock.calls[0][0]).toContain("current_role.code = 'super_admin'");
  });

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
