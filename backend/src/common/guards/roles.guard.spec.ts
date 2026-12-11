import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RoleCode } from '../constants/roles.enum';
import { RolesGuard } from './roles.guard';

describe('RolesGuard', () => {
  let guard: RolesGuard;
  let reflector: Reflector;

  const mockContext = (user?: any): ExecutionContext =>
    ({
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => ({ user }),
      }),
    }) as unknown as ExecutionContext;

  beforeEach(() => {
    reflector = new Reflector();
    guard = new RolesGuard(reflector);
  });

  it('allows public routes without a user', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValueOnce(true);
    expect(guard.canActivate(mockContext())).toBe(true);
  });

  it('blocks supplier accounts in MVP', () => {
    jest
      .spyOn(reflector, 'getAllAndOverride')
      .mockReturnValueOnce(false)
      .mockReturnValueOnce([RoleCode.BUYER]);

    expect(() =>
      guard.canActivate(mockContext({ id: '1', role: RoleCode.SUPPLIER })),
    ).toThrow(ForbiddenException);
  });

  it('blocks buyers from admin-only routes', () => {
    jest
      .spyOn(reflector, 'getAllAndOverride')
      .mockReturnValueOnce(false)
      .mockReturnValueOnce([RoleCode.ADMIN, RoleCode.SUPER_ADMIN]);

    expect(() =>
      guard.canActivate(mockContext({ id: '1', role: RoleCode.BUYER })),
    ).toThrow(ForbiddenException);
  });

  it('allows authorized roles', () => {
    jest
      .spyOn(reflector, 'getAllAndOverride')
      .mockReturnValueOnce(false)
      .mockReturnValueOnce([RoleCode.ADMIN, RoleCode.SUPER_ADMIN]);

    expect(
      guard.canActivate(mockContext({ id: '1', role: RoleCode.SUPER_ADMIN })),
    ).toBe(true);
  });
});
