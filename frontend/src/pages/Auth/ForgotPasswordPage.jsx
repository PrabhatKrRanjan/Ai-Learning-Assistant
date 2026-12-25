import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import authService from '../../services/authService';
import AuthLayout from '../../components/auth/AuthLayout';
import { Mail, ArrowRight, ArrowLeft, CheckCircle2 } from 'lucide-react';
import toast from 'react-hot-toast';

const ForgotPasswordPage = () => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim()) {
      setError('Please enter your email address.');
      return;
    }

    setLoading(true);
    try {
      const res = await authService.forgotPassword(email.trim());
      setSubmitted(true);
      toast.success(res.message || 'Reset link sent if account exists.');
    } catch (err) {
      const message = err.error || err.message || 'Failed to send reset link.';
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title={submitted ? 'Check your inbox' : 'Forgot password?'}
      subtitle={
        submitted
          ? 'If an account matches that email, we sent a password reset link.'
          : 'Enter your registered email and we will send you a reset link.'
      }
      footer={
        !submitted && (
          <div className="text-center">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-(--accent-text) hover:underline"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Sign in
            </Link>
          </div>
        )
      }
    >
      {submitted ? (
        <div className="text-center space-y-5">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-xl bg-(--accent-soft) border border-(--accent-border) text-(--accent)">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <p className="text-[14px] text-(--text-secondary) leading-relaxed">
            The reset link expires in <strong className="text-(--text-primary)">15 minutes</strong>.
            Check your spam folder if it doesn&apos;t appear soon.
          </p>
          <Link
            to="/login"
            className="inline-flex items-center justify-center gap-2 w-full h-12 bg-(--accent) hover:bg-(--accent-hover) text-white text-[15px] font-semibold rounded-xl transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Sign in
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-1.5">
            <label htmlFor="forgot-email" className="block text-[13px] font-semibold text-(--text-primary)">
              Email address
            </label>
            <div className="relative">
              <Mail className="w-[18px] h-[18px] text-(--text-muted) absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="forgot-email"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError('');
                }}
                className="w-full h-12 pl-11 pr-4 border border-(--border-strong) rounded-xl bg-(--bg-app) text-(--text-primary) placeholder:text-(--text-muted) text-[15px] focus:outline-none focus:border-(--accent) focus:ring-3 focus:ring-(--accent)/15 focus:bg-(--bg-surface) transition-all"
                placeholder="you@example.com"
                required
              />
            </div>
          </div>

          {error && (
            <div className="rounded-xl bg-red-500/10 border border-red-500/25 px-3.5 py-2.5">
              <p className="text-[13px] text-red-600 dark:text-red-400 font-medium leading-snug">
                {error}
              </p>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="group w-full h-12 bg-(--accent) hover:bg-(--accent-hover) text-white text-[15px] font-semibold rounded-xl transition-all disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Sending link...
              </>
            ) : (
              <>
                Send Reset Link
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </>
            )}
          </button>
        </form>
      )}
    </AuthLayout>
  );
};

export default ForgotPasswordPage;
