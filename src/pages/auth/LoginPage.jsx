import { zodResolver } from '@hookform/resolvers/zod';
import { EMAIL_PATTERN, sanitizeEmail } from '../../utils/validators';
import { Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { clearAuthError, loginUser } from '../../store/authSlice';
import { useAppDispatch, useAppSelector } from '../../store/store';
import { getHomeRouteForRole } from '../../utils/format';
const loginSchema = z.object({
    email: z.string().email('Enter a valid email'),
    password: z.string().min(1, 'Password is required'),
});
export function LoginPage() {
    const dispatch = useAppDispatch();
    const navigate = useNavigate();
    const location = useLocation();
    const { user, loading, error } = useAppSelector((s) => s.auth);
    const [showPassword, setShowPassword] = useState(false);
    const { register, handleSubmit, reset, formState: { errors }, } = useForm({
        resolver: zodResolver(loginSchema),
        defaultValues: { email: '', password: '' },
    });
    useEffect(() => {
        dispatch(clearAuthError());
        reset({ email: '', password: '' });
    }, [dispatch, reset]);
    useEffect(() => {
        if (user) {
            const fromPath = location.state?.from;
            const skipFrom = !fromPath || ['/login', '/register', '/forgot-password'].includes(fromPath) || (user.role !== 'CUSTOMER' && fromPath === '/checkout');
            const target = !skipFrom
                ? fromPath
                : getHomeRouteForRole(user.role);
            navigate(target, { replace: true });
        }
    }, [user, navigate, location.state]);
    const onSubmit = async (data) => {
        await dispatch(loginUser(data));
    };
    return (<div className="flex min-h-screen items-center justify-center bg-[#FFFDF5] px-4 py-10">
      <div className="w-full max-w-md space-y-5">
        <div className="text-center">
          <Link to="/" className="inline-flex items-center gap-3">
            <img src="/logo.jpg" alt="Suddhanta Dairy" className="h-12 w-12 rounded-xl border border-[#E5E7EB] bg-white object-cover"/>
            <div className="text-left">
              <p className="text-xl font-bold tracking-tight text-[#14532D]">SUDDHANTA DAIRY</p>
              <p className="text-xs text-[#64748B]">Unified ERP, POS & Storefront</p>
            </div>
          </Link>
        </div>

        <div className="card p-6 sm:p-7">
          <h2 className="text-lg font-bold text-[#1F2937]">Sign in to your account</h2>
          <p className="mt-1 text-xs text-[#64748B]">
            Staff, Plant, Shop, Delivery & Customer accounts use one unified sign-in.
          </p>

          {error && (<div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {error}
            </div>)}

          <form onSubmit={handleSubmit(onSubmit)} autoComplete="off" className="mt-5 space-y-4">
            <div>
              <label className="label-text">Email Address</label>
              <div className="relative">
                <Mail className="absolute left-3 top-2.5 h-4 w-4 text-[#64748B]"/>
                <input type="email" pattern={EMAIL_PATTERN} title="Enter a valid email address (e.g. name@gmail.com)" autoComplete="off" placeholder="Enter your email" className="input-field pl-9" {...register('email', { onChange: (e) => { e.target.value = sanitizeEmail(e.target.value); } })}/>
              </div>
              {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>}
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="label-text">Password</label>
                <Link to="/forgot-password" className="text-xs font-medium text-[#166534] hover:underline">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="absolute left-3 top-2.5 h-4 w-4 text-[#64748B]"/>
                <input type={showPassword ? 'text' : 'password'} autoComplete="new-password" placeholder="Enter your password" className="input-field pl-9 pr-10" {...register('password')}/>
                <button type="button" onClick={() => setShowPassword((prev) => !prev)} aria-label={showPassword ? 'Hide password' : 'Show password'} className="absolute right-3 top-2.5 text-[#64748B] hover:text-[#1F2937]">
                  {showPassword ? <EyeOff className="h-4 w-4"/> : <Eye className="h-4 w-4"/>}
                </button>
              </div>
              {errors.password && <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>}
            </div>

            <button type="submit" disabled={loading} className="btn-primary w-full py-2.5">
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <div className="mt-5 border-t border-[#E5E7EB] pt-4 text-center text-xs text-[#64748B]">
            New customer?{' '}
            <Link to="/register" className="font-semibold text-[#166534] hover:underline">
              Create Customer Account
            </Link>
          </div>
        </div>
      </div>
    </div>);
}
