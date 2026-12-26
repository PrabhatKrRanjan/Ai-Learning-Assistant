import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link, useSearchParams } from 'react-router-dom';
import documentService from '../../services/documentService';
import ImageGalleryViewer from '../../components/documents/ImageGalleryViewer';
import MarkdownRenderer from '../../components/common/MarkdownRenderer';
import Spinner from '../../components/common/Spinner';
import ChatInterface from '../../components/ai/ChatInterface';
import AIActions from '../../components/ai/AIActions';
import FlashcardTab from '../../components/ai/FlashcardTab';
import QuizTab from '../../components/ai/QuizTab';
import StudyNotesTab from '../../components/ai/StudyNotesTab';
import toast from 'react-hot-toast';
import {
  FileText,
  MessageSquare,
  Compass,
  NotebookPen,
  BookOpen,
  BookMarked,
  BrainCircuit,
  ExternalLink,
  AlertCircle,
  Loader2,
  ArrowLeft,
} from 'lucide-react';

const TABS = [
  { id: 'content', label: 'Overview', icon: FileText },
  { id: 'study-notes', label: 'Study Notes', icon: BookMarked },
  { id: 'chat', label: 'Chat', icon: MessageSquare },
  { id: 'ai-actions', label: 'AI Actions', icon: NotebookPen },
  { id: 'flashcards', label: 'Flashcards', icon: BookOpen },
  { id: 'quizzes', label: 'Quizzes', icon: BrainCircuit },
];

const LEVEL_LABELS = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  interview: 'Interview Prep',
};

const DocumentDetailPage = () => {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab');
  const [document, setDocument] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState(
    TABS.some((t) => t.id === initialTab) ? initialTab : 'content'
  );

  const handleAIActionCountChange = useCallback((count) => {
    setDocument((prev) =>
      prev && prev.aiActionCount !== count ? { ...prev, aiActionCount: count } : prev
    );
  }, []);

  useEffect(() => {
    const fetchDocument = async () => {
      try {
        const res = await documentService.getDocumentById(id);
        setDocument(res.data);
      } catch (error) {
        toast.error(error.error || error.message || 'Failed to load study set.');
      } finally {
        setLoading(false);
      }
    };
    fetchDocument();
  }, [id]);

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam && TABS.some((t) => t.id === tabParam)) {
      setActiveTab(tabParam);
    }
  }, [searchParams]);

  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
    const next = new URLSearchParams(searchParams);
    if (tabId === 'content') {
      next.delete('tab');
    } else {
      next.set('tab', tabId);
    }
    setSearchParams(next, { replace: true });
  };

  if (loading) return <Spinner />;

  if (!document) {
    return (
      <div className="max-w-3xl mx-auto py-16 text-center">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-xl bg-red-500/10 text-red-500 mb-4">
          <AlertCircle className="w-7 h-7" />
        </div>
        <h2 className="font-display text-2xl font-semibold text-(--text-primary) mb-2">
          Study set not found
        </h2>
        <p className="text-sm text-(--text-secondary) mb-6">
          This study set may have been deleted or you do not have access.
        </p>
        <Link
          to="/documents"
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-(--accent) hover:bg-(--accent-hover) text-white text-sm font-semibold rounded-lg transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Library
        </Link>
      </div>
    );
  }

  const sourceType = document.sourceType || 'pdf';
  const sourceLabel =
    sourceType === 'topic' ? 'Topic' : sourceType === 'images' ? 'Photos' : 'PDF';

  const tabCounts = {
    flashcards: document.flashcardCount || 0,
    quizzes: document.quizCount || 0,
    'study-notes': document.studyNoteCount || 0,
    'ai-actions': document.aiActionCount || 0,
  };

  const getSubtitle = () => {
    if (sourceType === 'topic') {
      const levelLabel = LEVEL_LABELS[document.topicMeta?.level] || 'Intermediate';
      return `AI-Generated Syllabus • ${levelLabel} • ${document.numPages || 0} modules`;
    }
    if (sourceType === 'images') {
      const count = document.numPages || document.sourceImages?.length || 0;
      return `${count} note photo${count === 1 ? '' : 's'} • OCR transcribed`;
    }
    return document.numPages > 0
      ? `${document.fileName} • ${document.numPages} page${document.numPages === 1 ? '' : 's'}`
      : document.fileName;
  };

  return (
    <div className="max-w-6xl mx-auto">
      {/* Breadcrumb + Action Row */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 text-xs text-(--text-muted)">
          <Link to="/documents" className="hover:text-(--text-primary) transition-colors font-medium">
            Library
          </Link>
          <span>/</span>
          <span className="font-mono uppercase text-[11px] text-(--text-secondary)">
            {sourceLabel}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {document.chapterCount > 0 && (
            <span className="font-mono text-[11px] font-medium px-2.5 py-0.5 rounded-md bg-(--accent-soft) border border-(--accent-border) text-(--accent-text) tabular-nums">
              {document.studyNoteCount || 0}/{document.chapterCount} DONE
            </span>
          )}
          {sourceType === 'pdf' && document.filePath && (
            <a
              href={document.filePath}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-(--text-secondary) hover:text-(--text-primary) bg-(--bg-surface) border border-(--border-hairline) hover:border-(--border-strong) rounded-lg transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open PDF
            </a>
          )}
        </div>
      </div>

      {/* Editorial Document Title */}
      <div className="no-print mb-5">
        <h1 className="font-display text-2xl sm:text-[34px] font-semibold text-(--text-primary) tracking-tight leading-tight break-words">
          {document.title}
        </h1>
        <p className="text-[13.5px] text-(--text-secondary) mt-1">{getSubtitle()}</p>
      </div>

      {document.status === 'processing' && (
        <div className="mb-5 p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center gap-3 text-xs sm:text-sm text-amber-700 dark:text-amber-300">
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          <span>
            {sourceType === 'images'
              ? 'Transcribing your note photos in the background. AI features unlock once ready.'
              : 'This document is still being processed. AI features unlock once ready.'}
          </span>
        </div>
      )}

      {document.status === 'failed' && (
        <div className="mb-5 p-3.5 rounded-xl bg-red-500/10 border border-red-500/25 flex items-center gap-3 text-xs sm:text-sm text-red-600 dark:text-red-400">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>
            {sourceType === 'images'
              ? 'Could not extract readable text from these photos. Please delete and upload clearer images.'
              : 'Text extraction failed for this PDF. Please delete it and upload a text-based PDF.'}
          </span>
        </div>
      )}

      {/* Studio Tab Bar — pill strip on mobile, bold underline bar on tablet/desktop */}
      <div className="no-print mb-6 p-1 rounded-xl bg-(--bg-subtle)/75 border border-(--border-hairline) sm:p-0 sm:rounded-none sm:bg-transparent sm:border-0 sm:border-b sm:border-(--border-hairline) flex items-center gap-1 sm:gap-2 overflow-x-auto snap-x [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          const count = tabCounts[tab.id];
          return (
            <button
              key={tab.id}
              onClick={() => handleTabChange(tab.id)}
              className={`relative snap-start inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 sm:px-4 py-2 sm:py-2.5 text-[13.5px] sm:text-[14px] tracking-[-0.01em] whitespace-nowrap shrink-0 rounded-lg sm:rounded-none transition-all ${
                isActive
                  ? 'bg-(--bg-surface) sm:bg-transparent text-(--text-primary) font-bold border border-(--border-hairline) sm:border-0'
                  : 'text-(--text-secondary) font-semibold hover:text-(--text-primary) border border-transparent sm:border-0'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${isActive ? 'text-(--accent)' : 'text-(--text-secondary)/80'}`}
                strokeWidth={isActive ? 2.25 : 2}
              />
              <span>{tab.label}</span>
              {count > 0 && (
                <span
                  className={`font-mono text-[10.5px] font-semibold px-1.5 py-0.5 rounded-full tabular-nums ${
                    isActive
                      ? 'bg-(--accent-soft) text-(--accent-text)'
                      : 'bg-(--bg-surface) sm:bg-(--bg-subtle) text-(--text-secondary)'
                  }`}
                >
                  {count}
                </span>
              )}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="hidden sm:block absolute left-0 right-0 bottom-0 h-[2.5px] bg-(--accent) rounded-full"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {activeTab === 'content' && (
        <div className="space-y-4">
          {sourceType === 'images' && (
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center gap-2 text-xs text-amber-700 dark:text-amber-300">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>
                Text below was AI-transcribed from your photos — double-check handwritten formulas or symbols.
              </span>
            </div>
          )}

          {sourceType === 'topic' && (
            <div className="p-3 rounded-xl bg-(--bg-subtle) border border-(--border-hairline) flex items-center gap-2 text-xs text-(--text-secondary)">
              <Compass className="w-4 h-4 text-(--accent) shrink-0" />
              <span>
                AI-generated syllabus (not grounded in an uploaded file) — verify critical facts for exams or interviews.
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
            <div className="min-w-0 bg-(--bg-surface) border border-(--border-hairline) rounded-2xl overflow-hidden h-[420px] lg:h-[600px] flex flex-col">
              <div className="px-4 py-3 border-b border-(--border-hairline) bg-(--bg-subtle)/60 flex items-center justify-between gap-2">
                <span className="text-[13px] font-semibold text-(--text-primary)">
                  {sourceType === 'images'
                    ? 'Photo Gallery'
                    : sourceType === 'topic'
                      ? 'Syllabus Roadmap'
                      : 'PDF Viewer'}
                </span>
                <span className="text-[11px] font-mono text-(--text-muted) truncate">
                  {document.fileName}
                </span>
              </div>

              {sourceType === 'images' ? (
                <ImageGalleryViewer images={document.sourceImages || []} />
              ) : sourceType === 'topic' ? (
                <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
                  {(document.chapters || []).map((ch) => (
                    <div
                      key={ch.chapterIndex}
                      className="p-4 rounded-xl bg-(--bg-app) border border-(--border-hairline) space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10.5px] font-medium uppercase tracking-wide text-(--text-muted)">
                          Module {String(ch.chapterIndex + 1).padStart(2, '0')}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleTabChange('study-notes')}
                          className="text-xs font-semibold text-(--accent-text) hover:underline"
                        >
                          Open Notes →
                        </button>
                      </div>
                      <h4 className="text-[14px] font-semibold text-(--text-primary)">{ch.title}</h4>
                      {ch.summaryHint && (
                        <p className="text-xs text-(--text-secondary) leading-relaxed">
                          {ch.summaryHint}
                        </p>
                      )}
                      {ch.keyTopics?.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {ch.keyTopics.map((topic, idx) => (
                            <span
                              key={idx}
                              className="px-2 py-0.5 text-[10.5px] font-medium rounded-md bg-(--bg-surface) border border-(--border-hairline) text-(--text-secondary)"
                            >
                              {topic}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : document.filePath ? (
                <iframe
                  src={document.filePath}
                  title={document.title}
                  className="w-full flex-1 bg-slate-100 border-0"
                />
              ) : (
                <div className="flex-1 flex items-center justify-center text-sm text-(--text-muted)">
                  PDF preview unavailable.
                </div>
              )}
            </div>

            <div className="min-w-0 bg-(--bg-surface) border border-(--border-hairline) rounded-2xl overflow-hidden h-[420px] lg:h-[600px] flex flex-col">
              <div className="px-4 py-3 border-b border-(--border-hairline) bg-(--bg-subtle)/60 flex items-center justify-between gap-2">
                <span className="text-[13px] font-semibold text-(--text-primary)">
                  {sourceType === 'images'
                    ? 'Transcribed Text'
                    : sourceType === 'topic'
                      ? 'Reference Baseline'
                      : 'Extracted Text'}
                </span>
                <span className="font-mono text-[11px] text-(--text-muted) tabular-nums">
                  {document.chunks?.length || 0} chunks
                </span>
              </div>
              <div className="flex-1 overflow-y-auto p-4 sm:p-5">
                {document.extractedText ? (
                  sourceType === 'topic' ? (
                    <MarkdownRenderer content={document.extractedText} />
                  ) : (
                    <p className="text-[13.5px] text-(--text-secondary) whitespace-pre-wrap leading-relaxed">
                      {document.extractedText}
                    </p>
                  )
                ) : (
                  <p className="text-sm text-(--text-muted) text-center py-12">
                    No extracted text available yet.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'study-notes' && (
        <StudyNotesTab
          documentId={document._id}
          documentTitle={document.title}
          sourceType={sourceType}
          onSwitchTab={handleTabChange}
        />
      )}
      {activeTab === 'chat' && <ChatInterface documentId={document._id} sourceType={sourceType} />}
      {activeTab === 'ai-actions' && (
        <AIActions
          documentId={document._id}
          sourceType={sourceType}
          onHistoryCountChange={handleAIActionCountChange}
        />
      )}
      {activeTab === 'flashcards' && <FlashcardTab documentId={document._id} />}
      {activeTab === 'quizzes' && <QuizTab documentId={document._id} documentTitle={document.title} />}
    </div>
  );
};

export default DocumentDetailPage;
