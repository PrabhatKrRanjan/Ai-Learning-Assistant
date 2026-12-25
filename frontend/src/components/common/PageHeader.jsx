import React from 'react';

const PageHeader = ({ title, subtitle, children }) => {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 sm:gap-4 mb-6">
      <div className="min-w-0">
        <h1 className="font-display text-2xl sm:text-[32px] font-semibold text-(--text-primary) tracking-tight leading-tight break-words">
          {title}
        </h1>
        {subtitle && (
          <p className="text-(--text-secondary) text-[13.5px] sm:text-sm mt-1 break-words">
            {subtitle}
          </p>
        )}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 shrink-0">{children}</div>}
    </div>
  );
};

export default PageHeader;
