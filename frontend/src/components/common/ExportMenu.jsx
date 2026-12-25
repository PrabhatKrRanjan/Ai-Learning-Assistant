import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Download, FileCode2, FileText, Loader2, Printer } from 'lucide-react';

const MENU_WIDTH = 248;
const MENU_EST_HEIGHT = 188;
const VIEWPORT_MARGIN = 12;

/**
 * Portal-rendered export dropdown that auto-flips upward and clamps horizontally
 * so it can never be clipped by overflow-hidden cards or overlap offscreen on mobile.
 */
const ExportMenu = ({
  label = 'Export',
  variant = 'secondary',
  disabled = false,
  loading = false,
  onSelect,
}) => {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0, width: MENU_WIDTH });
  const triggerRef = useRef(null);
  const menuRef = useRef(null);

  const updatePosition = useCallback(() => {
    const btn = triggerRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(MENU_WIDTH, vw - VIEWPORT_MARGIN * 2);

    let left = rect.right - width;
    if (left < VIEWPORT_MARGIN) left = VIEWPORT_MARGIN;
    if (left + width > vw - VIEWPORT_MARGIN) left = vw - width - VIEWPORT_MARGIN;

    const spaceBelow = vh - rect.bottom;
    const placeAbove = spaceBelow < MENU_EST_HEIGHT + VIEWPORT_MARGIN && rect.top > MENU_EST_HEIGHT;
    const top = placeAbove ? Math.max(VIEWPORT_MARGIN, rect.top - MENU_EST_HEIGHT - 6) : rect.bottom + 6;

    setCoords({ top, left, width });
  }, []);

  useLayoutEffect(() => {
    if (open) updatePosition();
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;

    const handleOutside = (e) => {
      if (
        triggerRef.current &&
        !triggerRef.current.contains(e.target) &&
        menuRef.current &&
        !menuRef.current.contains(e.target)
      ) {
        setOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const handleReflow = () => setOpen(false);

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    window.addEventListener('resize', handleReflow);
    window.addEventListener('scroll', handleReflow, true);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
      window.removeEventListener('resize', handleReflow);
      window.removeEventListener('scroll', handleReflow, true);
    };
  }, [open]);

  const handleChoice = (format) => {
    setOpen(false);
    onSelect?.(format);
  };

  const buttonStyles =
    variant === 'primary'
      ? 'bg-(--accent-soft) border border-(--accent-border) text-(--accent-text) hover:bg-(--accent)/15'
      : 'bg-(--bg-surface) border border-(--border-hairline) text-(--text-primary) hover:border-(--border-strong) hover:bg-(--bg-subtle)';

  return (
    <div className="relative inline-block">
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled || loading}
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${buttonStyles}`}
      >
        {loading ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : (
          <Download className="w-3.5 h-3.5" />
        )}
        <span>{label}</span>
        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            style={{
              position: 'fixed',
              top: `${coords.top}px`,
              left: `${coords.left}px`,
              width: `${coords.width}px`,
              zIndex: 45,
            }}
            className="bg-(--bg-surface) border border-(--border-hairline) rounded-xl shadow-xl shadow-black/15 py-1.5"
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => handleChoice('pdf')}
              className="w-full px-3.5 py-2.5 text-left hover:bg-(--bg-subtle) transition-colors flex items-start gap-2.5"
            >
              <Printer className="w-4 h-4 text-(--accent) mt-0.5 shrink-0" />
              <div>
                <p className="text-xs font-semibold text-(--text-primary)">Save as PDF / Print</p>
                <p className="text-[11px] text-(--text-muted)">Clean multi-page print layout</p>
              </div>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => handleChoice('html')}
              className="w-full px-3.5 py-2.5 text-left hover:bg-(--bg-subtle) transition-colors flex items-start gap-2.5"
            >
              <FileCode2 className="w-4 h-4 text-(--accent) mt-0.5 shrink-0" />
              <div>
                <p className="text-xs font-semibold text-(--text-primary)">Offline Booklet (.html)</p>
                <p className="text-[11px] text-(--text-muted)">Embedded SVG diagrams</p>
              </div>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => handleChoice('md')}
              className="w-full px-3.5 py-2.5 text-left hover:bg-(--bg-subtle) transition-colors flex items-start gap-2.5"
            >
              <FileText className="w-4 h-4 text-(--text-muted) mt-0.5 shrink-0" />
              <div>
                <p className="text-xs font-semibold text-(--text-primary)">Markdown (.md)</p>
                <p className="text-[11px] text-(--text-muted)">For Notion, Obsidian, or GitHub</p>
              </div>
            </button>
          </div>,
          document.body
        )}
    </div>
  );
};

export default ExportMenu;
