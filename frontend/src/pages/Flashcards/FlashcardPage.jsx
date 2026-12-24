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
  easy: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  medium: 'bg-amber-50 text-amber-700 border-amber-200',
  hard: 'bg-red-50 text-red-700 border-red-200',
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
    <div className="max-w-4xl mx-auto">
      <Link
        to={`/documents/${documentId}`}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-emerald-600 transition-colors mb-4"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Document
      </Link>

      <PageHeader
        title="Study Flashcards"
        subtitle={activeSet?.documentId?.title || 'Interactive flashcard study session'}
      >
        <button
          onClick={handleGenerate}
          disabled={generating}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-linear-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white text-sm font-semibold rounded-xl shadow-lg shadow-emerald-500/25 disabled:opacity-50 transition-all"
        >
          {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          {generating ? 'Generating...' : 'Generate New Set'}
        </button>
      </PageHeader>

      {cards.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No flashcards found"
          description="Generate a flashcard set from this document to start studying."
          actionLabel="Generate Flashcards"
          onAction={handleGenerate}
        />
      ) : (
        <div className="space-y-6">
          {/* Progress */}
          <div className="flex items-center justify-between text-sm">
            <span className="font-semibold text-slate-700">
              Card {currentIndex + 1} of {cards.length}
            </span>
            <span className="text-slate-500">
              {cards.filter((c) => c.reviewCount > 0).length} / {cards.length} reviewed
            </span>
          </div>
          <div className="w-full h-2 bg-slate-200/80 rounded-full overflow-hidden">
            <div
              className="h-full bg-linear-to-r from-emerald-400 to-teal-500 rounded-full transition-all duration-300"
              style={{ width: `${((currentIndex + 1) / cards.length) * 100}%` }}
            />
          </div>

          {/* Interactive Card */}
          <div
            onClick={() => setIsFlipped((prev) => !prev)}
            className="cursor-pointer select-none min-h-[320px] bg-white/90 backdrop-blur-xl border border-slate-200/60 rounded-3xl shadow-2xl shadow-slate-200/60 p-8 md:p-10 flex flex-col justify-between hover:border-emerald-300 transition-all duration-200"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span
                  className={`px-3 py-1 text-xs font-semibold rounded-full border capitalize ${
                    difficultyStyles[currentCard.difficulty] || difficultyStyles.medium
                  }`}
                >
                  {currentCard.difficulty || 'medium'}
                </span>
                <span className="px-3 py-1 text-xs font-semibold rounded-full bg-slate-100 text-slate-600">
                  {isFlipped ? 'Answer' : 'Question'}
                </span>
              </div>

              <button
                onClick={handleToggleStar}
                className={`p-2.5 rounded-xl transition-all ${
                  currentCard.isStarred
                    ? 'bg-amber-50 text-amber-500 hover:bg-amber-100'
                    : 'bg-slate-50 text-slate-400 hover:text-amber-500 hover:bg-amber-50'
                }`}
                aria-label="Toggle star"
              >
                <Star className={`w-5 h-5 ${currentCard.isStarred ? 'fill-amber-400' : ''}`} />
              </button>
            </div>

            <div className="my-8 text-center">
              <p
                className={`text-xl md:text-2xl font-medium leading-relaxed ${
                  isFlipped ? 'text-emerald-700' : 'text-slate-900'
                }`}
              >
                {isFlipped ? currentCard.answer : currentCard.question}
              </p>
            </div>

            <div className="flex items-center justify-between text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <RotateCcw className="w-3.5 h-3.5" />
                Click card to flip
              </span>
              <span>Reviewed {currentCard.reviewCount || 0} time{currentCard.reviewCount === 1 ? '' : 's'}</span>
            </div>
          </div>

          {/* Controls */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <button
              onClick={handlePrev}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-semibold rounded-xl shadow-sm transition-all"
            >
              <ChevronLeft className="w-4 h-4" />
              Previous
            </button>

            <button
              onClick={handleReview}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-sm font-semibold rounded-xl transition-all"
            >
              <CheckCircle2 className="w-4 h-4" />
              Mark as Reviewed
            </button>

            <button
              onClick={handleNext}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-linear-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white text-sm font-semibold rounded-xl shadow-lg shadow-emerald-500/25 transition-all"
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
