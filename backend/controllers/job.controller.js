import Job from '../models/Job.model.js';
import Worker from '../models/Worker.model.js';
import Employer from '../models/Employer.model.js';
import Notification from '../models/Notification.model.js';
import Hiring from '../models/Hiring.model.js';
import { hasEmployerContactAccess, isCertificateEffectivelyVerified } from '../utils/presenters.js';
import { getSettings } from '../services/settings.service.js';
import { safeRegex, sanitizeInput } from '../utils/sanitize.js';

const getEntityId = (entity) => {
  if (!entity) return '';
  return typeof entity === 'object' ? String(entity._id || entity.id || '') : String(entity);
};

const CATEGORY_ALIASES = {
  electrician: ['electrical', 'electrician'],
  electrical: ['electrical', 'electrician'],
  plumber: ['plumbing', 'plumber'],
  plumbing: ['plumbing', 'plumber'],
  carpenter: ['carpentry', 'carpenter'],
  carpentry: ['carpentry', 'carpenter'],
  painter: ['painting', 'painter'],
  painting: ['painting', 'painter'],
  mason: ['masonry', 'mason'],
  masonry: ['masonry', 'mason'],
  welder: ['welding', 'welder'],
  welding: ['welding', 'welder'],
  construction: ['construction', 'builder'],
  landscaping: ['landscaping', 'gardener'],
  cleaning: ['cleaning', 'housekeeping']
};

const CITY_ALIASES = {
  trivandrum: ['trivandrum', 'thiruvananthapuram'],
  thiruvananthapuram: ['thiruvananthapuram', 'trivandrum'],
  kochi: ['kochi', 'ernakulam'],
  ernakulam: ['ernakulam', 'kochi'],
  calicut: ['calicut', 'kozhikode'],
  kozhikode: ['kozhikode', 'calicut']
};

// @desc    Get all jobs
// @route   GET /api/jobs
// @access  Public
export const getJobs = async (req, res, next) => {
  try {
    const {
      category,
      jobType,
      city,
      status,
      search,
      q,
      type,
      page = 1,
      limit = 12,
      sortBy = '-createdAt',
      employer
    } = req.query;

    const query = { isActive: true };

    // If employer is 'me', filter by logged-in user
    if (employer === 'me' && req.user) {
      query.employer = req.user._id;
    } else if (employer) {
      query.employer = employer;
    }

    const searchVal = search || q;
    if (searchVal && searchVal.trim() !== '') {
      const reg = safeRegex(searchVal.trim());
      query.$or = [
        { title: reg },
        { description: reg },
        { category: reg },
        { skills: reg },
        { 'location.city': reg },
        { 'location.address': reg }
      ];
    }

    if (category && category !== 'All') {
      const normalizedCat = category.trim().toLowerCase();
      const aliases = CATEGORY_ALIASES[normalizedCat];
      if (aliases) {
        query.category = { $in: aliases.map(a => safeRegex(a)) };
      } else {
        query.category = safeRegex(category.trim());
      }
    }

    const effectiveJobType = jobType || type;
    if (effectiveJobType && effectiveJobType !== 'All') {
      const normalizedType = effectiveJobType.toLowerCase().replace(/\s+/g, '-');
      query.jobType = safeRegex(normalizedType);
    }

    if (city && city !== 'All') {
      const normalizedCity = city.trim().toLowerCase();
      const aliases = CITY_ALIASES[normalizedCity];
      if (aliases) {
        query['location.city'] = { $in: aliases.map(a => safeRegex(a)) };
      } else {
        query['location.city'] = safeRegex(city.trim());
      }
    }

    if (status && status !== 'All') {
      query.status = status;
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const jobs = await Job.find(query)
      .sort(sortBy)
      .limit(parseInt(limit))
      .skip(skip)
      .populate('employer', 'name companyName avatar rating');

    const total = await Job.countDocuments(query);

    res.status(200).json({
      success: true,
      count: jobs.length,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / parseInt(limit)),
      data: jobs
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Search jobs by location
// @route   GET /api/jobs/search
// @access  Public
export const searchJobs = async (req, res, next) => {
  try {
    const {
      lat,
      lng,
      distance = 50,
      skills,
      category,
      jobType,
      page = 1,
      limit = 12
    } = req.query;

    let query = { isActive: true, status: 'open' };

    if (lat && lng) {
      query.location = {
        $near: {
          $geometry: {
            type: 'Point',
            coordinates: [parseFloat(lng), parseFloat(lat)]
          },
          $maxDistance: parseInt(distance) * 1000
        }
      };
    }

    if (skills) {
      const skillsArray = skills.split(',').map(s => s.trim());
      query.skills = { $in: skillsArray.map(skill => safeRegex(skill)) };
    }

    if (category) {
      query.category = category;
    }

    if (jobType) {
      query.jobType = jobType;
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const jobs = await Job.find(query)
      .limit(parseInt(limit))
      .skip(skip)
      .populate('employer', 'name companyName avatar rating');

    const total = await Job.countDocuments(query);

    res.status(200).json({
      success: true,
      count: jobs.length,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / parseInt(limit)),
      data: jobs
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single job
// @route   GET /api/jobs/:id
// @access  Public
export const getJob = async (req, res, next) => {
  try {
    const job = await Job.findById(req.params.id)
      .populate('employer', 'name companyName avatar rating location phone email')
      .populate('applicants.worker', 'name avatar profession rating location');

    if (!job) {
      return res.status(404).json({
        success: false,
        message: 'Job not found'
      });
    }

    // Increment views
    job.views = Number(job.views || 0) + 1;
    await job.save();

    const data = job.toObject ? job.toObject() : job;
    const employerId = data.employer?._id || data.employer;
    const contactAccess = await hasEmployerContactAccess(req.user, employerId, data);
    if (!contactAccess && data.employer && typeof data.employer === 'object') {
      delete data.employer.phone;
      delete data.employer.email;
    }

    res.status(200).json({
      success: true,
      data
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create job
// @route   POST /api/jobs
// @access  Private/Employer
export const createJob = async (req, res, next) => {
  try {
    const allowedFields = [
      'title', 'description', 'category', 'jobType', 'skills', 'skillsRequired',
      'experienceRequired', 'budget', 'salary', 'location', 'duration',
      'requirements', 'workersNeeded', 'urgency', 'startDate'
    ];

    const jobData = {};
    allowedFields.forEach(field => {
      if (req.body[field] !== undefined) {
        jobData[field] = req.body[field];
      }
    });

    jobData.title = sanitizeInput(jobData.title, 150);
    if (!jobData.title) {
      return res.status(400).json({ success: false, message: 'Job title is required' });
    }

    jobData.description = sanitizeInput(jobData.description, 5000);
    jobData.category = sanitizeInput(jobData.category, 100);
    if (!jobData.salary && jobData.budget !== undefined) {
      const budgetNum = Number(jobData.budget) || 0;
      if (budgetNum > 0) {
        jobData.salary = { type: 'fixed', amount: budgetNum, min: budgetNum, max: budgetNum, currency: 'INR' };
      }
    }
    jobData.employer = req.user._id;
    jobData.status = 'open';
    jobData.isActive = true;

    const job = await Job.create(jobData);

    await Employer.findByIdAndUpdate(req.user._id, {
      $inc: { jobsPosted: 1 }
    });

    res.status(201).json({
      success: true,
      data: job
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update job
// @route   PUT /api/jobs/:id
// @access  Private/Employer
export const updateJob = async (req, res, next) => {
  try {
    let job = await Job.findById(req.params.id);

    if (!job) {
      return res.status(404).json({
        success: false,
        message: 'Job not found'
      });
    }

    // Make sure user is job owner
    if (getEntityId(job.employer) !== String(req.user._id)) {
      return res.status(401).json({
        success: false,
        message: 'Not authorized to update this job'
      });
    }

    // Whitelist allowed fields to update
    const allowedFields = [
      'title', 'description', 'category', 'jobType', 'skills', 'skillsRequired',
      'experienceRequired', 'budget', 'salary', 'location', 'duration', 'status',
      'requirements', 'workersNeeded', 'urgency', 'startDate'
    ];

    const updateData = {};
    allowedFields.forEach(field => {
      if (req.body[field] !== undefined) {
        updateData[field] = req.body[field];
      }
    });

    job = await Job.findByIdAndUpdate(req.params.id, updateData, {
      new: true,
      runValidators: true
    });

    res.status(200).json({
      success: true,
      data: job
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete job
// @route   DELETE /api/jobs/:id
// @access  Private/Employer
export const deleteJob = async (req, res, next) => {
  try {
    const job = await Job.findById(req.params.id);

    if (!job) {
      return res.status(404).json({
        success: false,
        message: 'Job not found'
      });
    }

    if (getEntityId(job.employer) !== String(req.user._id) && req.user.role !== 'admin') {
      return res.status(401).json({
        success: false,
        message: 'Not authorized to delete this job'
      });
    }

    await job.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Job deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Apply for job
// @route   POST /api/jobs/:id/apply
// @access  Private/Worker
export const applyForJob = async (req, res, next) => {
  try {
    const job = await Job.findById(req.params.id);

    if (!job) {
      return res.status(404).json({
        success: false,
        message: 'Job not found'
      });
    }

    if (job.status !== 'open') {
      return res.status(400).json({
        success: false,
        message: 'This job is no longer accepting applications'
      });
    }

    // Check if already applied
    const alreadyApplied = job.applicants.find(
      app => getEntityId(app.worker) === String(req.user._id)
    );

    if (alreadyApplied) {
      return res.status(400).json({
        success: false,
        message: 'You have already applied for this job'
      });
    }

    const settings = getSettings();

    if (settings.requireCertificateVerification) {
      const worker = await Worker.findById(req.user._id);
      const hasVerifiedCertificate = Array.isArray(worker?.certificates)
        && worker.certificates.some(isCertificateEffectivelyVerified);
      if (!hasVerifiedCertificate) {
        return res.status(403).json({
          success: false,
          message: 'A verified certificate is required before applying to jobs'
        });
      }
    }

    if (settings.maxDailyApplications > 0) {
      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);
      const allJobs = await Job.find({});
      let todayApplications = 0;
      allJobs.forEach(existingJob => {
        (existingJob.applicants || []).forEach(applicant => {
          if (getEntityId(applicant.worker) !== String(req.user._id)) return;
          const appliedAt = applicant.appliedAt ? new Date(applicant.appliedAt) : null;
          if (appliedAt && appliedAt >= startOfDay) todayApplications += 1;
        });
      });

      if (todayApplications >= settings.maxDailyApplications) {
        return res.status(429).json({
          success: false,
          message: `Daily application limit of ${settings.maxDailyApplications} reached. Please try again tomorrow.`
        });
      }
    }

    job.applicants.push({
      worker: req.user._id,
      coverLetter: sanitizeInput(req.body.coverLetter || '', 2000),
      expectedSalary: req.body.expectedSalary ? sanitizeInput(String(req.body.expectedSalary), 100) : undefined,
      availableDate: req.body.availableDate ? sanitizeInput(String(req.body.availableDate), 40) : undefined,
      status: 'pending',
      appliedAt: new Date()
    });

    await job.save();

    // Notify employer of new applicant
    try {
      const empId = getEntityId(job.employer);
      if (empId) {
        await Notification.create({
          recipient: empId,
          type: 'application',
          title: 'New Job Application',
          message: `${req.user.name || 'A worker'} applied for "${job.title}"`,
          link: `/dashboard/employer/jobs/${job._id}/applications`,
          data: { jobId: job._id }
        });
      }
    } catch (_e) {
      // Non-blocking
    }

    res.status(200).json({
      success: true,
      message: 'Application submitted successfully',
      data: job
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get job applications
// @route   GET /api/jobs/:id/applications
// @access  Private/Employer
export const getJobApplications = async (req, res, next) => {
  try {
    const job = await Job.findById(req.params.id)
      .populate('applicants.worker', 'name avatar profession rating location skills experience');

    if (!job) {
      return res.status(404).json({
        success: false,
        message: 'Job not found'
      });
    }

    if (getEntityId(job.employer) !== String(req.user._id)) {
      return res.status(401).json({
        success: false,
        message: 'Not authorized to view applications'
      });
    }

    res.status(200).json({
      success: true,
      count: job.applicants.length,
      data: job.applicants
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get my applications (for workers)
// @route   GET /api/jobs/applications/me
// @access  Private/Worker
export const getMyApplications = async (req, res, next) => {
  try {
    // Find all jobs where current user has applied
    const jobs = await Job.find({
      'applicants.worker': req.user._id
    })
      .populate('employer', 'name companyName avatar rating')
      .select('title category location salary applicants employer createdAt views');

    // Extract applications for this user
    const applications = jobs.map(job => {
      const myApplication = job.applicants.find(
        app => getEntityId(app.worker) === String(req.user._id)
      );
      return {
        _id: myApplication._id,
        job: {
          _id: job._id,
          title: job.title,
          category: job.category,
          location: job.location,
          salary: job.salary,
          employer: job.employer,
          views: job.views
        },
        status: myApplication.status,
        appliedAt: myApplication.appliedAt,
        coverLetter: myApplication.coverLetter
      };
    });

    res.status(200).json({
      success: true,
      count: applications.length,
      data: applications
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update application status
// @route   PUT /api/jobs/:id/applications/:applicationId
// @access  Private/Employer
export const updateApplicationStatus = async (req, res, next) => {
  try {
    const job = await Job.findById(req.params.id);

    if (!job) {
      return res.status(404).json({
        success: false,
        message: 'Job not found'
      });
    }

    if (getEntityId(job.employer) !== String(req.user._id)) {
      return res.status(401).json({
        success: false,
        message: 'Not authorized'
      });
    }

    const application = job.applicants.id(req.params.applicationId);

    if (!application) {
      return res.status(404).json({
        success: false,
        message: 'Application not found'
      });
    }

    const allowedStatuses = ['pending', 'reviewed', 'under_review', 'shortlisted', 'accepted', 'hired', 'rejected'];
    if (!allowedStatuses.includes(req.body.status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid application status'
      });
    }

    const previousStatus = application.status;
    const newStatus = req.body.status === 'accepted' ? 'hired' : req.body.status;
    application.status = newStatus;

    if (newStatus === 'hired') {
      job.hiredWorker = application.worker;
      const hiredCount = job.applicants.filter((applicant) => applicant.status === 'hired').length;
      job.status = hiredCount >= (job.workersNeeded || 1) ? 'in-progress' : 'open';

      const workerId = getEntityId(application.worker);
      const existingHirings = await Hiring.find({ job: job._id, worker: workerId });
      const hasOpenHiring = existingHirings.some((hiring) => ['pending', 'active'].includes(hiring.status));
      if (!hasOpenHiring) {
        const coordinates = Array.isArray(job.location?.coordinates) ? job.location.coordinates : null;
        const lng = coordinates ? Number(coordinates[0]) : NaN;
        const lat = coordinates ? Number(coordinates[1]) : NaN;
        const hasCoordinates = Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
        await Hiring.create({
          employer: job.employer,
          worker: workerId,
          job: job._id,
          source: 'application',
          title: job.title,
          description: job.description,
          status: 'active',
          hiredAt: new Date().toISOString(),
          workLocation: hasCoordinates ? {
            lat,
            lng,
            address: job.location.address,
            city: job.location.city
          } : undefined,
          sharingEnabled: false,
          lastLocation: null,
          trail: []
        });
      }
    } else if (previousStatus === 'hired') {
      const workerId = getEntityId(application.worker);
      const activeHirings = await Hiring.find({ job: job._id, worker: workerId, status: 'active' });
      for (const hiring of activeHirings) {
        hiring.status = 'cancelled';
        hiring.cancelledAt = new Date().toISOString();
        hiring.cancelledBy = req.user._id;
        hiring.cancelReason = 'Application status changed';
        hiring.sharingEnabled = false;
        hiring.lastLocation = null;
        hiring.trail = [];
        await hiring.save();
        req.app.get('io')?.to(`hiring:${hiring._id}`).emit('hiring-sharing', {
          hiringId: String(hiring._id),
          enabled: false
        });
      }
    }

    await job.save();

    // Notify worker of application update
    try {
      const wId = getEntityId(application.worker);
      if (wId) {
        const title = newStatus === 'hired'
          ? 'You Have Been Hired!'
          : newStatus === 'shortlisted'
          ? 'Application Shortlisted'
          : 'Application Status Updated';
        await Notification.create({
          recipient: wId,
          type: newStatus === 'hired' ? 'success' : 'application',
          title,
          message: `Your application for "${job.title}" has been updated to: ${newStatus}`,
          link: '/dashboard/worker/applications',
          data: { jobId: job._id }
        });
      }
    } catch (_e) {
      // Non-blocking
    }

    res.status(200).json({
      success: true,
      data: job
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Withdraw application
// @route   DELETE /api/jobs/:id/applications/:applicationId
// @access  Private/Worker
export const withdrawApplication = async (req, res, next) => {
  try {
    const job = await Job.findById(req.params.id);

    if (!job) {
      return res.status(404).json({
        success: false,
        message: 'Job not found'
      });
    }

    const application = job.applicants.id(req.params.applicationId);

    if (!application) {
      return res.status(404).json({
        success: false,
        message: 'Application not found'
      });
    }

    // Check if the logged in user is the applicant
    if (getEntityId(application.worker) !== String(req.user._id)) {
      return res.status(401).json({
        success: false,
        message: 'Not authorized to withdraw this application'
      });
    }

    // Check if application can be withdrawn
    if (application.status === 'hired') {
      return res.status(400).json({
        success: false,
        message: 'Cannot withdraw an application that has been hired'
      });
    }

    // Remove the application
    job.applicants.pull(application._id);
    await job.save();

    res.status(200).json({
      success: true,
      message: 'Application withdrawn successfully'
    });
  } catch (error) {
    next(error);
  }
};
