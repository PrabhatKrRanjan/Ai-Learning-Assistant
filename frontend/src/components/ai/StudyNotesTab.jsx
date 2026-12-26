import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTheme } from '../../context/ThemeContext';
import aiService from '../../services/aiService';
import {
  downloadNotesAsHtml,
  downloadNotesAsMarkdown,
  printNotesAsPdf,
} from '../../utils/exportStudyNotes';
import MarkdownRenderer from '../common/MarkdownRenderer';
import ExportMenu from '../common/ExportMenu';
import Modal from '../common/Modal';
import Spinner from '../common/Spinner';
import EmptyState from '../common/EmptyState';
import toast from 'react-hot-toast';
import moment from 'moment';
import {
  AlertCircle,
  BookOpen,
  BrainCircuit,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Code2,
  Lightbulb,
  ListChecks,
  Loader2,
  Network,
  Play,
  RefreshCw,
  PenLine,
  Square,
  Target,
} from 'lucide-react';

const MermaidDiagram = lazy(() => import('./MermaidDiagram'));

const DIFFICULTY_OPTIONS = [
  { value: 'mixed', label: 'Mixed' },
  { value: 'easy', label: 'Easy' },
  { value: 'medium', label: 'Medium' },
  { value: 'hard', label: 'Hard' },
];

const StudyNotesTab = ({ documentId, documentTitle, sourceType = 'pdf', onSwitchTab }) => {
  const { theme } = useTheme();
  const navigate = useNavigate();
  const stopBatchRef = useRef(false);

  const unitSingular =
    sourceType === 'images' ? 'Photo' : sourceType === 'topic' ? 'Module' : 'Page';
  const unitPlural =
    sourceType === 'images' ? 'Photos' : sourceType === 'topic' ? 'Modules' : 'Pages';
  const unitLowerSingular = unitSingular.toLowerCase();
  const unitLowerPlural = unitPlural.toLowerCase();

  const formatUnitRange = (ch) => {
    if (sourceType === 'topic') return `Module ${String(ch.chapterIndex + 1).padStart(2, '0')}`;
    return ch.endPage > ch.startPage
      ? `${unitPlural} ${ch.startPage}–${ch.endPage}`
      : `${unitSingular} ${ch.startPage}`;
  };

  const formatMonoRange = (ch) => {
    if (sourceType === 'topic') return `MOD ${String(ch.chapterIndex + 1).padStart(2, '0')}`;
    const prefix = sourceType === 'images' ? 'PH.' : 'P.';
    return `${prefix} ${ch.startPage}${ch.endPage > ch.startPage ? `–${ch.endPage}` : ''}`;
  };

  const [loading, setLoading] = useState(true);
  const [outlineData, setOutlineData] = useState({
    numPages: 0,
    hasRealPages: true,
    outlineStatus: 'none',
    chapters: [],
    notes: [],
  });

  const [selectedChapter, setSelectedChapter] = useState(0);
  const [mobileChaptersOpen, setMobileChaptersOpen] = useState(false);
  const [generatingOutline, setGeneratingOutline] = useState(false);
  const [generatingChapter, setGeneratingChapter] = useState(null);
  const [batchProgress, setBatchProgress] = useState(null);
  const [confirmBatchOpen, setConfirmBatchOpen] = useState(false);
  const [exportingTarget, setExportingTarget] = useState(null);

  const [practiceModal, setPracticeModal] = useState(null);
  const [practiceCount, setPracticeCount] = useState(5);
  const [practiceDifficulty, setPracticeDifficulty] = useState('mixed');
  const [generatingPractice, setGeneratingPractice] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const loadNotes = async () => {
      try {
        const res = await aiService.getStudyNotes(documentId);
        if (!cancelled && res.data) {
          setOutlineData({
            numPages: res.data.numPages || 0,
            hasRealPages: res.data.hasRealPages !== false,
            outlineStatus: res.data.outlineStatus || 'none',
            chapters: res.data.chapters || [],
            notes: res.data.notes || [],
          });
        }
      } catch (error) {
        if (!cancelled) {
          toast.error(error.error || error.message || 'Failed to load study notes.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadNotes();
    return () => {
      cancelled = true;
      stopBatchRef.current = true;
    };
  }, [documentId]);

  const noteMap = useMemo(() => {
    const map = new Map();
    for (const note of outlineData.notes) {
      if (!note.depth || note.depth === 'detailed') {
        map.set(note.chapterIndex, note);
      }
    }
    return map;
  }, [outlineData.notes]);

  const activeChapter =
    outlineData.chapters.find((c) => c.chapterIndex === selectedChapter) || outlineData.chapters[0];
  const activeNote = activeChapter ? noteMap.get(activeChapter.chapterIndex) : null;
  const activePosition = activeChapter
    ? outlineData.chapters.findIndex((c) => c.chapterIndex === activeChapter.chapterIndex)
    : 0;

  const allCachedNotes = useMemo(
    () =>
      outlineData.chapters
        .map((ch) => ({ ch, note: noteMap.get(ch.chapterIndex) }))
        .filter((item) => Boolean(item.note)),
    [outlineData.chapters, noteMap]
  );

  const pendingChapters = useMemo(
    () => outlineData.chapters.filter((ch) => !noteMap.has(ch.chapterIndex)),
    [outlineData.chapters, noteMap]
  );

  const upsertNoteLocally = (newNote) => {
    setOutlineData((prev) => {
      const filtered = prev.notes.filter((n) => n.chapterIndex !== newNote.chapterIndex);
      return { ...prev, notes: [...filtered, newNote] };
    });
  };

  const handleGenerateOutline = async (force = false) => {
    setGeneratingOutline(true);
    try {
      const res = await aiService.generateOutline(documentId, force);
      setOutlineData((prev) => ({
        ...prev,
        numPages: res.data?.numPages || prev.numPages,
        outlineStatus: res.data?.outlineStatus || 'ready',
        chapters: res.data?.chapters || [],
        notes: force ? [] : prev.notes,
      }));
      setSelectedChapter(0);
      toast.success(force ? 'Chapter outline regenerated!' : 'Chapter outline ready!');
    } catch (error) {
      toast.error(error.error || error.message || 'Failed to generate chapter outline.');
    } finally {
      setGeneratingOutline(false);
    }
  };

  const handleGenerateChapter = async (chapterIndex, force = false) => {
    setGeneratingChapter(chapterIndex);
    try {
      const res = await aiService.generateChapterNote({
        documentId,
        chapterIndex,
        force,
      });
      if (res.data) upsertNoteLocally(res.data);
      if (!res.cached) {
        toast.success(
          `${sourceType === 'topic' ? 'Module' : 'Chapter'} ${chapterIndex + 1} notes generated!`
        );
      }
      return { ok: true };
    } catch (error) {
      const status = error?.statusCode;
      toast.error(error.error || error.message || 'Failed to generate study notes.');
      return { ok: false, rateLimited: status === 429 };
    } finally {
      setGeneratingChapter(null);
    }
  };

  const runGenerateAll = async () => {
    const pending = [...pendingChapters];
    if (pending.length === 0) {
      toast.success('All chapters already have cached study notes!');
      return;
    }

    stopBatchRef.current = false;
    let consecutiveFailures = 0;
    for (let i = 0; i < pending.length; i++) {
      if (stopBatchRef.current) {
        toast('Stopped generating remaining chapters.');
        break;
      }
      const ch = pending[i];
      setBatchProgress({ current: i + 1, total: pending.length, title: ch.title });

      const result = await handleGenerateChapter(ch.chapterIndex, false);
      if (!result.ok) {
        if (result.rateLimited) {
          toast.error('Paused due to API rate limit. Try again in a minute.');
          break;
        }
        consecutiveFailures += 1;
        if (consecutiveFailures >= 2) {
          toast.error('Paused batch generation after consecutive AI service errors.');
          break;
        }
      } else {
        consecutiveFailures = 0;
      }
      if (i < pending.length - 1 && !stopBatchRef.current) {
        await new Promise((r) => setTimeout(r, 1500));
      }
    }
    setBatchProgress(null);
  };

  const handleGenerateAllClick = () => {
    if (pendingChapters.length === 0) {
      toast.success('All chapters already have cached study notes!');
      return;
    }
    if (pendingChapters.length === 1) {
      runGenerateAll();
      return;
    }
    setConfirmBatchOpen(true);
  };

  const handleExport = async (format, allCached = false) => {
    const items = allCached
      ? allCachedNotes
      : activeChapter && activeNote
        ? [{ ch: activeChapter, note: activeNote }]
        : [];

    if (items.length === 0) {
      toast.error('No generated notes available to export yet.');
      return;
    }

    const guideLabel = 'Study Guide';
    if (format === 'md') {
      downloadNotesAsMarkdown(documentTitle, items, guideLabel, sourceType);
      toast.success(
        allCached ? `Downloaded ${items.length} chapters (.md)!` : 'Notes downloaded (.md)!'
      );
      return;
    }

    setExportingTarget(allCached ? 'book' : 'chapter');
    try {
      if (format === 'pdf') {
        await printNotesAsPdf(documentTitle, items, guideLabel, sourceType, theme);
      } else {
        await downloadNotesAsHtml(documentTitle, items, guideLabel, sourceType, theme);
        toast.success(
          allCached
            ? `Downloaded offline booklet (${items.length} chapters)!`
            : 'Downloaded chapter booklet (.html)!'
        );
      }
    } catch {
      toast.error('Failed to export study notes.');
    } finally {
      setExportingTarget(null);
    }
  };

  const openPracticeModal = (type) => {
    setPracticeCount(type === 'quiz' ? 5 : 8);
    setPracticeDifficulty('mixed');
    setPracticeModal({ type });
  };

  const handleGeneratePractice = async (e) => {
    e.preventDefault();
    if (!activeChapter || !practiceModal) return;
    setGeneratingPractice(true);
    try {
      if (practiceModal.type === 'quiz') {
        const res = await aiService.generateQuiz(documentId, {
          numQuestions: Number(practiceCount),
          title: `${activeChapter.title} - Quiz`,
          chapterIndex: activeChapter.chapterIndex,
          difficulty: practiceDifficulty,
        });
        toast.success('Chapter quiz created!');
        setPracticeModal(null);
        if (res.data?._id) {
          navigate(`/quizzes/${res.data._id}`);
        } else {
          onSwitchTab?.('quizzes');
        }
      } else {
        await aiService.generateFlashcards(documentId, {
          count: Number(practiceCount),
          chapterIndex: activeChapter.chapterIndex,
          difficulty: practiceDifficulty,
        });
        toast.success('Chapter flashcards created!');
        setPracticeModal(null);
        onSwitchTab?.('flashcards');
      }
    } catch (error) {
      toast.error(error.error || error.message || 'Failed to generate practice set.');
    } finally {
      setGeneratingPractice(false);
    }
  };

  if (loading) return <Spinner />;

  if (outlineData.chapters.length === 0) {
    return (
      <div className="space-y-4">
        {sourceType === 'pdf' && !outlineData.hasRealPages && (
          <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center gap-2.5 text-xs text-amber-700 dark:text-amber-300">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>
              This PDF was uploaded before page-number parsing was added. Study notes will still work using estimated sections.
            </span>
          </div>
        )}
        <EmptyState
          icon={BookOpen}
          title={generatingOutline ? 'Scanning document chapters...' : 'Generate Chapter-Wise Study Notes'}
          description="Step 1 builds a complete chapter outline covering the entire study set. Step 2 creates structured notes with rich Mermaid diagrams (when helpful), key concepts, mnemonics, and exam tips — cached so you only generate once."
          actionLabel={generatingOutline ? 'Analyzing Chapters...' : 'Generate Chapter Outline'}
          onAction={generatingOutline ? undefined : () => handleGenerateOutline(false)}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {sourceType === 'pdf' && !outlineData.hasRealPages && (
        <div className="no-print p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center gap-2.5 text-xs text-amber-700 dark:text-amber-300">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>
            This older PDF uses estimated section ranges. Re-upload any PDF to get exact page citations.
          </span>
        </div>
      )}

      {/* Calm Top Control Bar */}
      <div className="no-print flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-3 bg-(--bg-surface) border border-(--border-hairline) rounded-xl px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-mono text-[11.5px] font-medium text-(--text-muted) tabular-nums">
            {sourceType === 'topic'
              ? `${outlineData.chapters.length} MODULES • ${allCachedNotes.length}/${outlineData.chapters.length} DONE`
              : `${outlineData.chapters.length} ${outlineData.chapters.length === 1 ? 'CH' : 'CHS'} • ${outlineData.numPages} ${outlineData.numPages === 1 ? unitLowerSingular.toUpperCase() : unitLowerPlural.toUpperCase()} • ${allCachedNotes.length}/${outlineData.chapters.length} DONE`}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {batchProgress ? (
            <button
              type="button"
              onClick={() => {
                stopBatchRef.current = true;
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/25 rounded-lg hover:bg-red-500/15"
            >
              <Square className="w-3 h-3 fill-current" />
              Stop ({batchProgress.current}/{batchProgress.total})
            </button>
          ) : (
            <button
              type="button"
              onClick={handleGenerateAllClick}
              disabled={generatingChapter !== null || pendingChapters.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-(--bg-surface) border border-(--border-hairline) text-(--text-primary) hover:border-(--border-strong) hover:bg-(--bg-subtle) rounded-lg transition-colors disabled:opacity-45"
            >
              <Play className="w-3 h-3 text-(--accent)" />
              {pendingChapters.length > 0
                ? `Generate All (${pendingChapters.length})`
                : 'All Generated'}
            </button>
          )}

          {allCachedNotes.length > 0 && (
            <ExportMenu
              label={`Export Book (${allCachedNotes.length})`}
              loading={exportingTarget === 'book'}
              onSelect={(format) => handleExport(format, true)}
            />
          )}

          {sourceType !== 'topic' && (
            <button
              type="button"
              onClick={() => handleGenerateOutline(true)}
              disabled={generatingOutline || batchProgress !== null}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-(--text-muted) hover:text-(--text-primary) hover:bg-(--bg-subtle) rounded-lg transition-colors disabled:opacity-45"
              title="Re-scan document chapters"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${generatingOutline ? 'animate-spin' : ''}`} />
              Re-scan
            </button>
          )}
        </div>
      </div>

      {/* Main Split View: Editorial Chapter Rail + Reading Pane */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-7">
        {/* Mobile Chapter Switcher (Clear title + accordion list + Prev/Next) */}
        <div className="no-print lg:hidden space-y-2">
          <div className="bg-(--bg-surface) border border-(--border-hairline) rounded-xl overflow-hidden">
            <div className="flex items-stretch">
              <button
                type="button"
                onClick={() => setMobileChaptersOpen((prev) => !prev)}
                aria-expanded={mobileChaptersOpen}
                className="flex-1 min-w-0 px-3.5 py-3 text-left flex items-center justify-between gap-2.5 hover:bg-(--bg-subtle)/60 transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="font-mono text-[10.5px] font-semibold uppercase tracking-wide text-(--accent-text) tabular-nums">
                      {sourceType === 'topic' ? 'Module' : 'Chapter'} {activePosition + 1} of{' '}
                      {outlineData.chapters.length}
                    </span>
                    {activeChapter && noteMap.has(activeChapter.chapterIndex) && (
                      <span className="inline-flex items-center gap-1 font-mono text-[10px] font-medium px-1.5 py-0.5 rounded bg-(--accent-soft) text-(--accent-text)">
                        <CheckCircle2 className="w-3 h-3" />
                        Ready
                      </span>
                    )}
                  </div>
                  <p className="text-[13.5px] font-semibold text-(--text-primary) truncate">
                    {activeChapter?.title}
                  </p>
                </div>
                {mobileChaptersOpen ? (
                  <ChevronUp className="w-4.5 h-4.5 text-(--text-muted) shrink-0" />
                ) : (
                  <ChevronDown className="w-4.5 h-4.5 text-(--text-muted) shrink-0" />
                )}
              </button>

              {outlineData.chapters.length > 1 && (
                <div className="flex items-center border-l border-(--border-hairline) shrink-0">
                  <button
                    type="button"
                    aria-label="Previous chapter"
                    disabled={activePosition <= 0}
                    onClick={() => {
                      const prev = outlineData.chapters[activePosition - 1];
                      if (prev) {
                        setSelectedChapter(prev.chapterIndex);
                        setMobileChaptersOpen(false);
                      }
                    }}
                    className="h-full px-2.5 text-(--text-secondary) hover:bg-(--bg-subtle) disabled:opacity-30 transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next chapter"
                    disabled={activePosition >= outlineData.chapters.length - 1}
                    onClick={() => {
                      const next = outlineData.chapters[activePosition + 1];
                      if (next) {
                        setSelectedChapter(next.chapterIndex);
                        setMobileChaptersOpen(false);
                      }
                    }}
                    className="h-full px-2.5 border-l border-(--border-hairline) text-(--text-secondary) hover:bg-(--bg-subtle) disabled:opacity-30 transition-colors"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {mobileChaptersOpen && (
              <div className="border-t border-(--border-hairline) divide-y divide-(--border-hairline) max-h-72 overflow-y-auto bg-(--bg-app)/60">
                {outlineData.chapters.map((ch) => {
                  const isActive = activeChapter?.chapterIndex === ch.chapterIndex;
                  const isCached = noteMap.has(ch.chapterIndex);
                  const isGeneratingThis = generatingChapter === ch.chapterIndex;
                  const idxLabel = String(ch.chapterIndex + 1).padStart(2, '0');

                  return (
                    <button
                      key={ch.chapterIndex}
                      type="button"
                      onClick={() => {
                        setSelectedChapter(ch.chapterIndex);
                        setMobileChaptersOpen(false);
                      }}
                      className={`w-full text-left px-3.5 py-2.5 flex items-start justify-between gap-3 transition-colors ${
                        isActive
                          ? 'bg-(--accent-soft) text-(--text-primary)'
                          : 'text-(--text-secondary) hover:bg-(--bg-subtle)'
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span
                          className={`font-mono text-[11px] pt-0.5 shrink-0 tabular-nums ${
                            isActive ? 'text-(--accent-text) font-semibold' : 'text-(--text-muted)'
                          }`}
                        >
                          {idxLabel}
                        </span>
                        <div className="min-w-0">
                          <p
                            className={`text-[13px] leading-snug ${
                              isActive ? 'font-semibold text-(--text-primary)' : 'font-medium'
                            }`}
                          >
                            {ch.title}
                          </p>
                          {sourceType !== 'topic' && (
                            <p className="font-mono text-[10.5px] text-(--text-muted) mt-0.5">
                              {formatUnitRange(ch)}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="pt-0.5 shrink-0">
                        {isGeneratingThis ? (
                          <Loader2 className="w-4 h-4 animate-spin text-(--accent)" />
                        ) : isCached ? (
                          <CheckCircle2 className="w-4 h-4 text-(--accent)" />
                        ) : (
                          <span className="block w-3.5 h-3.5 rounded-full border border-(--border-strong)" />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Desktop Editorial Chapter Rail */}
        <aside className="no-print hidden lg:block lg:col-span-4 xl:col-span-3">
          <p className="font-mono text-[10.5px] font-medium uppercase tracking-wider text-(--text-muted) px-2 mb-2.5">
            {sourceType === 'topic' ? 'Modules' : 'Chapters'}
          </p>
          <div className="space-y-0.5">
            {outlineData.chapters.map((ch) => {
              const isActive = activeChapter?.chapterIndex === ch.chapterIndex;
              const isCached = noteMap.has(ch.chapterIndex);
              const isGeneratingThis = generatingChapter === ch.chapterIndex;
              const idxLabel = String(ch.chapterIndex + 1).padStart(2, '0');

              return (
                <button
                  key={ch.chapterIndex}
                  type="button"
                  onClick={() => setSelectedChapter(ch.chapterIndex)}
                  className={`relative w-full text-left px-3 py-2.5 rounded-lg flex items-start justify-between gap-2.5 transition-colors ${
                    isActive
                      ? 'bg-(--accent-soft) text-(--text-primary)'
                      : 'text-(--text-secondary) hover:bg-(--bg-subtle) hover:text-(--text-primary)'
                  }`}
                >
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-2 bottom-2 w-[2px] rounded-full bg-(--accent)"
                    />
                  )}
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span
                      className={`font-mono text-[11px] pt-0.5 shrink-0 tabular-nums ${
                        isActive ? 'text-(--accent-text) font-semibold' : 'text-(--text-muted)'
                      }`}
                    >
                      {idxLabel}
                    </span>
                    <span className={`text-[13px] leading-snug line-clamp-2 ${isActive ? 'font-semibold' : 'font-medium'}`}>
                      {ch.title}
                    </span>
                  </div>

                  <span className="shrink-0 pt-0.5">
                    {isGeneratingThis ? (
                      <Loader2 className="w-4 h-4 animate-spin text-(--accent)" />
                    ) : isCached ? (
                      <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-(--accent)/15 text-(--accent)">
                        <Check className="w-3 h-3" strokeWidth={2.75} />
                      </span>
                    ) : (
                      <span
                        className={`block w-4 h-4 rounded-full border ${
                          isActive ? 'border-(--accent)' : 'border-(--border-strong)'
                        }`}
                      />
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Centered Editorial Reader Pane */}
        <section className="lg:col-span-8 xl:col-span-9 min-w-0">
          {activeChapter ? (
            <div className="bg-(--bg-surface) border border-(--border-hairline) rounded-2xl p-5 sm:p-7 md:p-9">
              <div className="max-w-3xl mx-auto">
                {/* Chapter Header */}
                <div className="flex flex-col xl:flex-row xl:items-start xl:justify-between gap-3.5 pb-5 mb-6 border-b border-(--border-hairline)">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 mb-2.5">
                      <span className="font-mono text-[11px] font-medium px-2 py-0.5 rounded bg-(--bg-subtle) border border-(--border-hairline) text-(--text-secondary) uppercase">
                        {sourceType === 'topic' ? 'MOD' : 'CH'}{' '}
                        {String(activeChapter.chapterIndex + 1).padStart(2, '0')}
                      </span>
                      {sourceType !== 'topic' && (
                        <span className="font-mono text-[11px] font-medium px-2 py-0.5 rounded bg-(--bg-subtle) border border-(--border-hairline) text-(--text-secondary)">
                          {formatMonoRange(activeChapter)}
                        </span>
                      )}
                      {activeNote && (
                        <span className="text-[11.5px] text-(--text-muted)">
                          Saved {moment(activeNote.generatedAt || activeNote.updatedAt).fromNow()}
                        </span>
                      )}
                    </div>
                    <h3 className="font-display text-2xl sm:text-[30px] font-semibold text-(--text-primary) tracking-tight leading-tight break-words">
                      {activeChapter.title}
                    </h3>
                  </div>

                  {activeNote && (
                    <div className="no-print flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleGenerateChapter(activeChapter.chapterIndex, true)}
                        disabled={generatingChapter !== null}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-(--text-secondary) bg-(--bg-subtle) hover:text-(--text-primary) border border-(--border-hairline) rounded-lg transition-colors disabled:opacity-45"
                        title="Regenerate this chapter"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${
                            generatingChapter === activeChapter.chapterIndex ? 'animate-spin' : ''
                          }`}
                        />
                        Regenerate
                      </button>
                      <ExportMenu
                        label="Export"
                        variant="primary"
                        loading={exportingTarget === 'chapter'}
                        onSelect={(format) => handleExport(format, false)}
                      />
                    </div>
                  )}
                </div>

                {/* Body */}
                {generatingChapter === activeChapter.chapterIndex ? (
                  <div className="py-16 text-center space-y-3">
                    <Loader2 className="w-7 h-7 animate-spin text-(--accent) mx-auto" />
                    <p className="text-sm font-semibold text-(--text-primary)">
                      Generating study notes &amp; visual workflow...
                    </p>
                    <p className="text-xs text-(--text-muted)">
                      {sourceType === 'topic'
                        ? `Synthesizing ${activeChapter.title} and creating diagrams where they clarify concepts.`
                        : `Reading ${formatUnitRange(activeChapter).toLowerCase()} and creating diagrams only where they clarify concepts.`}
                    </p>
                  </div>
                ) : activeNote ? (
                  <div className="space-y-7">
                    {/* Overview */}
                    <div className="print-avoid-break p-4 sm:p-5 rounded-xl bg-(--accent-soft) border border-(--accent-border)">
                      <div className="flex items-center gap-2 font-mono text-[10.5px] font-medium uppercase tracking-wider text-(--accent-text) mb-2">
                        <BookOpen className="w-3.5 h-3.5" />
                        {sourceType === 'topic' ? 'Module Overview' : 'Chapter Overview'}
                      </div>
                      <MarkdownRenderer content={activeNote.overview} />
                    </div>

                    {/* Visual Diagrams */}
                    {activeNote.diagrams?.length > 0 && (
                      <div className="space-y-3">
                        <h4 className="font-display text-lg font-semibold text-(--text-primary) flex items-center gap-2">
                          <Network className="w-4.5 h-4.5 text-(--accent)" />
                          Visual Diagrams
                        </h4>
                        <div className="grid grid-cols-1 gap-4">
                          <Suspense
                            fallback={
                              <div className="p-8 rounded-xl bg-(--bg-app) border border-(--border-hairline) text-center text-sm text-(--text-muted)">
                                Loading diagram renderer...
                              </div>
                            }
                          >
                            {activeNote.diagrams.map((diagram, idx) => (
                              <MermaidDiagram
                                key={`${activeNote._id}-${idx}`}
                                diagramKey={`${activeNote._id}-${idx}`}
                                title={diagram.title}
                                diagramType={diagram.diagramType}
                                caption={diagram.caption}
                                walkthrough={diagram.walkthrough}
                                code={diagram.mermaidCode}
                                onRegenerate={() =>
                                  handleGenerateChapter(activeChapter.chapterIndex, true)
                                }
                              />
                            ))}
                          </Suspense>
                        </div>
                      </div>
                    )}

                    {/* Detailed Markdown Notes */}
                    {activeNote.markdownNotes && (
                      <div className="space-y-3">
                        <h4 className="font-display text-lg font-semibold text-(--text-primary) flex items-center gap-2">
                          <BookOpen className="w-4.5 h-4.5 text-(--accent)" />
                          Structured Study Notes
                        </h4>
                        <MarkdownRenderer content={activeNote.markdownNotes} />
                      </div>
                    )}

                    {/* Key Concepts */}
                    {activeNote.keyConcepts?.length > 0 && (
                      <div className="space-y-3 pt-2 border-t border-(--border-hairline)">
                        <h4 className="font-display text-lg font-semibold text-(--text-primary) flex items-center gap-2">
                          <BrainCircuit className="w-4.5 h-4.5 text-(--accent)" />
                          Key Concepts
                          <span className="font-mono text-xs text-(--text-muted)">
                            ({activeNote.keyConcepts.length})
                          </span>
                        </h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {activeNote.keyConcepts.map((concept, idx) => (
                            <div
                              key={idx}
                              className="print-avoid-break p-4 rounded-xl bg-(--bg-app) border border-(--border-hairline)"
                            >
                              <p className="text-[13.5px] font-semibold text-(--text-primary) mb-1">
                                {concept.term}
                              </p>
                              <p className="text-xs text-(--text-secondary) leading-relaxed">
                                {concept.explanation}
                              </p>
                              {concept.example && (
                                <p className="mt-2 pt-2 border-t border-(--border-hairline) text-xs text-(--accent-text)">
                                  <span className="font-semibold">Example: </span>
                                  {concept.example}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Formulas or Code */}
                    {activeNote.formulasOrCode?.length > 0 && (
                      <div className="space-y-3">
                        <h4 className="font-display text-lg font-semibold text-(--text-primary) flex items-center gap-2">
                          <Code2 className="w-4.5 h-4.5 text-(--text-muted)" />
                          Formulas &amp; Code Snippets
                        </h4>
                        <div className="space-y-3">
                          {activeNote.formulasOrCode.map((item, idx) => (
                            <div
                              key={idx}
                              className="print-avoid-break rounded-xl border border-(--border-hairline) overflow-hidden bg-slate-950"
                            >
                              <div className="px-4 py-2 bg-slate-900 border-b border-slate-800 text-xs font-medium text-slate-300 flex items-center justify-between">
                                <span>{item.label}</span>
                                <span className="font-mono text-[10px] text-slate-400 uppercase">
                                  {item.language || 'text'}
                                </span>
                              </div>
                              <pre className="p-4 text-xs font-mono text-slate-100 overflow-x-auto leading-relaxed">
                                <code>{item.content}</code>
                              </pre>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Mnemonics + Exam Tips */}
                    {(activeNote.mnemonics?.length > 0 || activeNote.examTips?.length > 0) && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                        {activeNote.mnemonics?.length > 0 && (
                          <div className="print-avoid-break p-4 sm:p-5 rounded-xl bg-(--accent-soft) border border-(--accent-border)">
                            <h4 className="text-[13px] font-semibold text-(--accent-text) flex items-center gap-2 mb-2.5">
                              <Lightbulb className="w-4 h-4" />
                              Memory Tricks &amp; Mnemonics
                            </h4>
                            <ul className="space-y-1.5 text-xs text-(--text-secondary) leading-relaxed list-disc list-inside">
                              {activeNote.mnemonics.map((tip, idx) => (
                                <li key={idx}>{tip}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {activeNote.examTips?.length > 0 && (
                          <div className="print-avoid-break p-4 sm:p-5 rounded-xl bg-amber-500/10 border border-amber-500/25">
                            <h4 className="text-[13px] font-semibold text-amber-700 dark:text-amber-300 flex items-center gap-2 mb-2.5">
                              <Target className="w-4 h-4" />
                              Exam &amp; Interview Tips
                            </h4>
                            <ul className="space-y-1.5 text-xs text-(--text-secondary) leading-relaxed list-disc list-inside">
                              {activeNote.examTips.map((tip, idx) => (
                                <li key={idx}>{tip}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Quick Recap */}
                    {activeNote.quickRecap?.length > 0 && (
                      <div className="print-avoid-break p-4 sm:p-5 rounded-xl bg-(--bg-subtle) border border-(--border-hairline)">
                        <h4 className="text-[13px] font-semibold text-(--text-primary) flex items-center gap-2 mb-3">
                          <ListChecks className="w-4 h-4 text-(--accent)" />
                          Quick Recap
                        </h4>
                        <ul className="space-y-2">
                          {activeNote.quickRecap.map((point, idx) => (
                            <li
                              key={idx}
                              className="flex items-start gap-2 text-xs text-(--text-secondary) leading-relaxed"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 text-(--accent) mt-0.5 shrink-0" />
                              <span>{point}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Practice Footer */}
                    <div className="no-print pt-6 border-t border-(--border-hairline) flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-(--text-primary)">
                          Practice this {sourceType === 'topic' ? 'module' : 'chapter'}
                        </p>
                        <p className="text-xs text-(--text-muted)">
                          {sourceType === 'topic'
                            ? `Test yourself with questions generated for Module ${activeChapter.chapterIndex + 1}.`
                            : `Test yourself with questions generated strictly from ${formatUnitRange(activeChapter).toLowerCase()}.`}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openPracticeModal('flashcards')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-(--bg-subtle) hover:bg-(--accent-soft) hover:text-(--accent-text) text-(--text-primary) border border-(--border-hairline) rounded-lg transition-colors"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          Flashcards
                        </button>
                        <button
                          type="button"
                          onClick={() => openPracticeModal('quiz')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-(--accent) hover:bg-(--accent-hover) text-white rounded-lg transition-colors"
                        >
                          <BrainCircuit className="w-3.5 h-3.5" />
                          Take Quiz
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="py-12 text-center">
                    {activeChapter.keyTopics?.length > 0 && (
                      <div className="flex flex-wrap justify-center gap-1.5 mb-5">
                        {activeChapter.keyTopics.map((topic, idx) => (
                          <span
                            key={idx}
                            className="px-2.5 py-1 text-xs font-medium rounded-md bg-(--bg-subtle) border border-(--border-hairline) text-(--text-secondary)"
                          >
                            {topic}
                          </span>
                        ))}
                      </div>
                    )}
                    <p className="text-sm text-(--text-secondary) max-w-md mx-auto mb-5 leading-relaxed">
                      Generate detailed study notes with visual diagrams where helpful. Once generated, they are saved in MongoDB for instant access.
                    </p>
                    <button
                      type="button"
                      disabled={generatingChapter !== null}
                      onClick={() => handleGenerateChapter(activeChapter.chapterIndex, false)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 bg-(--accent) hover:bg-(--accent-hover) text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-50"
                    >
                      <PenLine className="w-4 h-4" />
                      {generatingChapter !== null
                        ? 'Generating another chapter...'
                        : 'Generate Chapter Notes'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </section>
      </div>

      {/* Confirm Batch Generation Modal */}
      <Modal
        isOpen={confirmBatchOpen}
        onClose={() => setConfirmBatchOpen(false)}
        title={`Generate ${pendingChapters.length} Pending ${sourceType === 'topic' ? 'Modules' : 'Chapters'}?`}
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-(--text-secondary) leading-relaxed">
            This will sequentially generate study notes for all{' '}
            <span className="font-semibold text-(--text-primary)">
              {pendingChapters.length}
            </span>{' '}
            remaining {sourceType === 'topic' ? 'modules' : 'chapters'} using Gemini API quota. You can stop anytime.
          </p>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setConfirmBatchOpen(false)}
              className="px-4 py-2 text-sm font-semibold text-(--text-secondary) hover:bg-(--bg-subtle) rounded-lg"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                setConfirmBatchOpen(false);
                runGenerateAll();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-(--accent) hover:bg-(--accent-hover) text-white text-sm font-semibold rounded-lg"
            >
              <Play className="w-3.5 h-3.5" />
              Start Batch ({pendingChapters.length})
            </button>
          </div>
        </div>
      </Modal>

      {/* Chapter Quiz / Flashcards Modal */}
      <Modal
        isOpen={Boolean(practiceModal)}
        onClose={() => !generatingPractice && setPracticeModal(null)}
        title={
          practiceModal?.type === 'quiz'
            ? `Quiz: ${activeChapter?.title || 'Chapter'}`
            : `Flashcards: ${activeChapter?.title || 'Chapter'}`
        }
        maxWidth="max-w-md"
      >
        <form onSubmit={handleGeneratePractice} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-[13px] font-semibold text-(--text-primary)">
              Difficulty level
            </label>
            <div className="grid grid-cols-4 gap-1.5">
              {DIFFICULTY_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setPracticeDifficulty(opt.value)}
                  className={`py-2 text-xs font-semibold rounded-lg border transition-colors ${
                    practiceDifficulty === opt.value
                      ? 'bg-(--accent-soft) border-(--accent-border) text-(--accent-text)'
                      : 'bg-(--bg-app) border-(--border-hairline) text-(--text-secondary) hover:border-(--border-strong)'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[13px] font-semibold text-(--text-primary)">
              Number of {practiceModal?.type === 'quiz' ? 'questions' : 'cards'}
            </label>
            <input
              type="number"
              min={1}
              max={practiceModal?.type === 'quiz' ? 20 : 30}
              value={practiceCount}
              onChange={(e) => setPracticeCount(e.target.value)}
              className="w-full h-11 px-3.5 border border-(--border-strong) rounded-lg bg-(--bg-app) text-(--text-primary) text-sm focus:outline-none focus:border-(--accent) focus:ring-3 focus:ring-(--accent)/15"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPracticeModal(null)}
              disabled={generatingPractice}
              className="px-4 py-2 text-sm font-semibold text-(--text-secondary) hover:bg-(--bg-subtle) rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={generatingPractice}
              className="inline-flex items-center gap-2 px-4 py-2 bg-(--accent) hover:bg-(--accent-hover) text-white text-sm font-semibold rounded-lg disabled:opacity-50"
            >
              {generatingPractice ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <PenLine className="w-4 h-4" />
              )}
              {generatingPractice ? 'Generating...' : 'Generate'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default StudyNotesTab;
