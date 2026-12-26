import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { AuthService } from './auth.service';
import { UserService } from '../user/user.service';
import { PrismaService } from '../../prisma/prisma.service';
import { MailService } from '../../common/mail/mail.service';

describe('AuthService', () => {
  let service: AuthService;
  const userService = {
    findOneByEmail: jest.fn(),
    findOneById: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  };
  const jwtService = {
    sign: jest.fn(),
    verify: jest.fn(),
    decode: jest.fn(),
  };
  const configService = {
    get: jest.fn((key: string) =>
      key === 'JWT_REFRESH_SECRET' ? 'test-refresh-secret' : 'test-secret',
    ),
  };
  const prisma = {
    systemConfig: {
      findUnique: jest.fn(),
    },
    refreshToken: {
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
    },
    $transaction: jest.fn((cb: (tx: unknown) => Promise<unknown>) =>
      cb(prisma),
    ),
  };
  const mailService = {
    sendAccountVerificationCode: jest.fn(),
    sendEmailChangeVerificationCode: jest.fn(),
    sendForgotPasswordCode: jest.fn(),
    sendPasswordChangedNotification: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UserService, useValue: userService },
        { provide: JwtService, useValue: jwtService },
        { provide: ConfigService, useValue: configService },
        { provide: PrismaService, useValue: prisma },
        { provide: MailService, useValue: mailService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('validates active user credentials and strips password hash', async () => {
    const hashedPassword = await bcrypt.hash('secret123', 4);
    userService.findOneByEmail.mockResolvedValue({
      id: 1,
      email: 'alice@example.com',
      password: hashedPassword,
      fullName: 'Alice',
      status: 'active',
      isActive: true,
    });

    const result = await service.validateUser(
      ' Alice@Example.com ',
      'secret123',
    );
    expect(userService.findOneByEmail).toHaveBeenCalledWith(
      'alice@example.com',
    );
    expect(result).toEqual(
      expect.objectContaining({ id: 1, email: 'alice@example.com' }),
    );
    expect(result).not.toHaveProperty('password');
  });

  it('rejects wrong password or deactivated account in validateUser', async () => {
    const hashedPassword = await bcrypt.hash('secret123', 4);
    userService.findOneByEmail.mockResolvedValueOnce({
      id: 1,
      email: 'alice@example.com',
      password: hashedPassword,
      status: 'active',
    });
    await expect(
      service.validateUser('alice@example.com', 'wrong'),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    userService.findOneByEmail.mockResolvedValueOnce({
      id: 1,
      email: 'alice@example.com',
      password: hashedPassword,
      status: 'banned',
    });
    await expect(
      service.validateUser('alice@example.com', 'secret123'),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('blocks login for inactive or unverified accounts and creates session on valid login', async () => {
    await expect(
      service.login({ id: 1, isActive: false, isEmailVerified: true }),
    ).rejects.toBeInstanceOf(ForbiddenException);

    await expect(
      service.login({
        id: 1,
        email: 'a@b.com',
        isActive: true,
        isEmailVerified: false,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);

    jwtService.sign
      .mockReturnValueOnce('access-jwt')
      .mockReturnValueOnce('refresh-jwt');
    prisma.refreshToken.create.mockResolvedValue({ id: 42 });
    prisma.refreshToken.update.mockResolvedValue({ id: 42 });

    const res = await service.login(
      {
        id: 1,
        email: 'a@b.com',
        fullName: 'Alice',
        role: 'MEMBER',
        isActive: true,
        isEmailVerified: true,
      },
      { headers: { 'user-agent': 'Jest' }, ip: '127.0.0.1' },
    );

    expect(res.token).toBe('access-jwt');
    expect(res.refreshToken).toBe('refresh-jwt');
    expect(prisma.refreshToken.create).toHaveBeenCalledTimes(1);
    expect(prisma.refreshToken.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 42 } }),
    );
  });

  it('blocks registration when administrator closed registrations or password is too short', async () => {
    prisma.systemConfig.findUnique.mockResolvedValueOnce({
      isRegistrationOpen: false,
    });
    await expect(
      service.register({
        email: 'new@example.com',
        password: 'password123',
        fullName: 'New User',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);

    prisma.systemConfig.findUnique.mockResolvedValueOnce({
      isRegistrationOpen: true,
    });
    await expect(
      service.register({
        email: 'new@example.com',
        password: '123',
        fullName: 'New User',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('detects refresh token reuse and revokes all user sessions', async () => {
    jwtService.verify.mockReturnValue({ type: 'refresh', sid: 99, id: 7 });
    prisma.refreshToken.findUnique.mockResolvedValue({
      id: 99,
      userId: 7,
      hashedToken: 'different-stored-hash',
      expiresAt: BigInt(Date.now() + 60_000),
      user: {
        id: 7,
        email: 'admin@example.com',
        role: 'ADMIN',
        isActive: true,
        status: 'active',
      },
    });

    await expect(service.refresh('stolen-refresh-token')).rejects.toThrow(
      'error.auth.token_theft',
    );
    expect(prisma.refreshToken.deleteMany).toHaveBeenCalledWith({
      where: { userId: 7 },
    });
  });

  it('lists active sessions and marks current session based on verified refresh token', async () => {
    jwtService.verify.mockReturnValue({ type: 'refresh', sid: 12, id: 1 });
    prisma.refreshToken.findMany.mockResolvedValue([
      {
        id: 12,
        userAgent: 'Chrome/130',
        ipAddress: '127.0.0.1',
        createdAt: BigInt(1700000000000),
        expiresAt: BigInt(1800000000000),
      },
      {
        id: 15,
        userAgent: 'Safari/17',
        ipAddress: '10.0.0.5',
        createdAt: BigInt(1700000100000),
        expiresAt: BigInt(1800000100000),
      },
    ]);

    const sessions = await service.getMySessions(1, 'valid-refresh-token');

    expect(sessions).toEqual([
      expect.objectContaining({ id: 12, isCurrent: true }),
      expect.objectContaining({ id: 15, isCurrent: false }),
    ]);
  });

  it('revokes a single session or throws NotFoundException when missing', async () => {
    prisma.refreshToken.deleteMany.mockResolvedValueOnce({ count: 1 });
    const res = await service.revokeSession(1, 15);
    expect(res).toEqual({
      success: true,
      message: 'success.auth.session_revoked',
    });

    prisma.refreshToken.deleteMany.mockResolvedValueOnce({ count: 0 });
    await expect(service.revokeSession(1, 999)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('revokes all other sessions while preserving the current verified session', async () => {
    jwtService.verify.mockReturnValue({ type: 'refresh', sid: 12, id: 1 });
    prisma.refreshToken.deleteMany.mockResolvedValue({ count: 2 });

    const res = await service.revokeOtherSessions(1, 'current-refresh-token');

    expect(prisma.refreshToken.deleteMany).toHaveBeenCalledWith({
      where: { userId: 1, id: { not: 12 } },
    });
    expect(res).toEqual({
      success: true,
      revokedCount: 2,
      keptCurrentSession: true,
      message: 'success.auth.other_sessions_revoked',
    });
  });

  it('requests and confirms email change with OTP verification and revokes other sessions', async () => {
    const hashedPassword = await bcrypt.hash('secret123', 4);
    userService.findOneById.mockResolvedValueOnce({
      id: 1,
      email: 'old@example.com',
      password: hashedPassword,
      fullName: 'Alice',
      role: 'MEMBER',
    });
    userService.findOneByEmail.mockResolvedValueOnce(null);

    let savedToken = '';
    let savedExpires = BigInt(0);
    userService.update.mockImplementationOnce(
      async (
        _id: number,
        data: {
          emailVerificationToken: string;
          emailVerificationExpires: bigint;
        },
      ) => {
        savedToken = data.emailVerificationToken;
        savedExpires = data.emailVerificationExpires;
        return { id: 1 };
      },
    );

    const requestRes = await service.requestEmailChange(1, {
      newEmail: 'New@Example.com',
      currentPassword: 'secret123',
    });

    expect(requestRes).toEqual({
      message: 'success.auth.email_change_requested',
      pendingEmail: 'new@example.com',
    });
    expect(mailService.sendEmailChangeVerificationCode).toHaveBeenCalledWith(
      'new@example.com',
      'Alice',
      expect.stringMatching(/^\d{6}$/),
    );
    const sentCode = mailService.sendEmailChangeVerificationCode.mock
      .calls[0][2] as string;

    // Confirm with valid OTP
    userService.findOneById.mockResolvedValueOnce({
      id: 1,
      email: 'old@example.com',
      fullName: 'Alice',
      role: 'MEMBER',
      emailVerificationToken: savedToken,
      emailVerificationExpires: savedExpires,
    });
    userService.findOneByEmail.mockResolvedValueOnce(null);
    userService.update.mockResolvedValueOnce({
      id: 1,
      email: 'new@example.com',
      fullName: 'Alice',
      avatar: '🐰',
      isEmailVerified: true,
      role: 'MEMBER',
      isActive: true,
      createdAt: BigInt(1700000000000),
      settings: {},
    });
    jwtService.verify.mockReturnValue({ type: 'refresh', sid: 21, id: 1 });
    jwtService.sign.mockReturnValue('fresh-access-jwt');
    prisma.refreshToken.deleteMany.mockResolvedValue({ count: 1 });

    const confirmRes = await service.confirmEmailChange(1, {
      newEmail: 'new@example.com',
      token: sentCode,
      refreshToken: 'current-refresh-token',
    });

    expect(confirmRes.token).toBe('fresh-access-jwt');
    expect(confirmRes.user.email).toBe('new@example.com');
    expect(prisma.refreshToken.deleteMany).toHaveBeenCalledWith({
      where: { userId: 1, id: { not: 21 } },
    });
  });

  it('rejects email change request when password is wrong or target email is already taken', async () => {
    const hashedPassword = await bcrypt.hash('secret123', 4);
    userService.findOneById.mockResolvedValueOnce({
      id: 1,
      email: 'old@example.com',
      password: hashedPassword,
      fullName: 'Alice',
    });

    await expect(
      service.requestEmailChange(1, {
        newEmail: 'new@example.com',
        currentPassword: 'wrong',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    userService.findOneById.mockResolvedValueOnce({
      id: 1,
      email: 'old@example.com',
      password: hashedPassword,
      fullName: 'Alice',
    });
    userService.findOneByEmail.mockResolvedValueOnce({
      id: 2,
      email: 'taken@example.com',
    });

    await expect(
      service.requestEmailChange(1, {
        newEmail: 'taken@example.com',
        currentPassword: 'secret123',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
