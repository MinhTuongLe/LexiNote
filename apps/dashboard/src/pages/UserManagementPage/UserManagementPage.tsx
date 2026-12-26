import React, { useState } from 'react';
import { useSelector } from 'react-redux';
import type { RootState } from '@/store';
import {
  Search,
  Eye,
  Download,
  Plus,
  Trash2,
  Edit2,
  BadgeCheck,
  Key,
  Mail,
  Ban,
  Unlock,
  CheckSquare,
  Square,
} from 'lucide-react';
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { UserTableSkeleton } from '@/components/ui/skeletons';
import {
  useUsers,
  type DashboardUserItem,
  type UserRoleFilter,
  type UserSortOption,
  type UserStatusFilter,
  type UserVerifiedFilter,
} from './useUsers';
import ConfirmModal from '@/components/ui/ConfirmModal';
import { useToast } from '@/components/ui/Toast';
import { downloadTextFile } from '@/utils/export';
import { getErrorMessage } from '@/utils/errors';
import { UserDetailModal } from './UserDetailModal';
import { UserFormModal } from './UserFormModal';
import { BanUserModal } from './BanUserModal';
import { useNavigate } from 'react-router-dom';
import { useLazyExportUsersQuery, useResetUserPasswordMutation } from '@/store/api/usersApi';
import Tooltip from '@/components/ui/Tooltip';
import PageHeader from '@/components/common/PageHeader';
import Pagination from '@/components/common/Pagination';
import StatusBadge from '@/components/common/StatusBadge';
import UserRoleBadge from '@/components/common/UserRoleBadge';
import { EmailPreviewModal } from '@/components/common/EmailPreviewModal';

const UserManagementPage: React.FC = () => {
  const navigate = useNavigate();
  const currentAdminId = useSelector((state: RootState) => state.auth.user?.id);
  const {
    users,
    isLoading,
    isError,
    error,
    refetch,
    isUpdatingRole,
    search,
    debouncedSearch,
    setSearch,
    page,
    setPage,
    limit,
    setLimit,
    status,
    setStatus,
    role,
    setRole,
    verified,
    setVerified,
    sortOption,
    setSortOption,
    totalPages,
    totalUsers,
    handleToggleStatus,
    handleToggleVerify,
    handleCreateUser,
    handleUpdateUser,
    handleDeleteUser,
    handleUpdateRole,
    handleBanUser,
    handleUnbanUser,
    formatDate,
  } = useUsers();

  const { toast } = useToast();
  const [exportUsers, { isFetching: isExporting }] = useLazyExportUsersQuery();
  const [brokenAvatarIds, setBrokenAvatarIds] = useState<number[]>([]);

  const [selectedUserIds, setSelectedUserIds] = useState<number[]>([]);
  const [bulkAction, setBulkAction] = useState<'verify' | 'delete' | null>(null);
  const [isBulkRunning, setIsBulkRunning] = useState(false);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [inspectUserId, setInspectUserId] = useState<number | null>(null);
  const [selectedUser, setSelectedUser] = useState<DashboardUserItem | null>(null);

  const [roleConfirmUser, setRoleConfirmUser] = useState<DashboardUserItem | null>(null);
  const [resetConfirmUser, setResetConfirmUser] = useState<DashboardUserItem | null>(null);
  const [banConfirmUser, setBanConfirmUser] = useState<DashboardUserItem | null>(null);
  const [unbanConfirmUser, setUnbanConfirmUser] = useState<DashboardUserItem | null>(null);

  const [resetPassword, { isLoading: isResettingPassword }] = useResetUserPasswordMutation();
  const [isActionLoading, setIsActionLoading] = useState(false);

  const selectableUsers = users.filter((u) => u.id !== currentAdminId);
  const allSelectableSelected =
    selectableUsers.length > 0 && selectableUsers.every((u) => selectedUserIds.includes(u.id));

  const toggleSelectUser = (id: number) => {
    if (id === currentAdminId) return;
    setSelectedUserIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleSelectAll = () => {
    if (allSelectableSelected) {
      setSelectedUserIds([]);
    } else {
      setSelectedUserIds(selectableUsers.map((u) => u.id));
    }
  };

  const handleConfirmBulkAction = async () => {
    if (!bulkAction || selectedUserIds.length === 0) return;
    setIsBulkRunning(true);
    let succeeded = 0;
    let skipped = 0;
    let failed = 0;
    try {
      for (const id of selectedUserIds) {
        if (id === currentAdminId) continue;
        try {
          if (bulkAction === 'delete') {
            await handleDeleteUser(id);
            succeeded += 1;
          } else if (bulkAction === 'verify') {
            const target = users.find((u) => u.id === id);
            if (target && !target.isEmailVerified) {
              await handleToggleVerify(id);
              succeeded += 1;
            } else {
              skipped += 1;
            }
          }
        } catch {
          failed += 1;
        }
      }
      setSelectedUserIds([]);
      setBulkAction(null);
      const skippedText = skipped > 0 ? `, ${skipped} already verified` : '';
      if (failed > 0) {
        toast.info('Bulk Action Completed with Warnings', `${succeeded} succeeded, ${failed} failed${skippedText}.`);
      } else if (succeeded === 0 && skipped > 0) {
        toast.info('No Changes Needed', `All ${skipped} selected user(s) were already verified.`);
      } else {
        toast.success('Bulk Action Complete', `Processed ${succeeded} selected user account(s)${skippedText}.`);
      }
    } finally {
      setIsBulkRunning(false);
    }
  };

  const handleConfirmResetPassword = async () => {
    if (!resetConfirmUser) return;
    try {
      await resetPassword(resetConfirmUser.id).unwrap();
      toast.success(
        'Password Reset',
        `A temporary password for ${resetConfirmUser.fullName} was emailed and all active sessions were revoked.`
      );
      setResetConfirmUser(null);
    } catch (err: unknown) {
      toast.error('Reset Failed', getErrorMessage(err, 'Could not reset user password.'));
      return false;
    }
  };

  const onToggleRole = (user: DashboardUserItem) => {
    if (user.id === currentAdminId) {
      toast.error('Self-Protection', 'You cannot change the role of your own admin account.');
      return;
    }
    setRoleConfirmUser(user);
  };

  const handleConfirmRoleChange = async () => {
    if (!roleConfirmUser) return;
    const targetRole = roleConfirmUser.role === 'ADMIN' ? 'MEMBER' : 'ADMIN';
    try {
      await handleUpdateRole(roleConfirmUser.id, targetRole);
      toast.success('Role Updated', `${roleConfirmUser.fullName} is now a ${targetRole}.`);
      setRoleConfirmUser(null);
    } catch (err: unknown) {
      toast.error('Action Failed', getErrorMessage(err, 'Could not update user role.'));
      return false;
    }
  };

  const handleAddSubmit = async (data: { fullName: string; email?: string; password?: string; role?: 'ADMIN' | 'MEMBER' }) => {
    setIsActionLoading(true);
    try {
      await handleCreateUser({
        fullName: data.fullName,
        email: data.email || '',
        password: data.password,
        role: data.role,
      });
      toast.success('Account Created', `Created account for ${data.fullName} as ${data.role || 'MEMBER'}.`);
    } catch (err: unknown) {
      toast.error('Creation Failed', getErrorMessage(err, 'Could not create new user account.'));
      throw err;
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleEditSubmit = async (data: { fullName: string; email?: string }) => {
    if (!selectedUser) return;
    setIsActionLoading(true);
    try {
      await handleUpdateUser(selectedUser.id, {
        fullName: data.fullName,
        ...(data.email ? { email: data.email } : {}),
      });
      toast.success('Profile Updated', 'User information saved.');
    } catch (err: unknown) {
      toast.error('Update Failed', getErrorMessage(err, 'Could not update user information.'));
      throw err;
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleBanConfirm = async (reason: string) => {
    if (!banConfirmUser) return;
    setIsActionLoading(true);
    try {
      await handleBanUser(banConfirmUser.id, reason);
      toast.success('Account Banned', `${banConfirmUser.fullName} has been suspended.`);
      setBanConfirmUser(null);
    } catch (err: unknown) {
      toast.error('Ban Failed', getErrorMessage(err, 'Could not suspend user account.'));
      throw err;
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleUnbanConfirm = async () => {
    if (!unbanConfirmUser) return;
    setIsActionLoading(true);
    try {
      await handleUnbanUser(unbanConfirmUser.id);
      toast.success('Account Restored', `${unbanConfirmUser.fullName} is now active.`);
      setUnbanConfirmUser(null);
    } catch (err: unknown) {
      toast.error('Unban Failed', getErrorMessage(err, 'Could not restore user account.'));
      return false;
    } finally {
      setIsActionLoading(false);
    }
  };

  const onDeleteMember = async () => {
    if (!selectedUser) return;
    setIsActionLoading(true);
    try {
      await handleDeleteUser(selectedUser.id);
      setSelectedUserIds((prev) => prev.filter((id) => id !== selectedUser.id));
      toast.success('User Purged', 'User record archived safely.');
      setIsDeleteModalOpen(false);
    } catch (err: unknown) {
      toast.error('Delete Failed', getErrorMessage(err, 'Security constraint prevented deletion.'));
      return false;
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleExport = async () => {
    try {
      const csv = await exportUsers({
        search: debouncedSearch || undefined,
        status: status === 'ALL' ? undefined : (status.toLowerCase() as 'active' | 'inactive' | 'banned'),
        isEmailVerified: verified === 'ALL' ? undefined : verified === 'VERIFIED',
        role: role === 'ALL' ? undefined : role,
      }).unwrap();
      downloadTextFile(csv, 'lexinote-users');
      toast.info('CSV Exported', 'Downloaded all users matching the current filters.');
    } catch (err: unknown) {
      toast.error('Export Failed', getErrorMessage(err, 'Could not download users export.'));
    }
  };

  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);
  const [previewType, setPreviewType] = useState<'verification' | 'forgot_password' | 'admin_reset'>('admin_reset');
  const [previewRecipientName, setPreviewRecipientName] = useState('Sample User');
  const [previewRecipientEmail, setPreviewRecipientEmail] = useState('user@example.com');
  const [previewCode, setPreviewCode] = useState('000000');

  const openMailPreview = (
    type: 'verification' | 'forgot_password' | 'admin_reset' = 'admin_reset',
    name = 'Sample User',
    email = 'user@example.com',
    code = '000000'
  ) => {
    setPreviewType(type);
    setPreviewRecipientName(name);
    setPreviewRecipientEmail(email);
    setPreviewCode(code);
    setIsPreviewModalOpen(true);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="User Management"
        description="Control access tiers, learner progress, and accounts."
        action={
          <>
            <Button
              variant="outline"
              size="sm"
              className="h-9 border-border/80 text-muted-foreground hover:text-foreground"
              onClick={() => openMailPreview('admin_reset')}
            >
              <Mail size={14} className="mr-1.5 text-primary" /> Preview Email
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-9 border-border/80 text-muted-foreground hover:text-foreground"
              onClick={handleExport}
              disabled={isExporting}
            >
              <Download size={14} className="mr-1.5" /> {isExporting ? 'Exporting...' : 'Export CSV'}
            </Button>
            <Button
              size="sm"
              className="h-9 font-medium shadow-xs"
              onClick={() => setIsAddModalOpen(true)}
            >
              <Plus size={16} className="mr-1.5" /> Add Member
            </Button>
          </>
        }
      />

      <UserFormModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSubmit={handleAddSubmit}
        isLoading={isActionLoading}
      />

      <UserFormModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        onSubmit={handleEditSubmit}
        user={selectedUser}
        isLoading={isActionLoading}
      />

      <BanUserModal
        isOpen={!!banConfirmUser}
        onClose={() => setBanConfirmUser(null)}
        onConfirm={handleBanConfirm}
        user={banConfirmUser}
        isLoading={isActionLoading}
      />

      <ConfirmModal
        isOpen={!!unbanConfirmUser}
        onClose={() => setUnbanConfirmUser(null)}
        onConfirm={handleUnbanConfirm}
        title="Restore Banned User Account"
        description={`Are you sure you want to unban ${unbanConfirmUser?.fullName || 'this user'}? Their access will be restored.`}
        confirmText="Restore Account"
        variant="primary"
        isLoading={isActionLoading}
      />

      <ConfirmModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={onDeleteMember}
        title="Confirm User Removal"
        description={`This action will archive and remove ${selectedUser?.fullName || 'the user'} and associated progress records.`}
        confirmText="Delete Account"
        variant="danger"
        isLoading={isActionLoading}
      />

      <ConfirmModal
        isOpen={bulkAction !== null}
        onClose={() => setBulkAction(null)}
        onConfirm={handleConfirmBulkAction}
        title={bulkAction === 'delete' ? `Delete ${selectedUserIds.length} Selected Users` : `Verify ${selectedUserIds.length} Selected Users`}
        description={
          bulkAction === 'delete'
            ? `Are you sure you want to archive and delete ${selectedUserIds.length} selected user account(s)?`
            : `Mark all unverified selected accounts (${selectedUserIds.length}) as email-verified?`
        }
        confirmText={bulkAction === 'delete' ? 'Delete Selected' : 'Verify Selected'}
        variant={bulkAction === 'delete' ? 'danger' : 'primary'}
        isLoading={isBulkRunning}
      />

      <Card className="border-border/60 bg-card shadow-xs overflow-hidden rounded-xl py-0 gap-0">
        {/* Search & Multi-Filter Toolbar */}
        <div className="p-4 border-b border-border/60 space-y-3 bg-muted/20">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={15} />
              <Input
                placeholder="Search by name or email..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setSelectedUserIds([]);
                }}
                className="pl-9 h-9 bg-background border-border/80 text-xs font-medium text-foreground focus-visible:ring-1 focus-visible:ring-primary"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-lg border border-border/80 p-0.5 bg-muted/30">
                {(['ALL', 'ACTIVE', 'INACTIVE', 'BANNED'] as UserStatusFilter[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      setStatus(st);
                      setSelectedUserIds([]);
                    }}
                    className={`text-xs font-medium px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                      status === st
                        ? 'bg-background text-foreground shadow-2xs font-semibold'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {st.charAt(0) + st.slice(1).toLowerCase()}
                  </button>
                ))}
              </div>

              <select
                aria-label="Filter by role"
                value={role}
                onChange={(e) => {
                  setRole(e.target.value as UserRoleFilter);
                  setSelectedUserIds([]);
                }}
                className="bg-background border border-border/80 rounded-lg h-9 px-2.5 text-xs font-medium text-foreground focus:outline-none"
              >
                <option value="ALL">All Roles</option>
                <option value="ADMIN">Admin</option>
                <option value="MEMBER">Member</option>
              </select>

              <select
                aria-label="Filter by email verification"
                value={verified}
                onChange={(e) => {
                  setVerified(e.target.value as UserVerifiedFilter);
                  setSelectedUserIds([]);
                }}
                className="bg-background border border-border/80 rounded-lg h-9 px-2.5 text-xs font-medium text-foreground focus:outline-none"
              >
                <option value="ALL">All Verification</option>
                <option value="VERIFIED">Verified</option>
                <option value="UNVERIFIED">Unverified</option>
              </select>

              <select
                aria-label="Sort users"
                value={sortOption}
                onChange={(e) => setSortOption(e.target.value as UserSortOption)}
                className="bg-background border border-border/80 rounded-lg h-9 px-2.5 text-xs font-medium text-foreground focus:outline-none"
              >
                <option value="createdAt:desc">Newest First</option>
                <option value="createdAt:asc">Oldest First</option>
                <option value="fullName:asc">Name (A-Z)</option>
                <option value="wordCount:desc">Most Words</option>
              </select>
            </div>
          </div>

          {selectedUserIds.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-primary/10 border border-primary/20 text-xs">
              <span className="font-semibold text-primary">
                {selectedUserIds.length} user(s) selected
              </span>
              <div className="flex items-center gap-2">
                <Button size="xs" variant="outline" onClick={() => setBulkAction('verify')}>
                  <BadgeCheck size={13} className="mr-1" /> Verify Email
                </Button>
                <Button size="xs" variant="destructive" onClick={() => setBulkAction('delete')}>
                  <Trash2 size={13} className="mr-1" /> Delete Selected
                </Button>
                <Button size="xs" variant="ghost" onClick={() => setSelectedUserIds([])}>
                  Clear
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Data Table */}
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/30">
              <TableRow className="border-border/60 hover:bg-transparent">
                <TableHead className="w-10 px-4 py-3.5">
                  <button
                    type="button"
                    aria-label="Select all users on page"
                    onClick={toggleSelectAll}
                    className="text-muted-foreground hover:text-primary cursor-pointer flex items-center"
                  >
                    {allSelectableSelected ? <CheckSquare size={16} className="text-primary" /> : <Square size={16} />}
                  </button>
                </TableHead>
                <TableHead className="px-4 py-3.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  User Identity
                </TableHead>
                <TableHead className="px-4 py-3.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Role
                </TableHead>
                <TableHead className="px-4 py-3.5 text-center text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Status
                </TableHead>
                <TableHead className="px-4 py-3.5 text-center text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Word Count
                </TableHead>
                <TableHead className="px-4 py-3.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Joined Date
                </TableHead>
                <TableHead className="px-6 py-3.5 text-right text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-border/60">
              {isLoading ? (
                <UserTableSkeleton rows={5} />
              ) : isError ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-36 text-center">
                    <div role="alert" className="flex flex-col items-center justify-center gap-2 text-xs">
                      <p className="font-semibold text-destructive">Failed to load users</p>
                      <p className="text-muted-foreground">
                        {getErrorMessage(error, 'Could not fetch user accounts from the server.')}
                      </p>
                      <Button size="xs" variant="outline" onClick={() => void refetch()}>
                        Retry
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ) : users.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-32 text-center text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    No matching users found.
                  </TableCell>
                </TableRow>
              ) : (
                users.map((user) => {
                  const isBanned = user.status === 'banned' || (!user.isActive && !!user.banReason);
                  const isSelf = user.id === currentAdminId;
                  const isSelected = selectedUserIds.includes(user.id);

                  return (
                    <TableRow key={user.id} className="hover:bg-muted/30 transition-colors group">
                      <TableCell className="px-4 py-3.5">
                        <button
                          type="button"
                          disabled={isSelf}
                          aria-label={`Select ${user.fullName}`}
                          onClick={() => toggleSelectUser(user.id)}
                          className={`flex items-center ${isSelf ? 'opacity-30 cursor-not-allowed' : 'text-muted-foreground hover:text-primary cursor-pointer'}`}
                        >
                          {isSelected ? <CheckSquare size={16} className="text-primary" /> : <Square size={16} />}
                        </button>
                      </TableCell>

                      <TableCell className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center font-bold text-primary text-xs shrink-0 overflow-hidden">
                            {user.avatar && !brokenAvatarIds.includes(user.id) ? (
                              /^(https?:\/\/|data:image\/|\/)/i.test(user.avatar) ? (
                                <img
                                  src={user.avatar}
                                  alt={user.fullName}
                                  onError={() =>
                                    setBrokenAvatarIds((prev) => (prev.includes(user.id) ? prev : [...prev, user.id]))
                                  }
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <span className="text-base">{user.avatar}</span>
                              )
                            ) : (
                              user.fullName.charAt(0).toUpperCase()
                            )}
                          </div>
                          <div className="flex flex-col min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-semibold text-foreground group-hover:text-primary transition-colors truncate">
                                {user.fullName}
                              </span>
                              {isSelf && (
                                <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-primary/15 text-primary">You</span>
                              )}
                              {user.isEmailVerified && (
                                <Tooltip content="Verified Email Account" side="top">
                                  <span className="inline-flex items-center">
                                    <BadgeCheck size={14} className="text-emerald-500 shrink-0" />
                                  </span>
                                </Tooltip>
                              )}
                            </div>
                            <span className="text-[11px] text-muted-foreground truncate">{user.email}</span>
                          </div>
                        </div>
                      </TableCell>

                      <TableCell className="px-4 py-3.5">
                        <UserRoleBadge
                          role={user.role || 'MEMBER'}
                          onClick={isSelf ? undefined : () => onToggleRole(user)}
                          tooltipContent={
                            isSelf
                              ? 'Cannot change your own role'
                              : `Toggle role (${user.role === 'ADMIN' ? 'Demote to MEMBER' : 'Promote to ADMIN'})`
                          }
                        />
                      </TableCell>

                      <TableCell className="px-4 py-3.5 text-center">
                        {isBanned ? (
                          <Tooltip content={`Banned: ${user.banReason || 'Violation'}`} side="top">
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-rose-500/10 text-rose-500 border border-rose-500/20 cursor-help">
                              <Ban size={12} /> Banned
                            </span>
                          </Tooltip>
                        ) : (
                          <StatusBadge
                            isActive={user.isActive}
                            onClick={
                              isSelf
                                ? undefined
                                : async () => {
                                    try {
                                      await handleToggleStatus(user.id);
                                      toast.success('Status Updated', `${user.fullName} is now ${!user.isActive ? 'Active' : 'Inactive'}.`);
                                    } catch (err: unknown) {
                                      toast.error('Status Update Failed', getErrorMessage(err, 'Could not toggle user status.'));
                                    }
                                  }
                            }
                            tooltipContent={
                              isSelf
                                ? 'Cannot deactivate your own account'
                                : user.isActive
                                ? 'Click to deactivate user'
                                : 'Click to activate user'
                            }
                          />
                        )}
                      </TableCell>

                      <TableCell className="px-4 py-3.5 text-center font-mono text-xs font-medium text-foreground">
                        {(user.wordCount ?? 0).toLocaleString()}
                      </TableCell>

                      <TableCell className="px-4 py-3.5 text-xs text-muted-foreground">
                        {formatDate(user.createdAt)}
                      </TableCell>

                      <TableCell className="px-6 py-3.5 text-right">
                        <div className="flex justify-end gap-1">
                          <Tooltip content="Inspect Details & SRS Progress" side="top">
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label="Inspect user details"
                              onClick={() => {
                                setInspectUserId(user.id);
                                setIsDetailModalOpen(true);
                              }}
                              className="h-7 w-7 text-muted-foreground hover:text-foreground hover:bg-muted"
                            >
                              <Eye size={14} />
                            </Button>
                          </Tooltip>

                          <Tooltip
                            content={
                              isSelf
                                ? 'Cannot reset your own password here'
                                : 'Generate a temporary password and force logout'
                            }
                            side="top"
                          >
                            <Button
                              variant="ghost"
                              size="icon"
                              disabled={isSelf}
                              aria-label="Reset user password"
                              onClick={() => setResetConfirmUser(user)}
                              className="h-7 w-7 text-amber-500 hover:text-amber-600 hover:bg-amber-500/10"
                            >
                              <Key size={14} />
                            </Button>
                          </Tooltip>

                          <Tooltip content="Edit User Profile" side="top">
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label="Edit user profile"
                              onClick={() => {
                                setSelectedUser(user);
                                setIsEditModalOpen(true);
                              }}
                              className="h-7 w-7 text-muted-foreground hover:text-foreground hover:bg-muted"
                            >
                              <Edit2 size={14} />
                            </Button>
                          </Tooltip>

                          {isBanned ? (
                            <Tooltip content="Restore Banned User Account" side="top">
                              <Button
                                variant="ghost"
                                size="icon"
                                aria-label="Restore banned user account"
                                onClick={() => setUnbanConfirmUser(user)}
                                className="h-7 w-7 text-emerald-500 hover:text-emerald-600 hover:bg-emerald-500/10"
                              >
                                <Unlock size={14} />
                              </Button>
                            </Tooltip>
                          ) : (
                            <Tooltip content={isSelf ? 'Cannot ban your own account' : 'Ban User & Revoke Sessions'} side="top">
                              <Button
                                variant="ghost"
                                size="icon"
                                disabled={isSelf}
                                aria-label="Ban user account"
                                onClick={() => setBanConfirmUser(user)}
                                className="h-7 w-7 text-rose-500 hover:text-rose-600 hover:bg-rose-500/10"
                              >
                                <Ban size={14} />
                              </Button>
                            </Tooltip>
                          )}

                          <Tooltip content={isSelf ? 'Cannot delete your own account' : 'Delete User'} side="top">
                            <Button
                              variant="ghost"
                              size="icon"
                              disabled={isSelf}
                              aria-label="Delete user account"
                              className="h-7 w-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                              onClick={() => {
                                setSelectedUser(user);
                                setIsDeleteModalOpen(true);
                              }}
                            >
                              <Trash2 size={14} />
                            </Button>
                          </Tooltip>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>

        <Pagination
          page={page}
          totalPages={totalPages}
          onPageChange={(nextPage) => {
            setPage(nextPage);
            setSelectedUserIds([]);
          }}
          totalItems={totalUsers}
          limit={limit}
          onLimitChange={(nextLimit) => {
            setLimit(nextLimit);
            setSelectedUserIds([]);
          }}
        />
      </Card>

      <UserDetailModal
        userId={inspectUserId}
        isOpen={isDetailModalOpen}
        onClose={() => setIsDetailModalOpen(false)}
        onViewUserWords={(userId) => {
          setIsDetailModalOpen(false);
          navigate(`/dashboard/words?ownerId=${userId}`);
        }}
      />

      <ConfirmModal
        isOpen={!!roleConfirmUser}
        onClose={() => setRoleConfirmUser(null)}
        onConfirm={handleConfirmRoleChange}
        title="Change User Role"
        description={`Are you sure you want to change ${roleConfirmUser?.fullName || 'this user'}'s role to ${roleConfirmUser?.role === 'ADMIN' ? 'MEMBER' : 'ADMIN'}?`}
        confirmText="Change Role"
        variant="warning"
        isLoading={isUpdatingRole}
      />

      <ConfirmModal
        isOpen={!!resetConfirmUser}
        onClose={() => setResetConfirmUser(null)}
        onConfirm={handleConfirmResetPassword}
        title="Reset User Password"
        description={`Generate a new temporary password for ${resetConfirmUser?.fullName || 'this user'}? The password will be sent by email and all active login sessions will be revoked.`}
        confirmText="Generate Temporary Password"
        variant="warning"
        isLoading={isResettingPassword}
      />

      <EmailPreviewModal
        isOpen={isPreviewModalOpen}
        onClose={() => setIsPreviewModalOpen(false)}
        defaultType={previewType}
        defaultRecipientName={previewRecipientName}
        defaultRecipientEmail={previewRecipientEmail}
        defaultCode={previewCode}
      />
    </div>
  );
};

export default UserManagementPage;
