import { EMAIL_PATTERN, sanitizeEmail } from '../../utils/validators';
import { Eye, EyeOff, KeyRound, Mail } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, getApiErrorMessage } from '../../services/api';
import { useAppDispatch } from '../../store/store';
import { addToast } from '../../store/uiSlice';

export function ForgotPasswordPage() {
  const dispatch = useAppDispatch();
  const [searchParams] = useSearchParams();
  const urlToken = searchParams.get('token') || '';

  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [token, setToken] = useState(urlToken);
  const [resetMode, setResetMode] = useState(urlToken ? 'token' : 'otp');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [step, setStep] = useState(urlToken ? 'reset' : 'request');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (urlToken) {
      setToken(urlToken);
      setResetMode('token');
      setStep('reset');
    }
  }, [urlToken]);

  const sendOtpRequest = async () => {
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      dispatch(addToast({ type: 'error', message: 'Please enter your registered email address' }));
      return;
    }
    if (loading) return;
    setLoading(true);
    try {
      const res = await api.post('/auth/forgot-password', { email: cleanEmail });
      const data = res.data?.data || {};
      if (data.devOtp) {
        setOtp(data.devOtp);
        setResetMode('otp');
      } else if (data.devResetToken) {
        setToken(data.devResetToken);
        setResetMode('token');
      } else {
        setResetMode('otp');
      }
      dispatch(
        addToast({
          type: 'success',
          message: 'If this email is registered, a 6-digit OTP & reset link has been sent to your inbox.',
        })
      );
      setStep('reset');
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
    } finally {
      setLoading(false);
    }
  };

  const handleRequest = async (e) => {
    e.preventDefault();
    await sendOtpRequest();
  };

  const handleReset = async (e) => {
    e.preventDefault();
    if (loading) return;
    if (!newPassword.trim() || newPassword.length < 6) {
      dispatch(addToast({ type: 'error', message: 'Password must be at least 6 characters (not blank)' }));
      return;
    }
    if (newPassword !== confirmPassword) {
      dispatch(addToast({ type: 'error', message: 'New password and confirm password do not match' }));
      return;
    }
    if (resetMode === 'otp') {
      if (!email.trim()) {
        dispatch(addToast({ type: 'error', message: 'Please enter your registered email address first' }));
        setStep('request');
        return;
      }
      if (!/^\d{6}$/.test(otp.trim())) {
        dispatch(addToast({ type: 'error', message: 'Please enter the 6-digit OTP sent to your email' }));
        return;
      }
    }
    if (resetMode === 'token' && token.trim().length < 10) {
      dispatch(addToast({ type: 'error', message: 'Please enter a valid reset token' }));
      return;
    }
    setLoading(true);
    try {
      const payload =
        resetMode === 'token'
          ? { token: token.trim(), newPassword }
          : { email: email.trim(), otp: otp.trim(), newPassword };
      await api.post('/auth/reset-password', payload);
      dispatch(addToast({ type: 'success', message: 'Password reset successful! You can now sign in.' }));
      setStep('done');
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FFFDF5] px-4 py-10">
      <div className="card w-full max-w-md p-6">
        <div className="flex items-center gap-2.5 text-[#14532D]">
          <img src="/logo.jpg" alt="Suddhanta Dairy" className="h-9 w-9 rounded-lg border border-[#E5E7EB] bg-white object-cover" />
          <span className="font-bold">SUDDHANTA DAIRY</span>
        </div>
        <h2 className="mt-4 text-lg font-bold text-[#1F2937]">Password Recovery</h2>
        <p className="mt-1 text-xs text-[#64748B]">
          {step === 'request'
            ? 'Enter your registered email address to receive a 6-digit OTP and password reset link.'
            : step === 'reset'
            ? resetMode === 'token'
              ? 'Enter your new password below to complete the reset.'
              : `Enter the 6-digit OTP sent to ${email || 'your email'} (check Spam/Junk folder too).`
            : 'Your password has been updated successfully.'}
        </p>

        {step === 'request' && (
          <form onSubmit={handleRequest} autoComplete="off" className="mt-4 space-y-4">
            <div>
              <label className="label-text">Account Email</label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#64748B]" />
                <input
                  type="email"
                  autoComplete="off"
                  required
                  pattern={EMAIL_PATTERN}
                  title="Enter a valid email address (e.g. name@gmail.com)"
                  value={email}
                  onChange={(e) => setEmail(sanitizeEmail(e.target.value))}
                  className="input-field pl-9"
                  placeholder="Enter your registered email"
                />
              </div>
            </div>
            <button type="submit" disabled={loading} className="btn-primary w-full">
              {loading ? 'Sending OTP Email...' : 'Send Reset OTP to Email'}
            </button>
          </form>
        )}

        {step === 'reset' && (
          <form onSubmit={handleReset} autoComplete="off" className="mt-4 space-y-4">
            {resetMode === 'otp' ? (
              <div>
                <div className="flex items-center justify-between">
                  <label className="label-text mb-1">6-Digit Email OTP</label>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={sendOtpRequest}
                    className="text-xs font-semibold text-[#166534] hover:underline disabled:opacity-50"
                  >
                    Resend OTP
                  </button>
                </div>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#64748B]" />
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    autoComplete="one-time-code"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    className="input-field pl-9 font-mono tracking-widest"
                    placeholder="Enter 6-digit OTP"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="label-text">Reset Token</label>
                <input
                  required
                  minLength={10}
                  autoComplete="off"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  className="input-field font-mono text-xs"
                  placeholder="Paste reset token"
                />
              </div>
            )}

            <div>
              <label className="label-text">New Password</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="input-field pr-10"
                  placeholder="Minimum 6 characters"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2.5 top-2 text-[#64748B] hover:text-[#1F2937]"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="label-text">Confirm New Password</label>
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="input-field"
                placeholder="Re-enter new password"
              />
            </div>

            <button type="submit" disabled={loading} className="btn-primary w-full">
              {loading ? 'Updating Password...' : 'Set New Password'}
            </button>

            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => {
                  setStep('request');
                  setOtp('');
                  setToken('');
                  setNewPassword('');
                  setConfirmPassword('');
                  setShowPassword(false);
                }}
                className="text-[#64748B] hover:text-[#1F2937] hover:underline"
              >
                Use different email
              </button>
              {email.trim() ? (
                <button
                  type="button"
                  onClick={() => setResetMode((m) => (m === 'otp' ? 'token' : 'otp'))}
                  className="text-[#166534] hover:underline"
                >
                  {resetMode === 'otp' ? 'Have a reset token?' : 'Use 6-digit OTP instead'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setStep('request');
                    setResetMode('otp');
                  }}
                  className="text-[#166534] hover:underline"
                >
                  Request Email OTP instead
                </button>
              )}
            </div>
          </form>
        )}

        {step === 'done' && (
          <div className="mt-4 space-y-3 text-sm">
            <p className="font-medium text-emerald-700">Your password has been updated. Please sign in with your new password.</p>
            <Link to="/login" className="btn-primary w-full text-center">
              Return to Sign In
            </Link>
          </div>
        )}

        <div className="mt-5 text-center text-xs">
          <Link to="/login" className="text-[#166534] hover:underline">
            Back to Login
          </Link>
        </div>
      </div>
    </div>
  );
}
