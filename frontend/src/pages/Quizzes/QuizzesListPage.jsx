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
  const [filter, setFilter] = useState('all');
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
    <div className="max-w-6xl mx-auto">
      <PageHeader
        title="Quizzes"
        subtitle="Take pending quizzes and review results across your study library"
      />

      {!loading && quizzes.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 mb-5">
          {filterTabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                filter === tab.id
                  ? 'bg-(--accent-soft) border-(--accent-border) text-(--accent-text)'
                  : 'bg-(--bg-surface) border-(--border-hairline) text-(--text-secondary) hover:border-(--border-strong)'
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
          description="Open any study set in your library and generate an AI quiz to test your knowledge."
          actionLabel="Browse Library"
          onAction={() => navigate('/documents')}
        />
      ) : filteredQuizzes.length === 0 ? (
        <EmptyState
          icon={BrainCircuit}
          title={`No ${filter} quizzes`}
          description={
            filter === 'completed'
              ? 'You have not completed any quizzes yet. Start a pending quiz to see results here.'
              : 'All your quizzes have been completed! Generate a new quiz from any study set.'
          }
          actionLabel="View All Quizzes"
          onAction={() => setFilter('all')}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredQuizzes.map((quiz) => {
            const isCompleted = Boolean(quiz.completedAt);
            const docTitle = quiz.documentId?.title || 'Untitled Study Set';
            const docId = quiz.documentId?._id || quiz.documentId;
            const totalQuestions = quiz.totalQuestions || quiz.questions?.length || 0;
            const score = quiz.score ?? 0;

            return (
              <div
                key={quiz._id}
                className="group bg-(--bg-surface) border border-(--border-hairline) hover:border-(--border-strong) rounded-2xl p-5 flex flex-col transition-colors"
              >
                <div className="flex items-start justify-between gap-2 mb-4">
                  <div className="w-10 h-10 rounded-lg bg-(--bg-subtle) border border-(--border-hairline) flex items-center justify-center text-(--text-secondary) shrink-0">
                    <BrainCircuit className="w-5 h-5" />
                  </div>
                  <div className="flex items-center gap-1.5">
                    {isCompleted ? (
                      <span
                        className={`inline-flex items-center gap-1 font-mono px-2 py-0.5 text-[10.5px] font-semibold rounded border tabular-nums ${
                          score >= 70
                            ? 'bg-(--accent-soft) text-(--accent-text) border-(--accent-border)'
                            : score >= 40
                              ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25'
                              : 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/25'
                        }`}
                      >
                        <Award className="w-3 h-3" />
                        {score}%
                      </span>
                    ) : (
                      <span className="font-mono px-2 py-0.5 text-[10.5px] font-medium rounded border bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25">
                        Pending
                      </span>
                    )}
                    <button
                      onClick={() => setDeleteTarget(quiz)}
                      className="p-1.5 rounded-lg text-(--text-muted) hover:text-red-600 dark:hover:text-red-400 hover:bg-red-500/10 transition-colors"
                      aria-label={`Delete ${quiz.title}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <h3 className="font-display text-[17px] font-semibold text-(--text-primary) line-clamp-2 mb-1">
                  {quiz.title}
                </h3>

                <Link
                  to={docId ? `/documents/${docId}` : '/documents'}
                  className="inline-flex items-center gap-1.5 text-xs text-(--text-muted) hover:text-(--accent-text) transition-colors mb-4 truncate"
                >
                  <FileText className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{docTitle}</span>
                </Link>

                <div className="flex items-center justify-between text-xs text-(--text-muted) mb-4">
                  <span className="font-mono text-[10.5px] px-2 py-0.5 rounded bg-(--bg-subtle) border border-(--border-hairline) tabular-nums">
                    {totalQuestions} Qs
                  </span>
                  <span className="inline-flex items-center gap-1 whitespace-nowrap">
                    <Clock className="w-3.5 h-3.5" />
                    {moment(isCompleted ? quiz.completedAt : quiz.createdAt).fromNow()}
                  </span>
                </div>

                {isCompleted ? (
                  <Link
                    to={`/quizzes/${quiz._id}/results`}
                    className="mt-auto inline-flex items-center justify-center gap-2 w-full py-2 bg-(--bg-subtle) hover:bg-(--accent-soft) hover:text-(--accent-text) border border-(--border-hairline) text-(--text-primary) text-sm font-semibold rounded-lg transition-colors"
                  >
                    <BarChart3 className="w-4 h-4" />
                    View Results
                  </Link>
                ) : (
                  <Link
                    to={`/quizzes/${quiz._id}`}
                    className="mt-auto inline-flex items-center justify-center gap-2 w-full py-2 bg-(--accent) hover:bg-(--accent-hover) text-white text-sm font-semibold rounded-lg transition-colors"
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
        <p className="text-sm text-(--text-secondary) mb-6">
          Are you sure you want to delete{' '}
          <span className="font-semibold text-(--text-primary)">{deleteTarget?.title}</span>?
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
            onClick={handleConfirmDelete}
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

export default QuizzesListPage;
