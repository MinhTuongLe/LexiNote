import React, { useId, useState, useEffect } from 'react';
import { useForgotPasswordMutation, useResetPasswordMutation } from '../../store/apiSlice';
import { useCuteDialog } from '../../context/useCuteDialog';
import Button from '../../components/Button';
import Card from '../../components/Card';
import { Mail, KeyRound, ShieldCheck, Eye, EyeOff } from 'lucide-react';
import BackButton from '../../components/BackButton';
import { useTranslation } from 'react-i18next';
import './Auth.css';
import { getApiErrorMessage } from '../../utils/errorUtils';

type ForgotStep = 'email' | 'code' | 'done';

interface ForgotPasswordProps {
  onBack: () => void;
}

const ForgotPassword: React.FC<ForgotPasswordProps> = ({ onBack }) => {
  const [step, setStep] = useState<ForgotStep>('email');
  const [email, setEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [countdown, setCountdown] = useState(0);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const masterCode = import.meta.env.VITE_MASTER_VERIFY_CODE;

  const [forgotPassword, { isLoading: isSending }] = useForgotPasswordMutation();
  const [resetPassword, { isLoading: isResetting }] = useResetPasswordMutation();
  const { showAlert } = useCuteDialog();
  const { t } = useTranslation();
  const idPrefix = useId();
  const emailId = `${idPrefix}-email`;
  const resetCodeId = `${idPrefix}-reset-code`;
  const newPasswordId = `${idPrefix}-new-password`;
  const confirmPasswordId = `${idPrefix}-confirm-password`;

  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [countdown]);

  const handleSendCode = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (countdown > 0) return;
    
    try {
      const result = await forgotPassword({ email }).unwrap();
      showAlert(t('common.success'), result.message, 'success');
      setStep('code');
      setCountdown(60);
    } catch (error: unknown) {
      showAlert(t('common.error'), getApiErrorMessage(error, t('common.error')), 'error');
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();

    if (resetCode.length !== 6) {
      showAlert(t('common.error'), t('auth.reset_code_length_error', 'Reset code must be 6 digits.'), 'error');
      return;
    }

    if (newPassword.length < 6) {
      showAlert(t('common.error'), t('auth.password_too_short') || 'Password must be at least 6 characters.', 'error');
      return;
    }

    if (newPassword !== confirmPassword) {
      showAlert(t('common.error'), t('auth.passwords_do_not_match') || 'Passwords do not match.', 'error');
      return;
    }

    try {
      await resetPassword({ email, resetToken: resetCode, newPassword }).unwrap();
      showAlert(t('common.success'), t('auth.password_reset_success') || 'Your password has been reset!', 'success');
      setStep('done');
    } catch (error: unknown) {
      showAlert(t('common.error'), getApiErrorMessage(error, t('auth.invalid_reset_code')), 'error');
    }
  };

  return (
    <div className="auth-container">
      <Card className="auth-card">
        {step === 'email' && (
          <>
            <div className="auth-header">
              <div className="auth-icon-circle">
                <Mail size={32} />
              </div>
              <h2>{t('auth.forgot_password_title')}</h2>
              {masterCode
                ? <p>{t('auth.forgot_password_master_desc')}</p>
                : <p>{t('auth.forgot_password_email_desc')}</p>
              }
            </div>

            <form onSubmit={handleSendCode} className="auth-form">
              <div className="form-group">
                <label htmlFor={emailId}>{t('auth.email')}</label>
                <input
                  id={emailId}
                  type="email"
                  placeholder="bunny@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <Button variant="primary" type="submit" disabled={isSending} className="auth-submit">
                {isSending ? t('common.loading') : t('auth.send_reset_code')}
              </Button>
            </form>

            <div className="auth-footer" style={{ justifyContent: 'flex-start' }}>
              <BackButton onClick={onBack} />
            </div>
          </>
        )}

        {step === 'code' && (
          <>
            <div className="auth-header">
              <div className="auth-icon-circle">
                <KeyRound size={32} />
              </div>
              <h2>{t('auth.reset_password_title')}</h2>
              <p>{t('auth.reset_password_desc')}</p>
            </div>

            <form onSubmit={handleResetPassword} className="auth-form">
              <div className="form-group">
                <label htmlFor={resetCodeId}>{t('auth.reset_code_label')}</label>
                <input
                  id={resetCodeId}
                  type="text"
                  inputMode="numeric"
                  placeholder="123456"
                  value={resetCode}
                  onChange={(e) => setResetCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  required
                  minLength={6}
                  maxLength={6}
                  className="code-input"
                />
              </div>

              <div className="form-group">
                <label htmlFor={newPasswordId}>{t('auth.new_password_label')}</label>
                <div className="password-input-wrapper">
                  <input
                    id={newPasswordId}
                    type={showNewPassword ? 'text' : 'password'}
                    placeholder={t('auth.password_min_placeholder', 'At least 6 characters')}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    minLength={6}
                  />
                  <button 
                    type="button" 
                    className="password-toggle-btn" 
                    aria-label={showNewPassword ? t('auth.hide_password', 'Hide password') : t('auth.show_password', 'Show password')}
                    onClick={() => setShowNewPassword(!showNewPassword)}
                  >
                    {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <div className="form-group">
                <label htmlFor={confirmPasswordId}>{t('auth.confirm_password_label')}</label>
                <div className="password-input-wrapper">
                  <input
                    id={confirmPasswordId}
                    type={showConfirmPassword ? 'text' : 'password'}
                    placeholder="••••••••"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    minLength={6}
                  />
                  <button 
                    type="button" 
                    className="password-toggle-btn" 
                    aria-label={showConfirmPassword ? t('auth.hide_password', 'Hide password') : t('auth.show_password', 'Show password')}
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  >
                    {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <Button variant="primary" type="submit" disabled={isResetting} className="auth-submit">
                {isResetting ? t('common.loading') : t('auth.reset_password_title')} ✨
              </Button>
            </form>

            <div className="auth-footer" style={{ flexDirection: 'column', gap: '12px' }}>
              {!masterCode && (
                <Button 
                  variant="outline" 
                  onClick={() => handleSendCode()} 
                  disabled={countdown > 0 || isSending}
                  style={{ width: '100%' }}
                >
                  {countdown > 0 ? t('auth.resend_timer', { count: countdown }) : t('auth.resend_code')}
                </Button>
              )}
              <div style={{ marginTop: 24, display: 'flex' }}>
                <BackButton onClick={() => { setStep('email'); setCountdown(0); }} />
              </div>
            </div>
          </>
        )}

        {step === 'done' && (
          <>
            <div className="auth-header">
              <div className="auth-icon-circle success">
                <ShieldCheck size={32} />
              </div>
              <h2>{t('auth.password_reset_success')}</h2>
              <p>{t('auth.password_reset_success_desc')}</p>
            </div>

            <Button variant="primary" onClick={onBack} className="auth-submit">
              {t('auth.back_to_login')} ✨
            </Button>
          </>
        )}
      </Card>
    </div>
  );
};

export default ForgotPassword;
