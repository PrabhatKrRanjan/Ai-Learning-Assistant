import { loadMermaid, normalizeWalkthrough, sanitizeMermaidCode } from './mermaidHelper';

/**
 * Export chapter study notes (single chapter or full book) as:
 * - Markdown (.md): portable for Notion, Obsidian, GitHub, VS Code
 * - Standalone HTML (.html): formatted study booklet with embedded Mermaid SVGs (works offline)
 * - PDF / Print: isolated hidden iframe print bridge (no clipping, no popup blockers, all SVGs ready)
 */

const slugify = (value) =>
  String(value || 'study-notes')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'study-notes';

const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const markdownToSimpleHtml = (md) => {
  if (!md) return '';
  const codeBlocks = [];

  let text = String(md).replace(/```(\w*)\n([\s\S]*?)```/g, (_m, lang, code) => {
    const idx = codeBlocks.length;
    codeBlocks.push(
      `<pre class="code-block"><div class="code-lang">${escapeHtml(lang || 'text')}</div><code>${escapeHtml(code.trimEnd())}</code></pre>`
    );
    return `@@CODEBLOCK_${idx}@@`;
  });

  text = escapeHtml(text);

  text = text
    .replace(/^### (.+)$/gm, '<h4>$1</h4>')
    .replace(/^## (.+)$/gm, '<h3>$1</h3>')
    .replace(/^# (.+)$/gm, '<h2>$1</h2>');

  text = text
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*\n]+)\*/g, '<em>$1</em>')
    .replace(/`([^`\n]+)`/g, '<code class="inline-code">$1</code>');

  const lines = text.split('\n');
  const htmlParts = [];
  let listType = null;

  const closeList = () => {
    if (listType) {
      htmlParts.push(`</${listType}>`);
      listType = null;
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      closeList();
      continue;
    }
    if (/^@@CODEBLOCK_\d+@@$/.test(line) || /^<h[2-4]>/.test(line)) {
      closeList();
      htmlParts.push(line);
      continue;
    }
    if (/^[-*] (.+)$/.test(line)) {
      if (listType !== 'ul') {
        closeList();
        htmlParts.push('<ul>');
        listType = 'ul';
      }
      htmlParts.push(`<li>${line.replace(/^[-*] /, '')}</li>`);
      continue;
    }
    if (/^\d+\. (.+)$/.test(line)) {
      if (listType !== 'ol') {
        closeList();
        htmlParts.push('<ol>');
        listType = 'ol';
      }
      htmlParts.push(`<li>${line.replace(/^\d+\. /, '')}</li>`);
      continue;
    }
    if (/^&gt; (.+)$/.test(line)) {
      closeList();
      htmlParts.push(`<blockquote>${line.replace(/^&gt; /, '')}</blockquote>`);
      continue;
    }
    closeList();
    htmlParts.push(`<p>${line}</p>`);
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
  const lines = [
    `## Chapter ${ch.chapterIndex + 1}: ${ch.title}`,
    `*${formatPageRange(ch, sourceType)} • ${note.depth === 'quick' ? 'Quick Revision' : 'Detailed Study Guide'}*`,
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
  depthLabel = 'Study Notes',
  sourceType = 'pdf'
) => {
  if (!items || items.length === 0) return;

  const header = [
    `# ${documentTitle}`,
    `*${depthLabel} • ${items.length} chapter${items.length === 1 ? '' : 's'}*`,
    '',
    '---',
    '',
  ].join('\n');

  const body = items
    .map(({ ch, note }) => buildChapterMarkdown(ch, note, sourceType))
    .join('\n---\n\n');
  const suffix = items.length === 1 ? `chapter-${items[0].ch.chapterIndex + 1}` : 'full-notes';
  triggerDownload(
    header + body,
    `${slugify(documentTitle)}-${suffix}.md`,
    'text/markdown;charset=utf-8'
  );
};

const resolveDiagramSvg = async (noteId, idx, code) => {
  const existing = document.querySelector(`[data-diagram-key="${noteId}-${idx}"] svg`);
  if (existing) return existing.outerHTML;

  try {
    const mermaid = await loadMermaid();
    const cleaned = sanitizeMermaidCode(code);
    await mermaid.parse(cleaned);
    const { svg } = await mermaid.render(`exp-${noteId}-${idx}-${Date.now()}`, cleaned);
    return svg;
  } catch {
    return null;
  }
};

const buildBookletHtml = async (
  documentTitle,
  items,
  depthLabel,
  forPrint = false,
  sourceType = 'pdf'
) => {
  const sectionsHtml = [];

  for (const { ch, note } of items) {
    let diagramsHtml = '';
    if (note.diagrams?.length > 0) {
      const rendered = [];
      for (let i = 0; i < note.diagrams.length; i++) {
        const d = note.diagrams[i];
        const svg = await resolveDiagramSvg(note._id, i, d.mermaidCode);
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
              ${svg || `<pre class="code-block"><code>${escapeHtml(d.mermaidCode)}</code></pre>`}
            </div>
            ${d.caption ? `<p class="diagram-caption">${escapeHtml(d.caption)}</p>` : ''}
            ${walkthroughHtml}
          </div>
        `);
      }
      diagramsHtml = `<section class="block"><h3>Visual Diagrams</h3>${rendered.join('')}</section>`;
    }

    const conceptsHtml = note.keyConcepts?.length
      ? `<section class="block"><h3>Key Concepts</h3><div class="grid-2">${note.keyConcepts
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
      ? `<section class="block"><h3>Formulas &amp; Code</h3>${note.formulasOrCode
          .map(
            (f) =>
              `<pre class="code-block"><div class="code-lang">${escapeHtml(f.label)} • ${escapeHtml(f.language || 'text')}</div><code>${escapeHtml(f.content)}</code></pre>`
          )
          .join('')}</section>`
      : '';

    const mnemonicsHtml = note.mnemonics?.length
      ? `<div class="callout callout-emerald"><h4>Memory Tricks &amp; Mnemonics</h4><ul>${note.mnemonics
          .map((m) => `<li>${escapeHtml(m)}</li>`)
          .join('')}</ul></div>`
      : '';

    const examTipsHtml = note.examTips?.length
      ? `<div class="callout callout-amber"><h4>Exam &amp; Interview Tips</h4><ul>${note.examTips
          .map((t) => `<li>${escapeHtml(t)}</li>`)
          .join('')}</ul></div>`
      : '';

    const recapHtml = note.quickRecap?.length
      ? `<section class="block recap"><h3>Quick Recap</h3><ul>${note.quickRecap
          .map((r) => `<li>&#10003; ${escapeHtml(r)}</li>`)
          .join('')}</ul></section>`
      : '';

    sectionsHtml.push(`
      <article class="chapter">
        <div class="chapter-meta">
          <span class="pill">Chapter ${ch.chapterIndex + 1}</span>
          <span class="pill pill-muted">${formatPageRange(ch, sourceType)}</span>
        </div>
        <h2>${escapeHtml(ch.title)}</h2>
        <div class="overview"><strong>Chapter Overview</strong><p>${escapeHtml(note.overview)}</p></div>
        ${diagramsHtml}
        ${note.markdownNotes ? `<section class="block notes-body"><h3>Structured Study Notes</h3>${markdownToSimpleHtml(note.markdownNotes)}</section>` : ''}
        ${conceptsHtml}
        ${formulasHtml}
        ${mnemonicsHtml || examTipsHtml ? `<div class="grid-2">${mnemonicsHtml}${examTipsHtml}</div>` : ''}
        ${recapHtml}
      </article>
    `);
  }

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(documentTitle)} — ${escapeHtml(depthLabel)}</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; background: ${forPrint ? '#fff' : '#f8fafc'}; margin: 0; padding: ${forPrint ? '0' : '32px 16px'}; line-height: 1.6; }
    .container { max-width: 920px; margin: 0 auto; }
    .doc-header { background: linear-gradient(135deg, #10b981, #0f766e); color: #fff; padding: 24px 28px; border-radius: 16px; margin-bottom: 24px; display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .doc-header h1 { margin: 0 0 4px; font-size: 24px; }
    .doc-header p { margin: 0; opacity: 0.92; font-size: 13px; }
    .print-btn { background: #fff; color: #0f766e; border: 0; padding: 10px 18px; border-radius: 10px; font-weight: 600; cursor: pointer; font-size: 13px; }
    .chapter { background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 24px; margin-bottom: 24px; }
    .chapter h2 { margin: 8px 0 16px; font-size: 21px; }
    .chapter-meta { display: flex; gap: 8px; flex-wrap: wrap; }
    .pill { display: inline-block; padding: 3px 10px; border-radius: 999px; background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; font-size: 11px; font-weight: 700; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .pill-muted { background: #f1f5f9; color: #475569; border-color: #e2e8f0; }
    .overview { background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 12px; padding: 14px 18px; margin-bottom: 20px; font-size: 13px; break-inside: avoid; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .overview p { margin: 5px 0 0; }
    .block { margin: 20px 0; }
    .block h3 { font-size: 15px; margin: 0 0 10px; color: #0f172a; }
    .diagram-card { border: 1px solid #e2e8f0; border-radius: 14px; overflow: hidden; margin-bottom: 14px; break-inside: avoid; }
    .diagram-header { background: #f8fafc; padding: 10px 14px; border-bottom: 1px solid #e2e8f0; display: flex; align-items: center; gap: 8px; font-size: 13px; }
    .diagram-body { padding: 16px; text-align: center; overflow-x: auto; }
    .diagram-body svg { max-width: 100%; height: auto; }
    .diagram-caption { margin: 0; padding: 8px 14px; font-size: 12px; color: #475569; text-align: center; border-top: 1px solid #f1f5f9; font-weight: 500; }
    .walkthrough { background: #f8fafc; border-top: 1px solid #e2e8f0; padding: 12px 16px; font-size: 12px; color: #334155; }
    .walkthrough-title { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; margin-bottom: 6px; }
    .walkthrough ol { margin: 0; padding-left: 18px; }
    .walkthrough li { margin: 3px 0; }
    .grid-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 12px; margin-top: 12px; }
    .card { border: 1px solid #e2e8f0; border-radius: 12px; padding: 12px 14px; font-size: 12.5px; break-inside: avoid; }
    .card-title { font-weight: 700; margin-bottom: 4px; color: #0f172a; }
    .card p { margin: 0; color: #475569; }
    .example { margin-top: 7px; padding-top: 7px; border-top: 1px solid #f1f5f9; color: #047857; font-size: 12px; }
    .callout { border-radius: 12px; padding: 14px 16px; font-size: 12.5px; break-inside: avoid; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .callout h4 { margin: 0 0 6px; font-size: 12.5px; }
    .callout ul { margin: 0; padding-left: 18px; }
    .callout-emerald { background: #ecfdf5; border: 1px solid #a7f3d0; color: #064e3b; }
    .callout-amber { background: #fffbeb; border: 1px solid #fde68a; color: #78350f; }
    .recap { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px 16px; break-inside: avoid; }
    .recap ul { list-style: none; padding: 0; margin: 0; font-size: 12.5px; }
    .recap li { margin: 5px 0; color: #334155; }
    .code-block { background: #0f172a; color: #e2e8f0; border-radius: 10px; padding: 12px; overflow-x: auto; font-size: 11.5px; break-inside: avoid; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .code-lang { font-size: 10.5px; color: #94a3b8; margin-bottom: 6px; text-transform: uppercase; font-weight: 600; }
    .inline-code { background: #f1f5f9; color: #047857; padding: 2px 5px; border-radius: 4px; font-size: 12px; }
    .notes-body p, .notes-body li { font-size: 13px; color: #334155; }
    blockquote { border-left: 4px solid #10b981; background: #ecfdf5; padding: 8px 14px; border-radius: 0 8px 8px 0; margin: 10px 0; }
    @page { margin: 14mm; }
    @media print {
      body { background: #fff; padding: 0; }
      .print-btn { display: none !important; }
      .chapter { border: none; padding: 4px 0 0; margin-bottom: 0; break-after: page; page-break-after: always; }
      .chapter:last-child { break-after: auto; page-break-after: auto; }
    }
  </style>
</head>
<body>
  <div class="container">
    <header class="doc-header">
      <div>
        <h1>${escapeHtml(documentTitle)}</h1>
        <p>${escapeHtml(depthLabel)} • ${items.length} chapter${items.length === 1 ? '' : 's'} • Generated by AI Learning Assistant</p>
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
  depthLabel = 'Study Notes',
  sourceType = 'pdf'
) => {
  if (!items || items.length === 0) return;
  const html = await buildBookletHtml(documentTitle, items, depthLabel, false, sourceType);
  const suffix = items.length === 1 ? `chapter-${items[0].ch.chapterIndex + 1}` : 'full-notes';
  triggerDownload(html, `${slugify(documentTitle)}-${suffix}.html`, 'text/html;charset=utf-8');
};

/**
 * Print / Save as PDF through an isolated hidden iframe so the full multi-page booklet
 * and every rendered SVG diagram print cleanly without app layout clipping or popup blockers.
 */
export const printNotesAsPdf = async (
  documentTitle,
  items,
  depthLabel = 'Study Notes',
  sourceType = 'pdf'
) => {
  if (!items || items.length === 0) return;
  const html = await buildBookletHtml(documentTitle, items, depthLabel, true, sourceType);

  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const cleanup = () => {
    setTimeout(() => iframe.remove(), 1000);
  };

  await new Promise((resolve) => {
    iframe.onload = () => resolve();
    iframe.srcdoc = html;
  });

  // Give the browser one frame to lay out embedded SVG dimensions before printing
  await new Promise((resolve) => setTimeout(resolve, 150));

  const win = iframe.contentWindow;
  if (win) {
    win.addEventListener('afterprint', cleanup, { once: true });
    win.focus();
    win.print();
    // Fallback cleanup in case afterprint doesn't fire in some browsers
    setTimeout(cleanup, 60000);
  } else {
    cleanup();
  }
};
