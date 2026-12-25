import React from 'react';
import { Link } from 'react-router-dom';
import { BrainCircuit, ArrowLeft } from 'lucide-react';

const NotFoundPage = () => {
  return (
    <div className="min-h-dvh flex items-center justify-center bg-(--bg-app) text-(--text-primary) px-5">
      <div className="text-center max-w-md w-full bg-(--bg-surface) border border-(--border-hairline) rounded-2xl p-8 sm:p-10">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-(--accent-soft) border border-(--accent-border) text-(--accent) mb-5">
          <BrainCircuit className="w-6 h-6" />
        </div>
        <h1 className="font-mono text-6xl font-semibold text-(--accent) mb-3 tabular-nums">
          404
        </h1>
        <h2 className="font-display text-2xl font-semibold text-(--text-primary) mb-2">
          Page not found
        </h2>
        <p className="text-sm text-(--text-secondary) mb-7">
          The page you are looking for doesn&apos;t exist or has been moved.
        </p>
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-(--accent) hover:bg-(--accent-hover) text-white text-sm font-semibold rounded-lg transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Dashboard
        </Link>
      </div>
    </div>
  );
};

export default NotFoundPage;
