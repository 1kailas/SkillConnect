import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { FiBriefcase, FiChevronLeft, FiChevronRight, FiMapPin, FiSearch, FiXCircle } from 'react-icons/fi';
import { cancelHiring, getHirings } from '../../../services/hiringService';
import LoadingSpinner from '../../../components/LoadingSpinner';
import EmptyState from '../../../components/EmptyState';
import Modal from '../../../components/Modal';
import { formatDate } from '../../../utils/date';

const statuses = ['all', 'pending', 'active', 'completed', 'declined', 'cancelled'];
const badgeClasses = {
  pending: 'bg-amber-100 text-amber-700',
  active: 'bg-emerald-100 text-emerald-700',
  completed: 'bg-primary-100 text-primary-700',
  cancelled: 'bg-slate-200 text-slate-700'
};

const AdminHirings = () => {
  const [hirings, setHirings] = useState([]);
  const [status, setStatus] = useState('all');
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, limit: 12, total: 0, pages: 0 });
  const [counts, setCounts] = useState({ all: 0 });
  const [loading, setLoading] = useState(true);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchHirings = useCallback(async () => {
    try {
      setLoading(true);
      const response = await getHirings({ page, limit: 12, status, q: search });
      setHirings(response.data || []);
      setPagination(response.pagination || { page: 1, limit: 12, total: 0, pages: 0 });
      setCounts(response.counts || { all: 0 });
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load hirings');
    } finally {
      setLoading(false);
    }
  }, [page, status, search]);

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(query.trim()), 350);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    setPage(1);
  }, [status, search]);

  useEffect(() => {
    fetchHirings();
  }, [fetchHirings]);

  const submitCancel = async () => {
    if (reason.trim().length < 5) {
      toast.error('Please provide a reason of at least 5 characters');
      return;
    }
    try {
      setSubmitting(true);
      await cancelHiring(cancelTarget._id, reason.trim());
      toast.success('Hiring cancelled and both parties notified');
      setCancelTarget(null);
      setReason('');
      await fetchHirings();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to cancel hiring');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-heading font-bold text-slate-900">Hirings Oversight</h1>
          <p className="mt-1 text-sm text-slate-600">Monitor hiring state and intervene when platform policy requires cancellation.</p>
        </div>
        <div className="relative w-full lg:w-80">
          <FiSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <label htmlFor="hiring-search" className="sr-only">Search hirings</label>
          <input id="hiring-search" className="input pl-9" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Employer, worker or title" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {statuses.map((key) => (
          <button key={key} type="button" onClick={() => setStatus(key)} className={`card min-h-[44px] p-4 text-left ${status === key ? 'border-primary-500 bg-primary-50' : ''}`} aria-pressed={status === key}>
            <div className="text-2xl font-bold tabular-nums text-slate-900">{counts[key] || 0}</div>
            <div className="text-sm capitalize text-slate-600">{key}</div>
          </button>
        ))}
      </div>

      {loading ? <LoadingSpinner text="Loading hirings..." /> : hirings.length === 0 ? (
        <EmptyState icon={FiBriefcase} title="No hirings found" description="Try another status or search term." />
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {hirings.map((hiring) => (
            <article key={hiring._id} className="card">
              <div className="mb-3 flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-semibold text-slate-900">{hiring.title || hiring.job?.title || 'Hiring'}</h2>
                  <p className="text-sm text-slate-500">{hiring.employer?.name} ↔ {hiring.worker?.name}</p>
                </div>
                <span className={`badge ${badgeClasses[hiring.status] || badgeClasses.cancelled}`}>{hiring.status}</span>
              </div>
              <dl className="grid gap-2 text-sm text-slate-600 sm:grid-cols-2">
                <div><dt className="text-xs text-slate-400">Hired</dt><dd>{formatDate(hiring.hiredAt) || '—'}</dd></div>
                <div><dt className="text-xs text-slate-400">Completed</dt><dd>{formatDate(hiring.completedAt) || '—'}</dd></div>
                <div><dt className="text-xs text-slate-400">Agreed amount</dt><dd>{hiring.agreedAmount ? `₹${hiring.agreedAmount.toLocaleString('en-IN')}` : 'Not specified'}</dd></div>
                <div><dt className="text-xs text-slate-400">Location sharing</dt><dd>{hiring.sharingEnabled ? <span className="inline-flex items-center gap-1 font-medium text-emerald-700"><FiMapPin aria-hidden="true" /> Sharing live</span> : 'Off'}</dd></div>
              </dl>
              {hiring.job?.title && <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">Linked job: {hiring.job.title}</p>}
              {hiring.cancelReason && <p className="mt-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">Cancel reason: {hiring.cancelReason}</p>}
              {['pending', 'active'].includes(hiring.status) && (
                <button type="button" onClick={() => setCancelTarget(hiring)} className="btn btn-outline mt-4 w-full border-rose-200 text-rose-700 hover:bg-rose-50">
                  <FiXCircle aria-hidden="true" /> Cancel hiring
                </button>
              )}
            </article>
          ))}
        </div>
      )}

      {pagination.pages > 1 && (
        <nav className="flex items-center justify-center gap-3" aria-label="Hiring pagination">
          <button type="button" className="btn btn-outline btn-sm" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}><FiChevronLeft aria-hidden="true" /> Previous</button>
          <span className="text-sm text-slate-600">Page {pagination.page} of {pagination.pages}</span>
          <button type="button" className="btn btn-outline btn-sm" disabled={page >= pagination.pages} onClick={() => setPage((current) => current + 1)}>Next <FiChevronRight aria-hidden="true" /></button>
        </nav>
      )}

      <Modal isOpen={Boolean(cancelTarget)} onClose={() => !submitting && setCancelTarget(null)} title="Cancel hiring" disableClose={submitting}>
        {cancelTarget && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">This cancels <strong>{cancelTarget.title}</strong> and notifies both the employer and worker. Location sharing is stopped.</p>
            <div>
              <label htmlFor="cancel-reason" className="label">Reason *</label>
              <textarea id="cancel-reason" className="input min-h-28" value={reason} onChange={(e) => setReason(e.target.value)} maxLength="500" placeholder="Explain the policy or safety reason" required />
              <p className="mt-1 text-xs text-slate-500">Minimum 5 characters. Included in the notification.</p>
            </div>
            <div className="flex flex-col-reverse gap-3 sm:flex-row">
              <button type="button" className="btn btn-outline flex-1" onClick={() => setCancelTarget(null)} disabled={submitting}>Keep hiring</button>
              <button type="button" className="btn flex-1 bg-rose-600 text-white hover:bg-rose-700" onClick={submitCancel} disabled={submitting}>{submitting ? 'Cancelling…' : 'Cancel hiring'}</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default AdminHirings;
