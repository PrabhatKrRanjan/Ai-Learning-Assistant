import Document from '../models/Document.js';
import Flashcard from '../models/Flashcard.js';
import Quiz from '../models/Quiz.js';
import ChatHistory from '../models/ChatHistory.js';
import StudyNote from '../models/StudyNote.js';
import AIAction from '../models/AIAction.js';
import * as geminiService from '../utils/geminiService.js';
import {
    buildOutlineInput,
    extractTextForPageRange,
    findRelevantChunks,
    getEffectivePageCount,
} from '../utils/textChunker.js';

/**
 * Helper to fetch an owned, ready document or return null.
 */
const findReadyDocument = async (documentId, userId) => {
    return Document.findOne({ _id: documentId, userId, status: 'ready' });
};

/**
 * Resolve source text and optional chapter metadata when chapterIndex is provided.
 */
const resolveChapterScope = (document, chapterIndex) => {
    if (chapterIndex === undefined || chapterIndex === null || chapterIndex === '') {
        return {
            sourceText: document.extractedText || '',
            chapterMeta: null,
        };
    }

    const idx = Number(chapterIndex);
    const chapter = document.chapters?.find((c) => c.chapterIndex === idx);
    if (!chapter) {
        return { error: 'Selected chapter was not found in document outline' };
    }

    return {
        sourceText: extractTextForPageRange(document, chapter.startPage, chapter.endPage),
        chapterMeta: chapter,
    };
};

/**
 * @desc    Pass 1: Detect chapter outline with exact page ranges for a document
 * @route   POST /api/ai/generate-outline
 * @access  Private
 */
export const generateOutline = async (req, res, next) => {
    try {
        const { documentId, force = false } = req.body;

        if (!documentId) {
            return res.status(400).json({
                success: false,
                error: 'Please provide documentId',
                statusCode: 400,
            });
        }

        const document = await findReadyDocument(documentId, req.user._id);
        if (!document) {
            return res.status(404).json({
                success: false,
                error: 'Document not found or not ready',
                statusCode: 404,
            });
        }

        // Return cached outline immediately unless force regeneration requested
        if (!force && document.outlineStatus === 'ready' && document.chapters?.length > 0) {
            return res.status(200).json({
                success: true,
                data: {
                    documentId: document._id,
                    numPages: getEffectivePageCount(document),
                    outlineStatus: document.outlineStatus,
                    chapters: document.chapters,
                    cached: true,
                },
                message: 'Chapter outline retrieved from cache',
            });
        }

        document.outlineStatus = 'generating';
        await document.save();

        try {
            const { outlineText, numPages } = buildOutlineInput(document);
            const chapters = await geminiService.generateChapterOutline(outlineText, numPages);

            // If regenerating outline, clear old cached chapter notes so mapping stays strictly consistent
            if (force) {
                await StudyNote.deleteMany({ documentId: document._id, userId: req.user._id });
            }

            document.chapters = chapters;
            document.numPages = numPages;
            document.outlineStatus = 'ready';
            await document.save();

            return res.status(200).json({
                success: true,
                data: {
                    documentId: document._id,
                    numPages,
                    outlineStatus: 'ready',
                    chapters: document.chapters,
                    cached: false,
                },
                message: 'Chapter outline generated successfully',
            });
        } catch (err) {
            document.outlineStatus = document.chapters?.length > 0 ? 'ready' : 'failed';
            await document.save();
            throw err;
        }
    } catch (error) {
        next(error);
    }
};

/**
 * @desc    Pass 2: Generate (or retrieve cached) structured notes + Mermaid diagrams for one chapter
 * @route   POST /api/ai/generate-chapter-note
 * @access  Private
 */
export const generateChapterNote = async (req, res, next) => {
    try {
        const { documentId, chapterIndex, force = false } = req.body;

        if (!documentId || chapterIndex === undefined || chapterIndex === null) {
            return res.status(400).json({
                success: false,
                error: 'Please provide documentId and chapterIndex',
                statusCode: 400,
            });
        }

        // Always store one detailed guide per chapter (avoids duplicate token usage)
        const idx = Number(chapterIndex);

        const document = await findReadyDocument(documentId, req.user._id);
        if (!document) {
            return res.status(404).json({
                success: false,
                error: 'Document not found or not ready',
                statusCode: 404,
            });
        }

        const chapter = document.chapters?.find((c) => c.chapterIndex === idx);
        if (!chapter) {
            return res.status(404).json({
                success: false,
                error: 'Chapter not found. Please generate the chapter outline first.',
                statusCode: 404,
            });
        }

        // Return cached note without consuming Gemini tokens
        if (!force) {
            const existing = await StudyNote.findOne({
                userId: req.user._id,
                documentId: document._id,
                chapterIndex: idx,
                depth: 'detailed',
            });
            if (existing) {
                return res.status(200).json({
                    success: true,
                    data: existing,
                    cached: true,
                    message: 'Study note retrieved from cache',
                });
            }
        }

        const chapterText = extractTextForPageRange(document, chapter.startPage, chapter.endPage);
        if (!chapterText?.trim()) {
            return res.status(400).json({
                success: false,
                error: 'No readable text found for this chapter page range',
                statusCode: 400,
            });
        }

        const generated = await geminiService.generateChapterNotes(chapterText, chapter, safeDepth);

        const note = await StudyNote.findOneAndUpdate(
            {
                userId: req.user._id,
                documentId: document._id,
                chapterIndex: idx,
                depth: 'detailed',
            },
            {
                userId: req.user._id,
                documentId: document._id,
                chapterIndex: idx,
                title: chapter.title,
                startPage: chapter.startPage,
                endPage: chapter.endPage,
                depth: 'detailed',
                ...generated,
                generatedAt: new Date(),
            },
            {
                returnDocument: 'after',
                upsert: true,
                runValidators: true,
                setDefaultsOnInsert: true,
            }
        );

        return res.status(201).json({
            success: true,
            data: note,
            cached: false,
            message: 'Chapter study notes generated successfully',
        });
    } catch (error) {
        next(error);
    }
};

/**
 * @desc    Fetch document chapter outline and all cached StudyNote records
 * @route   GET /api/ai/study-notes/:documentId
 * @access  Private
 */
export const getStudyNotes = async (req, res, next) => {
    try {
        const { documentId } = req.params;

        const document = await Document.findOne({ _id: documentId, userId: req.user._id }).select(
            'title sourceType topicMeta numPages outlineStatus chapters status chunks.pageNumber extractedText'
        );

        if (!document) {
            return res.status(404).json({
                success: false,
                error: 'Document not found',
                statusCode: 404,
            });
        }

        const notes = await StudyNote.find({
            userId: req.user._id,
            documentId: document._id,
            depth: 'detailed',
        }).sort({ chapterIndex: 1 });

        const sourceType = document.sourceType || 'pdf';
        const hasRealPages =
            sourceType === 'topic' ||
            (Array.isArray(document.chunks) && document.chunks.some((c) => c.pageNumber > 0));

        return res.status(200).json({
            success: true,
            data: {
                documentId: document._id,
                title: document.title,
                sourceType,
                topicMeta: document.topicMeta || null,
                status: document.status,
                numPages: getEffectivePageCount(document),
                hasRealPages,
                outlineStatus: document.outlineStatus || 'none',
                chapters: document.chapters || [],
                notes,
            },
        });
    } catch (error) {
        next(error);
    }
};

/**
 * @desc    Delete a single cached chapter study note
 * @route   DELETE /api/ai/study-notes/:noteId
 * @access  Private
 */
export const deleteStudyNote = async (req, res, next) => {
    try {
        const note = await StudyNote.findOne({
            _id: req.params.noteId,
            userId: req.user._id,
        });

        if (!note) {
            return res.status(404).json({
                success: false,
                error: 'Study note not found',
                statusCode: 404,
            });
        }

        await note.deleteOne();

        return res.status(200).json({
            success: true,
            message: 'Study note deleted successfully',
        });
    } catch (error) {
        next(error);
    }
};

/**
 * @desc    Flashcards from document (or specific chapter with difficulty)
 * @route   POST /api/ai/generate-flashcards
 * @access  Private
 */
export const generateFlashcards = async (req, res, next) => {
    try {
        const { documentId, count = 10, chapterIndex, difficulty = 'mixed' } = req.body;

        if (!documentId) {
            return res.status(400).json({
                success: false,
                error: 'Please provide documentId',
                statusCode: 400,
            });
        }

        const document = await findReadyDocument(documentId, req.user._id);
        if (!document) {
            return res.status(404).json({
                success: false,
                error: 'Document not found or not ready',
                statusCode: 404,
            });
        }

        const scope = resolveChapterScope(document, chapterIndex);
        if (scope.error) {
            return res.status(404).json({
                success: false,
                error: scope.error,
                statusCode: 404,
            });
        }

        const cards = await geminiService.generateFlashcards(
            scope.sourceText,
            parseInt(count, 10) || 10,
            difficulty
        );

        const flashcardSet = await Flashcard.create({
            userId: req.user._id,
            documentId: document._id,
            chapterIndex: scope.chapterMeta ? scope.chapterMeta.chapterIndex : null,
            chapterTitle: scope.chapterMeta ? scope.chapterMeta.title : null,
            cards: cards.map((card) => ({
                question: card.question,
                answer: card.answer,
                difficulty: card.difficulty,
                reviewCount: 0,
                isStarred: false,
            })),
        });

        res.status(201).json({
            success: true,
            message: 'Flashcards created successfully',
            data: flashcardSet,
        });
    } catch (error) {
        next(error);
    }
};

/**
 * @desc    Quiz from document (or specific chapter with difficulty)
 * @route   POST /api/ai/generate-quiz
 * @access  Private
 */
export const generateQuiz = async (req, res, next) => {
    try {
        const { documentId, numQuestions = 10, title, chapterIndex, difficulty = 'mixed' } = req.body;

        if (!documentId) {
            return res.status(400).json({
                success: false,
                error: 'Please provide documentId',
                statusCode: 400,
            });
        }

        const document = await findReadyDocument(documentId, req.user._id);
        if (!document) {
            return res.status(404).json({
                success: false,
                error: 'Document not found or not ready',
                statusCode: 404,
            });
        }

        const scope = resolveChapterScope(document, chapterIndex);
        if (scope.error) {
            return res.status(404).json({
                success: false,
                error: scope.error,
                statusCode: 404,
            });
        }

        const questions = await geminiService.generateQuiz(
            scope.sourceText,
            parseInt(numQuestions, 10) || 10,
            difficulty
        );

        const defaultTitle = scope.chapterMeta
            ? `${scope.chapterMeta.title} - Quiz`
            : `${document.title} - Quiz`;

        const quiz = await Quiz.create({
            userId: req.user._id,
            documentId: document._id,
            chapterIndex: scope.chapterMeta ? scope.chapterMeta.chapterIndex : null,
            chapterTitle: scope.chapterMeta ? scope.chapterMeta.title : null,
            title: title || defaultTitle,
            questions,
            totalQuestions: questions.length,
            userAnswers: [],
            score: 0,
        });

        res.status(201).json({
            success: true,
            data: quiz,
            message: 'Quiz generated successfully',
        });
    } catch (error) {
        next(error);
    }
};

/**
 * @desc    Generate Document Summary
 * @route   POST /api/ai/generate-summary
 * @access  Private
 */
export const generateSummary = async (req, res, next) => {
    try {
        const { documentId } = req.body;

        if (!documentId) {
            return res.status(400).json({
                success: false,
                error: 'Please provide documentId',
                statusCode: 400,
            });
        }

        const document = await findReadyDocument(documentId, req.user._id);
        if (!document) {
            return res.status(404).json({
                success: false,
                error: 'Document not found or not ready',
                statusCode: 404,
            });
        }

        const summary = await geminiService.generateSummary(document.extractedText || '');

        const savedAction = await AIAction.create({
            userId: req.user._id,
            documentId: document._id,
            type: 'summary',
            prompt: 'Document Summary',
            response: summary,
            relevantChunks: [],
            relevantPages: [],
        });

        res.status(200).json({
            success: true,
            data: {
                _id: savedAction._id,
                documentId: document._id,
                title: document.title,
                type: savedAction.type,
                prompt: savedAction.prompt,
                summary,
                response: savedAction.response,
                relevantChunks: savedAction.relevantChunks,
                relevantPages: savedAction.relevantPages,
                createdAt: savedAction.createdAt,
            },
            message: 'Summary generated successfully',
        });
    } catch (error) {
        next(error);
    }
};

/**
 * @desc    Chat with AI about document (returns real page citations when available)
 * @route   POST /api/ai/chat
 * @access  Private
 */
export const chat = async (req, res, next) => {
    try {
        const { documentId, question } = req.body;
        if (!documentId || !question) {
            return res.status(400).json({
                success: false,
                error: 'Please provide documentId and question',
                statusCode: 400,
            });
        }

        const document = await findReadyDocument(documentId, req.user._id);
        if (!document) {
            return res.status(404).json({
                success: false,
                error: 'Document not found',
                statusCode: 404,
            });
        }

        const relevantChunks = findRelevantChunks(document.chunks, question, 3);
        const chunkIndices = relevantChunks.map((c) => c.chunkIndex);
        const relevantPages = [...new Set(relevantChunks.map((c) => c.pageNumber).filter((p) => p > 0))].sort(
            (a, b) => a - b
        );

        let chatHistory = await ChatHistory.findOne({
            userId: req.user._id,
            documentId: document._id,
        });

        if (!chatHistory) {
            chatHistory = await ChatHistory.create({
                userId: req.user._id,
                documentId: document._id,
                messages: [],
            });
        }

        const answer = await geminiService.chatWithContext(question, relevantChunks);

        chatHistory.messages.push(
            {
                role: 'user',
                content: question,
                timestamp: new Date(),
                relevantChunks: [],
                relevantPages: [],
            },
            {
                role: 'assistant',
                content: answer,
                timestamp: new Date(),
                relevantChunks: chunkIndices,
                relevantPages,
            }
        );

        await chatHistory.save();

        res.status(200).json({
            success: true,
            data: {
                question,
                answer,
                relevantChunks: chunkIndices,
                relevantPages,
                chatHistoryId: chatHistory._id,
            },
            message: 'Response generated successfully',
        });
    } catch (error) {
        next(error);
    }
};

/**
 * @desc    Explain a concept from document
 * @route   POST /api/ai/explain-concept
 * @access  Private
 */
export const explainConcept = async (req, res, next) => {
    try {
        const { documentId, concept } = req.body;
        if (!documentId || !concept) {
            return res.status(400).json({
                success: false,
                error: 'Please provide documentId and concept',
                statusCode: 400,
            });
        }

        const document = await findReadyDocument(documentId, req.user._id);
        if (!document) {
            return res.status(404).json({
                success: false,
                error: 'Document not found',
                statusCode: 404,
            });
        }

        const cleanConcept = concept.trim();
        const relevantChunks = findRelevantChunks(document.chunks, cleanConcept, 3);
        const chunkIndices = relevantChunks.map((c) => c.chunkIndex);
        const relevantPages = [...new Set(relevantChunks.map((c) => c.pageNumber).filter((p) => p > 0))].sort(
            (a, b) => a - b
        );
        const context = relevantChunks.map((c) => c.content).join('\n\n');
        const explanation = await geminiService.explainConcept(cleanConcept, context);

        const savedAction = await AIAction.create({
            userId: req.user._id,
            documentId: document._id,
            type: 'explain',
            prompt: cleanConcept,
            response: explanation,
            relevantChunks: chunkIndices,
            relevantPages,
        });

        res.status(200).json({
            success: true,
            data: {
                _id: savedAction._id,
                documentId: document._id,
                type: savedAction.type,
                prompt: savedAction.prompt,
                concept: cleanConcept,
                explanation,
                response: savedAction.response,
                relevantChunks: chunkIndices,
                relevantPages,
                createdAt: savedAction.createdAt,
            },
            message: 'Explanation generated successfully',
        });
    } catch (error) {
        next(error);
    }
};

/**
 * @desc    Get saved AI Actions history (summaries & concept explanations) for a document
 * @route   GET /api/ai/actions-history/:documentId
 * @access  Private
 */
export const getAIActionHistory = async (req, res, next) => {
    try {
        const { documentId } = req.params;
        const { type } = req.query;

        if (!documentId) {
            return res.status(400).json({
                success: false,
                error: 'Please provide documentId',
                statusCode: 400,
            });
        }

        const filter = {
            userId: req.user._id,
            documentId,
        };

        if (type === 'summary' || type === 'explain') {
            filter.type = type;
        }

        const history = await AIAction.find(filter).sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            count: history.length,
            data: history,
            message: 'AI Actions history retrieved successfully',
        });
    } catch (error) {
        next(error);
    }
};

/**
 * @desc    Delete a single saved AI Action entry
 * @route   DELETE /api/ai/actions-history/:actionId
 * @access  Private
 */
export const deleteAIAction = async (req, res, next) => {
    try {
        const action = await AIAction.findOne({
            _id: req.params.actionId,
            userId: req.user._id,
        });

        if (!action) {
            return res.status(404).json({
                success: false,
                error: 'Saved AI action not found',
                statusCode: 404,
            });
        }

        await action.deleteOne();

        return res.status(200).json({
            success: true,
            message: 'Saved AI action deleted successfully',
        });
    } catch (error) {
        next(error);
    }
};

/**
 * @desc    Get chat history for a document
 * @route   GET /api/ai/chat-history/:documentId
 * @access  Private
 */
export const getChatHistory = async (req, res, next) => {
    try {
        const { documentId } = req.params;

        if (!documentId) {
            return res.status(400).json({
                success: false,
                error: 'Please provide documentId',
                statusCode: 400,
            });
        }

        const chatHistory = await ChatHistory.findOne({
            userId: req.user._id,
            documentId,
        }).select('messages');

        if (!chatHistory) {
            return res.status(200).json({
                success: true,
                data: [],
                message: 'No chat history found for this document',
            });
        }

        res.status(200).json({
            success: true,
            data: chatHistory.messages,
            message: 'Chat history retrieved successfully',
        });
    } catch (error) {
        next(error);
    }
};
