import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useVerifyEmailMutation, useResendVerificationMutation } from '../../store/apiSlice';
import { useDispatch } from 'react-redux';
import { setCredentials } from '../../store/authSlice';
import type { User } from '../../store/authSlice';
import { useCuteDialog } from '../../context/useCuteDialog';
import { useTranslation } from 'react-i18next';
import { Trans } from 'react-i18next';
import Button from '../../components/Button';
import Card from '../../components/Card';
import { Mail, ArrowLeft, CheckCircle } from 'lucide-react';
import './Auth.css';
import { getApiErrorMessage } from '../../utils/errorUtils';
import { checkHasSeenGuide } from '../../utils/authUtils';

const VerifyEmail: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();
  const { showAlert } = useCuteDialog();
  const { t } = useTranslation();

  // Get email from query params
  const queryParams = new URLSearchParams(location.search);
  const initialEmail = queryParams.get('email') || '';

  const [email, setEmail] = useState(initialEmail);
  const [token, setToken] = useState('');
  const [countdown, setCountdown] = useState(0);
  const [verifiedAuth, setVerifiedAuth] = useState<{
    token: string;
    refreshToken: string;
    user: User;
  } | null>(null);

  const masterCode = import.meta.env.VITE_MASTER_VERIFY_CODE;

  const [verifyEmail, { isLoading: isVerifying }] = useVerifyEmailMutation();
  const [resendVerification, { isLoading: isResending }] = useResendVerificationMutation();

  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [countdown]);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      showAlert(t('common.error'), t('auth.email_required', 'Please enter your email address.'), 'error');
      return;
    }
    if (!token || token.length < 6) {
      showAlert(t('common.error'), t('auth.verify_code_invalid', 'Please enter the 6-digit verification code.'), 'error');
      return;
    }

    try {
      const result = await verifyEmail({ email: trimmedEmail, token }).unwrap();
      setVerifiedAuth(result);
    } catch (error: unknown) {
      showAlert(t('common.error'), getApiErrorMessage(error, t('auth.invalid_reset_code', 'Invalid or expired code.')), 'error');
    }
  };

  const handleResend = async () => {
    if (countdown > 0) return;
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      showAlert(t('common.error'), t('auth.email_required', 'Please enter your email address.'), 'error');
      return;
    }
    try {
      await resendVerification({ email: trimmedEmail }).unwrap();
      setCountdown(60);
      showAlert(t('common.success'), t('auth.resend_success', 'A new verification code has been sent to your email.'), 'success');
    } catch (error: unknown) {
      showAlert(t('common.error'), getApiErrorMessage(error, t('common.error')), 'error');
    }
  };

  const handleContinueToDashboard = () => {
    if (verifiedAuth) {
      dispatch(setCredentials(verifiedAuth));
      const nextRoute = checkHasSeenGuide(verifiedAuth.user) ? '/dashboard' : '/welcome';
      navigate(nextRoute, { replace: true });
      return;
    }
    navigate('/dashboard', { replace: true });
  };

  if (verifiedAuth) {
    return (
      <div className="auth-container">
        <Card className="auth-card">
          <div className="auth-header">
            <div className="auth-icon-circle success">
              <CheckCircle size={32} />
            </div>
            <h2>{t('auth.verify_success_title')}</h2>
            <p>{t('auth.verify_success_desc')}</p>
          </div>
          <Button variant="primary" onClick={handleContinueToDashboard} className="auth-submit">
            {t('auth.go_to_dashboard')}
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="auth-container">
      <Card className="auth-card">
        <div className="auth-header">
          <div className="auth-icon-circle">
            <Mail size={32} />
          </div>
          <h2>{t('auth.verify_email_title')}</h2>
          {email ? (
            masterCode
              ? <p><Trans i18nKey="auth.verify_email_master_desc" values={{ email }}>Enter the verification code below to activate <b>{email}</b> 🔑</Trans></p>
              : <p><Trans i18nKey="auth.verify_email_desc" values={{ email }}>We sent a verification code to <b>{email}</b> 📧</Trans></p>
          ) : (
            <p>{t('auth.verify_enter_email_desc', 'Enter your email address and the 6-digit verification code.')}</p>
          )}
        </div>

        <form onSubmit={handleVerify} className="auth-form">
          {!initialEmail && (
            <div className="form-group">
              <label>{t('auth.email')}</label>
              <input
                type="email"
                placeholder="bunny@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
          )}

          <div className="form-group">
            <label>{t('auth.verify_code_label')}</label>
            <input
              type="text"
              inputMode="numeric"
              placeholder="123456"
              value={token}
              onChange={(e) => setToken(e.target.value.replace(/\D/g, '').slice(0, 6))}
              required
              maxLength={6}
              className="code-input"
            />
          </div>

          <Button variant="primary" type="submit" isLoading={isVerifying} disabled={isVerifying} className="auth-submit">
            {isVerifying ? t('common.loading') : t('auth.verify_now')}
          </Button>
        </form>

        <div className="auth-footer" style={{ flexDirection: 'column', gap: '12px' }}>
          {!masterCode && (
            <Button 
              variant="outline" 
              onClick={handleResend} 
              disabled={countdown > 0 || isResending}
              style={{ width: '100%' }}
            >
              {countdown > 0 ? t('auth.resend_timer', { count: countdown }) : t('auth.resend_code')}
            </Button>
          )}
          <button type="button" className="auth-inline-link" onClick={() => navigate('/login')} style={{ marginTop: 12 }}>
            <ArrowLeft size={14} /> {t('auth.back_to_login')}
          </button>
        </div>
      </Card>
    </div>
  );
};

export default VerifyEmail;
