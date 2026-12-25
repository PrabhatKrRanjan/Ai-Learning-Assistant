import React, { useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import authService from '../../services/authService';
import AuthLayout from '../../components/auth/AuthLayout';
import {
  getPasswordChecks,
  isStrongPassword,
  STRONG_PASSWORD_MESSAGE,
} from '../../utils/passwordValidation';
import { Lock, ArrowRight, ArrowLeft, CheckCircle2, Circle } from 'lucide-react';
import toast from 'react-hot-toast';

const ResetPasswordPage = () => {
  const { token } = useParams();
  const navigate = useNavigate();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!isStrongPassword(password)) {
      setError(STRONG_PASSWORD_MESSAGE);
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await authService.resetPassword(token, password);
      toast.success(res.message || 'Password reset successfully!');
      navigate('/login');
    } catch (err) {
      const message = err.error || err.message || 'Invalid or expired reset link.';
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Reset password"
      subtitle="Choose a strong new password for your account."
      footer={
        <div className="text-center">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-(--accent-text) hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Sign in
          </Link>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="reset-password" className="block text-[13px] font-semibold text-(--text-primary)">
            New password
          </label>
          <div className="relative">
            <Lock className="w-[18px] h-[18px] text-(--text-muted) absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="reset-password"
              type="password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (error) setError('');
              }}
              className="w-full h-12 pl-11 pr-4 border border-(--border-strong) rounded-xl bg-(--bg-app) text-(--text-primary) placeholder:text-(--text-muted) text-[15px] focus:outline-none focus:border-(--accent) focus:ring-3 focus:ring-(--accent)/15 focus:bg-(--bg-surface) transition-all"
              placeholder="8+ chars, letter, number & symbol"
              required
            />
          </div>
          <ul className="pt-1.5 space-y-1">
            {getPasswordChecks(password).map((rule) => (
              <li
                key={rule.label}
                className={`flex items-center gap-1.5 text-[12px] font-medium transition-colors ${
                  rule.passed ? 'text-(--accent-text)' : 'text-(--text-muted)'
                }`}
              >
                {rule.passed ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <Circle className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{rule.label}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="reset-confirm" className="block text-[13px] font-semibold text-(--text-primary)">
            Confirm password
          </label>
          <div className="relative">
            <Lock className="w-[18px] h-[18px] text-(--text-muted) absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="reset-confirm"
              type="password"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (error) setError('');
              }}
              className="w-full h-12 pl-11 pr-4 border border-(--border-strong) rounded-xl bg-(--bg-app) text-(--text-primary) placeholder:text-(--text-muted) text-[15px] focus:outline-none focus:border-(--accent) focus:ring-3 focus:ring-(--accent)/15 focus:bg-(--bg-surface) transition-all"
              placeholder="Repeat your new password"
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
          className="group w-full h-12 bg-(--accent) hover:bg-(--accent-hover) text-white text-[15px] font-semibold rounded-xl transition-all disabled:opacity-50 flex items-center justify-center gap-2 mt-1"
        >
          {loading ? (
            <>
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              Resetting...
            </>
          ) : (
            <>
              Reset Password
              <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </>
          )}
        </button>
      </form>
    </AuthLayout>
  );
};

export default ResetPasswordPage;
