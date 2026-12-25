import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import authService from '../../services/authService';
import AuthLayout from '../../components/auth/AuthLayout';
import { Mail, Lock, ArrowRight, Eye, EyeOff } from 'lucide-react';
import toast from 'react-hot-toast';

const LoginPage = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();
  const { login } = useAuth();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const response = await authService.login(email, password);
      const { token, user } = response.data;
      login(user, token);
      toast.success('Logged in successfully!');
      navigate('/dashboard');
    } catch (err) {
      const message = err.error || err.message || 'Failed to login. Please check your credentials.';
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to pick up right where you left off."
      footer={
        <p className="text-center text-[14px] text-(--text-secondary)">
          Don&apos;t have an account?{' '}
          <Link to="/register" className="font-semibold text-(--accent-text) hover:underline">
            Create one
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="space-y-1.5">
          <label
            htmlFor="login-email"
            className="block text-[13px] font-semibold text-(--text-primary)"
          >
            Email address
          </label>
          <div className="relative">
            <Mail className="w-[18px] h-[18px] text-(--text-muted) absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="login-email"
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
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="login-password"
              className="block text-[13px] font-semibold text-(--text-primary)"
            >
              Password
            </label>
            <Link
              to="/forgot-password"
              className="text-[13px] font-medium text-(--accent-text) hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <Lock className="w-[18px] h-[18px] text-(--text-muted) absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (error) setError('');
              }}
              className="w-full h-12 pl-11 pr-11 border border-(--border-strong) rounded-xl bg-(--bg-app) text-(--text-primary) placeholder:text-(--text-muted) text-[15px] focus:outline-none focus:border-(--accent) focus:ring-3 focus:ring-(--accent)/15 focus:bg-(--bg-surface) transition-all"
              placeholder="Enter your password"
              autoComplete="current-password"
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
          className="group w-full h-12 bg-(--accent) hover:bg-(--accent-hover) active:scale-[0.99] text-white text-[15px] font-semibold rounded-xl transition-all disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {loading ? (
            <>
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              Signing in...
            </>
          ) : (
            <>
              Sign in
              <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </>
          )}
        </button>
      </form>
    </AuthLayout>
  );
};

export default LoginPage;
