import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { EMAIL_PATTERN, sanitizeEmail, sanitizeName, sanitizePhone } from '../../utils/validators';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { clearAuthError, registerCustomer } from '../../store/authSlice';
import { useAppDispatch, useAppSelector } from '../../store/store';
const registerSchema = z.object({
    name: z.string().min(2, 'Full name required'),
    email: z.string().email('Valid email required'),
    phone: z.string().min(8, 'Valid phone required'),
    password: z.string().min(6, 'Minimum 6 characters'),
});
export function RegisterPage() {
    const dispatch = useAppDispatch();
    const navigate = useNavigate();
    const { user, loading, error } = useAppSelector((s) => s.auth);
    const { register, handleSubmit, formState: { errors }, } = useForm({
        resolver: zodResolver(registerSchema),
    });
    useEffect(() => {
        dispatch(clearAuthError());
    }, [dispatch]);
    useEffect(() => {
        if (user)
            navigate('/', { replace: true });
    }, [user, navigate]);
    const onSubmit = async (data) => {
        await dispatch(registerCustomer(data));
    };
    return (<div className="flex min-h-screen items-center justify-center bg-[#FFFDF5] px-4 py-10">
      <div className="w-full max-w-md space-y-5">
        <div className="text-center">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <img src="/logo.jpg" alt="Suddhanta Dairy" className="h-11 w-11 rounded-xl border border-[#E5E7EB] bg-white object-cover"/>
            <span className="text-xl font-bold text-[#14532D]">SUDDHANTA DAIRY</span>
          </Link>
        </div>

        <div className="card p-6 sm:p-7">
          <h2 className="text-lg font-bold text-[#1F2937]">Create Customer Account</h2>
          <p className="mt-1 text-xs text-[#64748B]">Order fresh dairy online for home delivery or shop pickup.</p>

          {error && (<div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {error}
            </div>)}

          <form onSubmit={handleSubmit(onSubmit)} autoComplete="off" className="mt-5 space-y-4">
            <div>
              <label className="label-text">Full Name</label>
              <input required minLength={2} title="Enter letters only (at least 2 characters)" className="input-field" autoComplete="off" placeholder="Enter your full name" {...register('name', { onChange: (e) => { e.target.value = sanitizeName(e.target.value); } })}/>
              {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name.message}</p>}
            </div>
            <div>
              <label className="label-text">Mobile Number</label>
              <input type="tel" inputMode="numeric" maxLength={10} pattern="\d{10}" title="Enter a valid 10-digit mobile number" className="input-field" autoComplete="off" placeholder="Enter 10-digit mobile number" {...register('phone', { onChange: (e) => { e.target.value = sanitizePhone(e.target.value); } })}/>
              {errors.phone && <p className="mt-1 text-xs text-red-600">{errors.phone.message}</p>}
            </div>
            <div>
              <label className="label-text">Email</label>
              <input type="email" pattern={EMAIL_PATTERN} title="Enter a valid email address (e.g. name@gmail.com)" className="input-field" autoComplete="new-password" placeholder="Enter your email address" {...register('email', { onChange: (e) => { e.target.value = sanitizeEmail(e.target.value); } })}/>
              {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>}
            </div>
            <div>
              <label className="label-text">Password</label>
              <input type="password" className="input-field" autoComplete="new-password" placeholder="Min 6 characters" {...register('password')}/>
              {errors.password && <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>}
            </div>
            <button type="submit" disabled={loading} className="btn-primary w-full py-2.5">
              {loading ? 'Creating account...' : 'Register'}
            </button>
          </form>

          <p className="mt-4 text-center text-xs text-[#64748B]">
            Already registered?{' '}
            <Link to="/login" className="font-semibold text-[#166534] hover:underline">
              Sign In
            </Link>
          </p>
        </div>
      </div>
    </div>);
}
