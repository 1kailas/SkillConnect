import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { FiMail, FiArrowLeft, FiCheckCircle, FiSend } from 'react-icons/fi';
import toast from 'react-hot-toast';
import api from '../../lib/axios';

const ForgotPassword = () => {
  const { register, handleSubmit, formState: { errors } } = useForm();
  const [loading, setLoading] = useState(false);
  const [successInfo, setSuccessInfo] = useState(null);

  const onSubmit = async (data) => {
    try {
      setLoading(true);
      const res = await api.post('/auth/forgot-password', { email: data.email });
      setSuccessInfo(res.data?.data || { resetUrl: null });
      toast.success('Password reset instructions generated successfully!');
    } catch (error) {
      console.error('Forgot password error:', error);
      const message = error.response?.data?.message || 'Failed to process request';
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-8 md:p-10">
      <div className="text-center mb-8">
        <h2 className="text-3xl font-heading font-bold text-slate-900 mb-2">
          Reset Password
        </h2>
        <p className="text-slate-500 text-sm">
          Enter your registered email address to receive password reset instructions.
        </p>
      </div>

      {successInfo ? (
        <div className="space-y-6">
          <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-start gap-3">
            <FiCheckCircle className="w-6 h-6 text-emerald-600 flex-shrink-0 mt-0.5" />
            <div>
              <h4 className="font-semibold text-emerald-900 text-sm">Reset Link Ready</h4>
              <p className="text-xs text-emerald-700 mt-1 leading-relaxed">
                If an account with that email exists, password reset instructions have been generated.
              </p>
            </div>
          </div>

          {successInfo.resetToken && (
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 block">
                Instant Development Access
              </span>
              <p className="text-xs text-slate-600 leading-relaxed">
                You can use the direct link below to reset your password immediately:
              </p>
              <Link
                to={`/auth/reset-password/${successInfo.resetToken}`}
                className="btn btn-primary w-full text-xs font-semibold py-2.5 mt-2 shadow-none"
              >
                Proceed to Reset Password Page →
              </Link>
            </div>
          )}

          <div className="text-center pt-2">
            <Link
              to="/auth/login"
              className="inline-flex items-center gap-2 text-sm font-semibold text-primary-600 hover:text-primary-700"
            >
              <FiArrowLeft /> Back to Login
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <div>
            <label htmlFor="forgot-email" className="label">Registered Email Address</label>
            <div className="relative">
              <FiMail className="absolute left-4 top-1/2 transform -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input
                id="forgot-email"
                type="email"
                autoComplete="email"
                {...register('email', {
                  required: 'Email address is required',
                  pattern: {
                    value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                    message: 'Please enter a valid email address',
                  },
                })}
                className="input pl-12"
                placeholder="your.email@example.com"
                autoFocus
              />
            </div>
            {errors.email && (
              <p className="text-rose-600 text-xs mt-1 ml-1 font-medium" role="alert">{errors.email.message}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn btn-primary w-full text-sm font-semibold py-3"
          >
            {loading ? (
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
            ) : (
              <>
                <FiSend className="w-4 h-4" /> Send Reset Instructions
              </>
            )}
          </button>

          <div className="text-center pt-2">
            <Link
              to="/auth/login"
              className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-primary-600 transition-colors"
            >
              <FiArrowLeft className="w-4 h-4" /> Back to Sign In
            </Link>
          </div>
        </form>
      )}
    </div>
  );
};

export default ForgotPassword;
