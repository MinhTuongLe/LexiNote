import React, { useId, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useRegisterMutation } from '../../store/apiSlice';
import Button from '../../components/Button';
import Card from '../../components/Card';
import { Eye, EyeOff } from 'lucide-react';
import { useCuteDialog } from '../../context/useCuteDialog';
import { useTranslation } from 'react-i18next';
import './Auth.css';
import { getApiErrorMessage } from '../../utils/errorUtils';

interface RegisterProps {
  onSwitch: () => void;
}

const Register: React.FC<RegisterProps> = ({ onSwitch }) => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [register, { isLoading }] = useRegisterMutation();
  const { showAlert } = useCuteDialog();
  const { t } = useTranslation();
  const idPrefix = useId();
  const fullNameId = `${idPrefix}-fullname`;
  const emailId = `${idPrefix}-email`;
  const passwordId = `${idPrefix}-password`;
  const confirmPasswordId = `${idPrefix}-confirm-password`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedFullName = fullName.trim();
    if (trimmedFullName.length < 2) {
      showAlert(t('common.error'), t('auth.fullname_too_short', 'Full name must be at least 2 characters.'), 'error');
      return;
    }
    if (password.length < 6) {
      showAlert(t('common.error'), t('auth.password_too_short', 'Password must be at least 6 characters.'), 'error');
      return;
    }
    if (password !== confirmPassword) {
      showAlert(t('common.error'), t('auth.passwords_do_not_match', 'Passwords do not match.'), 'error');
      return;
    }
    try {
      const result = await register({ email, password, fullName: trimmedFullName }).unwrap();
      showAlert(
        t('common.success'),
        result.message || t('auth.register_welcome', { name: fullName, defaultValue: `Welcome to LexiNote, ${fullName}!` }),
        'success',
      );
      navigate(`/verify-email?email=${encodeURIComponent(email)}`);
    } catch (error: unknown) {
      showAlert(
        t('common.error'),
        getApiErrorMessage(error, t('auth.register_error', 'Try a different email.')),
        'error',
      );
    }
  };

  return (
    <div className="auth-container">
      <Card className="auth-card">
        <div className="auth-header">
          <img src="/logo.png" alt="LexiNote" className="auth-logo" />
          <h2>{t('auth.register_title')}</h2>
          <p>{t('auth.register_subtitle')}</p>
        </div>
        
        <form onSubmit={handleSubmit} className="auth-form">
          <div className="form-group">
            <label htmlFor={fullNameId}>{t('auth.fullname')}</label>
            <input 
              id={fullNameId}
              type="text" 
              minLength={2}
              maxLength={100}
              placeholder={t('auth.fullname_placeholder', 'Your Name')} 
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />
          </div>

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
                placeholder={t('auth.password_min_placeholder', 'At least 6 characters')} 
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={6}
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

          <div className="form-group">
            <label htmlFor={confirmPasswordId}>{t('auth.confirm_password_label')}</label>
            <div className="password-input-wrapper">
              <input 
                id={confirmPasswordId}
                type={showConfirmPassword ? 'text' : 'password'}
                placeholder="••••••••" 
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                minLength={6}
                required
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
          
          <Button 
            variant="primary" 
            type="submit" 
            isLoading={isLoading}
            disabled={isLoading}
            className="auth-submit"
          >
            {isLoading ? t('common.loading') : t('common.register')} ✨
          </Button>
        </form>
        
        <div className="auth-footer">
          {t('auth.already_has_account')} <button type="button" className="auth-inline-link" onClick={onSwitch}>{t('common.login')}!</button>
        </div>
      </Card>
    </div>
  );
};

export default Register;
