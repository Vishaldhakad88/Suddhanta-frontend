import { FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, getApiErrorMessage } from '../../services/api';
import { addToast } from '../../store/uiSlice';
import { useAppDispatch } from '../../store/store';

export function ForgotPasswordPage() {
  const dispatch = useAppDispatch();
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [step, setStep] = useState<'request' | 'reset' | 'done'>('request');
  const [loading, setLoading] = useState(false);

  const handleRequest = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/auth/forgot-password', { email });
      if (res.data.data?.devResetToken) {
        setToken(res.data.data.devResetToken);
      }
      dispatch(addToast({ type: 'success', message: 'Reset instructions generated' }));
      setStep('reset');
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/auth/reset-password', { token, newPassword });
      dispatch(addToast({ type: 'success', message: 'Password reset successful!' }));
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
        <h2 className="mt-4 text-lg font-bold">Password Recovery</h2>

        {step === 'request' && (
          <form onSubmit={handleRequest} className="mt-4 space-y-4">
            <div>
              <label className="label-text">Account Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input-field"
                placeholder="Enter your registered email"
              />
            </div>
            <button type="submit" disabled={loading} className="btn-primary w-full">
              {loading ? 'Sending...' : 'Request Reset Token'}
            </button>
          </form>
        )}

        {step === 'reset' && (
          <form onSubmit={handleReset} className="mt-4 space-y-4">
            <div>
              <label className="label-text">Reset Token</label>
              <input
                required
                value={token}
                onChange={(e) => setToken(e.target.value)}
                className="input-field"
                placeholder="Paste reset token"
              />
            </div>
            <div>
              <label className="label-text">New Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="input-field"
                placeholder="Minimum 6 characters"
              />
            </div>
            <button type="submit" disabled={loading} className="btn-primary w-full">
              {loading ? 'Resetting...' : 'Set New Password'}
            </button>
          </form>
        )}

        {step === 'done' && (
          <div className="mt-4 space-y-3 text-sm">
            <p className="text-emerald-700">Your password has been updated.</p>
            <Link to="/login" className="btn-primary w-full">
              Return to Sign In
            </Link>
          </div>
        )}

        <div className="mt-4 text-center text-xs">
          <Link to="/login" className="text-[#166534] hover:underline">
            Back to Login
          </Link>
        </div>
      </div>
    </div>
  );
}
