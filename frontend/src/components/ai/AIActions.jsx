import React, { useState, useEffect, useMemo } from 'react';
import aiService from '../../services/aiService';
import MarkdownRenderer from '../common/MarkdownRenderer';
import Modal from '../common/Modal';
import toast from 'react-hot-toast';
import {
  Sparkles,
  BookOpen,
  Lightbulb,
  Loader2,
  History,
  Trash2,
  Copy,
  Check,
  Eye,
  Clock,
} from 'lucide-react';

const formatTimestamp = (iso) => {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;

  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;

  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `${diffDays}d ago`;

  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined,
  });
};

const getPreviewText = (markdown = '') => {
  const cleaned = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#>*_`~-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length <= 160) return cleaned;
  return `${cleaned.slice(0, 160).trim()}...`;
};

const formatPageLabel = (pages, sourceType) => {
  if (!Array.isArray(pages) || pages.length === 0 || sourceType === 'topic') return null;
  const prefix = sourceType === 'images' ? 'Photo' : 'Page';
  return pages.length === 1 ? `${prefix} ${pages[0]}` : `${prefix}s ${pages.join(', ')}`;
};

const AIActions = ({ documentId, sourceType = 'pdf', onHistoryCountChange }) => {
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [concept, setConcept] = useState('');
  const [explainLoading, setExplainLoading] = useState(false);

  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [deletingId, setDeletingId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [copiedId, setCopiedId] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [activeEntry, setActiveEntry] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const fetchHistory = async () => {
      setHistoryLoading(true);
      try {
        const res = await aiService.getAIActionHistory(documentId);
        if (!cancelled) {
          const items = res.data || [];
          setHistory(items);
        }
      } catch (error) {
        if (!cancelled) {
          console.error('Failed to load AI Actions history:', error);
        }
      } finally {
        if (!cancelled) {
          setHistoryLoading(false);
        }
      }
    };
    fetchHistory();
    return () => {
      cancelled = true;
    };
  }, [documentId]);

  useEffect(() => {
    if (!historyLoading) {
      onHistoryCountChange?.(history.length);
    }
  }, [history.length, historyLoading, onHistoryCountChange]);

  const counts = useMemo(() => {
    let summary = 0;
    let explain = 0;
    for (const item of history) {
      if (item.type === 'summary') summary += 1;
      else if (item.type === 'explain') explain += 1;
    }
    return { all: history.length, summary, explain };
  }, [history]);

  const filteredHistory = useMemo(() => {
    if (filter === 'all') return history;
    return history.filter((item) => item.type === filter);
  }, [history, filter]);

  const openEntryModal = (entry) => {
    setActiveEntry(entry);
    setModalOpen(true);
  };

  const handleGenerateSummary = async () => {
    setSummaryLoading(true);
    try {
      const res = await aiService.generateSummary(documentId);
      const d = res.data || {};
      const entry = {
        _id: d._id || `temp-${Date.now()}`,
        type: 'summary',
        prompt: d.prompt || 'Document Summary',
        response: d.response || d.summary || 'No summary generated.',
        relevantChunks: d.relevantChunks || [],
        relevantPages: d.relevantPages || [],
        createdAt: d.createdAt || new Date().toISOString(),
      };
      setHistory((prev) => [entry, ...prev]);
      openEntryModal(entry);
      toast.success('Summary generated and saved!');
    } catch (error) {
      toast.error(error.error || error.message || 'Failed to generate summary.');
    } finally {
      setSummaryLoading(false);
    }
  };

  const handleExplainConcept = async (e) => {
    e.preventDefault();
    const trimmed = concept.trim();
    if (!trimmed) {
      toast.error('Please enter a concept to explain.');
      return;
    }
    setExplainLoading(true);
    try {
      const res = await aiService.explainConcept(documentId, trimmed);
      const d = res.data || {};
      const entry = {
        _id: d._id || `temp-${Date.now()}`,
        type: 'explain',
        prompt: d.prompt || d.concept || trimmed,
        response: d.response || d.explanation || 'No explanation generated.',
        relevantChunks: d.relevantChunks || [],
        relevantPages: d.relevantPages || [],
        createdAt: d.createdAt || new Date().toISOString(),
      };
      setHistory((prev) => [entry, ...prev]);
      setConcept('');
      openEntryModal(entry);
      toast.success('Explanation generated and saved!');
    } catch (error) {
      toast.error(error.error || error.message || 'Failed to explain concept.');
    } finally {
      setExplainLoading(false);
    }
  };

  const handleCopy = async (entry) => {
    try {
      await navigator.clipboard.writeText(entry.response || '');
      setCopiedId(entry._id);
      toast.success('Copied to clipboard');
      setTimeout(() => {
        setCopiedId((curr) => (curr === entry._id ? null : curr));
      }, 1800);
    } catch {
      toast.error('Could not copy text.');
    }
  };

  const handleDelete = async (actionId) => {
    setDeletingId(actionId);
    try {
      await aiService.deleteAIAction(actionId);
      setHistory((prev) => prev.filter((item) => item._id !== actionId));
      if (activeEntry?._id === actionId) {
        setModalOpen(false);
        setActiveEntry(null);
      }
      setConfirmDeleteId(null);
      toast.success('Removed from history');
    } catch (error) {
      toast.error(error.error || error.message || 'Failed to delete entry.');
    } finally {
      setDeletingId(null);
    }
  };

  const filterTabs = [
    { id: 'all', label: 'All', count: counts.all },
    { id: 'summary', label: 'Summaries', count: counts.summary },
    { id: 'explain', label: 'Concepts', count: counts.explain },
  ];

  const activeTitle =
    activeEntry?.type === 'summary'
      ? 'Document Summary'
      : `Explanation: ${activeEntry?.prompt || ''}`;
  const activePageLabel = activeEntry
    ? formatPageLabel(activeEntry.relevantPages, sourceType)
    : null;

  return (
    <div className="space-y-5">
      {/* Action Triggers */}
      <div className="bg-(--bg-surface) border border-(--border-hairline) rounded-2xl p-5 sm:p-6">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-lg bg-(--accent-soft) border border-(--accent-border) flex items-center justify-center text-(--accent)">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display text-lg font-semibold text-(--text-primary)">AI Actions</h3>
            <p className="text-xs text-(--text-muted)">
              Powered by Google Gemini • Responses are saved automatically
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="p-4 sm:p-5 rounded-xl bg-(--bg-app) border border-(--border-hairline) flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-(--bg-surface) border border-(--border-hairline) text-(--text-secondary) flex items-center justify-center shrink-0">
                <BookOpen className="w-4.5 h-4.5" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-(--text-primary)">Generate Summary</h4>
                <p className="text-xs text-(--text-secondary) mt-0.5">
                  Get a concise, structured overview highlighting the main ideas and key takeaways.
                </p>
              </div>
            </div>
            <button
              onClick={handleGenerateSummary}
              disabled={summaryLoading}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-(--accent) hover:bg-(--accent-hover) text-white text-sm font-semibold rounded-lg disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              {summaryLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Summarizing...
                </>
              ) : (
                'Summarize'
              )}
            </button>
          </div>

          <form
            onSubmit={handleExplainConcept}
            className="p-4 sm:p-5 rounded-xl bg-(--bg-app) border border-(--border-hairline) space-y-3.5"
          >
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-(--bg-surface) border border-(--border-hairline) text-(--text-secondary) flex items-center justify-center shrink-0">
                <Lightbulb className="w-4.5 h-4.5" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-(--text-primary)">Explain a Concept</h4>
                <p className="text-xs text-(--text-secondary) mt-0.5">
                  Enter any topic or term for a clear explanation with concrete examples.
                </p>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={concept}
                onChange={(e) => setConcept(e.target.value)}
                placeholder="e.g., Virtual Memory, Deadlock, Normalization..."
                className="flex-1 h-11 px-3.5 border border-(--border-strong) rounded-lg bg-(--bg-surface) text-(--text-primary) placeholder:text-(--text-muted) text-sm focus:outline-none focus:border-(--accent) focus:ring-3 focus:ring-(--accent)/15 transition-all"
              />
              <button
                type="submit"
                disabled={explainLoading || !concept.trim()}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-(--accent) hover:bg-(--accent-hover) text-white text-sm font-semibold rounded-lg disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                {explainLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Explaining...
                  </>
                ) : (
                  'Explain'
                )}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Saved History */}
      <div className="bg-(--bg-surface) border border-(--border-hairline) rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <History className="w-4.5 h-4.5 text-(--accent)" />
            <h3 className="font-display text-base font-semibold text-(--text-primary)">
              Saved History
            </h3>
            {counts.all > 0 && (
              <span className="font-mono text-[11px] px-2 py-0.5 rounded-full bg-(--bg-subtle) text-(--text-muted) tabular-nums">
                {counts.all}
              </span>
            )}
          </div>

          {counts.all > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {filterTabs.map((tab) => {
                const isActive = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors border ${
                      isActive
                        ? 'bg-(--accent-soft) border-(--accent-border) text-(--accent-text)'
                        : 'bg-(--bg-app) border-(--border-hairline) text-(--text-secondary) hover:text-(--text-primary) hover:border-(--border-strong)'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span className="font-mono text-[10px] opacity-80 tabular-nums">{tab.count}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {historyLoading ? (
          <div className="py-10 flex items-center justify-center gap-2 text-xs text-(--text-muted)">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Loading saved history...</span>
          </div>
        ) : history.length === 0 ? (
          <div className="py-10 px-4 rounded-xl bg-(--bg-app) border border-dashed border-(--border-hairline) text-center">
            <p className="text-sm font-medium text-(--text-secondary)">No saved AI actions yet</p>
            <p className="text-xs text-(--text-muted) mt-1">
              Generate a summary or explain a concept above — every response will be saved here.
            </p>
          </div>
        ) : filteredHistory.length === 0 ? (
          <div className="py-8 text-center text-xs text-(--text-muted)">
            No {filter === 'summary' ? 'summaries' : 'concept explanations'} saved yet.
          </div>
        ) : (
          <div className="space-y-3">
            {filteredHistory.map((item) => {
              const isSummary = item.type === 'summary';
              const pageLabel = formatPageLabel(item.relevantPages, sourceType);
              const isConfirming = confirmDeleteId === item._id;
              const isDeleting = deletingId === item._id;

              return (
                <div
                  key={item._id}
                  className="p-4 rounded-xl bg-(--bg-app) border border-(--border-hairline) hover:border-(--border-strong) transition-colors"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div
                      onClick={() => openEntryModal(item)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          openEntryModal(item);
                        }
                      }}
                      className="min-w-0 flex-1 cursor-pointer group"
                    >
                      <div className="flex flex-wrap items-center gap-2 mb-1.5">
                        <span
                          className={`inline-flex items-center gap-1 font-mono text-[10px] font-medium uppercase tracking-wide px-2 py-0.5 rounded-md border ${
                            isSummary
                              ? 'bg-(--accent-soft) border-(--accent-border) text-(--accent-text)'
                              : 'bg-(--bg-surface) border-(--border-hairline) text-(--text-secondary)'
                          }`}
                        >
                          {isSummary ? (
                            <BookOpen className="w-3 h-3" />
                          ) : (
                            <Lightbulb className="w-3 h-3" />
                          )}
                          {isSummary ? 'Summary' : 'Concept'}
                        </span>

                        {pageLabel && (
                          <span className="font-mono text-[10px] px-2 py-0.5 rounded-md bg-(--bg-surface) border border-(--border-hairline) text-(--text-muted)">
                            {pageLabel}
                          </span>
                        )}

                        <span className="inline-flex items-center gap-1 text-[11px] text-(--text-muted)">
                          <Clock className="w-3 h-3" />
                          {formatTimestamp(item.createdAt)}
                        </span>
                      </div>

                      <h4 className="text-sm font-semibold text-(--text-primary) group-hover:text-(--accent-text) transition-colors break-words">
                        {isSummary ? 'Document Summary' : item.prompt}
                      </h4>
                      <p className="text-xs text-(--text-secondary) mt-1 line-clamp-2 leading-relaxed">
                        {getPreviewText(item.response)}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEntryModal(item)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-(--bg-surface) border border-(--border-hairline) text-(--text-secondary) hover:text-(--text-primary) hover:border-(--border-strong) transition-colors"
                        title="View full response"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">View</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleCopy(item)}
                        className="p-1.5 rounded-lg bg-(--bg-surface) border border-(--border-hairline) text-(--text-secondary) hover:text-(--text-primary) hover:border-(--border-strong) transition-colors"
                        title="Copy markdown"
                      >
                        {copiedId === item._id ? (
                          <Check className="w-3.5 h-3.5 text-(--accent)" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>

                      {isConfirming ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDelete(item._id)}
                            disabled={isDeleting}
                            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-red-500 hover:bg-red-600 text-white disabled:opacity-50 transition-colors"
                          >
                            {isDeleting ? 'Deleting...' : 'Delete'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1.5 rounded-lg text-xs font-medium text-(--text-secondary) hover:text-(--text-primary) transition-colors"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(item._id)}
                          className="p-1.5 rounded-lg bg-(--bg-surface) border border-(--border-hairline) text-(--text-muted) hover:text-red-500 hover:border-red-500/30 transition-colors"
                          title="Delete saved entry"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Full Response Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={activeTitle}
        maxWidth="max-w-2xl"
      >
        {activeEntry && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-(--border-hairline)">
              <div className="flex flex-wrap items-center gap-2 text-xs text-(--text-muted)">
                <span
                  className={`inline-flex items-center gap-1 font-mono text-[10px] font-medium uppercase tracking-wide px-2 py-0.5 rounded-md border ${
                    activeEntry.type === 'summary'
                      ? 'bg-(--accent-soft) border-(--accent-border) text-(--accent-text)'
                      : 'bg-(--bg-subtle) border-(--border-hairline) text-(--text-secondary)'
                  }`}
                >
                  {activeEntry.type === 'summary' ? 'Summary' : 'Concept'}
                </span>
                {activePageLabel && (
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded-md bg-(--bg-subtle) border border-(--border-hairline) text-(--text-secondary)">
                    {activePageLabel}
                  </span>
                )}
                <span>{formatTimestamp(activeEntry.createdAt)}</span>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(activeEntry)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-(--bg-subtle) border border-(--border-hairline) text-(--text-secondary) hover:text-(--text-primary) transition-colors"
              >
                {copiedId === activeEntry._id ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-(--accent)" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy
                  </>
                )}
              </button>
            </div>

            <MarkdownRenderer content={activeEntry.response} />
          </div>
        )}
      </Modal>
    </div>
  );
};

export default AIActions;
