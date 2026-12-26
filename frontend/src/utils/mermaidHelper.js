let mermaidInstancePromise = null;

const getMermaidThemeVariables = (mode = 'light') => {
  if (mode === 'dark') {
    return {
      primaryColor: '#132038',
      primaryTextColor: '#f3f4f6',
      primaryBorderColor: '#3b82f6',
      lineColor: '#60a5fa',
      secondaryColor: '#111620',
      tertiaryColor: '#0b0e14',
      clusterBkg: '#111620',
      clusterBorder: '#2e3a4e',
      edgeLabelBackground: '#161d2b',
      textColor: '#f3f4f6',
    };
  }
  return {
    primaryColor: '#eef5f4',
    primaryTextColor: '#111827',
    primaryBorderColor: '#14534d',
    lineColor: '#14534d',
    secondaryColor: '#faf9f6',
    tertiaryColor: '#f3f2ee',
    clusterBkg: '#faf9f6',
    clusterBorder: '#d4d0c8',
    edgeLabelBackground: '#ffffff',
    textColor: '#111827',
  };
};

/**
 * Lazy-load Mermaid once and re-initialize theme cleanly for Light / Dark / Print modes.
 */
export const loadMermaid = async (mode = 'light') => {
  if (!mermaidInstancePromise) {
    mermaidInstancePromise = import('mermaid').then((mod) => mod.default);
  }
  const m = await mermaidInstancePromise;
  m.initialize({
    startOnLoad: false,
    securityLevel: 'strict',
    theme: 'base',
    fontFamily: '"Plus Jakarta Sans", sans-serif',
    themeVariables: getMermaidThemeVariables(mode),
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
};

/**
 * Sanitize common LLM Mermaid formatting mistakes before parsing:
 * - strip accidental code fences and inline HTML tags
 * - auto-quote unquoted flowchart node labels, decision labels, edge labels, and subgraph titles
 * - deduplicate identical repeated pure edge lines (LLMs often re-list subgraph edges at the bottom)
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

    cleaned = cleaned.replace(
      /^(\s*subgraph\s+[A-Za-z0-9_-]+\s*)\[([^"\]\n]+)\]/gim,
      (_match, prefix, title) => `${prefix}[${quoteLabel(title)}]`
    );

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

    cleaned = cleaned.replace(
      /(\b[A-Za-z0-9_-]+)\{([^"}\n]+)\}/g,
      (_match, id, label) => `${id}{${quoteLabel(label)}}`
    );

    cleaned = cleaned.replace(
      /(-->|---|-\.->|==>)\|([^"|\n]+)\|/g,
      (_match, arrow, label) => `${arrow}|${quoteLabel(label)}|`
    );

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
