import React, { useId, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLoginMutation } from '../../store/apiSlice';
import { useDispatch } from 'react-redux';
import { setCredentials } from '../../store/authSlice';
import Button from '../../components/Button';
import Card from '../../components/Card';
import { Eye, EyeOff } from 'lucide-react';
import { useCuteDialog } from '../../context/useCuteDialog';
import { useTranslation } from 'react-i18next';
import { checkHasSeenGuide } from '../../utils/authUtils';
import './Auth.css';
import { getApiErrorMessage, getApiErrorPayload } from '../../utils/errorUtils';

interface LoginProps {
  onSwitch: () => void;
  onForgot: () => void;
}

const Login: React.FC<LoginProps> = ({ onSwitch, onForgot }) => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [login, { isLoading }] = useLoginMutation();
  const dispatch = useDispatch();
  const { showAlert, closeDialog } = useCuteDialog();
  const { t } = useTranslation();
  const idPrefix = useId();
  const emailId = `${idPrefix}-email`;
  const passwordId = `${idPrefix}-password`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const result = await login({ email, password }).unwrap();
      const hasSeenGuide = checkHasSeenGuide(result.user);

      dispatch(setCredentials(result));

      if (hasSeenGuide) {
        // Returning user: show Welcome Back popup and go to dashboard
        showAlert(t('auth.login_success_title'), t('auth.login_success_msg', { name: result.user.fullName }), 'success');
        navigate('/dashboard', { replace: true });
      } else {
        // First-time user: only show Intro guide (WelcomePage), never show Welcome Back popup
        closeDialog();
        navigate('/welcome', { replace: true });
      }
    } catch (error: unknown) {
      const errorData = getApiErrorPayload(error);
      if (errorData?.code === 'EMAIL_NOT_VERIFIED') {
        showAlert(t('auth.not_verified_title'), t('auth.not_verified_msg'), 'alert');
        navigate(`/verify-email?email=${encodeURIComponent(email)}`);
        return;
      }
      
      if (errorData?.code === 'ACCOUNT_INACTIVE') {
        showAlert(t('auth.login_failed_title'), t('auth.account_inactive_msg'), 'error');
        return;
      }

      const apiMessage = getApiErrorMessage(error, t('auth.login_failed_msg'));
      const errorMessage = apiMessage.startsWith('error.') ? t(apiMessage) : apiMessage;

      showAlert(t('auth.login_failed_title'), errorMessage, 'error');
    }
  };

  return (
    <div className="auth-container">
      <Card className="auth-card">
        <div className="auth-header">
          <img src="/logo.png" alt="LexiNote" className="auth-logo" />
          <h2>{t('auth.login_title')}</h2>
          <p>{t('auth.login_subtitle')}</p>
        </div>
        
        <form onSubmit={handleSubmit} className="auth-form">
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
          
          <div className="form-group">
            <label htmlFor={passwordId}>{t('auth.password')}</label>
            <div className="password-input-wrapper">
              <input 
                id={passwordId}
                type={showPassword ? 'text' : 'password'}
                placeholder="••••••••" 
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button 
                type="button" 
                className="password-toggle-btn" 
                aria-label={showPassword ? t('auth.hide_password', 'Hide password') : t('auth.show_password', 'Show password')}
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <div className="auth-options" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="forgot-password-link" onClick={onForgot}>{t('auth.forgot_password')}</button>
          </div>
          
          <Button 
            variant="primary" 
            type="submit" 
            disabled={isLoading}
            className="auth-submit"
          >
            {isLoading ? t('common.loading') : t('common.login')} ✨
          </Button>
        </form>
        
        <div className="auth-footer">
          {t('auth.no_account')} <button type="button" className="auth-inline-link" onClick={onSwitch}>{t('auth.register_now')}!</button>
        </div>
      </Card>
    </div>
  );
};

export default Login;
