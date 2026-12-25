import fs from 'fs/promises';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

if (!process.env.GEMINI_API_KEY) {
    console.error('FATAL ERROR: GEMINI_API_KEY is not set in the environment variable');
    process.exit(1);
}

const MODEL_NAME = 'gemini-2.5-flash';

const ALLOWED_DIAGRAM_TYPES = [
    'flowchart',
    'sequenceDiagram',
    'mindmap',
    'stateDiagram-v2',
    'classDiagram',
    'erDiagram',
];

const ALLOWED_DIFFICULTIES = ['easy', 'medium', 'hard'];

/**
 * Call Gemini with one automatic retry on transient 503/500 spikes.
 */
const callGemini = async (params) => {
    try {
        return await ai.models.generateContent(params);
    } catch (error) {
        const status = error?.status ?? error?.statusCode ?? error?.response?.status;
        if (status === 503 || status === 500) {
            await new Promise((r) => setTimeout(r, 1200));
            return await ai.models.generateContent(params);
        }
        throw error;
    }
};

/**
 * Wrap Gemini errors while preserving HTTP 429 rate-limit status for clean client handling.
 */
const toServiceError = (error, fallbackMessage) => {
    const status = error?.status ?? error?.statusCode ?? error?.response?.status;
    const isRateLimit =
        status === 429 ||
        String(error?.message || '').toLowerCase().includes('quota') ||
        String(error?.message || '').includes('429');

    const err = new Error(
        isRateLimit
            ? 'Gemini API rate limit reached. Please wait a moment and try again.'
            : fallbackMessage
    );
    err.statusCode = isRateLimit ? 429 : 502;
    return err;
};

/**
 * Strip markdown fences and inline HTML tags from LLM-generated Mermaid syntax.
 */
const stripMermaidFences = (code) => {
    if (!code || typeof code !== 'string') return '';
    return code
        .replace(/^```(?:mermaid)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .replace(/<br\s*\/?>/gi, ' ')
        .replace(/<\/?[a-z][^>]*>/gi, '')
        .trim();
};

/**
 * Lightweight structural validation to catch truncated or malformed Mermaid diagrams
 * produced inside structured JSON responses before saving them to MongoDB.
 */
const isMermaidComplete = (code, diagramType) => {
    const text = stripMermaidFences(code);
    if (!text) return false;

    const lines = text
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line && !line.startsWith('%%'));

    const minLines = diagramType === 'mindmap' || diagramType === 'erDiagram' ? 2 : 3;
    if (lines.length < minLines) return false;

    const header = lines[0];
    const validHeader = /^(flowchart|graph|sequenceDiagram|stateDiagram-v2|stateDiagram|classDiagram|erDiagram|mindmap)\b/i;
    if (!validHeader.test(header)) return false;

    // Catch abrupt mid-line truncation (e.g. "C[", "Ready -->|", trailing quote/backslash)
    const lastLine = lines[lines.length - 1];
    if (/(-->|---|-\.->|==>|->|\||\[|\{|\(|"|\\)$/.test(lastLine)) return false;

    if (/^(flowchart|graph)\b/i.test(header)) {
        let subgraphCount = 0;
        let endCount = 0;
        let hasEdge = false;

        for (const line of lines.slice(1)) {
            if (/^subgraph\b/i.test(line)) subgraphCount += 1;
            if (/^end$/i.test(line)) endCount += 1;
            if (/(-->|---|-\.->|==>)/.test(line)) hasEdge = true;

            const quoteCount = (line.match(/"/g) || []).length;
            if (quoteCount % 2 !== 0) return false;

            const openBrackets = (line.match(/\[/g) || []).length;
            const closeBrackets = (line.match(/\]/g) || []).length;
            if (openBrackets !== closeBrackets) return false;

            const openBraces = (line.match(/\{/g) || []).length;
            const closeBraces = (line.match(/\}/g) || []).length;
            if (openBraces !== closeBraces) return false;
        }

        if (subgraphCount !== endCount || !hasEdge) return false;
    }

    if (/^sequenceDiagram\b/i.test(header) && !lines.some((l) => /(->>|-->>|->|-->)/.test(l))) {
        return false;
    }

    if (/^stateDiagram/i.test(header) && !lines.some((l) => /-->/.test(l))) {
        return false;
    }

    return true;
};

/**
 * Plain-text fallback generator for a single diagram when JSON-mode output truncates
 * or fails structural validation (avoids JSON string-escaping pitfalls completely).
 */
const repairDiagramPlainText = async (diagram, chapterText, chapterMeta, isQuick) => {
    const walkthroughText = Array.isArray(diagram?.walkthrough) && diagram.walkthrough.length > 0
        ? diagram.walkthrough.map((s, i) => `${i + 1}. ${s}`).join('\n')
        : '';

    const prompt = `Output ONLY valid Mermaid diagram code (no markdown fences, no commentary, no HTML tags).

Topic: ${diagram?.title || chapterMeta.title}
Diagram type: ${diagram?.diagramType || 'flowchart'} (prefer "flowchart TD" if flowchart)
Goal: ${diagram?.caption || `Illustrate the key concepts of ${chapterMeta.title}.`}
${walkthroughText ? `\nWalkthrough steps to illustrate:\n${walkthroughText}\n` : ''}
Requirements:
- Include ${isQuick ? '7-12' : '10-18'} informative nodes with concise parenthetical details.
- For flowcharts, group logical layers using "subgraph id[Group Title]" and close EVERY subgraph with "end".
- Label meaningful edges (e.g., A -->|action or condition| B) and use decision diamonds D{Condition?} where branching occurs.
- Do NOT put double quotes inside labels unless strictly valid, and never leave any line incomplete.
- Use plain text only (no <br>, no <b>, no backticks).

Chapter reference excerpt:
${chapterText.substring(0, 12000)}`;

    try {
        const response = await callGemini({
            model: MODEL_NAME,
            contents: prompt,
        });
        const repaired = stripMermaidFences(response.text || '');
        return isMermaidComplete(repaired, diagram?.diagramType) ? repaired : '';
    } catch (err) {
        console.warn('Mermaid plain-text repair failed:', err?.message || err);
        return '';
    }
};

/**
 * Deterministically normalize outline chapters so page ranges always stay strictly within [1, numPages]
 * with sequential indices and clean non-overlapping coverage.
 */
const normalizeChapters = (rawChapters, numPages) => {
    const safeTotal = Math.max(1, Number(numPages) || 1);

    const cleaned = (Array.isArray(rawChapters) ? rawChapters : [])
        .map((ch) => ({
            title: String(ch?.title || '').trim(),
            startPage: Math.min(safeTotal, Math.max(1, Math.round(Number(ch?.startPage) || 1))),
            endPage: Math.min(safeTotal, Math.max(1, Math.round(Number(ch?.endPage) || 1))),
            summaryHint: String(ch?.summaryHint || '').trim(),
            keyTopics: Array.isArray(ch?.keyTopics)
                ? ch.keyTopics.map((t) => String(t).trim()).filter(Boolean).slice(0, 8)
                : [],
        }))
        .filter((ch) => ch.title.length > 0)
        .map((ch) => ({
            ...ch,
            endPage: Math.max(ch.startPage, ch.endPage),
        }))
        .sort((a, b) => a.startPage - b.startPage || a.endPage - b.endPage);

    if (cleaned.length === 0) {
        return [
            {
                chapterIndex: 0,
                title: 'Full Document Study Guide',
                startPage: 1,
                endPage: safeTotal,
                summaryHint: 'Complete overview and key concepts from the uploaded document.',
                keyTopics: [],
            },
        ];
    }

    // Clamp overlapping start pages and ensure contiguous coverage up to safeTotal
    const normalized = [];
    for (let i = 0; i < cleaned.length; i++) {
        const current = { ...cleaned[i] };
        if (i === 0 && current.startPage > 1) {
            current.startPage = 1;
        }
        if (i > 0) {
            const prev = normalized[normalized.length - 1];
            if (current.startPage <= prev.endPage) {
                if (prev.endPage < safeTotal && current.endPage > prev.endPage) {
                    current.startPage = prev.endPage + 1;
                } else if (prev.startPage < current.startPage) {
                    prev.endPage = current.startPage - 1;
                } else {
                    // Identical range with previous chapter — skip duplicate entry
                    continue;
                }
            } else if (current.startPage > prev.endPage + 1) {
                // Close small gap by extending previous chapter endPage
                prev.endPage = current.startPage - 1;
            }
        }
        current.endPage = Math.max(current.startPage, Math.min(safeTotal, current.endPage));
        normalized.push(current);
    }

    if (normalized.length > 0) {
        normalized[normalized.length - 1].endPage = safeTotal;
    }

    return normalized.map((ch, idx) => ({
        chapterIndex: idx,
        title: ch.title,
        startPage: ch.startPage,
        endPage: ch.endPage,
        summaryHint: ch.summaryHint,
        keyTopics: ch.keyTopics,
    }));
};

/**
 * Normalize difficulty preference into prompt guidance.
 */
const buildDifficultyInstruction = (difficulty) => {
    const normalized = String(difficulty || 'mixed').toLowerCase();
    if (ALLOWED_DIFFICULTIES.includes(normalized)) {
        return `All items MUST have difficulty level "${normalized}" and match that cognitive rigor.`;
    }
    return 'Include a balanced mix of "easy", "medium", and "hard" difficulty items.';
};

/**
 * Pass 1: Detect logical chapters/sections across a full document with exact page ranges.
 * @param {string} outlineText - Page-marked text ("[PAGE 1] ...")
 * @param {number} numPages - Total number of pages in document
 * @returns {Promise<Array<{chapterIndex: number, title: string, startPage: number, endPage: number, summaryHint: string, keyTopics: string[]}>>}
 */
export const generateChapterOutline = async (outlineText, numPages) => {
    const safeTotal = Math.max(1, Number(numPages) || 1);
    const prompt = `Analyze the following page-marked document (total pages: ${safeTotal}) and divide it into clear, logical chapters or study sections covering pages 1 through ${safeTotal} with NO gaps and NO overlaps.

Rules:
- Use real chapter/unit/section titles from the text when present (e.g., from the Table of Contents or headings).
- If the document has no explicit chapter headings, group it into meaningful thematic sections.
- For short documents (1-3 pages), return 1 to 3 concise sections.
- For longer documents or books, return between 3 and 20 well-balanced chapters.
- Every startPage and endPage MUST be an integer between 1 and ${safeTotal}, with startPage <= endPage.
- Provide a short 1-sentence summaryHint and 2-5 concise keyTopics per chapter.

Document:
${outlineText.substring(0, 100000)}`;

    try {
        const response = await callGemini({
            model: MODEL_NAME,
            contents: prompt,
            config: {
                responseMimeType: 'application/json',
                responseSchema: {
                    type: Type.ARRAY,
                    items: {
                        type: Type.OBJECT,
                        properties: {
                            title: { type: Type.STRING },
                            startPage: { type: Type.INTEGER },
                            endPage: { type: Type.INTEGER },
                            summaryHint: { type: Type.STRING },
                            keyTopics: {
                                type: Type.ARRAY,
                                items: { type: Type.STRING },
                            },
                        },
                        required: ['title', 'startPage', 'endPage', 'summaryHint', 'keyTopics'],
                    },
                },
            },
        });

        const parsed = JSON.parse(response.text || '[]');
        return normalizeChapters(parsed, safeTotal);
    } catch (error) {
        console.error('Gemini API error (generateChapterOutline):', error);
        throw toServiceError(error, 'Failed to generate chapter outline');
    }
};

/**
 * Pass 2: Generate structured chapter-wise study notes with Mermaid diagrams.
 * @param {string} chapterText - Full text for the target chapter
 * @param {{title: string, startPage: number, endPage: number, chapterIndex: number}} chapterMeta
 * @param {'quick' | 'detailed'} depth
 */
export const generateChapterNotes = async (chapterText, chapterMeta, depth = 'detailed') => {
    const isQuick = depth === 'quick';
    const diagramRule = isQuick
        ? 'Generate 0 or 1 diagram. ONLY include a diagram if a visual clearly improves understanding of a workflow, architecture, or lifecycle; otherwise return [].'
        : 'Generate 0 to 2 diagrams. ONLY include a diagram when a visual genuinely clarifies a workflow, system architecture, lifecycle, sequence, hierarchy, or interaction — if the chapter is pure prose, history, or isolated trivia where a diagram adds no real value, return [].';
    const detailInstruction = isQuick
        ? 'Keep everything crisp and high-yield for fast last-minute revision (concise overview, 3-5 key concepts, 4-6 recap bullets, 3-4 exam tips, concise markdownNotes).'
        : 'Produce a thorough, well-structured, textbook-quality study guide that makes complex ideas easy to learn and remember (clear markdownNotes with headings/tables/bullet lists, 5-10 key concepts with real examples, relevant formulasOrCode if present, memorable mnemonics, practical examTips, and 6-10 quickRecap bullets).';

    const prompt = `You are an expert educator creating visual, memorable study notes for a single chapter of a book/document.

Chapter: ${chapterMeta.title} (Pages ${chapterMeta.startPage}-${chapterMeta.endPage})
Mode: ${isQuick ? 'Quick Revision' : 'Detailed Study Guide'}
${detailInstruction}

Diagram Quality Rules (CRITICAL):
- ${diagramRule}
- Do NOT produce shallow/bare-bones boxes (like just "A -> B -> C"). Every diagram you include MUST teach HOW and WHY the system/workflow works:
  1. Choose the best type from: ${ALLOWED_DIAGRAM_TYPES.join(', ')}. Prefer "flowchart TD" for detailed workflows/architectures, "sequenceDiagram" for step-by-step interactions, "stateDiagram-v2" for lifecycles, "erDiagram" for data models, "classDiagram" for OOP, "mindmap" for concept maps.
  2. In flowcharts, use "subgraph" blocks to group logical layers/stages (e.g., User Space vs Kernel Space, Input vs Processing vs Output, Phases).
  3. LABEL EVERY meaningful transition/arrow with the trigger, condition, or action (e.g., A -->|"dispatch: load PCB"| B, or C -->|"I/O request"| D).
  4. Use decision diamonds {"Condition?"} with clear Yes/No branches where the workflow branches or loops.
  5. Include concise parenthetical context inside key nodes (e.g., PCB["Process Control Block (PID, registers, memory map)"]).
  6. Aim for ${isQuick ? '7-12' : '10-20'} informative, well-organized nodes — detailed enough to truly explain the concept while staying clean and readable.
  7. You may enrich connecting details (standard triggers, roles, or concise context) using your subject expertise so the workflow makes complete sense, while staying strictly faithful to the chapter's core facts.
- Always provide a crisp 1-line "caption" AND a "walkthrough" array of ${isQuick ? '3-4' : '4-6'} concise step-by-step sentences (NO leading numbers like "1." — the UI numbers them automatically) explaining how to read and trace the diagram from start to finish (if diagrams is [], omit them).

Mermaid Syntax Rules (STRICT — prevents JSON truncation & render errors):
- Do NOT wrap mermaidCode in triple backticks or markdown fences.
- Do NOT use any HTML tags (no <br>, <b>, etc.) inside Mermaid labels.
- CRITICAL JSON-SAFETY RULE: Do NOT use double quote characters (") inside mermaidCode at all — unescaped quotes can truncate JSON output. Write plain labels inside [...], {...}, |...|, and subgraph id[...]:
  - Node: PCB[Process Control Block (PID, state)]
  - Decision: D{CPU quantum expired?}
  - Edge: A -->|save PCB & preempt| B
  - Subgraph: subgraph Kernel[OS Kernel & Scheduler]
  Our renderer automatically wraps labels safely in quotes before drawing.
- Every arrow line MUST include a complete target node on the same line (never leave a dangling arrow like "A -->|" or unclosed "["), and every "subgraph" MUST have a matching "end" line.
- Avoid trailing semicolons or raw newlines inside labels.

Chapter Text:
${chapterText.substring(0, 120000)}`;

    try {
        const response = await callGemini({
            model: MODEL_NAME,
            contents: prompt,
            config: {
                responseMimeType: 'application/json',
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        overview: { type: Type.STRING },
                        markdownNotes: { type: Type.STRING },
                        keyConcepts: {
                            type: Type.ARRAY,
                            items: {
                                type: Type.OBJECT,
                                properties: {
                                    term: { type: Type.STRING },
                                    explanation: { type: Type.STRING },
                                    example: { type: Type.STRING },
                                },
                                required: ['term', 'explanation', 'example'],
                            },
                        },
                        formulasOrCode: {
                            type: Type.ARRAY,
                            items: {
                                type: Type.OBJECT,
                                properties: {
                                    label: { type: Type.STRING },
                                    content: { type: Type.STRING },
                                    language: { type: Type.STRING },
                                },
                                required: ['label', 'content', 'language'],
                            },
                        },
                        mnemonics: {
                            type: Type.ARRAY,
                            items: { type: Type.STRING },
                        },
                        examTips: {
                            type: Type.ARRAY,
                            items: { type: Type.STRING },
                        },
                        quickRecap: {
                            type: Type.ARRAY,
                            items: { type: Type.STRING },
                        },
                        diagrams: {
                            type: Type.ARRAY,
                            items: {
                                type: Type.OBJECT,
                                properties: {
                                    title: { type: Type.STRING },
                                    diagramType: {
                                        type: Type.STRING,
                                        enum: ALLOWED_DIAGRAM_TYPES,
                                    },
                                    caption: { type: Type.STRING },
                                    walkthrough: {
                                        type: Type.ARRAY,
                                        items: { type: Type.STRING },
                                    },
                                    mermaidCode: { type: Type.STRING },
                                },
                                required: ['title', 'diagramType', 'caption', 'walkthrough', 'mermaidCode'],
                            },
                        },
                    },
                    required: [
                        'overview',
                        'markdownNotes',
                        'keyConcepts',
                        'formulasOrCode',
                        'mnemonics',
                        'examTips',
                        'quickRecap',
                        'diagrams',
                    ],
                },
            },
        });

        const parsed = JSON.parse(response.text || '{}');

        const toStringList = (arr) =>
            Array.isArray(arr) ? arr.map((s) => String(s || '').trim()).filter(Boolean) : [];

        const rawDiagrams = Array.isArray(parsed.diagrams)
            ? parsed.diagrams
                  .map((d) => ({
                      title: String(d?.title || 'Concept Diagram').trim(),
                      diagramType: ALLOWED_DIAGRAM_TYPES.includes(d?.diagramType)
                          ? d.diagramType
                          : 'flowchart',
                      caption: String(d?.caption || '').trim(),
                      walkthrough: toStringList(d?.walkthrough)
                          .map((step) => step.replace(/^\s*\d+[.)]\s*/, '').trim())
                          .filter(Boolean)
                          .slice(0, 8),
                      mermaidCode: stripMermaidFences(d?.mermaidCode),
                  }))
                  .slice(0, isQuick ? 1 : 2)
            : [];

        const validatedDiagrams = [];
        for (const diagram of rawDiagrams) {
            if (isMermaidComplete(diagram.mermaidCode, diagram.diagramType)) {
                validatedDiagrams.push(diagram);
                continue;
            }
            console.warn(
                `Mermaid diagram "${diagram.title}" failed completeness check; retrying in plain-text mode.`
            );
            const repairedCode = await repairDiagramPlainText(
                diagram,
                chapterText,
                chapterMeta,
                isQuick
            );
            if (repairedCode) {
                validatedDiagrams.push({ ...diagram, mermaidCode: repairedCode });
            }
        }

        return {
            overview: String(parsed.overview || '').trim() || `Study notes for ${chapterMeta.title}.`,
            markdownNotes: String(parsed.markdownNotes || '').trim() || String(parsed.overview || '').trim(),
            keyConcepts: Array.isArray(parsed.keyConcepts)
                ? parsed.keyConcepts
                      .filter((c) => c?.term?.trim() && c?.explanation?.trim())
                      .map((c) => ({
                          term: c.term.trim(),
                          explanation: c.explanation.trim(),
                          example: String(c.example || '').trim(),
                      }))
                : [],
            formulasOrCode: Array.isArray(parsed.formulasOrCode)
                ? parsed.formulasOrCode
                      .filter((f) => f?.label?.trim() && f?.content?.trim())
                      .map((f) => ({
                          label: f.label.trim(),
                          content: String(f.content).trim(),
                          language: String(f.language || 'text').trim().toLowerCase(),
                      }))
                : [],
            mnemonics: toStringList(parsed.mnemonics),
            examTips: toStringList(parsed.examTips),
            quickRecap: toStringList(parsed.quickRecap),
            diagrams: validatedDiagrams,
        };
    } catch (error) {
        console.error('Gemini API error (generateChapterNotes):', error);
        throw toServiceError(error, 'Failed to generate chapter study notes');
    }
};

/**
 * Generate flashcards from text (with optional difficulty filter).
 */
export const generateFlashcards = async (text, count = 10, difficulty = 'mixed') => {
    const prompt = `Generate exactly ${count} educational flashcards from the following text.
Each flashcard must have a clear, specific question, a concise accurate answer, and a difficulty level ("easy", "medium", or "hard").
${buildDifficultyInstruction(difficulty)}

Text:
${text.substring(0, 60000)}`;

    try {
        const response = await callGemini({
            model: MODEL_NAME,
            contents: prompt,
            config: {
                responseMimeType: 'application/json',
                responseSchema: {
                    type: Type.ARRAY,
                    items: {
                        type: Type.OBJECT,
                        properties: {
                            question: { type: Type.STRING },
                            answer: { type: Type.STRING },
                            difficulty: {
                                type: Type.STRING,
                                enum: ALLOWED_DIFFICULTIES,
                            },
                        },
                        required: ['question', 'answer', 'difficulty'],
                    },
                },
            },
        });

        const parsed = JSON.parse(response.text || '[]');
        if (!Array.isArray(parsed)) return [];

        return parsed
            .filter((card) => card?.question?.trim() && card?.answer?.trim())
            .map((card) => ({
                question: card.question.trim(),
                answer: card.answer.trim(),
                difficulty: ALLOWED_DIFFICULTIES.includes(card.difficulty)
                    ? card.difficulty
                    : 'medium',
            }))
            .slice(0, count);
    } catch (error) {
        console.error('Gemini API error (generateFlashcards):', error);
        throw toServiceError(error, 'Failed to generate flashcards');
    }
};

/**
 * Generate quiz questions (with optional difficulty filter).
 */
export const generateQuiz = async (text, numQuestions = 5, difficulty = 'mixed') => {
    const prompt = `Generate exactly ${numQuestions} multiple choice questions from the following text.
Each question must have:
- exactly 4 distinct answer options
- correctAnswer set to the EXACT text of one of those 4 options
- a brief explanation grounded in the text
- difficulty ("easy", "medium", or "hard")
${buildDifficultyInstruction(difficulty)}

Text:
${text.substring(0, 60000)}`;

    try {
        const response = await callGemini({
            model: MODEL_NAME,
            contents: prompt,
            config: {
                responseMimeType: 'application/json',
                responseSchema: {
                    type: Type.ARRAY,
                    items: {
                        type: Type.OBJECT,
                        properties: {
                            question: { type: Type.STRING },
                            options: {
                                type: Type.ARRAY,
                                items: { type: Type.STRING },
                            },
                            correctAnswer: { type: Type.STRING },
                            explanation: { type: Type.STRING },
                            difficulty: {
                                type: Type.STRING,
                                enum: ALLOWED_DIFFICULTIES,
                            },
                        },
                        required: ['question', 'options', 'correctAnswer', 'explanation', 'difficulty'],
                    },
                },
            },
        });

        const parsed = JSON.parse(response.text || '[]');
        if (!Array.isArray(parsed)) return [];

        return parsed
            .filter(
                (q) =>
                    q?.question?.trim() &&
                    Array.isArray(q.options) &&
                    q.options.length === 4 &&
                    q.correctAnswer?.trim()
            )
            .map((q) => {
                const options = q.options.map((opt) => opt.trim());
                const rawCorrect = q.correctAnswer.trim();
                const matchedOption = options.find(
                    (opt) => opt.toLowerCase() === rawCorrect.toLowerCase()
                );
                return {
                    question: q.question.trim(),
                    options,
                    correctAnswer: matchedOption || rawCorrect,
                    explanation: (q.explanation || '').trim(),
                    difficulty: ALLOWED_DIFFICULTIES.includes(q.difficulty)
                        ? q.difficulty
                        : 'medium',
                };
            })
            .slice(0, numQuestions);
    } catch (error) {
        console.error('Gemini API error (generateQuiz):', error);
        throw toServiceError(error, 'Failed to generate quiz');
    }
};

/**
 * Generate concise document summary.
 */
export const generateSummary = async (text) => {
    const prompt = `Provide a clear, structured summary of the following text highlighting the main idea, key concepts, and important takeaways using clean Markdown headings and bullet points.

Text:
${text.substring(0, 80000)}`;

    try {
        const response = await callGemini({
            model: MODEL_NAME,
            contents: prompt,
        });

        return response.text || '';
    } catch (error) {
        console.error('Gemini API error (generateSummary):', error);
        throw toServiceError(error, 'Failed to generate summary');
    }
};

/**
 * Chat with document context (chunks include real page numbers when available).
 */
export const chatWithContext = async (question, chunks) => {
    const content = chunks
        .map((c, i) => {
            const pageLabel = c.pageNumber > 0 ? ` (Page ${c.pageNumber})` : '';
            return `[Excerpt ${i + 1}${pageLabel}]\n${c.content || c}`;
        })
        .join('\n\n');

    const prompt = `Based on the following excerpts from a document, analyze the context and answer the user's question clearly using Markdown when helpful.
If the answer is not in the context, say so clearly.

Context:
${content}

Question: ${question}

Answer:`;

    try {
        const response = await callGemini({
            model: MODEL_NAME,
            contents: prompt,
        });
        return response.text || '';
    } catch (error) {
        console.error('Gemini API error (chatWithContext):', error);
        throw toServiceError(error, 'Failed to process chat request');
    }
};

/**
 * Explain a specific concept from the document.
 */
export const explainConcept = async (concept, context) => {
    const prompt = `Explain the concept of "${concept}" based on the following context.
Provide a clear, educational explanation that's easy to understand.
Include a concrete example if relevant.

Context:
${context.substring(0, 20000)}`;

    try {
        const response = await callGemini({
            model: MODEL_NAME,
            contents: prompt,
        });

        return response.text || '';
    } catch (error) {
        console.error('Gemini API error (explainConcept):', error);
        throw toServiceError(error, 'Failed to explain concept');
    }
};

/**
 * Multimodal OCR: extract structured text from 1-10 uploaded note photos in batches of 3.
 * @param {Array<{path: string, mimeType: string, order: number}>} imageFiles
 * @returns {Promise<{text: string, pages: Array<{num: number, text: string}>}>}
 */
export const extractTextFromImages = async (imageFiles) => {
    const sorted = [...imageFiles].sort((a, b) => a.order - b.order);
    const BATCH_SIZE = 3;
    const pages = [];

    try {
        for (let start = 0; start < sorted.length; start += BATCH_SIZE) {
            const batch = sorted.slice(start, start + BATCH_SIZE);
            const parts = [];

            const expectedNums = batch.map((img) => img.order + 1);
            parts.push({
                text: `You are an accurate OCR and note transcription assistant. Transcribe ALL readable text from the following ${batch.length} study note photo(s), in exact order corresponding to imageNumber values [${expectedNums.join(', ')}].

Rules:
- Preserve headings, bullet points, numbered lists, code snippets, tables (as clean text/markdown), mathematical formulas, and labels from handwritten diagrams or whiteboards.
- Do NOT invent or guess unreadable words — mark truly illegible words as [illegible].
- If an image contains a useful diagram or chart, briefly describe its structure and labels clearly so downstream study notes and quizzes can reference it.
- Return one entry per image with its exact imageNumber (${expectedNums.join(', ')}).`,
            });

            for (const img of batch) {
                const buffer = await fs.readFile(img.path);
                parts.push({
                    inlineData: {
                        mimeType: img.mimeType || 'image/jpeg',
                        data: buffer.toString('base64'),
                    },
                });
            }

            const response = await callGemini({
                model: MODEL_NAME,
                contents: [{ role: 'user', parts }],
                config: {
                    responseMimeType: 'application/json',
                    responseSchema: {
                        type: Type.ARRAY,
                        items: {
                            type: Type.OBJECT,
                            properties: {
                                imageNumber: { type: Type.INTEGER },
                                text: { type: Type.STRING },
                            },
                            required: ['imageNumber', 'text'],
                        },
                    },
                },
            });

            const parsed = JSON.parse(response.text || '[]');
            const parsedMap = new Map();
            if (Array.isArray(parsed)) {
                parsed.forEach((item, idx) => {
                    const fallbackNum = expectedNums[idx] ?? start + idx + 1;
                    const num = Number(item?.imageNumber) || fallbackNum;
                    const cleaned = String(item?.text || '').trim();
                    if (cleaned) parsedMap.set(num, cleaned);
                });
            }

            for (const expectedNum of expectedNums) {
                pages.push({
                    num: expectedNum,
                    text: parsedMap.get(expectedNum) || '',
                });
            }
        }

        const nonEmptyPages = pages.filter((p) => p.text.trim().length > 0);
        const combinedText = nonEmptyPages
            .map((p) => `--- Photo ${p.num} ---\n${p.text}`)
            .join('\n\n');

        return {
            text: combinedText,
            pages: nonEmptyPages,
        };
    } catch (error) {
        console.error('Gemini API error (extractTextFromImages):', error);
        throw toServiceError(error, 'Failed to transcribe uploaded note images');
    }
};

/**
 * Topic-Only Study Pack: generate a structured multi-module syllabus and baseline reference notes
 * so users without a PDF or photos get the full Study Notes / Diagrams / Quiz / Flashcard workspace.
 */
export const generateTopicStudyPack = async (
    topic,
    level = 'intermediate',
    chapterCount = 4,
    focusNotes = ''
) => {
    const levelGuidance =
        level === 'beginner'
            ? 'Beginner level: explain from first principles with clear analogies and zero assumed prerequisites.'
            : level === 'interview'
              ? 'Interview Prep level: emphasize architecture, trade-offs, edge cases, common pitfalls, complexity, and interview questions.'
              : 'Intermediate level: balance solid conceptual foundations with practical usage, patterns, and real-world examples.';

    const prompt = `Design a cohesive ${chapterCount}-module study syllabus for learning the topic below.

Topic: ${topic}
Target Level: ${levelGuidance}
${focusNotes ? `Learner Focus Notes: ${focusNotes}\n` : ''}
Requirements:
- Return exactly ${chapterCount} progressive modules ordered from foundational concepts to applied mastery.
- Each module must have:
  - title: crisp descriptive module title (no "Module 1:" prefix needed)
  - summaryHint: concise 1-sentence overview of what the learner will understand
  - keyTopics: 3-6 concise subtopics
  - referenceContent: substantive textbook-style reference material (280-420 words in clean Markdown) with accurate definitions, mechanisms, examples, and key takeaways — this serves as the grounded baseline for study notes, diagrams, flashcards, quizzes, and chat.
- Stay factually accurate and avoid filler.`;

    try {
        const response = await callGemini({
            model: MODEL_NAME,
            contents: prompt,
            config: {
                responseMimeType: 'application/json',
                responseSchema: {
                    type: Type.ARRAY,
                    items: {
                        type: Type.OBJECT,
                        properties: {
                            title: { type: Type.STRING },
                            summaryHint: { type: Type.STRING },
                            keyTopics: {
                                type: Type.ARRAY,
                                items: { type: Type.STRING },
                            },
                            referenceContent: { type: Type.STRING },
                        },
                        required: ['title', 'summaryHint', 'keyTopics', 'referenceContent'],
                    },
                },
            },
        });

        const parsed = JSON.parse(response.text || '[]');
        if (!Array.isArray(parsed) || parsed.length === 0) {
            throw new Error('Model returned an empty syllabus');
        }

        return parsed
            .filter((mod) => mod?.title?.trim() && mod?.referenceContent?.trim())
            .slice(0, chapterCount)
            .map((mod) => ({
                title: mod.title.trim(),
                summaryHint: String(mod.summaryHint || '').trim(),
                keyTopics: Array.isArray(mod.keyTopics)
                    ? mod.keyTopics.map((t) => String(t).trim()).filter(Boolean).slice(0, 8)
                    : [],
                referenceContent: String(mod.referenceContent).trim(),
            }));
    } catch (error) {
        console.error('Gemini API error (generateTopicStudyPack):', error);
        throw toServiceError(error, 'Failed to generate topic study pack');
    }
};
