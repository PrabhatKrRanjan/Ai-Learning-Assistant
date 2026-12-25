import express from 'express';
import {
  uploadDocument,
  uploadImages,
  createTopicStudyPack,
  getDocuments,
  getDocument,
  deleteDocument,
} from '../controllers/documentControllers.js';
import protect from '../middleware/auth.js';
import { aiLimiter } from '../middleware/rateLimiter.js';
import upload, { imageUpload } from '../config/multer.js';

const router = express.Router();

// All routes will be protected
router.use(protect);

router.post('/upload', upload.single('file'), uploadDocument);
router.post('/upload-images', aiLimiter, imageUpload.array('images', 10), uploadImages);
router.post('/create-topic', aiLimiter, createTopicStudyPack);
router.get('/', getDocuments);
router.get('/:id', getDocument);
router.delete('/:id', deleteDocument);

export default router;