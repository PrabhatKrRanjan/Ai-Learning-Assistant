import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import documentService from '../../services/documentService';
import Spinner from '../../components/common/Spinner';
import PageHeader from '../../components/common/PageHeader';
import ChatInterface from '../../components/ai/ChatInterface';
import AIActions from '../../components/ai/AIActions';
import FlashcardTab from '../../components/ai/FlashcardTab';
import QuizTab from '../../components/ai/QuizTab';
import StudyNotesTab from '../../components/ai/StudyNotesTab';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  FileText,
  MessageSquare,
  Sparkles,
  BookOpen,
  BookMarked,
  BrainCircuit,
  ExternalLink,
  AlertCircle,
  Loader2,
} from 'lucide-react';

const TABS = [
  { id: 'content', label: 'Content', icon: FileText },
  { id: 'study-notes', label: 'Study Notes', icon: BookMarked },
  { id: 'chat', label: 'Chat', icon: MessageSquare },
  { id: 'ai-actions', label: 'AI Actions', icon: Sparkles },
  { id: 'flashcards', label: 'Flashcards', icon: BookOpen },
  { id: 'quizzes', label: 'Quizzes', icon: BrainCircuit },
];

const DocumentDetailPage = () => {
  const { id } = useParams();
  const [document, setDocument] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('content');

  useEffect(() => {
    const fetchDocument = async () => {
      try {
        const res = await documentService.getDocumentById(id);
        setDocument(res.data);
      } catch (error) {
        toast.error(error.error || error.message || 'Failed to load document.');
      } finally {
        setLoading(false);
      }
    };
    fetchDocument();
  }, [id]);

  if (loading) return <Spinner />;

  if (!document) {
    return (
      <div className="max-w-3xl mx-auto py-16 text-center">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-red-50 text-red-500 mb-4">
          <AlertCircle className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-semibold text-slate-900 mb-2">Document not found</h2>
        <p className="text-sm text-slate-500 mb-6">This document may have been deleted or you do not have access.</p>
        <Link
          to="/documents"
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-linear-to-r from-emerald-500 to-teal-500 text-white text-sm font-semibold rounded-xl shadow-lg shadow-emerald-500/25"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Documents
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto">
      <Link
        to="/documents"
        className="no-print inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-emerald-600 transition-colors mb-4"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Documents
      </Link>

      <div className="no-print">
        <PageHeader
          title={document.title}
          subtitle={
            document.numPages > 0
              ? `${document.fileName} • ${document.numPages} page${document.numPages === 1 ? '' : 's'}`
              : document.fileName
          }
        >
          {document.filePath && (
            <a
              href={document.filePath}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-xl transition-colors"
            >
              <ExternalLink className="w-4 h-4" />
              Open PDF
            </a>
          )}
        </PageHeader>
      </div>

      {document.status === 'processing' && (
        <div className="mb-6 p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-center gap-3 text-sm text-amber-800">
          <Loader2 className="w-5 h-5 animate-spin shrink-0" />
          <span>This document is still being processed. AI features will become available once it is ready.</span>
        </div>
      )}

      {document.status === 'failed' && (
        <div className="mb-6 p-4 rounded-2xl bg-red-50 border border-red-200 flex items-center gap-3 text-sm text-red-700">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>Text extraction failed for this PDF. Please delete it and upload a text-based PDF.</span>
        </div>
      )}

      {/* Tabs */}
      <div className="no-print flex items-center gap-2 overflow-x-auto pb-2 mb-6 border-b border-slate-200/80">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-xl whitespace-nowrap transition-all duration-200 ${
                isActive
                  ? 'bg-linear-to-r from-emerald-500 to-teal-500 text-white shadow-md shadow-emerald-500/25'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {activeTab === 'content' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="min-w-0 bg-white/80 backdrop-blur-xl border border-slate-200/60 rounded-2xl shadow-xl shadow-slate-200/40 overflow-hidden h-[600px] flex flex-col">
            <div className="px-5 py-3.5 border-b border-slate-200/60 bg-slate-50/70 flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-800">PDF Viewer</span>
              <span className="text-xs text-slate-500 truncate ml-2">{document.fileName}</span>
            </div>
            {document.filePath ? (
              <iframe
                src={document.filePath}
                title={document.title}
                className="w-full flex-1 bg-slate-100 border-0"
              />
            ) : (
              <div className="flex-1 flex items-center justify-center text-sm text-slate-500">
                PDF preview unavailable.
              </div>
            )}
          </div>

          <div className="min-w-0 bg-white/80 backdrop-blur-xl border border-slate-200/60 rounded-2xl shadow-xl shadow-slate-200/40 overflow-hidden h-[600px] flex flex-col">
            <div className="px-5 py-3.5 border-b border-slate-200/60 bg-slate-50/70 flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-800">Extracted Text</span>
              <span className="text-xs text-slate-500">{document.chunks?.length || 0} chunks</span>
            </div>
            <div className="flex-1 overflow-y-auto p-5">
              {document.extractedText ? (
                <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
                  {document.extractedText}
                </p>
              ) : (
                <p className="text-sm text-slate-500 text-center py-12">
                  No extracted text available yet.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'study-notes' && (
        <StudyNotesTab
          documentId={document._id}
          documentTitle={document.title}
          onSwitchTab={setActiveTab}
        />
      )}
      {activeTab === 'chat' && <ChatInterface documentId={document._id} />}
      {activeTab === 'ai-actions' && <AIActions documentId={document._id} />}
      {activeTab === 'flashcards' && <FlashcardTab documentId={document._id} />}
      {activeTab === 'quizzes' && <QuizTab documentId={document._id} documentTitle={document.title} />}
    </div>
  );
};

export default DocumentDetailPage;
