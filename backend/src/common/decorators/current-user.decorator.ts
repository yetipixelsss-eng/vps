import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { RoleCode } from '../constants/roles.enum';

export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  role: RoleCode;
  companyId: string | null;
}

/** Extracts the verified JWT user attached to the Express request. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedUser => {
    const request = ctx.switchToHttp().getRequest();
    return request.user;
  },
);
