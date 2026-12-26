import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  Lock,
  Mail,
  ArrowRight,
  Eye,
  EyeOff,
  AlertCircle,
  Sun,
  Moon,
  KeyRound,
  ArrowLeft,
  CheckCircle2,
} from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  useLoginMutation,
  useForgotPasswordMutation,
  useResetPasswordMutation,
} from '../store/api/authApi';
import { useDispatch, useSelector } from 'react-redux';
import { setCredentials } from '../store/slices/authSlice';
import type { RootState } from '../store';
import { useTheme } from '../context/ThemeContext';
import Tooltip from '@/components/ui/Tooltip';

import { getErrorMessage } from '../utils/errors';

const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { isAuthenticated, user } = useSelector((state: RootState) => state.auth);
  const { isDark, toggleTheme } = useTheme();
  const [login, { isLoading }] = useLoginMutation();
  const [forgotPassword, { isLoading: isRequestingReset }] = useForgotPasswordMutation();
  const [resetPassword, { isLoading: isResetting }] = useResetPasswordMutation();

  const [mode, setMode] = useState<'login' | 'forgot' | 'reset'>('login');
  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (isAuthenticated && user?.role === 'ADMIN') {
    return <Navigate to="/dashboard" replace />;
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      const result = await login({ email: email.trim(), password }).unwrap();
      dispatch(
        setCredentials({
          user: result.user,
          token: result.token,
          refreshToken: result.refreshToken ?? null,
        })
      );
      navigate('/dashboard', { replace: true });
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Login failed. Please verify your email and password.'));
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      const res = await forgotPassword({ email: email.trim() }).unwrap();
      setNotice(res.message || 'If the account exists, a verification code has been sent.');
      setMode('reset');
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Failed to request password reset code.'));
    }
  };

  const handleResendCode = async () => {
    if (!email.trim() || isRequestingReset) return;
    setError(null);
    setNotice(null);
    try {
      const res = await forgotPassword({ email: email.trim() }).unwrap();
      setNotice(res.message || 'A new verification code has been sent.');
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Failed to resend verification code.'));
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      const res = await resetPassword({
        email: email.trim(),
        resetToken: resetToken.trim(),
        newPassword,
      }).unwrap();
      setNotice(res.message || 'Password reset successfully. You can now sign in.');
      setPassword('');
      setResetToken('');
      setNewPassword('');
      setShowNewPassword(false);
      setMode('login');
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Failed to reset password.'));
    }
  };

  return (
    <div className="relative min-h-screen bg-background flex items-center justify-center p-6 selection:bg-primary/20 selection:text-primary">
      {/* Floating Theme Toggle */}
      <div className="absolute top-5 right-5 sm:top-6 sm:right-6">
        <Tooltip content={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"} side="left">
          <button
            type="button"
            onClick={toggleTheme}
            className="flex items-center gap-2 px-3 py-2 rounded-xl border border-border/60 bg-card/80 backdrop-blur-md hover:bg-muted text-muted-foreground hover:text-foreground transition-all shadow-xs text-xs font-medium cursor-pointer group"
          >
            {isDark ? (
              <>
                <Sun size={16} className="text-amber-400 group-hover:rotate-45 transition-transform" />
                <span>Light Mode</span>
              </>
            ) : (
              <>
                <Moon size={16} className="text-foreground group-hover:-rotate-12 transition-transform" />
                <span>Dark Mode</span>
              </>
            )}
          </button>
        </Tooltip>
      </div>

      <div className="w-full max-w-md animate-in fade-in-50 duration-300">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="relative mb-4 group">
            <div className="absolute -inset-1 bg-gradient-to-r from-rose-500 via-purple-600 to-amber-500 rounded-2xl blur-sm opacity-70 group-hover:opacity-100 transition duration-300 animate-pulse"></div>
            <div className="relative w-16 h-16 rounded-2xl flex items-center justify-center bg-slate-950 border border-primary/30 shadow-xl overflow-hidden">
              <img src="/admin-logo.png" alt="LexiNote Admin Command Center" className="w-full h-full object-cover" />
            </div>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            LexiNote <span className="text-xs font-extrabold uppercase px-2 py-0.5 rounded-md bg-primary/10 text-primary border border-primary/20">Admin Command</span>
          </h1>
          <p className="text-xs text-muted-foreground mt-1">Authenticate to access LexiNote Infrastructure & Operations</p>
        </div>

        <Card className="border-border/60 bg-card shadow-lg shadow-black/5 rounded-2xl overflow-hidden">
          <CardHeader className="text-center pt-8 pb-3">
            <CardTitle className="text-lg font-bold text-foreground">
              {mode === 'login' && 'Welcome Back'}
              {mode === 'forgot' && 'Reset Admin Password'}
              {mode === 'reset' && 'Enter Verification Code'}
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              {mode === 'login' && 'Enter your admin credentials to continue'}
              {mode === 'forgot' && 'We will send a 6-digit recovery code to your email'}
              {mode === 'reset' && 'Enter the code and choose a new password'}
            </CardDescription>
          </CardHeader>
          <CardContent className="p-8 pt-4">
            {error && (
              <div className="mb-5 p-3.5 bg-destructive/10 border border-destructive/20 rounded-xl flex items-center gap-2.5 text-destructive text-xs font-semibold">
                <AlertCircle size={16} className="shrink-0" />
                <p>{error}</p>
              </div>
            )}
            {notice && (
              <div className="mb-5 p-3.5 bg-emerald-500/10 border border-emerald-500/20 rounded-xl flex items-center gap-2.5 text-emerald-600 dark:text-emerald-400 text-xs font-semibold">
                <CheckCircle2 size={16} className="shrink-0" />
                <p>{notice}</p>
              </div>
            )}

            {mode === 'login' && (
              <form onSubmit={handleLogin} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="login-email" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Email Address</label>
                  <div className="relative group">
                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground group-focus-within:text-primary transition-colors" size={16} />
                    <Input
                      id="login-email"
                      type="email"
                      required
                      placeholder="admin@lexinote.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="bg-muted/40 border-border/80 rounded-lg h-10 pl-10 pr-4 text-xs font-medium text-foreground focus-visible:ring-1 focus-visible:ring-primary"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label htmlFor="login-password" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Password</label>
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setNotice(null);
                        setMode('forgot');
                      }}
                      className="text-[11px] font-medium text-primary hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative group">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground group-focus-within:text-primary transition-colors" size={16} />
                    <Input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="bg-muted/40 border-border/80 rounded-lg h-10 pl-10 pr-10 text-xs font-medium text-foreground focus-visible:ring-1 focus-visible:ring-primary"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                    >
                      {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={isLoading}
                  className="w-full h-10 font-semibold text-xs shadow-xs mt-2"
                >
                  {isLoading ? (
                    <div className="w-4 h-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin"></div>
                  ) : (
                    <>Sign In <ArrowRight size={15} className="ml-1" /></>
                  )}
                </Button>
              </form>
            )}

            {mode === 'forgot' && (
              <form onSubmit={handleForgotSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="forgot-email" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Admin Email</label>
                  <div className="relative group">
                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground group-focus-within:text-primary transition-colors" size={16} />
                    <Input
                      id="forgot-email"
                      type="email"
                      required
                      placeholder="admin@lexinote.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="bg-muted/40 border-border/80 rounded-lg h-10 pl-10 pr-4 text-xs font-medium text-foreground"
                    />
                  </div>
                </div>

                <Button type="submit" disabled={isRequestingReset} className="w-full h-10 font-semibold text-xs">
                  {isRequestingReset ? 'Sending code...' : 'Send Reset Code'}
                </Button>
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setNotice(null);
                    setMode('login');
                  }}
                  className="w-full flex items-center justify-center gap-1.5 text-xs text-muted-foreground hover:text-foreground pt-1 cursor-pointer"
                >
                  <ArrowLeft size={14} /> Back to Sign In
                </button>
              </form>
            )}

            {mode === 'reset' && (
              <form onSubmit={handleResetSubmit} className="space-y-4">
                <div className="p-2.5 rounded-lg bg-muted/40 border border-border/60 text-xs flex items-center justify-between gap-2">
                  <span className="text-muted-foreground truncate">
                    Resetting: <strong className="text-foreground">{email.trim() || 'Admin account'}</strong>
                  </span>
                  <button
                    type="button"
                    disabled={isRequestingReset}
                    onClick={() => void handleResendCode()}
                    className="text-[11px] font-semibold text-primary hover:underline shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    {isRequestingReset ? 'Sending...' : 'Resend code'}
                  </button>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="reset-token" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Verification Code</label>
                  <div className="relative group">
                    <KeyRound className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
                    <Input
                      id="reset-token"
                      type="text"
                      required
                      placeholder="6-digit code"
                      value={resetToken}
                      onChange={(e) => setResetToken(e.target.value)}
                      className="bg-muted/40 border-border/80 rounded-lg h-10 pl-10 pr-4 text-xs font-mono text-foreground"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="reset-new-password" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">New Password</label>
                  <div className="relative group">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
                    <Input
                      id="reset-new-password"
                      type={showNewPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      placeholder="At least 6 characters"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="bg-muted/40 border-border/80 rounded-lg h-10 pl-10 pr-10 text-xs font-medium text-foreground"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword((prev) => !prev)}
                      aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                    >
                      {showNewPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>

                <Button type="submit" disabled={isResetting} className="w-full h-10 font-semibold text-xs">
                  {isResetting ? 'Updating password...' : 'Reset Password'}
                </Button>
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setNotice(null);
                    setMode('login');
                  }}
                  className="w-full flex items-center justify-center gap-1.5 text-xs text-muted-foreground hover:text-foreground pt-1 cursor-pointer"
                >
                  <ArrowLeft size={14} /> Back to Sign In
                </button>
              </form>
            )}
          </CardContent>
        </Card>

        <p className="text-center mt-8 text-xs text-muted-foreground">
          Protected by LexiNote Admin Security
        </p>
      </div>
    </div>
  );
};

export default LoginPage;
