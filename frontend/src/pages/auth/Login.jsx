import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import {
  FiMail, FiLock, FiArrowRight, FiEye, FiEyeOff, FiUser, FiBriefcase, FiShield
} from 'react-icons/fi';
import useAuthStore from '../../store/authStore';

const Login = () => {
  const { register, handleSubmit, setValue, formState: { errors } } = useForm();
  const { login, isLoading } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);

  const onSubmit = async (data) => {
    try {
      const result = await login(data);
      const dashboardRoute = result.role === 'worker'
        ? '/dashboard/worker'
        : result.role === 'employer'
        ? '/dashboard/employer'
        : '/dashboard/admin';

      const fromState = location.state?.from;
      const rawTarget = typeof fromState === 'string'
        ? fromState
        : fromState?.pathname
          ? `${fromState.pathname}${fromState.search || ''}`
          : null;

      const isValidTarget =
        rawTarget &&
        rawTarget.startsWith('/') &&
        !rawTarget.startsWith('/auth') &&
        (!rawTarget.startsWith('/dashboard/') || rawTarget.startsWith(`/dashboard/${result.role}`));

      navigate(isValidTarget ? rawTarget : dashboardRoute, { replace: true });
    } catch (error) {
      console.error('Login error:', error);
    }
  };

  return (
    <div className="p-8 md:p-10">
      <div className="text-center mb-8">
        <h1 className="text-3xl font-heading font-bold text-slate-900 mb-2">
          Welcome Back
        </h1>
        <p className="text-slate-600 text-sm">Sign in to continue to your dashboard</p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        {/* Email */}
        <div>
          <label htmlFor="login-email" className="label">Email Address</label>
          <div className="relative">
            <FiMail className="absolute left-4 top-1/2 transform -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              aria-invalid={Boolean(errors.email)}
              {...register('email', {
                required: 'Email is required',
                pattern: {
                  value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                  message: 'Invalid email address',
                },
              })}
              className="input pl-11"
              placeholder="your@email.com"
            />
          </div>
          {errors.email && (
            <p className="text-rose-600 text-xs font-medium mt-1.5" role="alert">{errors.email.message}</p>
          )}
        </div>

        {/* Password */}
        <div>
          <label htmlFor="login-password" className="label">Password</label>
          <div className="relative">
            <FiLock className="absolute left-4 top-1/2 transform -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              aria-invalid={Boolean(errors.password)}
              {...register('password', {
                required: 'Password is required',
              })}
              className="input pl-11 pr-12"
              placeholder="Enter your password"
            />
            <button
              type="button"
              onClick={() => setShowPassword(prev => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[38px] min-h-[38px] flex items-center justify-center text-slate-500 hover:text-slate-800 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
            >
              {showPassword ? <FiEyeOff size={18} aria-hidden="true" /> : <FiEye size={18} aria-hidden="true" />}
            </button>
          </div>
          {errors.password && (
            <p className="text-rose-600 text-xs font-medium mt-1.5" role="alert">{errors.password.message}</p>
          )}
        </div>

        {/* Forgot Password */}
        <div className="text-right">
          <Link
            to="/auth/forgot-password"
            className="text-primary-700 hover:text-primary-800 text-sm font-semibold transition-colors"
          >
            Forgot Password?
          </Link>
        </div>

        {/* Submit Button */}
        <button
          type="submit"
          disabled={isLoading}
          className="btn btn-primary w-full"
        >
          {isLoading ? (
            <div className="spinner border-white"></div>
          ) : (
            <>
              Login
              <FiArrowRight aria-hidden="true" />
            </>
          )}
        </button>
      </form>

      {/* Quick Demo Accounts (collapsed neatly to keep production login clean) */}
      <details className="mt-6 pt-4 border-t border-stone-200 group">
        <summary className="text-xs font-medium text-stone-500 hover:text-stone-800 cursor-pointer list-none flex items-center justify-center gap-1.5 select-none">
          <span>Testing locally? Fill a demo account</span>
        </summary>
        <div className="grid grid-cols-3 gap-2 mt-3">
          <button
            type="button"
            onClick={() => {
              setValue('email', 'kailas62827@gmail.com');
              setValue('password', 'password');
            }}
            className="flex items-center justify-center gap-1.5 p-2 min-h-[38px] text-xs font-medium text-stone-700 bg-stone-50 hover:bg-stone-100 rounded-lg border border-stone-200 transition-colors"
          >
            <FiUser className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Worker</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setValue('email', '00kailas000@gmail.com');
              setValue('password', 'password');
            }}
            className="flex items-center justify-center gap-1.5 p-2 min-h-[38px] text-xs font-medium text-stone-700 bg-stone-50 hover:bg-stone-100 rounded-lg border border-stone-200 transition-colors"
          >
            <FiBriefcase className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Employer</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setValue('email', 'admin@skillconnect-test.com');
              setValue('password', 'Admin@1234');
            }}
            className="flex items-center justify-center gap-1.5 p-2 min-h-[38px] text-xs font-medium text-stone-700 bg-stone-50 hover:bg-stone-100 rounded-lg border border-stone-200 transition-colors"
          >
            <FiShield className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Admin</span>
          </button>
        </div>
      </details>

      {/* Sign Up Link */}
      <div className="mt-6 text-center">
        <p className="text-slate-600 text-sm">
          Don&apos;t have an account?{' '}
          <Link
            to="/auth/signup"
            className="text-primary-700 hover:text-primary-800 font-semibold transition-colors"
          >
            Sign Up
          </Link>
        </p>
      </div>

      {/* Back to Home */}
      <div className="mt-3 text-center">
        <Link
          to="/"
          className="text-slate-500 hover:text-slate-800 text-xs font-medium transition-colors"
        >
          Back to Home
        </Link>
      </div>
    </div>
  );
};

export default Login;
