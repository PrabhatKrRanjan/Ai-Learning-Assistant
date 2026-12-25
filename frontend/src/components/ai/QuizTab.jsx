import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import quizService from '../../services/quizService';
import aiService from '../../services/aiService';
import Spinner from '../common/Spinner';
import Modal from '../common/Modal';
import EmptyState from '../common/EmptyState';
import toast from 'react-hot-toast';
import moment from 'moment';
import { BrainCircuit, Sparkles, Trash2, Play, BarChart3, Loader2, Award } from 'lucide-react';

const QuizTab = ({ documentId, documentTitle }) => {
  const [quizzes, setQuizzes] = useState([]);
  const [loading, setLoading] = useState(true);

  const [isGenerateOpen, setIsGenerateOpen] = useState(false);
  const [numQuestions, setNumQuestions] = useState(5);
  const [difficulty, setDifficulty] = useState('mixed');
  const [quizTitle, setQuizTitle] = useState('');
  const [generating, setGenerating] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchQuizzes = async () => {
    try {
      const res = await quizService.getQuizzesForDocument(documentId);
      setQuizzes(res.data || []);
    } catch (error) {
      toast.error(error.error || error.message || 'Failed to fetch quizzes.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchQuizzes();
  }, [documentId]);

  const handleGenerate = async (e) => {
    e.preventDefault();
    setGenerating(true);
    try {
      await aiService.generateQuiz(documentId, {
        numQuestions: Number(numQuestions),
        difficulty,
        title: quizTitle.trim() || `${documentTitle || 'Document'} - Quiz`,
      });
      toast.success('Quiz generated successfully!');
      setIsGenerateOpen(false);
      setQuizTitle('');
      await fetchQuizzes();
    } catch (error) {
      toast.error(error.error || error.message || 'Failed to generate quiz.');
    } finally {
      setGenerating(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await quizService.deleteQuiz(deleteTarget._id);
      toast.success('Quiz deleted.');
      setQuizzes((prev) => prev.filter((q) => q._id !== deleteTarget._id));
      setDeleteTarget(null);
    } catch (error) {
      toast.error(error.error || error.message || 'Failed to delete quiz.');
    } finally {
      setDeleting(false);
    }
  };

  if (loading) return <Spinner />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-lg font-semibold text-(--text-primary)">Quizzes</h3>
          <p className="text-xs text-(--text-muted) font-mono tabular-nums">
            {quizzes.length} quiz{quizzes.length === 1 ? '' : 'zes'} available
          </p>
        </div>
        <button
          onClick={() => setIsGenerateOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-(--accent) hover:bg-(--accent-hover) text-white text-sm font-semibold rounded-lg transition-colors"
        >
          <Sparkles className="w-4 h-4" />
          Generate Quiz
        </button>
      </div>

      {quizzes.length === 0 ? (
        <EmptyState
          icon={BrainCircuit}
          title="No quizzes yet"
          description="Generate a multiple-choice quiz from this study set to test your understanding."
          actionLabel="Generate Quiz"
          onAction={() => setIsGenerateOpen(true)}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {quizzes.map((quiz) => {
            const isCompleted = Boolean(quiz.completedAt);
            return (
              <div
                key={quiz._id}
                className="bg-(--bg-surface) border border-(--border-hairline) hover:border-(--border-strong) rounded-2xl p-5 flex flex-col transition-colors"
              >
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-(--bg-subtle) border border-(--border-hairline) flex items-center justify-center text-(--text-secondary) shrink-0">
                      <BrainCircuit className="w-4.5 h-4.5" />
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-sm font-semibold text-(--text-primary) truncate">
                        {quiz.title}
                      </h4>
                      <p className="text-xs text-(--text-muted)">
                        Created {moment(quiz.createdAt).fromNow()}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setDeleteTarget(quiz)}
                    className="p-1.5 rounded-lg text-(--text-muted) hover:text-red-600 dark:hover:text-red-400 hover:bg-red-500/10 transition-colors shrink-0"
                    aria-label={`Delete ${quiz.title}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs text-(--text-secondary) mb-4">
                  <span className="font-mono text-[10.5px] px-2 py-0.5 rounded bg-(--bg-subtle) border border-(--border-hairline) tabular-nums">
                    {quiz.totalQuestions || quiz.questions?.length || 0} Qs
                  </span>
                  {quiz.chapterTitle && (
                    <span className="font-mono text-[10.5px] px-2 py-0.5 rounded bg-(--bg-subtle) border border-(--border-hairline) truncate max-w-[200px]">
                      CH {(quiz.chapterIndex ?? 0) + 1}: {quiz.chapterTitle}
                    </span>
                  )}
                  {isCompleted ? (
                    <span className="inline-flex items-center gap-1 font-mono text-[10.5px] px-2 py-0.5 rounded bg-(--accent-soft) border border-(--accent-border) text-(--accent-text) font-semibold tabular-nums">
                      <Award className="w-3 h-3" />
                      {quiz.score}%
                    </span>
                  ) : (
                    <span className="font-mono text-[10.5px] px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/25 text-amber-700 dark:text-amber-300 font-medium">
                      Pending
                    </span>
                  )}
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
        isOpen={isGenerateOpen}
        onClose={() => !generating && setIsGenerateOpen(false)}
        title="Generate Quiz"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleGenerate} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-[13px] font-semibold text-(--text-primary)">
              Quiz title <span className="font-normal text-(--text-muted)">(optional)</span>
            </label>
            <input
              type="text"
              value={quizTitle}
              onChange={(e) => setQuizTitle(e.target.value)}
              placeholder={`${documentTitle || 'Document'} - Quiz`}
              className="w-full h-11 px-3.5 border border-(--border-strong) rounded-lg bg-(--bg-app) text-(--text-primary) text-sm focus:outline-none focus:border-(--accent) focus:ring-3 focus:ring-(--accent)/15 transition-all"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-[13px] font-semibold text-(--text-primary)">
              Number of questions
            </label>
            <input
              type="number"
              min={1}
              max={20}
              value={numQuestions}
              onChange={(e) => setNumQuestions(e.target.value)}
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

export default QuizTab;
