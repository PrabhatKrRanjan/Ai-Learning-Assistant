import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import documentService from '../../services/documentService';
import Modal from '../common/Modal';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  ArrowRight,
  FileText,
  Images,
  Loader2,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';

const MAX_IMAGES = 10;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const formatFileSize = (bytes) => {
  if (!bytes) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
};

const SOURCE_TABS = [
  { id: 'pdf', label: 'PDF', fullLabel: 'PDF Document', icon: FileText },
  { id: 'images', label: 'Photos', fullLabel: 'Photos of Notes', icon: Images },
  { id: 'topic', label: 'Topic', fullLabel: 'From a Topic', icon: Sparkles },
];

const LEVEL_OPTIONS = [
  { id: 'beginner', label: 'Beginner' },
  { id: 'intermediate', label: 'Intermediate' },
  { id: 'interview', label: 'Interview Prep' },
];

const CreateStudySetModal = ({ isOpen, onClose, initialTab = 'pdf', onCreated }) => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState(initialTab);
  const [submitting, setSubmitting] = useState(false);

  const [pdfTitle, setPdfTitle] = useState('');
  const [pdfFile, setPdfFile] = useState(null);
  const pdfInputRef = useRef(null);

  const [imagesTitle, setImagesTitle] = useState('');
  const [selectedImages, setSelectedImages] = useState([]);
  const imageInputRef = useRef(null);

  const [topic, setTopic] = useState('');
  const [level, setLevel] = useState('intermediate');
  const [chapterCount, setChapterCount] = useState(4);
  const [focusNotes, setFocusNotes] = useState('');

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (isOpen) setActiveTab(initialTab);
  }, [isOpen, initialTab]);

  const imagesRef = useRef(selectedImages);
  useEffect(() => {
    imagesRef.current = selectedImages;
  }, [selectedImages]);
  useEffect(() => {
    return () => {
      imagesRef.current.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    };
  }, []);

  const resetAndClose = () => {
    if (submitting) return;
    selectedImages.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    setPdfTitle('');
    setPdfFile(null);
    if (pdfInputRef.current) pdfInputRef.current.value = '';
    setImagesTitle('');
    setSelectedImages([]);
    if (imageInputRef.current) imageInputRef.current.value = '';
    setTopic('');
    setLevel('intermediate');
    setChapterCount(4);
    setFocusNotes('');
    onClose?.();
  };

  const handlePdfChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type !== 'application/pdf') {
      toast.error('Only PDF files are supported.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error('PDF size must be 10 MB or less.');
      return;
    }
    setPdfFile(file);
    if (!pdfTitle) setPdfTitle(file.name.replace(/\.pdf$/i, ''));
  };

  const handleImagesChange = (e) => {
    const incoming = Array.from(e.target.files || []);
    if (incoming.length === 0) return;

    const remainingSlots = MAX_IMAGES - selectedImages.length;
    if (remainingSlots <= 0) {
      toast.error(`You can upload up to ${MAX_IMAGES} photos per study set.`);
      e.target.value = '';
      return;
    }

    const accepted = [];
    for (const file of incoming) {
      if (accepted.length >= remainingSlots) {
        toast.error(`Only the first ${remainingSlots} photo(s) were added (max ${MAX_IMAGES}).`);
        break;
      }
      if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
        toast.error(`Skipped "${file.name}" — only JPEG, PNG, and WEBP are supported.`);
        continue;
      }
      if (file.size > MAX_IMAGE_BYTES) {
        toast.error(`Skipped "${file.name}" — max 5 MB per photo.`);
        continue;
      }
      accepted.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        file,
        previewUrl: URL.createObjectURL(file),
      });
    }

    if (accepted.length > 0) setSelectedImages((prev) => [...prev, ...accepted]);
    e.target.value = '';
  };

  const moveImage = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= selectedImages.length) return;
    setSelectedImages((prev) => {
      const copy = [...prev];
      [copy[index], copy[target]] = [copy[target], copy[index]];
      return copy;
    });
  };

  const removeImage = (id) => {
    setSelectedImages((prev) => {
      const found = prev.find((item) => item.id === id);
      if (found) URL.revokeObjectURL(found.previewUrl);
      return prev.filter((item) => item.id !== id);
    });
  };

  const handleSubmitPdf = async (e) => {
    e.preventDefault();
    if (!pdfTitle.trim() || !pdfFile) {
      toast.error('Please provide a title and select a PDF file.');
      return;
    }
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('title', pdfTitle.trim());
      formData.append('file', pdfFile);
      await documentService.uploadDocument(formData);
      toast.success('PDF uploaded! Processing in background...');
      await onCreated?.();
      setSubmitting(false);
      resetAndClose();
    } catch (error) {
      toast.error(error.error || error.message || 'Failed to upload PDF.');
      setSubmitting(false);
    }
  };

  const handleSubmitImages = async (e) => {
    e.preventDefault();
    if (!imagesTitle.trim() || selectedImages.length === 0) {
      toast.error('Please enter a title and add at least one photo.');
      return;
    }
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('title', imagesTitle.trim());
      selectedImages.forEach((item) => formData.append('images', item.file));
      await documentService.uploadImages(formData);
      toast.success('Photos uploaded! Transcribing notes in background...');
      await onCreated?.();
      setSubmitting(false);
      resetAndClose();
    } catch (error) {
      toast.error(error.error || error.message || 'Failed to upload note photos.');
      setSubmitting(false);
    }
  };

  const handleSubmitTopic = async (e) => {
    e.preventDefault();
    if (topic.trim().length < 2) {
      toast.error('Please enter a topic (at least 2 characters).');
      return;
    }
    setSubmitting(true);
    try {
      const res = await documentService.createTopicStudyPack({
        topic: topic.trim(),
        level,
        chapterCount,
        focusNotes: focusNotes.trim(),
      });
      toast.success('Topic study pack ready!');
      const createdId = res.data?._id;
      await onCreated?.();
      setSubmitting(false);
      resetAndClose();
      if (createdId) navigate(`/documents/${createdId}?tab=study-notes`);
    } catch (error) {
      toast.error(error.error || error.message || 'Failed to create topic study pack.');
      setSubmitting(false);
    }
  };

  const inputClass =
    'w-full h-11 px-3.5 border border-(--border-strong) rounded-lg bg-(--bg-app) text-(--text-primary) placeholder:text-(--text-muted) text-sm focus:outline-none focus:border-(--accent) focus:ring-3 focus:ring-(--accent)/15 focus:bg-(--bg-surface) transition-all';

  return (
    <Modal isOpen={isOpen} onClose={resetAndClose} title="New Study Set" maxWidth="max-w-xl">
      {/* 3-Tab Switcher */}
      <div className="grid grid-cols-3 gap-1 p-1 mb-5 rounded-xl bg-(--bg-subtle) border border-(--border-hairline)">
        {SOURCE_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              disabled={submitting}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center justify-center gap-1.5 px-2 py-2 text-xs font-semibold rounded-lg transition-all ${
                active
                  ? 'bg-(--bg-surface) text-(--accent-text) border border-(--border-hairline) shadow-xs'
                  : 'text-(--text-secondary) hover:text-(--text-primary) border border-transparent'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">{tab.label}</span>
              <span className="hidden sm:inline">{tab.fullLabel}</span>
            </button>
          );
        })}
      </div>

      {/* PDF Form */}
      {activeTab === 'pdf' && (
        <form onSubmit={handleSubmitPdf} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-[13px] font-semibold text-(--text-primary)">
              Document title
            </label>
            <input
              type="text"
              value={pdfTitle}
              onChange={(e) => setPdfTitle(e.target.value)}
              placeholder="e.g., Operating Systems Notes"
              className={inputClass}
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-[13px] font-semibold text-(--text-primary)">
              PDF file <span className="font-normal text-(--text-muted)">(max 10 MB)</span>
            </label>
            <div
              onClick={() => pdfInputRef.current?.click()}
              className="border border-dashed border-(--border-strong) hover:border-(--accent) rounded-xl p-6 text-center cursor-pointer bg-(--bg-app) hover:bg-(--accent-soft)/40 transition-colors"
            >
              <input
                ref={pdfInputRef}
                type="file"
                accept="application/pdf"
                onChange={handlePdfChange}
                className="hidden"
              />
              <div className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-(--accent-soft) border border-(--accent-border) text-(--accent) mb-3">
                <Upload className="w-5 h-5" />
              </div>
              {pdfFile ? (
                <>
                  <p className="text-sm font-semibold text-(--text-primary) truncate">{pdfFile.name}</p>
                  <p className="text-xs text-(--text-muted) mt-1 font-mono">
                    {formatFileSize(pdfFile.size)} • tap to change
                  </p>
                </>
              ) : (
                <>
                  <p className="text-sm font-medium text-(--text-primary)">Tap to select a PDF file</p>
                  <p className="text-xs text-(--text-muted) mt-1">Only .pdf files up to 10 MB</p>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={resetAndClose}
              disabled={submitting}
              className="px-4 py-2 text-sm font-semibold text-(--text-secondary) hover:bg-(--bg-subtle) rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !pdfFile || !pdfTitle.trim()}
              className="inline-flex items-center gap-2 px-4 py-2 bg-(--accent) hover:bg-(--accent-hover) text-white text-sm font-semibold rounded-lg disabled:opacity-50 transition-colors"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              {submitting ? 'Uploading...' : 'Upload PDF'}
            </button>
          </div>
        </form>
      )}

      {/* Photos Form */}
      {activeTab === 'images' && (
        <form onSubmit={handleSubmitImages} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-[13px] font-semibold text-(--text-primary)">
              Notes title
            </label>
            <input
              type="text"
              value={imagesTitle}
              onChange={(e) => setImagesTitle(e.target.value)}
              placeholder="e.g., DBMS Lecture Notebook Photos"
              className={inputClass}
              required
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="block text-[13px] font-semibold text-(--text-primary)">
                Note photos <span className="font-mono text-xs text-(--text-muted)">({selectedImages.length}/{MAX_IMAGES})</span>
              </label>
              <span className="text-[11px] text-(--text-muted)">JPEG, PNG, WEBP • max 5 MB</span>
            </div>

            <div
              onClick={() => imageInputRef.current?.click()}
              className="border border-dashed border-(--border-strong) hover:border-(--accent) rounded-xl p-4 text-center cursor-pointer bg-(--bg-app) hover:bg-(--accent-soft)/40 transition-colors"
            >
              <input
                ref={imageInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={handleImagesChange}
                className="hidden"
              />
              <div className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-(--accent-soft) border border-(--accent-border) text-(--accent) mb-2">
                <Images className="w-5 h-5" />
              </div>
              <p className="text-sm font-medium text-(--text-primary)">
                {selectedImages.length > 0 ? 'Add more note photos' : 'Tap to select 1–10 photos'}
              </p>
              <p className="text-xs text-(--text-muted) mt-0.5">
                Handwritten notebooks, slides, or whiteboards
              </p>
            </div>

            {selectedImages.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-56 overflow-y-auto pt-1 pr-0.5">
                {selectedImages.map((item, idx) => (
                  <div
                    key={item.id}
                    className="relative rounded-xl border border-(--border-hairline) bg-(--bg-surface) overflow-hidden"
                  >
                    <img
                      src={item.previewUrl}
                      alt={`Note page ${idx + 1}`}
                      className="w-full h-24 object-cover"
                    />
                    <span className="absolute top-1.5 left-1.5 px-2 py-0.5 font-mono text-[10px] font-medium rounded-full bg-slate-900/80 text-white">
                      Photo {idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeImage(item.id)}
                      aria-label={`Remove photo ${idx + 1}`}
                      className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-slate-900/80 hover:bg-red-600 text-white flex items-center justify-center transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                    <div className="flex items-center justify-between px-2 py-1.5 bg-(--bg-subtle) border-t border-(--border-hairline)">
                      <button
                        type="button"
                        onClick={() => moveImage(idx, -1)}
                        disabled={idx === 0}
                        aria-label="Move earlier"
                        className="p-1 rounded text-(--text-secondary) hover:bg-(--bg-surface) disabled:opacity-30"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                      </button>
                      <span className="font-mono text-[10px] text-(--text-muted) truncate px-1">
                        {formatFileSize(item.file.size)}
                      </span>
                      <button
                        type="button"
                        onClick={() => moveImage(idx, 1)}
                        disabled={idx === selectedImages.length - 1}
                        aria-label="Move later"
                        className="p-1 rounded text-(--text-secondary) hover:bg-(--bg-surface) disabled:opacity-30"
                      >
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={resetAndClose}
              disabled={submitting}
              className="px-4 py-2 text-sm font-semibold text-(--text-secondary) hover:bg-(--bg-subtle) rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || selectedImages.length === 0 || !imagesTitle.trim()}
              className="inline-flex items-center gap-2 px-4 py-2 bg-(--accent) hover:bg-(--accent-hover) text-white text-sm font-semibold rounded-lg disabled:opacity-50 transition-colors"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              {submitting
                ? 'Uploading...'
                : `Upload ${selectedImages.length || ''} Photo${selectedImages.length === 1 ? '' : 's'}`}
            </button>
          </div>
        </form>
      )}

      {/* Topic Form */}
      {activeTab === 'topic' && (
        <form onSubmit={handleSubmitTopic} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-[13px] font-semibold text-(--text-primary)">
              Topic to learn
            </label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g., HTTP Caching & CDNs, OS Deadlocks, SQL Indexing"
              className={inputClass}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-[13px] font-semibold text-(--text-primary)">
                Target level
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {LEVEL_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setLevel(opt.id)}
                    className={`py-2 px-1.5 text-[11px] font-semibold rounded-lg border transition-colors ${
                      level === opt.id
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
                Modules <span className="font-mono text-xs text-(--text-muted)">({chapterCount})</span>
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {[3, 4, 5, 6].map((count) => (
                  <button
                    key={count}
                    type="button"
                    onClick={() => setChapterCount(count)}
                    className={`py-2 font-mono text-xs font-semibold rounded-lg border transition-colors ${
                      chapterCount === count
                        ? 'bg-(--accent-soft) border-(--accent-border) text-(--accent-text)'
                        : 'bg-(--bg-app) border-(--border-hairline) text-(--text-secondary) hover:border-(--border-strong)'
                    }`}
                  >
                    {count}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[13px] font-semibold text-(--text-primary)">
              Focus notes <span className="font-normal text-(--text-muted)">(optional)</span>
            </label>
            <textarea
              rows={2}
              value={focusNotes}
              onChange={(e) => setFocusNotes(e.target.value)}
              placeholder="e.g., Focus on real-world examples and common interview trade-offs"
              maxLength={400}
              className="w-full p-3 border border-(--border-strong) rounded-lg bg-(--bg-app) text-(--text-primary) placeholder:text-(--text-muted) text-sm focus:outline-none focus:border-(--accent) focus:ring-3 focus:ring-(--accent)/15 focus:bg-(--bg-surface) transition-all resize-none"
            />
          </div>

          <p className="text-[12px] text-(--text-secondary) bg-(--bg-subtle) border border-(--border-hairline) rounded-lg px-3 py-2">
            Creates an AI-generated syllabus with structured modules so you can immediately generate notes, diagrams, flashcards, quizzes, and chat.
          </p>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={resetAndClose}
              disabled={submitting}
              className="px-4 py-2 text-sm font-semibold text-(--text-secondary) hover:bg-(--bg-subtle) rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || topic.trim().length < 2}
              className="inline-flex items-center gap-2 px-4 py-2 bg-(--accent) hover:bg-(--accent-hover) text-white text-sm font-semibold rounded-lg disabled:opacity-50 transition-colors"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Building syllabus...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  Create Study Pack
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
};

export default CreateStudySetModal;
