import React from 'react';
import Sidebar from './Sidebar';
import Header from './Header';
import BottomNav from './BottomNav';

const AppLayout = ({ children }) => {
  return (
    <div className="app-shell flex min-h-dvh md:h-dvh bg-(--bg-app) text-(--text-primary)">
      {/* Desktop & Tablet Sidebar */}
      <Sidebar />

      {/* Main Content Area */}
      <div className="app-main-wrap flex-1 flex flex-col min-w-0 md:overflow-hidden">
        <Header />
        <main className="flex-1 overflow-x-hidden md:overflow-y-auto px-4 py-5 pb-24 sm:px-6 sm:py-6 sm:pb-24 md:px-8 md:py-7 md:pb-8">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <BottomNav />
    </div>
  );
};

export default AppLayout;
