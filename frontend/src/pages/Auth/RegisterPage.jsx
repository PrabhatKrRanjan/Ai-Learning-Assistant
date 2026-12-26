import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import authService from '../../services/authService';
import AuthLayout from '../../components/auth/AuthLayout';
import {
  getPasswordChecks,
  isStrongPassword,
  STRONG_PASSWORD_MESSAGE,
} from '../../utils/passwordValidation';
import { User, Mail, Lock, ArrowRight, CheckCircle2, Circle, Eye, EyeOff } from 'lucide-react';
import toast from 'react-hot-toast';

const RegisterPage = () => {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!isStrongPassword(password)) {
      setError(STRONG_PASSWORD_MESSAGE);
      return;
    }

    setLoading(true);
    try {
      const res = await authService.register(username, email, password);
      toast.success(res.message || 'Account created successfully! Please sign in.');
      navigate('/login');
    } catch (err) {
      const message = err.message || err.error || 'Failed to register. Please try again.';
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Start building structured, visual study guides for free."
      footer={
        <p className="text-center text-[14px] text-(--text-secondary)">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-(--accent-text) hover:underline">
            Sign in
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="reg-username" className="block text-[13px] font-semibold text-(--text-primary)">
            Username
          </label>
          <div className="relative">
            <User className="w-[18px] h-[18px] text-(--text-muted) absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="reg-username"
              type="text"
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                if (error) setError('');
              }}
              className="w-full h-12 pl-11 pr-4 border border-(--border-strong) rounded-xl bg-(--bg-app) text-(--text-primary) placeholder:text-(--text-muted) text-[15px] focus:outline-none focus:border-(--accent) focus:ring-3 focus:ring-(--accent)/15 focus:bg-(--bg-surface) transition-all"
              placeholder="Enter your name"
              autoComplete="username"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="reg-email" className="block text-[13px] font-semibold text-(--text-primary)">
            Email address
          </label>
          <div className="relative">
            <Mail className="w-[18px] h-[18px] text-(--text-muted) absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="reg-email"
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError('');
              }}
              className="w-full h-12 pl-11 pr-4 border border-(--border-strong) rounded-xl bg-(--bg-app) text-(--text-primary) placeholder:text-(--text-muted) text-[15px] focus:outline-none focus:border-(--accent) focus:ring-3 focus:ring-(--accent)/15 focus:bg-(--bg-surface) transition-all"
              placeholder="you@example.com"
              autoComplete="email"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="reg-password" className="block text-[13px] font-semibold text-(--text-primary)">
            Password
          </label>
          <div className="relative">
            <Lock className="w-[18px] h-[18px] text-(--text-muted) absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="reg-password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (error) setError('');
              }}
              className="w-full h-12 pl-11 pr-11 border border-(--border-strong) rounded-xl bg-(--bg-app) text-(--text-primary) placeholder:text-(--text-muted) text-[15px] focus:outline-none focus:border-(--accent) focus:ring-3 focus:ring-(--accent)/15 focus:bg-(--bg-surface) transition-all"
              placeholder="Create a strong password"
              autoComplete="new-password"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-(--text-muted) hover:text-(--text-primary) transition-colors"
            >
              {showPassword ? <EyeOff className="w-4.5 h-4.5" /> : <Eye className="w-4.5 h-4.5" />}
            </button>
          </div>

          <ul className="pt-1.5 grid grid-cols-1 gap-1">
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
          className="group w-full h-12 bg-(--accent) hover:bg-(--accent-hover) active:scale-[0.99] text-white text-[15px] font-semibold rounded-xl transition-all disabled:opacity-50 flex items-center justify-center gap-2 mt-1"
        >
          {loading ? (
            <>
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              Creating account...
            </>
          ) : (
            <>
              Create account
              <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </>
          )}
        </button>
      </form>
    </AuthLayout>
  );
};

export default RegisterPage;
