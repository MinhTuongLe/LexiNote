import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Query,
  ParseIntPipe,
  Res,
  Req,
} from '@nestjs/common';
import { FastifyReply } from 'fastify';
import { ManagementService } from './management.service';
import { JwtAuthGuard } from '../../client/auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '@prisma/client';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { toCsv } from '../../common/export/csv.util';
import { ExportUsersQueryDto } from './dto/export-users-query.dto';
import { BanUserDto } from './dto/ban-user.dto';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UpdateUserRoleDto } from './dto/update-user-role.dto';
import { UserListQueryDto } from './dto/user-list-query.dto';

type AdminRequest = {
  user?: { id?: number; userId?: number; email?: string };
  ip?: string;
};

@ApiTags('Dashboard Management')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@Controller('management')
export class ManagementController {
  constructor(private readonly managementService: ManagementService) {}

  private extractActor(req?: AdminRequest) {
    if (!req?.user) return undefined;
    return {
      id: req.user.id ?? req.user.userId,
      email: req.user.email,
      ipAddress: req.ip,
    };
  }

  @Get('users')
  @ApiOperation({ summary: 'Get all users with pagination and search' })
  async getUsers(@Query() query: UserListQueryDto) {
    return this.managementService.getAllUsers(
      query.page,
      query.limit,
      query.search,
      query.isActive,
      {
        role: query.role,
        status: query.status,
        isEmailVerified: query.isEmailVerified,
        sortBy: query.sortBy,
        sortOrder: query.sortOrder,
      },
    );
  }

  @Get('users/export')
  @ApiOperation({ summary: 'Export users and learning statistics' })
  async exportUsers(
    @Query() query: ExportUsersQueryDto,
    @Res({ passthrough: true }) response: FastifyReply,
  ) {
    const users = await this.managementService.exportUsers(
      query.isActive,
      query.role,
      query.search,
      {
        status: query.status,
        isEmailVerified: query.isEmailVerified,
      },
    );
    response.header('Content-Type', 'text/csv; charset=utf-8');
    response.header(
      'Content-Disposition',
      `attachment; filename="lexinote_export_users_${Date.now()}.csv"`,
    );
    return toCsv(
      [
        'id',
        'email',
        'fullName',
        'role',
        'isActive',
        'isEmailVerified',
        'createdAt',
        'wordCount',
        'reviewsCount',
      ],
      users,
    );
  }

  @Post('users')
  @ApiOperation({ summary: 'Create new user' })
  async createUser(@Body() body: CreateUserDto, @Req() req: AdminRequest) {
    return this.managementService.createUser(body, this.extractActor(req));
  }

  @Post('users/:id/ban')
  @ApiOperation({ summary: 'Ban a user and revoke all active sessions' })
  async banUser(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: BanUserDto,
    @Req() req: AdminRequest,
  ) {
    return this.managementService.banUser(
      id,
      body.reason,
      this.extractActor(req),
    );
  }

  @Post('users/:id/unban')
  @ApiOperation({ summary: 'Unban a user and restore account access' })
  async unbanUser(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AdminRequest,
  ) {
    return this.managementService.unbanUser(id, this.extractActor(req));
  }

  @Post('users/:id/reset-srs')
  @ApiOperation({ summary: 'Reset all SRS progress for a user' })
  async resetUserSrs(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AdminRequest,
  ) {
    const actorId = req.user?.id ?? req.user?.userId;
    return this.managementService.resetUserSrs(
      id,
      actorId,
      req.user?.email,
      req.ip,
    );
  }

  @Post('users/:id/reset-password')
  @ApiOperation({
    summary: 'Generate a temporary user password and revoke active sessions',
  })
  async resetPassword(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AdminRequest,
  ) {
    return this.managementService.resetPassword(id, this.extractActor(req));
  }

  @Get('users/:id')
  @ApiOperation({ summary: 'Get user details' })
  async getUser(@Param('id', ParseIntPipe) id: number) {
    return this.managementService.findOne(id);
  }

  @Get('users/:id/details')
  @ApiOperation({
    summary: 'Get full user details including owned words and SRS progress',
  })
  async getUserDetails(@Param('id', ParseIntPipe) id: number) {
    return this.managementService.getUserDetails(id);
  }

  @Patch('users/:id')
  @ApiOperation({ summary: 'Update user data' })
  async updateUser(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateUserDto,
    @Req() req: AdminRequest,
  ) {
    return this.managementService.update(id, body, this.extractActor(req));
  }

  @Post('users/:id/toggle-status')
  @ApiOperation({ summary: 'Toggle user active/inactive status' })
  async toggleStatus(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AdminRequest,
  ) {
    return this.managementService.toggleStatus(id, this.extractActor(req));
  }

  @Post('users/:id/toggle-verify')
  @ApiOperation({ summary: 'Toggle user email verification status' })
  async toggleVerify(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AdminRequest,
  ) {
    return this.managementService.toggleEmailVerified(
      id,
      this.extractActor(req),
    );
  }

  @Delete('users/:id')
  @ApiOperation({ summary: 'Delete user account and related records' })
  async deleteUser(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AdminRequest,
  ) {
    return this.managementService.deleteUser(id, this.extractActor(req));
  }

  @Get('users/:id/sessions')
  @ApiOperation({ summary: 'Get active login sessions for user' })
  async getUserSessions(@Param('id', ParseIntPipe) id: number) {
    return this.managementService.getUserSessions(id);
  }

  @Delete('users/:id/sessions')
  @ApiOperation({ summary: 'Revoke all sessions for user (Force logout)' })
  async revokeAllUserSessions(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AdminRequest,
  ) {
    return this.managementService.revokeAllUserSessions(
      id,
      this.extractActor(req),
    );
  }

  @Delete('users/sessions/:sessionId')
  @ApiOperation({ summary: 'Revoke specific refresh token session' })
  async revokeSession(
    @Param('sessionId', ParseIntPipe) sessionId: number,
    @Req() req: AdminRequest,
  ) {
    return this.managementService.revokeSession(
      sessionId,
      this.extractActor(req),
    );
  }

  @Patch('users/:id/role')
  @ApiOperation({ summary: 'Update user role (ADMIN or MEMBER)' })
  async updateUserRole(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateUserRoleDto,
    @Req() req: AdminRequest,
  ) {
    return this.managementService.updateUserRole(
      id,
      body.role,
      this.extractActor(req),
    );
  }

  @Get('mail-preview')
  @ApiOperation({ summary: 'Get rendered HTML preview of email templates' })
  getMailPreview(
    @Query('type') type?: string,
    @Query('fullName') fullName?: string,
    @Query('code') code?: string,
  ) {
    return this.managementService.getMailPreview(
      type || 'admin_reset',
      fullName,
      code,
    );
  }
}
