import React from 'react';
import { useTheme } from '../../context/ThemeContext';
import { BookMarked, BrainCircuit, GraduationCap, MessageSquare, Moon, Network, Sun } from 'lucide-react';

const HIGHLIGHTS = [
  {
    icon: BookMarked,
    title: 'PDFs, note photos & topics',
    description: 'Upload PDFs, OCR handwritten photos, or start from any topic.',
  },
  {
    icon: Network,
    title: 'Chapter notes & Mermaid diagrams',
    description: 'Structured summaries, formulas, exam tips, and booklet export.',
  },
  {
    icon: MessageSquare,
    title: 'Grounded chat & saved AI actions',
    description: 'Ask with page citations, summarize, explain concepts, and save history.',
  },
  {
    icon: GraduationCap,
    title: 'Flashcards, quizzes & progress',
    description: 'Active recall decks, graded quizzes, and a 10-week study heatmap.',
  },
];

const AuthLayout = ({ title, subtitle, children, footer }) => {
  const { isDark, toggleTheme } = useTheme();

  return (
    <div className="min-h-dvh grid grid-cols-1 lg:grid-cols-12 bg-(--bg-app) text-(--text-primary)">
      {/* Desktop Editorial Brand Panel */}
      <aside className="hidden lg:flex lg:col-span-5 xl:col-span-5 flex-col justify-between p-10 xl:p-14 bg-[#0d3330] dark:bg-[#0d131f] text-white border-r border-white/10 dark:border-[#1e2633] relative overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-[0.06] bg-[radial-gradient(#ffffff_1px,transparent_1px)] bg-[length:20px_20px] pointer-events-none"
        />

        <div className="relative flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/20 dark:bg-blue-500/20 border border-emerald-400/30 dark:border-blue-400/30 flex items-center justify-center">
            <BrainCircuit className="w-5 h-5 text-emerald-300 dark:text-blue-400" strokeWidth={2.2} />
          </div>
          <span className="text-base font-semibold tracking-tight text-white">
            AI Learning Assistant
          </span>
        </div>

        <div className="relative space-y-8 my-auto py-12">
          <div className="space-y-4">
            <span className="inline-block font-mono text-[11px] font-medium uppercase tracking-widest text-emerald-300/90 dark:text-blue-300 px-2.5 py-1 rounded-md border border-emerald-400/25 dark:border-blue-400/30 bg-emerald-500/10 dark:bg-blue-500/12">
              Study Studio
            </span>
            <h2 className="font-display text-4xl xl:text-[42px] font-medium leading-[1.15] tracking-tight text-white">
              Read deeply. Learn visually. Remember longer.
            </h2>
            <p className="text-[15px] text-emerald-100/75 dark:text-slate-300 leading-relaxed max-w-md">
              One focused studio for PDFs, handwritten note photos, and topic guides — complete with visual diagrams, grounded chat, flashcards, and graded quizzes.
            </p>
          </div>

          <ul className="space-y-4 pt-2">
            {HIGHLIGHTS.map((item) => (
              <li key={item.title} className="flex items-start gap-3.5">
                <span className="w-8 h-8 rounded-lg bg-white/8 border border-white/12 flex items-center justify-center shrink-0 mt-0.5">
                  <item.icon className="w-4 h-4 text-emerald-300 dark:text-blue-400" />
                </span>
                <div>
                  <p className="text-[14px] font-semibold text-white">{item.title}</p>
                  <p className="text-[13px] text-emerald-100/65 dark:text-slate-400 leading-snug">
                    {item.description}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative font-mono text-[11px] text-emerald-100/50 dark:text-slate-500">
          Powered by Google Gemini • Built for focused learning
        </p>
      </aside>

      {/* Form Panel */}
      <main className="lg:col-span-7 xl:col-span-7 relative flex flex-col justify-center items-center px-5 py-10 sm:px-8">
        {/* Theme Toggle */}
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
          title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
          className="absolute top-4 right-4 sm:top-6 sm:right-6 inline-flex items-center justify-center w-9 h-9 rounded-lg border border-(--border-hairline) bg-(--bg-surface) text-(--text-secondary) hover:bg-(--bg-subtle) hover:text-(--text-primary) transition-colors"
        >
          {isDark ? <Sun size={17} /> : <Moon size={17} />}
        </button>

        <div className="w-full max-w-[440px]">
          {/* Mobile Brand Mark */}
          <div className="lg:hidden flex items-center gap-2.5 mb-8">
            <div className="w-9 h-9 rounded-lg bg-(--accent) text-white flex items-center justify-center">
              <BrainCircuit className="w-5 h-5" strokeWidth={2.2} />
            </div>
            <span className="text-[15px] font-semibold tracking-tight text-(--text-primary)">
              AI Learning Assistant
            </span>
          </div>

          <div className="bg-(--bg-surface) border border-(--border-hairline) rounded-2xl p-6 sm:p-9">
            <div className="mb-7">
              <h1 className="font-display text-[30px] sm:text-[34px] font-semibold text-(--text-primary) tracking-tight leading-tight mb-2">
                {title}
              </h1>
              <p className="text-[15px] text-(--text-secondary) leading-relaxed">{subtitle}</p>
            </div>

            {children}

            {footer && (
              <div className="mt-7 pt-5 border-t border-(--border-hairline)">{footer}</div>
            )}
          </div>

          <p className="text-center text-xs text-(--text-muted) mt-5">
            By continuing, you agree to our Terms &amp; Privacy Policy.
          </p>
        </div>
      </main>
    </div>
  );
};

export default AuthLayout;
