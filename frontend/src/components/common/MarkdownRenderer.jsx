import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism';

const MarkdownRenderer = ({ content }) => {
  return (
    <div className="text-sm text-slate-700 leading-relaxed space-y-3">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ ...props }) => <h1 className="text-xl font-bold text-slate-900 mt-4 mb-2" {...props} />,
          h2: ({ ...props }) => <h2 className="text-lg font-semibold text-slate-900 mt-4 mb-2" {...props} />,
          h3: ({ ...props }) => <h3 className="text-base font-semibold text-slate-900 mt-3 mb-1.5" {...props} />,
          p: ({ ...props }) => <p className="text-slate-700 leading-relaxed" {...props} />,
          ul: ({ ...props }) => <ul className="list-disc list-inside space-y-1 text-slate-700 pl-2" {...props} />,
          ol: ({ ...props }) => <ol className="list-decimal list-inside space-y-1 text-slate-700 pl-2" {...props} />,
          li: ({ ...props }) => <li className="text-slate-700" {...props} />,
          strong: ({ ...props }) => <strong className="font-semibold text-slate-900" {...props} />,
          blockquote: ({ ...props }) => (
            <blockquote className="border-l-4 border-emerald-400 bg-emerald-50/50 pl-4 py-2 rounded-r-lg italic text-slate-700" {...props} />
          ),
          code: ({ className, children, ...props }) => {
            const match = /language-(\w+)/.exec(className || '');
            const isInline = !match && !String(children).includes('\n');
            if (!isInline) {
              return (
                <SyntaxHighlighter
                  style={oneDark}
                  language={match ? match[1] : 'text'}
                  PreTag="div"
                  customStyle={{ borderRadius: '0.75rem', fontSize: '0.8rem', margin: '0.5rem 0' }}
                  {...props}
                >
                  {String(children).replace(/\n$/, '')}
                </SyntaxHighlighter>
              );
            }
            return (
              <code className="px-1.5 py-0.5 rounded-md bg-slate-100 text-emerald-700 text-xs font-mono" {...props}>
                {children}
              </code>
            );
          },
          a: ({ ...props }) => (
            <a className="text-emerald-600 hover:text-emerald-700 underline font-medium" target="_blank" rel="noreferrer" {...props} />
          ),
        }}
      >
        {content || ''}
      </ReactMarkdown>
    </div>
  );
};

export default MarkdownRenderer;
