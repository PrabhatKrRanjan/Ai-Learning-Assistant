import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import authService from '../../services/authService';
import {
  getPasswordChecks,
  isStrongPassword,
  STRONG_PASSWORD_MESSAGE,
} from '../../utils/passwordValidation';
import Spinner from '../../components/common/Spinner';
import PageHeader from '../../components/common/PageHeader';
import toast from 'react-hot-toast';
import {
  User,
  Mail,
  Lock,
  Save,
  ShieldCheck,
  Loader2,
  CheckCircle2,
  Circle,
  LogOut,
  Eye,
  EyeOff,
} from 'lucide-react';

const ProfilePage = () => {
  const { updateUser, logout } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [savedUsername, setSavedUsername] = useState('');
  const [savedEmail, setSavedEmail] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const res = await authService.getProfile();
        const u = res.data?.username || '';
        const e = res.data?.email || '';
        setUsername(u);
        setEmail(e);
        setSavedUsername(u);
        setSavedEmail(e);
      } catch (error) {
        toast.error(error.error || error.message || 'Failed to load profile.');
      } finally {
        setLoading(false);
      }
    };
    fetchProfile();
  }, []);

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    if (!username.trim() || !email.trim()) {
      toast.error('Username and email are required.');
      return;
    }
    setSavingProfile(true);
    try {
      const res = await authService.updateProfile({
        username: username.trim(),
        email: email.trim(),
      });
      updateUser(res.data);
      setSavedUsername(res.data?.username || username.trim());
      setSavedEmail(res.data?.email || email.trim());
      toast.success('Profile updated successfully!');
    } catch (error) {
      toast.error(error.error || error.message || 'Failed to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (!currentPassword || !newPassword || !confirmPassword) {
      toast.error('Please fill in all password fields.');
      return;
    }
    if (!isStrongPassword(newPassword)) {
      toast.error(STRONG_PASSWORD_MESSAGE);
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('New passwords do not match.');
      return;
    }
    setChangingPassword(true);
    try {
      await authService.changePassword({ currentPassword, newPassword });
      toast.success('Password updated successfully!');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (error) {
      toast.error(error.error || error.message || 'Failed to change password.');
    } finally {
      setChangingPassword(false);
    }
  };

  if (loading) return <Spinner />;

  const initial = (savedUsername || savedEmail || 'U').charAt(0).toUpperCase();
  const inputClass =
    'w-full h-11 pl-10 pr-4 border border-(--border-strong) rounded-lg bg-(--bg-app) text-(--text-primary) placeholder:text-(--text-muted) text-sm focus:outline-none focus:border-(--accent) focus:ring-3 focus:ring-(--accent)/15 focus:bg-(--bg-surface) transition-all';

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      <PageHeader title="Profile Settings" subtitle="Manage your account details and password" />

      {/* Identity Overview Banner */}
      <div className="bg-(--bg-surface) border border-(--border-hairline) rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-14 h-14 rounded-2xl bg-(--accent-soft) border border-(--accent-border) text-(--accent-text) font-display text-2xl font-bold flex items-center justify-center shrink-0">
            {initial}
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-xl font-semibold text-(--text-primary) truncate">
              {savedUsername || 'Account'}
            </h2>
            <p className="text-sm text-(--text-secondary) truncate">{savedEmail}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium px-2.5 py-1 rounded-md bg-(--accent-soft) border border-(--accent-border) text-(--accent-text)">
            <span className="w-1.5 h-1.5 rounded-full bg-(--accent)" />
            ACTIVE ACCOUNT
          </span>
        </div>
      </div>

      {/* Symmetrical 2-Column Settings Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        <form
          onSubmit={handleUpdateProfile}
          className="bg-(--bg-surface) border border-(--border-hairline) rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-6"
        >
          <div className="space-y-5">
            <div className="flex items-center gap-3 pb-4 border-b border-(--border-hairline)">
              <div className="w-10 h-10 rounded-lg bg-(--accent-soft) border border-(--accent-border) flex items-center justify-center text-(--accent) shrink-0">
                <User className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display text-[16px] font-semibold text-(--text-primary)">
                  Account Information
                </h3>
                <p className="text-xs text-(--text-muted)">
                  Update your display name and email address
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-[13px] font-semibold text-(--text-primary)">
                  Display name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-(--text-muted) absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Enter your name"
                    className={inputClass}
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[13px] font-semibold text-(--text-primary)">
                  Email address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-(--text-muted) absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className={inputClass}
                    required
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-4 border-t border-(--border-hairline)">
            <button
              type="submit"
              disabled={savingProfile}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-(--accent) hover:bg-(--accent-hover) text-white text-sm font-semibold rounded-lg disabled:opacity-50 transition-colors"
            >
              {savingProfile ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              {savingProfile ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>

        <form
          onSubmit={handleChangePassword}
          className="bg-(--bg-surface) border border-(--border-hairline) rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-6"
        >
          <div className="space-y-5">
            <div className="flex items-center gap-3 pb-4 border-b border-(--border-hairline)">
              <div className="w-10 h-10 rounded-lg bg-(--bg-subtle) border border-(--border-hairline) flex items-center justify-center text-(--text-secondary) shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display text-[16px] font-semibold text-(--text-primary)">
                  Change Password
                </h3>
                <p className="text-xs text-(--text-muted)">
                  Keep your account secure with a strong password
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-[13px] font-semibold text-(--text-primary)">
                  Current password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-(--text-muted) absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showCurrent ? 'text' : 'password'}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Enter current password"
                    className={`${inputClass} pr-10`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrent((prev) => !prev)}
                    aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-(--text-muted) hover:text-(--text-primary) transition-colors"
                  >
                    {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-[13px] font-semibold text-(--text-primary)">
                    New password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-(--text-muted) absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showNew ? 'text' : 'password'}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="New password"
                      className={`${inputClass} pr-10`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowNew((prev) => !prev)}
                      aria-label={showNew ? 'Hide new password' : 'Show new password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-(--text-muted) hover:text-(--text-primary) transition-colors"
                    >
                      {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[13px] font-semibold text-(--text-primary)">
                    Confirm new password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-(--text-muted) absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showNew ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Repeat password"
                      className={inputClass}
                    />
                  </div>
                </div>
              </div>

              <ul className="grid grid-cols-1 xl:grid-cols-2 gap-x-4 gap-y-1.5 pt-1">
                {getPasswordChecks(newPassword).map((rule) => (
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
          </div>

          <div className="flex justify-end pt-4 border-t border-(--border-hairline)">
            <button
              type="submit"
              disabled={changingPassword}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-(--accent) hover:bg-(--accent-hover) text-white text-sm font-semibold rounded-lg disabled:opacity-50 transition-colors"
            >
              {changingPassword ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Lock className="w-4 h-4" />
              )}
              {changingPassword ? 'Updating...' : 'Update Password'}
            </button>
          </div>
        </form>
      </div>

      {/* Mobile Sign Out */}
      <div className="md:hidden bg-(--bg-surface) border border-(--border-hairline) rounded-2xl p-4">
        <button
          type="button"
          onClick={() => {
            logout();
            navigate('/login');
          }}
          className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-red-500/10 hover:bg-red-500/15 text-red-600 dark:text-red-400 border border-red-500/25 text-sm font-semibold rounded-lg transition-colors"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      </div>
    </div>
  );
};

export default ProfilePage;
