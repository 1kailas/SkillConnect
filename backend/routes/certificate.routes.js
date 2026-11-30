import express from 'express';
import {
  verifyCertificate,
  lookupCertificate,
  getCertificateFile
} from '../controllers/certificate.controller.js';
import { protect, authorize } from '../middleware/auth.middleware.js';
import rateLimit from 'express-rate-limit';

const router = express.Router();

const verifyLookupLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: parseInt(process.env.RATE_LIMIT_VERIFY_MAX, 10) || 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many verification lookups, please try again later' }
});

router.get('/:workerId/:certId/file', protect, getCertificateFile);
router.get('/verify/:certId', verifyLookupLimiter, lookupCertificate);
router.post('/verify', protect, authorize('admin'), verifyCertificate);

export default router;
