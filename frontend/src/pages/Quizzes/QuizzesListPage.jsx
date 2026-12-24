import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import quizService from '../../services/quizService';
import Spinner from '../../components/common/Spinner';
import Modal from '../../components/common/Modal';
import PageHeader from '../../components/common/PageHeader';
import EmptyState from '../../components/common/EmptyState';
import toast from 'react-hot-toast';
import moment from 'moment';
import {
  BrainCircuit,
  Play,
  BarChart3,
  Trash2,
  Award,
  Clock,
  FileText,
  Loader2,
} from 'lucide-react';

const QuizzesListPage = () => {
  const [quizzes, setQuizzes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all'); // 'all' | 'completed' | 'pending'
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchQuizzes = async () => {
      try {
        const res = await quizService.getAllQuizzes();
        setQuizzes(res.data || []);
      } catch (error) {
        toast.error(error.error || error.message || 'Failed to fetch quizzes.');
      } finally {
        setLoading(false);
      }
    };
    fetchQuizzes();
  }, []);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await quizService.deleteQuiz(deleteTarget._id);
      toast.success('Quiz deleted successfully.');
      setQuizzes((prev) => prev.filter((q) => q._id !== deleteTarget._id));
      setDeleteTarget(null);
    } catch (error) {
      toast.error(error.error || error.message || 'Failed to delete quiz.');
    } finally {
      setDeleting(false);
    }
  };

  const completedCount = quizzes.filter((q) => Boolean(q.completedAt)).length;
  const pendingCount = quizzes.length - completedCount;

  const filteredQuizzes = quizzes.filter((q) => {
    if (filter === 'completed') return Boolean(q.completedAt);
    if (filter === 'pending') return !q.completedAt;
    return true;
  });

  const filterTabs = [
    { id: 'all', label: `All (${quizzes.length})` },
    { id: 'completed', label: `Completed (${completedCount})` },
    { id: 'pending', label: `Pending (${pendingCount})` },
  ];

  return (
    <div className="max-w-7xl mx-auto">
      <PageHeader
        title="Quizzes"
        subtitle="Take pending quizzes and review results across all your documents"
      />

      {!loading && quizzes.length > 0 && (
        <div className="flex items-center gap-2 mb-6">
          {filterTabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              className={`px-4 py-2 text-xs font-semibold rounded-xl transition-all duration-200 ${
                filter === tab.id
                  ? 'bg-linear-to-r from-emerald-500 to-teal-500 text-white shadow-md shadow-emerald-500/20'
                  : 'bg-white/80 border border-slate-200/60 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <Spinner />
      ) : quizzes.length === 0 ? (
        <EmptyState
          icon={BrainCircuit}
          title="No quizzes yet"
          description="Open any uploaded document and generate an AI quiz to test your knowledge."
          actionLabel="Browse Documents"
          onAction={() => navigate('/documents')}
        />
      ) : filteredQuizzes.length === 0 ? (
        <EmptyState
          icon={BrainCircuit}
          title={`No ${filter} quizzes`}
          description={
            filter === 'completed'
              ? 'You have not completed any quizzes yet. Start a pending quiz to see results here.'
              : 'All your quizzes have been completed! Generate a new quiz from any document.'
          }
          actionLabel="View All Quizzes"
          onAction={() => setFilter('all')}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredQuizzes.map((quiz) => {
            const isCompleted = Boolean(quiz.completedAt);
            const docTitle = quiz.documentId?.title || 'Untitled Document';
            const docId = quiz.documentId?._id || quiz.documentId;
            const totalQuestions = quiz.totalQuestions || quiz.questions?.length || 0;
            const score = quiz.score ?? 0;

            return (
              <div
                key={quiz._id}
                className="group bg-white/80 backdrop-blur-xl border border-slate-200/60 rounded-2xl shadow-xl shadow-slate-200/50 p-6 flex flex-col hover:shadow-2xl hover:shadow-slate-300/50 transition-all duration-300 hover:-translate-y-1"
              >
                <div className="flex items-start justify-between gap-3 mb-4">
                  <div className="w-12 h-12 rounded-xl bg-linear-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-white shadow-lg shadow-emerald-500/20 shrink-0">
                    <BrainCircuit className="w-6 h-6" />
                  </div>
                  <div className="flex items-center gap-2">
                    {isCompleted ? (
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-full border ${
                          score >= 70
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : score >= 40
                              ? 'bg-amber-50 text-amber-700 border-amber-200'
                              : 'bg-red-50 text-red-700 border-red-200'
                        }`}
                      >
                        <Award className="w-3.5 h-3.5" />
                        {score}%
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                        Pending
                      </span>
                    )}
                    <button
                      onClick={() => setDeleteTarget(quiz)}
                      className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                      aria-label={`Delete ${quiz.title}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <h3 className="text-base font-semibold text-slate-900 line-clamp-2 mb-1">
                  {quiz.title}
                </h3>

                <Link
                  to={docId ? `/documents/${docId}` : '/documents'}
                  className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-emerald-600 transition-colors mb-4 truncate"
                >
                  <FileText className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{docTitle}</span>
                </Link>

                <div className="flex items-center justify-between text-xs text-slate-500 mb-5">
                  <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 font-medium">
                    {totalQuestions} Questions
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    {moment(isCompleted ? quiz.completedAt : quiz.createdAt).fromNow()}
                  </span>
                </div>

                {isCompleted ? (
                  <Link
                    to={`/quizzes/${quiz._id}/results`}
                    className="mt-auto inline-flex items-center justify-center gap-2 w-full py-2.5 bg-slate-100 hover:bg-emerald-50 hover:text-emerald-700 text-slate-700 text-sm font-semibold rounded-xl transition-colors"
                  >
                    <BarChart3 className="w-4 h-4" />
                    View Results
                  </Link>
                ) : (
                  <Link
                    to={`/quizzes/${quiz._id}`}
                    className="mt-auto inline-flex items-center justify-center gap-2 w-full py-2.5 bg-linear-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white text-sm font-semibold rounded-xl shadow-md shadow-emerald-500/20 transition-all"
                  >
                    <Play className="w-4 h-4" />
                    Start Quiz
                  </Link>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Delete Quiz"
        maxWidth="max-w-md"
      >
        <p className="text-sm text-slate-600 mb-6">
          Are you sure you want to delete{' '}
          <span className="font-semibold text-slate-900">{deleteTarget?.title}</span>?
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

export default QuizzesListPage;
