import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { BrainCircuit, Moon, Sun } from 'lucide-react';

const Header = () => {
  const { user } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const initials = (user?.username || 'U').slice(0, 1).toUpperCase();

  return (
    <header className="no-print sticky top-0 z-30 w-full h-14 bg-(--bg-surface)/90 backdrop-blur-md border-b border-(--border-hairline) shrink-0">
      <div className="flex items-center justify-between h-full px-4 sm:px-6 md:px-8">
        {/* Compact Brand Header on Mobile */}
        <Link to="/dashboard" className="md:hidden flex items-center gap-2.5 min-w-0">
          <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-(--accent) text-white shrink-0">
            <BrainCircuit size={17} strokeWidth={2.25} />
          </div>
          <span className="text-[14px] font-semibold text-(--text-primary) tracking-tight truncate">
            AI Learning Assistant
          </span>
        </Link>

        {/* Desktop Spacer */}
        <div className="hidden md:block" />

        {/* Right Controls: Theme Toggle (mobile/quick) + Profile */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg border border-(--border-hairline) bg-(--bg-surface) text-(--text-secondary) hover:bg-(--bg-subtle) hover:text-(--text-primary) transition-colors"
          >
            {isDark ? <Sun size={17} /> : <Moon size={17} />}
          </button>

          <Link
            to="/profile"
            className="flex items-center gap-2.5 px-2 py-1 rounded-lg hover:bg-(--bg-subtle) transition-colors"
          >
            <div className="w-8 h-8 rounded-full bg-(--accent-soft) border border-(--accent-border) flex items-center justify-center text-(--accent-text) text-xs font-bold shrink-0">
              {initials}
            </div>
            <div className="hidden sm:block text-left leading-tight">
              <p className="text-[13px] font-semibold text-(--text-primary)">
                {user?.username || 'User'}
              </p>
              <p className="text-[11px] text-(--text-muted) font-mono">
                {user?.email || 'user@example.com'}
              </p>
            </div>
          </Link>
        </div>
      </div>
    </header>
  );
};

export default Header;
