import express from 'express';
import {
  verifyCertificate,
  lookupCertificate
} from '../controllers/certificate.controller.js';
import { protect, authorize } from '../middleware/auth.middleware.js';
import { upload } from '../middleware/upload.middleware.js';

const router = express.Router();

router.get('/verify/:certId', lookupCertificate);
router.post('/verify', protect, authorize('admin'), upload.single('certificate'), verifyCertificate);

export default router;
