import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism';

const normalizeMarkdownTables = (md) => {
  if (!md || typeof md !== 'string') return '';
  const lines = md.split('\n');
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    const prev = lines[i - 1].trim();
    // Fix GFM separator rows with extra trailing empty pipes (e.g. "|---|---| |")
    if (/^\|[\s:|-]+\|$/.test(line) && /^\|.+\|$/.test(prev)) {
      const headerCols = prev.split('|').slice(1, -1).length;
      const sepCols = line.split('|').slice(1, -1);
      if (sepCols.length > headerCols && headerCols > 0) {
        const trimmed = sepCols.slice(0, headerCols).map((c) => c.trim() || '---');
        lines[i] = `|${trimmed.join('|')}|`;
      }
    }
  }
  return lines.join('\n');
};

const MarkdownRenderer = ({ content }) => {
  const normalizedContent = normalizeMarkdownTables(content);

  return (
    <div className="text-[14.5px] text-(--text-primary)/90 leading-relaxed space-y-3">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ ...props }) => (
            <h1 className="font-display text-xl sm:text-2xl font-semibold text-(--text-primary) mt-5 mb-2 tracking-tight" {...props} />
          ),
          h2: ({ ...props }) => (
            <h2 className="font-display text-lg sm:text-xl font-semibold text-(--text-primary) mt-5 mb-2 tracking-tight" {...props} />
          ),
          h3: ({ ...props }) => (
            <h3 className="text-[15px] font-semibold text-(--text-primary) mt-4 mb-1.5" {...props} />
          ),
          p: ({ ...props }) => (
            <p className="text-(--text-secondary) leading-[1.72]" {...props} />
          ),
          ul: ({ ...props }) => (
            <ul className="list-disc list-inside space-y-1.5 text-(--text-secondary) pl-1" {...props} />
          ),
          ol: ({ ...props }) => (
            <ol className="list-decimal list-inside space-y-1.5 text-(--text-secondary) pl-1" {...props} />
          ),
          li: ({ ...props }) => <li className="text-(--text-secondary) leading-relaxed" {...props} />,
          strong: ({ ...props }) => (
            <strong className="font-semibold text-(--text-primary)" {...props} />
          ),
          blockquote: ({ ...props }) => (
            <blockquote
              className="border-l-2 border-(--accent) bg-(--accent-soft) pl-4 py-2 pr-3 rounded-r-lg italic text-(--text-secondary)"
              {...props}
            />
          ),
          table: ({ ...props }) => (
            <div className="overflow-x-auto my-3 border border-(--border-hairline) rounded-lg">
              <table className="w-full text-left text-xs border-collapse" {...props} />
            </div>
          ),
          th: ({ ...props }) => (
            <th className="px-3 py-2 bg-(--bg-subtle) border-b border-(--border-hairline) font-semibold text-(--text-primary)" {...props} />
          ),
          td: ({ ...props }) => (
            <td className="px-3 py-2 border-b border-(--border-hairline) text-(--text-secondary)" {...props} />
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
                  customStyle={{
                    borderRadius: '0.625rem',
                    fontSize: '0.8rem',
                    margin: '0.75rem 0',
                    border: '1px solid var(--border-hairline)',
                  }}
                  {...props}
                >
                  {String(children).replace(/\n$/, '')}
                </SyntaxHighlighter>
              );
            }
            return (
              <code
                className="px-1.5 py-0.5 rounded-md bg-(--bg-subtle) border border-(--border-hairline) text-(--accent-text) text-[12.5px] font-mono"
                {...props}
              >
                {children}
              </code>
            );
          },
          a: ({ ...props }) => (
            <a
              className="text-(--accent-text) hover:underline font-medium"
              target="_blank"
              rel="noreferrer"
              {...props}
            />
          ),
        }}
      >
        {normalizedContent}
      </ReactMarkdown>
    </div>
  );
};

export default MarkdownRenderer;
