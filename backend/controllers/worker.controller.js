import fs from 'node:fs';
import path from 'node:path';
import Worker from '../models/Worker.model.js';
import User from '../models/User.model.js';
import Notification from '../models/Notification.model.js';
import { safeRegex, sanitizeInput } from '../utils/sanitize.js';
import { uploadDir, certificateUploadDir } from '../middleware/upload.middleware.js';
import { presentWorkerOwner, presentWorkerPublic, presentCertificate, isCertificateEffectivelyVerified } from '../utils/presenters.js';
import { recomputeWorkerVerification } from '../services/certificate.service.js';

const CITY_ALIASES = {
  trivandrum: ['trivandrum', 'thiruvananthapuram'],
  thiruvananthapuram: ['thiruvananthapuram', 'trivandrum'],
  kochi: ['kochi', 'ernakulam'],
  ernakulam: ['ernakulam', 'kochi'],
  calicut: ['calicut', 'kozhikode'],
  kozhikode: ['kozhikode', 'calicut']
};

// @desc    Get all workers
// @route   GET /api/workers
// @access  Public
export const getWorkers = async (req, res, next) => {
  try {
    const {
      skill,
      profession,
      search,
      city,
      rating,
      availability,
      page = 1,
      limit = 12,
      sortBy = '-createdAt'
    } = req.query;

    const query = { isActive: true };
    if (req.query.verified === 'true') query.isVerified = true;

    if (skill) {
      query['skills.name'] = { $regex: safeRegex(skill), $options: 'i' };
    }

    if (profession) {
      query.profession = safeRegex(profession.trim());
    }

    if (search && search.trim() !== '') {
      const reg = safeRegex(search.trim());
      query.$or = [
        { name: reg },
        { profession: reg },
        { 'skills.name': reg },
        { 'location.city': reg }
      ];
    }

    if (city) {
      const normalizedCity = city.trim().toLowerCase();
      const aliases = CITY_ALIASES[normalizedCity];
      if (aliases) {
        query['location.city'] = { $in: aliases.map(a => safeRegex(a)) };
      } else {
        query['location.city'] = safeRegex(city.trim());
      }
    }

    if (rating) {
      query['rating.average'] = { $gte: parseFloat(rating) };
    }

    if (availability) {
      query['availability.status'] = availability;
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    let workerQuery = Worker.find(query).sort(sortBy).select('-password');
    let workers;
    let total;
    if (req.query.verified === 'true') {
      delete query.isVerified;
      workerQuery = Worker.find(query).sort(sortBy).select('-password');
      const allWorkers = await workerQuery;
      const verifiedWorkers = allWorkers.filter((worker) => (worker.certificates || []).some(isCertificateEffectivelyVerified));
      total = verifiedWorkers.length;
      workers = verifiedWorkers.slice(skip, skip + parseInt(limit));
    } else {
      workers = await workerQuery.limit(parseInt(limit)).skip(skip);
      total = await Worker.countDocuments(query);
    }

    res.status(200).json({
      success: true,
      count: workers.length,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / parseInt(limit)),
      data: await Promise.all(workers.map((worker) => presentWorkerPublic(worker, req.user)))
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Search workers by location and skills
// @route   GET /api/workers/search
// @access  Public
export const searchWorkers = async (req, res, next) => {
  try {
    const {
      lat,
      lng,
      distance = 50,
      skills,
      availability,
      minRating = 0,
      page = 1,
      limit = 12
    } = req.query;

    let query = { isActive: true };
    if (req.query.verified === 'true') query.isVerified = true;

    // Geospatial search
    if (lat && lng) {
      query.location = {
        $near: {
          $geometry: {
            type: 'Point',
            coordinates: [parseFloat(lng), parseFloat(lat)]
          },
          $maxDistance: parseInt(distance) * 1000 // Convert km to meters
        }
      };
    }

    if (skills) {
      const skillsArray = skills.split(',').map(s => s.trim());
      query['skills.name'] = { $in: skillsArray.map(skill => safeRegex(skill)) };
    }

    if (availability) {
      query['availability.status'] = availability;
    }

    if (minRating) {
      query['rating.average'] = { $gte: parseFloat(minRating) };
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    let workers;
    let total;
    if (req.query.verified === 'true') {
      delete query.isVerified;
      const allWorkers = await Worker.find(query).select('-password');
      const verifiedWorkers = allWorkers.filter((worker) => (worker.certificates || []).some(isCertificateEffectivelyVerified));
      total = verifiedWorkers.length;
      workers = verifiedWorkers.slice(skip, skip + parseInt(limit));
    } else {
      workers = await Worker.find(query).limit(parseInt(limit)).skip(skip).select('-password');
      total = await Worker.countDocuments(query);
    }

    res.status(200).json({
      success: true,
      count: workers.length,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / parseInt(limit)),
      data: await Promise.all(workers.map((worker) => presentWorkerPublic(worker, req.user)))
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single worker
// @route   GET /api/workers/:id
// @access  Public
export const getWorker = async (req, res, next) => {
  try {
    const worker = await Worker.findById(req.params.id).select('-password');

    if (!worker) {
      return res.status(404).json({
        success: false,
        message: 'Worker not found'
      });
    }

    res.status(200).json({
      success: true,
      data: await presentWorkerPublic(worker, req.user)
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update worker profile
// @route   PUT /api/workers/profile
// @access  Private/Worker
export const updateWorker = async (req, res, next) => {
  try {
    // Whitelist allowed fields
    const allowedFields = [
      'name', 'phone', 'avatar', 'profession', 'bio', 'skills',
      'experience', 'hourlyRate', 'availability', 'location', 'languages',
      'certifications', 'portfolio', 'socialLinks'
    ];

    const fieldsToUpdate = {};
    allowedFields.forEach(field => {
      if (req.body[field] !== undefined) {
        fieldsToUpdate[field] = req.body[field];
      }
    });

    // Ensure no protected fields can be updated
    delete fieldsToUpdate.password;
    delete fieldsToUpdate.role;
    delete fieldsToUpdate.email;
    delete fieldsToUpdate.isActive;
    delete fieldsToUpdate.isVerified;
    delete fieldsToUpdate.rating;

    const worker = await Worker.findByIdAndUpdate(
      req.user._id,
      fieldsToUpdate,
      {
        new: true,
        runValidators: true
      }
    );

    res.status(200).json({
      success: true,
      data: presentWorkerOwner(worker)
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete worker account
// @route   DELETE /api/workers/profile
// @access  Private/Worker
export const deleteWorker = async (req, res, next) => {
  try {
    await Worker.findByIdAndUpdate(req.user._id, { isActive: false });

    res.status(200).json({
      success: true,
      message: 'Account deactivated successfully'
    });
  } catch (error) {
    next(error);
  }
};

const certificateMagicOk = (filePath) => {
  const fd = fs.openSync(filePath, 'r');
  const buf = Buffer.alloc(8);
  fs.readSync(fd, buf, 0, 8, 0);
  fs.closeSync(fd);
  return buf.subarray(0, 4).equals(Buffer.from('%PDF'))
    || (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47)
    || (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff);
};

const removeCertificateFile = (cert) => {
  const candidates = [];
  if (cert?.fileName) candidates.push(path.join(certificateUploadDir, path.basename(cert.fileName)));
  if (cert?.fileUrl?.startsWith('/uploads/')) candidates.push(path.join(uploadDir, path.basename(cert.fileUrl)));
  for (const filePath of candidates) {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  }
};

const validateCertificateUpload = (req, res) => {
  if (!req.file) {
    res.status(400).json({ success: false, message: 'Certificate document file is required' });
    return false;
  }
  if (!certificateMagicOk(req.file.path)) {
    fs.unlinkSync(req.file.path);
    res.status(400).json({ success: false, message: 'Certificate file content does not match a valid JPEG, PNG or PDF document' });
    return false;
  }
  return true;
};

const validateCertificateId = (value) => {
  const clean = sanitizeInput(String(value || '').trim(), 100);
  return clean.length >= 3 && clean.length <= 100 ? clean : null;
};

const notifyAdminsOfCertificate = async (worker, certificate, resubmitted = false) => {
  try {
    const admins = await User.find({ role: 'admin', isActive: true });
    await Promise.all(admins.map((admin) => Notification.create({
      recipient: admin._id,
      type: 'certificate',
      title: resubmitted ? 'Certificate Resubmitted' : 'Certificate Submitted',
      message: `${worker.name} ${resubmitted ? 'resubmitted' : 'submitted'} "${certificate.title}" for verification.`,
      link: '/dashboard/admin/certificates',
      data: { workerId: worker._id, certificateId: certificate._id }
    })));
  } catch (_e) {}
};

// @desc    Add certificate
// @route   POST /api/workers/certificate
// @access  Private/Worker
export const updateCertificate = async (req, res, next) => {
  try {
    const { title, issuer, issueDate, expiryDate } = req.body;
    const certId = validateCertificateId(req.body.certificateId);

    if (!title || !String(title).trim()) {
      return res.status(400).json({ success: false, message: 'Certificate title is required' });
    }
    if (!issuer || !String(issuer).trim()) {
      return res.status(400).json({ success: false, message: 'Issuing organization is required' });
    }
    if (!certId) {
      return res.status(400).json({ success: false, message: 'A certificate ID between 3 and 100 characters is required' });
    }
    if (!validateCertificateUpload(req, res)) return undefined;

    const worker = await Worker.findById(req.user._id);
    if (!worker) return res.status(404).json({ success: false, message: 'Worker profile not found' });
    if (!Array.isArray(worker.certificates)) worker.certificates = [];
    if (worker.certificates.length >= 20) {
      fs.unlinkSync(req.file.path);
      return res.status(400).json({ success: false, message: 'You can submit up to 20 certificates' });
    }
    if (worker.certificates.some((cert) => String(cert.certificateId || '').toLowerCase() === certId.toLowerCase())) {
      fs.unlinkSync(req.file.path);
      return res.status(409).json({ success: false, message: 'You have already submitted this certificate ID' });
    }

    const certificate = {
      title: sanitizeInput(title, 150),
      issuer: sanitizeInput(issuer, 150),
      certificateId: certId,
      issueDate: issueDate || undefined,
      expiryDate: expiryDate || undefined,
      fileName: req.file.filename,
      originalName: req.file.originalname,
      status: 'pending',
      isVerified: false,
      submittedAt: new Date().toISOString(),
      history: [{ action: 'submitted', by: req.user._id, at: new Date().toISOString() }]
    };
    worker.certificates.push(certificate);
    await recomputeWorkerVerification(worker);
    await worker.save();
    const saved = worker.certificates[worker.certificates.length - 1];
    notifyAdminsOfCertificate(worker, saved);

    res.status(200).json({
      success: true,
      data: presentWorkerOwner(worker),
      certificate: presentCertificate(saved, worker._id)
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Resubmit or update own certificate
// @route   PUT /api/workers/certificate/:certId
// @access  Private/Worker
export const resubmitCertificate = async (req, res, next) => {
  try {
    const worker = await Worker.findById(req.user._id);
    if (!worker) return res.status(404).json({ success: false, message: 'Worker profile not found' });
    const certificate = worker.certificates?.id(req.params.certId);
    if (!certificate) return res.status(404).json({ success: false, message: 'Certificate not found' });
    if (!['pending', 'rejected'].includes(certificate.status || 'pending')) {
      return res.status(409).json({ success: false, message: 'Only pending or rejected certificates can be updated' });
    }

    const certId = validateCertificateId(req.body.certificateId || certificate.certificateId);
    if (!certId) return res.status(400).json({ success: false, message: 'A certificate ID between 3 and 100 characters is required' });
    if ((worker.certificates || []).some((cert) => String(cert._id) !== String(certificate._id) && String(cert.certificateId || '').toLowerCase() === certId.toLowerCase())) {
      return res.status(409).json({ success: false, message: 'You have already submitted this certificate ID' });
    }
    if (req.file && !validateCertificateUpload(req, res)) return undefined;

    if (req.file) {
      removeCertificateFile(certificate);
      certificate.fileName = req.file.filename;
      certificate.originalName = req.file.originalname;
      delete certificate.fileUrl;
    }
    if (req.body.title) certificate.title = sanitizeInput(req.body.title, 150);
    if (req.body.issuer) certificate.issuer = sanitizeInput(req.body.issuer, 150);
    if (req.body.issueDate !== undefined) certificate.issueDate = req.body.issueDate || undefined;
    if (req.body.expiryDate !== undefined) certificate.expiryDate = req.body.expiryDate || undefined;
    certificate.certificateId = certId;
    certificate.status = 'pending';
    certificate.isVerified = false;
    delete certificate.reason;
    delete certificate.verifiedBy;
    delete certificate.verifiedAt;
    certificate.submittedAt = new Date().toISOString();
    certificate.history = [...(certificate.history || []), { action: 'resubmitted', by: req.user._id, at: new Date().toISOString() }].slice(-30);
    await recomputeWorkerVerification(worker);
    await worker.save();
    notifyAdminsOfCertificate(worker, certificate, true);

    res.status(200).json({ success: true, data: presentWorkerOwner(worker), certificate: presentCertificate(certificate, worker._id) });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete own certificate
// @route   DELETE /api/workers/certificate/:certId
// @access  Private/Worker
export const deleteCertificate = async (req, res, next) => {
  try {
    const worker = await Worker.findById(req.user._id);
    if (!worker) return res.status(404).json({ success: false, message: 'Worker profile not found' });
    const certificate = worker.certificates?.id(req.params.certId);
    if (!certificate) return res.status(404).json({ success: false, message: 'Certificate not found' });
    removeCertificateFile(certificate);
    worker.certificates.pull(certificate._id);
    await recomputeWorkerVerification(worker);
    await worker.save();
    res.status(200).json({ success: true, data: presentWorkerOwner(worker), message: 'Certificate deleted' });
  } catch (error) {
    next(error);
  }
};

// @desc    Add portfolio item
// @route   POST /api/workers/portfolio
// @access  Private/Worker
export const addPortfolio = async (req, res, next) => {
  try {
    const { title, description, projectDate, category, client } = req.body;

    if (!title || !String(title).trim()) {
      return res.status(400).json({ success: false, message: 'Project title is required' });
    }

    const portfolioItem = {
      title: sanitizeInput(title, 150),
      description: sanitizeInput(description, 2000),
      projectDate: projectDate || new Date().toISOString(),
      category: sanitizeInput(category, 100) || 'Residential',
      client: sanitizeInput(client, 150) || 'Private Client',
      imageUrl: req.file ? `/uploads/${req.file.filename}` : undefined
    };

    const worker = await Worker.findById(req.user._id);
    if (!worker) {
      return res.status(404).json({ success: false, message: 'Worker profile not found' });
    }
    if (!Array.isArray(worker.portfolio)) {
      worker.portfolio = [];
    }
    worker.portfolio.push(portfolioItem);
    await worker.save();

    res.status(200).json({
      success: true,
      data: presentWorkerOwner(worker)
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete portfolio item
// @route   DELETE /api/workers/portfolio/:portfolioId
// @access  Private/Worker
export const deletePortfolio = async (req, res, next) => {
  try {
    const worker = await Worker.findById(req.user._id);
    if (!worker) {
      return res.status(404).json({ success: false, message: 'Worker profile not found' });
    }
    if (!Array.isArray(worker.portfolio)) {
      worker.portfolio = [];
    }
    worker.portfolio = worker.portfolio.filter(
      item => item && String(item._id || item.id) !== String(req.params.portfolioId)
    );
    await worker.save();

    res.status(200).json({
      success: true,
      data: presentWorkerOwner(worker)
    });
  } catch (error) {
    next(error);
  }
};
