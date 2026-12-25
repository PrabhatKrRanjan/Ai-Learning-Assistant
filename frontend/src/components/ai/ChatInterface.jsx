import React, { useState, useEffect, useRef } from 'react';
import aiService from '../../services/aiService';
import MarkdownRenderer from '../common/MarkdownRenderer';
import Spinner from '../common/Spinner';
import toast from 'react-hot-toast';
import { Send, MessageSquare, Sparkles, User, Loader2 } from 'lucide-react';

const ChatInterface = ({ documentId }) => {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [sending, setSending] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const res = await aiService.getChatHistory(documentId);
        setMessages(res.data || []);
      } catch (error) {
        console.error(error);
      } finally {
        setLoadingHistory(false);
      }
    };
    fetchHistory();
  }, [documentId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const handleSend = async (e) => {
    e.preventDefault();
    const question = input.trim();
    if (!question || sending) return;

    const tempUserMsg = { role: 'user', content: question, timestamp: new Date().toISOString() };
    setMessages((prev) => [...prev, tempUserMsg]);
    setInput('');
    setSending(true);

    try {
      const res = await aiService.chat(documentId, question);
      const assistantMsg = {
        role: 'assistant',
        content: res.data?.answer || 'No response generated.',
        timestamp: new Date().toISOString(),
        relevantChunks: res.data?.relevantChunks || [],
        relevantPages: res.data?.relevantPages || [],
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (error) {
      toast.error(error.error || error.message || 'Failed to get AI response.');
      setMessages((prev) => prev.filter((m) => m !== tempUserMsg));
      setInput(question);
    } finally {
      setSending(false);
    }
  };

  if (loadingHistory) return <Spinner />;

  return (
    <div className="flex flex-col h-[560px] bg-white/80 backdrop-blur-xl border border-slate-200/60 rounded-2xl shadow-xl shadow-slate-200/40 overflow-hidden">
      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-6 space-y-4">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-6">
            <div className="w-14 h-14 rounded-2xl bg-linear-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-white shadow-lg shadow-emerald-500/25 mb-4">
              <MessageSquare className="w-7 h-7" />
            </div>
            <h3 className="text-base font-semibold text-slate-900 mb-1">Start a conversation</h3>
            <p className="text-sm text-slate-500 max-w-sm">
              Ask any question about this document and the AI will answer using the most relevant sections.
            </p>
          </div>
        ) : (
          messages.map((msg, idx) => {
            const isUser = msg.role === 'user';
            return (
              <div key={idx} className={`flex items-start gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}>
                {!isUser && (
                  <div className="w-8 h-8 rounded-xl bg-linear-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-white shrink-0 shadow-sm">
                    <Sparkles className="w-4 h-4" />
                  </div>
                )}
                <div
                  className={`max-w-[80%] rounded-2xl px-4 py-3 ${
                    isUser
                      ? 'bg-linear-to-r from-emerald-500 to-teal-500 text-white shadow-md shadow-emerald-500/20'
                      : 'bg-slate-50 border border-slate-200/80 text-slate-800'
                  }`}
                >
                  {isUser ? (
                    <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                  ) : (
                    <>
                      <MarkdownRenderer content={msg.content} />
                      {msg.relevantPages?.length > 0 && (
                        <div className="mt-2.5 pt-2 border-t border-slate-200/70 flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                            Sources:
                          </span>
                          {msg.relevantPages.map((page) => (
                            <span
                              key={page}
                              className="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200"
                            >
                              Page {page}
                            </span>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
                {isUser && (
                  <div className="w-8 h-8 rounded-xl bg-slate-200 flex items-center justify-center text-slate-600 shrink-0">
                    <User className="w-4 h-4" />
                  </div>
                )}
              </div>
            );
          })
        )}

        {sending && (
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-xl bg-linear-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-white shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="bg-slate-50 border border-slate-200/80 rounded-2xl px-4 py-3 flex items-center gap-2 text-sm text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin text-emerald-500" />
              Thinking...
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <form onSubmit={handleSend} className="p-4 border-t border-slate-200/60 bg-white/90">
        <div className="flex items-center gap-3">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a question about this document..."
            className="flex-1 h-12 px-4 border-2 border-slate-200 rounded-xl bg-slate-50/50 text-slate-900 placeholder-slate-400 text-sm font-medium focus:outline-none focus:border-emerald-500 focus:bg-white transition-all"
            disabled={sending}
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="h-12 px-5 inline-flex items-center gap-2 bg-linear-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white text-sm font-semibold rounded-xl shadow-lg shadow-emerald-500/25 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </div>
      </form>
    </div>
  );
};

export default ChatInterface;
