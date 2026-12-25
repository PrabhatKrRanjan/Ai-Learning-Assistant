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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-lg font-semibold text-(--text-primary)">Flashcard Sets</h3>
          <p className="text-xs text-(--text-muted) font-mono tabular-nums">
            {sets.length} set{sets.length === 1 ? '' : 's'} available
          </p>
        </div>
        <button
          onClick={() => setIsGenerateOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-(--accent) hover:bg-(--accent-hover) text-white text-sm font-semibold rounded-lg transition-colors"
        >
          <Sparkles className="w-4 h-4" />
          Generate Flashcards
        </button>
      </div>

      {sets.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No flashcards yet"
          description="Generate AI-powered flashcards from this study set to test your memory and track progress."
          actionLabel="Generate Flashcards"
          onAction={() => setIsGenerateOpen(true)}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {sets.map((set, index) => {
            const total = set.cards?.length || 0;
            const reviewed = set.cards?.filter((c) => c.reviewCount > 0).length || 0;
            const starred = set.cards?.filter((c) => c.isStarred).length || 0;
            const progress = total ? Math.round((reviewed / total) * 100) : 0;

            return (
              <div
                key={set._id}
                className="bg-(--bg-surface) border border-(--border-hairline) hover:border-(--border-strong) rounded-2xl p-5 flex flex-col transition-colors"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-(--bg-subtle) border border-(--border-hairline) flex items-center justify-center text-(--text-secondary)">
                      <BookOpen className="w-4.5 h-4.5" />
                    </div>
                    <div>
                      <h4 className="text-sm font-semibold text-(--text-primary)">
                        Flashcard Set #{sets.length - index}
                      </h4>
                      <p className="text-xs text-(--text-muted)">
                        Created {moment(set.createdAt).fromNow()}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setDeleteTarget(set)}
                    className="p-1.5 rounded-lg text-(--text-muted) hover:text-red-600 dark:hover:text-red-400 hover:bg-red-500/10 transition-colors"
                    aria-label="Delete flashcard set"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs text-(--text-secondary) mb-3">
                  <span className="font-mono tabular-nums font-medium">{total} cards</span>
                  {set.chapterTitle && (
                    <span className="font-mono text-[10.5px] px-2 py-0.5 rounded bg-(--bg-subtle) border border-(--border-hairline) truncate max-w-[190px]">
                      CH {(set.chapterIndex ?? 0) + 1}: {set.chapterTitle}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 text-(--accent-text)">
                    <CheckCircle2 className="w-3.5 h-3.5" /> {reviewed} reviewed
                  </span>
                  <span className="inline-flex items-center gap-1 text-(--text-muted)">
                    <Star className="w-3.5 h-3.5" /> {starred} starred
                  </span>
                </div>

                <div className="w-full h-1.5 bg-(--bg-subtle) rounded-full overflow-hidden mb-4">
                  <div
                    className="h-full bg-(--accent) rounded-full transition-all duration-300"
                    style={{ width: `${progress}%` }}
                  />
                </div>

                <Link
                  to={`/documents/${documentId}/flashcards`}
                  className="mt-auto inline-flex items-center justify-center gap-2 w-full py-2 bg-(--bg-subtle) hover:bg-(--accent-soft) hover:text-(--accent-text) border border-(--border-hairline) text-(--text-primary) text-sm font-semibold rounded-lg transition-colors"
                >
                  Study Now
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={isGenerateOpen}
        onClose={() => !generating && setIsGenerateOpen(false)}
        title="Generate Flashcards"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleGenerate} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-[13px] font-semibold text-(--text-primary)">
              Number of flashcards
            </label>
            <input
              type="number"
              min={1}
              max={30}
              value={count}
              onChange={(e) => setCount(e.target.value)}
              className="w-full h-11 px-3.5 border border-(--border-strong) rounded-lg bg-(--bg-app) text-(--text-primary) text-sm focus:outline-none focus:border-(--accent) focus:ring-3 focus:ring-(--accent)/15 transition-all"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-[13px] font-semibold text-(--text-primary)">Difficulty</label>
            <div className="grid grid-cols-4 gap-1.5">
              {['mixed', 'easy', 'medium', 'hard'].map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => setDifficulty(level)}
                  className={`py-2 text-xs font-semibold rounded-lg border capitalize transition-colors ${
                    difficulty === level
                      ? 'bg-(--accent-soft) border-(--accent-border) text-(--accent-text)'
                      : 'bg-(--bg-app) border-(--border-hairline) text-(--text-secondary) hover:border-(--border-strong)'
                  }`}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsGenerateOpen(false)}
              disabled={generating}
              className="px-4 py-2 text-sm font-semibold text-(--text-secondary) hover:bg-(--bg-subtle) rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={generating}
              className="inline-flex items-center gap-2 px-4 py-2 bg-(--accent) hover:bg-(--accent-hover) text-white text-sm font-semibold rounded-lg disabled:opacity-50"
            >
              {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {generating ? 'Generating...' : 'Generate'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Delete Flashcard Set"
        maxWidth="max-w-md"
      >
        <p className="text-sm text-(--text-secondary) mb-6">
          Are you sure you want to delete this flashcard set? This action cannot be undone.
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
            onClick={handleDelete}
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

export default FlashcardTab;
