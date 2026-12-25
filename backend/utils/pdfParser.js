import fs from 'fs/promises';
// Import CanvasFactory BEFORE pdf-parse (fixes DOMMatrix error in Node)
import { CanvasFactory } from 'pdf-parse/worker';
import { PDFParse } from 'pdf-parse';

/**
 * Extract full text and per-page text with real 1-indexed page numbers from a PDF file.
 * @param {string} filePath - Local temporary path to PDF file
 * @returns {Promise<{text: string, pages: Array<{num: number, text: string}>, numPages: number, info: unknown}>}
 */
export const extractTextFromPDF = async (filePath) => {
    let parser = null;

    try {
        const dataBuffer = await fs.readFile(filePath);
        parser = new PDFParse({ data: dataBuffer, CanvasFactory });
        const result = await parser.getText();

        const rawPages = Array.isArray(result.pages) ? result.pages : [];
        const pages = rawPages
            .map((page, index) => ({
                num: typeof page.num === 'number' && page.num > 0 ? page.num : index + 1,
                text: (page.text || '').replace(/\r\n/g, '\n').trim(),
            }))
            .filter((page) => page.text.length > 0);

        const numPages = result.total ?? (rawPages.length || (result.text?.trim() ? 1 : 0));

        return {
            text: result.text || pages.map((p) => p.text).join('\n\n'),
            pages,
            numPages,
            info: result.info,
        };
    } catch (error) {
        console.error('PDF parsing error:', error);
        throw new Error('Failed to extract text from PDF: ' + error.message);
    } finally {
        if (parser) {
            await parser.destroy().catch(() => {});
        }
    }
};
