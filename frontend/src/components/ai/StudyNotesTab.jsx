import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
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
  CheckCircle2,
  Code2,
  Lightbulb,
  ListChecks,
  Loader2,
  Network,
  Play,
  RefreshCw,
  Sparkles,
  Square,
  Target,
} from 'lucide-react';

// Lazy-load MermaidDiagram so mermaid is only downloaded when a study note renders diagrams
const MermaidDiagram = lazy(() => import('./MermaidDiagram'));

const DIFFICULTY_OPTIONS = [
  { value: 'mixed', label: 'Mixed' },
  { value: 'easy', label: 'Easy' },
  { value: 'medium', label: 'Medium' },
  { value: 'hard', label: 'Hard' },
];

const StudyNotesTab = ({ documentId, documentTitle, onSwitchTab }) => {
  const navigate = useNavigate();
  const stopBatchRef = useRef(false);

  const [loading, setLoading] = useState(true);
  const [outlineData, setOutlineData] = useState({
    numPages: 0,
    hasRealPages: true,
    outlineStatus: 'none',
    chapters: [],
    notes: [],
  });

  const [selectedChapter, setSelectedChapter] = useState(0);
  const [depth, setDepth] = useState('detailed'); // 'detailed' | 'quick'

  const [generatingOutline, setGeneratingOutline] = useState(false);
  const [generatingChapter, setGeneratingChapter] = useState(null);
  const [batchProgress, setBatchProgress] = useState(null); // { current, total, title }
  const [confirmBatchOpen, setConfirmBatchOpen] = useState(false);
  const [exportingTarget, setExportingTarget] = useState(null); // 'book' | 'chapter' | null

  // Chapter-scoped practice modal state
  const [practiceModal, setPracticeModal] = useState(null); // { type: 'quiz' | 'flashcards' }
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
      map.set(`${note.chapterIndex}:${note.depth}`, note);
    }
    return map;
  }, [outlineData.notes]);

  const activeChapter =
    outlineData.chapters.find((c) => c.chapterIndex === selectedChapter) || outlineData.chapters[0];
  const activeNote = activeChapter ? noteMap.get(`${activeChapter.chapterIndex}:${depth}`) : null;

  const allCachedNotesForDepth = useMemo(
    () =>
      outlineData.chapters
        .map((ch) => ({ ch, note: noteMap.get(`${ch.chapterIndex}:${depth}`) }))
        .filter((item) => Boolean(item.note)),
    [outlineData.chapters, noteMap, depth]
  );

  const pendingChaptersForDepth = useMemo(
    () => outlineData.chapters.filter((ch) => !noteMap.has(`${ch.chapterIndex}:${depth}`)),
    [outlineData.chapters, noteMap, depth]
  );

  const upsertNoteLocally = (newNote) => {
    setOutlineData((prev) => {
      const filtered = prev.notes.filter(
        (n) => !(n.chapterIndex === newNote.chapterIndex && n.depth === newNote.depth)
      );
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
        depth,
        force,
      });
      if (res.data) {
        upsertNoteLocally(res.data);
      }
      if (!res.cached) {
        toast.success(`Chapter ${chapterIndex + 1} notes generated!`);
      }
      return { ok: true };
    } catch (error) {
      const status = error?.statusCode;
      toast.error(error.error || error.message || 'Failed to generate chapter notes.');
      return { ok: false, rateLimited: status === 429 };
    } finally {
      setGeneratingChapter(null);
    }
  };

  const runGenerateAll = async () => {
    const pending = [...pendingChaptersForDepth];
    if (pending.length === 0) {
      toast.success('All chapters already have cached notes for this depth!');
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
    if (pendingChaptersForDepth.length === 0) {
      toast.success('All chapters already have cached notes for this depth!');
      return;
    }
    if (pendingChaptersForDepth.length === 1) {
      runGenerateAll();
      return;
    }
    setConfirmBatchOpen(true);
  };

  const handleExport = async (format, allCached = false) => {
    const items = allCached
      ? allCachedNotesForDepth
      : activeChapter && activeNote
        ? [{ ch: activeChapter, note: activeNote }]
        : [];

    if (items.length === 0) {
      toast.error('No generated notes available to export yet.');
      return;
    }

    const depthLabel = depth === 'quick' ? 'Quick Revision Notes' : 'Detailed Study Guide';
    if (format === 'md') {
      downloadNotesAsMarkdown(documentTitle, items, depthLabel);
      toast.success(
        allCached ? `Downloaded ${items.length} chapters (.md)!` : 'Chapter notes downloaded (.md)!'
      );
      return;
    }

    setExportingTarget(allCached ? 'book' : 'chapter');
    try {
      if (format === 'pdf') {
        await printNotesAsPdf(documentTitle, items, depthLabel);
      } else {
        await downloadNotesAsHtml(documentTitle, items, depthLabel);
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
        {!outlineData.hasRealPages && (
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-center gap-2.5 text-xs text-amber-800">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>
              This PDF was uploaded before page-number parsing was added. Study notes will still work using estimated sections.
            </span>
          </div>
        )}
        <EmptyState
          icon={BookOpen}
          title={generatingOutline ? 'Scanning document chapters...' : 'Generate Chapter-Wise Study Notes'}
          description="Step 1 builds a complete chapter outline covering the entire PDF. Step 2 creates visual study notes with rich Mermaid diagrams (when helpful), key concepts, mnemonics, and exam tips — cached so you only generate once."
          actionLabel={generatingOutline ? 'Analyzing Chapters...' : 'Generate Chapter Outline'}
          onAction={generatingOutline ? undefined : () => handleGenerateOutline(false)}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {!outlineData.hasRealPages && (
        <div className="no-print p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-center gap-2.5 text-xs text-amber-800">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>
            This older PDF uses estimated section ranges. Re-upload any PDF to get exact PDF page citations.
          </span>
        </div>
      )}

      {/* Top Controls */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 bg-white/80 backdrop-blur-xl border border-slate-200/60 rounded-2xl p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-semibold text-slate-600">
            {`${outlineData.chapters.length} chapter${outlineData.chapters.length === 1 ? '' : 's'} • ${outlineData.numPages} page${outlineData.numPages === 1 ? '' : 's'} • ${allCachedNotesForDepth.length}/${outlineData.chapters.length} generated`}
          </span>

          {/* Depth Switcher */}
          <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200/70">
            {[
              { id: 'detailed', label: 'Detailed Notes' },
              { id: 'quick', label: 'Quick Revision' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDepth(opt.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                  depth === opt.id
                    ? 'bg-white text-emerald-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {batchProgress ? (
            <button
              type="button"
              onClick={() => {
                stopBatchRef.current = true;
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-red-50 text-red-700 border border-red-200 rounded-xl hover:bg-red-100"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              Stop ({batchProgress.current}/{batchProgress.total})
            </button>
          ) : (
            <button
              type="button"
              onClick={handleGenerateAllClick}
              disabled={generatingChapter !== null || pendingChaptersForDepth.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white border border-emerald-200 text-emerald-700 hover:bg-emerald-50 rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Play className="w-3.5 h-3.5" />
              {pendingChaptersForDepth.length > 0
                ? `Generate All (${pendingChaptersForDepth.length})`
                : 'All Generated'}
            </button>
          )}

          {allCachedNotesForDepth.length > 0 && (
            <ExportMenu
              label={`Export Book (${allCachedNotesForDepth.length})`}
              loading={exportingTarget === 'book'}
              onSelect={(format) => handleExport(format, true)}
            />
          )}

          <button
            type="button"
            onClick={() => handleGenerateOutline(true)}
            disabled={generatingOutline || batchProgress !== null}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 rounded-xl transition-colors"
            title="Re-scan document chapters"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${generatingOutline ? 'animate-spin' : ''}`} />
            Re-scan
          </button>
        </div>
      </div>

      {/* Main Split View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Chapter Sidebar */}
        <aside className="no-print lg:col-span-4 space-y-2">
          {outlineData.chapters.map((ch) => {
            const isActive = activeChapter?.chapterIndex === ch.chapterIndex;
            const isCached = noteMap.has(`${ch.chapterIndex}:${depth}`);
            const isGeneratingThis = generatingChapter === ch.chapterIndex;

            return (
              <button
                key={ch.chapterIndex}
                type="button"
                onClick={() => setSelectedChapter(ch.chapterIndex)}
                className={`w-full text-left p-4 rounded-2xl border transition-all duration-200 ${
                  isActive
                    ? 'bg-white border-emerald-400 shadow-lg shadow-emerald-500/10'
                    : 'bg-white/70 border-slate-200/60 hover:bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-start justify-between gap-2 mb-1">
                  <span
                    className={`text-[11px] font-bold uppercase tracking-wide ${
                      isActive ? 'text-emerald-600' : 'text-slate-400'
                    }`}
                  >
                    Chapter {ch.chapterIndex + 1} • p. {ch.startPage}
                    {ch.endPage > ch.startPage ? `–${ch.endPage}` : ''}
                  </span>
                  {isGeneratingThis ? (
                    <Loader2 className="w-4 h-4 animate-spin text-emerald-500 shrink-0" />
                  ) : isCached ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  ) : (
                    <span className="w-2.5 h-2.5 rounded-full bg-slate-200 mt-1 shrink-0" />
                  )}
                </div>
                <p className="text-sm font-semibold text-slate-900 line-clamp-2">{ch.title}</p>
                {ch.summaryHint && (
                  <p className="text-xs text-slate-500 line-clamp-2 mt-1">{ch.summaryHint}</p>
                )}
              </button>
            );
          })}
        </aside>

        {/* Reader Panel */}
        <section className="lg:col-span-8 min-w-0">
          {activeChapter ? (
            <div className="bg-white/80 backdrop-blur-xl border border-slate-200/60 rounded-2xl shadow-xl shadow-slate-200/40 p-6">
              {/* Chapter Header */}
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 mb-5 border-b border-slate-200/60">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="px-2.5 py-0.5 text-[11px] font-semibold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                      Chapter {activeChapter.chapterIndex + 1}
                    </span>
                    <span className="px-2.5 py-0.5 text-[11px] font-semibold rounded-full bg-slate-100 text-slate-600">
                      Pages {activeChapter.startPage}
                      {activeChapter.endPage > activeChapter.startPage
                        ? `–${activeChapter.endPage}`
                        : ''}
                    </span>
                    {activeNote && (
                      <span className="text-[11px] text-slate-400">
                        Saved {moment(activeNote.generatedAt || activeNote.updatedAt).fromNow()}
                      </span>
                    )}
                  </div>
                  <h3 className="text-xl font-semibold text-slate-900">{activeChapter.title}</h3>
                </div>

                {activeNote && (
                  <div className="no-print flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleGenerateChapter(activeChapter.chapterIndex, true)}
                      disabled={generatingChapter !== null}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-emerald-50 hover:text-emerald-700 rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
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

              {/* Note Body or Generate Prompt */}
              {generatingChapter === activeChapter.chapterIndex ? (
                <div className="py-16 text-center space-y-3">
                  <Loader2 className="w-8 h-8 animate-spin text-emerald-500 mx-auto" />
                  <p className="text-sm font-semibold text-slate-800">
                    Generating {depth === 'quick' ? 'Quick Revision' : 'Detailed'} notes &amp; visual workflow...
                  </p>
                  <p className="text-xs text-slate-500">
                    Reading pages {activeChapter.startPage}–{activeChapter.endPage} and creating diagrams only where they clarify concepts.
                  </p>
                </div>
              ) : activeNote ? (
                <div className="space-y-6">
                  {/* Overview */}
                  <div className="print-avoid-break p-5 rounded-2xl bg-linear-to-br from-emerald-50/90 to-teal-50/70 border border-emerald-200/70">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-emerald-700 mb-2">
                      <BookOpen className="w-4 h-4" />
                      Chapter Overview
                    </div>
                    <p className="text-sm text-slate-800 leading-relaxed">{activeNote.overview}</p>
                  </div>

                  {/* Visual Diagrams (only rendered when AI found a diagram genuinely useful) */}
                  {activeNote.diagrams?.length > 0 && (
                    <div className="space-y-3">
                      <h4 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                        <Network className="w-5 h-5 text-emerald-600" />
                        Visual Diagrams
                      </h4>
                      <div className="grid grid-cols-1 gap-4">
                        <Suspense
                          fallback={
                            <div className="p-8 rounded-2xl bg-white border border-slate-200 text-center text-sm text-slate-500">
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
                    <div className="p-5 md:p-6 rounded-2xl bg-white border border-slate-200/70 shadow-sm">
                      <h4 className="text-base font-semibold text-slate-900 mb-3 flex items-center gap-2">
                        <Sparkles className="w-5 h-5 text-emerald-600" />
                        Structured Study Notes
                      </h4>
                      <MarkdownRenderer content={activeNote.markdownNotes} />
                    </div>
                  )}

                  {/* Key Concepts */}
                  {activeNote.keyConcepts?.length > 0 && (
                    <div className="space-y-3">
                      <h4 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                        <BrainCircuit className="w-5 h-5 text-purple-600" />
                        Key Concepts ({activeNote.keyConcepts.length})
                      </h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                        {activeNote.keyConcepts.map((concept, idx) => (
                          <div
                            key={idx}
                            className="print-avoid-break p-4 rounded-2xl bg-white border border-slate-200/70 shadow-sm"
                          >
                            <p className="text-sm font-semibold text-slate-900 mb-1">
                              {concept.term}
                            </p>
                            <p className="text-xs text-slate-600 leading-relaxed">
                              {concept.explanation}
                            </p>
                            {concept.example && (
                              <p className="mt-2 pt-2 border-t border-slate-100 text-xs text-emerald-700">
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
                      <h4 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                        <Code2 className="w-5 h-5 text-slate-700" />
                        Formulas &amp; Code Snippets
                      </h4>
                      <div className="space-y-3">
                        {activeNote.formulasOrCode.map((item, idx) => (
                          <div
                            key={idx}
                            className="print-avoid-break rounded-2xl border border-slate-200/80 overflow-hidden bg-slate-900"
                          >
                            <div className="px-4 py-2 bg-slate-800 text-xs font-semibold text-slate-200 flex items-center justify-between">
                              <span>{item.label}</span>
                              <span className="text-slate-400 uppercase">
                                {item.language || 'text'}
                              </span>
                            </div>
                            <pre className="p-4 text-xs text-emerald-200 overflow-x-auto leading-relaxed">
                              <code>{item.content}</code>
                            </pre>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Mnemonics + Exam Tips */}
                  {(activeNote.mnemonics?.length > 0 || activeNote.examTips?.length > 0) && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {activeNote.mnemonics?.length > 0 && (
                        <div className="print-avoid-break p-5 rounded-2xl bg-emerald-50/70 border border-emerald-200/70">
                          <h4 className="text-sm font-semibold text-emerald-900 flex items-center gap-2 mb-3">
                            <Lightbulb className="w-4 h-4 text-emerald-600" />
                            Memory Tricks &amp; Mnemonics
                          </h4>
                          <ul className="space-y-2 text-xs text-emerald-900/90 leading-relaxed list-disc list-inside">
                            {activeNote.mnemonics.map((tip, idx) => (
                              <li key={idx}>{tip}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {activeNote.examTips?.length > 0 && (
                        <div className="print-avoid-break p-5 rounded-2xl bg-amber-50/80 border border-amber-200/80">
                          <h4 className="text-sm font-semibold text-amber-900 flex items-center gap-2 mb-3">
                            <Target className="w-4 h-4 text-amber-600" />
                            Exam &amp; Interview Tips
                          </h4>
                          <ul className="space-y-2 text-xs text-amber-900/90 leading-relaxed list-disc list-inside">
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
                    <div className="print-avoid-break p-5 rounded-2xl bg-slate-50 border border-slate-200/80">
                      <h4 className="text-sm font-semibold text-slate-900 flex items-center gap-2 mb-3">
                        <ListChecks className="w-4 h-4 text-teal-600" />
                        Quick Recap
                      </h4>
                      <ul className="space-y-2">
                        {activeNote.quickRecap.map((point, idx) => (
                          <li
                            key={idx}
                            className="flex items-start gap-2 text-xs text-slate-700 leading-relaxed"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 mt-0.5 shrink-0" />
                            <span>{point}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Practice from this Chapter */}
                  <div className="no-print mt-2 pt-6 border-t border-slate-200/60 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">Practice this chapter</p>
                      <p className="text-xs text-slate-500">
                        Test yourself with questions generated strictly from pages{' '}
                        {activeChapter.startPage}–{activeChapter.endPage}.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openPracticeModal('flashcards')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-200 hover:bg-purple-100 rounded-xl transition-colors"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        Chapter Flashcards
                      </button>
                      <button
                        type="button"
                        onClick={() => openPracticeModal('quiz')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-linear-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white rounded-xl shadow-md shadow-emerald-500/20"
                      >
                        <BrainCircuit className="w-3.5 h-3.5" />
                        Chapter Quiz
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="py-12 text-center">
                  {activeChapter.keyTopics?.length > 0 && (
                    <div className="flex flex-wrap justify-center gap-2 mb-5">
                      {activeChapter.keyTopics.map((topic, idx) => (
                        <span
                          key={idx}
                          className="px-3 py-1 text-xs font-medium rounded-full bg-slate-100 text-slate-600"
                        >
                          {topic}
                        </span>
                      ))}
                    </div>
                  )}
                  <p className="text-sm text-slate-600 max-w-md mx-auto mb-5">
                    Generate{' '}
                    <span className="font-semibold text-slate-900">
                      {depth === 'quick' ? 'Quick Revision' : 'Detailed Study Guide'}
                    </span>{' '}
                    notes with detailed visual diagrams where helpful. Once generated, it is cached in MongoDB.
                  </p>
                  <button
                    type="button"
                    disabled={generatingChapter !== null}
                    onClick={() => handleGenerateChapter(activeChapter.chapterIndex, false)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-linear-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white text-sm font-semibold rounded-xl shadow-lg shadow-emerald-500/25 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Sparkles className="w-4 h-4" />
                    {generatingChapter !== null ? 'Generating another chapter...' : 'Generate Chapter Notes'}
                  </button>
                </div>
              )}
            </div>
          ) : null}
        </section>
      </div>

      {/* Confirm Batch Generation Modal */}
      <Modal
        isOpen={confirmBatchOpen}
        onClose={() => setConfirmBatchOpen(false)}
        title={`Generate ${pendingChaptersForDepth.length} Pending Chapters?`}
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600 leading-relaxed">
            This will sequentially generate{' '}
            <span className="font-semibold text-slate-900">
              {depth === 'quick' ? 'Quick Revision' : 'Detailed Study Guide'}
            </span>{' '}
            notes for all <span className="font-semibold text-slate-900">{pendingChaptersForDepth.length}</span> remaining chapters using Gemini API quota. You can stop anytime using the Stop button.
          </p>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setConfirmBatchOpen(false)}
              className="px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                setConfirmBatchOpen(false);
                runGenerateAll();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-linear-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white text-sm font-semibold rounded-xl shadow-md shadow-emerald-500/20"
            >
              <Play className="w-3.5 h-3.5" />
              Start Batch ({pendingChaptersForDepth.length})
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
        <form onSubmit={handleGeneratePractice} className="space-y-5">
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wide">
              Difficulty Level
            </label>
            <div className="grid grid-cols-4 gap-2">
              {DIFFICULTY_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setPracticeDifficulty(opt.value)}
                  className={`py-2 text-xs font-semibold rounded-xl border transition-all ${
                    practiceDifficulty === opt.value
                      ? 'bg-emerald-50 border-emerald-500 text-emerald-700'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wide">
              Number of {practiceModal?.type === 'quiz' ? 'Questions' : 'Cards'}
            </label>
            <input
              type="number"
              min={1}
              max={practiceModal?.type === 'quiz' ? 20 : 30}
              value={practiceCount}
              onChange={(e) => setPracticeCount(e.target.value)}
              className="w-full h-11 px-4 border-2 border-slate-200 rounded-xl bg-slate-50/50 text-slate-900 text-sm font-medium focus:outline-none focus:border-emerald-500 focus:bg-white"
            />
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setPracticeModal(null)}
              disabled={generatingPractice}
              className="px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={generatingPractice}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-linear-to-r from-emerald-500 to-teal-500 text-white text-sm font-semibold rounded-xl shadow-lg shadow-emerald-500/25 disabled:opacity-50"
            >
              {generatingPractice ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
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
