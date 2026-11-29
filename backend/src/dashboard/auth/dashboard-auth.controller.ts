import {
  Controller,
  Post,
  Body,
  UnauthorizedException,
  Get,
  Delete,
  Param,
  ParseIntPipe,
  UseGuards,
  Req,
} from '@nestjs/common';
import { AuthService } from '../../client/auth/auth.service';
import { Role } from '@prisma/client';
import { JwtAuthGuard } from '../../client/auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { ApiBearerAuth, ApiTags, ApiOperation } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';

import { LoginDto } from '../../client/auth/dto/login.dto';
import {
  LogoutDto,
  RefreshTokenDto,
} from '../../client/auth/dto/refresh-token.dto';
import { ChangePasswordDto } from '../../client/auth/dto/change-password.dto';
import { ForgotPasswordDto } from '../../client/auth/dto/forgot-password.dto';
import { ResetPasswordDto } from '../../client/auth/dto/reset-password.dto';
import { PrismaService } from '../../prisma/prisma.service';

@ApiTags('Dashboard Auth')
@Controller('auth')
export class DashboardAuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly prisma: PrismaService,
  ) {}

  @Post('login')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Admin login for dashboard' })
  async login(@Body() loginDto: LoginDto, @Req() req: Record<string, unknown>) {
    const user = (await this.authService.validateUser(
      loginDto.email,
      loginDto.password,
    )) as { id: number; email: string; role: Role };

    // Explicitly check for ADMIN role
    if (user.role !== Role.ADMIN) {
      throw new UnauthorizedException('error.auth.not_admin_access');
    }

    return this.authService.login(user, req);
  }

  @Post('refresh')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiOperation({ summary: 'Refresh dashboard admin tokens' })
  async refresh(
    @Body() body: RefreshTokenDto,
    @Req() req: Record<string, unknown>,
  ) {
    const result = await this.authService.refresh(body.refreshToken, req);
    if (result.user.role !== Role.ADMIN) {
      throw new UnauthorizedException('error.auth.not_admin_access');
    }
    return result;
  }

  @Post('forgot-password')
  @Throttle({ default: { limit: 3, ttl: 15 * 60_000 } })
  @ApiOperation({ summary: 'Request password reset code for admin account' })
  forgotPassword(@Body() body: ForgotPasswordDto) {
    return this.authService.forgotPassword(body.email);
  }

  @Post('reset-password')
  @Throttle({ default: { limit: 10, ttl: 15 * 60_000 } })
  @ApiOperation({ summary: 'Reset admin password using verification code' })
  resetPassword(@Body() body: ResetPasswordDto) {
    return this.authService.resetPassword(body);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @ApiBearerAuth()
  @Post('logout')
  @ApiOperation({ summary: 'Logout admin and invalidate refresh token' })
  logout(@Req() req: { user: { userId: number } }, @Body() body?: LogoutDto) {
    return this.authService.logout(req.user.userId, body?.refreshToken);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @ApiBearerAuth()
  @Post('change-password')
  @ApiOperation({ summary: 'Change current admin password' })
  changePassword(
    @Req() req: { user: { userId: number } },
    @Body() body: ChangePasswordDto,
  ) {
    return this.authService.changePassword(req.user.userId, body);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @ApiBearerAuth()
  @Get('sessions')
  @ApiOperation({ summary: 'List active sessions for current admin' })
  async getMySessions(@Req() req: { user: { userId: number } }) {
    const sessions = await this.prisma.refreshToken.findMany({
      where: {
        userId: req.user.userId,
        expiresAt: { gt: BigInt(Date.now()) },
      },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        userAgent: true,
        ipAddress: true,
        createdAt: true,
        expiresAt: true,
      },
    });
    return sessions.map((session) => ({
      id: session.id,
      userAgent: session.userAgent,
      ipAddress: session.ipAddress,
      createdAt: Number(session.createdAt),
      expiresAt: Number(session.expiresAt),
    }));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @ApiBearerAuth()
  @Delete('sessions/:sessionId')
  @ApiOperation({ summary: 'Revoke one of current admin sessions' })
  async revokeMySession(
    @Req() req: { user: { userId: number } },
    @Param('sessionId', ParseIntPipe) sessionId: number,
  ) {
    await this.prisma.refreshToken.deleteMany({
      where: { id: sessionId, userId: req.user.userId },
    });
    return { success: true, message: 'Session revoked successfully.' };
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @ApiBearerAuth()
  @Delete('sessions')
  @ApiOperation({ summary: 'Revoke all sessions for current admin' })
  async revokeAllMySessions(@Req() req: { user: { userId: number } }) {
    const result = await this.prisma.refreshToken.deleteMany({
      where: { userId: req.user.userId },
    });
    return {
      success: true,
      revokedCount: result.count,
      message: 'All sessions revoked successfully.',
    };
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @ApiBearerAuth()
  @Get('me')
  @ApiOperation({ summary: 'Get current admin profile' })
  getProfile(@Req() req: { user: Record<string, unknown> }) {
    return req.user;
  }
}
