import Document from "../models/Document.js";
import Flashcard from "../models/Flashcard.js";
import Quiz from "../models/Quiz.js";
import StudyNote from "../models/StudyNote.js";

// @desc    Get user learning satatics
// @route   GET /api/progress/dashboard
// @access  Private
export const getDashboard = async (req, res, next) => {
    try {
        const userId = req.user._id;
        
        // Get counts
        const [totalDocuments, totalFlashcardSets, totalQuizzes, completedQuizzes, totalStudyNotes] =
            await Promise.all([
                Document.countDocuments({ userId }),
                Flashcard.countDocuments({ userId }),
                Quiz.countDocuments({ userId }),
                Quiz.countDocuments({ userId, completedAt: { $ne: null } }),
                StudyNote.countDocuments({ userId }),
            ]);

        // Get Flashcards statistics
        const flashcardSets = await Flashcard.find({ userId });
        let totalFlashcards = 0;
        let reviewedFlashcards = 0;
        let starredFlashcards = 0;

        flashcardSets.forEach(set => {
            totalFlashcards += set.cards.length,
            reviewedFlashcards += set.cards.filter(c => c.reviewCount > 0).length;
            starredFlashcards += set.cards.filter(c => c.isStarred).length;
        })

        const normalizeAnswer = (answer, options = []) => {
            if (!answer || typeof answer !== 'string') return '';
            const trimmed = answer.trim();
            const labelOnly = trimmed.match(/^Q\s*([1-4])$/i);
            if (labelOnly) {
                const idx = parseInt(labelOnly[1], 10) - 1;
                if (options[idx]) return options[idx].trim();
            }
            const stripped = trimmed
                .replace(/^Q\s*[1-4]\s*[:.)-]\s*/i, '')
                .replace(/^option\s*[1-4]\s*[:.)-]\s*/i, '')
                .trim();
            const matched = options.find(
                (opt) => typeof opt === 'string' && opt.trim().toLowerCase() === stripped.toLowerCase()
            );
            return matched ? matched.trim() : stripped;
        };

        const computeQuizScore = (quiz) => {
            if (!quiz?.completedAt || !Array.isArray(quiz.questions) || quiz.questions.length === 0) {
                return quiz?.score || 0;
            }
            const total = quiz.totalQuestions || quiz.questions.length;
            let correctCount = 0;
            quiz.questions.forEach((q, idx) => {
                const userAnswer = quiz.userAnswers?.find((a) => a.questionIndex === idx);
                const c = normalizeAnswer(q.correctAnswer, q.options);
                const s = normalizeAnswer(userAnswer?.selectedAnswer, q.options);
                if (s && c && s.toLowerCase() === c.toLowerCase()) correctCount++;
            });
            return Math.round((correctCount / total) * 100);
        };

        // Get quiz statistics
        const quizzes = await Quiz.find({ userId, completedAt: { $ne: null } });
        const averageScore =
            quizzes.length > 0
                ? Math.round(quizzes.reduce((sum, q) => sum + computeQuizScore(q), 0) / quizzes.length)
                : 0;

        // Recent activity & study note progress for "Continue Studying" hero card
        const [recentDocumentsRaw, studyNotesForHeatmap, allDocsForHeatmap] = await Promise.all([
            Document.find({ userId })
                .sort({ lastAccessed: -1 })
                .limit(5)
                .select('title fileName sourceType numPages chapters lastAccessed status sourceImages'),
            StudyNote.find({ userId }).select('documentId depth generatedAt updatedAt'),
            Document.find({ userId }).select('lastAccessed uploadDate'),
        ]);

        const noteCountsByDoc = new Map();
        studyNotesForHeatmap.forEach((n) => {
            if (n.depth === 'detailed') {
                const key = String(n.documentId);
                noteCountsByDoc.set(key, (noteCountsByDoc.get(key) || 0) + 1);
            }
        });

        const recentDocuments = recentDocumentsRaw.map((doc) => ({
            _id: doc._id,
            title: doc.title,
            fileName: doc.fileName,
            sourceType: doc.sourceType || 'pdf',
            numPages: doc.numPages || 0,
            chapterCount: doc.chapters?.length || 0,
            studyNoteCount: noteCountsByDoc.get(String(doc._id)) || 0,
            thumbnailUrl: doc.sourceImages?.[0]?.url || null,
            lastAccessed: doc.lastAccessed,
            status: doc.status,
        }));

        const recentQuizzesRaw = await Quiz.find({ userId })
        .sort( { createdAt: -1 })
        .limit(5)
        .populate('documentId', 'title');

        const recentQuizzes = recentQuizzesRaw.map((q) => ({
            _id: q._id,
            title: q.title,
            documentId: q.documentId,
            totalQuestions: q.totalQuestions || q.questions?.length || 0,
            score: q.completedAt ? computeQuizScore(q) : 0,
            createdAt: q.createdAt,
            completedAt: q.completedAt,
        }));

        // Activity counts per day for streak + 70-day heatmap (10 weeks)
        const dailyCounts = new Map();
        const addActivityDate = (dateVal) => {
            if (!dateVal) return;
            const key = new Date(dateVal).toISOString().slice(0, 10);
            dailyCounts.set(key, (dailyCounts.get(key) || 0) + 1);
        };

        allDocsForHeatmap.forEach((d) => {
            addActivityDate(d.lastAccessed);
            addActivityDate(d.uploadDate);
        });
        studyNotesForHeatmap.forEach((n) => addActivityDate(n.generatedAt || n.updatedAt));
        quizzes.forEach((q) => addActivityDate(q.completedAt));
        flashcardSets.forEach((set) => {
            set.cards.forEach((c) => {
                if (c.lastReviewed) addActivityDate(c.lastReviewed);
            });
        });

        let studyStreak = 0;
        const today = new Date();
        for (let i = 0; i < 365; i++) {
            const d = new Date(today);
            d.setDate(today.getDate() - i);
            const key = d.toISOString().slice(0, 10);
            if (dailyCounts.has(key)) {
                studyStreak++;
            } else if (i > 0) {
                break;
            }
        }

        const heatmap = [];
        for (let i = 69; i >= 0; i--) {
            const d = new Date(today);
            d.setDate(today.getDate() - i);
            const key = d.toISOString().slice(0, 10);
            heatmap.push({ date: key, count: dailyCounts.get(key) || 0 });
        }

        res.status(200).json({
            success: true,
            data: {
                overview: {
                    totalDocuments,
                    totalFlashcardSets,
                    totalFlashcards,
                    reviewedFlashcards,
                    starredFlashcards,
                    totalQuizzes,
                    completedQuizzes,
                    totalStudyNotes,
                    averageScore,
                    studyStreak,
                },
                heatmap,
                recentActivity: {
                    documents: recentDocuments,
                    quizzes: recentQuizzes
                }
            }
        })


    } catch (error) {
        next(error)
    }
};
