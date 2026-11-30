import Review from '../models/Review.model.js';
import Worker from '../models/Worker.model.js';
import Employer from '../models/Employer.model.js';
import User from '../models/User.model.js';
import Notification from '../models/Notification.model.js';
import Hiring from '../models/Hiring.model.js';
import { sanitizeInput } from '../utils/sanitize.js';

const getEntityId = (entity) => {
  if (!entity) return '';
  return typeof entity === 'object' ? String(entity._id || entity.id || '') : String(entity);
};

const parseRating = (value) => {
  const rating = Number(value);
  return Number.isFinite(rating) && rating >= 1 && rating <= 5 ? rating : null;
};

const recalculateRevieweeRating = async (reviewee) => {
  const revieweeId = getEntityId(reviewee);
  if (!revieweeId) return;

  const user = await User.findById(revieweeId);
  if (!user) return;

  const reviews = await Review.find({ reviewee: revieweeId });
  const average = reviews.length
    ? reviews.reduce((sum, review) => sum + (Number(review.rating) || 0), 0) / reviews.length
    : 0;

  const TargetModel = user.role === 'employer' ? Employer : Worker;
  await TargetModel.findByIdAndUpdate(revieweeId, {
    rating: {
      average,
      count: reviews.length
    }
  });
};

// @desc    Get reviews for a user
// @route   GET /api/reviews/:userId
// @access  Public
export const getReviews = async (req, res, next) => {
  try {
    const reviews = await Review.find({ 
      reviewee: req.params.userId,
      'reported.isReported': { $ne: true }
    })
      .populate('reviewer', 'name avatar role companyName profession')
      .populate('job', 'title')
      .sort('-createdAt');

    res.status(200).json({
      success: true,
      count: reviews.length,
      data: reviews
    });
  } catch (error) {
    next(error);
  }
};


// @desc    Check whether current user can review another user
// @route   GET /api/reviews/eligibility/:userId
// @access  Private
export const getReviewEligibility = async (req, res, next) => {
  try {
    if (req.user.role === 'admin' || String(req.user._id) === String(req.params.userId)) {
      return res.status(200).json({ success: true, data: { eligible: false, hirings: [] } });
    }

    const hirings = await Hiring.find({
      status: 'completed',
      $or: [
        { employer: req.user._id, worker: req.params.userId },
        { employer: req.params.userId, worker: req.user._id }
      ]
    }).sort('-completedAt');

    const available = [];
    for (const hiring of hirings) {
      const existing = await Review.findOne({ reviewer: req.user._id, hiring: hiring._id });
      if (!existing) {
        available.push({ _id: hiring._id, title: hiring.title, completedAt: hiring.completedAt });
      }
    }

    res.status(200).json({
      success: true,
      data: { eligible: available.length > 0, hirings: available }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create review
// @route   POST /api/reviews
// @access  Private
export const createReview = async (req, res, next) => {
  try {
    const { reviewee, hiring: hiringId, rating, categories, comment } = req.body;

    if (req.user.role === 'admin') {
      return res.status(403).json({ success: false, message: 'Admins cannot create reviews' });
    }
    if (!hiringId) {
      return res.status(400).json({ success: false, message: 'A completed hiring is required to create a review' });
    }
    if (!reviewee) {
      return res.status(400).json({ success: false, message: 'A reviewee is required' });
    }
    if (String(reviewee) === String(req.user._id)) {
      return res.status(400).json({ success: false, message: 'You cannot review your own profile' });
    }

    const hiring = await Hiring.findById(hiringId);
    if (!hiring) return res.status(404).json({ success: false, message: 'Hiring not found' });
    if (hiring.status !== 'completed') {
      return res.status(403).json({ success: false, message: 'You can review only people you have completed a hiring with' });
    }
    const employerId = getEntityId(hiring.employer);
    const workerId = getEntityId(hiring.worker);
    const reviewerId = String(req.user._id);
    const revieweeId = String(reviewee);
    const validPair = (reviewerId === employerId && revieweeId === workerId) || (reviewerId === workerId && revieweeId === employerId);
    if (!validPair) {
      return res.status(403).json({ success: false, message: 'You can review only people you have completed a hiring with' });
    }

    const targetUser = await User.findById(reviewee);
    if (!targetUser) return res.status(404).json({ success: false, message: 'User to review not found' });

    const parsedRating = parseRating(rating);
    if (parsedRating === null) {
      return res.status(400).json({ success: false, message: 'Rating must be between 1 and 5' });
    }

    const existingReview = await Review.findOne({ reviewer: req.user._id, hiring: hiring._id });
    if (existingReview) {
      return res.status(409).json({ success: false, message: 'You have already reviewed this hiring' });
    }

    const review = await Review.create({
      reviewer: req.user._id,
      reviewee,
      hiring: hiring._id,
      job: hiring.job || undefined,
      rating: parsedRating,
      categories,
      comment: sanitizeInput(comment, 2000)
    });

    await recalculateRevieweeRating(reviewee);

    try {
      await Notification.create({
        recipient: reviewee,
        type: 'review',
        title: 'New Review Received',
        message: `${req.user.name || 'Someone'} left a ${parsedRating}-star review on your profile.`,
        link: targetUser.role === 'employer' ? '/dashboard/employer/reviews' : '/dashboard/worker/reviews',
        data: { reviewId: review._id }
      });
    } catch (_e) {}

    res.status(201).json({ success: true, data: review });
  } catch (error) {
    next(error);
  }
};

// @desc    Update review
// @route   PUT /api/reviews/:id
// @access  Private
export const updateReview = async (req, res, next) => {
  try {
    let review = await Review.findById(req.params.id);

    if (!review) {
      return res.status(404).json({
        success: false,
        message: 'Review not found'
      });
    }

    // Make sure user is review owner
    if (getEntityId(review.reviewer) !== String(req.user._id)) {
      return res.status(401).json({
        success: false,
        message: 'Not authorized to update this review'
      });
    }

    // Whitelist allowed fields to update
    const allowedFields = ['rating', 'categories', 'comment'];
    const updateData = {};
    allowedFields.forEach(field => {
      if (req.body[field] !== undefined) {
        updateData[field] = req.body[field];
      }
    });

    if (updateData.rating !== undefined) {
      const parsedRating = parseRating(updateData.rating);
      if (parsedRating === null) {
        return res.status(400).json({
          success: false,
          message: 'Rating must be between 1 and 5'
        });
      }
      updateData.rating = parsedRating;
    }

    if (updateData.comment !== undefined) {
      updateData.comment = sanitizeInput(updateData.comment, 2000);
    }

    review = await Review.findByIdAndUpdate(req.params.id, updateData, {
      new: true,
      runValidators: true
    });

    await recalculateRevieweeRating(review.reviewee);

    res.status(200).json({
      success: true,
      data: review
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete review
// @route   DELETE /api/reviews/:id
// @access  Private
export const deleteReview = async (req, res, next) => {
  try {
    const review = await Review.findById(req.params.id);

    if (!review) {
      return res.status(404).json({
        success: false,
        message: 'Review not found'
      });
    }

    if (getEntityId(review.reviewer) !== String(req.user._id) && req.user.role !== 'admin') {
      return res.status(401).json({
        success: false,
        message: 'Not authorized to delete this review'
      });
    }

    await review.deleteOne();
    await recalculateRevieweeRating(review.reviewee);

    res.status(200).json({
      success: true,
      message: 'Review deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Mark review as helpful
// @route   POST /api/reviews/:id/helpful
// @access  Private
export const markHelpful = async (req, res, next) => {
  try {
    const review = await Review.findById(req.params.id);

    if (!review) {
      return res.status(404).json({
        success: false,
        message: 'Review not found'
      });
    }

    // Ensure helpful is an array
    if (!Array.isArray(review.helpful)) {
      review.helpful = [];
    }

    const userIdStr = req.user._id.toString();
    const alreadyMarked = review.helpful.some(id => String(id) === userIdStr);

    if (alreadyMarked) {
      // Remove from helpful
      review.helpful = review.helpful.filter(id => String(id) !== userIdStr);
    } else {
      // Add to helpful
      review.helpful.push(req.user._id);
    }

    await review.save();

    res.status(200).json({
      success: true,
      data: review
    });
  } catch (error) {
    next(error);
  }
};
