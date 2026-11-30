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

const REPORT_REASONS = ['spam', 'offensive', 'fake', 'irrelevant', 'other'];
const CATEGORY_KEYS = ['quality', 'punctuality', 'communication', 'professionalism'];

const normalizeCategories = (categories) => {
  const result = {};
  CATEGORY_KEYS.forEach((key) => {
    const value = Number(categories?.[key]);
    if (value >= 1 && value <= 5) result[key] = Math.round(value);
  });
  return result;
};

const plain = (doc) => JSON.parse(JSON.stringify(doc));

const presentReview = (review, viewer, hiringTitles = new Map(), { admin = false } = {}) => {
  const data = plain(review);
  const viewerId = viewer ? String(viewer._id) : '';
  const helpfulList = Array.isArray(data.helpful) ? data.helpful.map(String) : [];
  const reports = Array.isArray(data.reports) ? data.reports : [];
  const reviewerId = getEntityId(data.reviewer);
  const revieweeId = getEntityId(data.reviewee);
  data.helpful = helpfulList.length;
  data.helpfulByMe = Boolean(viewerId) && helpfulList.includes(viewerId);
  data.reportedByMe = Boolean(viewerId) && reports.some((report) => String(report.user) === viewerId);
  data.reportCount = reports.length;
  data.isMine = Boolean(viewerId) && reviewerId === viewerId;
  data.canReply = Boolean(viewerId) && revieweeId === viewerId;
  data.hiringTitle = hiringTitles.get(String(data.hiring)) || data.job?.title || '';
  if (admin) data.reports = reports;
  else delete data.reports;
  return data;
};

const hiringTitleMap = async (reviews) => {
  const ids = [...new Set(reviews.map((review) => String(review.hiring || '')).filter(Boolean))];
  const map = new Map();
  for (const id of ids) {
    const hiring = await Hiring.findById(id);
    if (hiring) map.set(id, hiring.title);
  }
  return map;
};

const buildSummary = (reviews) => {
  const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  const categoryTotals = Object.fromEntries(CATEGORY_KEYS.map((key) => [key, { sum: 0, count: 0 }]));
  let sum = 0;
  reviews.forEach((review) => {
    const rating = Math.round(Number(review.rating) || 0);
    if (distribution[rating] !== undefined) distribution[rating] += 1;
    sum += Number(review.rating) || 0;
    CATEGORY_KEYS.forEach((key) => {
      const value = Number(review.categories?.[key]);
      if (value >= 1 && value <= 5) {
        categoryTotals[key].sum += value;
        categoryTotals[key].count += 1;
      }
    });
  });
  const categories = {};
  CATEGORY_KEYS.forEach((key) => {
    categories[key] = categoryTotals[key].count ? Number((categoryTotals[key].sum / categoryTotals[key].count).toFixed(1)) : 0;
  });
  return {
    average: reviews.length ? Number((sum / reviews.length).toFixed(1)) : 0,
    count: reviews.length,
    distribution,
    categories
  };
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

    const titles = await hiringTitleMap(reviews);
    res.status(200).json({
      success: true,
      count: reviews.length,
      summary: buildSummary(reviews),
      data: reviews.map((review) => presentReview(review, req.user, titles))
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Reviews written by the current user
// @route   GET /api/reviews/given
// @access  Private
export const getGivenReviews = async (req, res, next) => {
  try {
    const reviews = await Review.find({ reviewer: req.user._id })
      .populate('reviewee', 'name avatar role companyName profession')
      .populate('job', 'title')
      .sort('-createdAt');
    const titles = await hiringTitleMap(reviews);
    res.status(200).json({
      success: true,
      count: reviews.length,
      data: reviews.map((review) => presentReview(review, req.user, titles))
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Completed hirings the current user has not reviewed yet
// @route   GET /api/reviews/pending
// @access  Private
export const getPendingReviews = async (req, res, next) => {
  try {
    if (req.user.role === 'admin') {
      return res.status(200).json({ success: true, count: 0, data: [] });
    }
    const hirings = await Hiring.find({
      status: 'completed',
      $or: [{ employer: req.user._id }, { worker: req.user._id }]
    }).sort('-completedAt');
    const pending = [];
    for (const hiring of hirings) {
      const existing = await Review.findOne({ reviewer: req.user._id, hiring: hiring._id });
      if (existing) continue;
      const isEmployer = getEntityId(hiring.employer) === String(req.user._id);
      const counterpart = await User.findById(getEntityId(isEmployer ? hiring.worker : hiring.employer));
      if (!counterpart) continue;
      pending.push({
        _id: hiring._id,
        title: hiring.title,
        completedAt: hiring.completedAt,
        counterpart: {
          _id: counterpart._id,
          name: counterpart.role === 'employer' ? (counterpart.companyName || counterpart.name) : counterpart.name,
          avatar: counterpart.avatar,
          role: counterpart.role,
          profession: counterpart.profession
        }
      });
    }
    res.status(200).json({ success: true, count: pending.length, data: pending });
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
      categories: normalizeCategories(categories),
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
    if (updateData.categories !== undefined) {
      updateData.categories = normalizeCategories(updateData.categories);
    }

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
      return res.status(404).json({ success: false, message: 'Review not found' });
    }
    const userIdStr = String(req.user._id);
    if (getEntityId(review.reviewer) === userIdStr) {
      return res.status(400).json({ success: false, message: 'You cannot mark your own review as helpful' });
    }

    const helpful = Array.isArray(review.helpful) ? review.helpful.map(String) : [];
    review.helpful = helpful.includes(userIdStr) ? helpful.filter((id) => id !== userIdStr) : [...helpful, userIdStr];
    await review.save();

    res.status(200).json({
      success: true,
      data: { helpful: review.helpful.length, helpfulByMe: review.helpful.includes(userIdStr) }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Reply to a review about me
// @route   PUT /api/reviews/:id/reply
// @access  Private (reviewee)
export const replyToReview = async (req, res, next) => {
  try {
    const review = await Review.findById(req.params.id);
    if (!review) {
      return res.status(404).json({ success: false, message: 'Review not found' });
    }
    if (getEntityId(review.reviewee) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Only the person who was reviewed can reply' });
    }
    const text = sanitizeInput(req.body.text, 1000);
    if (!text || text.trim().length < 2) {
      return res.status(400).json({ success: false, message: 'Reply must be at least 2 characters' });
    }
    const isNew = !review.response?.text;
    review.response = { text: text.trim(), respondedAt: new Date().toISOString() };
    await review.save();

    if (isNew) {
      try {
        await Notification.create({
          recipient: getEntityId(review.reviewer),
          type: 'review',
          title: 'Reply to your review',
          message: `${req.user.name || 'Someone'} replied to your review.`,
          link: req.user.role === 'worker' ? '/dashboard/employer/reviews' : '/dashboard/worker/reviews',
          data: { reviewId: review._id }
        });
      } catch (_e) {}
    }

    res.status(200).json({ success: true, data: { response: review.response } });
  } catch (error) {
    next(error);
  }
};

// @desc    Remove my reply to a review
// @route   DELETE /api/reviews/:id/reply
// @access  Private (reviewee)
export const deleteReply = async (req, res, next) => {
  try {
    const review = await Review.findById(req.params.id);
    if (!review) {
      return res.status(404).json({ success: false, message: 'Review not found' });
    }
    if (getEntityId(review.reviewee) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Only the person who was reviewed can remove the reply' });
    }
    review.response = null;
    await review.save();
    res.status(200).json({ success: true, data: { response: null } });
  } catch (error) {
    next(error);
  }
};

// @desc    Report a review for moderation
// @route   POST /api/reviews/:id/report
// @access  Private
export const reportReview = async (req, res, next) => {
  try {
    const review = await Review.findById(req.params.id);
    if (!review) {
      return res.status(404).json({ success: false, message: 'Review not found' });
    }
    const userId = String(req.user._id);
    if (getEntityId(review.reviewer) === userId) {
      return res.status(400).json({ success: false, message: 'You cannot report your own review' });
    }
    const reason = String(req.body.reason || '');
    if (!REPORT_REASONS.includes(reason)) {
      return res.status(400).json({ success: false, message: `Reason must be one of: ${REPORT_REASONS.join(', ')}` });
    }
    const reports = Array.isArray(review.reports) ? review.reports : [];
    if (reports.some((report) => String(report.user) === userId)) {
      return res.status(409).json({ success: false, message: 'You have already reported this review' });
    }
    review.reports = [...reports, {
      user: userId,
      reason,
      details: sanitizeInput(req.body.details, 500) || '',
      createdAt: new Date().toISOString()
    }];
    await review.save();

    try {
      const admins = await User.find({ role: 'admin' });
      for (const admin of admins) {
        await Notification.create({
          recipient: admin._id,
          type: 'review',
          title: 'Review reported',
          message: `A review was reported as ${reason}.`,
          link: '/dashboard/admin/reviews',
          data: { reviewId: review._id }
        });
      }
    } catch (_e) {}

    res.status(200).json({ success: true, message: 'Thanks, the review was sent to moderators' });
  } catch (error) {
    next(error);
  }
};
