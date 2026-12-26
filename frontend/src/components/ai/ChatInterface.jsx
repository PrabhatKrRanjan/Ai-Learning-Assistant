import React, { useState, useEffect, useRef } from 'react';
import aiService from '../../services/aiService';
import MarkdownRenderer from '../common/MarkdownRenderer';
import Spinner from '../common/Spinner';
import toast from 'react-hot-toast';
import { Send, MessageSquare, GraduationCap, User, Loader2 } from 'lucide-react';

const ChatInterface = ({ documentId, sourceType = 'pdf' }) => {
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
    <div className="flex flex-col h-[calc(100dvh-250px)] min-h-[420px] max-h-[600px] bg-(--bg-surface) border border-(--border-hairline) rounded-2xl overflow-hidden">
      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-3.5 sm:p-6 space-y-4">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-6">
            <div className="w-12 h-12 rounded-xl bg-(--accent-soft) border border-(--accent-border) flex items-center justify-center text-(--accent) mb-4">
              <MessageSquare className="w-6 h-6" />
            </div>
            <h3 className="font-display text-lg font-semibold text-(--text-primary) mb-1">
              Start a conversation
            </h3>
            <p className="text-sm text-(--text-secondary) max-w-sm">
              Ask any question about these notes and the AI will answer using the most relevant sections.
            </p>
          </div>
        ) : (
          messages.map((msg, idx) => {
            const isUser = msg.role === 'user';
            return (
              <div key={idx} className={`flex items-start gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}>
                {!isUser && (
                  <div className="w-8 h-8 rounded-lg bg-(--accent-soft) border border-(--accent-border) flex items-center justify-center text-(--accent) shrink-0">
                    <GraduationCap className="w-4 h-4" />
                  </div>
                )}
                <div
                  className={`max-w-[88%] sm:max-w-[80%] rounded-2xl px-3.5 sm:px-4 py-2.5 sm:py-3 ${
                    isUser
                      ? 'bg-(--accent) text-white'
                      : 'bg-(--bg-app) border border-(--border-hairline) text-(--text-primary)'
                  }`}
                >
                  {isUser ? (
                    <p className="text-sm whitespace-pre-wrap break-words">{msg.content}</p>
                  ) : (
                    <>
                      <MarkdownRenderer content={msg.content} />
                      {sourceType !== 'topic' && msg.relevantPages?.length > 0 && (
                        <div className="mt-2.5 pt-2 border-t border-(--border-hairline) flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-[10px] font-medium uppercase tracking-wide text-(--text-muted)">
                            Sources:
                          </span>
                          {msg.relevantPages.map((page) => (
                            <span
                              key={page}
                              className="font-mono px-2 py-0.5 text-[10px] font-medium rounded-md bg-(--accent-soft) text-(--accent-text) border border-(--accent-border)"
                            >
                              {sourceType === 'images' ? `Photo ${page}` : `Page ${page}`}
                            </span>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
                {isUser && (
                  <div className="w-8 h-8 rounded-lg bg-(--bg-subtle) border border-(--border-hairline) flex items-center justify-center text-(--text-secondary) shrink-0">
                    <User className="w-4 h-4" />
                  </div>
                )}
              </div>
            );
          })
        )}

        {sending && (
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-(--accent-soft) border border-(--accent-border) flex items-center justify-center text-(--accent) shrink-0">
              <GraduationCap className="w-4 h-4" />
            </div>
            <div className="bg-(--bg-app) border border-(--border-hairline) rounded-2xl px-4 py-3 flex items-center gap-2 text-sm text-(--text-muted)">
              <Loader2 className="w-4 h-4 animate-spin text-(--accent)" />
              Thinking...
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <form onSubmit={handleSend} className="p-3 sm:p-4 border-t border-(--border-hairline) bg-(--bg-surface)">
        <div className="flex items-center gap-2 sm:gap-2.5">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              sourceType === 'topic'
                ? 'Ask anything about this topic...'
                : 'Ask a question about these notes...'
            }
            className="flex-1 min-w-0 h-11 px-3.5 border border-(--border-strong) rounded-xl bg-(--bg-app) text-(--text-primary) placeholder:text-(--text-muted) text-[14px] focus:outline-none focus:border-(--accent) focus:ring-3 focus:ring-(--accent)/15 focus:bg-(--bg-surface) transition-all"
            disabled={sending}
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="h-11 px-4 shrink-0 inline-flex items-center gap-2 bg-(--accent) hover:bg-(--accent-hover) text-white text-sm font-semibold rounded-xl disabled:opacity-50 transition-colors"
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
