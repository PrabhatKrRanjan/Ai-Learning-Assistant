import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import flashcardService from '../../services/flashcardService';
import aiService from '../../services/aiService';
import Spinner from '../common/Spinner';
import Modal from '../common/Modal';
import EmptyState from '../common/EmptyState';
import toast from 'react-hot-toast';
import moment from 'moment';
import { BookOpen, Sparkles, Trash2, ArrowRight, Loader2, Star, CheckCircle2 } from 'lucide-react';

const FlashcardTab = ({ documentId }) => {
  const [sets, setSets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [count, setCount] = useState(10);
  const [difficulty, setDifficulty] = useState('mixed');
  const [isGenerateOpen, setIsGenerateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchSets = async () => {
    try {
      const res = await flashcardService.getFlashcardsForDocument(documentId);
      setSets(res.data || []);
    } catch (error) {
      toast.error(error.error || error.message || 'Failed to fetch flashcards.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchSets();
  }, [documentId]);

  const handleGenerate = async (e) => {
    e.preventDefault();
    setGenerating(true);
    try {
      await aiService.generateFlashcards(documentId, {
        count: Number(count),
        difficulty,
      });
      toast.success('Flashcards generated successfully!');
      setIsGenerateOpen(false);
      await fetchSets();
    } catch (error) {
      toast.error(error.error || error.message || 'Failed to generate flashcards.');
    } finally {
      setGenerating(false);
    }
  };

  const handleDelete = async () => {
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

  if (loading) return <Spinner />;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-slate-900">Your Flashcard Sets</h3>
          <p className="text-xs text-slate-500">{sets.length} set{sets.length === 1 ? '' : 's'} available</p>
        </div>
        <button
          onClick={() => setIsGenerateOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-linear-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white text-sm font-semibold rounded-xl shadow-lg shadow-emerald-500/25 transition-all"
        >
          <Sparkles className="w-4 h-4" />
          Generate Flashcards
        </button>
      </div>

      {sets.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No flashcards yet"
          description="Generate AI-powered flashcards from this document to test your memory and track progress."
          actionLabel="Generate Flashcards"
          onAction={() => setIsGenerateOpen(true)}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {sets.map((set, index) => {
            const total = set.cards?.length || 0;
            const reviewed = set.cards?.filter((c) => c.reviewCount > 0).length || 0;
            const starred = set.cards?.filter((c) => c.isStarred).length || 0;
            const progress = total ? Math.round((reviewed / total) * 100) : 0;

            return (
              <div
                key={set._id}
                className="bg-white/80 backdrop-blur-xl border border-slate-200/60 rounded-2xl shadow-lg shadow-slate-200/40 p-5 flex flex-col hover:shadow-xl transition-all"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-linear-to-br from-purple-400 to-pink-500 flex items-center justify-center text-white shadow-md shadow-purple-500/20">
                      <BookOpen className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-sm font-semibold text-slate-900">Flashcard Set #{sets.length - index}</h4>
                      <p className="text-xs text-slate-500">Created {moment(set.createdAt).fromNow()}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setDeleteTarget(set)}
                    className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                    aria-label="Delete flashcard set"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 mb-3">
                  <span className="font-medium">{total} cards</span>
                  {set.chapterTitle && (
                    <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 font-medium truncate max-w-[180px]">
                      Ch. {(set.chapterIndex ?? 0) + 1}: {set.chapterTitle}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 text-emerald-600">
                    <CheckCircle2 className="w-3.5 h-3.5" /> {reviewed} reviewed
                  </span>
                  <span className="inline-flex items-center gap-1 text-amber-600">
                    <Star className="w-3.5 h-3.5" /> {starred} starred
                  </span>
                </div>

                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden mb-4">
                  <div
                    className="h-full bg-linear-to-r from-emerald-400 to-teal-500 rounded-full transition-all duration-300"
                    style={{ width: `${progress}%` }}
                  />
                </div>

                <Link
                  to={`/documents/${documentId}/flashcards`}
                  className="mt-auto inline-flex items-center justify-center gap-2 w-full py-2.5 bg-slate-100 hover:bg-emerald-50 hover:text-emerald-700 text-slate-700 text-sm font-semibold rounded-xl transition-colors"
                >
                  Study Now
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            );
          })}
        </div>
      )}

      {/* Generate Modal */}
      <Modal isOpen={isGenerateOpen} onClose={() => !generating && setIsGenerateOpen(false)} title="Generate Flashcards" maxWidth="max-w-md">
        <form onSubmit={handleGenerate} className="space-y-5">
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wide">
              Number of Flashcards
            </label>
            <input
              type="number"
              min={1}
              max={30}
              value={count}
              onChange={(e) => setCount(e.target.value)}
              className="w-full h-11 px-4 border-2 border-slate-200 rounded-xl bg-slate-50/50 text-slate-900 text-sm font-medium focus:outline-none focus:border-emerald-500 focus:bg-white transition-all"
            />
          </div>
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wide">
              Difficulty
            </label>
            <div className="grid grid-cols-4 gap-2">
              {['mixed', 'easy', 'medium', 'hard'].map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => setDifficulty(level)}
                  className={`py-2 text-xs font-semibold rounded-xl border capitalize transition-all ${
                    difficulty === level
                      ? 'bg-emerald-50 border-emerald-500 text-emerald-700'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-white'
                  }`}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setIsGenerateOpen(false)}
              disabled={generating}
              className="px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={generating}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-linear-to-r from-emerald-500 to-teal-500 text-white text-sm font-semibold rounded-xl shadow-lg shadow-emerald-500/25 disabled:opacity-50"
            >
              {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {generating ? 'Generating...' : 'Generate'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Modal */}
      <Modal isOpen={Boolean(deleteTarget)} onClose={() => !deleting && setDeleteTarget(null)} title="Delete Flashcard Set" maxWidth="max-w-md">
        <p className="text-sm text-slate-600 mb-6">Are you sure you want to delete this flashcard set? This action cannot be undone.</p>
        <div className="flex justify-end gap-3">
          <button
            onClick={() => setDeleteTarget(null)}
            disabled={deleting}
            className="px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
          >
            Cancel
          </button>
          <button
            onClick={handleDelete}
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

export default FlashcardTab;
