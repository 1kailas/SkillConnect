import { useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { FiLock, FiCheckCircle, FiAlertCircle, FiArrowRight, FiEye, FiEyeOff } from 'react-icons/fi';
import toast from 'react-hot-toast';
import api from '../../lib/axios';
import useAuthStore from '../../store/authStore';

const ResetPassword = () => {
  const { token } = useParams();
  const navigate = useNavigate();
  const { setUser } = useAuthStore();
  const { register, handleSubmit, watch, formState: { errors } } = useForm();
  const [loading, setLoading] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const password = watch('password');

  const onSubmit = async (data) => {
    if (!token) {
      toast.error('Invalid or missing password reset token');
      return;
    }

    try {
      setLoading(true);
      const res = await api.post(`/auth/reset-password/${encodeURIComponent(token)}`, {
        password: data.password
      });

      setCompleted(true);
      toast.success('Your password has been successfully reset!');

      // If token and user data returned, auto-hydrate session after brief feedback
      const userData = res.data?.data;
      if (userData?.token) {
        const targetDashboard = userData.role === 'admin'
          ? '/dashboard/admin'
          : userData.role === 'employer'
          ? '/dashboard/employer'
          : '/dashboard/worker';
        setTimeout(() => {
          if (typeof setUser === 'function') {
            setUser(userData);
          }
          navigate(targetDashboard, { replace: true });
        }, 1200);
      } else {
        setTimeout(() => {
          navigate('/auth/login');
        }, 2000);
      }
    } catch (error) {
      console.error('Reset password error:', error);
      const msg = error.response?.data?.message || 'Password reset link is invalid or expired. Please request a new one.';
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-8 md:p-10">
      <div className="text-center mb-8">
        <h2 className="text-3xl font-heading font-bold text-slate-900 mb-2">
          New Password
        </h2>
        <p className="text-slate-500 text-sm">
          Please enter your new password to regain access to your account.
        </p>
      </div>

      {completed ? (
        <div className="text-center space-y-4">
          <div className="w-14 h-14 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto text-2xl font-bold">
            <FiCheckCircle />
          </div>
          <h3 className="font-bold text-slate-900 text-lg">Password Changed Successfully!</h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Your credentials have been securely updated. Redirecting to login...
          </p>
          <Link
            to="/auth/login"
            className="btn btn-primary w-full text-xs font-semibold py-2.5 mt-2"
          >
            Go to Login Now <FiArrowRight />
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          {/* New Password */}
          <div>
            <label htmlFor="reset-password" className="label">New Password</label>
            <div className="relative">
              <FiLock className="absolute left-4 top-1/2 transform -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input
                id="reset-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                {...register('password', {
                  required: 'New password is required',
                  minLength: {
                    value: 6,
                    message: 'Password must be at least 6 characters',
                  },
                })}
                className="input pl-12 pr-12"
                placeholder="At least 6 characters"
                autoFocus
              />
              <button
                type="button"
                onClick={() => setShowPassword(prev => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[38px] min-h-[38px] flex items-center justify-center text-slate-500 hover:text-slate-800 rounded-lg"
              >
                {showPassword ? <FiEyeOff size={18} aria-hidden="true" /> : <FiEye size={18} aria-hidden="true" />}
              </button>
            </div>
            {errors.password && (
              <p className="text-rose-600 text-xs mt-1 ml-1 font-medium" role="alert">{errors.password.message}</p>
            )}
          </div>

          {/* Confirm Password */}
          <div>
            <label htmlFor="reset-confirm-password" className="label">Confirm New Password</label>
            <div className="relative">
              <FiLock className="absolute left-4 top-1/2 transform -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input
                id="reset-confirm-password"
                type={showConfirmPassword ? 'text' : 'password'}
                autoComplete="new-password"
                {...register('confirmPassword', {
                  required: 'Please confirm your password',
                  validate: value => value === password || 'Passwords do not match',
                })}
                className="input pl-12 pr-12"
                placeholder="Repeat your new password"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(prev => !prev)}
                aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[38px] min-h-[38px] flex items-center justify-center text-slate-500 hover:text-slate-800 rounded-lg"
              >
                {showConfirmPassword ? <FiEyeOff size={18} aria-hidden="true" /> : <FiEye size={18} aria-hidden="true" />}
              </button>
            </div>
            {errors.confirmPassword && (
              <p className="text-rose-600 text-xs mt-1 ml-1 font-medium" role="alert">{errors.confirmPassword.message}</p>
            )}
          </div>

          {/* Token Validity Notice */}
          {!token && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-center gap-2 text-xs text-amber-800">
              <FiAlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>No reset token detected in the URL. Please verify your link.</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading || !token}
            className="btn btn-primary w-full text-sm font-semibold py-3"
          >
            {loading ? (
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
            ) : (
              <>
                Update Password &amp; Sign In <FiArrowRight />
              </>
            )}
          </button>

          <div className="text-center pt-2">
            <Link
              to="/auth/login"
              className="text-xs font-semibold text-slate-500 hover:text-primary-600 transition-colors"
            >
              Remember your password? Sign in instead
            </Link>
          </div>
        </form>
      )}
    </div>
  );
};

export default ResetPassword;
