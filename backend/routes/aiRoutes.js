import express from 'express';
import {
  generateFlashcards,
  generateQuiz,
  generateSummary,
  generateOutline,
  generateChapterNote,
  getStudyNotes,
  deleteStudyNote,
  chat,
  explainConcept,
  getChatHistory,
  getAIActionHistory,
  deleteAIAction
} from '../controllers/aiController.js'
import protect from '../middleware/auth.js';
import { aiLimiter } from '../middleware/rateLimiter.js';

const router = express.Router();

router.use(protect);

// Apply rate limiting only to Gemini-powered POST endpoints (not read/delete routes)
router.post('/generate-flashcards', aiLimiter, generateFlashcards);
router.post('/generate-quiz', aiLimiter, generateQuiz);
router.post('/generate-summary', aiLimiter, generateSummary);
router.post('/generate-outline', aiLimiter, generateOutline);
router.post('/generate-chapter-note', aiLimiter, generateChapterNote);
router.get('/study-notes/:documentId', getStudyNotes);
router.delete('/study-notes/:noteId', deleteStudyNote);
router.post('/chat', aiLimiter, chat);
router.post('/explain-concept', aiLimiter, explainConcept);
router.get('/actions-history/:documentId', getAIActionHistory);
router.delete('/actions-history/:actionId', deleteAIAction);
router.get('/chat-history/:documentId', getChatHistory);

export default router;