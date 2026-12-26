import { loadMermaid, normalizeWalkthrough, sanitizeMermaidCode } from './mermaidHelper';

/**
 * Export chapter study notes (single chapter or full book) as:
 * - Markdown (.md): portable for Notion, Obsidian, GitHub, VS Code
 * - Standalone HTML (.html): formatted, theme-matched study booklet with embedded Mermaid SVGs
 * - PDF / Print: isolated hidden iframe print bridge with compact A4 pagination, GFM tables,
 *   properly scaled SVGs (zero blank pages / clipping), and exact document/chapter title.
 */

const slugify = (value) =>
  String(value || 'study-notes')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80) || 'study-notes';

const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/**
 * Build a clear, descriptive export title & filename referencing both the study set
 * and the specific chapter/module (or full guide).
 */
const buildExportMeta = (documentTitle, items, sourceType = 'pdf') => {
  const cleanDoc = (documentTitle || 'Study Notes').trim();
  const unitShort = sourceType === 'topic' ? 'Mod' : 'Ch';
  const unitLong = sourceType === 'topic' ? 'Module' : 'Chapter';

  if (items.length === 1) {
    const ch = items[0].ch;
    const num = ch.chapterIndex + 1;
    const chTitle = (ch.title || `${unitLong} ${num}`).trim();
    return {
      title: `${cleanDoc} — ${unitLong} ${num}: ${chTitle}`,
      filenameBase: slugify(`${cleanDoc}-${unitShort}-${num}-${chTitle}`),
    };
  }

  return {
    title: `${cleanDoc} — Complete Study Guide`,
    filenameBase: slugify(`${cleanDoc}-complete-study-guide`),
  };
};

/**
 * Theme palettes matching index.css exactly:
 * - Light: Editorial Light (Pine Ink #14534d on #faf9f6)
 * - Dark:  Midnight Cobalt (Cobalt Blue #2563eb / #60a5fa on #0b0e14)
 */
const getExportPalette = (theme = 'light') => {
  if (theme === 'dark') {
    return {
      isDark: true,
      pageBg: '#0b0e14',
      surface: '#111620',
      subtle: '#161d2b',
      border: '#1e2633',
      borderStrong: '#2e3a4e',
      textPrimary: '#f3f4f6',
      textSecondary: '#cbd5e1',
      textMuted: '#94a3b8',
      accent: '#2563eb',
      accentText: '#60a5fa',
      accentSoft: 'rgba(59, 130, 246, 0.14)',
      accentBorder: 'rgba(59, 130, 246, 0.34)',
      headerBg: '#111620',
      headerText: '#f3f4f6',
      headerSub: '#94a3b8',
      headerBorder: '#2563eb',
      btnBg: '#2563eb',
      btnText: '#ffffff',
      tableHeaderBg: '#161d2b',
      codeBg: '#070a0f',
      codeBorder: '#1e2633',
      codeText: '#e2e8f0',
      calloutBg: 'rgba(59, 130, 246, 0.10)',
      calloutBorder: 'rgba(59, 130, 246, 0.30)',
      calloutText: '#dbeafe',
      amberBg: 'rgba(245, 158, 11, 0.12)',
      amberBorder: 'rgba(245, 158, 11, 0.30)',
      amberText: '#fde68a',
      inlineCodeBg: '#161d2b',
      inlineCodeText: '#93c5fd',
    };
  }

  return {
    isDark: false,
    pageBg: '#faf9f6',
    surface: '#ffffff',
    subtle: '#f3f2ee',
    border: '#e7e5e0',
    borderStrong: '#d4d0c8',
    textPrimary: '#111827',
    textSecondary: '#374151',
    textMuted: '#6b7280',
    accent: '#14534d',
    accentText: '#114641',
    accentSoft: '#eef5f4',
    accentBorder: '#c5dad7',
    headerBg: '#14534d',
    headerText: '#ffffff',
    headerSub: 'rgba(255, 255, 255, 0.86)',
    headerBorder: '#0e3f3a',
    btnBg: '#ffffff',
    btnText: '#14534d',
    tableHeaderBg: '#f3f2ee',
    codeBg: '#0f172a',
    codeBorder: '#1e293b',
    codeText: '#f1f5f9',
    calloutBg: '#eef5f4',
    calloutBorder: '#c5dad7',
    calloutText: '#114641',
    amberBg: '#fffbeb',
    amberBorder: '#fde68a',
    amberText: '#78350f',
    inlineCodeBg: '#f3f2ee',
    inlineCodeText: '#114641',
  };
};

/**
 * Normalize GFM markdown tables (fixes extra trailing empty cells emitted by Gemini).
 */
const normalizeTableCells = (line) => {
  const trimmed = line.trim();
  if (!trimmed.includes('|')) return null;
  let core = trimmed;
  if (core.startsWith('|')) core = core.slice(1);
  if (core.endsWith('|')) core = core.slice(0, -1);
  return core.split('|').map((c) => c.trim());
};

const isSeparatorRow = (cells) =>
  cells &&
  cells.length >= 2 &&
  cells.every((c) => c === '' || /^:?-{2,}:?$/.test(c)) &&
  cells.some((c) => /^:?-{2,}:?$/.test(c));

const formatInline = (text) =>
  escapeHtml(text)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*\n]+)\*/g, '<em>$1</em>')
    .replace(/`([^`\n]+)`/g, '<code class="inline-code">$1</code>');

const markdownToHtml = (md) => {
  if (!md) return '';
  const codeBlocks = [];

  const text = String(md).replace(/```(\w*)\n([\s\S]*?)```/g, (_m, lang, code) => {
    const idx = codeBlocks.length;
    codeBlocks.push(
      `<pre class="code-block"><div class="code-lang">${escapeHtml(lang || 'text')}</div><code>${escapeHtml(code.trimEnd())}</code></pre>`
    );
    return `@@CODEBLOCK_${idx}@@`;
  });

  const lines = text.split('\n');
  const htmlParts = [];
  let listType = null;

  const closeList = () => {
    if (listType) {
      htmlParts.push(`</${listType}>`);
      listType = null;
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const line = rawLine.trim();

    if (!line) {
      closeList();
      continue;
    }

    if (/^@@CODEBLOCK_\d+@@$/.test(line)) {
      closeList();
      htmlParts.push(line);
      continue;
    }

    // GFM Table detection (header row + separator row)
    if (i + 1 < lines.length) {
      const headerCells = normalizeTableCells(line);
      const sepCells = normalizeTableCells(lines[i + 1]);
      if (headerCells && headerCells.length >= 2 && isSeparatorRow(sepCells)) {
        closeList();
        const colCount = headerCells.length;
        const thead = `<thead><tr>${headerCells
          .map((cell) => `<th>${formatInline(cell)}</th>`)
          .join('')}</tr></thead>`;
        i += 2; // advance past separator row
        const bodyRows = [];
        while (i < lines.length) {
          const rowLine = lines[i].trim();
          if (!rowLine || !rowLine.includes('|')) {
            i -= 1;
            break;
          }
          const cells = normalizeTableCells(rowLine);
          if (!cells || cells.length === 0) {
            i -= 1;
            break;
          }
          const normalized = cells.slice(0, colCount);
          while (normalized.length < colCount) normalized.push('');
          bodyRows.push(
            `<tr>${normalized.map((cell) => `<td>${formatInline(cell)}</td>`).join('')}</tr>`
          );
          i += 1;
        }
        htmlParts.push(`<div class="table-wrap"><table>${thead}<tbody>${bodyRows.join('')}</tbody></table></div>`);
        continue;
      }
    }

    if (/^### (.+)$/.test(line)) {
      closeList();
      htmlParts.push(`<h4>${formatInline(line.slice(4))}</h4>`);
      continue;
    }
    if (/^## (.+)$/.test(line)) {
      closeList();
      htmlParts.push(`<h3>${formatInline(line.slice(3))}</h3>`);
      continue;
    }
    if (/^# (.+)$/.test(line)) {
      closeList();
      htmlParts.push(`<h2>${formatInline(line.slice(2))}</h2>`);
      continue;
    }
    if (/^[-*] (.+)$/.test(line)) {
      if (listType !== 'ul') {
        closeList();
        htmlParts.push('<ul>');
        listType = 'ul';
      }
      htmlParts.push(`<li>${formatInline(line.replace(/^[-*] /, ''))}</li>`);
      continue;
    }
    if (/^\d+\. (.+)$/.test(line)) {
      if (listType !== 'ol') {
        closeList();
        htmlParts.push('<ol>');
        listType = 'ol';
      }
      htmlParts.push(`<li>${formatInline(line.replace(/^\d+\. /, ''))}</li>`);
      continue;
    }
    if (/^> (.+)$/.test(line)) {
      closeList();
      htmlParts.push(`<blockquote>${formatInline(line.replace(/^> /, ''))}</blockquote>`);
      continue;
    }
    if (/^---+$/.test(line)) {
      closeList();
      htmlParts.push('<hr />');
      continue;
    }

    closeList();
    htmlParts.push(`<p>${formatInline(line)}</p>`);
  }
  closeList();

  let html = htmlParts.join('\n');
  codeBlocks.forEach((block, idx) => {
    html = html.replace(`@@CODEBLOCK_${idx}@@`, block);
  });
  return html;
};

const triggerDownload = (content, filename, mimeType) => {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};

const formatPageRange = (ch, sourceType = 'pdf') => {
  if (sourceType === 'topic') {
    return `Module ${ch.chapterIndex + 1}`;
  }
  const singular = sourceType === 'images' ? 'Photo' : 'Page';
  const plural = sourceType === 'images' ? 'Photos' : 'Pages';
  return ch.endPage > ch.startPage
    ? `${plural} ${ch.startPage}–${ch.endPage}`
    : `${singular} ${ch.startPage}`;
};

const buildChapterMarkdown = (ch, note, sourceType = 'pdf') => {
  const unitLong = sourceType === 'topic' ? 'Module' : 'Chapter';
  const lines = [
    `## ${unitLong} ${ch.chapterIndex + 1}: ${ch.title}`,
    `*${formatPageRange(ch, sourceType)} • Study Guide*`,
    '',
    '### Overview',
    note.overview,
    '',
  ];

  if (note.diagrams?.length > 0) {
    lines.push('### Visual Diagrams', '');
    for (const diagram of note.diagrams) {
      lines.push(`#### ${diagram.title} (${diagram.diagramType})`);
      lines.push('```mermaid', sanitizeMermaidCode(diagram.mermaidCode), '```');
      if (diagram.caption) lines.push(`*${diagram.caption}*`);
      const steps = normalizeWalkthrough(diagram.walkthrough);
      if (steps.length > 0) {
        lines.push('', '**How to read this diagram:**');
        steps.forEach((step, idx) => lines.push(`${idx + 1}. ${step}`));
      }
      lines.push('');
    }
  }

  if (note.markdownNotes) {
    lines.push('### Structured Study Notes', '', note.markdownNotes.trim(), '');
  }

  if (note.keyConcepts?.length > 0) {
    lines.push('### Key Concepts', '');
    for (const c of note.keyConcepts) {
      lines.push(`- **${c.term}**: ${c.explanation}`);
      if (c.example) lines.push(`  - *Example:* ${c.example}`);
    }
    lines.push('');
  }

  if (note.formulasOrCode?.length > 0) {
    lines.push('### Formulas & Code Snippets', '');
    for (const f of note.formulasOrCode) {
      lines.push(`#### ${f.label}`);
      lines.push(`\`\`\`${f.language || 'text'}`, f.content.trim(), '```', '');
    }
  }

  if (note.mnemonics?.length > 0) {
    lines.push('### Memory Tricks & Mnemonics', '');
    for (const tip of note.mnemonics) lines.push(`- ${tip}`);
    lines.push('');
  }

  if (note.examTips?.length > 0) {
    lines.push('### Exam & Interview Tips', '');
    for (const tip of note.examTips) lines.push(`- ${tip}`);
    lines.push('');
  }

  if (note.quickRecap?.length > 0) {
    lines.push('### Quick Recap', '');
    for (const point of note.quickRecap) lines.push(`- [ ] ${point}`);
    lines.push('');
  }

  return lines.join('\n');
};

export const downloadNotesAsMarkdown = (
  documentTitle,
  items,
  guideLabel = 'Study Guide',
  sourceType = 'pdf'
) => {
  if (!items || items.length === 0) return;

  const meta = buildExportMeta(documentTitle, items, sourceType);
  const unitNoun = sourceType === 'topic' ? 'module' : 'chapter';
  const header = [
    `# ${meta.title}`,
    `*${guideLabel} • ${items.length} ${unitNoun}${items.length === 1 ? '' : 's'}*`,
    '',
    '---',
    '',
  ].join('\n');

  const body = items
    .map(({ ch, note }) => buildChapterMarkdown(ch, note, sourceType))
    .join('\n---\n\n');

  triggerDownload(header + body, `${meta.filenameBase}.md`, 'text/markdown;charset=utf-8');
};

/**
 * Strip Mermaid's rigid pixel dimensions and apply clean responsive scaling so SVGs
 * fit neatly inside A4 print pages without blank pages or mid-diagram slicing.
 *
 * CRITICAL (Mermaid 13+):
 * 1. Never pass Mermaid SVGs through `DOMParser(..., 'image/svg+xml')` + `outerHTML`
 *    (breaks raw `<style>` rules via XML escaping).
 * 2. PRESERVE the root `<svg style="...">` CSS custom properties (`--_p`, `--_mb`,
 *    `--_pb`, `--_cb`, `--_l`, `--_el`, etc.)! Stripping `style` removes all variable
 *    definitions and turns every `fill="var(--_mb)"` shape solid black in exports.
 */
const normalizeSvgForExport = (svgString, forPrint = false) => {
  if (!svgString || typeof svgString !== 'string') return '';

  const maxH = forPrint ? '390px' : '540px';
  const responsiveStyle = `display:block; margin:0 auto; width:auto; max-width:100%; height:auto; max-height:${maxH};`;

  return svgString.replace(/<svg\b([^>]*)>/i, (_full, rawAttrs) => {
    let attrs = rawAttrs;

    // Extract & preserve Mermaid 13 inline CSS custom properties (--_*)
    const styleMatch = attrs.match(/\s+\bstyle\s*=\s*(["'])([\s\S]*?)\1/i);
    const preservedStyle = styleMatch
      ? styleMatch[2]
          .replace(/(?:^|;)\s*(?:max-width|max-height|width|height)\s*:[^;]*/gi, '')
          .replace(/^;+|;+$/g, '')
          .trim()
      : '';
    const mergedStyle = preservedStyle
      ? `${preservedStyle}; ${responsiveStyle}`
      : responsiveStyle;

    // Ensure a valid viewBox exists before stripping rigid width/height
    if (!/\bviewBox\s*=/i.test(attrs)) {
      const wMatch = attrs.match(/\bwidth\s*=\s*["']([\d.]+)(?:px)?["']/i);
      const hMatch = attrs.match(/\bheight\s*=\s*["']([\d.]+)(?:px)?["']/i);
      if (wMatch && hMatch) {
        attrs += ` viewBox="0 0 ${wMatch[1]} ${hMatch[1]}"`;
      }
    }

    attrs = attrs
      .replace(/\s+\bwidth\s*=\s*["'][^"']*["']/gi, '')
      .replace(/\s+\bheight\s*=\s*["'][^"']*["']/gi, '')
      .replace(/\s+\bstyle\s*=\s*(["'])[\s\S]*?\1/gi, '')
      .replace(/\s+\bpreserveAspectRatio\s*=\s*["'][^"']*["']/gi, '');

    return `<svg${attrs} width="100%" preserveAspectRatio="xMidYMid meet" style="${mergedStyle}">`;
  });
};

const resolveDiagramSvg = async (noteId, idx, code, theme = 'light', forPrint = false) => {
  try {
    const mermaid = await loadMermaid(theme);
    const cleaned = sanitizeMermaidCode(code);
    await mermaid.parse(cleaned);
    const { svg } = await mermaid.render(`exp-${noteId}-${idx}-${theme}-${Date.now()}`, cleaned);
    return normalizeSvgForExport(svg, forPrint);
  } catch {
    // Fallback to live DOM SVG if already rendered
    const existing = document.querySelector(`[data-diagram-key="${noteId}-${idx}"] svg`);
    return existing ? normalizeSvgForExport(existing.outerHTML, forPrint) : null;
  }
};

const buildBookletHtml = async (
  documentTitle,
  items,
  guideLabel,
  forPrint = false,
  sourceType = 'pdf',
  theme = 'light'
) => {
  const palette = getExportPalette(theme);
  const meta = buildExportMeta(documentTitle, items, sourceType);
  const unitLong = sourceType === 'topic' ? 'Module' : 'Chapter';
  const unitNoun = sourceType === 'topic' ? 'module' : 'chapter';
  const sectionsHtml = [];

  for (const { ch, note } of items) {
    let diagramsHtml = '';
    if (note.diagrams?.length > 0) {
      const rendered = [];
      for (let i = 0; i < note.diagrams.length; i++) {
        const d = note.diagrams[i];
        const svg = await resolveDiagramSvg(note._id, i, d.mermaidCode, theme, forPrint);
        const steps = normalizeWalkthrough(d.walkthrough);
        const walkthroughHtml = steps.length
          ? `<div class="walkthrough"><div class="walkthrough-title">How to read this diagram</div><ol>${steps
              .map((step) => `<li>${escapeHtml(step)}</li>`)
              .join('')}</ol></div>`
          : '';
        rendered.push(`
          <div class="diagram-card">
            <div class="diagram-header">
              <span class="pill">${escapeHtml(d.diagramType)}</span>
              <strong>${escapeHtml(d.title)}</strong>
            </div>
            <div class="diagram-body">
              ${svg || `<p class="diagram-fallback">Diagram unavailable in export.</p>`}
            </div>
            ${d.caption ? `<p class="diagram-caption">${escapeHtml(d.caption)}</p>` : ''}
            ${walkthroughHtml}
          </div>
        `);
      }
      diagramsHtml = `<section class="block"><h3 class="section-heading">Visual Diagrams</h3>${rendered.join('')}</section>`;
    }

    const conceptsHtml = note.keyConcepts?.length
      ? `<section class="block"><h3 class="section-heading">Key Concepts</h3><div class="grid-2">${note.keyConcepts
          .map(
            (c) => `
            <div class="card">
              <div class="card-title">${escapeHtml(c.term)}</div>
              <p>${escapeHtml(c.explanation)}</p>
              ${c.example ? `<div class="example"><strong>Example:</strong> ${escapeHtml(c.example)}</div>` : ''}
            </div>`
          )
          .join('')}</div></section>`
      : '';

    const formulasHtml = note.formulasOrCode?.length
      ? `<section class="block"><h3 class="section-heading">Formulas &amp; Code</h3>${note.formulasOrCode
          .map(
            (f) =>
              `<pre class="code-block"><div class="code-lang">${escapeHtml(f.label)} • ${escapeHtml(f.language || 'text')}</div><code>${escapeHtml(f.content)}</code></pre>`
          )
          .join('')}</section>`
      : '';

    const mnemonicsHtml = note.mnemonics?.length
      ? `<div class="callout callout-accent"><h4>Memory Tricks &amp; Mnemonics</h4><ul>${note.mnemonics
          .map((m) => `<li>${escapeHtml(m)}</li>`)
          .join('')}</ul></div>`
      : '';

    const examTipsHtml = note.examTips?.length
      ? `<div class="callout callout-amber"><h4>Exam &amp; Interview Tips</h4><ul>${note.examTips
          .map((t) => `<li>${escapeHtml(t)}</li>`)
          .join('')}</ul></div>`
      : '';

    const recapHtml = note.quickRecap?.length
      ? `<section class="block recap"><h3 class="section-heading">Quick Recap</h3><ul>${note.quickRecap
          .map((r) => `<li>&#10003; ${escapeHtml(r)}</li>`)
          .join('')}</ul></section>`
      : '';

    sectionsHtml.push(`
      <article class="chapter">
        <div class="chapter-head">
          <div class="chapter-meta">
            <span class="pill">${unitLong} ${ch.chapterIndex + 1}</span>
            <span class="pill pill-muted">${formatPageRange(ch, sourceType)}</span>
          </div>
          <h2>${escapeHtml(ch.title)}</h2>
        </div>
        <div class="overview"><strong>${unitLong} Overview</strong><p>${escapeHtml(note.overview)}</p></div>
        ${diagramsHtml}
        ${note.markdownNotes ? `<section class="block notes-body"><h3 class="section-heading">Structured Study Notes</h3>${markdownToHtml(note.markdownNotes)}</section>` : ''}
        ${conceptsHtml}
        ${formulasHtml}
        ${mnemonicsHtml || examTipsHtml ? `<div class="grid-2 callouts-row">${mnemonicsHtml}${examTipsHtml}</div>` : ''}
        ${recapHtml}
      </article>
    `);
  }

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(meta.title)}</title>
  <style>
    * { box-sizing: border-box; }
    .doc-header, .chapter, .overview, .pill, .callout, .card, .recap, .code-block, .diagram-card, .diagram-header, .walkthrough, th, blockquote {
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    html, body {
      margin: 0;
      padding: 0;
      background: ${palette.pageBg};
      color: ${palette.textPrimary};
      font-family: "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      line-height: 1.5;
      font-size: ${forPrint ? '12px' : '13.5px'};
    }
    body { padding: ${forPrint ? '0' : '28px 16px'}; }
    .container { max-width: ${forPrint ? '100%' : '900px'}; margin: 0 auto; }

    .doc-header {
      background: ${palette.headerBg};
      color: ${palette.headerText};
      border: 1px solid ${palette.headerBorder};
      padding: ${forPrint ? '16px 20px' : '22px 26px'};
      border-radius: 12px;
      margin-bottom: ${forPrint ? '14px' : '20px'};
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .doc-header h1 {
      margin: 0 0 2px;
      font-family: "Space Grotesk", "Plus Jakarta Sans", -apple-system, sans-serif;
      font-size: ${forPrint ? '19px' : '23px'};
      font-weight: 700;
      letter-spacing: -0.02em;
    }
    .doc-header p { margin: 0; color: ${palette.headerSub}; font-size: 11.5px; }
    .print-btn {
      background: ${palette.btnBg};
      color: ${palette.btnText};
      border: 0;
      padding: 9px 16px;
      border-radius: 8px;
      font-weight: 600;
      cursor: pointer;
      font-size: 12.5px;
    }

    .chapter {
      background: ${palette.surface};
      border: 1px solid ${palette.border};
      border-radius: 12px;
      padding: ${forPrint ? '16px 18px' : '22px 24px'};
      margin-bottom: ${forPrint ? '14px' : '20px'};
    }
    .chapter-head { break-after: avoid; page-break-after: avoid; }
    .chapter-meta { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 6px; }
    .chapter h2 {
      margin: 0 0 10px;
      font-family: "Space Grotesk", "Plus Jakarta Sans", -apple-system, sans-serif;
      font-size: ${forPrint ? '17px' : '20px'};
      font-weight: 700;
      letter-spacing: -0.015em;
      color: ${palette.textPrimary};
      break-after: avoid;
      page-break-after: avoid;
    }

    .pill {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 6px;
      background: ${palette.accentSoft};
      color: ${palette.accentText};
      border: 1px solid ${palette.accentBorder};
      font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 9.5px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .pill-muted {
      background: ${palette.subtle};
      color: ${palette.textMuted};
      border-color: ${palette.border};
    }

    .overview {
      background: ${palette.accentSoft};
      border: 1px solid ${palette.accentBorder};
      border-radius: 10px;
      padding: ${forPrint ? '10px 14px' : '13px 16px'};
      margin-bottom: ${forPrint ? '12px' : '16px'};
      font-size: ${forPrint ? '11.5px' : '13px'};
      color: ${palette.textSecondary};
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .overview strong {
      display: block;
      font-family: "JetBrains Mono", ui-monospace, monospace;
      font-size: 9.5px;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: ${palette.accentText};
      margin-bottom: 3px;
    }
    .overview p { margin: 0; }

    .block { margin: ${forPrint ? '14px 0' : '18px 0'}; }
    .section-heading, .block > h3 {
      font-family: "Space Grotesk", "Plus Jakarta Sans", -apple-system, sans-serif;
      font-size: ${forPrint ? '13.5px' : '15px'};
      font-weight: 700;
      margin: 0 0 8px;
      color: ${palette.textPrimary};
      padding-bottom: 4px;
      border-bottom: 1px solid ${palette.border};
      break-after: avoid;
      page-break-after: avoid;
    }

    .diagram-card {
      border: 1px solid ${palette.border};
      background: ${palette.surface};
      border-radius: 10px;
      overflow: hidden;
      margin-bottom: 10px;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .diagram-header {
      background: ${palette.subtle};
      padding: 7px 12px;
      border-bottom: 1px solid ${palette.border};
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 12px;
      color: ${palette.textPrimary};
      break-after: avoid;
      page-break-after: avoid;
    }
    .diagram-body {
      padding: ${forPrint ? '10px 12px' : '14px 16px'};
      text-align: center;
      background: ${palette.surface};
      overflow: hidden;
    }
    .diagram-body svg {
      display: block;
      margin: 0 auto;
      max-width: 100% !important;
      height: auto !important;
      max-height: ${forPrint ? '390px' : '540px'} !important;
    }
    .diagram-fallback { font-size: 11.5px; color: ${palette.textMuted}; margin: 12px 0; }
    .diagram-caption {
      margin: 0;
      padding: 6px 12px;
      font-size: 11px;
      color: ${palette.textMuted};
      text-align: center;
      border-top: 1px solid ${palette.border};
      font-weight: 500;
    }
    .walkthrough {
      background: ${palette.subtle};
      border-top: 1px solid ${palette.border};
      padding: 9px 14px;
      font-size: ${forPrint ? '10.8px' : '12px'};
      color: ${palette.textSecondary};
    }
    .walkthrough-title {
      font-family: "JetBrains Mono", ui-monospace, monospace;
      font-size: 9px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: ${palette.textMuted};
      margin-bottom: 4px;
    }
    .walkthrough ol { margin: 0; padding-left: 16px; }
    .walkthrough li { margin: 2px 0; }

    .grid-2 {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: ${forPrint ? '8px' : '10px'};
      margin-top: 8px;
    }
    @media (max-width: 560px) {
      .grid-2 { grid-template-columns: 1fr; }
    }
    .callouts-row { margin-top: 12px; }

    .card {
      border: 1px solid ${palette.border};
      background: ${palette.subtle};
      border-radius: 10px;
      padding: ${forPrint ? '9px 11px' : '11px 13px'};
      font-size: ${forPrint ? '11px' : '12.5px'};
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .card-title { font-weight: 700; margin-bottom: 3px; color: ${palette.textPrimary}; }
    .card p { margin: 0; color: ${palette.textSecondary}; }
    .example {
      margin-top: 6px;
      padding-top: 5px;
      border-top: 1px solid ${palette.border};
      color: ${palette.accentText};
      font-size: ${forPrint ? '10.5px' : '11.5px'};
    }

    .callout {
      border-radius: 10px;
      padding: ${forPrint ? '10px 12px' : '12px 14px'};
      font-size: ${forPrint ? '11px' : '12px'};
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .callout h4 { margin: 0 0 5px; font-size: 11.5px; font-weight: 700; }
    .callout ul { margin: 0; padding-left: 16px; }
    .callout li { margin: 2px 0; }
    .callout-accent { background: ${palette.calloutBg}; border: 1px solid ${palette.calloutBorder}; color: ${palette.calloutText}; }
    .callout-amber { background: ${palette.amberBg}; border: 1px solid ${palette.amberBorder}; color: ${palette.amberText}; }

    .recap {
      background: ${palette.subtle};
      border: 1px solid ${palette.border};
      border-radius: 10px;
      padding: ${forPrint ? '10px 13px' : '12px 15px'};
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .recap ul { list-style: none; padding: 0; margin: 0; font-size: ${forPrint ? '11px' : '12.5px'}; }
    .recap li { margin: 3px 0; color: ${palette.textSecondary}; }

    .code-block {
      background: ${palette.codeBg};
      color: ${palette.codeText};
      border: 1px solid ${palette.codeBorder};
      border-radius: 8px;
      padding: 10px 12px;
      overflow-x: auto;
      font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: ${forPrint ? '10.5px' : '11.5px'};
      margin: 8px 0;
      break-inside: avoid;
      page-break-inside: avoid;
      white-space: pre-wrap;
      word-break: break-word;
    }
    .code-lang {
      font-size: 9.5px;
      color: #94a3b8;
      margin-bottom: 4px;
      text-transform: uppercase;
      font-weight: 600;
      letter-spacing: 0.05em;
    }
    .inline-code {
      font-family: "JetBrains Mono", ui-monospace, monospace;
      background: ${palette.inlineCodeBg};
      color: ${palette.inlineCodeText};
      padding: 1px 4px;
      border-radius: 4px;
      font-size: 0.92em;
    }

    .notes-body h2, .notes-body h3, .notes-body h4 {
      color: ${palette.textPrimary};
      margin: 10px 0 5px;
      break-after: avoid;
      page-break-after: avoid;
    }
    .notes-body h2 { font-size: ${forPrint ? '14px' : '16px'}; }
    .notes-body h3 { font-size: ${forPrint ? '12.5px' : '14px'}; border: 0; padding: 0; }
    .notes-body h4 { font-size: ${forPrint ? '11.8px' : '13px'}; }
    .notes-body p { margin: 5px 0; color: ${palette.textSecondary}; }
    .notes-body ul, .notes-body ol { margin: 4px 0 8px; padding-left: 18px; color: ${palette.textSecondary}; }
    .notes-body li { margin: 2.5px 0; }
    .notes-body hr { border: 0; border-top: 1px solid ${palette.border}; margin: 10px 0; }
    blockquote {
      border-left: 3px solid ${palette.accent};
      background: ${palette.accentSoft};
      color: ${palette.textSecondary};
      padding: 7px 12px;
      border-radius: 0 8px 8px 0;
      margin: 8px 0;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .table-wrap {
      width: 100%;
      overflow-x: auto;
      margin: 8px 0 10px;
      border: 1px solid ${palette.border};
      border-radius: 8px;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    table { width: 100%; border-collapse: collapse; font-size: ${forPrint ? '10.8px' : '12px'}; }
    th, td {
      text-align: left;
      padding: ${forPrint ? '6px 9px' : '8px 11px'};
      border-bottom: 1px solid ${palette.border};
      vertical-align: top;
      color: ${palette.textSecondary};
    }
    th {
      background: ${palette.tableHeaderBg};
      color: ${palette.textPrimary};
      font-weight: 700;
      font-size: ${forPrint ? '10.2px' : '11.5px'};
    }
    tbody tr:last-child td { border-bottom: 0; }

    @page { size: A4; margin: 10mm 11mm; }
    @media print {
      html, body { background: ${palette.pageBg} !important; padding: 0 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .print-btn { display: none !important; }
      .chapter {
        border: none;
        background: ${palette.isDark ? palette.surface : '#ffffff'};
        padding: ${palette.isDark ? '14px 16px' : '2px 0 0'};
        margin-bottom: 0;
        break-after: page;
        page-break-after: always;
      }
      .chapter:last-child { break-after: auto; page-break-after: auto; }
    }
  </style>
</head>
<body>
  <div class="container">
    <header class="doc-header">
      <div>
        <h1>${escapeHtml(documentTitle)}</h1>
        <p>${escapeHtml(guideLabel)} • ${items.length} ${unitNoun}${items.length === 1 ? '' : 's'}${items.length === 1 ? ` • ${escapeHtml(formatPageRange(items[0].ch, sourceType))}` : ''} • AI Learning Assistant</p>
      </div>
      ${forPrint ? '' : '<button class="print-btn" onclick="window.print()">Print / Save as PDF</button>'}
    </header>
    ${sectionsHtml.join('\n')}
  </div>
</body>
</html>`;
};

export const downloadNotesAsHtml = async (
  documentTitle,
  items,
  guideLabel = 'Study Guide',
  sourceType = 'pdf',
  theme = 'light'
) => {
  if (!items || items.length === 0) return;
  const meta = buildExportMeta(documentTitle, items, sourceType);
  const html = await buildBookletHtml(documentTitle, items, guideLabel, false, sourceType, theme);
  triggerDownload(html, `${meta.filenameBase}.html`, 'text/html;charset=utf-8');
};

/**
 * Print / Save as PDF through an isolated hidden iframe with compact pagination,
 * properly scaled SVGs, GFM tables, active theme matching, and exact filename title.
 */
export const printNotesAsPdf = async (
  documentTitle,
  items,
  guideLabel = 'Study Guide',
  sourceType = 'pdf',
  theme = 'light'
) => {
  if (!items || items.length === 0) return;
  const meta = buildExportMeta(documentTitle, items, sourceType);
  const html = await buildBookletHtml(documentTitle, items, guideLabel, true, sourceType, theme);

  const previousTitle = document.title;
  document.title = meta.title;

  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '1024px';
  iframe.style.height = '0';
  iframe.style.opacity = '0';
  iframe.style.pointerEvents = 'none';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    document.title = previousTitle;
    setTimeout(() => iframe.remove(), 800);
  };

  await new Promise((resolve) => {
    iframe.onload = () => resolve();
    iframe.srcdoc = html;
  });

  // Give the browser a moment to measure normalized SVGs & tables before opening print dialog
  await new Promise((resolve) => setTimeout(resolve, 200));

  const win = iframe.contentWindow;
  if (win) {
    win.addEventListener('afterprint', cleanup, { once: true });
    win.focus();
    win.print();
    setTimeout(cleanup, 60000);
  } else {
    cleanup();
  }
};
