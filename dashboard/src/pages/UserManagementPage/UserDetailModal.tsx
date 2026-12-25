import React, { useState } from 'react';
import { useSelector } from 'react-redux';
import type { RootState } from '@/store';
import ReModal from '@/components/ui/ReModal';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import Skeleton from '@/components/ui/Skeleton';
import { UserDetailModalSkeleton } from '@/components/ui/skeletons';
import {
  useGetUserDetailsQuery,
  useToggleUserStatusMutation,
  useToggleEmailVerifiedMutation,
  useGetUserSessionsQuery,
  useRevokeUserSessionMutation,
  useRevokeAllUserSessionsMutation,
  useResetUserPasswordMutation,
  useResetUserSrsMutation,
  useUnbanUserMutation,
} from '@/store/api/usersApi';
import {
  Mail,
  BookOpen,
  BrainCircuit,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  Sparkles,
  Layers,
  LogOut,
  Globe,
  Key,
  RotateCcw,
  Ban,
  Unlock,
} from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import ConfirmModal from '@/components/ui/ConfirmModal';
import Tooltip from '@/components/ui/Tooltip';
import { getErrorMessage } from '@/utils/errors';

const isImageUrl = (avatar?: string | null): boolean =>
  Boolean(avatar && /^(https?:\/\/|data:image\/|\/)/i.test(avatar.trim()));

export interface UserWordReview {
  correctCount: number;
  wrongCount: number;
  easeFactor: number;
  interval: number;
}

export interface UserWordItem {
  id: number;
  word: string;
  type: string;
  meaningVi: string;
  example?: string;
  reviews?: UserWordReview[];
}

export interface UserSessionItem {
  id: number;
  ipAddress?: string;
  isExpired?: boolean;
  userAgent?: string;
  createdAt?: string;
  expiresAt?: string;
}

interface UserDetailModalProps {
  userId: number | null;
  isOpen: boolean;
  onClose: () => void;
  onViewUserWords?: (userId: number) => void;
}

export const UserDetailModal: React.FC<UserDetailModalProps> = ({
  userId,
  isOpen,
  onClose,
  onViewUserWords
}) => {
  const { toast } = useToast();
  const currentAdminId = useSelector((state: RootState) => state.auth.user?.id);
  const [activeTab, setActiveTab] = useState<'overview' | 'words' | 'sessions'>('overview');
  const [avatarLoadError, setAvatarLoadError] = useState(false);
  const [prevUserId, setPrevUserId] = useState(userId);
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);

  if (userId !== prevUserId || isOpen !== prevIsOpen) {
    setPrevUserId(userId);
    setPrevIsOpen(isOpen);
    if (isOpen) {
      setActiveTab('overview');
      setAvatarLoadError(false);
    }
  }

  const { data, isLoading, isError, error, refetch } = useGetUserDetailsQuery(userId || 0, {
    skip: !userId || !isOpen,
  });

  const { data: sessions, isLoading: isSessionsLoading, refetch: refetchSessions } = useGetUserSessionsQuery(userId || 0, {
    skip: !userId || !isOpen || activeTab !== 'sessions',
  });

  const [toggleStatus, { isLoading: isTogglingStatus }] = useToggleUserStatusMutation();
  const [unbanUser, { isLoading: isUnbanning }] = useUnbanUserMutation();
  const [toggleVerify, { isLoading: isTogglingVerify }] = useToggleEmailVerifiedMutation();
  const [revokeSession] = useRevokeUserSessionMutation();
  const [revokeAllSessions, { isLoading: isRevokingAll }] = useRevokeAllUserSessionsMutation();
  const [resetPassword, { isLoading: isResettingPassword }] = useResetUserPasswordMutation();
  const [resetUserSrs, { isLoading: isResettingSrs }] = useResetUserSrsMutation();
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const [isResetSrsConfirmOpen, setIsResetSrsConfirmOpen] = useState(false);
  const [isForceLogoutConfirmOpen, setIsForceLogoutConfirmOpen] = useState(false);

  if (!isOpen || !userId) return null;

  const user = data?.user;
  const stats = data?.stats;
  const words = data?.words || [];
  const isSelf = currentAdminId === userId;
  const isBanned = user?.status === 'banned' || (!user?.isActive && Boolean(user?.banReason));
  const activeSessionsCount = (sessions || []).filter((s) => !s.isExpired).length;

  const handleToggleStatus = async () => {
    try {
      await toggleStatus(userId).unwrap();
      toast.success('Status Updated', 'User status toggled successfully.');
      refetch();
    } catch (err: unknown) {
      toast.error('Action Failed', getErrorMessage(err, 'Could not update user status.'));
    }
  };

  const handleUnban = async () => {
    try {
      await unbanUser(userId).unwrap();
      toast.success('Account Restored', 'User has been unbanned and reactivated.');
      refetch();
    } catch (err: unknown) {
      toast.error('Unban Failed', getErrorMessage(err, 'Could not restore banned user.'));
    }
  };

  const handleToggleVerify = async () => {
    try {
      await toggleVerify(userId).unwrap();
      toast.success('Verification Updated', 'User email verification status toggled.');
      refetch();
    } catch (err: unknown) {
      toast.error('Action Failed', getErrorMessage(err, 'Could not toggle email verification.'));
    }
  };

  const handleRevokeSingle = async (sessionId: number) => {
    try {
      await revokeSession({ userId, sessionId }).unwrap();
      toast.success('Session Terminated', 'Active session has been revoked.');
      refetchSessions();
    } catch (err: unknown) {
      toast.error('Revoke Failed', getErrorMessage(err, 'Could not terminate session.'));
    }
  };

  const handleRevokeAll = async () => {
    try {
      await revokeAllSessions(userId).unwrap();
      toast.success('Force Logout Success', 'All active sessions for this user have been terminated.');
      refetchSessions();
    } catch (err: unknown) {
      toast.error('Revoke Failed', getErrorMessage(err, 'Could not terminate user sessions.'));
      return false;
    }
  };

  const handleConfirmResetPassword = async () => {
    try {
      await resetPassword(userId).unwrap();
      toast.success(
        'Password Reset',
        'A temporary password was sent via email and all active sessions were revoked.'
      );
      refetch();
      if (activeTab === 'sessions') refetchSessions();
    } catch (err: unknown) {
      toast.error('Reset Failed', getErrorMessage(err, 'Could not reset user password.'));
      return false;
    }
  };

  const handleConfirmResetSrs = async () => {
    try {
      const res = await resetUserSrs(userId).unwrap();
      toast.success(
        'SRS Progress Reset',
        `Reset review progress for ${res.resetCount ?? 0} vocabulary items back to New.`
      );
      refetch();
    } catch (err: unknown) {
      toast.error('SRS Reset Failed', getErrorMessage(err, 'Could not reset SRS progress for this user.'));
      return false;
    }
  };

  const formatDate = (dateStr: string | null | undefined) => {
    if (!dateStr) return 'N/A';
    const num = Number(dateStr);
    const date = !isNaN(num) && num > 0 ? new Date(num) : new Date(dateStr);
    if (isNaN(date.getTime())) return 'N/A';
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  return (
    <ReModal
      isOpen={isOpen}
      onClose={onClose}
      title="User Account & SRS Inspector"
      description={`Detailed metrics and vocabulary library for user #${userId}`}
    >
      <div className="space-y-5">
        {isLoading ? (
          <UserDetailModalSkeleton />
        ) : isError ? (
          <div role="alert" className="text-center py-8 space-y-2 text-xs">
            <p className="font-semibold text-destructive">Could not load user details</p>
            <p className="text-muted-foreground">{getErrorMessage(error, 'Request failed.')}</p>
            <Button size="xs" variant="outline" onClick={() => void refetch()}>
              Retry
            </Button>
          </div>
        ) : !user ? (
          <div className="text-center py-8 text-muted-foreground">User not found.</div>
        ) : (
          <>
            {/* Header Profile Card */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-4 rounded-xl border border-border/60 bg-muted/30 gap-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xl font-bold border border-primary/20 overflow-hidden shrink-0">
                  {isImageUrl(user.avatar) && !avatarLoadError ? (
                    <img
                      src={user.avatar!}
                      alt={user.fullName}
                      onError={() => setAvatarLoadError(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span>{(!isImageUrl(user.avatar) && user.avatar) || user.fullName?.[0]?.toUpperCase() || '👤'}</span>
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-foreground text-lg">{user.fullName}</h3>
                    <Badge variant={user.role === 'ADMIN' ? 'default' : 'secondary'} className="text-[10px]">
                      {user.role}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground flex items-center gap-1.5 mt-0.5">
                    <Mail size={12} /> {user.email}
                  </p>
                </div>
              </div>

              {/* Status & Verification Badges */}
              <div className="flex flex-wrap items-center gap-2">
                {isBanned ? (
                  <>
                    <Tooltip content={`Banned: ${user.banReason || 'Policy violation'}`} side="top">
                      <span className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md text-xs font-semibold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/30">
                        <Ban size={12} /> Banned
                      </span>
                    </Tooltip>
                    <Button
                      size="xs"
                      variant="outline"
                      className="h-7 text-xs gap-1 border-emerald-500/30 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10"
                      onClick={handleUnban}
                      disabled={isUnbanning}
                    >
                      <Unlock size={12} /> {isUnbanning ? 'Restoring...' : 'Unban'}
                    </Button>
                  </>
                ) : (
                  <Button
                    size="xs"
                    variant={user.isActive ? 'outline' : 'destructive'}
                    className="h-7 text-xs gap-1"
                    onClick={handleToggleStatus}
                    disabled={isTogglingStatus || isSelf}
                    title={isSelf ? 'You cannot deactivate your own admin account' : undefined}
                  >
                    {user.isActive ? (
                      <><CheckCircle2 size={12} className="text-emerald-500" /> Active</>
                    ) : (
                      <><XCircle size={12} /> Inactive</>
                    )}
                  </Button>
                )}

                <Button
                  size="xs"
                  variant="outline"
                  className={`h-7 text-xs gap-1 ${
                    user.isEmailVerified 
                      ? 'border-emerald-500/30 text-emerald-600 dark:text-emerald-400 bg-emerald-500/10' 
                      : 'border-amber-500/30 text-amber-600 dark:text-amber-400 bg-amber-500/10'
                  }`}
                  onClick={handleToggleVerify}
                  disabled={isTogglingVerify}
                >
                  <ShieldCheck size={12} />
                  {user.isEmailVerified ? 'Verified' : 'Unverified'}
                </Button>

                <Tooltip
                  content={
                    isSelf
                      ? 'Use Profile > Security to change your own password'
                      : 'Generate a temporary password and force logout'
                  }
                  side="top"
                >
                  <Button
                    size="xs"
                    variant="outline"
                    className="h-7 text-xs gap-1 border-amber-500/30 text-amber-600 dark:text-amber-400 hover:bg-amber-500/10"
                    onClick={() => setIsResetConfirmOpen(true)}
                    disabled={isResettingPassword || isSelf}
                  >
                    <Key size={12} />
                    Reset Password
                  </Button>
                </Tooltip>

                <Tooltip content="Reset all vocabulary SRS review progress to New for this user" side="top">
                  <Button
                    size="xs"
                    variant="outline"
                    className="h-7 text-xs gap-1 border-purple-500/30 text-purple-600 dark:text-purple-400 hover:bg-purple-500/10"
                    onClick={() => setIsResetSrsConfirmOpen(true)}
                    disabled={isResettingSrs}
                  >
                    <RotateCcw size={12} />
                    Reset SRS
                  </Button>
                </Tooltip>
              </div>
            </div>

            {/* SRS & Vocabulary KPI Overview */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-lg border border-border/50 bg-card">
                <p className="text-[11px] font-medium text-muted-foreground uppercase flex items-center gap-1">
                  <BookOpen size={12} className="text-blue-500" /> Words Owned
                </p>
                <p className="text-xl font-bold text-foreground mt-1">{stats?.totalWords ?? 0}</p>
              </div>

              <div className="p-3 rounded-lg border border-border/50 bg-card">
                <p className="text-[11px] font-medium text-muted-foreground uppercase flex items-center gap-1">
                  <BrainCircuit size={12} className="text-purple-500" /> SRS Reviewed
                </p>
                <p className="text-xl font-bold text-foreground mt-1">{stats?.totalReviewed ?? 0}</p>
              </div>

              <div className="p-3 rounded-lg border border-border/50 bg-card">
                <p className="text-[11px] font-medium text-muted-foreground uppercase flex items-center gap-1">
                  <Sparkles size={12} className="text-amber-500" /> Ease Factor
                </p>
                <p className="text-xl font-bold text-foreground mt-1">{stats?.avgEaseFactor ?? 2.5}</p>
              </div>

              <div className="p-3 rounded-lg border border-border/50 bg-card">
                <p className="text-[11px] font-medium text-muted-foreground uppercase flex items-center gap-1">
                  <Layers size={12} className="text-emerald-500" /> Retention Rate
                </p>
                <p className="text-xl font-bold text-foreground mt-1">{stats?.retentionRate ?? 0}%</p>
              </div>
            </div>

            {/* Tabs */}
            <div className="flex border-b border-border text-sm">
              <button
                className={`py-2 px-4 border-b-2 font-medium transition-colors ${
                  activeTab === 'overview'
                    ? 'border-primary text-primary font-semibold'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                }`}
                onClick={() => setActiveTab('overview')}
              >
                Account Details
              </button>
              <button
                className={`py-2 px-4 border-b-2 font-medium transition-colors ${
                  activeTab === 'words'
                    ? 'border-primary text-primary font-semibold'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                }`}
                onClick={() => setActiveTab('words')}
              >
                Vocabulary Library ({words.length})
              </button>
              <button
                className={`py-2 px-4 border-b-2 font-medium transition-colors ${
                  activeTab === 'sessions'
                    ? 'border-primary text-primary font-semibold'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                }`}
                onClick={() => setActiveTab('sessions')}
              >
                Sessions & Security
              </button>
            </div>

            {/* Tab 1: Account Overview */}
            {activeTab === 'overview' && (
              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-lg border border-border/40 bg-muted/10">
                  <div>
                    <span className="text-muted-foreground">Account ID:</span>
                    <span className="ml-2 font-mono font-medium text-foreground">#{user.id}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Created Date:</span>
                    <span className="ml-2 text-foreground">{formatDate(user.createdAt != null ? String(user.createdAt) : undefined)}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Total Correct Reviews:</span>
                    <span className="ml-2 text-emerald-600 dark:text-emerald-400 font-semibold">
                      {stats?.totalCorrect ?? 0}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Total Wrong Answers:</span>
                    <span className="ml-2 text-rose-600 dark:text-rose-400 font-semibold">
                      {stats?.totalWrong ?? 0}
                    </span>
                  </div>
                </div>

                {onViewUserWords && (
                  <div className="flex justify-end">
                    <Button 
                      size="sm" 
                      variant="outline" 
                      onClick={() => onViewUserWords(user.id)}
                      className="gap-1.5"
                    >
                      <BookOpen size={14} /> Open in Word Library
                    </Button>
                  </div>
                )}
              </div>
            )}

            {/* Tab 2: Vocabulary List */}
            {activeTab === 'words' && (
              <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
                {words.length === 0 ? (
                  <div className="text-center py-6 text-muted-foreground text-xs">
                    This user has not created any vocabulary items yet.
                  </div>
                ) : (
                  words.map((w: UserWordItem) => {
                    const review = w.reviews?.[0];
                    return (
                      <div
                        key={w.id}
                        className="p-3 rounded-lg border border-border/60 bg-card hover:bg-muted/20 transition-colors flex items-center justify-between text-xs"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-foreground text-sm">{w.word}</span>
                            <Badge variant="outline" className="text-[10px] py-0 px-1.5">
                              {w.type}
                            </Badge>
                          </div>
                          <p className="text-muted-foreground mt-0.5">{w.meaningVi}</p>
                          {w.example && (
                            <p className="text-[11px] text-muted-foreground/80 italic mt-0.5">
                              "{w.example}"
                            </p>
                          )}
                        </div>

                        {review ? (
                          <div className="text-right space-y-0.5 font-mono text-[11px]">
                            <div className="text-emerald-600 dark:text-emerald-400">
                              ✓ {review.correctCount} / ✗ {review.wrongCount}
                            </div>
                            <div className="text-muted-foreground">
                              EF: {review.easeFactor} | Int: {review.interval}d
                            </div>
                          </div>
                        ) : (
                          <span className="text-[11px] text-muted-foreground italic">New</span>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* Tab 3: Active Sessions & Remote Logout */}
            {activeTab === 'sessions' && (
              <div className="space-y-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground text-xs font-semibold uppercase tracking-wider">
                    Active Refresh Token Sessions ({activeSessionsCount})
                  </span>
                  <Button
                    size="xs"
                    variant="destructive"
                    onClick={() => setIsForceLogoutConfirmOpen(true)}
                    disabled={isRevokingAll || !sessions || sessions.length === 0}
                    className="gap-1 text-xs"
                  >
                    <LogOut size={12} /> Force Logout All Devices
                  </Button>
                </div>

                {isSessionsLoading ? (
                  <Skeleton className="h-20 w-full" />
                ) : !sessions || sessions.length === 0 ? (
                  <div className="p-4 rounded-lg border border-border/60 bg-muted/20 text-center text-muted-foreground">
                    No active refresh token sessions found for this user.
                  </div>
                ) : (
                  <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
                    {sessions.map((sess: UserSessionItem) => (
                      <div
                        key={sess.id}
                        className="p-3 rounded-lg border border-border/60 bg-card flex items-center justify-between text-xs"
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2 font-mono font-semibold text-foreground">
                            <Globe size={13} className="text-primary" /> {sess.ipAddress || '127.0.0.1'}
                            {sess.isExpired ? (
                              <Badge variant="destructive" className="text-[9px] py-0">Expired</Badge>
                            ) : (
                              <Badge variant="outline" className="text-[9px] py-0 border-emerald-500/30 text-emerald-500">Active</Badge>
                            )}
                          </div>
                          <p className="text-[11px] text-muted-foreground truncate max-w-sm">
                            {sess.userAgent || 'Unknown Device / Browser'}
                          </p>
                        </div>
                        <Button
                          size="xs"
                          variant="outline"
                          onClick={() => handleRevokeSingle(sess.id)}
                          className="h-7 text-rose-600 hover:text-rose-700 hover:bg-rose-500/10 border-rose-500/30"
                        >
                          Revoke
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      <ConfirmModal
        isOpen={isResetConfirmOpen}
        onClose={() => setIsResetConfirmOpen(false)}
        onConfirm={handleConfirmResetPassword}
        title="Reset User Password"
        description={`Generate a new temporary password for ${user?.fullName || 'this user'}? It will be sent via email and all active sessions will be revoked.`}
        confirmText="Generate Temporary Password"
        variant="warning"
        isLoading={isResettingPassword}
      />

      <ConfirmModal
        isOpen={isResetSrsConfirmOpen}
        onClose={() => setIsResetSrsConfirmOpen(false)}
        onConfirm={handleConfirmResetSrs}
        title="Reset All SRS Progress"
        description={`Reset all spaced-repetition review progress for ${user?.fullName || 'this user'} back to New? All correct and wrong counts will be cleared to 0.`}
        confirmText="Reset All SRS"
        variant="warning"
        isLoading={isResettingSrs}
      />

      <ConfirmModal
        isOpen={isForceLogoutConfirmOpen}
        onClose={() => setIsForceLogoutConfirmOpen(false)}
        onConfirm={handleRevokeAll}
        title="Force Logout All Devices"
        description={`Terminate all ${sessions?.length || 0} active refresh token sessions for ${user?.fullName || 'this user'}? They will be signed out immediately.`}
        confirmText="Revoke All Sessions"
        variant="danger"
        isLoading={isRevokingAll}
      />
    </ReModal>
  );
};

