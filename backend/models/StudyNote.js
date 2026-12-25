import mongoose from 'mongoose';

const keyConceptSchema = new mongoose.Schema(
    {
        term: { type: String, required: true, trim: true },
        explanation: { type: String, required: true, trim: true },
        example: { type: String, default: '', trim: true },
    },
    { _id: false }
);

const formulaOrCodeSchema = new mongoose.Schema(
    {
        label: { type: String, required: true, trim: true },
        content: { type: String, required: true },
        language: { type: String, default: 'text', trim: true },
    },
    { _id: false }
);

const diagramSchema = new mongoose.Schema(
    {
        title: { type: String, required: true, trim: true },
        diagramType: {
            type: String,
            enum: ['flowchart', 'sequenceDiagram', 'mindmap', 'stateDiagram-v2', 'classDiagram', 'erDiagram'],
            default: 'flowchart',
        },
        caption: { type: String, default: '', trim: true },
        walkthrough: { type: [String], default: [] },
        mermaidCode: { type: String, required: true },
    },
    { _id: false }
);

const studyNoteSchema = new mongoose.Schema(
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
        chapterIndex: {
            type: Number,
            required: true,
            min: 0,
        },
        title: {
            type: String,
            required: [true, 'Please provide a chapter title'],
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
        depth: {
            type: String,
            enum: ['quick', 'detailed'],
            default: 'detailed',
        },
        overview: {
            type: String,
            required: true,
            trim: true,
        },
        keyConcepts: {
            type: [keyConceptSchema],
            default: [],
        },
        formulasOrCode: {
            type: [formulaOrCodeSchema],
            default: [],
        },
        mnemonics: {
            type: [String],
            default: [],
        },
        examTips: {
            type: [String],
            default: [],
        },
        quickRecap: {
            type: [String],
            default: [],
        },
        markdownNotes: {
            type: String,
            required: true,
        },
        diagrams: {
            type: [diagramSchema],
            default: [],
        },
        generatedAt: {
            type: Date,
            default: Date.now,
        },
    },
    { timestamps: true }
);

// One cached study note per user, document, chapter, and depth level
studyNoteSchema.index(
    { userId: 1, documentId: 1, chapterIndex: 1, depth: 1 },
    { unique: true }
);

const StudyNote = mongoose.model('StudyNote', studyNoteSchema);

export default StudyNote;
