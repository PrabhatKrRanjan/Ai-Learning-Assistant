import React, { useEffect, useId, useState } from 'react';
import Modal from '../common/Modal';
import { useTheme } from '../../context/ThemeContext';
import { loadMermaid, normalizeWalkthrough, sanitizeMermaidCode } from '../../utils/mermaidHelper';
import toast from 'react-hot-toast';
import {
  AlertTriangle,
  Code2,
  Copy,
  Download,
  ListOrdered,
  Loader2,
  Maximize2,
  RefreshCw,
} from 'lucide-react';

const DIAGRAM_LABELS = {
  flowchart: 'Flowchart',
  sequenceDiagram: 'Sequence',
  mindmap: 'Mind Map',
  'stateDiagram-v2': 'State Flow',
  classDiagram: 'Class Diagram',
  erDiagram: 'ER Diagram',
};

const MermaidDiagram = ({
  title,
  diagramType = 'flowchart',
  caption,
  walkthrough = [],
  code,
  diagramKey,
  onRegenerate,
}) => {
  const { theme } = useTheme();
  const reactId = useId().replace(/:/g, '');
  const [svg, setSvg] = useState('');
  const [loading, setLoading] = useState(true);
  const [parseError, setParseError] = useState('');
  const [showSource, setShowSource] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);

  const sanitized = sanitizeMermaidCode(code);
  const walkthroughSteps = normalizeWalkthrough(walkthrough);

  useEffect(() => {
    let cancelled = false;

    const renderDiagram = async () => {
      if (!sanitized) {
        if (!cancelled) {
          setSvg('');
          setParseError('Diagram code is empty.');
          setLoading(false);
        }
        return;
      }

      setLoading(true);
      setParseError('');

      try {
        const mermaid = await loadMermaid(theme);
        await mermaid.parse(sanitized);
        const renderId = `mmd-${reactId}-${theme}-${Date.now()}`;
        const result = await mermaid.render(renderId, sanitized);
        if (!cancelled) {
          setSvg(result.svg);
          setLoading(false);
        }
      } catch (err) {
        const stray = document.querySelector(`[id^="d${`mmd-${reactId}`}"]`);
        stray?.remove();
        if (!cancelled) {
          setSvg('');
          setParseError(err?.message || 'Unable to render this diagram syntax.');
          setLoading(false);
        }
      }
    };

    renderDiagram();
    return () => {
      cancelled = true;
    };
  }, [sanitized, reactId, theme]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(sanitized);
      toast.success('Mermaid code copied!');
    } catch {
      toast.error('Could not copy diagram code.');
    }
  };

  const handleDownloadSvg = () => {
    if (!svg) return;
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const slug = (title || 'diagram').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    link.href = url;
    link.download = `${slug}.svg`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="print-avoid-break bg-(--bg-app) border border-(--border-hairline) rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="px-4 py-2.5 border-b border-(--border-hairline) bg-(--bg-subtle)/70 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-mono text-[10px] font-medium uppercase px-2 py-0.5 rounded bg-(--bg-surface) border border-(--border-hairline) text-(--text-secondary) shrink-0">
            {DIAGRAM_LABELS[diagramType] || diagramType}
          </span>
          <h5 className="text-[13px] font-semibold text-(--text-primary) truncate">{title}</h5>
        </div>

        <div className="no-print flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => setShowSource((prev) => !prev)}
            className={`p-1.5 rounded-lg transition-colors ${
              showSource
                ? 'bg-(--accent-soft) text-(--accent-text)'
                : 'text-(--text-muted) hover:bg-(--bg-surface) hover:text-(--text-primary)'
            }`}
            title="Toggle Mermaid source"
            aria-label="Toggle Mermaid source"
          >
            <Code2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="p-1.5 rounded-lg text-(--text-muted) hover:bg-(--bg-surface) hover:text-(--text-primary) transition-colors"
            title="Copy Mermaid code"
            aria-label="Copy Mermaid code"
          >
            <Copy className="w-4 h-4" />
          </button>
          {svg && (
            <>
              <button
                type="button"
                onClick={handleDownloadSvg}
                className="p-1.5 rounded-lg text-(--text-muted) hover:bg-(--bg-surface) hover:text-(--text-primary) transition-colors"
                title="Download SVG"
                aria-label="Download SVG"
              >
                <Download className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setZoomOpen(true)}
                className="p-1.5 rounded-lg text-(--text-muted) hover:bg-(--bg-surface) hover:text-(--text-primary) transition-colors"
                title="Expand diagram"
                aria-label="Expand diagram"
              >
                <Maximize2 className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="p-3 sm:p-5 bg-(--bg-surface)">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-10 text-sm text-(--text-muted)">
            <Loader2 className="w-4 h-4 animate-spin text-(--accent)" />
            Rendering diagram...
          </div>
        ) : parseError ? (
          <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/25 space-y-3">
            <div className="flex items-start gap-2.5 text-sm text-amber-700 dark:text-amber-300">
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
              <div>
                <p className="font-semibold">Diagram syntax could not be rendered</p>
                <p className="text-xs opacity-90 mt-0.5">
                  The AI output had an invalid diagram line. You can inspect the source below or regenerate this chapter.
                </p>
              </div>
            </div>
            <div className="no-print flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowSource(true)}
                className="px-3 py-1.5 text-xs font-semibold bg-(--bg-surface) border border-amber-500/35 text-amber-700 dark:text-amber-300 rounded-lg hover:bg-amber-500/10"
              >
                View Source
              </button>
              {onRegenerate && (
                <button
                  type="button"
                  onClick={onRegenerate}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-amber-600 text-white rounded-lg hover:bg-amber-700"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Regenerate Chapter
                </button>
              )}
            </div>
          </div>
        ) : (
          <div
            data-diagram-key={diagramKey}
            className="w-full overflow-x-auto flex justify-center [&>svg]:max-w-full [&>svg]:h-auto"
            dangerouslySetInnerHTML={{ __html: svg }}
          />
        )}

        {showSource && (
          <pre className="no-print mt-4 p-3 rounded-xl bg-slate-950 text-slate-100 border border-(--border-hairline) text-xs font-mono overflow-x-auto leading-relaxed">
            <code>{sanitized}</code>
          </pre>
        )}

        {caption && (
          <p className="mt-3 pt-3 border-t border-(--border-hairline) text-xs text-(--text-muted) text-center font-medium">
            {caption}
          </p>
        )}

        {walkthroughSteps.length > 0 && (
          <div className="mt-4 p-4 rounded-xl bg-(--bg-subtle) border border-(--border-hairline)">
            <div className="flex items-center gap-1.5 font-mono text-[10.5px] font-medium uppercase tracking-wider text-(--text-muted) mb-2">
              <ListOrdered className="w-3.5 h-3.5 text-(--accent)" />
              How to read this diagram
            </div>
            <ol className="space-y-1.5 text-[12.5px] text-(--text-secondary) list-decimal list-inside leading-relaxed">
              {walkthroughSteps.map((step, idx) => (
                <li key={idx}>{step}</li>
              ))}
            </ol>
          </div>
        )}
      </div>

      {/* Expand / Zoom Modal */}
      <Modal
        isOpen={zoomOpen}
        onClose={() => setZoomOpen(false)}
        title={title}
        maxWidth="max-w-5xl"
      >
        <div
          className="w-full overflow-auto flex justify-start sm:justify-center p-1 sm:p-2 [&>svg]:max-w-none [&>svg]:min-w-[520px] sm:[&>svg]:min-w-[680px] [&>svg]:h-auto"
          dangerouslySetInnerHTML={{ __html: svg }}
        />
        {caption && (
          <p className="mt-4 text-xs text-(--text-muted) text-center font-medium">{caption}</p>
        )}
        {walkthroughSteps.length > 0 && (
          <div className="mt-4 p-4 rounded-xl bg-(--bg-subtle) border border-(--border-hairline)">
            <p className="font-mono text-[10.5px] font-medium uppercase tracking-wider text-(--text-muted) mb-2">
              How to read this diagram
            </p>
            <ol className="space-y-1.5 text-xs text-(--text-secondary) list-decimal list-inside leading-relaxed">
              {walkthroughSteps.map((step, idx) => (
                <li key={idx}>{step}</li>
              ))}
            </ol>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default MermaidDiagram;
