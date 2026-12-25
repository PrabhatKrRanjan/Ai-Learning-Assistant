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
import { User, Mail, Lock, Save, ShieldCheck, Loader2, CheckCircle2, Circle, LogOut } from 'lucide-react';

const ProfilePage = () => {
  const { updateUser, logout } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const res = await authService.getProfile();
        setUsername(res.data?.username || '');
        setEmail(res.data?.email || '');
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

  const inputClass =
    'w-full h-11 pl-10 pr-4 border border-(--border-strong) rounded-lg bg-(--bg-app) text-(--text-primary) placeholder:text-(--text-muted) text-sm focus:outline-none focus:border-(--accent) focus:ring-3 focus:ring-(--accent)/15 focus:bg-(--bg-surface) transition-all';

  return (
    <div className="max-w-3xl mx-auto">
      <PageHeader title="Profile Settings" subtitle="Manage your account details and password" />

      <div className="space-y-5">
        <form
          onSubmit={handleUpdateProfile}
          className="bg-(--bg-surface) border border-(--border-hairline) rounded-2xl p-5 sm:p-6 space-y-5"
        >
          <div className="flex items-center gap-3 pb-4 border-b border-(--border-hairline)">
            <div className="w-10 h-10 rounded-lg bg-(--accent-soft) border border-(--accent-border) flex items-center justify-center text-(--accent)">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-[15px] font-semibold text-(--text-primary)">Account Information</h3>
              <p className="text-xs text-(--text-muted)">Update your display name and email address</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-[13px] font-semibold text-(--text-primary)">Username</label>
              <div className="relative">
                <User className="w-4 h-4 text-(--text-muted) absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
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
                  className={inputClass}
                  required
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-2 px-4 py-2 bg-(--accent) hover:bg-(--accent-hover) text-white text-sm font-semibold rounded-lg disabled:opacity-50 transition-colors"
            >
              {savingProfile ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              {savingProfile ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>

        <form
          onSubmit={handleChangePassword}
          className="bg-(--bg-surface) border border-(--border-hairline) rounded-2xl p-5 sm:p-6 space-y-5"
        >
          <div className="flex items-center gap-3 pb-4 border-b border-(--border-hairline)">
            <div className="w-10 h-10 rounded-lg bg-(--bg-subtle) border border-(--border-hairline) flex items-center justify-center text-(--text-secondary)">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-[15px] font-semibold text-(--text-primary)">Change Password</h3>
              <p className="text-xs text-(--text-muted)">Keep your account secure with a strong password</p>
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
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter current password"
                  className={inputClass}
                />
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
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="8+ chars, letter, number & symbol"
                    className={inputClass}
                  />
                </div>
                <ul className="pt-1 space-y-1">
                  {getPasswordChecks(newPassword).map((rule) => (
                    <li
                      key={rule.label}
                      className={`flex items-center gap-1.5 text-[11.5px] font-medium transition-colors ${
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
                <label className="block text-[13px] font-semibold text-(--text-primary)">
                  Confirm new password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-(--text-muted) absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat new password"
                    className={inputClass}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={changingPassword}
              className="inline-flex items-center gap-2 px-4 py-2 bg-(--accent) hover:bg-(--accent-hover) text-white text-sm font-semibold rounded-lg disabled:opacity-50 transition-colors"
            >
              {changingPassword ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
              {changingPassword ? 'Updating...' : 'Update Password'}
            </button>
          </div>
        </form>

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
    </div>
  );
};

export default ProfilePage;
