import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import flashcardService from '../../services/flashcardService';
import Spinner from '../../components/common/Spinner';
import Modal from '../../components/common/Modal';
import PageHeader from '../../components/common/PageHeader';
import EmptyState from '../../components/common/EmptyState';
import toast from 'react-hot-toast';
import moment from 'moment';
import { BookOpen, Trash2, ArrowRight, Star, CheckCircle2, Loader2 } from 'lucide-react';

const FlashcardsListPage = () => {
  const [sets, setSets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchSets = async () => {
      try {
        const res = await flashcardService.getAllFlashcardSets();
        setSets(res.data || []);
      } catch (error) {
        toast.error(error.error || error.message || 'Failed to fetch flashcard sets.');
      } finally {
        setLoading(false);
      }
    };
    fetchSets();
  }, []);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await flashcardService.deleteFlashcardSet(deleteTarget._id);
      toast.success('Flashcard set deleted.');
      setSets((prev) => prev.filter((s) => s._id !== deleteTarget._id));
      setDeleteTarget(null);
    } catch (error) {
      toast.error(error.error || error.message || 'Failed to delete flashcard set.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto">
      <PageHeader title="Flashcards" subtitle="Review and study all your AI-generated flashcard sets" />

      {loading ? (
        <Spinner />
      ) : sets.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No flashcard sets yet"
          description="Open any study set in your library and generate flashcards to start active recall."
          actionLabel="Browse Library"
          onAction={() => navigate('/documents')}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {sets.map((set) => {
            const docId = set.documentId?._id || set.documentId;
            const docTitle = set.documentId?.title || 'Untitled Study Set';
            const total = set.cards?.length || 0;
            const reviewed = set.cards?.filter((c) => c.reviewCount > 0).length || 0;
            const starred = set.cards?.filter((c) => c.isStarred).length || 0;
            const progress = total ? Math.round((reviewed / total) * 100) : 0;

            return (
              <div
                key={set._id}
                className="group bg-(--bg-surface) border border-(--border-hairline) hover:border-(--border-strong) rounded-2xl p-5 flex flex-col transition-colors"
              >
                <div className="flex items-start justify-between gap-2 mb-4">
                  <div className="w-10 h-10 rounded-lg bg-(--bg-subtle) border border-(--border-hairline) flex items-center justify-center text-(--text-secondary) shrink-0">
                    <BookOpen className="w-5 h-5" />
                  </div>
                  <button
                    onClick={() => setDeleteTarget(set)}
                    className="p-1.5 rounded-lg text-(--text-muted) hover:text-red-600 dark:hover:text-red-400 hover:bg-red-500/10 transition-colors"
                    aria-label="Delete flashcard set"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <h3 className="font-display text-[17px] font-semibold text-(--text-primary) line-clamp-2 mb-1">
                  {docTitle}
                </h3>
                <p className="text-xs text-(--text-muted) mb-4">
                  Created {moment(set.createdAt).fromNow()}
                </p>

                <div className="flex items-center justify-between text-xs text-(--text-secondary) font-mono tabular-nums mb-2">
                  <span>{total} cards</span>
                  <span className="text-(--accent-text) font-semibold">{progress}%</span>
                </div>
                <div className="w-full h-1.5 bg-(--bg-subtle) rounded-full overflow-hidden mb-4">
                  <div
                    className="h-full bg-(--accent) rounded-full transition-all duration-300"
                    style={{ width: `${progress}%` }}
                  />
                </div>

                <div className="flex items-center gap-3 text-xs text-(--text-muted) mb-4">
                  <span className="inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-(--accent)" />
                    {reviewed} reviewed
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Star className="w-3.5 h-3.5 text-amber-500" />
                    {starred} starred
                  </span>
                </div>

                <Link
                  to={`/documents/${docId}/flashcards`}
                  className="mt-auto inline-flex items-center justify-center gap-2 w-full py-2 bg-(--accent) hover:bg-(--accent-hover) text-white text-sm font-semibold rounded-lg transition-colors"
                >
                  Study Set
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Delete Flashcard Set"
        maxWidth="max-w-md"
      >
        <p className="text-sm text-(--text-secondary) mb-6">
          Are you sure you want to delete this flashcard set for{' '}
          <span className="font-semibold text-(--text-primary)">
            {deleteTarget?.documentId?.title || 'this study set'}
          </span>
          ?
        </p>
        <div className="flex justify-end gap-2">
          <button
            onClick={() => setDeleteTarget(null)}
            disabled={deleting}
            className="px-4 py-2 text-sm font-semibold text-(--text-secondary) hover:bg-(--bg-subtle) rounded-lg"
          >
            Cancel
          </button>
          <button
            onClick={handleConfirmDelete}
            disabled={deleting}
            className="inline-flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-sm font-semibold rounded-lg disabled:opacity-50"
          >
            {deleting && <Loader2 className="w-4 h-4 animate-spin" />}
            Delete
          </button>
        </div>
      </Modal>
    </div>
  );
};

export default FlashcardsListPage;
