import express from 'express';
import rateLimit from 'express-rate-limit';
import crypto from 'node:crypto';
import {
  getHirings,
  getHiring,
  createHiring,
  respondToHiring,
  completeHiring,
  cancelHiring,
  updateSharing,
  updateLocation,
  getLocation
} from '../controllers/hiring.controller.js';
import { protect } from '../middleware/auth.middleware.js';
import { validateObjectId } from '../middleware/validation.middleware.js';

const router = express.Router();

const locationLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: parseInt(process.env.RATE_LIMIT_LOCATION_MAX, 10) || 40,
  message: 'Too many location updates, please slow down.',
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.headers.authorization
    ? crypto.createHash('sha256').update(req.headers.authorization).digest('hex')
    : req.ip
});

router.use(protect);
router.get('/', getHirings);
router.post('/', createHiring);
router.get('/:id', validateObjectId(), getHiring);
router.put('/:id/respond', validateObjectId(), respondToHiring);
router.put('/:id/complete', validateObjectId(), completeHiring);
router.put('/:id/cancel', validateObjectId(), cancelHiring);
router.put('/:id/sharing', validateObjectId(), updateSharing);
router.put('/:id/location', validateObjectId(), locationLimiter, updateLocation);
router.get('/:id/location', validateObjectId(), getLocation);

export default router;
