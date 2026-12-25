import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import documentService from '../../services/documentService';
import CreateStudySetModal from '../../components/documents/CreateStudySetModal';
import Spinner from '../../components/common/Spinner';
import Modal from '../../components/common/Modal';
import PageHeader from '../../components/common/PageHeader';
import EmptyState from '../../components/common/EmptyState';
import toast from 'react-hot-toast';
import moment from 'moment';
import {
  FileText,
  Images,
  Sparkles,
  Plus,
  Trash2,
  BookOpen,
  BrainCircuit,
  Clock,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from 'lucide-react';

const formatFileSize = (bytes) => {
  if (!bytes) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
};

const statusConfig = {
  ready: {
    label: 'Ready',
    icon: CheckCircle2,
    className: 'bg-(--accent-soft) text-(--accent-text) border-(--accent-border)',
  },
  processing: {
    label: 'Processing',
    icon: Loader2,
    className: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25',
    spin: true,
  },
  failed: {
    label: 'Failed',
    icon: AlertCircle,
    className: 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/25',
  },
};

const sourceConfig = {
  pdf: { label: 'PDF', icon: FileText },
  images: { label: 'PHOTOS', icon: Images },
  topic: { label: 'TOPIC', icon: Sparkles },
};

const DocumentListPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createTab, setCreateTab] = useState('pdf');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchDocuments = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const res = await documentService.getDocuments();
      setDocuments(res.data || []);
    } catch (error) {
      if (!silent) toast.error(error.error || error.message || 'Failed to fetch study sets.');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    fetchDocuments();
  }, []);

  // Support Dashboard quick-start links (?create=pdf|images|topic)
  useEffect(() => {
    const createParam = searchParams.get('create');
    if (createParam && ['pdf', 'images', 'topic'].includes(createParam)) {
      setCreateTab(createParam);
      setIsCreateOpen(true);
      const next = new URLSearchParams(searchParams);
      next.delete('create');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  // Poll while any PDF or photo batch is still processing
  useEffect(() => {
    const hasProcessing = documents.some((d) => d.status === 'processing');
    if (!hasProcessing) return;
    const timer = setInterval(() => fetchDocuments(true), 3000);
    return () => clearInterval(timer);
  }, [documents]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await documentService.deleteDocument(deleteTarget._id);
      toast.success('Study set deleted successfully.');
      setDocuments((prev) => prev.filter((d) => d._id !== deleteTarget._id));
      setDeleteTarget(null);
    } catch (error) {
      toast.error(error.error || error.message || 'Failed to delete study set.');
    } finally {
      setDeleting(false);
    }
  };

  const getMetaLine = (doc) => {
    const type = doc.sourceType || 'pdf';
    if (type === 'topic') {
      const count = doc.numPages || 0;
      return `${doc.fileName || 'AI Syllabus'} • ${count} module${count === 1 ? '' : 's'}`;
    }
    if (type === 'images') {
      const count = doc.numPages || 0;
      return `${count} photo${count === 1 ? '' : 's'} • ${formatFileSize(doc.fileSize)}`;
    }
    return `${doc.fileName || 'PDF'} • ${formatFileSize(doc.fileSize)}`;
  };

  return (
    <div className="max-w-6xl mx-auto">
      <PageHeader title="Study Library" subtitle="Learn from PDFs, note photos, or any topic">
        <button
          onClick={() => {
            setCreateTab('pdf');
            setIsCreateOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 bg-(--accent) hover:bg-(--accent-hover) text-white text-[13px] font-semibold rounded-lg transition-colors"
        >
          <Plus className="w-4 h-4" strokeWidth={2.5} />
          <span className="sm:hidden">New Set</span>
          <span className="hidden sm:inline">New Study Set</span>
        </button>
      </PageHeader>

      {loading ? (
        <Spinner />
      ) : documents.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="Your library is empty"
          description="Upload a PDF, snap photos of your handwritten notes, or enter any topic to generate chapter-wise notes, diagrams, flashcards, and quizzes."
          actionLabel="Create your first study set"
          onAction={() => {
            setCreateTab('pdf');
            setIsCreateOpen(true);
          }}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
          {documents.map((doc) => {
            const status = statusConfig[doc.status] || statusConfig.processing;
            const StatusIcon = status.icon;
            const source = sourceConfig[doc.sourceType] || sourceConfig.pdf;
            const SourceIcon = source.icon;

            return (
              <div
                key={doc._id}
                className="group bg-(--bg-surface) border border-(--border-hairline) hover:border-(--border-strong) rounded-2xl p-5 flex flex-col transition-colors"
              >
                <div className="flex items-start justify-between gap-3 mb-4">
                  {doc.sourceType === 'images' && doc.thumbnailUrl ? (
                    <img
                      src={doc.thumbnailUrl}
                      alt={doc.title}
                      className="w-11 h-11 rounded-lg object-cover border border-(--border-hairline) shrink-0"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-lg bg-(--bg-subtle) border border-(--border-hairline) flex items-center justify-center text-(--text-secondary) shrink-0">
                      <SourceIcon className="w-5 h-5" strokeWidth={1.85} />
                    </div>
                  )}

                  <div className="flex items-center gap-1.5 flex-wrap justify-end">
                    <span className="font-mono text-[10px] font-medium px-2 py-0.5 rounded bg-(--bg-subtle) border border-(--border-hairline) text-(--text-secondary)">
                      {source.label}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10.5px] font-medium rounded border ${status.className}`}
                    >
                      <StatusIcon className={`w-3 h-3 ${status.spin ? 'animate-spin' : ''}`} />
                      {status.label}
                    </span>
                    <button
                      onClick={(e) => {
                        e.preventDefault();
                        setDeleteTarget(doc);
                      }}
                      className="p-1.5 rounded-lg text-(--text-muted) hover:text-red-600 dark:hover:text-red-400 hover:bg-red-500/10 transition-colors"
                      aria-label={`Delete ${doc.title}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <Link
                  to={
                    doc.sourceType === 'topic'
                      ? `/documents/${doc._id}?tab=study-notes`
                      : `/documents/${doc._id}`
                  }
                  className="flex-1 flex flex-col"
                >
                  <h3 className="font-display text-[18px] font-semibold text-(--text-primary) group-hover:text-(--accent-text) transition-colors line-clamp-2 leading-snug mb-1">
                    {doc.title}
                  </h3>
                  <p className="text-[12px] text-(--text-muted) truncate mb-4">{getMetaLine(doc)}</p>

                  <div className="mt-auto pt-3 border-t border-(--border-hairline) flex flex-wrap items-center justify-between gap-2 text-[12px] text-(--text-muted)">
                    <div className="flex items-center gap-3 font-mono tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <BookOpen className="w-3.5 h-3.5" />
                        {doc.flashcardCount || 0}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <BrainCircuit className="w-3.5 h-3.5" />
                        {doc.quizCount || 0}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 whitespace-nowrap">
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                      {moment(doc.uploadDate || doc.createdAt).fromNow()}
                    </span>
                  </div>
                </Link>
              </div>
            );
          })}
        </div>
      )}

      <CreateStudySetModal
        isOpen={isCreateOpen}
        initialTab={createTab}
        onClose={() => setIsCreateOpen(false)}
        onCreated={() => fetchDocuments(true)}
      />

      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Delete Study Set"
        maxWidth="max-w-md"
      >
        <p className="text-sm text-(--text-secondary) mb-6 leading-relaxed">
          Are you sure you want to delete{' '}
          <span className="font-semibold text-(--text-primary)">{deleteTarget?.title}</span>? All
          associated study notes, flashcards, quizzes, and chat history will also be removed.
        </p>
        <div className="flex items-center justify-end gap-2.5">
          <button
            onClick={() => setDeleteTarget(null)}
            disabled={deleting}
            className="px-4 py-2 text-sm font-semibold text-(--text-secondary) hover:bg-(--bg-subtle) rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleConfirmDelete}
            disabled={deleting}
            className="inline-flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-sm font-semibold rounded-lg disabled:opacity-50 transition-colors"
          >
            {deleting && <Loader2 className="w-4 h-4 animate-spin" />}
            Delete
          </button>
        </div>
      </Modal>
    </div>
  );
};

export default DocumentListPage;
