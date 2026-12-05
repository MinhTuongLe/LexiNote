import React, { useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { updateUser, logout } from '../../store/authSlice';
import { apiSlice, useUpdateProfileMutation, useChangePasswordMutation, useDeactivateAccountMutation } from '../../store/apiSlice';
import { useCuteDialog } from '../../context/useCuteDialog';
import Button from '../../components/Button';
import Card from '../../components/Card';
import Modal from '../../components/Modal';
import { User, Mail, Lock, Pencil, Check, Eye, EyeOff, ShieldAlert, Trash2 } from 'lucide-react';
import BackButton from '../../components/BackButton';
import { useTranslation } from 'react-i18next';
import './ProfilePage.css';
import type { RootState } from '../../store';
import { getApiErrorMessage } from '../../utils/errorUtils';
import type { UserProfile } from '../../types';

const AVATAR_OPTIONS = ['🐰', '🐱', '🐶', '🦊', '🐼', '🐨', '🐸', '🦄', '🐻', '🐧', '🦁', '🐯', '🐮', '🐷', '🐵', '🦋', '🌸', '🌟', '⭐', '🔥', '💎', '🎯', '🎨', '🎭'];

interface ProfilePageProps {
  onBack: () => void;
}

const ProfilePage: React.FC<ProfilePageProps> = ({ onBack }) => {
  const { user } = useSelector((state: RootState) => state.auth);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { showAlert, showConfirm } = useCuteDialog();
  const [deactivateAccount] = useDeactivateAccountMutation();

  // Profile edit
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profile, setProfile] = useState<UserProfile>(user?.settings?.profile || {});
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [selectedAvatar, setSelectedAvatar] = useState(user?.avatar || '🐰');
  const [updateProfile, { isLoading: isUpdatingProfile }] = useUpdateProfileMutation();

  // Password change modal
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [changePassword, { isLoading: isChangingPassword }] = useChangePasswordMutation();

  const openEditProfile = () => {
    setFullName(user?.fullName || '');
    setSelectedAvatar(user?.avatar || '🐰');
    setProfile(user?.settings?.profile || {});
    setIsEditingProfile(true);
  };

  const handleSaveProfile = async () => {
    if (fullName.trim().length < 2) {
      showAlert(t('common.error'), t('profile.display_name_required', 'Please enter a display name.'), 'error');
      return;
    }
    try {
      const result = await updateProfile({
        fullName: fullName.trim(),
        avatar: selectedAvatar,
        profile: {
          bio: profile.bio?.trim() || '',
          phone: profile.phone?.trim() || '',
          location: profile.location?.trim() || '',
          timezone: profile.timezone?.trim() || '',
        },
      }).unwrap();
      dispatch(updateUser(result.user));
      setIsEditingProfile(false);
      showAlert(t('common.success'), t('profile.update_success', 'Your profile has been updated!'), 'success');
    } catch (error: unknown) {
      showAlert(t('common.error'), getApiErrorMessage(error, t('profile.update_error', 'Failed to update profile.')), 'error');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();

    if (newPassword.length < 6) {
      showAlert(t('common.error'), t('auth.password_too_short', 'Password must be at least 6 characters.'), 'error');
      return;
    }

    if (newPassword !== confirmPassword) {
      showAlert(t('common.error'), t('auth.passwords_do_not_match', 'Passwords do not match.'), 'error');
      return;
    }

    try {
      await changePassword({ currentPassword, newPassword }).unwrap();

      setIsPasswordModalOpen(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');

      // Backend invalidates all refresh tokens on password change; sign out cleanly to avoid stale-token 401 loops
      dispatch(logout());
      dispatch(apiSlice.util.resetApiState());
      navigate('/login', { replace: true });
      showAlert(
        t('common.success'),
        t(
          'profile.password_changed_relogin',
          'Your password has been changed! Please sign in again with your new password.',
        ),
        'success',
      );
    } catch (error: unknown) {
      showAlert(t('common.error'), getApiErrorMessage(error, t('profile.password_change_error', 'Failed to change password.')), 'error');
    }
  };

  const savedProfile = user?.settings?.profile;
  const hasSavedProfileFields = Boolean(
    savedProfile?.bio || savedProfile?.phone || savedProfile?.location || savedProfile?.timezone,
  );
  const displayedAvatar = isEditingProfile ? selectedAvatar : user?.avatar || '🐰';
  const isAvatarImageUrl = /^https?:\/\//i.test(displayedAvatar) || displayedAvatar.startsWith('/');

  return (
    <div className="profile-page">
      <div className="profile-back">
        <BackButton onClick={onBack} variant="outline" />
      </div>

      <Card className="profile-card">
        <div className="profile-hero">
          <div className="profile-avatar-large">
            {isAvatarImageUrl ? (
              <img
                src={displayedAvatar}
                alt={user?.fullName || 'User avatar'}
                style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }}
              />
            ) : (
              displayedAvatar
            )}
          </div>
          <h2>{user?.fullName}</h2>
          <p className="profile-email">
            <Mail size={16} /> <span>{user?.email}</span>
          </p>
        </div>

        {isEditingProfile ? (
          <div className="profile-edit-section">
            <div className="form-group">
              <label><User size={16} /> {t('profile.display_name')}</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={t('auth.fullname_placeholder', 'Your Name')}
              />
            </div>

            <div className="form-group">
              <label><Mail size={16} /> {t('profile.email', 'Email')}</label>
              <input type="email" value={user?.email || ''} readOnly aria-readonly="true" />
              <small className="field-help">{t('profile.email_readonly', 'Email is managed by your account security settings.')}</small>
            </div>

            <div className="profile-form-grid">
              <div className="form-group">
                <label>{t('profile.phone', 'Phone')}</label>
                <input type="tel" value={profile.phone || ''} onChange={(event) => setProfile({ ...profile, phone: event.target.value })} />
              </div>
              <div className="form-group">
                <label>{t('profile.location', 'Location')}</label>
                <input type="text" value={profile.location || ''} onChange={(event) => setProfile({ ...profile, location: event.target.value })} />
              </div>
            </div>

            <div className="form-group">
              <label>{t('profile.timezone', 'Timezone')}</label>
              <input type="text" value={profile.timezone || ''} onChange={(event) => setProfile({ ...profile, timezone: event.target.value })} placeholder="Asia/Ho_Chi_Minh" />
            </div>

            <div className="form-group">
              <label>{t('profile.bio', 'Bio')}</label>
              <textarea value={profile.bio || ''} onChange={(event) => setProfile({ ...profile, bio: event.target.value })} maxLength={500} rows={3} />
            </div>

            <div className="form-group">
              <label>{t('profile.choose_avatar')}</label>
              <div className="avatar-grid">
                {AVATAR_OPTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    className={`avatar-option ${selectedAvatar === emoji ? 'selected' : ''}`}
                    onClick={() => setSelectedAvatar(emoji)}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>

            <div className="profile-edit-actions">
              <Button variant="primary" onClick={handleSaveProfile} isLoading={isUpdatingProfile} disabled={isUpdatingProfile}>
                <Check size={18} /> {isUpdatingProfile ? t('common.loading') : t('common.save')}
              </Button>
              <Button variant="outline" onClick={() => setIsEditingProfile(false)}>
                {t('common.cancel')}
              </Button>
            </div>
          </div>
        ) : (
          <>
            {hasSavedProfileFields && (
              <div className="profile-details-grid">
                {savedProfile?.bio && (
                  <div className="profile-detail-item full-width">
                    <span className="profile-detail-label">{t('profile.bio', 'Bio')}</span>
                    <span className="profile-detail-value">{savedProfile.bio}</span>
                  </div>
                )}
                {savedProfile?.phone && (
                  <div className="profile-detail-item">
                    <span className="profile-detail-label">{t('profile.phone', 'Phone')}</span>
                    <span className="profile-detail-value">{savedProfile.phone}</span>
                  </div>
                )}
                {savedProfile?.location && (
                  <div className="profile-detail-item">
                    <span className="profile-detail-label">{t('profile.location', 'Location')}</span>
                    <span className="profile-detail-value">{savedProfile.location}</span>
                  </div>
                )}
                {savedProfile?.timezone && (
                  <div className="profile-detail-item">
                    <span className="profile-detail-label">{t('profile.timezone', 'Timezone')}</span>
                    <span className="profile-detail-value">{savedProfile.timezone}</span>
                  </div>
                )}
              </div>
            )}
            <div className="profile-actions">
              <Button variant="primary" onClick={openEditProfile}>
                <Pencil size={18} /> {t('profile.edit_profile')}
              </Button>
              <Button variant="outline" onClick={() => setIsPasswordModalOpen(true)}>
                <Lock size={18} /> {t('profile.change_password')}
              </Button>
            </div>
          </>
        )}
      </Card>

      <Card className="profile-card danger-zone-card" style={{ marginTop: '20px', borderColor: '#ffeaa7' }}>
        <div className="profile-danger-group">
          <div className="profile-danger-header">
            <ShieldAlert size={20} color="#ff7675" />
            <h4 style={{ color: '#ff7675', margin: 0 }}>{t('profile.danger_zone')}</h4>
          </div>
          <div className="profile-danger-item">
            <div className="profile-danger-label">
              <span style={{ color: '#d63031', fontWeight: 'bold' }}>{t('profile.delete_all_data')}</span>
              <p>{t('profile.delete_all_data_desc')}</p>
            </div>
            <Button
              variant="outline"
              onClick={() => showConfirm(
                t('profile.delete_confirm_title'),
                t('profile.delete_confirm_msg'),
                async () => {
                  try {
                    await deactivateAccount().unwrap();
                    showAlert(t('common.success'), t('profile.delete_success_msg', 'Your account has been deleted and logged out.'), 'success');
                    dispatch(logout());
                    dispatch(apiSlice.util.resetApiState());
                    navigate('/login');
                  } catch (error: unknown) {
                    showAlert(t('common.error'), getApiErrorMessage(error, t('profile.delete_error', 'Failed to delete data.')), 'error');
                  }
                }
              )}
              style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}
            >
              <Trash2 size={16} /> {t('common.delete')}
            </Button>
          </div>
        </div>
      </Card>

      {/* Change Password Modal */}
      <Modal
        isOpen={isPasswordModalOpen}
        onClose={() => {
          setIsPasswordModalOpen(false);
          setCurrentPassword('');
          setNewPassword('');
          setConfirmPassword('');
        }}
        title={`${t('profile.change_password')} 🔑`}
      >
        <form onSubmit={handleChangePassword} className="password-form">
          <div className="form-group">
            <label htmlFor="profile-current-password">{t('profile.current_password')}</label>
            <div className="password-input-wrapper">
              <input
                id="profile-current-password"
                type={showCurrentPassword ? 'text' : 'password'}
                placeholder="••••••••"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
              <button type="button" className="password-toggle-btn" aria-label={showCurrentPassword ? t('auth.hide_password', 'Hide password') : t('auth.show_password', 'Show password')} onClick={() => setShowCurrentPassword(!showCurrentPassword)}>
                {showCurrentPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>
          <div className="form-group">
            <label htmlFor="profile-new-password">{t('profile.new_password')}</label>
            <div className="password-input-wrapper">
              <input
                id="profile-new-password"
                type={showNewPassword ? 'text' : 'password'}
                placeholder={t('auth.password_min_placeholder', 'At least 6 characters')}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                minLength={6}
              />
              <button type="button" className="password-toggle-btn" aria-label={showNewPassword ? t('auth.hide_password', 'Hide password') : t('auth.show_password', 'Show password')} onClick={() => setShowNewPassword(!showNewPassword)}>
                {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>
          <div className="form-group">
            <label htmlFor="profile-confirm-password">{t('profile.confirm_new_password')}</label>
            <div className="password-input-wrapper">
              <input
                id="profile-confirm-password"
                type={showConfirmPassword ? 'text' : 'password'}
                placeholder="••••••••"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                minLength={6}
              />
              <button type="button" className="password-toggle-btn" aria-label={showConfirmPassword ? t('auth.hide_password', 'Hide password') : t('auth.show_password', 'Show password')} onClick={() => setShowConfirmPassword(!showConfirmPassword)}>
                {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>
          <div className="password-form-actions">
            <Button variant="primary" type="submit" disabled={isChangingPassword}>
              {isChangingPassword ? t('common.loading') : t('profile.change_password')} ✨
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default ProfilePage;
