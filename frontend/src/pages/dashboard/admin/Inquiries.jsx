import { useState, useEffect, useCallback } from 'react';
import { FiMail, FiCheckCircle, FiTrash2, FiChevronLeft, FiChevronRight, FiRefreshCw } from 'react-icons/fi';
import toast from 'react-hot-toast';
import api from '../../../lib/axios';
import LoadingSpinner from '../../../components/LoadingSpinner';
import EmptyState from '../../../components/EmptyState';
import ConfirmModal from '../../../components/ConfirmModal';

const Inquiries = () => {
  const [inquiries, setInquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ total: 0, pages: 1, unread: 0 });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchInquiries = useCallback(async () => {
    try {
      setLoading(true);
      const { data } = await api.get('/contact', {
        params: {
          page,
          limit: 20,
          ...(statusFilter !== 'all' ? { status: statusFilter } : {})
        }
      });
      setInquiries(data?.data || []);
      setMeta({
        total: data?.total || 0,
        pages: data?.pages || 1,
        unread: data?.unread || 0
      });
    } catch (error) {
      console.error('Failed to load inquiries:', error);
      toast.error(error.response?.data?.message || 'Failed to load contact inquiries');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    fetchInquiries();
  }, [fetchInquiries]);

  const handleMarkRead = async (id) => {
    try {
      await api.patch(`/contact/${id}/read`);
      toast.success('Inquiry marked as read');
      fetchInquiries();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to update inquiry');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      await api.delete(`/contact/${deleteTarget._id}`);
      toast.success('Inquiry deleted');
      setDeleteTarget(null);
      fetchInquiries();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to delete inquiry');
    } finally {
      setDeleting(false);
    }
  };

  const formatDate = (value) =>
    value ? new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-heading font-bold text-slate-900">Contact Inbox</h1>
          <p className="text-slate-600 mt-1">
            {meta.total} total inquiries · {meta.unread} unread
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="input text-sm py-2"
          >
            <option value="all">All inquiries</option>
            <option value="unread">Unread</option>
            <option value="read">Read</option>
          </select>
          <button
            type="button"
            onClick={fetchInquiries}
            className="btn btn-outline border-slate-300 text-slate-700 hover:bg-slate-50 flex items-center gap-2"
          >
            <FiRefreshCw /> Refresh
          </button>
        </div>
      </div>

      {loading ? (
        <div className="card flex items-center justify-center py-16">
          <LoadingSpinner />
        </div>
      ) : inquiries.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={FiMail}
            title="No inquiries found"
            description="Messages submitted through the public contact form will appear here."
          />
        </div>
      ) : (
        <div className="space-y-4">
          {inquiries.map((inquiry) => (
            <div
              key={inquiry._id}
              className={`card border-l-4 ${inquiry.status === 'unread' ? 'border-l-primary-500' : 'border-l-slate-200'}`}
            >
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <h3 className="font-semibold text-slate-900">{inquiry.subject}</h3>
                    <span className={`badge ${inquiry.status === 'unread' ? 'badge-primary' : 'badge-success'}`}>
                      {inquiry.status}
                    </span>
                  </div>
                  <p className="text-sm text-slate-500">
                    From <span className="font-medium text-slate-700">{inquiry.name}</span>
                    {' · '}
                    <a href={`mailto:${inquiry.email}`} className="text-primary-600 hover:underline">
                      {inquiry.email}
                    </a>
                    {inquiry.phone ? ` · ${inquiry.phone}` : ''}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">{formatDate(inquiry.createdAt)}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {inquiry.status === 'unread' && (
                    <button
                      type="button"
                      onClick={() => handleMarkRead(inquiry._id)}
                      className="btn btn-outline border-emerald-300 text-emerald-700 hover:bg-emerald-50 flex items-center gap-1.5 text-xs"
                    >
                      <FiCheckCircle /> Mark read
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(inquiry)}
                    className="btn btn-outline border-rose-300 text-rose-600 hover:bg-rose-50 flex items-center gap-1.5 text-xs"
                  >
                    <FiTrash2 /> Delete
                  </button>
                </div>
              </div>
              <p className="mt-4 text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                {inquiry.message}
              </p>
            </div>
          ))}

          {meta.pages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                disabled={page <= 1}
                className="btn btn-outline border-slate-300 text-slate-700 disabled:opacity-40 flex items-center gap-1"
              >
                <FiChevronLeft /> Previous
              </button>
              <span className="text-sm text-slate-500">
                Page {page} of {meta.pages}
              </span>
              <button
                type="button"
                onClick={() => setPage((prev) => Math.min(meta.pages, prev + 1))}
                disabled={page >= meta.pages}
                className="btn btn-outline border-slate-300 text-slate-700 disabled:opacity-40 flex items-center gap-1"
              >
                Next <FiChevronRight />
              </button>
            </div>
          )}
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Delete Inquiry"
        message={`Delete the inquiry "${deleteTarget?.subject}" permanently?`}
        confirmLabel="Delete Inquiry"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default Inquiries;
