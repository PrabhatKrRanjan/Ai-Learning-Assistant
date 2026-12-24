import Document from "../models/Document.js";
import Flashcard from "../models/Flashcard.js";
import Quiz from "../models/Quiz.js";

// @desc    Get user learning satatics
// @route   GET /api/progress/dashboard
// @access  Private
export const getDashboard = async (req, res, next) => {
    try {
        const userId = req.user._id;
        
        // Get counts
        const totalDocuments = await Document.countDocuments({ userId })
        const totalFlashcardSets = await Flashcard.countDocuments({ userId })
        const totalQuizzes = await Quiz.countDocuments({ userId });
        const completedQuizzes = await Quiz.countDocuments({ userId, completedAt: { $ne : null } })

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

        // Recent activity
        const recentDocuments = await Document.find({ userId })
        .sort( { lastAccessed: -1 })
        .limit(5)
        .select('title fileName lastAccessed status');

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

        // Study streak computed from distinct consecutive activity days (documents & completed quizzes)
        const activityDates = new Set();
        recentDocuments.forEach(d => {
            if (d.lastAccessed) activityDates.add(new Date(d.lastAccessed).toISOString().slice(0, 10));
        });
        quizzes.forEach(q => {
            if (q.completedAt) activityDates.add(new Date(q.completedAt).toISOString().slice(0, 10));
        });
        let studyStreak = 0;
        const today = new Date();
        for (let i = 0; i < 365; i++) {
            const d = new Date(today);
            d.setDate(today.getDate() - i);
            const key = d.toISOString().slice(0, 10);
            if (activityDates.has(key)) {
                studyStreak++;
            } else if (i > 0) {
                break;
            }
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
                    averageScore,
                    studyStreak
                },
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
