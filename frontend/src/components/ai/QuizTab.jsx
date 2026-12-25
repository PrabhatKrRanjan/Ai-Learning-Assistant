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
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-slate-900">Your Quizzes</h3>
          <p className="text-xs text-slate-500">{quizzes.length} quiz{quizzes.length === 1 ? '' : 'zes'} available</p>
        </div>
        <button
          onClick={() => setIsGenerateOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-linear-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white text-sm font-semibold rounded-xl shadow-lg shadow-emerald-500/25 transition-all"
        >
          <Sparkles className="w-4 h-4" />
          Generate Quiz
        </button>
      </div>

      {quizzes.length === 0 ? (
        <EmptyState
          icon={BrainCircuit}
          title="No quizzes yet"
          description="Generate a multiple-choice quiz from this document to test your understanding."
          actionLabel="Generate Quiz"
          onAction={() => setIsGenerateOpen(true)}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {quizzes.map((quiz) => {
            const isCompleted = Boolean(quiz.completedAt);
            return (
              <div
                key={quiz._id}
                className="bg-white/80 backdrop-blur-xl border border-slate-200/60 rounded-2xl shadow-lg shadow-slate-200/40 p-5 flex flex-col hover:shadow-xl transition-all"
              >
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-linear-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-white shadow-md shadow-emerald-500/20 shrink-0">
                      <BrainCircuit className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-sm font-semibold text-slate-900 truncate">{quiz.title}</h4>
                      <p className="text-xs text-slate-500">Created {moment(quiz.createdAt).fromNow()}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setDeleteTarget(quiz)}
                    className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors shrink-0"
                    aria-label={`Delete ${quiz.title}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 mb-4">
                  <span className="px-2.5 py-1 rounded-full bg-slate-100 font-medium">
                    {quiz.totalQuestions || quiz.questions?.length || 0} Questions
                  </span>
                  {quiz.chapterTitle && (
                    <span className="px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 font-medium truncate max-w-[200px]">
                      Ch. {(quiz.chapterIndex ?? 0) + 1}: {quiz.chapterTitle}
                    </span>
                  )}
                  {isCompleted ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-semibold">
                      <Award className="w-3.5 h-3.5" />
                      Score: {quiz.score}%
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 font-semibold">
                      Not Attempted
                    </span>
                  )}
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

      {/* Generate Modal */}
      <Modal isOpen={isGenerateOpen} onClose={() => !generating && setIsGenerateOpen(false)} title="Generate Quiz" maxWidth="max-w-md">
        <form onSubmit={handleGenerate} className="space-y-5">
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wide">
              Quiz Title (optional)
            </label>
            <input
              type="text"
              value={quizTitle}
              onChange={(e) => setQuizTitle(e.target.value)}
              placeholder={`${documentTitle || 'Document'} - Quiz`}
              className="w-full h-11 px-4 border-2 border-slate-200 rounded-xl bg-slate-50/50 text-slate-900 text-sm font-medium focus:outline-none focus:border-emerald-500 focus:bg-white transition-all"
            />
          </div>
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wide">
              Number of Questions
            </label>
            <input
              type="number"
              min={1}
              max={20}
              value={numQuestions}
              onChange={(e) => setNumQuestions(e.target.value)}
              className="w-full h-11 px-4 border-2 border-slate-200 rounded-xl bg-slate-50/50 text-slate-900 text-sm font-medium focus:outline-none focus:border-emerald-500 focus:bg-white transition-all"
            />
          </div>
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wide">
              Difficulty
            </label>
            <div className="grid grid-cols-4 gap-2">
              {['mixed', 'easy', 'medium', 'hard'].map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => setDifficulty(level)}
                  className={`py-2 text-xs font-semibold rounded-xl border capitalize transition-all ${
                    difficulty === level
                      ? 'bg-emerald-50 border-emerald-500 text-emerald-700'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-white'
                  }`}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setIsGenerateOpen(false)}
              disabled={generating}
              className="px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={generating}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-linear-to-r from-emerald-500 to-teal-500 text-white text-sm font-semibold rounded-xl shadow-lg shadow-emerald-500/25 disabled:opacity-50"
            >
              {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {generating ? 'Generating...' : 'Generate'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Modal */}
      <Modal isOpen={Boolean(deleteTarget)} onClose={() => !deleting && setDeleteTarget(null)} title="Delete Quiz" maxWidth="max-w-md">
        <p className="text-sm text-slate-600 mb-6">
          Are you sure you want to delete <span className="font-semibold text-slate-900">{deleteTarget?.title}</span>?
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
            onClick={handleDelete}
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

export default QuizTab;
