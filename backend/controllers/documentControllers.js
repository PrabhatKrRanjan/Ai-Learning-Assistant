import Document from '../models/Document.js';
import Flashcard from '../models/Flashcard.js';
import Quiz from '../models/Quiz.js';
import ChatHistory from '../models/ChatHistory.js';
import StudyNote from '../models/StudyNote.js';
import cloudinary, { isCloudinaryConfigured } from '../config/cloudinary.js';
import { extractTextFromPDF } from '../utils/pdfParser.js';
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
                    quizCount: { $size: '$quizzes' }
                }
            },
            {
                $project: {
                    extractedText: 0,
                    chunks: 0,
                    flashcardSets: 0,
                    quizzes: 0,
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

        // Get count of associated flashcards, quizzes, and study notes
        const [flashcardCount, quizCount, studyNoteCount] = await Promise.all([
            Flashcard.countDocuments({ documentId: document._id, userId: req.user._id }),
            Quiz.countDocuments({ documentId: document._id, userId: req.user._id }),
            StudyNote.countDocuments({ documentId: document._id, userId: req.user._id }),
        ]);

        // Update last accessed
        document.lastAccessed = Date.now();
        await document.save();

        // Combine document data with counts
        const documentData = document.toObject();
        documentData.flashcardCount = flashcardCount;
        documentData.quizCount = quizCount;
        documentData.studyNoteCount = studyNoteCount;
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

        // Delete file from Cloudinary if stored there; otherwise try legacy local path
        if (document.cloudinaryPublicId) {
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

        // Cascade delete associated flashcards, quizzes, chat history, and study notes
        await Promise.all([
            Flashcard.deleteMany({ documentId: document._id, userId: req.user._id }),
            Quiz.deleteMany({ documentId: document._id, userId: req.user._id }),
            ChatHistory.deleteMany({ documentId: document._id, userId: req.user._id }),
            StudyNote.deleteMany({ documentId: document._id, userId: req.user._id }),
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
