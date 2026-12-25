import React, { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Toaster } from 'react-hot-toast';
import './index.css';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { ThemeProvider } from './context/ThemeContext.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ThemeProvider>
      <AuthProvider>
        <Toaster
          position="bottom-right"
          containerStyle={{ zIndex: 60 }}
          toastOptions={{
            duration: 3000,
            style: {
              background: 'var(--bg-surface)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-hairline)',
              fontSize: '13px',
              fontWeight: 500,
              boxShadow: '0 8px 24px rgba(15, 23, 42, 0.08)',
            },
          }}
        />
        <App />
      </AuthProvider>
    </ThemeProvider>
  </StrictMode>
);
