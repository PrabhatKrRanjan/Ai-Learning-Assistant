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
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-red-50 text-red-500 mb-4">
          <AlertCircle className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-semibold text-slate-900 mb-2">Quiz not found</h2>
        <Link
          to="/documents"
          className="inline-flex items-center gap-2 mt-4 px-5 py-2.5 bg-linear-to-r from-emerald-500 to-teal-500 text-white text-sm font-semibold rounded-xl"
        >
          Back to Documents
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
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-emerald-600 transition-colors mb-4"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Document
      </Link>

      <PageHeader
        title={quiz.title}
        subtitle={`Question ${currentIndex + 1} of ${totalQuestions} • ${answeredCount} answered`}
      />

      {/* Progress bar */}
      <div className="w-full h-2 bg-slate-200/80 rounded-full overflow-hidden mb-6">
        <div
          className="h-full bg-linear-to-r from-emerald-400 to-teal-500 rounded-full transition-all duration-300"
          style={{ width: `${(answeredCount / totalQuestions) * 100}%` }}
        />
      </div>

      {/* Question Card */}
      <div className="bg-white/80 backdrop-blur-xl border border-slate-200/60 rounded-3xl shadow-xl shadow-slate-200/50 p-6 md:p-8 mb-6">
        <div className="flex items-center justify-between mb-4">
          <span className="px-3 py-1 text-xs font-semibold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
            Question {currentIndex + 1}
          </span>
          {question.difficulty && (
            <span className="px-3 py-1 text-xs font-semibold rounded-full bg-slate-100 text-slate-600 capitalize">
              {question.difficulty}
            </span>
          )}
        </div>

        <h2 className="text-lg md:text-xl font-semibold text-slate-900 leading-relaxed mb-6">
          {question.question}
        </h2>

        <div className="space-y-3">
          {question.options.map((option, idx) => {
            const isSelected = answers[currentIndex] === option;
            return (
              <button
                key={idx}
                onClick={() => handleSelectOption(option)}
                className={`w-full text-left p-4 rounded-2xl border-2 flex items-center gap-3.5 transition-all duration-200 ${
                  isSelected
                    ? 'border-emerald-500 bg-emerald-50/70 text-emerald-900 shadow-md shadow-emerald-500/10'
                    : 'border-slate-200 bg-slate-50/50 hover:border-emerald-300 hover:bg-white text-slate-700'
                }`}
              >
                <span
                  className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                    isSelected
                      ? 'bg-emerald-500 text-white'
                      : 'bg-white border border-slate-300 text-slate-500'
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

      {/* Navigation */}
      <div className="flex items-center justify-between gap-4">
        <button
          onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
          disabled={currentIndex === 0}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-semibold rounded-xl shadow-sm disabled:opacity-40 disabled:cursor-not-allowed transition-all"
        >
          <ChevronLeft className="w-4 h-4" />
          Previous
        </button>

        {isLast ? (
          <button
            onClick={handleSubmit}
            disabled={submitting || answeredCount < totalQuestions}
            className="inline-flex items-center gap-2 px-6 py-2.5 bg-linear-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white text-sm font-semibold rounded-xl shadow-lg shadow-emerald-500/25 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
            {submitting ? 'Submitting...' : 'Submit Quiz'}
          </button>
        ) : (
          <button
            onClick={() => setCurrentIndex((prev) => Math.min(totalQuestions - 1, prev + 1))}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-linear-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white text-sm font-semibold rounded-xl shadow-lg shadow-emerald-500/25 transition-all"
          >
            Next
            <ChevronRight className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Question index dots */}
      <div className="flex flex-wrap items-center justify-center gap-2 mt-8">
        {quiz.questions.map((_, idx) => {
          const answered = answers[idx] !== undefined;
          const active = idx === currentIndex;
          return (
            <button
              key={idx}
              onClick={() => setCurrentIndex(idx)}
              className={`w-9 h-9 rounded-xl text-xs font-semibold transition-all ${
                active
                  ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/25'
                  : answered
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-white border border-slate-200 text-slate-500 hover:bg-slate-50'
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
