import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  Key,
  Mail,
  BadgeCheck,
  Lock,
  Monitor,
  Trash2,
  LogOut,
} from 'lucide-react';
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from '@/components/ui/input';
import { useDispatch, useSelector } from 'react-redux';
import type { RootState } from '../store';
import { useToast } from '@/components/ui/Toast';
import { useUpdateUserMutation } from '@/store/api/usersApi';
import {
  useGetMeQuery,
  useChangePasswordMutation,
  useGetMySessionsQuery,
  useRevokeMySessionMutation,
  useRevokeAllMySessionsMutation,
} from '@/store/api/authApi';
import { logout, updateUser } from '@/store/slices/authSlice';
import { dashboardApi } from '@/store/api/dashboardApi';
import ConfirmModal from '@/components/ui/ConfirmModal';
import { getErrorMessage } from '@/utils/errors';

const PRESET_AVATARS = ['🐰', '🦊', '🦉', '🦁', '🐼', '🚀', '🛡️', '⚡'];

const isImageAvatar = (avatar?: string | null): boolean => {
  if (!avatar) return false;
  return /^(https?:\/\/|data:image\/|\/)/i.test(avatar.trim());
};

const ProfilePage: React.FC = () => {
  const { user: storedUser } = useSelector((state: RootState) => state.auth);
  const { toast } = useToast();
  const dispatch = useDispatch();

  const { data: meData } = useGetMeQuery();
  const { data: sessions = [], isLoading: isLoadingSessions } = useGetMySessionsQuery();
  const [updateUserApi, { isLoading: isSaving }] = useUpdateUserMutation();
  const [changePassword, { isLoading: isChangingPassword }] = useChangePasswordMutation();
  const [revokeSession] = useRevokeMySessionMutation();
  const [revokeAllSessions, { isLoading: isRevokingAll }] = useRevokeAllMySessionsMutation();

  const user = meData || storedUser;

  const [isEditing, setIsEditing] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [avatar, setAvatar] = useState('');
  const [avatarErrorUrl, setAvatarErrorUrl] = useState<string | null>(null);
  const [revokingSessionId, setRevokingSessionId] = useState<number | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isRevokeAllOpen, setIsRevokeAllOpen] = useState(false);

  useEffect(() => {
    if (meData) {
      dispatch(updateUser(meData));
    }
  }, [meData, dispatch]);

  const openEditor = () => {
    setFullName(user?.fullName || '');
    setEmail(user?.email || '');
    setAvatar(user?.avatar || '');
    setIsEditing(true);
  };

  const handleSave = async () => {
    if (!user || !fullName.trim() || !email.trim()) return;

    try {
      const updatedUser = await updateUserApi({
        id: user.id,
        data: {
          fullName: fullName.trim(),
          email: email.trim(),
          avatar: avatar.trim(),
        },
      }).unwrap();
      setAvatarErrorUrl(null);
      dispatch(updateUser({ ...user, ...updatedUser }));
      setIsEditing(false);
      toast.success('Identity Updated', 'Administrator profile details saved successfully.');
    } catch (err: unknown) {
      toast.error('Update Failed', getErrorMessage(err, 'Could not update administrator profile.'));
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      toast.error('Invalid Password', 'New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('Mismatch', 'New password and confirmation do not match.');
      return;
    }

    try {
      await changePassword({ currentPassword, newPassword }).unwrap();
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast.success('Password Changed', 'Your password was updated. Please sign in again with your new password.');
      dispatch(logout());
      dispatch(dashboardApi.util.resetApiState());
    } catch (err: unknown) {
      toast.error('Password Update Failed', getErrorMessage(err, 'Could not change password.'));
    }
  };

  const handleRevokeSession = async (sessionId: number) => {
    setRevokingSessionId(sessionId);
    try {
      await revokeSession(sessionId).unwrap();
      toast.success('Session Revoked', `Session #${sessionId} has been terminated.`);
    } catch (err: unknown) {
      toast.error('Revoke Failed', getErrorMessage(err, 'Could not revoke session.'));
    } finally {
      setRevokingSessionId(null);
    }
  };

  const handleRevokeAllSessions = async () => {
    try {
      await revokeAllSessions().unwrap();
      setIsRevokeAllOpen(false);
      toast.success('All Sessions Revoked', 'Signing out from all devices...');
      dispatch(logout());
      dispatch(dashboardApi.util.resetApiState());
    } catch (err: unknown) {
      toast.error('Revoke Failed', getErrorMessage(err, 'Could not revoke sessions.'));
      return false;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Account Details</h1>
          <p className="text-xs text-muted-foreground mt-0.5">Manage your administrative identity, password, and active sessions.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Profile Card */}
        <Card className="border-border/60 bg-card shadow-xs flex flex-col items-center">
          <CardContent className="p-8 flex flex-col items-center w-full">
            <div className="relative group">
              {isImageAvatar(user?.avatar) && user?.avatar !== avatarErrorUrl ? (
                <img
                  src={user!.avatar!}
                  alt={user?.fullName || 'Administrator'}
                  onError={() => setAvatarErrorUrl(user?.avatar || null)}
                  className="w-20 h-20 rounded-2xl object-cover border-2 border-primary/30 shadow-sm transition-transform group-hover:scale-105"
                />
              ) : (
                <div className="w-20 h-20 rounded-2xl bg-primary/10 text-primary border-2 border-primary/30 flex items-center justify-center text-3xl font-bold shadow-sm transition-transform group-hover:scale-105">
                  {(!isImageAvatar(user?.avatar) && user?.avatar) ||
                    user?.fullName
                      ?.split(' ')
                      .map((n: string) => n[0])
                      .join('')
                      .toUpperCase() ||
                    'AD'}
                </div>
              )}
              {Boolean(user?.isActive) && (
                <div className="absolute -bottom-1 -right-1 w-6 h-6 bg-emerald-500 border-2 border-card rounded-full flex items-center justify-center shadow-xs">
                  <BadgeCheck size={14} className="text-white" />
                </div>
              )}
            </div>
            <div className="mt-5 text-center">
              <h2 className="text-base font-bold text-foreground">{user?.fullName || 'Administrator'}</h2>
              <p className="text-xs text-muted-foreground mt-0.5">{user?.email}</p>
            </div>
            <div className="mt-4 flex gap-1.5">
              <span className="bg-primary/10 text-primary border border-primary/20 text-[10px] font-semibold px-2.5 py-1 rounded-md uppercase tracking-wider">
                {String(user?.role || 'Admin')}
              </span>
              {Boolean(user?.isEmailVerified) && (
                <span className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-[10px] font-semibold px-2.5 py-1 rounded-md uppercase tracking-wider">
                  Verified
                </span>
              )}
            </div>

            <div className="w-full mt-6">
              {!isEditing ? (
                <Button size="sm" className="w-full font-medium shadow-xs" onClick={openEditor}>
                  Edit Identity
                </Button>
              ) : (
                <div className="space-y-3 text-left">
                  <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                    Full name
                    <Input value={fullName} onChange={(event) => setFullName(event.target.value)} className="mt-1" />
                  </label>
                  <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                    Email
                    <Input type="email" value={email} onChange={(event) => setEmail(event.target.value)} className="mt-1" />
                  </label>
                  <div className="space-y-1.5">
                    <span className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                      Avatar (Emoji or Image URL)
                    </span>
                    <Input
                      value={avatar}
                      onChange={(event) => setAvatar(event.target.value)}
                      placeholder="🐰 or https://..."
                      className="text-xs"
                    />
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {PRESET_AVATARS.map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => setAvatar(emoji)}
                          className={`w-8 h-8 rounded-lg border text-base flex items-center justify-center cursor-pointer transition-colors ${
                            avatar === emoji
                              ? 'border-primary bg-primary/15'
                              : 'border-border bg-muted/40 hover:bg-muted'
                          }`}
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex gap-2 pt-1">
                    <Button variant="outline" size="sm" className="flex-1" onClick={() => setIsEditing(false)} disabled={isSaving}>
                      Cancel
                    </Button>
                    <Button size="sm" className="flex-1" onClick={handleSave} disabled={isSaving || !fullName.trim() || !email.trim()}>
                      {isSaving ? 'Saving...' : 'Save'}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Metadata, Password & Active Sessions */}
        <div className="lg:col-span-2 space-y-6">
          <Card className="border-border/60 bg-card shadow-xs overflow-hidden py-0 gap-0">
            <div className="p-4 border-b border-border/60 bg-muted/20">
              <h3 className="text-xs font-bold text-foreground uppercase tracking-wider border-l-2 border-primary pl-2.5">
                Account Attributes
              </h3>
            </div>
            <CardContent className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
              {[
                { label: 'Primary Email', value: user?.email, icon: Mail, color: 'text-primary' },
                { label: 'Role Context', value: user?.role === 'ADMIN' ? 'Root Administrator' : 'Standard Member', icon: ShieldCheck, color: 'text-violet-500' },
                { label: 'Account Identifier', value: `UID-${user?.id || '001'}`, icon: Key, color: 'text-amber-500' },
              ].map((item, i) => (
                <div key={i} className="flex items-center gap-3.5 group">
                  <div className="w-9 h-9 rounded-lg bg-muted/60 border border-border/60 flex items-center justify-center transition-colors group-hover:bg-muted">
                    <item.icon size={16} className={item.color} />
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">{item.label}</p>
                    <p className="text-xs font-semibold text-foreground mt-0.5">{item.value || 'N/A'}</p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Change Password */}
          <Card className="border-border/60 bg-card shadow-xs overflow-hidden py-0 gap-0">
            <div className="p-4 border-b border-border/60 bg-muted/20 flex items-center gap-2">
              <Lock size={15} className="text-primary" />
              <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">Change Password</h3>
            </div>
            <CardContent className="p-6">
              <form onSubmit={handleChangePassword} className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Current Password</label>
                  <Input
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="••••••••"
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">New Password</label>
                  <Input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Min 6 characters"
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Confirm Password</label>
                  <Input
                    type="password"
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat new password"
                    className="h-9 text-xs"
                  />
                </div>
                <div className="md:col-span-3 flex justify-end">
                  <Button type="submit" size="sm" disabled={isChangingPassword || !currentPassword || !newPassword}>
                    {isChangingPassword ? 'Updating...' : 'Update Password'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {/* Active Sessions */}
          <Card className="border-border/60 bg-card shadow-xs overflow-hidden py-0 gap-0">
            <div className="p-4 border-b border-border/60 bg-muted/20 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Monitor size={15} className="text-primary" />
                <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">
                  Active Sessions ({sessions.length})
                </h3>
              </div>
              {sessions.length > 0 && (
                <Button
                  variant="outline"
                  size="xs"
                  className="text-destructive border-destructive/30 hover:bg-destructive/10 gap-1"
                  onClick={() => setIsRevokeAllOpen(true)}
                >
                  <LogOut size={12} /> Sign Out All Devices
                </Button>
              )}
            </div>
            <CardContent className="p-6">
              {isLoadingSessions ? (
                <p className="text-xs text-muted-foreground">Loading active sessions...</p>
              ) : sessions.length === 0 ? (
                <p className="text-xs text-muted-foreground">No active refresh sessions found.</p>
              ) : (
                <div className="space-y-2.5">
                  {sessions.map((session) => (
                    <div
                      key={session.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-lg bg-muted/20 border border-border/60 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-foreground truncate">
                          {session.userAgent || 'Unknown Device / Browser'}
                        </p>
                        <p className="text-[11px] text-muted-foreground font-mono mt-0.5">
                          IP: {session.ipAddress || 'Unknown'} • Started: {new Date(session.createdAt).toLocaleString()}
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        disabled={revokingSessionId === session.id}
                        aria-label={`Revoke session ${session.id}`}
                        onClick={() => handleRevokeSession(session.id)}
                        className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10 shrink-0"
                      >
                        <Trash2 size={14} className={revokingSessionId === session.id ? 'animate-pulse' : ''} />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <ConfirmModal
        isOpen={isRevokeAllOpen}
        onClose={() => setIsRevokeAllOpen(false)}
        onConfirm={handleRevokeAllSessions}
        title="Sign Out All Devices"
        description="This will revoke all active sessions for your admin account, including this browser. You will need to sign in again."
        confirmText="Revoke All"
        variant="danger"
        isLoading={isRevokingAll}
      />
    </div>
  );
};

export default ProfilePage;
