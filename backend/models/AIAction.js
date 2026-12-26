import mongoose from 'mongoose';

const aiActionSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
        },
        documentId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Document',
            required: true,
        },
        type: {
            type: String,
            enum: ['summary', 'explain'],
            required: true,
        },
        prompt: {
            type: String,
            default: '',
            trim: true,
        },
        response: {
            type: String,
            required: true,
        },
        relevantChunks: {
            type: [Number],
            default: [],
        },
        relevantPages: {
            type: [Number],
            default: [],
        },
    },
    { timestamps: true }
);

// Fast retrieval of saved AI Actions per user and document, newest first
aiActionSchema.index({ userId: 1, documentId: 1, createdAt: -1 });

const AIAction = mongoose.model('AIAction', aiActionSchema);

export default AIAction;
