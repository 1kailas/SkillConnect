import express from 'express';
import {
  getWorkers,
  getWorker,
  updateWorker,
  deleteWorker,
  searchWorkers,
  updateCertificate,
  resubmitCertificate,
  deleteCertificate,
  addPortfolio,
  deletePortfolio
} from '../controllers/worker.controller.js';
import { protect, authorize, optionalAuth } from '../middleware/auth.middleware.js';
import { upload, certificateUpload } from '../middleware/upload.middleware.js';
import { validateObjectId, sanitizePagination } from '../middleware/validation.middleware.js';

const router = express.Router();

router.get('/', optionalAuth, sanitizePagination, getWorkers);
router.get('/search', optionalAuth, sanitizePagination, searchWorkers);
router.get('/:id', optionalAuth, validateObjectId(), getWorker);
router.put('/profile', protect, authorize('worker'), updateWorker);
router.delete('/profile', protect, authorize('worker'), deleteWorker);
router.post('/certificate', protect, authorize('worker'), certificateUpload.single('certificate'), updateCertificate);
router.put('/certificate/:certId', protect, authorize('worker'), certificateUpload.single('certificate'), validateObjectId('certId'), resubmitCertificate);
router.delete('/certificate/:certId', protect, authorize('worker'), validateObjectId('certId'), deleteCertificate);
router.post('/portfolio', protect, authorize('worker'), upload.single('image'), addPortfolio);
router.delete('/portfolio/:portfolioId', protect, authorize('worker'), validateObjectId('portfolioId'), deletePortfolio);

export default router;
