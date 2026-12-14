import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { clearAuthError, loginUser } from '../../store/authSlice';
import { useAppDispatch, useAppSelector } from '../../store/store';
import { getHomeRouteForRole } from '../../utils/format';
const loginSchema = z.object({
    email: z.string().email('Enter a valid email'),
    password: z.string().min(1, 'Password is required'),
});
const DEMO_ROLES = [
    { label: 'Super Admin', email: 'admin@suddhantadairy.com', pass: 'Admin@123' },
    { label: 'Plant Admin', email: 'plant1@suddhantadairy.com', pass: 'Plant@123' },
    { label: 'Shop 1 (Kothrud)', email: 'shop1@suddhantadairy.com', pass: 'Shop@123' },
    { label: 'Shop 2 (Baner)', email: 'shop2@suddhantadairy.com', pass: 'Shop@123' },
    { label: 'Delivery Boy 1', email: 'delivery1@suddhantadairy.com', pass: 'Delivery@123' },
    { label: 'Online Customer', email: 'customer@suddhantadairy.com', pass: 'Customer@123' },
];
export function LoginPage() {
    const dispatch = useAppDispatch();
    const navigate = useNavigate();
    const { user, loading, error } = useAppSelector((s) => s.auth);
    const [showPassword, setShowPassword] = useState(false);
    const { register, handleSubmit, setValue, formState: { errors }, } = useForm({
        resolver: zodResolver(loginSchema),
    });
    useEffect(() => {
        dispatch(clearAuthError());
    }, [dispatch]);
    useEffect(() => {
        if (user) {
            navigate(getHomeRouteForRole(user.role), { replace: true });
        }
    }, [user, navigate]);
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

          <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4">
            <div>
              <label className="label-text">Email Address</label>
              <div className="relative">
                <Mail className="absolute left-3 top-2.5 h-4 w-4 text-[#64748B]"/>
                <input type="email" placeholder="name@suddhantadairy.com" className="input-field pl-9" {...register('email')}/>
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
                <input type={showPassword ? 'text' : 'password'} placeholder="••••••••" className="input-field pl-9 pr-10" {...register('password')}/>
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

        {import.meta.env.DEV && (<div className="card border-dashed border-[#166534]/30 bg-[#F0FDF4] p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#14532D]">
              Quick Fill (Seeded Test Roles)
            </p>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              {DEMO_ROLES.map((r) => (<button key={r.email} type="button" onClick={() => {
                    setValue('email', r.email);
                    setValue('password', r.pass);
                }} className="rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-left text-xs font-medium text-[#1F2937] hover:border-[#166534] hover:text-[#166534]">
                  {r.label}
                </button>))}
            </div>
          </div>)}
      </div>
    </div>);
}
