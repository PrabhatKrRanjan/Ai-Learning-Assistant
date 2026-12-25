import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import quizService from '../../services/quizService';
import Spinner from '../../components/common/Spinner';
import PageHeader from '../../components/common/PageHeader';
import toast from 'react-hot-toast';
import moment from 'moment';
import { ArrowLeft, Award, CheckCircle2, XCircle, BookOpen, AlertCircle } from 'lucide-react';

const QuizResultPage = () => {
  const { quizId } = useParams();
  const [resultData, setResultData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchResults = async () => {
      try {
        const res = await quizService.getQuizResults(quizId);
        setResultData(res);
      } catch (error) {
        toast.error(error.error || error.message || 'Failed to load quiz results.');
      } finally {
        setLoading(false);
      }
    };
    fetchResults();
  }, [quizId]);

  if (loading) return <Spinner />;

  if (!resultData?.data) {
    return (
      <div className="max-w-2xl mx-auto py-16 text-center">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-xl bg-red-500/10 text-red-500 mb-4">
          <AlertCircle className="w-7 h-7" />
        </div>
        <h2 className="font-display text-xl font-semibold text-(--text-primary) mb-2">
          Results not available
        </h2>
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-2 mt-4 px-5 py-2.5 bg-(--accent) text-white text-sm font-semibold rounded-lg"
        >
          Back to Dashboard
        </Link>
      </div>
    );
  }

  const { data: quiz, results = [] } = resultData;
  const correctCount = results.filter((r) => r.isCorrect).length;
  const totalQuestions = quiz.totalQuestions || results.length;
  const score = quiz.score ?? 0;

  return (
    <div className="max-w-4xl mx-auto">
      <Link
        to={quiz.document?._id ? `/documents/${quiz.document._id}` : '/documents'}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-(--text-secondary) hover:text-(--text-primary) transition-colors mb-4"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to {quiz.document?.title || 'Library'}
      </Link>

      <PageHeader
        title={`${quiz.title} — Results`}
        subtitle={
          quiz.completedAt ? `Completed ${moment(quiz.completedAt).format('MMM D, YYYY • h:mm A')}` : ''
        }
      />

      {/* Score Banner */}
      <div className="bg-(--bg-surface) border border-(--border-hairline) rounded-2xl p-6 sm:p-8 mb-7 text-center">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-xl bg-(--accent-soft) border border-(--accent-border) text-(--accent) mb-3">
          <Award className="w-7 h-7" />
        </div>
        <h2 className="font-mono text-4xl font-semibold text-(--text-primary) tabular-nums mb-1">
          {score}%
        </h2>
        <p className="text-sm text-(--text-secondary) mb-4">
          You answered <span className="font-semibold text-(--text-primary)">{correctCount}</span> out of{' '}
          <span className="font-semibold text-(--text-primary)">{totalQuestions}</span> questions correctly.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-(--accent-soft) border border-(--accent-border) text-(--accent-text) text-xs font-semibold tabular-nums">
            <CheckCircle2 className="w-3.5 h-3.5" />
            {correctCount} Correct
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-500/10 border border-red-500/25 text-red-600 dark:text-red-400 text-xs font-semibold tabular-nums">
            <XCircle className="w-3.5 h-3.5" />
            {totalQuestions - correctCount} Incorrect
          </span>
        </div>
      </div>

      {/* Detailed Review */}
      <h3 className="font-display text-xl font-semibold text-(--text-primary) mb-4 flex items-center gap-2">
        <BookOpen className="w-5 h-5 text-(--accent)" />
        Detailed Review
      </h3>
      <div className="space-y-4">
        {results.map((item, idx) => (
          <div
            key={idx}
            className="bg-(--bg-surface) border border-(--border-hairline) rounded-2xl p-4 sm:p-6"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
              <h4 className="text-[15px] font-semibold text-(--text-primary) min-w-0 flex-1">
                {idx + 1}. {item.question}
              </h4>
              {item.isCorrect ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-(--accent-soft) border border-(--accent-border) text-(--accent-text) text-xs font-semibold shrink-0">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Correct
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-red-500/10 border border-red-500/25 text-red-600 dark:text-red-400 text-xs font-semibold shrink-0">
                  <XCircle className="w-3.5 h-3.5" /> Incorrect
                </span>
              )}
            </div>

            <div className="space-y-2 mb-4">
              {item.options?.map((option, optIdx) => {
                const norm = (val) =>
                  typeof val === 'string'
                    ? val.replace(/^Q\s*[1-4]\s*[:.)-]\s*/i, '').trim().toLowerCase()
                    : '';
                const isCorrectOpt = norm(option) === norm(item.correctAnswer);
                const isUserOpt = norm(option) === norm(item.selectedAnswer);
                let style = 'bg-(--bg-app) border-(--border-hairline) text-(--text-secondary)';
                if (isCorrectOpt) {
                  style =
                    'bg-(--accent-soft) border-(--accent-border) text-(--accent-text) font-medium';
                } else if (isUserOpt && !isCorrectOpt) {
                  style =
                    'bg-red-500/10 border-red-500/30 text-red-600 dark:text-red-400 font-medium';
                }
                return (
                  <div
                    key={optIdx}
                    className={`px-3.5 py-2.5 rounded-xl border text-sm flex flex-wrap items-center justify-between gap-2 ${style}`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`font-mono w-6 h-6 rounded-md flex items-center justify-center text-xs font-bold shrink-0 ${
                          isCorrectOpt
                            ? 'bg-(--accent) text-white'
                            : isUserOpt
                              ? 'bg-red-500 text-white'
                              : 'bg-(--bg-surface) border border-(--border-strong) text-(--text-muted)'
                        }`}
                      >
                        {String.fromCharCode(65 + optIdx)}
                      </span>
                      <span className="break-words">{option}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 text-[11px] font-semibold">
                      {isUserOpt && isCorrectOpt && <span>Your answer ✓</span>}
                      {isCorrectOpt && !isUserOpt && <span>Correct answer</span>}
                      {isUserOpt && !isCorrectOpt && <span>Your answer</span>}
                    </div>
                  </div>
                );
              })}
            </div>

            {(item.explanation || item.explanaton) && (
              <div className="p-3.5 rounded-xl bg-(--bg-subtle) border border-(--border-hairline) text-xs text-(--text-secondary) leading-relaxed">
                <span className="font-semibold text-(--text-primary)">Explanation: </span>
                {item.explanation || item.explanaton}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default QuizResultPage;
