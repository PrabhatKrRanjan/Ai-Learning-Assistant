import mongoose from "mongoose";

const documentSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    title: {
        type: String,
        required: [true, 'Please provide a document title'],
        trim: true,
    },
    fileName: {
        type: String,
        required: true,
    },
    filePath: {
        type: String,
        required: true,
    },
    cloudinaryPublicId: {
        type: String,
        default: null,
    },
    cloudinaryResourceType: {
        type: String,
        default: 'raw',
    },
    fileSize: {
        type: Number,
        required: true,
    },
    extractedText: {
        type: String,
        default: '',
    },
    numPages: {
        type: Number,
        default: 0,
    },
    outlineStatus: {
        type: String,
        enum: ['none', 'generating', 'ready', 'failed'],
        default: 'none',
    },
    chapters: [{
        chapterIndex: {
            type: Number,
            required: true,
            min: 0,
        },
        title: {
            type: String,
            required: true,
            trim: true,
        },
        startPage: {
            type: Number,
            required: true,
            min: 1,
        },
        endPage: {
            type: Number,
            required: true,
            min: 1,
        },
        summaryHint: {
            type: String,
            default: '',
            trim: true,
        },
        keyTopics: {
            type: [String],
            default: [],
        },
    }],
    chunks: [{
        content: {
            type: String,
            required: true,
        },
        pageNumber: {
            type: Number,
            default: 0,
        },
        chunkIndex: {
            type: Number,
            required: true,
        }
    }],
    uploadDate: {
        type: Date,
        default: Date.now
    },
    lastAccessed: {
        type: Date,
        default: Date.now,
    },
    status: {
        type: String,
        enum: ['processing', 'ready', 'failed'],
        default: 'processing',
    }

}, { timestamps: true})

// Index for faster queries
documentSchema.index({ userId: 1, uploadDate: -1 })

const Document = mongoose.model('Document', documentSchema);

export default Document;
