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
    <div className="space-y-4">
      <div className="bg-(--bg-surface) border border-(--border-hairline) rounded-2xl p-5 sm:p-6">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-lg bg-(--accent-soft) border border-(--accent-border) flex items-center justify-center text-(--accent)">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display text-lg font-semibold text-(--text-primary)">AI Actions</h3>
            <p className="text-xs text-(--text-muted)">Powered by Google Gemini</p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="p-4 sm:p-5 rounded-xl bg-(--bg-app) border border-(--border-hairline) flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-(--bg-surface) border border-(--border-hairline) text-(--text-secondary) flex items-center justify-center shrink-0">
                <BookOpen className="w-4.5 h-4.5" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-(--text-primary)">Generate Summary</h4>
                <p className="text-xs text-(--text-secondary) mt-0.5">
                  Get a concise, structured overview highlighting the main ideas and key takeaways.
                </p>
              </div>
            </div>
            <button
              onClick={handleGenerateSummary}
              disabled={summaryLoading}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-(--accent) hover:bg-(--accent-hover) text-white text-sm font-semibold rounded-lg disabled:opacity-50 transition-colors whitespace-nowrap"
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

          <form
            onSubmit={handleExplainConcept}
            className="p-4 sm:p-5 rounded-xl bg-(--bg-app) border border-(--border-hairline) space-y-3.5"
          >
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-(--bg-surface) border border-(--border-hairline) text-(--text-secondary) flex items-center justify-center shrink-0">
                <Lightbulb className="w-4.5 h-4.5" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-(--text-primary)">Explain a Concept</h4>
                <p className="text-xs text-(--text-secondary) mt-0.5">
                  Enter any topic or term for a clear explanation with concrete examples.
                </p>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={concept}
                onChange={(e) => setConcept(e.target.value)}
                placeholder="e.g., Virtual Memory, Deadlock, Normalization..."
                className="flex-1 h-11 px-3.5 border border-(--border-strong) rounded-lg bg-(--bg-surface) text-(--text-primary) placeholder:text-(--text-muted) text-sm focus:outline-none focus:border-(--accent) focus:ring-3 focus:ring-(--accent)/15 transition-all"
              />
              <button
                type="submit"
                disabled={explainLoading || !concept.trim()}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-(--accent) hover:bg-(--accent-hover) text-white text-sm font-semibold rounded-lg disabled:opacity-50 transition-colors whitespace-nowrap"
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
        <MarkdownRenderer content={modalContent} />
      </Modal>
    </div>
  );
};

export default AIActions;
