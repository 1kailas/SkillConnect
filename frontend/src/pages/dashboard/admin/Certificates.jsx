import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  FiAward, FiCheck, FiX, FiEye, FiFileText, FiSearch, FiAlertTriangle,
  FiExternalLink, FiRotateCcw, FiChevronLeft, FiChevronRight
} from 'react-icons/fi';
import api from '../../../lib/axios';
import { fetchProtectedFile, openProtectedFile } from '../../../lib/protectedFile';
import LoadingSpinner from '../../../components/LoadingSpinner';
import EmptyState from '../../../components/EmptyState';
import Modal from '../../../components/Modal';
import { formatDate } from '../../../utils/date';

const tabs = [
  ['pending', 'Pending'], ['verified', 'Verified'], ['rejected', 'Rejected'], ['expired', 'Expired'], ['all', 'All']
];
const statusClasses = {
  pending: 'bg-amber-100 text-amber-700',
  verified: 'bg-emerald-100 text-emerald-700',
  rejected: 'bg-rose-100 text-rose-700',
  expired: 'bg-slate-200 text-slate-700'
};
const quickReasons = ['Document unreadable', 'Name does not match profile', 'Certificate number cannot be verified', 'Document appears altered', 'Expired document'];

const CertificatePreview = ({ item, onClose }) => {
  const [state, setState] = useState({ loading: true, blobUrl: null, type: '', error: false });
  const certificate = item?.certificate;

  useEffect(() => {
    let active = true;
    let blobUrl;
    setState({ loading: true, blobUrl: null, type: '', error: false });
    fetchProtectedFile(certificate?.documentUrl)
      .then((file) => {
        if (!active) {
          URL.revokeObjectURL(file.blobUrl);
          return;
        }
        blobUrl = file.blobUrl;
        setState({ loading: false, blobUrl: file.blobUrl, type: file.type, error: false });
      })
      .catch(() => active && setState({ loading: false, blobUrl: null, type: '', error: true }));
    return () => {
      active = false;
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    };
  }, [certificate?.documentUrl]);

  return (
    <Modal isOpen={Boolean(item)} onClose={onClose} title={`Document: ${certificate?.title || 'Certificate'}`} size="lg">
      {state.loading && <LoadingSpinner text="Loading private document..." />}
      {state.error && <EmptyState icon={FiFileText} title="Document unavailable" description="The document could not be loaded. It may have been removed or access may have expired." />}
      {!state.loading && !state.error && state.blobUrl && (
        <div className="space-y-4">
          {state.type.includes('pdf') ? (
            <object data={state.blobUrl} type="application/pdf" className="h-[65vh] w-full rounded-xl border border-slate-200">
              <p className="p-4 text-sm text-slate-600">PDF preview is unavailable in this browser.</p>
            </object>
          ) : (
            <img src={state.blobUrl} alt={`${certificate?.title} document`} className="max-h-[65vh] w-full rounded-xl border border-slate-200 object-contain" />
          )}
          <button type="button" className="btn btn-outline w-full" onClick={() => openProtectedFile(certificate.documentUrl)}>
            <FiExternalLink aria-hidden="true" /> Open in new tab
          </button>
        </div>
      )}
    </Modal>
  );
};

const AdminCertificates = () => {
  const [status, setStatus] = useState('pending');
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ data: [], counts: {}, total: 0, pages: 0 });
  const [loading, setLoading] = useState(true);
  const [previewItem, setPreviewItem] = useState(null);
  const [action, setAction] = useState(null);
  const [reason, setReason] = useState('');
  const [adminNote, setAdminNote] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(query.trim()), 350);
    return () => window.clearTimeout(timer);
  }, [query]);

  const fetchCertificates = useCallback(async () => {
    try {
      setLoading(true);
      const { data } = await api.get('/admin/certificates', { params: { status, q: search, page, limit: 12 } });
      setResult({ data: data.data || [], counts: data.counts || {}, total: data.total || 0, pages: data.pages || 0 });
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load certificates');
    } finally {
      setLoading(false);
    }
  }, [status, search, page]);

  useEffect(() => {
    fetchCertificates();
  }, [fetchCertificates]);

  useEffect(() => {
    setPage(1);
  }, [status, search]);

  const openAction = (type, item) => {
    setAction({ type, item });
    setReason('');
    setAdminNote('');
    setExpiryDate(item.certificate?.expiryDate ? new Date(item.certificate.expiryDate).toISOString().slice(0, 10) : '');
  };

  const submitAction = async () => {
    if (!action) return;
    if (['reject', 'revoke'].includes(action.type) && reason.trim().length < 5) {
      toast.error('A reason of at least 5 characters is required');
      return;
    }
    try {
      setSubmitting(true);
      await api.post('/certificates/verify', {
        workerId: action.item.workerId,
        certificateId: action.item.certificate?._id,
        action: action.type,
        ...(reason.trim() ? { reason: reason.trim() } : {}),
        ...(adminNote.trim() ? { adminNote: adminNote.trim() } : {}),
        ...(action.type === 'approve' && expiryDate ? { expiryDate } : {})
      });
      toast.success(action.type === 'approve' ? 'Certificate approved' : action.type === 'reject' ? 'Certificate rejected' : 'Certificate verification revoked');
      const certId = action.item.certificate?._id;
      setResult((current) => ({
        ...current,
        data: status === 'all' ? current.data : current.data.filter((item) => item.certificate?._id !== certId)
      }));
      setAction(null);
      await fetchCertificates();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Certificate action failed');
    } finally {
      setSubmitting(false);
    }
  };

  const emptyCopy = {
    pending: ['All caught up', 'There are no pending certificate submissions.'],
    verified: ['No verified certificates', 'Approved certificates will appear here.'],
    rejected: ['No rejected certificates', 'Rejected submissions will appear here.'],
    expired: ['No expired certificates', 'Expired verified certificates will appear here.'],
    all: ['No certificates found', 'Try changing the search or selected tab.']
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-heading font-bold text-slate-900">Certificate Verification Desk</h1>
          <p className="mt-1 text-sm text-slate-600">Review private evidence, duplicate numbers, verification history and expiry.</p>
        </div>
        <div className="relative w-full lg:w-80">
          <FiSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <label htmlFor="certificate-search" className="sr-only">Search certificates</label>
          <input id="certificate-search" className="input pl-9" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search worker, title or number" />
        </div>
      </div>

      <div className="flex flex-wrap gap-2 pb-1" role="tablist" aria-label="Certificate status filters">
        {tabs.map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={status === key}
            onClick={() => setStatus(key)}
            className={`btn btn-sm min-h-[44px] whitespace-nowrap ${status === key ? 'btn-primary' : 'btn-outline'}`}
          >
            {label}
            {key !== 'all' && <span className="ml-1 rounded-full bg-white/20 px-2 py-0.5 text-xs">{result.counts?.[key] || 0}</span>}
          </button>
        ))}
      </div>

      {loading ? <LoadingSpinner text="Loading certificates..." /> : result.data.length === 0 ? (
        <EmptyState icon={FiAward} title={emptyCopy[status][0]} description={emptyCopy[status][1]} />
      ) : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          {result.data.map((item) => {
            const cert = item.certificate || {};
            return (
              <article key={`${item.workerId}-${cert._id}`} className="card flex h-full flex-col">
                <div className="mb-4 flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-100 text-primary-700"><FiFileText aria-hidden="true" /></div>
                    <div className="min-w-0">
                      <h2 className="truncate font-semibold text-slate-900">{cert.title}</h2>
                      <p className="truncate text-sm text-slate-500">{cert.issuer}</p>
                    </div>
                  </div>
                  <span className={`badge ${statusClasses[cert.status] || statusClasses.pending}`}>{cert.status}</span>
                </div>

                {item.duplicateOf?.length > 0 && (
                  <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                    <div className="flex gap-2"><FiAlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /><span><strong>Same certificate number also submitted by:</strong> {item.duplicateOf.map((dup) => dup.workerName).join(', ')}</span></div>
                  </div>
                )}

                <dl className="grid gap-2 border-y border-slate-100 py-3 text-sm text-slate-600 sm:grid-cols-2">
                  <div><dt className="text-xs text-slate-400">Worker</dt><dd className="font-medium text-slate-900">{item.workerName}</dd><dd className="break-all text-xs">{item.workerEmail}</dd></div>
                  <div><dt className="text-xs text-slate-400">Profession</dt><dd>{item.workerProfession || 'Not listed'}</dd></div>
                  <div><dt className="text-xs text-slate-400">Certificate no.</dt><dd className="break-all font-mono text-xs">{cert.certificateId}</dd></div>
                  <div><dt className="text-xs text-slate-400">Submitted</dt><dd>{formatDate(cert.submittedAt) || 'Unknown'}</dd></div>
                  <div><dt className="text-xs text-slate-400">Issued</dt><dd>{formatDate(cert.issueDate) || 'Not provided'}</dd></div>
                  <div><dt className="text-xs text-slate-400">Expiry</dt><dd>{formatDate(cert.expiryDate) || 'No expiry'}</dd></div>
                </dl>

                {cert.reason && <p className="mt-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-700"><strong>Reason:</strong> {cert.reason}</p>}

                <details className="mt-3 rounded-xl bg-slate-50 p-3 text-sm">
                  <summary className="cursor-pointer font-medium text-slate-800">History ({cert.history?.length || 0})</summary>
                  <ol className="mt-3 space-y-2 border-l border-slate-200 pl-3">
                    {(cert.history || []).slice().reverse().map((entry, index) => (
                      <li key={`${entry.at}-${index}`}>
                        <span className="font-medium capitalize text-slate-800">{entry.action}</span>
                        <span className="text-slate-500"> · {formatDate(entry.at, { hour: '2-digit', minute: '2-digit' }) || 'Unknown date'}</span>
                        {entry.reason && <p className="text-xs text-slate-600">{entry.reason}</p>}
                      </li>
                    ))}
                  </ol>
                </details>

                <div className="mt-auto grid gap-2 pt-4 sm:grid-cols-3">
                  <button type="button" onClick={() => setPreviewItem(item)} disabled={!cert.hasDocument} className="btn btn-outline text-sm disabled:opacity-50"><FiEye aria-hidden="true" /> Review document</button>
                  {cert.status === 'pending' && (
                    <>
                      <button type="button" onClick={() => openAction('approve', item)} className="btn btn-primary text-sm"><FiCheck aria-hidden="true" /> Approve</button>
                      <button type="button" onClick={() => openAction('reject', item)} className="btn btn-outline border-rose-200 text-sm text-rose-700 hover:bg-rose-50"><FiX aria-hidden="true" /> Reject</button>
                    </>
                  )}
                  {cert.status === 'verified' && (
                    <button type="button" onClick={() => openAction('revoke', item)} className="btn btn-outline border-rose-200 text-sm text-rose-700 hover:bg-rose-50 sm:col-span-2"><FiRotateCcw aria-hidden="true" /> Revoke verification</button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {result.pages > 1 && (
        <nav className="flex items-center justify-center gap-3" aria-label="Certificate pagination">
          <button type="button" className="btn btn-outline btn-sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}><FiChevronLeft aria-hidden="true" /> Previous</button>
          <span className="text-sm text-slate-600">Page {page} of {result.pages}</span>
          <button type="button" className="btn btn-outline btn-sm" disabled={page >= result.pages} onClick={() => setPage((p) => p + 1)}>Next <FiChevronRight aria-hidden="true" /></button>
        </nav>
      )}

      {previewItem && <CertificatePreview item={previewItem} onClose={() => setPreviewItem(null)} />}

      <Modal isOpen={Boolean(action)} onClose={() => !submitting && setAction(null)} title={action?.type === 'approve' ? 'Approve certificate' : action?.type === 'reject' ? 'Reject certificate' : 'Revoke certificate verification'} disableClose={submitting}>
        {action && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">{action.item.certificate?.title} submitted by {action.item.workerName}.</p>
            {action.type === 'approve' && (
              <>
                <div>
                  <label htmlFor="admin-note" className="label">Admin note (optional)</label>
                  <textarea id="admin-note" className="input min-h-20" value={adminNote} onChange={(e) => setAdminNote(e.target.value)} maxLength="500" />
                </div>
                <div>
                  <label htmlFor="expiry-override" className="label">Expiry date override (optional)</label>
                  <input id="expiry-override" type="date" className="input" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} />
                </div>
              </>
            )}
            {['reject', 'revoke'].includes(action.type) && (
              <div>
                <label htmlFor="action-reason" className="label">Reason *</label>
                <div className="mb-2 flex flex-wrap gap-2">
                  {quickReasons.map((chip) => <button key={chip} type="button" onClick={() => setReason(chip)} className="rounded-full border border-slate-300 px-3 py-2 text-xs hover:border-primary-500">{chip}</button>)}
                </div>
                <textarea id="action-reason" className="input min-h-24" value={reason} onChange={(e) => setReason(e.target.value)} maxLength="500" required />
                <p className="mt-1 text-xs text-slate-500">Minimum 5 characters. Shared with the worker.</p>
              </div>
            )}
            <div className="flex flex-col-reverse gap-3 sm:flex-row">
              <button type="button" className="btn btn-outline flex-1" onClick={() => setAction(null)} disabled={submitting}>Cancel</button>
              <button type="button" className={`btn flex-1 ${action.type === 'approve' ? 'btn-primary' : 'bg-rose-600 text-white hover:bg-rose-700'}`} onClick={submitAction} disabled={submitting}>{submitting ? 'Submitting…' : 'Confirm'}</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default AdminCertificates;
