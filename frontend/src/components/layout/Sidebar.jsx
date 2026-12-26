import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import {
  LayoutDashboard,
  BookMarked,
  BookOpen,
  ClipboardCheck,
  User,
  LogOut,
  BrainCircuit,
  Plus,
  Sun,
  Moon,
} from 'lucide-react';

const NAV_LINKS = [
  { to: '/dashboard', icon: LayoutDashboard, text: 'Dashboard' },
  { to: '/documents', icon: BookMarked, text: 'Library' },
  { to: '/flashcards', icon: BookOpen, text: 'Flashcards' },
  { to: '/quizzes', icon: ClipboardCheck, text: 'Quizzes' },
  { to: '/profile', icon: User, text: 'Profile' },
];

const Sidebar = () => {
  const { logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <aside className="no-print hidden md:flex md:flex-col md:w-56 lg:w-60 shrink-0 h-full bg-(--bg-surface) border-r border-(--border-hairline) z-30">
      {/* Brand */}
      <div className="flex items-center gap-2.5 h-16 px-4 lg:px-5 border-b border-(--border-hairline)">
        <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-(--accent) text-white shrink-0">
          <BrainCircuit size={18} strokeWidth={2.25} />
        </div>
        <span className="text-[14px] lg:text-[15px] font-semibold text-(--text-primary) tracking-tight truncate">
          AI Learning Assistant
        </span>
      </div>

      {/* Primary CTA */}
      <div className="px-3 pt-4 pb-2">
        <button
          type="button"
          onClick={() => navigate('/documents?create=pdf')}
          className="w-full inline-flex items-center justify-center gap-2 h-9 px-3 bg-(--accent) hover:bg-(--accent-hover) text-white text-[13px] font-semibold rounded-lg transition-colors"
        >
          <Plus size={16} strokeWidth={2.5} />
          New Study Set
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-3 space-y-0.5">
        {NAV_LINKS.map((link) => (
          <NavLink
            key={link.to}
            to={link.to}
            className={({ isActive }) =>
              `relative group flex items-center gap-2.5 px-3 py-2 text-[13.5px] font-medium rounded-lg transition-colors ${
                isActive
                  ? 'bg-(--accent-soft) text-(--accent-text) font-semibold'
                  : 'text-(--text-secondary) hover:bg-(--bg-subtle) hover:text-(--text-primary)'
              }`
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-full bg-(--accent)"
                  />
                )}
                <link.icon
                  size={17}
                  strokeWidth={isActive ? 2.25 : 1.9}
                  className={isActive ? 'text-(--accent)' : 'text-(--text-muted) group-hover:text-(--text-primary)'}
                />
                <span>{link.text}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Footer: Theme Toggle + Logout */}
      <div className="px-3 py-3 border-t border-(--border-hairline) space-y-1">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle color theme"
          className="flex items-center justify-between w-full px-3 py-2 text-[13px] font-medium text-(--text-secondary) hover:bg-(--bg-subtle) hover:text-(--text-primary) rounded-lg transition-colors"
        >
          <span className="inline-flex items-center gap-2.5">
            {isDark ? <Moon size={16} className="text-(--accent)" /> : <Sun size={16} className="text-(--text-muted)" />}
            {isDark ? 'Midnight Cobalt' : 'Editorial Light'}
          </span>
          <span
            className={`relative inline-flex h-5 w-9 items-center rounded-full border transition-colors ${
              isDark
                ? 'bg-(--accent) border-(--accent)'
                : 'bg-(--bg-subtle) border-(--border-strong)'
            }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform ${
                isDark ? 'translate-x-4' : 'translate-x-0.5'
              }`}
            />
          </span>
        </button>

        <button
          type="button"
          onClick={handleLogout}
          className="group flex items-center gap-2.5 w-full px-3 py-2 text-[13px] font-medium text-(--text-secondary) hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400 rounded-lg transition-colors"
        >
          <LogOut size={16} strokeWidth={2} />
          Logout
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
