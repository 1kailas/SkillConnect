import Hiring from '../models/Hiring.model.js';

const toPlain = (doc) => doc?.toObject ? doc.toObject() : (doc?._data || doc || {});

export const isCertificateExpired = (cert) => {
  if (!cert?.expiryDate) return false;
  const expiry = new Date(cert.expiryDate);
  return Number.isFinite(expiry.getTime()) && expiry.getTime() < Date.now();
};

export const certificateEffectiveStatus = (cert) => {
  if (!cert) return 'pending';
  if ((cert.status === 'verified' || cert.isVerified) && isCertificateExpired(cert)) return 'expired';
  return cert.status || (cert.isVerified ? 'verified' : 'pending');
};

export const isCertificateEffectivelyVerified = (cert) => Boolean(cert) && certificateEffectiveStatus(cert) === 'verified';

export const presentCertificate = (certificate, workerId, { admin = false } = {}) => {
  const cert = toPlain(certificate);
  const status = certificateEffectiveStatus(cert);
  const effectiveVerified = status === 'verified';
  const out = {
    _id: cert._id,
    title: cert.title,
    issuer: cert.issuer,
    certificateId: cert.certificateId,
    issueDate: cert.issueDate,
    expiryDate: cert.expiryDate,
    status,
    isVerified: effectiveVerified,
    reason: cert.reason,
    submittedAt: cert.submittedAt,
    verifiedAt: cert.verifiedAt,
    hasDocument: Boolean(cert.fileName || cert.fileUrl),
    documentUrl: `/api/certificates/${workerId}/${cert._id}/file`
  };
  if (admin) {
    out.history = cert.history || [];
    out.adminNote = cert.adminNote;
    out.verifiedBy = cert.verifiedBy;
  }
  return out;
};

const PUBLIC_CERT_FIELDS = (cert) => ({
  _id: cert._id,
  title: cert.title,
  issuer: cert.issuer,
  certificateId: cert.certificateId,
  issueDate: cert.issueDate,
  expiryDate: cert.expiryDate,
  isVerified: true,
  verifiedAt: cert.verifiedAt
});

export const hasHiringContactAccess = async (viewer, workerId) => {
  if (!viewer || viewer.role !== 'employer') return false;
  const rows = await Hiring.find({
    employer: viewer._id,
    worker: workerId,
    status: { $in: ['active', 'completed'] }
  });
  return rows.length > 0;
};

export const presentWorkerPublic = async (worker, viewer, { hasContactAccess } = {}) => {
  const w = toPlain(worker);
  const contact = hasContactAccess !== undefined
    ? hasContactAccess
    : (viewer?.role === 'admin' || String(viewer?._id) === String(w._id) || await hasHiringContactAccess(viewer, w._id));
  const certificates = (w.certificates || []).filter(isCertificateEffectivelyVerified).map(PUBLIC_CERT_FIELDS);
  const out = {
    _id: w._id,
    role: 'worker',
    name: w.name,
    avatar: w.avatar,
    profession: w.profession,
    bio: w.bio,
    skills: w.skills || [],
    experience: w.experience,
    hourlyRate: w.hourlyRate,
    availability: w.availability,
    location: w.location,
    languages: w.languages || [],
    portfolio: w.portfolio || [],
    socialLinks: w.socialLinks,
    rating: w.rating,
    isVerified: (w.certificates || []).some(isCertificateEffectivelyVerified),
    completedJobs: w.completedJobs,
    createdAt: w.createdAt,
    certificates
  };
  if (contact) {
    out.email = w.email;
    out.phone = w.phone;
  }
  return out;
};

export const presentWorkerOwner = (worker) => {
  const w = toPlain(worker);
  const { password, resetPasswordToken, resetPasswordExpire, ...safe } = w;
  return {
    ...safe,
    isVerified: (w.certificates || []).some(isCertificateEffectivelyVerified),
    certificates: (w.certificates || []).map((cert) => presentCertificate(cert, w._id))
  };
};

export const presentUserOwner = (user) => {
  const u = toPlain(user);
  if (u.role === 'worker') return presentWorkerOwner(u);
  const { password, resetPasswordToken, resetPasswordExpire, ...safe } = u;
  return safe;
};

export const hasEmployerContactAccess = async (viewer, employerId, job) => {
  if (!viewer) return false;
  if (viewer.role === 'admin' || String(viewer._id) === String(employerId)) return true;
  if (viewer.role === 'worker') {
    if (job && (job.applicants || []).some((app) => String(app.worker?._id || app.worker) === String(viewer._id))) return true;
    const rows = await Hiring.find({ employer: employerId, worker: viewer._id, status: { $in: ['active', 'completed'] } });
    return rows.length > 0;
  }
  return false;
};

export const presentEmployerPublic = async (employer, viewer, { hasContactAccess } = {}) => {
  const e = toPlain(employer);
  const contact = hasContactAccess !== undefined
    ? hasContactAccess
    : (viewer?.role === 'admin' || String(viewer?._id) === String(e._id));
  const out = {
    _id: e._id,
    role: 'employer',
    name: e.name,
    companyName: e.companyName,
    companyDescription: e.companyDescription,
    avatar: e.avatar,
    rating: e.rating,
    location: e.location,
    industry: e.industry,
    website: e.website,
    companySize: e.companySize,
    createdAt: e.createdAt
  };
  if (contact) {
    out.email = e.email;
    out.phone = e.phone;
  }
  return out;
};
