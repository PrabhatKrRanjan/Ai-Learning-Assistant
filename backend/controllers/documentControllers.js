import Document from '../models/Document.js';
import Flashcard from '../models/Flashcard.js';
import Quiz from '../models/Quiz.js';
import ChatHistory from '../models/ChatHistory.js';
import StudyNote from '../models/StudyNote.js';
import AIAction from '../models/AIAction.js';
import cloudinary, { isCloudinaryConfigured } from '../config/cloudinary.js';
import { extractTextFromPDF } from '../utils/pdfParser.js';
import { extractTextFromImages, generateTopicStudyPack } from '../utils/geminiService.js';
import { chunkPages, chunkText } from '../utils/textChunker.js';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// @desc    Upload PDF document
// @route   POST /documents/upload
// @access  Private
export const uploadDocument = async (req, res, next) => {
    try {
        if(!req.file) {
            return res.status(400).json({
                success: false,
                error: 'Please upload a PDF file',
                statusCode: 400
            })
        }

        const { title } = req.body;

        if (!title) {
            // Delete uploaded file if no title provided
            await fs.unlink(req.file.path);
            return res.status(400).json({
                success: false,
                error: 'Please provide a document title',
                statusCode: 400
            })
        }

        if (!isCloudinaryConfigured()) {
            await fs.unlink(req.file.path).catch(() => {});
            return res.status(500).json({
                success: false,
                error: 'Cloudinary is not configured. Please set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in backend/.env',
                statusCode: 500,
            });
        }

        // Upload PDF to Cloudinary
        const uploadResult = await cloudinary.uploader.upload(req.file.path, {
            folder: 'ai-learning-assistant/documents',
            resource_type: 'auto',
            access_mode: 'public',
        });

        // Create document record with Cloudinary URL
        const document = await Document.create({
            userId: req.user._id,
            sourceType: 'pdf',
            title,
            fileName: req.file.originalname,
            filePath: uploadResult.secure_url,
            cloudinaryPublicId: uploadResult.public_id,
            cloudinaryResourceType: uploadResult.resource_type || 'raw',
            fileSize: req.file.size,
            status: 'processing'
        });

        // Process PDF in background from temp file, then clean up temp file
        processPDF(document._id, req.file.path).catch(err => {
            console.error('PDF processing error', err);
        })
        res.status(201).json({
            success: true,
            data: document,
            message: 'Document uploaded successfully. Processing in progress...'
        })

    } catch (error) {
        // Clean up file on error
        if (req.file) {
            await fs.unlink(req.file.path).catch(() => {});
        }
        next(error)
    }
}

// Helper function to process PDF

const processPDF = async (documentId, filePath) => {
    try {
        const { text, pages, numPages } = await extractTextFromPDF(filePath);

        if (!text?.trim()) throw new Error('No text extracted from PDF');

        // Preserve real 1-indexed page numbers on every chunk (fallback to chunkText if pages missing)
        const chunks = pages.length > 0 ? chunkPages(pages, 500, 50) : chunkText(text, 500, 50);

        // Update document
        await Document.findByIdAndUpdate(documentId, {
            extractedText: text,
            chunks,
            numPages: numPages || pages.length || 1,
            status: 'ready',
        });

        console.log(`Document ${documentId} processed successfully (${numPages} pages, ${chunks.length} chunks)`);
    } catch (error) {
        console.error(`Error processing document ${documentId}`, error)
        try {
            await Document.findByIdAndUpdate(documentId, {
                status: 'failed'
            });
        } catch (dbError) {
            console.error('Failed to update document status', dbError);
        }
    } finally {
        // Always clean up the temporary local file since PDF is stored on Cloudinary
        await fs.unlink(filePath).catch(() => {});
    }
};

// @desc    Upload 1-10 note photos and extract text via Gemini Vision OCR
// @route   POST /api/documents/upload-images
// @access  Private
export const uploadImages = async (req, res, next) => {
    const files = Array.isArray(req.files) ? req.files : [];
    const uploadedCloudinary = [];

    const cleanupLocalFiles = async () => {
        await Promise.allSettled(files.map((f) => fs.unlink(f.path)));
    };

    try {
        if (files.length === 0) {
            return res.status(400).json({
                success: false,
                error: 'Please upload at least one image (JPEG, PNG, or WEBP)',
                statusCode: 400,
            });
        }

        const title = String(req.body?.title || '').trim();
        if (!title) {
            await cleanupLocalFiles();
            return res.status(400).json({
                success: false,
                error: 'Please provide a title for your notes',
                statusCode: 400,
            });
        }

        if (!isCloudinaryConfigured()) {
            await cleanupLocalFiles();
            return res.status(500).json({
                success: false,
                error: 'Cloudinary is not configured. Please set Cloudinary environment variables.',
                statusCode: 500,
            });
        }

        // Upload images sequentially in user-chosen order so rollback stays exact on partial failure
        for (let i = 0; i < files.length; i++) {
            const file = files[i];
            const uploadResult = await cloudinary.uploader.upload(file.path, {
                folder: 'ai-learning-assistant/note-images',
                resource_type: 'image',
                access_mode: 'public',
            });
            uploadedCloudinary.push({
                url: uploadResult.secure_url,
                publicId: uploadResult.public_id,
                resourceType: uploadResult.resource_type || 'image',
                originalName: file.originalname,
                fileSize: file.size,
                order: i,
            });
        }

        const totalSize = files.reduce((sum, f) => sum + (f.size || 0), 0);

        const document = await Document.create({
            userId: req.user._id,
            sourceType: 'images',
            title,
            fileName: `${files.length} photo${files.length === 1 ? '' : 's'}`,
            filePath: uploadedCloudinary[0].url,
            cloudinaryPublicId: null,
            cloudinaryResourceType: 'image',
            fileSize: totalSize,
            sourceImages: uploadedCloudinary,
            numPages: files.length,
            status: 'processing',
        });

        // Process Vision OCR in background, then delete temp files
        processImages(
            document._id,
            files.map((f, idx) => ({ path: f.path, mimeType: f.mimetype, order: idx }))
        ).catch((err) => {
            console.error('Image OCR processing error', err);
        });

        res.status(201).json({
            success: true,
            data: document,
            message: 'Photos uploaded successfully. Transcribing notes in background...',
        });
    } catch (error) {
        // Roll back any Cloudinary uploads if a later image or DB insert failed
        if (uploadedCloudinary.length > 0) {
            await Promise.allSettled(
                uploadedCloudinary.map((img) =>
                    cloudinary.uploader.destroy(img.publicId, {
                        resource_type: img.resourceType || 'image',
                    })
                )
            );
        }
        await cleanupLocalFiles();
        next(error);
    }
};

// Background OCR worker for note photos
const processImages = async (documentId, imageFiles) => {
    try {
        const { text, pages } = await extractTextFromImages(imageFiles);

        if (!text?.trim()) {
            throw new Error('No readable text could be extracted from the uploaded images');
        }

        const chunks = chunkPages(pages, 500, 50);

        await Document.findByIdAndUpdate(documentId, {
            extractedText: text,
            chunks,
            numPages: imageFiles.length,
            status: 'ready',
        });

        console.log(`Image document ${documentId} processed successfully (${pages.length} photos, ${chunks.length} chunks)`);
    } catch (error) {
        console.error(`Error processing image document ${documentId}`, error);
        await Document.findByIdAndUpdate(documentId, { status: 'failed' }).catch((dbError) => {
            console.error('Failed to update image document status', dbError);
        });
    } finally {
        await Promise.allSettled(imageFiles.map((f) => fs.unlink(f.path)));
    }
};

// @desc    Create a topic-based study pack (no PDF or images required)
// @route   POST /api/documents/create-topic
// @access  Private
export const createTopicStudyPack = async (req, res, next) => {
    try {
        const topic = String(req.body?.topic || req.body?.title || '').trim();
        const rawLevel = String(req.body?.level || 'intermediate').toLowerCase();
        const level = ['beginner', 'intermediate', 'interview'].includes(rawLevel)
            ? rawLevel
            : 'intermediate';
        const rawCount = Number(req.body?.chapterCount) || 4;
        const chapterCount = Math.min(6, Math.max(3, Math.round(rawCount)));
        const focusNotes = String(req.body?.focusNotes || '').trim().slice(0, 400);

        if (topic.length < 2) {
            return res.status(400).json({
                success: false,
                error: 'Please enter a valid topic (at least 2 characters)',
                statusCode: 400,
            });
        }

        const generatedModules = await generateTopicStudyPack(
            topic,
            level,
            chapterCount,
            focusNotes
        );

        const chapters = generatedModules.map((mod, idx) => ({
            chapterIndex: idx,
            title: mod.title,
            startPage: idx + 1,
            endPage: idx + 1,
            summaryHint: mod.summaryHint,
            keyTopics: mod.keyTopics,
        }));

        const pages = generatedModules.map((mod, idx) => ({
            num: idx + 1,
            text: `# Module ${idx + 1}: ${mod.title}\n\n${mod.referenceContent}`,
        }));

        const extractedText = pages.map((p) => p.text).join('\n\n---\n\n');
        const chunks = chunkPages(pages, 500, 50);

        const levelLabel =
            level === 'interview'
                ? 'Interview Prep'
                : level.charAt(0).toUpperCase() + level.slice(1);

        const document = await Document.create({
            userId: req.user._id,
            sourceType: 'topic',
            title: topic,
            fileName: `AI Syllabus • ${levelLabel}`,
            filePath: null,
            fileSize: 0,
            extractedText,
            chunks,
            numPages: chapters.length,
            outlineStatus: 'ready',
            chapters,
            topicMeta: { level, focusNotes },
            status: 'ready',
        });

        res.status(201).json({
            success: true,
            data: document,
            message: 'Topic study pack created! Ready to generate chapter notes.',
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Get all users documents
// @route   GET /documents
// @access  Private
export const getDocuments = async (req, res, next) => {
    try {
        const documents = await Document.aggregate([
            {
                $match: { userId: new mongoose.Types.ObjectId(req.user._id) }
            },
            {
                $lookup: {
                    from: 'flashcards',
                    localField: '_id',
                    foreignField: 'documentId',
                    as: 'flashcardSets'
                }
            },
            {
                $lookup: {
                    from: 'quizzes',
                    localField: '_id',
                    foreignField: 'documentId',
                    as: 'quizzes',
                }
            },
            {
                $addFields: {
                    flashcardCount: { $size: '$flashcardSets' },
                    quizCount: { $size: '$quizzes' },
                    thumbnailUrl: { $arrayElemAt: ['$sourceImages.url', 0] },
                    sourceType: { $ifNull: ['$sourceType', 'pdf'] },
                }
            },
            {
                $project: {
                    extractedText: 0,
                    chunks: 0,
                    flashcardSets: 0,
                    quizzes: 0,
                    sourceImages: 0,
                }
            },
            { 
                $sort: { uploadDate: -1 }
            }
        ]);

        res.status(200).json({
            success: true,
            count: documents.length,
            data: documents
        })

    } catch (error) {
        next(error)
    }
}

// @desc    Get single document with chunk
// @route   GET /documents/:id
// @access  Private
export const getDocument = async (req, res, next) => {
    try {
        const document = await Document.findOne({ _id: req.params.id, userId: req.user._id })
        
        if(!document) {
            return res.status(404).json({
                success: false,
                error: 'Document not found',
                statusCode: 404
            })
        }

        // Get count of associated flashcards, quizzes, study notes, and saved AI actions
        const [flashcardCount, quizCount, studyNoteCount, aiActionCount] = await Promise.all([
            Flashcard.countDocuments({ documentId: document._id, userId: req.user._id }),
            Quiz.countDocuments({ documentId: document._id, userId: req.user._id }),
            StudyNote.countDocuments({ documentId: document._id, userId: req.user._id }),
            AIAction.countDocuments({ documentId: document._id, userId: req.user._id }),
        ]);

        // Update last accessed
        document.lastAccessed = Date.now();
        await document.save();

        // Combine document data with counts
        const documentData = document.toObject();
        documentData.flashcardCount = flashcardCount;
        documentData.quizCount = quizCount;
        documentData.studyNoteCount = studyNoteCount;
        documentData.aiActionCount = aiActionCount;
        documentData.chapterCount = document.chapters?.length || 0;

        res.status(200).json({
            success: true,
            data: documentData,
        });
    } catch (error) {
        next(error)
    }
}

// @desc    Delete document
// @route   DELETE /documents/:id
// @access  Private
export const deleteDocument = async (req, res, next) => {
    try {
        const document = await Document.findOne({ _id: req.params.id, userId: req.user._id });

        if (!document) {
            return res.status(404).json({
                success: false,
                error: "Document not found",
                statusCode: 404
            })
        }

        // Delete assets from Cloudinary if stored there; otherwise try legacy local path
        if (document.sourceImages?.length > 0) {
            await Promise.allSettled(
                document.sourceImages.map((img) =>
                    cloudinary.uploader.destroy(img.publicId, {
                        resource_type: img.resourceType || 'image',
                    })
                )
            );
        } else if (document.cloudinaryPublicId) {
            await cloudinary.uploader
                .destroy(document.cloudinaryPublicId, {
                    resource_type: document.cloudinaryResourceType || 'raw',
                })
                .catch((err) => {
                    console.error('Cloudinary delete failed:', err.message);
                });
        } else if (document.filePath && !document.filePath.startsWith('http')) {
            const filename = path.basename(document.filePath);
            const localPath = path.join(__dirname, '../uploads/documents', filename);
            await fs.unlink(localPath).catch(() => {});
        }

        // Cascade delete associated flashcards, quizzes, chat history, study notes, and AI actions
        await Promise.all([
            Flashcard.deleteMany({ documentId: document._id, userId: req.user._id }),
            Quiz.deleteMany({ documentId: document._id, userId: req.user._id }),
            ChatHistory.deleteMany({ documentId: document._id, userId: req.user._id }),
            StudyNote.deleteMany({ documentId: document._id, userId: req.user._id }),
            AIAction.deleteMany({ documentId: document._id, userId: req.user._id }),
        ]);

        // Delete document
        await document.deleteOne();

        res.status(200).json({
            success: true,
            message: "Document deleted successfully",
        })

    } catch (error) {
        next(error)
    }
}
