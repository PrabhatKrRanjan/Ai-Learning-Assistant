import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Bell, User, Menu } from 'lucide-react';

const Header = ({ toggleSidebar }) => {
  const { user } = useAuth();

  return (
    <header className="no-print sticky top-0 z-40 w-full h-16 bg-white/80 backdrop-blur-xl border-b border-slate-200/60">
      <div className="flex items-center justify-between h-full px-6">
        {/* Mobile Menu Button */}
        <button
          onClick={toggleSidebar}
          className="md:hidden inline-flex items-center justify-center w-10 h-10 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-all duration-200"
          aria-label="Toggle sidebar"
        >
          <Menu size={24} />
        </button>

        {/* Spacer for mobile */}
        <div className="hidden md:block"></div>
        <div className="flex items-center gap-3">
          {/* Notification Button */}
          <button
            className="relative inline-flex items-center justify-center w-10 h-10 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-all duration-200 group"
            aria-label="Notifications"
          >
            <Bell size={20} strokeWidth={2} className="group-hover:scale-110 transition-transform duration-200"/>
            <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-emerald-500 rounded-full ring-2 ring-white"></span>
          </button>

          {/* User Profile */}
          <Link
            to="/profile"
            className="flex items-center gap-3 pl-3 border-l border-slate-200/60 group"
          >
            <div className="flex items-center gap-3 px-2 py-1.5 rounded-xl group-hover:bg-slate-50 transition-all duration-200">
              <div className="w-9 h-9 rounded-xl bg-linear-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-white shadow-md shadow-emerald-500/20 group-hover:shadow-lg group-hover:shadow-emerald-500/30 transition-all duration-200">
                <User size={18} strokeWidth={2.5} className="text-white" />
              </div>
              <div className="hidden sm:block text-left leading-tight">
                <p className="text-sm font-semibold text-slate-900">
                  {user?.username || 'User'}
                </p>
                <p className="text-xs text-slate-500">
                  {user?.email || 'user@example.com'}
                </p>
              </div>
            </div>
          </Link>
        </div>
      </div>
    </header>
  );
};

export default Header;