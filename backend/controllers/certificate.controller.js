import fs from 'node:fs';
import path from 'node:path';
import Worker from '../models/Worker.model.js';
import Notification from '../models/Notification.model.js';
import { sanitizeInput } from '../utils/sanitize.js';
import { presentCertificate, certificateEffectiveStatus, isCertificateExpired } from '../utils/presenters.js';
import { recomputeWorkerVerification } from '../services/certificate.service.js';
import { uploadDir, certificateUploadDir } from '../middleware/upload.middleware.js';
import { sendCertificateStatusEmail } from '../services/mail.service.js';

const notFound = (res) => res.status(404).json({ success: false, message: 'Certificate not found in registry' });

// @desc    Stream protected certificate document
// @route   GET /api/certificates/:workerId/:certId/file
// @access  Private/Worker owner or Admin
export const getCertificateFile = async (req, res, next) => {
  try {
    if (req.user.role !== 'admin' && String(req.user._id) !== String(req.params.workerId)) {
      return res.status(403).json({ success: false, message: 'Not authorized to access this certificate document' });
    }
    const worker = await Worker.findById(req.params.workerId);
    const certificate = worker?.certificates?.id(req.params.certId);
    if (!worker || !certificate) return notFound(res);

    let filePath;
    if (certificate.fileName) {
      filePath = path.join(certificateUploadDir, path.basename(certificate.fileName));
    } else if (certificate.fileUrl?.startsWith('/uploads/')) {
      filePath = path.join(uploadDir, path.basename(certificate.fileUrl));
    }
    if (!filePath || !fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, message: 'Certificate document not found' });
    }

    const ext = path.extname(filePath).toLowerCase();
    const type = ext === '.pdf' ? 'application/pdf' : ext === '.png' ? 'image/png' : 'image/jpeg';
    res.setHeader('Content-Type', type);
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    return res.sendFile(filePath);
  } catch (error) {
    next(error);
  }
};

// @desc    Verify certificate
// @route   POST /api/certificates/verify
// @access  Private/Admin
export const verifyCertificate = async (req, res, next) => {
  try {
    const { workerId, certificateId, adminNote, expiryDate } = req.body;
    let { action, reason } = req.body;
    if (!action && req.body.isVerified !== undefined) {
      if (req.body.isVerified === true) action = 'approve';
      else if (reason && String(reason).trim()) action = 'reject';
      else return res.status(400).json({ success: false, message: 'Rejection reason is required' });
    }
    if (!['approve', 'reject', 'revoke'].includes(action)) {
      return res.status(400).json({ success: false, message: 'Action must be approve, reject or revoke' });
    }

    const worker = await Worker.findById(workerId);
    if (!worker) return res.status(404).json({ success: false, message: 'Worker not found' });
    const certificate = worker.certificates?.id(certificateId);
    if (!certificate) return res.status(404).json({ success: false, message: 'Certificate not found' });

    const cleanReason = reason ? sanitizeInput(String(reason).trim(), 500) : '';
    if (['reject', 'revoke'].includes(action) && cleanReason.length < 5) {
      return res.status(400).json({ success: false, message: 'A reason of at least 5 characters is required' });
    }

    const currentStatus = certificateEffectiveStatus(certificate);
    if (action === 'approve' && !['pending', 'rejected'].includes(currentStatus)) {
      return res.status(409).json({ success: false, message: 'Only pending or rejected certificates can be approved' });
    }
    if (action === 'reject' && currentStatus !== 'pending') {
      return res.status(409).json({ success: false, message: 'Only pending certificates can be rejected' });
    }
    if (action === 'revoke' && currentStatus !== 'verified') {
      return res.status(409).json({ success: false, message: 'Only verified certificates can be revoked' });
    }

    if (action === 'approve') {
      certificate.status = 'verified';
      certificate.isVerified = true;
      certificate.verifiedBy = req.user._id;
      certificate.verifiedAt = new Date().toISOString();
      delete certificate.reason;
    } else if (action === 'reject') {
      certificate.status = 'rejected';
      certificate.isVerified = false;
      certificate.reason = cleanReason;
    } else {
      certificate.status = 'rejected';
      certificate.isVerified = false;
      certificate.reason = cleanReason;
    }
    if (adminNote !== undefined) certificate.adminNote = sanitizeInput(String(adminNote), 500);
    if (expiryDate !== undefined) certificate.expiryDate = expiryDate || undefined;
    certificate.history = [...(certificate.history || []), {
      action: action === 'approve' ? 'approved' : action === 'reject' ? 'rejected' : 'revoked',
      by: req.user._id,
      at: new Date().toISOString(),
      reason: cleanReason || undefined
    }].slice(-30);

    await recomputeWorkerVerification(worker);
    await worker.save();

    const title = certificate.title || 'Professional Certificate';
    const messages = {
      approve: `Your certificate "${title}" has been verified.`,
      reject: `Your certificate "${title}" was rejected. Reason: ${cleanReason}`,
      revoke: `Verification for your certificate "${title}" was revoked. Reason: ${cleanReason}`
    };
    try {
      await Notification.create({
        recipient: worker._id,
        type: 'certificate_verified',
        title: 'Certificate Verification Update',
        message: messages[action],
        link: '/dashboard/worker/certificates',
        data: { certificateId }
      });
    } catch (_e) {}
    sendCertificateStatusEmail({ to: worker.email, name: worker.name, certificateTitle: title, action, reason: cleanReason }).catch(() => false);

    res.status(200).json({
      success: true,
      data: {
        workerId: worker._id,
        workerVerified: worker.isVerified,
        certificate: presentCertificate(certificate, worker._id, { admin: true })
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Public verification of worker certificates
// @route   GET /api/certificates/verify/:certId
// @access  Public
export const lookupCertificate = async (req, res, next) => {
  try {
    const rawId = (req.params.certId || '').trim();
    if (!rawId) return res.status(400).json({ success: false, message: 'Certificate ID is required' });
    const needle = rawId.toLowerCase();
    const workers = await Worker.find({ role: 'worker' });
    for (const worker of workers) {
      const found = (worker.certificates || []).find((cert) =>
        String(cert.certificateId || '').toLowerCase() === needle || String(cert._id || '') === rawId
      );
      if (!found) continue;
      const status = certificateEffectiveStatus(found);
      if (status === 'expired') {
        return res.status(200).json({
          success: true,
          data: {
            valid: false,
            expired: true,
            id: found.certificateId || found._id,
            name: found.title,
            expiryDate: found.expiryDate ? new Date(found.expiryDate).toISOString() : null
          }
        });
      }
      if (status !== 'verified') return notFound(res);
      return res.status(200).json({
        success: true,
        data: {
          valid: true,
          expired: false,
          id: found.certificateId || found._id,
          name: found.title,
          holderName: worker.name,
          holderProfession: worker.profession,
          issuer: found.issuer,
          issueDate: found.issueDate ? new Date(found.issueDate).toISOString() : null,
          expiryDate: found.expiryDate ? new Date(found.expiryDate).toISOString() : null,
          verifiedDate: found.verifiedAt ? new Date(found.verifiedAt).toISOString() : null,
          workerId: worker._id
        }
      });
    }
    return notFound(res);
  } catch (error) {
    next(error);
  }
};
