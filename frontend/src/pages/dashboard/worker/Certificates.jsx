import { useCallback, useEffect, useMemo, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import toast from 'react-hot-toast';
import { motion } from 'framer-motion';
import {
  FiAward, FiUpload, FiCheckCircle, FiClock, FiXCircle, FiEye, FiPlus,
  FiFileText, FiCopy, FiTrash2, FiRefreshCw, FiAlertTriangle, FiInfo
} from 'react-icons/fi';
import api from '../../../lib/axios';
import { openProtectedFile } from '../../../lib/protectedFile';
import LoadingSpinner from '../../../components/LoadingSpinner';
import EmptyState from '../../../components/EmptyState';
import ConfirmModal from '../../../components/ConfirmModal';
import Modal from '../../../components/Modal';
import { formatDate, daysUntil } from '../../../utils/date';

const emptyForm = { title: '', issuer: '', certificateId: '', issueDate: '', expiryDate: '' };
const maxFileSize = 5 * 1024 * 1024;
const acceptedTypes = ['image/jpeg', 'image/png', 'application/pdf'];

const statusConfig = {
  verified: { label: 'Verified', color: 'bg-emerald-100 text-emerald-700', icon: FiCheckCircle },
  pending: { label: 'Pending review', color: 'bg-amber-100 text-amber-700', icon: FiClock },
  rejected: { label: 'Rejected', color: 'bg-rose-100 text-rose-700', icon: FiXCircle },
  expired: { label: 'Expired', color: 'bg-slate-200 text-slate-700', icon: FiAlertTriangle }
};

const toInputDate = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10);
};

const validateFile = (file) => {
  if (!file) return null;
  if (file.size > maxFileSize) return 'Document must be 5 MB or smaller';
  const extensionOk = /\.(jpe?g|png|pdf)$/i.test(file.name || '');
  if (!acceptedTypes.includes(file.type) && !extensionOk) return 'Only JPEG, PNG and PDF documents are allowed';
  return null;
};

const Certificates = () => {
  const [certificates, setCertificates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCertificate, setEditingCertificate] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [file, setFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchCertificates = useCallback(async () => {
    try {
      setLoading(true);
      const { data } = await api.get('/auth/me');
      setCertificates(data.data?.certificates || []);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load certificates');
      setCertificates([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCertificates();
  }, [fetchCertificates]);

  const imagePreviewUrl = useMemo(() => {
    if (!file || !file.type?.startsWith('image/')) return null;
    return URL.createObjectURL(file);
  }, [file]);

  useEffect(() => () => {
    if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
  }, [imagePreviewUrl]);

  const onDrop = useCallback((acceptedFiles, rejectedFiles) => {
    const chosen = acceptedFiles[0] || rejectedFiles[0]?.file;
    if (!chosen) return;
    const error = validateFile(chosen);
    if (error) {
      toast.error(error);
      return;
    }
    setFile(chosen);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    multiple: false,
    maxSize: maxFileSize,
    accept: {
      'image/jpeg': ['.jpg', '.jpeg'],
      'image/png': ['.png'],
      'application/pdf': ['.pdf']
    }
  });

  const openUploadModal = () => {
    setEditingCertificate(null);
    setForm(emptyForm);
    setFile(null);
    setModalOpen(true);
  };

  const openResubmitModal = (certificate) => {
    setEditingCertificate(certificate);
    setForm({
      title: certificate.title || '',
      issuer: certificate.issuer || '',
      certificateId: certificate.certificateId || '',
      issueDate: toInputDate(certificate.issueDate),
      expiryDate: toInputDate(certificate.expiryDate)
    });
    setFile(null);
    setModalOpen(true);
  };

  const closeModal = () => {
    if (submitting) return;
    setModalOpen(false);
    setEditingCertificate(null);
    setFile(null);
  };

  const validateForm = () => {
    if (!form.title.trim()) return 'Certificate title is required';
    if (!form.issuer.trim()) return 'Issuing organization is required';
    const certificateId = form.certificateId.trim();
    if (certificateId.length < 3 || certificateId.length > 100) return 'Certificate number must be between 3 and 100 characters';
    if (!editingCertificate && !file) return 'Certificate document is required';
    if (editingCertificate && !editingCertificate.hasDocument && !file) return 'Certificate document is required';
    return validateFile(file);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const validationError = validateForm();
    if (validationError) {
      toast.error(validationError);
      return;
    }

    const formData = new FormData();
    formData.append('title', form.title.trim());
    formData.append('issuer', form.issuer.trim());
    formData.append('certificateId', form.certificateId.trim());
    if (form.issueDate) formData.append('issueDate', form.issueDate);
    if (form.expiryDate) formData.append('expiryDate', form.expiryDate);
    if (file) formData.append('certificate', file);

    try {
      setSubmitting(true);
      if (editingCertificate) {
        await api.put(`/workers/certificate/${editingCertificate._id}`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
        toast.success('Certificate resubmitted for review');
      } else {
        await api.post('/workers/certificate', formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
        toast.success('Certificate submitted for admin review');
      }
      closeModal();
      await fetchCertificates();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to submit certificate');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      await api.delete(`/workers/certificate/${deleteTarget._id}`);
      toast.success('Certificate deleted');
      setCertificates((current) => current.filter((cert) => cert._id !== deleteTarget._id));
      setDeleteTarget(null);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to delete certificate');
    } finally {
      setDeleting(false);
    }
  };

  const copyVerificationLink = async (certificate) => {
    const link = `${window.location.origin}/verify-certificate?id=${encodeURIComponent(certificate.certificateId)}`;
    const fallbackCopy = () => {
      const input = document.createElement('textarea');
      input.value = link;
      input.setAttribute('readonly', '');
      input.style.position = 'fixed';
      input.style.opacity = '0';
      document.body.appendChild(input);
      input.focus();
      input.select();
      const copied = document.execCommand('copy');
      input.remove();
      if (!copied) throw new Error('Copy failed');
    };
    try {
      try {
        if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
        await navigator.clipboard.writeText(link);
      } catch (_error) {
        fallbackCopy();
      }
      toast.success('Verification link copied');
    } catch (_error) {
      toast.error('Unable to copy verification link');
    }
  };

  const stats = [
    { label: 'Total certificates', value: certificates.length, color: 'text-primary-700', bgColor: 'bg-primary-50' },
    { label: 'Verified', value: certificates.filter((cert) => cert.status === 'verified').length, color: 'text-emerald-700', bgColor: 'bg-emerald-50' },
    { label: 'Pending', value: certificates.filter((cert) => cert.status === 'pending').length, color: 'text-amber-700', bgColor: 'bg-amber-50' },
    { label: 'Rejected or expired', value: certificates.filter((cert) => ['rejected', 'expired'].includes(cert.status)).length, color: 'text-rose-700', bgColor: 'bg-rose-50' }
  ];

  if (loading) return <LoadingSpinner text="Loading certificates..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-heading font-bold text-slate-900 md:text-3xl">Certificates</h1>
          <p className="mt-1 text-slate-600">Upload private evidence and track verification decisions.</p>
        </div>
        <button type="button" onClick={openUploadModal} className="btn btn-primary w-full sm:w-auto">
          <FiPlus aria-hidden="true" /> Upload certificate
        </button>
      </div>

      <div className="rounded-2xl border border-primary-100 bg-primary-50 p-4 text-sm text-primary-900">
        <div className="flex gap-3">
          <FiInfo className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <p>
            Certificate documents are stored privately and reviewed by platform admins. You are notified when a decision is made.
            Verified certificates strengthen your public profile badge, and employers can confirm them through the public registry using the exact certificate number.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((stat, index) => (
          <motion.div key={stat.label} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.04 }} className="card p-4">
            <div className={`mb-3 flex h-11 w-11 items-center justify-center rounded-xl ${stat.bgColor}`}>
              <FiAward className={`h-5 w-5 ${stat.color}`} aria-hidden="true" />
            </div>
            <div className="text-2xl font-bold text-slate-900">{stat.value}</div>
            <div className="text-xs text-slate-600 sm:text-sm">{stat.label}</div>
          </motion.div>
        ))}
      </div>

      {certificates.length === 0 ? (
        <EmptyState
          icon={FiAward}
          title="No certificates yet"
          description="Upload your first certificate to build trust with employers and qualify for certificate-gated jobs."
          action={openUploadModal}
          actionLabel="Upload your first certificate"
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          {certificates.map((certificate, index) => {
            const status = statusConfig[certificate.status] || statusConfig.pending;
            const StatusIcon = status.icon;
            const expiryDays = daysUntil(certificate.expiryDate);
            const expiringSoon = certificate.status === 'verified' && expiryDays !== null && expiryDays >= 0 && expiryDays <= 30;
            return (
              <motion.article key={certificate._id} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.04 }} className="card flex h-full flex-col">
                <div className="mb-4 flex items-start justify-between gap-3">
                  <div className="flex h-13 w-13 min-w-[52px] items-center justify-center rounded-xl bg-primary-100">
                    <FiAward className="h-7 w-7 text-primary-700" aria-hidden="true" />
                  </div>
                  <span className={`badge ${status.color} flex items-center gap-1`}>
                    <StatusIcon className="h-3.5 w-3.5" aria-hidden="true" /> {status.label}
                  </span>
                </div>
                <h2 className="text-lg font-semibold text-slate-900">{certificate.title}</h2>
                <dl className="mt-4 space-y-2 text-sm text-slate-600">
                  <div className="flex justify-between gap-4"><dt>Issuer</dt><dd className="text-right font-medium text-slate-800">{certificate.issuer}</dd></div>
                  <div className="flex justify-between gap-4"><dt>Certificate no.</dt><dd className="break-all text-right font-mono text-xs text-slate-800">{certificate.certificateId}</dd></div>
                  <div className="flex justify-between gap-4"><dt>Issued</dt><dd className="text-right">{formatDate(certificate.issueDate) || 'Not provided'}</dd></div>
                  <div className="flex justify-between gap-4"><dt>Expiry</dt><dd className="text-right">{formatDate(certificate.expiryDate) || 'No expiry'}</dd></div>
                </dl>

                {certificate.status === 'verified' && certificate.verifiedAt && (
                  <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-700">Verified on {formatDate(certificate.verifiedAt)}</p>
                )}
                {expiringSoon && (
                  <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-sm font-medium text-amber-800">Expires in {expiryDays} day{expiryDays === 1 ? '' : 's'}</p>
                )}
                {certificate.status === 'expired' && (
                  <p className="mt-3 rounded-xl bg-slate-100 px-3 py-2 text-sm font-medium text-slate-700">Expired on {formatDate(certificate.expiryDate) || 'its expiry date'}. Renew it to restore verification.</p>
                )}
                {certificate.status === 'rejected' && certificate.reason && (
                  <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                    <span className="font-semibold">Admin reason:</span> {certificate.reason}
                  </div>
                )}

                <div className="mt-auto grid grid-cols-1 gap-2 border-t border-slate-100 pt-4 sm:grid-cols-2">
                  <button type="button" onClick={() => openProtectedFile(certificate.documentUrl)} disabled={!certificate.hasDocument} className="btn btn-outline text-sm disabled:cursor-not-allowed disabled:opacity-50">
                    <FiEye aria-hidden="true" /> View document
                  </button>
                  {['pending', 'rejected'].includes(certificate.status) && (
                    <button type="button" onClick={() => openResubmitModal(certificate)} className="btn btn-primary text-sm">
                      <FiRefreshCw aria-hidden="true" /> Resubmit
                    </button>
                  )}
                  {certificate.status === 'expired' && (
                    <button type="button" onClick={openUploadModal} className="btn btn-primary text-sm">
                      <FiUpload aria-hidden="true" /> Renew
                    </button>
                  )}
                  {certificate.status === 'verified' && (
                    <button type="button" onClick={() => copyVerificationLink(certificate)} className="btn btn-outline text-sm">
                      <FiCopy aria-hidden="true" /> Copy verification link
                    </button>
                  )}
                  <button type="button" onClick={() => setDeleteTarget(certificate)} className="btn btn-outline border-rose-200 text-sm text-rose-700 hover:bg-rose-50 sm:col-span-2">
                    <FiTrash2 aria-hidden="true" /> Delete certificate
                  </button>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}

      <Modal isOpen={modalOpen} onClose={closeModal} title={editingCertificate ? 'Resubmit certificate' : 'Upload certificate'} size="lg" disableClose={submitting}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="cert-title" className="label">Certificate title *</label>
              <input id="cert-title" className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} maxLength="150" required />
            </div>
            <div>
              <label htmlFor="cert-issuer" className="label">Issuing organization *</label>
              <input id="cert-issuer" className="input" value={form.issuer} onChange={(e) => setForm({ ...form, issuer: e.target.value })} maxLength="150" required />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="cert-number" className="label">Certificate or registration number *</label>
              <input id="cert-number" className="input" value={form.certificateId} onChange={(e) => setForm({ ...form, certificateId: e.target.value })} minLength="3" maxLength="100" required placeholder="Use the exact number printed on the certificate" />
              <p className="mt-1 text-xs text-slate-500">This exact number appears in the public verification registry after approval.</p>
            </div>
            <div>
              <label htmlFor="cert-issue-date" className="label">Issue date</label>
              <input id="cert-issue-date" type="date" className="input" value={form.issueDate} onChange={(e) => setForm({ ...form, issueDate: e.target.value })} />
            </div>
            <div>
              <label htmlFor="cert-expiry-date" className="label">Expiry date</label>
              <input id="cert-expiry-date" type="date" className="input" value={form.expiryDate} onChange={(e) => setForm({ ...form, expiryDate: e.target.value })} />
            </div>
          </div>

          <div>
            <span className="label">Document {editingCertificate?.hasDocument ? '(optional replacement)' : '*'}</span>
            <div {...getRootProps({ className: `flex min-h-36 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-4 text-center transition ${isDragActive ? 'border-primary-500 bg-primary-50' : 'border-slate-300 bg-slate-50 hover:border-primary-300'}` })}>
              <input {...getInputProps()} aria-label="Certificate document" />
              {file ? (
                <div className="flex w-full items-center gap-3 text-left">
                  {imagePreviewUrl ? <img src={imagePreviewUrl} alt="Selected certificate preview" className="h-16 w-16 rounded-xl object-cover" /> : <span className="flex h-16 w-16 items-center justify-center rounded-xl bg-rose-100 text-rose-700"><FiFileText className="h-7 w-7" aria-hidden="true" /></span>}
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-900">{file.name}</p>
                    <p className="text-sm text-slate-500">{Math.ceil(file.size / 1024)} KB selected. Drop another file to replace it.</p>
                  </div>
                </div>
              ) : (
                <>
                  <FiUpload className="mb-2 h-7 w-7 text-primary-700" aria-hidden="true" />
                  <p className="font-medium text-slate-800">Drop the certificate here, or click to choose a file</p>
                  <p className="mt-1 text-sm text-slate-500">JPEG, PNG or PDF, maximum 5 MB</p>
                  {editingCertificate?.hasDocument && <p className="mt-1 text-xs text-slate-500">The existing document is kept if you do not choose a replacement.</p>}
                </>
              )}
            </div>
          </div>

          <div className="flex flex-col-reverse gap-3 sm:flex-row">
            <button type="button" className="btn btn-outline flex-1" onClick={closeModal} disabled={submitting}>Cancel</button>
            <button type="submit" className="btn btn-primary flex-1" disabled={submitting}>{submitting ? 'Submitting…' : editingCertificate ? 'Resubmit certificate' : 'Submit certificate'}</button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Delete certificate"
        message={`Delete "${deleteTarget?.title}" and its private document? This cannot be undone.`}
        confirmLabel="Delete certificate"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default Certificates;
