let mermaidPromise = null;

/**
 * Lazy-load Mermaid once and configure it strictly (XSS-safe + spacious emerald/teal theme).
 */
export const loadMermaid = async () => {
  if (!mermaidPromise) {
    mermaidPromise = import('mermaid').then((mod) => {
      const m = mod.default;
      m.initialize({
        startOnLoad: false,
        securityLevel: 'strict',
        theme: 'base',
        fontFamily: 'Urbanist, sans-serif',
        themeVariables: {
          primaryColor: '#ecfdf5',
          primaryTextColor: '#0f172a',
          primaryBorderColor: '#10b981',
          lineColor: '#0f766e',
          secondaryColor: '#f0fdfa',
          tertiaryColor: '#f8fafc',
          clusterBkg: '#f8fafc',
          clusterBorder: '#cbd5e1',
          edgeLabelBackground: '#ffffff',
        },
        flowchart: {
          curve: 'basis',
          nodeSpacing: 45,
          rankSpacing: 55,
          padding: 18,
          diagramPadding: 14,
          wrappingWidth: 220,
          subGraphTitleMargin: { top: 8, bottom: 10 },
          htmlLabels: false,
        },
      });
      return m;
    });
  }
  return mermaidPromise;
};

/**
 * Sanitize common LLM Mermaid formatting mistakes before parsing:
 * - strip accidental code fences and inline HTML tags
 * - auto-quote unquoted flowchart node labels, decision labels, edge labels, and subgraph titles
 */
export const sanitizeMermaidCode = (raw) => {
  if (!raw || typeof raw !== 'string') return '';

  let cleaned = raw
    .replace(/^```(?:mermaid)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/?[a-z][^>]*>/gi, '')
    .trim();

  if (/^\s*(flowchart|graph)\b/i.test(cleaned)) {
    const quoteLabel = (rawLabel) => `"${rawLabel.replace(/"/g, "'").trim()}"`;

    // Quote subgraph bracket titles: subgraph id[Title] -> subgraph id["Title"]
    cleaned = cleaned.replace(
      /^(\s*subgraph\s+[A-Za-z0-9_-]+\s*)\[([^"\]\n]+)\]/gim,
      (_match, prefix, title) => `${prefix}[${quoteLabel(title)}]`
    );

    // Quote rectangular node labels (preserving cylinder [(...)], subroutine [[...]], and parallelogram shapes)
    cleaned = cleaned.replace(
      /(\b[A-Za-z0-9_-]+)\[([^"\]\n]+)\]/g,
      (match, id, label) => {
        const trimmed = label.trim();
        if (!trimmed || /^[[\]/\\]/.test(trimmed)) return match;
        if (trimmed.startsWith('(') && trimmed.endsWith(')')) {
          return `${id}[(${quoteLabel(trimmed.slice(1, -1))})]`;
        }
        return `${id}[${quoteLabel(trimmed)}]`;
      }
    );

    // Quote decision diamond labels: D{Condition?} -> D{"Condition?"}
    cleaned = cleaned.replace(
      /(\b[A-Za-z0-9_-]+)\{([^"}\n]+)\}/g,
      (_match, id, label) => `${id}{${quoteLabel(label)}}`
    );

    // Quote edge labels after arrows only (never match across newlines or stray pipes)
    cleaned = cleaned.replace(
      /(-->|---|-\.->|==>)\|([^"|\n]+)\|/g,
      (_match, arrow, label) => `${arrow}|${quoteLabel(label)}|`
    );

    // Deduplicate identical flowchart edges (LLMs often re-list subgraph edges at the bottom)
    const seenEdges = new Set();
    const edgeWithLabelOrBare =
      /^\s*([A-Za-z0-9_-]+)(?:\[[^\]]*\]|\{[^}]*\}|\([^)]*\))?\s*(-->|---|-\.->|==>)\s*(?:\|"([^"]*)"\|\s*)?([A-Za-z0-9_-]+)(?:\[[^\]]*\]|\{[^}]*\}|\([^)]*\))?\s*$/;
    const pureEdgeLine =
      /^\s*([A-Za-z0-9_-]+)\s*(-->|---|-\.->|==>)\s*(?:\|"([^"]*)"\|\s*)?([A-Za-z0-9_-]+)\s*$/;

    cleaned = cleaned
      .split('\n')
      .filter((line) => {
        const fullMatch = line.match(edgeWithLabelOrBare);
        if (!fullMatch) return true;
        const [, src, arrow, label = '', dst] = fullMatch;
        const key = `${src}|${arrow}|${label.trim()}|${dst}`;
        if (seenEdges.has(key) && pureEdgeLine.test(line)) {
          return false;
        }
        seenEdges.add(key);
        return true;
      })
      .join('\n');
  }

  return cleaned;
};

/**
 * Strip accidental leading numbering (e.g., "1. ", "2) ") from AI walkthrough steps
 * so <ol> lists never display double numbers like "1. 1. ...".
 */
export const normalizeWalkthrough = (steps) =>
  Array.isArray(steps)
    ? steps.map((step) => String(step || '').replace(/^\s*\d+[.)]\s*/, '').trim()).filter(Boolean)
    : [];
