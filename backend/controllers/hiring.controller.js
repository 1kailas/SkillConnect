import Hiring from '../models/Hiring.model.js';
import Worker from '../models/Worker.model.js';
import Job from '../models/Job.model.js';
import Notification from '../models/Notification.model.js';
import Review from '../models/Review.model.js';
import { sanitizeInput } from '../utils/sanitize.js';
import { haversineDistanceMeters } from '../utils/geo.js';

const getEntityId = (entity) => {
  if (!entity) return '';
  return typeof entity === 'object' ? String(entity._id || entity.id || '') : String(entity);
};

const isParticipant = (hiring, user) => {
  const userId = String(user._id);
  return getEntityId(hiring.employer) === userId || getEntityId(hiring.worker) === userId;
};

const canViewTracking = (hiring, user) => {
  if (user.role === 'admin') return true;
  if (getEntityId(hiring.worker) === String(user._id)) return true;
  return hiring.status === 'active' && hiring.sharingEnabled === true;
};

const stripContacts = (userObj) => {
  if (!userObj || typeof userObj !== 'object') return;
  delete userObj.phone;
  delete userObj.email;
};

const presentHiring = async (hiring, user) => {
  const obj = hiring?.toObject ? hiring.toObject() : { ...hiring };
  if (!canViewTracking(obj, user)) {
    obj.lastLocation = null;
    obj.trail = [];
  }

  const userId = String(user._id);
  const activeContact = ['active', 'completed'].includes(obj.status);
  if (!activeContact || user.role === 'admin') {
    if (user.role !== 'admin') {
      stripContacts(obj.employer);
      stripContacts(obj.worker);
    }
  } else if (getEntityId(obj.employer) === userId) {
    stripContacts(obj.employer);
  } else {
    stripContacts(obj.worker);
  }
  obj.reviewedByMe = Boolean(await Review.findOne({ reviewer: user._id, hiring: obj._id }));
  return obj;
};

const populateHiring = (query) => query
  .populate('employer', 'name companyName avatar rating location phone email')
  .populate('worker', 'name avatar profession rating location phone email')
  .populate('job', 'title location');

const loadHiring = async (id) => populateHiring(Hiring.findById(id));

const notify = async (recipient, title, message, link, data = {}) => {
  try {
    await Notification.create({ recipient, type: 'application', title, message, link, data });
  } catch (_error) {
    // Non-blocking
  }
};

const validCoordinate = (lat, lng) => (
  Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180
);

const validateWorkLocation = (workLocation) => {
  if (workLocation === undefined || workLocation === null) return null;
  if (typeof workLocation !== 'object') return false;
  const lat = Number(workLocation.lat);
  const lng = Number(workLocation.lng);
  if (!validCoordinate(lat, lng)) return false;
  return {
    lat,
    lng,
    address: workLocation.address ? sanitizeInput(String(workLocation.address), 250) : undefined,
    city: workLocation.city ? sanitizeInput(String(workLocation.city), 100) : undefined
  };
};

export const getHirings = async (req, res, next) => {
  try {
    const pagingRequested = ['page', 'limit', 'status', 'q'].some((key) => req.query[key] !== undefined);
    if (req.user.role === 'admin' && pagingRequested) {
      const page = Math.max(1, parseInt(req.query.page, 10) || 1);
      const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
      const allowedStatuses = ['pending', 'active', 'completed', 'declined', 'cancelled', 'all'];
      const status = allowedStatuses.includes(req.query.status) ? req.query.status : 'all';
      const q = sanitizeInput(String(req.query.q || ''), 100).trim().toLowerCase();

      const allHirings = await populateHiring(Hiring.find({}).sort('-createdAt'));
      const matchesQuery = (hiring) => {
        if (!q) return true;
        return [
          hiring.title,
          hiring.employer?.name,
          hiring.worker?.name,
          hiring.workLocation?.city,
          hiring.employer?.location?.city,
          hiring.worker?.location?.city
        ].filter(Boolean).some((value) => String(value).toLowerCase().includes(q));
      };
      const qFiltered = allHirings.filter(matchesQuery);
      const counts = { pending: 0, active: 0, completed: 0, declined: 0, cancelled: 0, all: qFiltered.length };
      qFiltered.forEach((hiring) => {
        if (counts[hiring.status] !== undefined) counts[hiring.status]++;
      });
      const statusFiltered = status === 'all' ? qFiltered : qFiltered.filter((hiring) => hiring.status === status);
      const total = statusFiltered.length;
      const pages = Math.ceil(total / limit);
      const pageItems = statusFiltered.slice((page - 1) * limit, page * limit);

      return res.status(200).json({
        success: true,
        data: await Promise.all(pageItems.map((hiring) => presentHiring(hiring, req.user))),
        pagination: { page, limit, total, pages },
        counts
      });
    }

    const query = req.user.role === 'admin'
      ? {}
      : { $or: [{ employer: req.user._id }, { worker: req.user._id }] };
    if (req.query.status) query.status = sanitizeInput(String(req.query.status), 30);

    const hirings = await populateHiring(Hiring.find(query).sort('-createdAt'));
    res.status(200).json({
      success: true,
      count: hirings.length,
      data: await Promise.all(hirings.map((hiring) => presentHiring(hiring, req.user)))
    });
  } catch (error) {
    next(error);
  }
};

export const getHiring = async (req, res, next) => {
  try {
    const hiring = await loadHiring(req.params.id);
    if (!hiring) {
      return res.status(404).json({ success: false, message: 'Hiring not found' });
    }
    if (req.user.role !== 'admin' && !isParticipant(hiring, req.user)) {
      return res.status(403).json({ success: false, message: 'Not authorized to view this hiring' });
    }
    res.status(200).json({ success: true, data: await presentHiring(hiring, req.user) });
  } catch (error) {
    next(error);
  }
};

export const createHiring = async (req, res, next) => {
  try {
    if (req.user.role !== 'employer') {
      return res.status(403).json({ success: false, message: 'Only employers can hire workers' });
    }

    const { workerId, description, jobId, startDate, agreedAmount } = req.body;
    const title = sanitizeInput(String(req.body.title || ''), 150);
    if (!workerId || !title) {
      return res.status(400).json({ success: false, message: 'workerId and title are required' });
    }

    const worker = await Worker.findById(workerId);
    if (!worker || worker.role !== 'worker' || worker.isActive === false) {
      return res.status(404).json({ success: false, message: 'Active worker not found' });
    }

    let job = null;
    if (jobId) {
      job = await Job.findById(jobId);
      if (!job || getEntityId(job.employer) !== String(req.user._id)) {
        return res.status(404).json({ success: false, message: 'Job not found for this employer' });
      }
    }

    const workLocation = validateWorkLocation(req.body.workLocation);
    if (workLocation === false) {
      return res.status(400).json({ success: false, message: 'workLocation requires finite lat (-90..90) and lng (-180..180)' });
    }

    const existing = await Hiring.find({ employer: req.user._id, worker: workerId });
    const duplicate = existing.some((hiring) => {
      if (!['pending', 'active'].includes(hiring.status)) return false;
      if (jobId) return getEntityId(hiring.job) === String(jobId);
      return hiring.source === 'direct';
    });
    if (duplicate) {
      return res.status(409).json({ success: false, message: 'A pending or active hiring already exists for this worker' });
    }

    const hiring = await Hiring.create({
      employer: req.user._id,
      worker: workerId,
      job: jobId || undefined,
      source: 'direct',
      title,
      description: description ? sanitizeInput(String(description), 2000) : undefined,
      status: 'pending',
      agreedAmount: agreedAmount !== undefined && Number.isFinite(Number(agreedAmount)) ? Number(agreedAmount) : undefined,
      startDate: startDate || undefined,
      workLocation: workLocation || undefined,
      sharingEnabled: false,
      lastLocation: null,
      trail: []
    });

    await notify(
      workerId,
      'New Direct Hire Request',
      `${req.user.companyName || req.user.name} wants to hire you for "${title}".`,
      '/dashboard/worker/hirings',
      { hiringId: hiring._id }
    );

    const populated = await loadHiring(hiring._id);
    res.status(201).json({ success: true, data: await presentHiring(populated, req.user) });
  } catch (error) {
    next(error);
  }
};

export const respondToHiring = async (req, res, next) => {
  try {
    const hiring = await Hiring.findById(req.params.id);
    if (!hiring) {
      return res.status(404).json({ success: false, message: 'Hiring not found' });
    }
    if (getEntityId(hiring.worker) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Only the hired worker can respond' });
    }
    if (hiring.status !== 'pending') {
      return res.status(409).json({ success: false, message: 'Only pending hirings can be accepted or declined' });
    }
    if (typeof req.body.accept !== 'boolean') {
      return res.status(400).json({ success: false, message: 'accept must be a boolean' });
    }

    const accepted = req.body.accept;
    hiring.status = accepted ? 'active' : 'declined';
    hiring.respondedAt = new Date().toISOString();
    if (accepted) hiring.hiredAt = new Date().toISOString();
    await hiring.save();

    await notify(
      getEntityId(hiring.employer),
      accepted ? 'Hire Request Accepted' : 'Hire Request Declined',
      `${req.user.name} ${accepted ? 'accepted' : 'declined'} your hiring request for "${hiring.title}".`,
      '/dashboard/employer/hired',
      { hiringId: hiring._id }
    );

    const populated = await loadHiring(hiring._id);
    res.status(200).json({ success: true, data: await presentHiring(populated, req.user) });
  } catch (error) {
    next(error);
  }
};

const clearTracking = (hiring) => {
  hiring.sharingEnabled = false;
  hiring.lastLocation = null;
  hiring.trail = [];
};

export const completeHiring = async (req, res, next) => {
  try {
    const hiring = await Hiring.findById(req.params.id);
    if (!hiring) {
      return res.status(404).json({ success: false, message: 'Hiring not found' });
    }
    if (getEntityId(hiring.employer) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Only the employer can complete this hiring' });
    }
    if (hiring.status !== 'active') {
      return res.status(409).json({ success: false, message: 'Only active hirings can be completed' });
    }

    hiring.status = 'completed';
    hiring.completedAt = new Date().toISOString();
    clearTracking(hiring);
    await hiring.save();
    req.app.get('io')?.to(`hiring:${hiring._id}`).emit('hiring-sharing', {
      hiringId: String(hiring._id),
      enabled: false
    });

    if (hiring.job) {
      const job = await Job.findById(getEntityId(hiring.job));
      if (job) {
        const remaining = await Hiring.find({ job: job._id, status: 'active' });
        if (remaining.length === 0) {
          job.status = 'completed';
          await job.save();
        }
      }
    }

    const worker = await Worker.findById(getEntityId(hiring.worker));
    if (worker && Number.isFinite(Number(worker.completedJobs))) {
      worker.completedJobs = Number(worker.completedJobs) + 1;
      await worker.save();
    }

    await notify(
      getEntityId(hiring.worker),
      'Hiring Marked Completed',
      `"${hiring.title}" has been marked as completed.`,
      '/dashboard/worker/hirings',
      { hiringId: hiring._id }
    );

    const populated = await loadHiring(hiring._id);
    res.status(200).json({ success: true, data: await presentHiring(populated, req.user) });
  } catch (error) {
    next(error);
  }
};

export const cancelHiring = async (req, res, next) => {
  try {
    const hiring = await Hiring.findById(req.params.id);
    if (!hiring) {
      return res.status(404).json({ success: false, message: 'Hiring not found' });
    }
    const adminCancelling = req.user.role === 'admin';
    if (!adminCancelling && !isParticipant(hiring, req.user)) {
      return res.status(403).json({ success: false, message: 'Not authorized to cancel this hiring' });
    }
    if (adminCancelling && !String(req.body.reason || '').trim()) {
      return res.status(400).json({ success: false, message: 'A cancellation reason is required for admin cancellation' });
    }
    if (!['pending', 'active'].includes(hiring.status)) {
      return res.status(409).json({ success: false, message: 'Only pending or active hirings can be cancelled' });
    }

    hiring.status = 'cancelled';
    hiring.cancelledAt = new Date().toISOString();
    hiring.cancelledBy = req.user._id;
    hiring.cancelReason = req.body.reason ? sanitizeInput(String(req.body.reason), 500) : undefined;
    clearTracking(hiring);
    await hiring.save();
    req.app.get('io')?.to(`hiring:${hiring._id}`).emit('hiring-sharing', {
      hiringId: String(hiring._id),
      enabled: false
    });

    const recipients = adminCancelling
      ? [getEntityId(hiring.employer), getEntityId(hiring.worker)]
      : [getEntityId(hiring.employer) === String(req.user._id) ? getEntityId(hiring.worker) : getEntityId(hiring.employer)];
    await Promise.all(recipients.map((recipient) => notify(
      recipient,
      'Hiring Cancelled',
      `"${hiring.title}" was cancelled${hiring.cancelReason ? `: ${hiring.cancelReason}` : '.'}`,
      getEntityId(hiring.worker) === recipient ? '/dashboard/worker/hirings' : '/dashboard/employer/hired',
      { hiringId: hiring._id }
    )));

    const populated = await loadHiring(hiring._id);
    res.status(200).json({ success: true, data: await presentHiring(populated, req.user) });
  } catch (error) {
    next(error);
  }
};

export const updateSharing = async (req, res, next) => {
  try {
    const hiring = await Hiring.findById(req.params.id);
    if (!hiring) {
      return res.status(404).json({ success: false, message: 'Hiring not found' });
    }
    if (getEntityId(hiring.worker) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Only the hired worker can control location sharing' });
    }
    if (hiring.status !== 'active') {
      return res.status(409).json({ success: false, message: 'Location sharing is only available for active hirings' });
    }
    if (typeof req.body.enabled !== 'boolean') {
      return res.status(400).json({ success: false, message: 'enabled must be a boolean' });
    }

    hiring.sharingEnabled = req.body.enabled;
    if (!req.body.enabled) {
      hiring.lastLocation = null;
      hiring.trail = [];
    }
    await hiring.save();

    req.app.get('io')?.to(`hiring:${hiring._id}`).emit('hiring-sharing', {
      hiringId: String(hiring._id),
      enabled: req.body.enabled
    });

    res.status(200).json({ success: true, data: await presentHiring(hiring, req.user) });
  } catch (error) {
    next(error);
  }
};

export const updateLocation = async (req, res, next) => {
  try {
    const hiring = await Hiring.findById(req.params.id);
    if (!hiring) {
      return res.status(404).json({ success: false, message: 'Hiring not found' });
    }
    if (getEntityId(hiring.worker) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Only the hired worker can post location updates' });
    }
    if (hiring.status !== 'active' || !hiring.sharingEnabled) {
      return res.status(409).json({ success: false, message: 'Location updates require an active hiring with sharing enabled' });
    }

    const lat = Number(req.body.lat);
    const lng = Number(req.body.lng);
    const accuracy = req.body.accuracy === undefined ? undefined : Number(req.body.accuracy);
    const heading = req.body.heading === undefined ? undefined : Number(req.body.heading);
    if (!validCoordinate(lat, lng) ||
      (accuracy !== undefined && !Number.isFinite(accuracy)) ||
      (heading !== undefined && !Number.isFinite(heading))) {
      return res.status(400).json({ success: false, message: 'Invalid location coordinates' });
    }

    const now = new Date();
    const previousUpdate = hiring.lastLocation?.updatedAt ? new Date(hiring.lastLocation.updatedAt).getTime() : 0;
    if (previousUpdate && now.getTime() - previousUpdate < 3000) {
      return res.status(200).json({ success: true, throttled: true });
    }

    const point = { lat, lng, at: now.toISOString() };
    hiring.lastLocation = {
      lat,
      lng,
      ...(accuracy !== undefined ? { accuracy } : {}),
      ...(heading !== undefined ? { heading } : {}),
      updatedAt: now.toISOString()
    };
    hiring.trail = [...(Array.isArray(hiring.trail) ? hiring.trail : []), point].slice(-100);
    await hiring.save();

    req.app.get('io')?.to(`hiring:${hiring._id}`).emit('hiring-location', {
      hiringId: String(hiring._id),
      location: hiring.lastLocation,
      point,
      trailPoint: point
    });

    res.status(200).json({ success: true, data: { lastLocation: hiring.lastLocation, point } });
  } catch (error) {
    next(error);
  }
};

export const getLocation = async (req, res, next) => {
  try {
    const hiring = await Hiring.findById(req.params.id);
    if (!hiring) {
      return res.status(404).json({ success: false, message: 'Hiring not found' });
    }
    if (req.user.role !== 'admin' && !isParticipant(hiring, req.user)) {
      return res.status(403).json({ success: false, message: 'Not authorized to view this hiring location' });
    }

    const visible = canViewTracking(hiring, req.user);
    const lastLocation = visible ? hiring.lastLocation || null : null;
    const trail = visible && Array.isArray(hiring.trail) ? hiring.trail : [];
    let distanceToSiteMeters = null;
    if (lastLocation && hiring.workLocation &&
      validCoordinate(Number(lastLocation.lat), Number(lastLocation.lng)) &&
      validCoordinate(Number(hiring.workLocation.lat), Number(hiring.workLocation.lng))) {
      distanceToSiteMeters = haversineDistanceMeters(
        Number(lastLocation.lat), Number(lastLocation.lng),
        Number(hiring.workLocation.lat), Number(hiring.workLocation.lng)
      );
    }

    const stale = !lastLocation?.updatedAt || Date.now() - new Date(lastLocation.updatedAt).getTime() > 2 * 60 * 1000;
    res.status(200).json({
      success: true,
      data: {
        hiringId: String(hiring._id),
        status: hiring.status,
        sharingEnabled: hiring.sharingEnabled === true,
        lastLocation,
        trail,
        workLocation: hiring.workLocation || null,
        distanceToSiteMeters,
        stale
      }
    });
  } catch (error) {
    next(error);
  }
};
