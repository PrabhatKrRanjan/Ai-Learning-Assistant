import Quiz from '../models/Quiz.js';

// Normalize answer strings (strips accidental prefixes like "Q2:", "Option 1:", etc.)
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

    const matchedOption = options.find(
        (opt) => typeof opt === 'string' && opt.trim().toLowerCase() === stripped.toLowerCase()
    );
    return matchedOption ? matchedOption.trim() : stripped;
};

// @desc    Get all quizzes for the logged-in user
// @routes  GET /api/quizzes
// @access  Private
export const getAllQuizzes = async (req, res, next) => {
    try {
        const quizzes = await Quiz.find({ userId: req.user._id })
            .populate('documentId', 'title fileName')
            .sort({ createdAt: -1 });

        // Ensure scores reflect normalized answers for any older quizzes
        const data = quizzes.map((quiz) => {
            const obj = quiz.toObject();
            if (obj.completedAt && Array.isArray(obj.questions) && obj.questions.length > 0) {
                const total = obj.totalQuestions || obj.questions.length;
                let correctCount = 0;
                obj.questions.forEach((q, idx) => {
                    const userAnswer = obj.userAnswers?.find((a) => a.questionIndex === idx);
                    const normalizedCorrect = normalizeAnswer(q.correctAnswer, q.options);
                    const normalizedSelected = normalizeAnswer(userAnswer?.selectedAnswer, q.options);
                    if (normalizedSelected && normalizedSelected.toLowerCase() === normalizedCorrect.toLowerCase()) {
                        correctCount++;
                    }
                });
                obj.score = Math.round((correctCount / total) * 100);
            }
            return obj;
        });

        res.status(200).json({
            success: true,
            count: data.length,
            data,
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Get all quizzes for a document
// @routes  GET /api/quizzes/:documentId
// @access  Private
export const getQuizzes = async (req, res, next) => {
    try {
        const quizzes = await Quiz.find({
            userId: req.user._id,
            documentId: req.params.documentId
        })
        .populate('documentId', 'title fileName')
        .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            count: quizzes.length,
            data: quizzes,
        })
    } catch (error) {
        next(error)
    }
}

// desc     Get a single quiz by Id
// @routes  GET /api/quizzes/quiz/:id
// @access  Private
export const getQuizById = async (req, res, next) => {
    try {
        const quiz = await Quiz.findOne({
            _id: req.params.id,
            userId: req.user._id
        });

        if (!quiz) {
            return res.status(404).json({
                success: false,
                error: 'Quiz not found',
                statusCode: 404,
            })
        }

        res.status(200).json({
            success: true,
            data: quiz
        })
    } catch (error) {
        next(error)
    }
}

// desc     Submit a single quiz by Id
// @routes  POST /api/quizzes/:id/submit
// @access  Private
export const submitQuiz = async (req, res, next) => {
    try {
        const { answers } = req.body;

        if (!Array.isArray(answers)) {
            return res.status(400).json({
                success: false,
                error: 'Please provide answers array',
                statusCode: 400,
            })
        }

        const quiz = await Quiz.findOne({
            _id: req.params.id,
            userId: req.user._id
        });

        if (!quiz) {
            return res.status(404).json({
                success: false,
                error: 'Quiz not found',
                statusCode: 404,
            })
        }

        // Check if completed
        if (quiz.completedAt) {
            return res.status(400).json({
                success: false,
                error: 'Quiz already completed',
                statusCode: 400,
            })
        }

        // Process answers
        let correctCount = 0;
        const userAnswers = [];

        answers.forEach(answer => {
            const { questionIndex, selectedAnswer } = answer;

            if (questionIndex < quiz.questions.length) {
                const question = quiz.questions[questionIndex];
                const normalizedCorrect = normalizeAnswer(question.correctAnswer, question.options);
                const normalizedSelected = normalizeAnswer(selectedAnswer, question.options);
                const isCorrect = Boolean(
                    normalizedSelected &&
                    normalizedCorrect &&
                    normalizedSelected.toLowerCase() === normalizedCorrect.toLowerCase()
                );

                if (isCorrect) correctCount++

                userAnswers.push({
                    questionIndex,
                    selectedAnswer: normalizedSelected || selectedAnswer,
                    isCorrect,
                    answeredAt: new Date(),
                });
            }
        });

        // Calculate score 
        const total = quiz.totalQuestions || quiz.questions.length || 1;
        const score = Math.round((correctCount / total) * 100);

        // Update quiz
        quiz.userAnswers = userAnswers;
        quiz.score = score;
        quiz.completedAt = new Date();
        await quiz.save();

        res.status(200).json({
            success: true,
            data: {
                quizId: quiz._id,
                score,
                correctCount,
                totalQuestions: quiz.totalQuestions,
                percentage: score,
                userAnswers
            },
            message: "Quiz submitted successfully"
        })

    } catch (error) {
        next(error)
    }
}

// desc     Get quiz results
// @routes  GET /api/quizzes/:id/results
// @access  Private
export const getQuizResults = async (req, res, next) => {
    try {
        const quiz = await Quiz.findOne({
            _id: req.params.id,
            userId: req.user._id
        }).populate('documentId', 'title')

        console.log('quiz----->>>>>', quiz)

        if (!quiz) {
            return res.status(404).json({
                success: false,
                error: 'Quiz not found',
                statusCode: 404,
            })
        }

        // Check if completed
        if (!quiz.completedAt) {
            return res.status(400).json({
                success: false,
                error: 'Quiz not completed yet',
                statusCode: 400,
            })
        }

        // Build detailed result with normalized answer comparison
        let correctCount = 0;
        const detailedResults = quiz.questions.map((question, index) => {
            const userAnswer = quiz.userAnswers.find(a => a.questionIndex === index);
            const normalizedCorrect = normalizeAnswer(question.correctAnswer, question.options);
            const normalizedSelected = normalizeAnswer(userAnswer?.selectedAnswer, question.options);
            const isCorrect = Boolean(
                normalizedSelected &&
                normalizedCorrect &&
                normalizedSelected.toLowerCase() === normalizedCorrect.toLowerCase()
            );

            if (isCorrect) correctCount++;

            return {
                questionIndex: index,
                question: question.question,
                options: question.options,
                correctAnswer: normalizedCorrect,
                selectedAnswer: normalizedSelected || userAnswer?.selectedAnswer || null,
                isCorrect,
                explanation: question.explanation
            };
        });

        const total = quiz.totalQuestions || quiz.questions.length || 1;
        const computedScore = Math.round((correctCount / total) * 100);

        res.status(200).json({
            success: true,
            data: {
                id: quiz._id,
                title: quiz.title,
                document: quiz.documentId,
                score: computedScore,
                correctCount,
                totalQuestions: total,
                completedAt: quiz.completedAt,
            },
            results: detailedResults,
        })

    } catch (error) {
        next(error)
    }
}

// desc     Delete quiz
// @routes  DELETE /api/quizzes/:id
// @access  Private
export const deleteQuiz = async (req, res, next) => {
    try {
        const quiz = await Quiz.findOne({
            _id: req.params.id,
            userId: req.user._id
        });

        if (!quiz) {
            return res.status(404).json({
                success: false,
                error: 'Quiz not found',
                statusCode: 404,
            })
        }

        await quiz.deleteOne();

        res.status(200).json({
            success: true,
            message: 'Quiz deleted successfully',
            statusCode: 200,
        })

    } catch (error) {
        next(error)
    }
}
