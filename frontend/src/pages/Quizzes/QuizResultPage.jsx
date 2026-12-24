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
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-red-50 text-red-500 mb-4">
          <AlertCircle className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-semibold text-slate-900 mb-2">Results not available</h2>
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-2 mt-4 px-5 py-2.5 bg-linear-to-r from-emerald-500 to-teal-500 text-white text-sm font-semibold rounded-xl"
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
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-emerald-600 transition-colors mb-4"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to {quiz.document?.title || 'Documents'}
      </Link>

      <PageHeader
        title={`${quiz.title} — Results`}
        subtitle={quiz.completedAt ? `Completed ${moment(quiz.completedAt).format('MMM D, YYYY • h:mm A')}` : ''}
      />

      {/* Score Banner */}
      <div className="bg-white/80 backdrop-blur-xl border border-slate-200/60 rounded-3xl shadow-xl shadow-slate-200/50 p-8 mb-8 text-center">
        <div
          className={`inline-flex items-center justify-center w-16 h-16 rounded-2xl shadow-lg mb-4 ${
            score >= 70
              ? 'bg-linear-to-br from-emerald-400 to-teal-500 text-white shadow-emerald-500/25'
              : score >= 40
                ? 'bg-linear-to-br from-amber-400 to-orange-500 text-white shadow-amber-500/25'
                : 'bg-linear-to-br from-red-400 to-rose-500 text-white shadow-red-500/25'
          }`}
        >
          <Award className="w-8 h-8" />
        </div>
        <h2 className="text-4xl font-bold text-slate-900 mb-1">{score}%</h2>
        <p className="text-sm text-slate-600 mb-5">
          You answered <span className="font-semibold text-slate-900">{correctCount}</span> out of{' '}
          <span className="font-semibold text-slate-900">{totalQuestions}</span> questions correctly.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <span className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold">
            <CheckCircle2 className="w-4 h-4" />
            {correctCount} Correct
          </span>
          <span className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-red-50 text-red-700 text-xs font-semibold">
            <XCircle className="w-4 h-4" />
            {totalQuestions - correctCount} Incorrect
          </span>
        </div>
      </div>

      {/* Detailed Review */}
      <h3 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
        <BookOpen className="w-5 h-5 text-emerald-500" />
        Detailed Review
      </h3>
      <div className="space-y-4">
        {results.map((item, idx) => (
          <div
            key={idx}
            className="bg-white/80 backdrop-blur-xl border border-slate-200/60 rounded-2xl shadow-sm p-6"
          >
            <div className="flex items-start justify-between gap-4 mb-4">
              <h4 className="text-base font-semibold text-slate-900">
                {idx + 1}. {item.question}
              </h4>
              {item.isCorrect ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold shrink-0">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Correct
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-50 text-red-700 text-xs font-semibold shrink-0">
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
                let style = 'bg-slate-50 border-slate-200 text-slate-600';
                if (isCorrectOpt) {
                  style = 'bg-emerald-50 border-emerald-400 text-emerald-900 font-semibold';
                } else if (isUserOpt && !isCorrectOpt) {
                  style = 'bg-red-50 border-red-300 text-red-800 font-medium';
                }
                return (
                  <div
                    key={optIdx}
                    className={`px-4 py-3 rounded-xl border text-sm flex items-center justify-between gap-3 ${style}`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-md flex items-center justify-center text-xs font-bold shrink-0 ${
                          isCorrectOpt
                            ? 'bg-emerald-500 text-white'
                            : isUserOpt
                              ? 'bg-red-500 text-white'
                              : 'bg-white border border-slate-300 text-slate-500'
                        }`}
                      >
                        {String.fromCharCode(65 + optIdx)}
                      </span>
                      <span className="break-words">{option}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {isUserOpt && isCorrectOpt && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Your Answer (Correct)
                        </span>
                      )}
                      {isCorrectOpt && !isUserOpt && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Correct Answer
                        </span>
                      )}
                      {isUserOpt && !isCorrectOpt && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-100 text-red-800 text-xs font-semibold">
                          <XCircle className="w-3.5 h-3.5" /> Your Answer
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {(item.explanation || item.explanaton) && (
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs text-slate-600">
                <span className="font-semibold text-slate-800">Explanation: </span>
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
