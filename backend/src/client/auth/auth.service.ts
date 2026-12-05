import {
  Injectable,
  UnauthorizedException,
  ForbiddenException,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { UserService } from '../user/user.service';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';

import { PrismaService } from '../../prisma/prisma.service';
import { MailService } from '../../common/mail/mail.service';

@Injectable()
export class AuthService {
  constructor(
    private userService: UserService,
    private jwtService: JwtService,
    private configService: ConfigService,
    private prisma: PrismaService,
    private mailService: MailService,
  ) {}

  async validateUser(email: string, pass: string): Promise<any> {
    const user = await this.userService.findOneByEmail(
      email.toLowerCase().trim(),
    );
    if (!user) {
      throw new UnauthorizedException('error.auth.invalid_credentials');
    }

    const isMatch = await bcrypt.compare(pass, user.password);
    if (!isMatch) {
      throw new UnauthorizedException('error.auth.invalid_credentials');
    }

    if (user.status !== 'active') {
      throw new UnauthorizedException('error.auth.account_deactivated');
    }

    const result = Object.fromEntries(
      Object.entries(user).filter(([key]) => key !== 'password'),
    );
    return result;
  }

  async login(user: any, request?: any) {
    if (!user.isActive) {
      throw new ForbiddenException({
        message: 'error.auth.account_inactive',
        code: 'ACCOUNT_INACTIVE',
      });
    }

    if (!user.isEmailVerified) {
      throw new ForbiddenException({
        message: 'error.auth.unverified_email',
        code: 'EMAIL_NOT_VERIFIED',
        email: user.email,
      });
    }

    const payload = {
      id: user.id,
      email: user.email,
      role: user.role,
      type: 'access',
    };
    const accessToken = this.jwtService.sign(payload);

    // Create a new session in DB
    const refreshTokenRecord = await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        hashedToken: '', // Placeholder
        userAgent: request?.headers?.['user-agent'] || null,
        ipAddress: request?.ip || null,
        expiresAt: BigInt(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
      },
    });

    const refreshToken = this.generateRefreshToken(
      user.id,
      refreshTokenRecord.id,
    );
    const hashedToken = await this.hashRefreshToken(refreshToken);

    // Update with real hashed token
    await this.prisma.refreshToken.update({
      where: { id: refreshTokenRecord.id },
      data: { hashedToken },
    });

    return {
      user: this.sanitizeUser(user),
      token: accessToken,
      refreshToken,
    };
  }

  async register(registrationData: any) {
    const { email, password, fullName } = registrationData;

    const systemConfig = await (this.prisma as any).systemConfig.findUnique({
      where: { id: 1 },
      select: { isRegistrationOpen: true },
    });
    if (systemConfig && !systemConfig.isRegistrationOpen) {
      throw new ForbiddenException(
        'New user registrations are currently disabled by the administrator.',
      );
    }

    if (!email || !password || !fullName) {
      throw new BadRequestException('error.auth.missing_fields');
    }

    if (password.length < 6) {
      throw new BadRequestException('error.auth.password_too_short');
    }

    const existing = await this.userService.findOneByEmail(
      email.toLowerCase().trim(),
    );
    if (existing) {
      throw new BadRequestException('error.auth.email_exists');
    }

    const verificationCode = crypto.randomInt(100000, 1000000).toString();
    const hashedVerification = await bcrypt.hash(verificationCode, 10);
    const verificationExpires = BigInt(Date.now() + 30 * 60 * 1000); // 30 mins

    const newUser = await this.userService.create({
      email: email.toLowerCase().trim(),
      password,
      fullName: fullName.trim(),
      isEmailVerified: false,
      emailVerificationToken: hashedVerification,
      emailVerificationExpires: verificationExpires,
    });

    // Send verification email via MailService
    await this.mailService.sendAccountVerificationCode(
      newUser.email,
      newUser.fullName,
      verificationCode,
    );

    return {
      message: 'success.auth.registered',
      email: newUser.email,
    };
  }

  async refresh(refreshToken: string, request?: any) {
    if (!refreshToken) {
      throw new BadRequestException('error.auth.refresh_required');
    }

    let decoded: any;
    try {
      decoded = this.jwtService.verify(refreshToken, {
        secret: this.getRefreshSecret(),
      });
    } catch {
      throw new UnauthorizedException('error.auth.invalid_refresh');
    }

    if (decoded.type !== 'refresh' || !decoded.sid) {
      throw new UnauthorizedException('error.auth.invalid_token_structure');
    }

    const session = await this.prisma.refreshToken.findUnique({
      where: { id: decoded.sid },
      include: { user: true },
    });

    if (!session || !session.user) {
      throw new UnauthorizedException('error.auth.session_expired_not_found');
    }

    if (session.expiresAt < BigInt(Date.now())) {
      await this.prisma.refreshToken.delete({ where: { id: session.id } });
      throw new UnauthorizedException('error.auth.session_expired');
    }

    const isValidRefresh = await this.compareRefreshToken(
      refreshToken,
      session.hashedToken,
    );
    if (!isValidRefresh) {
      // Possible token reuse attack - invalidate EVERY session for security
      await this.prisma.refreshToken.deleteMany({
        where: { userId: session.userId },
      });
      throw new UnauthorizedException('error.auth.token_theft');
    }

    if (!session.user.isActive || session.user.status !== 'active') {
      throw new UnauthorizedException('error.auth.account_inactive');
    }

    const payload = {
      id: session.user.id,
      email: session.user.email,
      role: session.user.role,
      type: 'access',
    };
    const newAccessToken = this.jwtService.sign(payload);

    // Rotate refresh token
    const newRefreshToken = this.generateRefreshToken(
      session.user.id,
      session.id,
    );
    const hashedRefresh = await this.hashRefreshToken(newRefreshToken);

    await this.prisma.refreshToken.update({
      where: { id: session.id },
      data: {
        hashedToken: hashedRefresh,
        userAgent: request?.headers?.['user-agent'] || session.userAgent,
        ipAddress: request?.ip || session.ipAddress,
        expiresAt: BigInt(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    return {
      user: this.sanitizeUser(session.user),
      token: newAccessToken,
      refreshToken: newRefreshToken,
    };
  }

  async verifyEmail(email: string, token: string) {
    const user = await this.userService.findOneByEmail(
      email.toLowerCase().trim(),
    );
    if (!user) throw new BadRequestException('error.auth.invalid_verification');
    if (!user.isActive || user.status !== 'active') {
      throw new UnauthorizedException('error.auth.account_inactive');
    }
    if (user.isEmailVerified)
      throw new BadRequestException('error.auth.already_verified');

    const masterCode = this.getDevelopmentMasterCode();
    const isMasterCode = masterCode && token === masterCode;

    if (!isMasterCode) {
      // Logic for verification code verification (if implemented)
      // Original code skip this if master mode.
      if (
        !user.emailVerificationExpires ||
        Number(user.emailVerificationExpires) < Date.now()
      ) {
        throw new BadRequestException('error.auth.verification_expired');
      }

      const isValid = user.emailVerificationToken
        ? await bcrypt.compare(token, user.emailVerificationToken)
        : false;
      if (!isValid)
        throw new BadRequestException('error.auth.invalid_verification');
    }

    // Update user to verified
    const updatedUser = await this.userService.update(user.id, {
      isEmailVerified: true,
      emailVerificationToken: null,
      emailVerificationExpires: null,
    });

    const payload = {
      id: updatedUser.id,
      email: updatedUser.email,
      role: updatedUser.role,
      type: 'access',
    };
    const accessToken = this.jwtService.sign(payload);

    // Create new session upon verification
    const refreshTokenRecord = await this.prisma.refreshToken.create({
      data: {
        userId: updatedUser.id,
        hashedToken: '',
        expiresAt: BigInt(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    const refreshToken = this.generateRefreshToken(
      updatedUser.id,
      refreshTokenRecord.id,
    );
    const hashedRefresh = await this.hashRefreshToken(refreshToken);
    await this.prisma.refreshToken.update({
      where: { id: refreshTokenRecord.id },
      data: { hashedToken: hashedRefresh },
    });

    return {
      message: 'success.auth.verified',
      user: this.sanitizeUser(updatedUser),
      token: accessToken,
      refreshToken,
    };
  }

  async forgotPassword(email: string) {
    if (!email) throw new BadRequestException('error.auth.email_required');

    const user = await this.userService.findOneByEmail(
      email.toLowerCase().trim(),
    );
    if (!user || !user.isActive || user.status !== 'active') {
      // Don't reveal if user exists
      return {
        message: 'message.auth.reset_code_masked',
      };
    }

    const resetToken = crypto.randomInt(100000, 1000000).toString();
    const resetExpires = Date.now() + 15 * 60 * 1000; // 15 mins
    const hashedToken = await bcrypt.hash(resetToken, 10);

    await this.userService.update(user.id, {
      resetPasswordToken: hashedToken,
      resetPasswordExpires: BigInt(resetExpires),
    });

    await this.mailService.sendForgotPasswordCode(
      user.email,
      user.fullName,
      resetToken,
    );

    return {
      message: 'message.auth.reset_code_masked',
    };
  }

  async resetPassword(data: any) {
    const { email, resetToken, newPassword } = data;
    if (!email || !resetToken || !newPassword) {
      throw new BadRequestException('error.auth.current_new_password_required');
    }

    if (newPassword.length < 6) {
      throw new BadRequestException(
        'New password must be at least 6 characters! 🔑',
      );
    }

    const user = await this.userService.findOneByEmail(
      email.toLowerCase().trim(),
    );
    if (!user || !user.resetPasswordToken) {
      throw new BadRequestException('error.auth.invalid_reset_request');
    }

    if (
      user.resetPasswordExpires &&
      Number(user.resetPasswordExpires) < Date.now()
    ) {
      await this.userService.update(user.id, {
        resetPasswordToken: null,
        resetPasswordExpires: null,
      });
      throw new BadRequestException('error.auth.reset_expired');
    }

    const masterCode = this.getDevelopmentMasterCode();
    const isMasterCode = masterCode && resetToken === masterCode;

    if (!isMasterCode) {
      const isValidToken = await bcrypt.compare(
        resetToken,
        user.resetPasswordToken,
      );
      if (!isValidToken) {
        throw new BadRequestException('error.auth.invalid_reset_code');
      }
    }

    // Update password (hashing handled in UserService) and revoke all active sessions
    await this.userService.update(user.id, {
      password: newPassword,
      resetPasswordToken: null,
      resetPasswordExpires: null,
    });
    await this.prisma.refreshToken.deleteMany({ where: { userId: user.id } });

    return { message: 'success.auth.password_reset' };
  }

  async changePassword(userId: number, data: any) {
    const { currentPassword, newPassword } = data;
    if (!currentPassword || !newPassword) {
      throw new BadRequestException('error.auth.current_new_password_required');
    }

    if (newPassword.length < 6) {
      throw new BadRequestException(
        'New password must be at least 6 characters! 🔑',
      );
    }

    const user = await this.userService.findOneById(userId);
    if (!user) throw new NotFoundException('error.auth.user_not_found');

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      throw new BadRequestException('error.auth.wrong_current_password');
    }

    await this.userService.update(userId, {
      password: newPassword,
    });

    // Invalidate ALL sessions on password change for security
    await this.prisma.refreshToken.deleteMany({ where: { userId } });

    // Send security notification email
    await this.mailService.sendPasswordChangedNotification(
      user.email,
      user.fullName,
    );

    return { message: 'success.auth.password_changed' };
  }

  async resendVerification(email: string) {
    if (!email) throw new BadRequestException('error.auth.email_required');

    const user = await this.userService.findOneByEmail(
      email.toLowerCase().trim(),
    );
    if (!user || !user.isActive || user.status !== 'active') {
      return {
        message: 'success.auth.resend_verification',
      };
    }

    if (user.isEmailVerified) {
      throw new BadRequestException('error.auth.already_verified');
    }

    const verificationCode = crypto.randomInt(100000, 1000000).toString();
    const hashedVerification = await bcrypt.hash(verificationCode, 10);
    const verificationExpires = BigInt(Date.now() + 30 * 60 * 1000);

    await this.userService.update(user.id, {
      emailVerificationToken: hashedVerification,
      emailVerificationExpires: verificationExpires,
    });

    await this.mailService.sendAccountVerificationCode(
      user.email,
      user.fullName,
      verificationCode,
    );

    return {
      message: 'success.auth.resend_verification',
    };
  }

  async updateProfile(userId: number, data: any) {
    const { fullName, avatar, profile } = data;
    const updateData: any = {};

    if (fullName !== undefined) {
      const normalizedFullName = fullName.trim();
      if (normalizedFullName.length < 2) throw new BadRequestException('error.auth.invalid_full_name');
      updateData.fullName = normalizedFullName;
    }
    if (avatar !== undefined) updateData.avatar = avatar;

    if (profile !== undefined) {
      const currentUser = await this.userService.findOneById(userId);
      if (!currentUser) throw new NotFoundException('error.auth.user_not_found');
      const currentSettings = currentUser.settings && typeof currentUser.settings === 'object'
        ? currentUser.settings as Record<string, unknown>
        : {};
      const currentProfile = currentSettings.profile && typeof currentSettings.profile === 'object'
        ? currentSettings.profile as Record<string, unknown>
        : {};
      updateData.settings = {
        ...currentSettings,
        profile: { ...currentProfile, ...profile },
      };
    }

    if (Object.keys(updateData).length === 0) {
      throw new BadRequestException('error.auth.nothing_to_update');
    }

    const updatedUser = await this.userService.update(userId, updateData);
    if (!updatedUser) throw new NotFoundException('error.auth.user_not_found');

    return {
      user: this.sanitizeUser(updatedUser),
      message: 'success.auth.profile_updated',
    };
  }

  async logout(userId: number, currentToken?: string) {
    if (currentToken) {
      // Logout from specific device
      try {
        const decoded = this.jwtService.verify<{ sid?: unknown; id?: unknown }>(
          currentToken,
          { secret: this.getRefreshSecret() },
        );
        if (
          typeof decoded?.sid === 'number' &&
          Number.isInteger(decoded.sid) &&
          decoded.sid > 0
        ) {
          await this.prisma.refreshToken.deleteMany({
            where: { id: decoded.sid, userId },
          });
        }
      } catch {
        // Fallback: try decoding sid safely only if it is a positive integer
        const decoded: any = this.jwtService.decode(currentToken);
        if (
          typeof decoded?.sid === 'number' &&
          Number.isInteger(decoded.sid) &&
          decoded.sid > 0
        ) {
          await this.prisma.refreshToken.deleteMany({
            where: { id: decoded.sid, userId },
          });
        }
      }
    } else {
      // Logout from ALL devices
      await this.prisma.refreshToken.deleteMany({ where: { userId } });
    }
    return { message: 'success.auth.logged_out' };
  }

  private getRefreshSecret(): string {
    const refreshSecret = this.configService.get<string>('JWT_REFRESH_SECRET');
    if (refreshSecret && refreshSecret.length >= 32) {
      return refreshSecret;
    }
    const baseSecret = this.configService.get<string>('JWT_SECRET') || '';
    return crypto
      .createHash('sha256')
      .update(`${baseSecret}:lexinote:refresh`)
      .digest('hex');
  }

  private hashRefreshTokenInput(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  private async hashRefreshToken(token: string): Promise<string> {
    return bcrypt.hash(this.hashRefreshTokenInput(token), 10);
  }

  private async compareRefreshToken(
    token: string,
    hashedToken: string,
  ): Promise<boolean> {
    return bcrypt.compare(this.hashRefreshTokenInput(token), hashedToken);
  }

  private generateRefreshToken(userId: number, sessionId: number) {
    return this.jwtService.sign(
      {
        id: userId,
        sid: sessionId,
        type: 'refresh',
        jti: crypto.randomUUID(),
      },
      {
        secret: this.getRefreshSecret(),
        expiresIn: '7d',
      },
    );
  }

  private getDevelopmentMasterCode(): string | undefined {
    const environment =
      this.configService.get<string>('NODE_ENV') || 'production';
    if (environment === 'production') return undefined;
    return this.configService.get<string>('MASTER_VERIFY_CODE');
  }

  private sanitizeUser(user: any) {
    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      avatar: user.avatar,
      isEmailVerified: user.isEmailVerified,
      role: user.role,
      isActive: user.isActive,
      createdAt: user.createdAt ? Number(user.createdAt) : undefined,
      settings: user.settings,
    };
  }
}
