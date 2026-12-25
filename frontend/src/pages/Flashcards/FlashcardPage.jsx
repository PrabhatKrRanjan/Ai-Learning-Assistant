import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import flashcardService from '../../services/flashcardService';
import aiService from '../../services/aiService';
import Spinner from '../../components/common/Spinner';
import PageHeader from '../../components/common/PageHeader';
import EmptyState from '../../components/common/EmptyState';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Star,
  Sparkles,
  BookOpen,
  CheckCircle2,
  Loader2,
} from 'lucide-react';

const difficultyStyles = {
  easy: 'bg-(--accent-soft) text-(--accent-text) border-(--accent-border)',
  medium: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25',
  hard: 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/25',
};

const FlashcardPage = () => {
  const { id: documentId } = useParams();
  const [flashcardSets, setFlashcardSets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);

  const fetchFlashcards = async () => {
    try {
      const res = await flashcardService.getFlashcardsForDocument(documentId);
      setFlashcardSets(res.data || []);
    } catch (error) {
      toast.error(error.error || error.message || 'Failed to fetch flashcards.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFlashcards();
  }, [documentId]);

  const activeSet = flashcardSets[0];
  const cards = activeSet?.cards || [];
  const currentCard = cards[currentIndex];

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      await aiService.generateFlashcards(documentId, { count: 10 });
      toast.success('New flashcards generated!');
      setCurrentIndex(0);
      setIsFlipped(false);
      await fetchFlashcards();
    } catch (error) {
      toast.error(error.error || error.message || 'Failed to generate flashcards.');
    } finally {
      setGenerating(false);
    }
  };

  const handleReview = async () => {
    if (!currentCard) return;
    try {
      const res = await flashcardService.reviewFlashcard(currentCard._id, currentIndex);
      setFlashcardSets((prev) =>
        prev.map((s) => (s._id === res.data?._id ? { ...s, cards: res.data.cards } : s))
      );
      toast.success('Marked as reviewed!');
    } catch (error) {
      toast.error(error.error || error.message || 'Failed to review card.');
    }
  };

  const handleToggleStar = async (e) => {
    e.stopPropagation();
    if (!currentCard) return;
    try {
      const res = await flashcardService.toggleStar(currentCard._id);
      setFlashcardSets((prev) =>
        prev.map((s) => (s._id === res.data?._id ? { ...s, cards: res.data.cards } : s))
      );
      toast.success(currentCard.isStarred ? 'Removed from starred' : 'Card starred!');
    } catch (error) {
      toast.error(error.error || error.message || 'Failed to update star status.');
    }
  };

  const handleNext = () => {
    setIsFlipped(false);
    setCurrentIndex((prev) => (prev + 1) % cards.length);
  };

  const handlePrev = () => {
    setIsFlipped(false);
    setCurrentIndex((prev) => (prev - 1 + cards.length) % cards.length);
  };

  if (loading) return <Spinner />;

  return (
    <div className="max-w-3xl mx-auto">
      <Link
        to={`/documents/${documentId}`}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-(--text-secondary) hover:text-(--text-primary) transition-colors mb-4"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Study Set
      </Link>

      <PageHeader
        title="Study Flashcards"
        subtitle={activeSet?.documentId?.title || 'Interactive flashcard study session'}
      >
        <button
          onClick={handleGenerate}
          disabled={generating}
          className="inline-flex items-center gap-2 px-4 py-2 bg-(--accent) hover:bg-(--accent-hover) text-white text-sm font-semibold rounded-lg disabled:opacity-50 transition-colors"
        >
          {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          {generating ? 'Generating...' : 'Generate New Set'}
        </button>
      </PageHeader>

      {cards.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No flashcards found"
          description="Generate a flashcard set from this study set to start studying."
          actionLabel="Generate Flashcards"
          onAction={handleGenerate}
        />
      ) : (
        <div className="space-y-5">
          <div className="flex items-center justify-between text-xs font-mono text-(--text-secondary) tabular-nums">
            <span>
              CARD {currentIndex + 1} / {cards.length}
            </span>
            <span>
              {cards.filter((c) => c.reviewCount > 0).length} / {cards.length} reviewed
            </span>
          </div>
          <div className="w-full h-1.5 bg-(--bg-subtle) rounded-full overflow-hidden">
            <div
              className="h-full bg-(--accent) rounded-full transition-all duration-300"
              style={{ width: `${((currentIndex + 1) / cards.length) * 100}%` }}
            />
          </div>

          {/* Interactive Card */}
          <div
            onClick={() => setIsFlipped((prev) => !prev)}
            className="cursor-pointer select-none min-h-[260px] sm:min-h-[320px] bg-(--bg-surface) border border-(--border-hairline) hover:border-(--border-strong) rounded-2xl p-6 sm:p-9 flex flex-col justify-between transition-colors"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span
                  className={`font-mono px-2.5 py-0.5 text-[10.5px] font-medium rounded border uppercase ${
                    difficultyStyles[currentCard.difficulty] || difficultyStyles.medium
                  }`}
                >
                  {currentCard.difficulty || 'medium'}
                </span>
                <span className="font-mono px-2.5 py-0.5 text-[10.5px] font-medium rounded bg-(--bg-subtle) border border-(--border-hairline) text-(--text-secondary) uppercase">
                  {isFlipped ? 'Answer' : 'Question'}
                </span>
              </div>

              <button
                onClick={handleToggleStar}
                className={`p-2 rounded-lg transition-colors ${
                  currentCard.isStarred
                    ? 'bg-amber-500/15 text-amber-500'
                    : 'bg-(--bg-subtle) text-(--text-muted) hover:text-amber-500'
                }`}
                aria-label="Toggle star"
              >
                <Star className={`w-4.5 h-4.5 ${currentCard.isStarred ? 'fill-amber-400' : ''}`} />
              </button>
            </div>

            <div className="my-6 sm:my-8 text-center">
              <p
                className={`font-display text-xl sm:text-2xl font-medium leading-relaxed break-words ${
                  isFlipped ? 'text-(--accent-text)' : 'text-(--text-primary)'
                }`}
              >
                {isFlipped ? currentCard.answer : currentCard.question}
              </p>
            </div>

            <div className="flex items-center justify-between text-xs text-(--text-muted)">
              <span className="inline-flex items-center gap-1.5">
                <RotateCcw className="w-3.5 h-3.5" />
                Tap card to flip
              </span>
              <span className="font-mono tabular-nums">
                {currentCard.reviewCount || 0} review{currentCard.reviewCount === 1 ? '' : 's'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center sm:justify-between gap-2.5 sm:gap-3">
            <button
              onClick={handlePrev}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-(--bg-surface) border border-(--border-hairline) hover:border-(--border-strong) text-(--text-primary) text-xs sm:text-sm font-semibold rounded-lg transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
              Previous
            </button>

            <button
              onClick={handleReview}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-(--accent-soft) border border-(--accent-border) text-(--accent-text) hover:bg-(--accent)/15 text-xs sm:text-sm font-semibold rounded-lg transition-colors"
            >
              <CheckCircle2 className="w-4 h-4" />
              Mark Reviewed
            </button>

            <button
              onClick={handleNext}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-(--accent) hover:bg-(--accent-hover) text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors"
            >
              Next
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default FlashcardPage;
