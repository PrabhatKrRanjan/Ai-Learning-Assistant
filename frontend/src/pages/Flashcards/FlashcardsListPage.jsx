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
    <div className="max-w-7xl mx-auto">
      <PageHeader title="Flashcards" subtitle="Review and study all your AI-generated flashcard sets" />

      {loading ? (
        <Spinner />
      ) : sets.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No flashcard sets yet"
          description="Open any uploaded document and generate flashcards to start active recall studying."
          actionLabel="Browse Documents"
          onAction={() => navigate('/documents')}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {sets.map((set) => {
            const docId = set.documentId?._id || set.documentId;
            const docTitle = set.documentId?.title || 'Untitled Document';
            const total = set.cards?.length || 0;
            const reviewed = set.cards?.filter((c) => c.reviewCount > 0).length || 0;
            const starred = set.cards?.filter((c) => c.isStarred).length || 0;
            const progress = total ? Math.round((reviewed / total) * 100) : 0;

            return (
              <div
                key={set._id}
                className="group bg-white/80 backdrop-blur-xl border border-slate-200/60 rounded-2xl shadow-xl shadow-slate-200/50 p-6 flex flex-col hover:shadow-2xl hover:shadow-slate-300/50 transition-all duration-300 hover:-translate-y-1"
              >
                <div className="flex items-start justify-between gap-3 mb-4">
                  <div className="w-12 h-12 rounded-xl bg-linear-to-br from-purple-400 to-pink-500 flex items-center justify-center text-white shadow-lg shadow-purple-500/20 shrink-0">
                    <BookOpen className="w-6 h-6" />
                  </div>
                  <button
                    onClick={() => setDeleteTarget(set)}
                    className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                    aria-label="Delete flashcard set"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <h3 className="text-base font-semibold text-slate-900 line-clamp-2 mb-1">{docTitle}</h3>
                <p className="text-xs text-slate-500 mb-4">Created {moment(set.createdAt).fromNow()}</p>

                <div className="flex items-center justify-between text-xs text-slate-600 mb-2">
                  <span className="font-medium">{total} cards</span>
                  <span className="font-semibold text-emerald-600">{progress}% reviewed</span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden mb-4">
                  <div
                    className="h-full bg-linear-to-r from-emerald-400 to-teal-500 rounded-full transition-all duration-300"
                    style={{ width: `${progress}%` }}
                  />
                </div>

                <div className="flex items-center gap-3 text-xs text-slate-500 mb-5">
                  <span className="inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                    {reviewed} reviewed
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Star className="w-3.5 h-3.5 text-amber-500" />
                    {starred} starred
                  </span>
                </div>

                <Link
                  to={`/documents/${docId}/flashcards`}
                  className="mt-auto inline-flex items-center justify-center gap-2 w-full py-2.5 bg-linear-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white text-sm font-semibold rounded-xl shadow-md shadow-emerald-500/20 transition-all"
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
        <p className="text-sm text-slate-600 mb-6">
          Are you sure you want to delete this flashcard set for{' '}
          <span className="font-semibold text-slate-900">
            {deleteTarget?.documentId?.title || 'this document'}
          </span>
          ?
        </p>
        <div className="flex justify-end gap-3">
          <button
            onClick={() => setDeleteTarget(null)}
            disabled={deleting}
            className="px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
          >
            Cancel
          </button>
          <button
            onClick={handleConfirmDelete}
            disabled={deleting}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white text-sm font-semibold rounded-xl disabled:opacity-50"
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
