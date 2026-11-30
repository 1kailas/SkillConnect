import fs from 'node:fs';
import path from 'node:path';
import Worker from '../models/Worker.model.js';
import Notification from '../models/Notification.model.js';
import { isCertificateEffectivelyVerified, certificateEffectiveStatus } from '../utils/presenters.js';
import { uploadDir, certificateUploadDir } from '../middleware/upload.middleware.js';

export const recomputeWorkerVerification = async (worker) => {
  worker.isVerified = (worker.certificates || []).some(isCertificateEffectivelyVerified);
  return worker.isVerified;
};


const uniquePrivatePath = (basename) => {
  const ext = path.extname(basename);
  const stem = path.basename(basename, ext);
  let candidate = path.join(certificateUploadDir, basename);
  let index = 1;
  while (fs.existsSync(candidate)) {
    candidate = path.join(certificateUploadDir, `${stem}-legacy-${index}${ext}`);
    index++;
  }
  return candidate;
};

export const migrateLegacyCertificateFiles = async () => {
  const summary = { scanned: 0, moved: 0, missingFiles: 0, recordsUpdated: 0, errors: 0 };
  let workers = [];
  try {
    workers = await Worker.find({});
  } catch (_error) {
    return { ...summary, errors: 1 };
  }

  for (const worker of workers) {
    let changed = false;
    for (const cert of worker.certificates || []) {
      summary.scanned++;
      const legacyUrl = typeof cert.fileUrl === 'string' && cert.fileUrl.startsWith('/uploads/') && !cert.fileUrl.startsWith('/uploads/_private/')
        ? cert.fileUrl
        : null;
      if (!legacyUrl) continue;

      try {
        const basename = path.basename(legacyUrl);
        const source = path.join(uploadDir, basename);
        if (fs.existsSync(source)) {
          let destination = path.join(certificateUploadDir, basename);
          if (fs.existsSync(destination)) {
            const sameSize = fs.statSync(source).size === fs.statSync(destination).size;
            if (sameSize) fs.unlinkSync(source);
            else destination = uniquePrivatePath(basename);
          }
          if (fs.existsSync(source)) fs.renameSync(source, destination);
          cert.fileName = path.basename(destination);
          if (!cert.originalName) cert.originalName = basename;
          summary.moved++;
        } else if (!cert.fileName) {
          summary.missingFiles++;
        }
        delete cert.fileUrl;
        changed = true;
        summary.recordsUpdated++;
      } catch (_error) {
        summary.errors++;
      }
    }
    if (changed) await worker.save();
  }
  return summary;
};

export const sweepExpiredCertificates = async () => {
  let workers = [];
  try {
    workers = await Worker.find({});
  } catch (_error) {
    workers = [];
  }
  let expiredCount = 0;
  for (const worker of workers) {
    let changed = false;
    for (const cert of worker.certificates || []) {
      if ((cert.status === 'verified' || cert.isVerified) && cert.expiryDate && new Date(cert.expiryDate).getTime() < Date.now() && certificateEffectiveStatus(cert) === 'expired' && cert.status !== 'expired') {
        cert.status = 'expired';
        cert.isVerified = false;
        cert.history = [...(cert.history || []), { action: 'expired', at: new Date().toISOString(), reason: 'Certificate expiry date passed' }].slice(-30);
        changed = true;
        expiredCount++;
        try {
          await Notification.create({
            recipient: worker._id,
            type: 'certificate_verified',
            title: 'Certificate Expired',
            message: `Your certificate "${cert.title || 'Professional Certificate'}" has expired. Please renew and resubmit it.`,
            link: '/dashboard/worker/certificates',
            data: { certificateId: cert._id }
          });
        } catch (_e) {}
      }
    }
    if (changed) {
      await recomputeWorkerVerification(worker);
      await worker.save();
    }
  }
  return { expiredCount };
};

export default { recomputeWorkerVerification, sweepExpiredCertificates, migrateLegacyCertificateFiles };
