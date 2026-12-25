import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  BookMarked,
  BookOpen,
  ClipboardCheck,
  User,
} from 'lucide-react';

const NAV_ITEMS = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Home' },
  { to: '/documents', icon: BookMarked, label: 'Library' },
  { to: '/flashcards', icon: BookOpen, label: 'Cards' },
  { to: '/quizzes', icon: ClipboardCheck, label: 'Quiz' },
  { to: '/profile', icon: User, label: 'Profile' },
];

const BottomNav = () => {
  return (
    <nav
      aria-label="Mobile navigation"
      className="no-print md:hidden fixed bottom-0 inset-x-0 z-30 bg-(--bg-surface)/95 backdrop-blur-md border-t border-(--border-hairline) pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-5 h-16 px-1">
        {NAV_ITEMS.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-0.5 rounded-lg mx-0.5 my-1 transition-colors ${
                isActive ? 'text-(--accent-text)' : 'text-(--text-muted) active:text-(--text-primary)'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={`flex items-center justify-center w-10 h-7 rounded-full transition-colors ${
                    isActive ? 'bg-(--accent-soft) text-(--accent)' : 'bg-transparent'
                  }`}
                >
                  <Icon size={19} strokeWidth={isActive ? 2.25 : 1.85} />
                </span>
                <span className={`text-[11px] leading-none ${isActive ? 'font-semibold' : 'font-medium'}`}>
                  {label}
                </span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
};

export default BottomNav;
