import User from '../models/User.model.js';
import Worker from '../models/Worker.model.js';
import Employer from '../models/Employer.model.js';
import Job from '../models/Job.model.js';
import Review from '../models/Review.model.js';
import Hiring from '../models/Hiring.model.js';
import { getSettings, updateSettings } from '../services/settings.service.js';

import { safeRegex } from '../utils/sanitize.js';
import { presentCertificate, certificateEffectiveStatus } from '../utils/presenters.js';

// @desc    Get all users
// @route   GET /api/admin/users
// @access  Private/Admin
export const getUsers = async (req, res, next) => {
  try {
    const { role, isActive, search, page = 1, limit = 20 } = req.query;

    const query = {};

    if (role) {
      query.role = role;
    }

    if (isActive !== undefined) {
      query.isActive = isActive === 'true';
    }

    if (search && search.trim() !== '') {
      const reg = safeRegex(search.trim());
      query.$or = [
        { name: reg },
        { email: reg },
        { phone: reg },
        { profession: reg },
        { companyName: reg }
      ];
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const users = await User.find(query)
      .sort('-createdAt')
      .limit(parseInt(limit))
      .skip(skip)
      .select('-password');

    const total = await User.countDocuments(query);

    res.status(200).json({
      success: true,
      count: users.length,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / parseInt(limit)),
      data: users.map((user) => {
        const obj = user?.toObject ? user.toObject() : { ...user };
        delete obj.password;
        delete obj.resetPasswordToken;
        delete obj.resetPasswordExpire;
        return obj;
      })
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update user status
// @route   PUT /api/admin/users/:id/status
// @access  Private/Admin
export const updateUserStatus = async (req, res, next) => {
  try {
    const { isActive, isVerified } = req.body;

    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Prevent admins from modifying admin accounts (including their own)
    if (user.role === 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Cannot modify admin accounts'
      });
    }

    if (isActive !== undefined) {
      user.isActive = isActive;
    }

    if (isVerified !== undefined) {
      user.isVerified = isVerified;
    }

    await user.save();

    const data = user?.toObject ? user.toObject() : { ...user };
    delete data.password;
    delete data.resetPasswordToken;
    delete data.resetPasswordExpire;
    res.status(200).json({
      success: true,
      data
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get platform statistics
// @route   GET /api/admin/stats
// @access  Private/Admin
export const getStats = async (req, res, next) => {
  try {
    const totalUsers = await User.countDocuments();
    const totalWorkers = await Worker.countDocuments();
    const totalEmployers = await Employer.countDocuments();
    const totalJobs = await Job.countDocuments();
    const activeJobs = await Job.countDocuments({ status: 'open' });
    const completedJobs = await Job.countDocuments({ status: 'completed' });
    const totalReviews = await Review.countDocuments();
    const totalHirings = await Hiring.countDocuments();
    const activeHirings = await Hiring.countDocuments({ status: 'active' });
    const completedHirings = await Hiring.countDocuments({ status: 'completed' });

    // Recent registrations (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const recentUsers = await User.countDocuments({
      createdAt: { $gte: thirtyDaysAgo }
    });

    const certificateWorkers = await Worker.find({});
    const certificateCounts = { pending: 0, verified: 0, rejected: 0, expired: 0 };
    certificateWorkers.forEach((worker) => {
      (worker.certificates || []).forEach((cert) => {
        const status = certificateEffectiveStatus(cert);
        if (certificateCounts[status] !== undefined) certificateCounts[status]++;
      });
    });

    const stats = {
      users: {
        total: totalUsers,
        workers: totalWorkers,
        employers: totalEmployers,
        recent: recentUsers
      },
      jobs: {
        total: totalJobs,
        active: activeJobs,
        completed: completedJobs
      },
      reviews: {
        total: totalReviews
      },
      hirings: {
        total: totalHirings,
        active: activeHirings,
        completed: completedHirings
      },
      certificates: certificateCounts
    };

    res.status(200).json({
      success: true,
      data: stats
    });
  } catch (error) {
    next(error);
  }
};

const collectAdminCertificates = async () => {
  const workers = await Worker.find({}).select('name email profession certificates');
  const items = [];
  workers.forEach((worker) => {
    (worker.certificates || []).forEach((cert) => {
      const duplicateOf = [];
      workers.forEach((other) => {
        if (String(other._id) === String(worker._id)) return;
        if ((other.certificates || []).some((candidate) => String(candidate.certificateId || '').toLowerCase() === String(cert.certificateId || '').toLowerCase() && cert.certificateId)) {
          duplicateOf.push({ workerId: other._id, workerName: other.name });
        }
      });
      items.push({
        workerId: worker._id,
        workerName: worker.name,
        workerEmail: worker.email,
        workerProfession: worker.profession,
        certificate: presentCertificate(cert, worker._id, { admin: true }),
        duplicateOf
      });
    });
  });
  return items;
};

// @desc    Get certificates for admin verification oversight
// @route   GET /api/admin/certificates
// @access  Private/Admin
export const getAdminCertificates = async (req, res, next) => {
  try {
    const { status = 'pending', q = '', page = 1, limit = 20 } = req.query;
    const items = await collectAdminCertificates();
    const counts = { pending: 0, verified: 0, rejected: 0, expired: 0 };
    items.forEach((item) => {
      const certStatus = item.certificate.status;
      if (counts[certStatus] !== undefined) counts[certStatus]++;
    });
    let filtered = status === 'all' ? items : items.filter((item) => item.certificate.status === status);
    if (q.trim()) {
      const needle = q.trim().toLowerCase();
      filtered = filtered.filter((item) => [item.workerName, item.workerEmail, item.workerProfession, item.certificate.title, item.certificate.issuer, item.certificate.certificateId]
        .filter(Boolean).some((value) => String(value).toLowerCase().includes(needle)));
    }
    filtered.sort((a, b) => new Date(b.certificate.submittedAt || 0) - new Date(a.certificate.submittedAt || 0));
    const perPage = Math.max(1, parseInt(limit, 10) || 20);
    const currentPage = Math.max(1, parseInt(page, 10) || 1);
    const total = filtered.length;
    const data = filtered.slice((currentPage - 1) * perPage, currentPage * perPage);
    res.status(200).json({
      success: true,
      count: data.length,
      total,
      page: currentPage,
      pages: Math.ceil(total / perPage),
      counts,
      data
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get certificates pending verification
// @route   GET /api/admin/certificates/pending
// @access  Private/Admin
export const getCertificatesForVerification = async (req, res, next) => {
  try {
    const items = (await collectAdminCertificates()).filter((item) => item.certificate.status === 'pending');
    res.status(200).json({
      success: true,
      count: items.length,
      data: items
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all reviews (admin)
// @route   GET /api/admin/reviews
// @access  Private/Admin
export const getReviews = async (req, res, next) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const all = await Review.find().sort('-createdAt');
    const flaggedIds = new Set(all.filter((review) => Array.isArray(review.reports) && review.reports.length > 0).map((review) => String(review._id)));
    const wantFlagged = req.query.flagged === 'true';
    const pool = wantFlagged ? all.filter((review) => flaggedIds.has(String(review._id))) : all;
    const pageIds = pool.slice(skip, skip + parseInt(limit)).map((review) => String(review._id));

    const reviews = pageIds.length
      ? await Review.find({ _id: { $in: pageIds } })
        .sort('-createdAt')
        .populate('reviewer', 'name avatar email')
        .populate('reviewee', 'name avatar email')
        .populate('job', 'title')
      : [];

    const total = pool.length;

    res.status(200).json({
      success: true,
      count: reviews.length,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / parseInt(limit)),
      flaggedCount: flaggedIds.size,
      data: reviews.map((review) => {
        const data = JSON.parse(JSON.stringify(review));
        data.reportCount = Array.isArray(data.reports) ? data.reports.length : 0;
        data.helpful = Array.isArray(data.helpful) ? data.helpful.length : 0;
        return data;
      })
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Dismiss all reports on a review (keeps the review)
// @route   PUT /api/admin/reviews/:id/dismiss-reports
// @access  Private/Admin
export const dismissReviewReports = async (req, res, next) => {
  try {
    const review = await Review.findById(req.params.id);
    if (!review) {
      return res.status(404).json({ success: false, message: 'Review not found' });
    }
    review.reports = [];
    await review.save();
    res.status(200).json({ success: true, message: 'Reports dismissed' });
  } catch (error) {
    next(error);
  }
};

// @desc    Get platform settings
// @route   GET /api/admin/settings
// @access  Private/Admin
export const getPlatformSettings = async (req, res, next) => {
  try {
    res.status(200).json({
      success: true,
      data: getSettings()
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update platform settings
// @route   PUT /api/admin/settings
// @access  Private/Admin
export const updatePlatformSettings = async (req, res, next) => {
  try {
    const settings = updateSettings(req.body);
    res.status(200).json({
      success: true,
      message: 'Platform settings updated successfully',
      data: settings
    });
  } catch (error) {
    next(error);
  }
};
