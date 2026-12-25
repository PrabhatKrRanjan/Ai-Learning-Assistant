import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Download, FileCode2, FileText, Loader2, Printer } from 'lucide-react';

/**
 * Unified, minimal export dropdown replacing separate download & print buttons.
 * Closes cleanly on outside click or Escape.
 */
const ExportMenu = ({
  label = 'Export',
  variant = 'secondary',
  disabled = false,
  loading = false,
  onSelect,
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return;

    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const handleChoice = (format) => {
    setOpen(false);
    onSelect?.(format);
  };

  const buttonStyles =
    variant === 'primary'
      ? 'bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-100'
      : 'bg-white border border-slate-200 text-slate-700 hover:bg-emerald-50 hover:border-emerald-200 hover:text-emerald-700';

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        disabled={disabled || loading}
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${buttonStyles}`}
      >
        {loading ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : (
          <Download className="w-3.5 h-3.5" />
        )}
        <span>{label}</span>
        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-1.5 w-60 bg-white border border-slate-200 rounded-2xl shadow-xl shadow-slate-900/10 py-1.5 z-40"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => handleChoice('pdf')}
            className="w-full px-3.5 py-2.5 text-left hover:bg-emerald-50 transition-colors flex items-start gap-2.5"
          >
            <Printer className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
            <div>
              <p className="text-xs font-semibold text-slate-900">Save as PDF / Print</p>
              <p className="text-[11px] text-slate-500">Full formatted pages with diagrams</p>
            </div>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => handleChoice('html')}
            className="w-full px-3.5 py-2.5 text-left hover:bg-emerald-50 transition-colors flex items-start gap-2.5"
          >
            <FileCode2 className="w-4 h-4 text-teal-600 mt-0.5 shrink-0" />
            <div>
              <p className="text-xs font-semibold text-slate-900">Offline Booklet (.html)</p>
              <p className="text-[11px] text-slate-500">Self-contained with embedded SVGs</p>
            </div>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => handleChoice('md')}
            className="w-full px-3.5 py-2.5 text-left hover:bg-emerald-50 transition-colors flex items-start gap-2.5"
          >
            <FileText className="w-4 h-4 text-slate-500 mt-0.5 shrink-0" />
            <div>
              <p className="text-xs font-semibold text-slate-900">Markdown (.md)</p>
              <p className="text-[11px] text-slate-500">For Notion, Obsidian, or GitHub</p>
            </div>
          </button>
        </div>
      )}
    </div>
  );
};

export default ExportMenu;
