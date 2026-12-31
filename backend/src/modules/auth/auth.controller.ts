import { Body, Controller, Get, Post, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Request } from 'express';
import { RoleCode } from '../../common/constants/roles.enum';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { AuthService } from './auth.service';
import type { AuthProfile, AuthSessionList } from './auth.service';
import {
  Disable2faDto,
  Enable2faDto,
  ForgotPasswordDto,
  LoginDto,
  RefreshTokenDto,
  ResetPasswordDto,
  VerifyEmailDto,
} from './dto/auth.dto';
import { RegisterBuyerDto } from './dto/register-buyer.dto';

const authenticatedRoles = Object.values(RoleCode);

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('register')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Register a new international buyer account & company' })
  registerBuyer(@Body() dto: RegisterBuyerDto, @Req() req: Request) {
    return this.authService.registerBuyer(dto, req.ip);
  }

  @Public()
  @Post('verify-email')
  @ApiOperation({ summary: 'Verify buyer email address' })
  verifyEmail(@Body() dto: VerifyEmailDto, @Req() req: Request) {
    return this.authService.verifyEmail(dto.token, req.ip);
  }

  @Public()
  @Post('login')
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @ApiOperation({ summary: 'Log in with email, password, and optional 2FA code' })
  login(@Body() dto: LoginDto, @Req() req: Request) {
    return this.authService.login(dto, req.ip, req.headers['user-agent']);
  }

  @Public()
  @Post('refresh')
  @ApiOperation({ summary: 'Rotate refresh token and get new access token' })
  refresh(@Body() dto: RefreshTokenDto, @Req() req: Request) {
    return this.authService.refresh(dto.refreshToken, req.ip, req.headers['user-agent']);
  }

  @Public()
  @Post('logout')
  @ApiOperation({ summary: 'Revoke refresh session token' })
  logout(@Body() dto: RefreshTokenDto) {
    return this.authService.logout(dto.refreshToken);
  }

  @Public()
  @Post('resend-verification')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Resend buyer email verification instructions' })
  resendVerification(@Body() dto: ForgotPasswordDto) {
    return this.authService.resendVerificationEmail(dto.email);
  }

  @Public()
  @Post('forgot-password')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Request password reset token' })
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto.email);
  }

  @Public()
  @Post('reset-password')
  @ApiOperation({ summary: 'Reset password using token' })
  resetPassword(@Body() dto: ResetPasswordDto, @Req() req: Request) {
    return this.authService.resetPassword(dto.token, dto.newPassword, req.ip);
  }

  @ApiBearerAuth()
  @Roles(...authenticatedRoles)
  @Get('me')
  @ApiOperation({ summary: 'Get authenticated user profile and company info' })
  getProfile(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<AuthProfile | undefined> {
    return this.authService.getProfile(user.id);
  }

  @ApiBearerAuth()
  @Roles(...authenticatedRoles)
  @Get('sessions')
  @ApiOperation({ summary: 'List active sessions for the authenticated user' })
  getSessions(
    @CurrentUser() user: AuthenticatedUser,
    @Query() pagination: PaginationQueryDto,
  ): Promise<AuthSessionList> {
    return this.authService.listSessions(user.id, pagination.page, pagination.limit);
  }

  @ApiBearerAuth()
  @Roles(...authenticatedRoles)
  @Post('logout-all')
  @ApiOperation({ summary: 'Revoke all refresh-token sessions for the authenticated user' })
  logoutAll(@CurrentUser() user: AuthenticatedUser, @Req() req: Request) {
    return this.authService.logoutAll(user, req.ip);
  }

  @ApiBearerAuth()
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  @Post('2fa/setup')
  @ApiOperation({ summary: 'Generate TOTP 2FA secret for Administrator accounts' })
  setup2fa(@CurrentUser() user: AuthenticatedUser) {
    return this.authService.setup2fa(user.id, user.email);
  }

  @ApiBearerAuth()
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  @Post('2fa/enable')
  @ApiOperation({ summary: 'Verify TOTP code and enable 2FA' })
  enable2fa(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: Enable2faDto,
    @Req() req: Request,
  ) {
    return this.authService.enable2fa(user.id, dto.totpCode, req.ip);
  }

  @ApiBearerAuth()
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  @Post('2fa/disable')
  @ApiOperation({ summary: 'Verify password + TOTP code and disable 2FA' })
  disable2fa(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: Disable2faDto,
    @Req() req: Request,
  ) {
    return this.authService.disable2fa(user.id, dto.password, dto.totpCode, req.ip);
  }
}
