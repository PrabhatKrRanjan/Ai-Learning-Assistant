import express from 'express';
import { getAllQuizzes, getQuizzes, getQuizById, submitQuiz, getQuizResults, deleteQuiz } from '../controllers/quizControllers.js'
import protect from '../middleware/auth.js';

const router = express.Router();

router.use(protect);

router.get('/', getAllQuizzes);
router.get('/quiz/:id', getQuizById);
router.post('/:id/submit', submitQuiz);
router.get('/:id/results', getQuizResults);
router.delete('/:id', deleteQuiz);
router.get('/:documentId', getQuizzes);

export default router;
