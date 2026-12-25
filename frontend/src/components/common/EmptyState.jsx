import React from 'react';

const EmptyState = ({ icon: Icon, title, description, actionLabel, onAction }) => {
  return (
    <div className="bg-(--bg-surface) border border-(--border-hairline) rounded-2xl px-6 py-12 sm:p-14 text-center">
      {Icon && (
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-xl bg-(--accent-soft) border border-(--accent-border) mb-4">
          <Icon className="w-6 h-6 text-(--accent)" strokeWidth={1.75} />
        </div>
      )}
      <h3 className="font-display text-xl font-semibold text-(--text-primary) mb-2">{title}</h3>
      <p className="text-sm text-(--text-secondary) max-w-md mx-auto mb-6 leading-relaxed">
        {description}
      </p>
      {actionLabel && onAction && (
        <button
          onClick={onAction}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-(--accent) hover:bg-(--accent-hover) text-white text-sm font-semibold rounded-lg transition-colors"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
};

export default EmptyState;
