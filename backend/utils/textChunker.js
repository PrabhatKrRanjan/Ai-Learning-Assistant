const SYNTHETIC_PAGE_CHARS = 2500;

/**
 * Normalize whitespace while preserving paragraph breaks (\n\n).
 * @param {string} text
 * @returns {string}
 */
const normalizeText = (text) => {
    if (!text || typeof text !== 'string') return '';
    return text
        .replace(/\r\n/g, '\n')
        .replace(/[ \t]+/g, ' ')
        .replace(/\n{3,}/g, '\n\n')
        .replace(/\n /g, '\n')
        .replace(/ \n/g, '\n')
        .trim();
};

/**
 * Split a single text block into overlapping word chunks tagged with a pageNumber.
 * @param {string} text
 * @param {number} chunkSize
 * @param {number} overlap
 * @param {number} pageNumber
 * @param {number} startChunkIndex
 * @returns {Array<{content: string, chunkIndex: number, pageNumber: number}>}
 */
const splitTextIntoChunks = (text, chunkSize, overlap, pageNumber, startChunkIndex) => {
    const cleanedText = normalizeText(text);
    if (!cleanedText) return [];

    const paragraphs = cleanedText.split('\n\n').filter((p) => p.trim());
    const chunks = [];
    let currentChunk = [];
    let currentWordCount = 0;
    let chunkIndex = startChunkIndex;

    const pushWordsChunk = (words) => {
        const step = Math.max(1, chunkSize - overlap);
        for (let i = 0; i < words.length; i += step) {
            const slice = words.slice(i, i + chunkSize);
            if (slice.length > 0) {
                chunks.push({
                    content: slice.join(' '),
                    chunkIndex: chunkIndex++,
                    pageNumber,
                });
            }
            if (i + chunkSize >= words.length) break;
        }
    };

    for (const paragraph of paragraphs) {
        const words = paragraph.trim().split(/\s+/).filter(Boolean);
        const wordCount = words.length;

        if (wordCount > chunkSize) {
            if (currentChunk.length > 0) {
                chunks.push({
                    content: currentChunk.join('\n\n'),
                    chunkIndex: chunkIndex++,
                    pageNumber,
                });
                currentChunk = [];
                currentWordCount = 0;
            }
            pushWordsChunk(words);
            continue;
        }

        if (currentWordCount + wordCount > chunkSize && currentChunk.length > 0) {
            chunks.push({
                content: currentChunk.join('\n\n'),
                chunkIndex: chunkIndex++,
                pageNumber,
            });
            const prevWords = currentChunk.join(' ').split(/\s+/).filter(Boolean);
            const overlapText = prevWords.slice(-Math.min(overlap, prevWords.length)).join(' ');
            currentChunk = [overlapText, paragraph.trim()];
            currentWordCount = overlapText.split(/\s+/).filter(Boolean).length + wordCount;
        } else {
            currentChunk.push(paragraph.trim());
            currentWordCount += wordCount;
        }
    }

    if (currentChunk.length > 0) {
        chunks.push({
            content: currentChunk.join('\n\n'),
            chunkIndex: chunkIndex++,
            pageNumber,
        });
    }

    if (chunks.length === 0) {
        pushWordsChunk(cleanedText.split(/\s+/).filter(Boolean));
    }

    return chunks;
};

/**
 * Split full text into chunks (backward-compatible fallback when per-page data is unavailable).
 * @param {string} text
 * @param {number} chunkSize
 * @param {number} overlap
 * @returns {Array<{content: string, chunkIndex: number, pageNumber: number}>}
 */
export const chunkText = (text, chunkSize = 500, overlap = 50) => {
    return splitTextIntoChunks(text, chunkSize, overlap, 1, 0);
};

/**
 * Split per-page PDF text into chunks while preserving real 1-indexed page numbers.
 * @param {Array<{num: number, text: string}>} pages
 * @param {number} chunkSize
 * @param {number} overlap
 * @returns {Array<{content: string, chunkIndex: number, pageNumber: number}>}
 */
export const chunkPages = (pages, chunkSize = 500, overlap = 50) => {
    if (!Array.isArray(pages) || pages.length === 0) return [];

    const allChunks = [];
    let nextIndex = 0;

    for (const page of pages) {
        const pageNum = typeof page.num === 'number' && page.num > 0 ? page.num : 1;
        const pageChunks = splitTextIntoChunks(page.text, chunkSize, overlap, pageNum, nextIndex);
        allChunks.push(...pageChunks);
        nextIndex += pageChunks.length;
    }

    return allChunks;
};

/**
 * Check whether a document has real per-page numbers saved on its chunks.
 * Legacy documents created before page extraction have pageNumber === 0.
 * @param {Object} document
 * @returns {boolean}
 */
const hasRealPages = (document) =>
    Array.isArray(document?.chunks) && document.chunks.some((c) => c.pageNumber > 0);

/**
 * Build synthetic page slices for legacy documents that only have extractedText.
 * @param {string} extractedText
 * @returns {Array<{num: number, text: string}>}
 */
const buildSyntheticPages = (extractedText) => {
    const cleaned = normalizeText(extractedText);
    if (!cleaned) return [];

    const pages = [];
    for (let i = 0; i < cleaned.length; i += SYNTHETIC_PAGE_CHARS) {
        pages.push({
            num: pages.length + 1,
            text: cleaned.slice(i, i + SYNTHETIC_PAGE_CHARS),
        });
    }
    return pages;
};

/**
 * Group chunks into ordered per-page entries (real or synthetic fallback for legacy docs).
 * @param {Object} document
 * @returns {Array<{num: number, text: string}>}
 */
export const getDocumentPages = (document) => {
    if (hasRealPages(document)) {
        const pageMap = new Map();
        for (const chunk of document.chunks) {
            const p = chunk.pageNumber > 0 ? chunk.pageNumber : 1;
            const existing = pageMap.get(p);
            pageMap.set(p, existing ? `${existing}\n\n${chunk.content}` : chunk.content);
        }
        return Array.from(pageMap.entries())
            .sort((a, b) => a[0] - b[0])
            .map(([num, text]) => ({ num, text }));
    }

    return buildSyntheticPages(document?.extractedText || '');
};

/**
 * Determine total page count for a document (real or synthetic for legacy docs).
 * @param {Object} document
 * @returns {number}
 */
export const getEffectivePageCount = (document) => {
    if (document?.numPages > 0) return document.numPages;
    const pages = getDocumentPages(document);
    return pages.length > 0 ? pages[pages.length - 1].num : 1;
};

/**
 * Build compact, page-marked input for chapter outline detection.
 * Keeps full text for small/medium PDFs; for huge books, sends TOC/front pages
 * plus heading-like lines and evenly sampled page excerpts so every page range is represented.
 * @param {Object} document
 * @param {number} maxChars
 * @returns {{outlineText: string, numPages: number}}
 */
export const buildOutlineInput = (document, maxChars = 100000) => {
    const pages = getDocumentPages(document);
    const numPages = getEffectivePageCount(document);

    const fullMarked = pages.map((p) => `[PAGE ${p.num}]\n${p.text}`).join('\n\n');
    if (fullMarked.length <= maxChars) {
        return { outlineText: fullMarked, numPages };
    }

    // Huge book mode: preserve full front matter (TOC), then headings + first/last snippet per page
    const headingRegex = /^(chapter\s+\d+|part\s+\d+|unit\s+\d+|section\s+\d+|\d+(\.\d+)*\s+[A-Z]|[A-Z][A-Z\s:&-]{4,50}$)/i;
    const compactSections = pages.map((p, idx) => {
        if (idx < 8) {
            return `[PAGE ${p.num}]\n${p.text.slice(0, 2200)}`;
        }
        const lines = p.text.split('\n').map((l) => l.trim()).filter(Boolean);
        const headings = lines.filter((l) => headingRegex.test(l) && l.length < 90).slice(0, 5);
        const preview = p.text.replace(/\s+/g, ' ').slice(0, 320);
        const body = headings.length > 0 ? `Headings: ${headings.join(' | ')}\nExcerpt: ${preview}` : `Excerpt: ${preview}`;
        return `[PAGE ${p.num}]\n${body}`;
    });

    return {
        outlineText: compactSections.join('\n\n').slice(0, maxChars),
        numPages,
    };
};

/**
 * Extract the text corresponding to an inclusive [startPage, endPage] range.
 * @param {Object} document
 * @param {number} startPage
 * @param {number} endPage
 * @returns {string}
 */
export const extractTextForPageRange = (document, startPage, endPage) => {
    const pages = getDocumentPages(document);
    const filtered = pages.filter((p) => p.num >= startPage && p.num <= endPage);
    if (filtered.length === 0) {
        return (document?.extractedText || '').slice(0, 120000);
    }
    return filtered.map((p) => `[PAGE ${p.num}]\n${p.text}`).join('\n\n');
};

/**
 * Find relevant chunks based on keyword matching (RAG-lite retrieval).
 * @param {Array<Object>} chunks
 * @param {string} query
 * @param {number} maxChunks
 * @returns {Array<Object>}
 */
export const findRelevantChunks = (chunks, query, maxChunks = 3) => {
    if (!chunks || chunks.length === 0 || !query) {
        return [];
    }

    const stopWords = new Set([
        'the', 'is', 'at', 'which', 'on', 'a', 'an', 'and', 'or', 'but',
        'in', 'with', 'to', 'for', 'of', 'as', 'by', 'this', 'that', 'it',
        'what', 'how', 'why', 'when', 'where', 'who', 'does', 'can', 'are',
        'tell', 'about', 'explain', 'define',
    ]);

    const queryWords = query
        .toLowerCase()
        .split(/[\s\-_/]+/)
        .map((w) => w.replace(/[^a-z0-9]/g, ''))
        .filter((w) => w.length > 2 && !stopWords.has(w));

    if (queryWords.length === 0) {
        return chunks.slice(0, maxChunks).map((chunk) => ({
            content: chunk.content,
            chunkIndex: chunk.chunkIndex,
            pageNumber: chunk.pageNumber,
            _id: chunk._id || undefined,
        }));
    }

    const scoredChunks = chunks.map((chunk, index) => {
        const content = chunk.content.toLowerCase();
        const contentWords = content.split(/\s+/).length || 1;
        let score = 0;

        for (const word of queryWords) {
            const exactMatches = (content.match(new RegExp(`\\b${word}\\b`, 'g')) || []).length;
            score += exactMatches * 3;

            const partialMatches = (content.match(new RegExp(word, 'g')) || []).length;
            score += Math.max(0, partialMatches - exactMatches) * 1.5;
        }

        const uniqueWordsFound = queryWords.filter((word) => content.includes(word)).length;
        if (uniqueWordsFound > 1) {
            score += uniqueWordsFound * 2;
        }

        const normalizedScore = score / Math.sqrt(contentWords);
        const positionBonus = 1 - (index / chunks.length) * 0.1;

        return {
            content: chunk.content,
            chunkIndex: chunk.chunkIndex,
            pageNumber: chunk.pageNumber,
            _id: chunk._id,
            score: normalizedScore * positionBonus,
            matchedWords: uniqueWordsFound,
        };
    });

    return scoredChunks
        .filter((chunk) => chunk.score > 0)
        .sort((a, b) => {
            if (b.score !== a.score) return b.score - a.score;
            if (b.matchedWords !== a.matchedWords) return b.matchedWords - a.matchedWords;
            return a.chunkIndex - b.chunkIndex;
        })
        .slice(0, maxChunks);
};
