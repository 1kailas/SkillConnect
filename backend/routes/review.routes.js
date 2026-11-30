import express from 'express';
import {
  getReviews,
  getReviewEligibility,
  createReview,
  updateReview,
  deleteReview,
  markHelpful
} from '../controllers/review.controller.js';
import { protect, optionalAuth } from '../middleware/auth.middleware.js';
import { validateObjectId } from '../middleware/validation.middleware.js';

const router = express.Router();

router.get('/', optionalAuth, (req, res, next) => {
  const targetId = req.query.worker || req.query.userId || req.query.reviewee || (req.user ? req.user._id : null);
  if (!targetId) {
    return res.status(200).json({ success: true, count: 0, data: [] });
  }
  req.params.userId = targetId;
  return getReviews(req, res, next);
});
router.get('/eligibility/:userId', protect, validateObjectId('userId'), getReviewEligibility);
router.get('/:userId', validateObjectId('userId'), getReviews);
router.post('/', protect, createReview);
router.put('/:id', protect, validateObjectId(), updateReview);
router.delete('/:id', protect, validateObjectId(), deleteReview);
router.post('/:id/helpful', protect, validateObjectId(), markHelpful);

export default router;
