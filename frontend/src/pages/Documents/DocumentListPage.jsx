import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import documentService from '../../services/documentService';
import Spinner from '../../components/common/Spinner';
import Modal from '../../components/common/Modal';
import PageHeader from '../../components/common/PageHeader';
import EmptyState from '../../components/common/EmptyState';
import toast from 'react-hot-toast';
import moment from 'moment';
import {
  FileText,
  Plus,
  Upload,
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
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  processing: {
    label: 'Processing',
    icon: Loader2,
    className: 'bg-amber-50 text-amber-700 border-amber-200',
    spin: true,
  },
  failed: {
    label: 'Failed',
    icon: AlertCircle,
    className: 'bg-red-50 text-red-700 border-red-200',
  },
};

const DocumentListPage = () => {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);

  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadFile, setUploadFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef(null);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchDocuments = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const res = await documentService.getDocuments();
      setDocuments(res.data || []);
    } catch (error) {
      if (!silent) toast.error(error.error || error.message || 'Failed to fetch documents.');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    fetchDocuments();
  }, []);

  // Poll while any document is still processing
  useEffect(() => {
    const hasProcessing = documents.some((d) => d.status === 'processing');
    if (!hasProcessing) return;
    const timer = setInterval(() => fetchDocuments(true), 3000);
    return () => clearInterval(timer);
  }, [documents]);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type !== 'application/pdf') {
      toast.error('Only PDF files are supported.');
      return;
    }
    setUploadFile(file);
    if (!uploadTitle) {
      setUploadTitle(file.name.replace(/\.pdf$/i, ''));
    }
  };

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (!uploadTitle.trim() || !uploadFile) {
      toast.error('Please provide a title and select a PDF file.');
      return;
    }
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('title', uploadTitle.trim());
      formData.append('file', uploadFile);
      await documentService.uploadDocument(formData);
      toast.success('Document uploaded! Processing in background...');
      setIsUploadOpen(false);
      setUploadTitle('');
      setUploadFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      await fetchDocuments(true);
    } catch (error) {
      toast.error(error.error || error.message || 'Failed to upload document.');
    } finally {
      setUploading(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await documentService.deleteDocument(deleteTarget._id);
      toast.success('Document deleted successfully.');
      setDocuments((prev) => prev.filter((d) => d._id !== deleteTarget._id));
      setDeleteTarget(null);
    } catch (error) {
      toast.error(error.error || error.message || 'Failed to delete document.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto">
      <PageHeader title="Documents" subtitle="Manage and interact with your uploaded PDFs">
        <button
          onClick={() => setIsUploadOpen(true)}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-linear-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 active:scale-[0.98] text-white text-sm font-semibold rounded-xl shadow-lg shadow-emerald-500/25 transition-all duration-200"
        >
          <Plus className="w-4 h-4" strokeWidth={2.5} />
          Upload Document
        </button>
      </PageHeader>

      {loading ? (
        <Spinner />
      ) : documents.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No documents yet"
          description="Upload your first PDF document to start generating AI summaries, flashcards, quizzes, and chat."
          actionLabel="Upload your first PDF"
          onAction={() => setIsUploadOpen(true)}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {documents.map((doc) => {
            const status = statusConfig[doc.status] || statusConfig.processing;
            const StatusIcon = status.icon;
            return (
              <div
                key={doc._id}
                className="group relative bg-white/80 backdrop-blur-xl border border-slate-200/60 rounded-2xl shadow-xl shadow-slate-200/50 p-6 flex flex-col hover:shadow-2xl hover:shadow-slate-300/50 transition-all duration-300 hover:-translate-y-1"
              >
                <div className="flex items-start justify-between gap-3 mb-4">
                  <div className="w-12 h-12 rounded-xl bg-linear-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-white shadow-lg shadow-emerald-500/20 shrink-0">
                    <FileText className="w-6 h-6" strokeWidth={2} />
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-full border ${status.className}`}
                    >
                      <StatusIcon className={`w-3.5 h-3.5 ${status.spin ? 'animate-spin' : ''}`} />
                      {status.label}
                    </span>
                    <button
                      onClick={(e) => {
                        e.preventDefault();
                        setDeleteTarget(doc);
                      }}
                      className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                      aria-label={`Delete ${doc.title}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <Link to={`/documents/${doc._id}`} className="flex-1 flex flex-col">
                  <h3 className="text-base font-semibold text-slate-900 group-hover:text-emerald-600 transition-colors line-clamp-2 mb-1">
                    {doc.title}
                  </h3>
                  <p className="text-xs text-slate-500 truncate mb-4">
                    {doc.fileName} • {formatFileSize(doc.fileSize)}
                  </p>

                  <div className="mt-auto pt-4 border-t border-slate-200/60 flex items-center justify-between text-xs text-slate-500">
                    <div className="flex items-center gap-3">
                      <span className="inline-flex items-center gap-1 font-medium text-purple-600 bg-purple-50 px-2 py-1 rounded-lg">
                        <BookOpen className="w-3.5 h-3.5" />
                        {doc.flashcardCount || 0}
                      </span>
                      <span className="inline-flex items-center gap-1 font-medium text-emerald-600 bg-emerald-50 px-2 py-1 rounded-lg">
                        <BrainCircuit className="w-3.5 h-3.5" />
                        {doc.quizCount || 0}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {moment(doc.uploadDate || doc.createdAt).fromNow()}
                    </span>
                  </div>
                </Link>
              </div>
            );
          })}
        </div>
      )}

      {/* Upload Modal */}
      <Modal isOpen={isUploadOpen} onClose={() => !uploading && setIsUploadOpen(false)} title="Upload PDF Document">
        <form onSubmit={handleUploadSubmit} className="space-y-5">
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wide">
              Document Title
            </label>
            <input
              type="text"
              value={uploadTitle}
              onChange={(e) => setUploadTitle(e.target.value)}
              placeholder="e.g., Operating Systems Notes"
              className="w-full h-11 px-4 border-2 border-slate-200 rounded-xl bg-slate-50/50 text-slate-900 placeholder-slate-400 text-sm font-medium focus:outline-none focus:border-emerald-500 focus:bg-white transition-all"
              required
            />
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wide">
              PDF File (Max 10MB)
            </label>
            <div
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-slate-300 hover:border-emerald-500 rounded-2xl p-6 text-center cursor-pointer bg-slate-50/50 hover:bg-emerald-50/30 transition-all"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf"
                onChange={handleFileChange}
                className="hidden"
              />
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 mb-3">
                <Upload className="w-6 h-6" />
              </div>
              {uploadFile ? (
                <>
                  <p className="text-sm font-semibold text-slate-900 truncate">{uploadFile.name}</p>
                  <p className="text-xs text-slate-500 mt-1">{formatFileSize(uploadFile.size)} — click to change</p>
                </>
              ) : (
                <>
                  <p className="text-sm font-medium text-slate-700">Click to select a PDF file</p>
                  <p className="text-xs text-slate-400 mt-1">Only .pdf files up to 10 MB</p>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setIsUploadOpen(false)}
              disabled={uploading}
              className="px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploading || !uploadFile || !uploadTitle.trim()}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-linear-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white text-sm font-semibold rounded-xl shadow-lg shadow-emerald-500/25 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
            >
              {uploading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Uploading...
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4" />
                  Upload PDF
                </>
              )}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Delete Document"
        maxWidth="max-w-md"
      >
        <p className="text-sm text-slate-600 mb-6">
          Are you sure you want to delete <span className="font-semibold text-slate-900">{deleteTarget?.title}</span>?
          All associated flashcards, quizzes, and chat history will also be removed.
        </p>
        <div className="flex items-center justify-end gap-3">
          <button
            onClick={() => setDeleteTarget(null)}
            disabled={deleting}
            className="px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleConfirmDelete}
            disabled={deleting}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white text-sm font-semibold rounded-xl shadow-lg shadow-red-500/20 disabled:opacity-50 transition-all"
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
