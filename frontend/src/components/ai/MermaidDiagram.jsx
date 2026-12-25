import React, { useEffect, useId, useState } from 'react';
import Modal from '../common/Modal';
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
        const mermaid = await loadMermaid();
        await mermaid.parse(sanitized);
        const renderId = `mmd-${reactId}-${Date.now()}`;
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
  }, [sanitized, reactId]);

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
    <div className="print-avoid-break bg-white border border-slate-200/80 rounded-2xl shadow-sm overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-200/60 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="px-2.5 py-0.5 text-[11px] font-semibold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
            {DIAGRAM_LABELS[diagramType] || diagramType}
          </span>
          <h5 className="text-sm font-semibold text-slate-900 truncate">{title}</h5>
        </div>

        <div className="no-print flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShowSource((prev) => !prev)}
            className={`p-1.5 rounded-lg text-xs transition-colors ${
              showSource
                ? 'bg-emerald-100 text-emerald-700'
                : 'text-slate-500 hover:bg-slate-200/70 hover:text-slate-800'
            }`}
            title="Toggle Mermaid source"
            aria-label="Toggle Mermaid source"
          >
            <Code2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 hover:text-slate-800 transition-colors"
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
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 hover:text-slate-800 transition-colors"
                title="Download SVG"
                aria-label="Download SVG"
              >
                <Download className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setZoomOpen(true)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 hover:text-slate-800 transition-colors"
                title="Expand diagram"
                aria-label="Expand diagram"
              >
                <Maximize2 className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Diagram Body */}
      <div className="p-5">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-emerald-500" />
            Rendering diagram...
          </div>
        ) : parseError ? (
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-3">
            <div className="flex items-start gap-2.5 text-sm text-amber-800">
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
              <div>
                <p className="font-semibold">Diagram syntax could not be rendered</p>
                <p className="text-xs text-amber-700 mt-0.5">
                  The AI output had an invalid diagram line. You can inspect the source below or regenerate this chapter.
                </p>
              </div>
            </div>
            <div className="no-print flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowSource(true)}
                className="px-3 py-1.5 text-xs font-semibold bg-white border border-amber-300 text-amber-800 rounded-lg hover:bg-amber-100/60"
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
          <pre className="no-print mt-4 p-3 rounded-xl bg-slate-900 text-slate-100 text-xs overflow-x-auto leading-relaxed">
            <code>{sanitized}</code>
          </pre>
        )}

        {caption && (
          <p className="mt-3 pt-3 border-t border-slate-100 text-xs text-slate-600 text-center font-medium">
            {caption}
          </p>
        )}

        {walkthroughSteps.length > 0 && (
          <div className="mt-4 p-4 rounded-xl bg-slate-50 border border-slate-200/70">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-2">
              <ListOrdered className="w-3.5 h-3.5 text-emerald-600" />
              How to read this diagram
            </div>
            <ol className="space-y-1.5 text-xs text-slate-700 list-decimal list-inside leading-relaxed">
              {walkthroughSteps.map((step, idx) => (
                <li key={idx}>{step}</li>
              ))}
            </ol>
          </div>
        )}
      </div>

      {/* Expand / Zoom Modal (portaled to body by Modal.jsx) */}
      <Modal
        isOpen={zoomOpen}
        onClose={() => setZoomOpen(false)}
        title={title}
        maxWidth="max-w-5xl"
      >
        <div
          className="w-full overflow-auto flex justify-center p-2 [&>svg]:max-w-none [&>svg]:min-w-[680px] [&>svg]:h-auto"
          dangerouslySetInnerHTML={{ __html: svg }}
        />
        {caption && <p className="mt-4 text-xs text-slate-600 text-center font-medium">{caption}</p>}
        {walkthroughSteps.length > 0 && (
          <div className="mt-4 p-4 rounded-xl bg-slate-50 border border-slate-200/70">
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-2">
              How to read this diagram
            </p>
            <ol className="space-y-1.5 text-xs text-slate-700 list-decimal list-inside leading-relaxed">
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
