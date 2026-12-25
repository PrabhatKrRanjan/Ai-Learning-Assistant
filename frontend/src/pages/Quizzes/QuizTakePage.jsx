import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import quizService from '../../services/quizService';
import Spinner from '../../components/common/Spinner';
import PageHeader from '../../components/common/PageHeader';
import toast from 'react-hot-toast';
import { ArrowLeft, ChevronLeft, ChevronRight, CheckCircle2, Loader2, AlertCircle } from 'lucide-react';

const QuizTakePage = () => {
  const { quizId } = useParams();
  const navigate = useNavigate();

  const [quiz, setQuiz] = useState(null);
  const [loading, setLoading] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const fetchQuiz = async () => {
      try {
        const res = await quizService.getQuizById(quizId);
        const quizData = res.data;
        if (quizData?.completedAt) {
          navigate(`/quizzes/${quizId}/results`, { replace: true });
          return;
        }
        setQuiz(quizData);
      } catch (error) {
        toast.error(error.error || error.message || 'Failed to load quiz.');
      } finally {
        setLoading(false);
      }
    };
    fetchQuiz();
  }, [quizId, navigate]);

  const handleSelectOption = (option) => {
    setAnswers((prev) => ({ ...prev, [currentIndex]: option }));
  };

  const handleSubmit = async () => {
    if (!quiz) return;
    const total = quiz.questions.length;
    const answeredCount = Object.keys(answers).length;
    if (answeredCount < total) {
      toast.error(`Please answer all ${total} questions before submitting.`);
      return;
    }

    setSubmitting(true);
    try {
      const formatted = quiz.questions.map((_, idx) => ({
        questionIndex: idx,
        selectedAnswer: answers[idx],
      }));
      await quizService.submitQuiz(quizId, formatted);
      toast.success('Quiz submitted successfully!');
      navigate(`/quizzes/${quizId}/results`);
    } catch (error) {
      toast.error(error.error || error.message || 'Failed to submit quiz.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <Spinner />;

  if (!quiz) {
    return (
      <div className="max-w-2xl mx-auto py-16 text-center">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-xl bg-red-500/10 text-red-500 mb-4">
          <AlertCircle className="w-7 h-7" />
        </div>
        <h2 className="font-display text-xl font-semibold text-(--text-primary) mb-2">
          Quiz not found
        </h2>
        <Link
          to="/documents"
          className="inline-flex items-center gap-2 mt-4 px-5 py-2.5 bg-(--accent) text-white text-sm font-semibold rounded-lg"
        >
          Back to Library
        </Link>
      </div>
    );
  }

  const question = quiz.questions[currentIndex];
  const totalQuestions = quiz.questions.length;
  const answeredCount = Object.keys(answers).length;
  const isLast = currentIndex === totalQuestions - 1;

  return (
    <div className="max-w-3xl mx-auto">
      <Link
        to={`/documents/${quiz.documentId}`}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-(--text-secondary) hover:text-(--text-primary) transition-colors mb-4"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Study Set
      </Link>

      <PageHeader
        title={quiz.title}
        subtitle={`Question ${currentIndex + 1} of ${totalQuestions} • ${answeredCount} answered`}
      />

      <div className="w-full h-1.5 bg-(--bg-subtle) rounded-full overflow-hidden mb-6">
        <div
          className="h-full bg-(--accent) rounded-full transition-all duration-300"
          style={{ width: `${(answeredCount / totalQuestions) * 100}%` }}
        />
      </div>

      <div className="bg-(--bg-surface) border border-(--border-hairline) rounded-2xl p-5 sm:p-8 mb-6">
        <div className="flex items-center justify-between mb-4">
          <span className="font-mono px-2.5 py-0.5 text-[10.5px] font-medium rounded bg-(--accent-soft) text-(--accent-text) border border-(--accent-border) uppercase">
            Q{String(currentIndex + 1).padStart(2, '0')}
          </span>
          {question.difficulty && (
            <span className="font-mono px-2.5 py-0.5 text-[10.5px] font-medium rounded bg-(--bg-subtle) border border-(--border-hairline) text-(--text-secondary) uppercase">
              {question.difficulty}
            </span>
          )}
        </div>

        <h2 className="font-display text-lg sm:text-xl font-medium text-(--text-primary) leading-relaxed mb-6">
          {question.question}
        </h2>

        <div className="space-y-2.5">
          {question.options.map((option, idx) => {
            const isSelected = answers[currentIndex] === option;
            return (
              <button
                key={idx}
                onClick={() => handleSelectOption(option)}
                className={`w-full text-left p-3.5 sm:p-4 rounded-xl border flex items-center gap-3 transition-colors ${
                  isSelected
                    ? 'border-(--accent) bg-(--accent-soft) text-(--text-primary)'
                    : 'border-(--border-hairline) bg-(--bg-app) hover:border-(--border-strong) text-(--text-secondary)'
                }`}
              >
                <span
                  className={`font-mono w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                    isSelected
                      ? 'bg-(--accent) text-white'
                      : 'bg-(--bg-surface) border border-(--border-strong) text-(--text-muted)'
                  }`}
                >
                  {String.fromCharCode(65 + idx)}
                </span>
                <span className="text-sm font-medium">{option}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
          disabled={currentIndex === 0}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-(--bg-surface) border border-(--border-hairline) hover:border-(--border-strong) text-(--text-primary) text-sm font-semibold rounded-lg disabled:opacity-40 transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
          Previous
        </button>

        {isLast ? (
          <button
            onClick={handleSubmit}
            disabled={submitting || answeredCount < totalQuestions}
            className="inline-flex items-center gap-2 px-5 py-2 bg-(--accent) hover:bg-(--accent-hover) text-white text-sm font-semibold rounded-lg disabled:opacity-50 transition-colors"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
            {submitting ? 'Submitting...' : 'Submit Quiz'}
          </button>
        ) : (
          <button
            onClick={() => setCurrentIndex((prev) => Math.min(totalQuestions - 1, prev + 1))}
            className="inline-flex items-center gap-1.5 px-5 py-2 bg-(--accent) hover:bg-(--accent-hover) text-white text-sm font-semibold rounded-lg transition-colors"
          >
            Next
            <ChevronRight className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2 mt-7">
        {quiz.questions.map((_, idx) => {
          const answered = answers[idx] !== undefined;
          const active = idx === currentIndex;
          return (
            <button
              key={idx}
              onClick={() => setCurrentIndex(idx)}
              className={`font-mono w-9 h-9 rounded-lg text-xs font-semibold transition-colors tabular-nums ${
                active
                  ? 'bg-(--accent) text-white'
                  : answered
                    ? 'bg-(--accent-soft) text-(--accent-text) border border-(--accent-border)'
                    : 'bg-(--bg-surface) border border-(--border-hairline) text-(--text-muted) hover:border-(--border-strong)'
              }`}
            >
              {idx + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default QuizTakePage;
