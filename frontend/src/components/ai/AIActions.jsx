import React, { useState } from 'react';
import aiService from '../../services/aiService';
import MarkdownRenderer from '../common/MarkdownRenderer';
import Modal from '../common/Modal';
import toast from 'react-hot-toast';
import { Sparkles, BookOpen, Lightbulb, Loader2 } from 'lucide-react';

const AIActions = ({ documentId }) => {
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [concept, setConcept] = useState('');
  const [explainLoading, setExplainLoading] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalTitle, setModalTitle] = useState('');
  const [modalContent, setModalContent] = useState('');

  const handleGenerateSummary = async () => {
    setSummaryLoading(true);
    try {
      const res = await aiService.generateSummary(documentId);
      setModalTitle('Document Summary');
      setModalContent(res.data?.summary || 'No summary generated.');
      setModalOpen(true);
      toast.success('Summary generated successfully!');
    } catch (error) {
      toast.error(error.error || error.message || 'Failed to generate summary.');
    } finally {
      setSummaryLoading(false);
    }
  };

  const handleExplainConcept = async (e) => {
    e.preventDefault();
    if (!concept.trim()) {
      toast.error('Please enter a concept to explain.');
      return;
    }
    setExplainLoading(true);
    try {
      const res = await aiService.explainConcept(documentId, concept.trim());
      setModalTitle(`Explanation: ${concept.trim()}`);
      setModalContent(res.data?.explanation || 'No explanation generated.');
      setModalOpen(true);
      toast.success('Explanation generated!');
    } catch (error) {
      toast.error(error.error || error.message || 'Failed to explain concept.');
    } finally {
      setExplainLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white/80 backdrop-blur-xl border border-slate-200/60 rounded-2xl shadow-xl shadow-slate-200/40 p-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-11 h-11 rounded-xl bg-linear-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-white shadow-lg shadow-emerald-500/25">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-slate-900">AI Assistant</h3>
            <p className="text-xs text-slate-500">Powered by Google Gemini</p>
          </div>
        </div>

        <div className="space-y-5">
          {/* Generate Summary */}
          <div className="p-5 rounded-2xl bg-slate-50/70 border border-slate-200/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                <BookOpen className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-slate-900">Generate Summary</h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Get a concise, structured summary highlighting the main ideas and key takeaways.
                </p>
              </div>
            </div>
            <button
              onClick={handleGenerateSummary}
              disabled={summaryLoading}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-linear-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white text-sm font-semibold rounded-xl shadow-lg shadow-emerald-500/25 disabled:opacity-50 transition-all whitespace-nowrap"
            >
              {summaryLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Summarizing...
                </>
              ) : (
                'Summarize'
              )}
            </button>
          </div>

          {/* Explain a Concept */}
          <form onSubmit={handleExplainConcept} className="p-5 rounded-2xl bg-slate-50/70 border border-slate-200/60 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                <Lightbulb className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-slate-900">Explain a Concept</h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Enter any topic or term from this document for a clear explanation with examples.
                </p>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={concept}
                onChange={(e) => setConcept(e.target.value)}
                placeholder="e.g., Virtual Memory, Deadlock, Normalization..."
                className="flex-1 h-11 px-4 border-2 border-slate-200 rounded-xl bg-white text-slate-900 placeholder-slate-400 text-sm font-medium focus:outline-none focus:border-emerald-500 transition-all"
              />
              <button
                type="submit"
                disabled={explainLoading || !concept.trim()}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-linear-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white text-sm font-semibold rounded-xl shadow-lg shadow-emerald-500/25 disabled:opacity-50 transition-all whitespace-nowrap"
              >
                {explainLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Explaining...
                  </>
                ) : (
                  'Explain'
                )}
              </button>
            </div>
          </form>
        </div>
      </div>

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={modalTitle} maxWidth="max-w-2xl">
        <div className="prose prose-slate max-w-none">
          <MarkdownRenderer content={modalContent} />
        </div>
      </Modal>
    </div>
  );
};

export default AIActions;
