import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiEdit2, FiStar, FiTrash2 } from 'react-icons/fi';
import api from '../lib/axios';
import useAuthStore from '../store/authStore';
import { formatDate } from '../utils/date';
import ConfirmModal from './ConfirmModal';
import LoadingSpinner from './LoadingSpinner';
import ReviewModal from './ReviewModal';
import ReviewsPanel from './ReviewsPanel';
import StarRating from './StarRating';

const personName = (person) => (person?.role === 'employer' && person?.companyName ? person.companyName : (person?.name || 'User'));

const ReviewsCenter = ({ title, subtitle, receivedEmpty }) => {
  const { user } = useAuthStore();
  const [tab, setTab] = useState('received');
  const [given, setGiven] = useState([]);
  const [pending, setPending] = useState([]);
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);
  const [reviewTarget, setReviewTarget] = useState(null);
  const [editTarget, setEditTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadLists = useCallback(async () => {
    try {
      const [givenRes, pendingRes] = await Promise.all([api.get('/reviews/given'), api.get('/reviews/pending')]);
      setGiven(givenRes.data.data || []);
      setPending(pendingRes.data.data || []);
    } catch {
      toast.error('Unable to load your review activity');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadLists(); }, [loadLists]);

  const refresh = () => {
    setReload((value) => value + 1);
    loadLists();
  };

  const confirmDelete = async () => {
    try {
      setDeleting(true);
      await api.delete(`/reviews/${deleteTarget._id}`);
      toast.success('Review deleted');
      setDeleteTarget(null);
      refresh();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to delete review');
    } finally {
      setDeleting(false);
    }
  };

  const tabs = [
    { id: 'received', label: 'Reviews about me' },
    { id: 'given', label: `Reviews I wrote (${given.length})` },
    { id: 'pending', label: `Awaiting my review (${pending.length})` }
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-bold text-slate-900 md:text-3xl">{title}</h1>
        <p className="mt-1 text-slate-600">{subtitle}</p>
      </div>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Review sections">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition ${tab === item.id ? 'bg-primary-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'received' && <ReviewsPanel userId={user?._id} reloadKey={reload} emptyText={receivedEmpty} />}

      {tab === 'given' && (loading ? <LoadingSpinner text="Loading..." /> : (
        given.length === 0 ? (
          <div className="card py-10 text-center text-slate-500">
            <FiStar className="mx-auto mb-3 h-12 w-12 opacity-50" aria-hidden="true" />
            <p>You have not written any reviews yet.</p>
          </div>
        ) : given.map((review) => (
          <article key={review._id} className="card">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-semibold text-slate-900">{personName(review.reviewee)}</h3>
                {review.hiringTitle && <p className="text-sm text-slate-500">Hiring: {review.hiringTitle}</p>}
                <div className="mt-1 flex items-center gap-2">
                  <StarRating value={review.rating} size="sm" label="Rating" />
                  <span className="text-sm text-slate-500">{formatDate(review.createdAt)}</span>
                </div>
              </div>
              <div className="flex gap-2">
                <button type="button" className="btn btn-sm btn-outline inline-flex items-center gap-1.5" onClick={() => setEditTarget(review)}>
                  <FiEdit2 aria-hidden="true" /> Edit
                </button>
                <button type="button" className="btn btn-sm btn-outline inline-flex items-center gap-1.5 !text-rose-700" onClick={() => setDeleteTarget(review)}>
                  <FiTrash2 aria-hidden="true" /> Delete
                </button>
              </div>
            </div>
            {review.comment && <p className="mt-3 whitespace-pre-line break-words text-slate-700">{review.comment}</p>}
            {review.response?.text && (
              <p className="mt-3 rounded-lg border-l-4 border-primary-500 bg-slate-50 p-3 text-sm text-slate-700">
                <strong>Their reply:</strong> {review.response.text}
              </p>
            )}
          </article>
        ))
      ))}

      {tab === 'pending' && (loading ? <LoadingSpinner text="Loading..." /> : (
        pending.length === 0 ? (
          <div className="card py-10 text-center text-slate-500">
            <FiStar className="mx-auto mb-3 h-12 w-12 opacity-50" aria-hidden="true" />
            <p>Nothing waiting. Completed hirings you have not reviewed yet will appear here.</p>
          </div>
        ) : pending.map((item) => (
          <article key={item._id} className="card flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-semibold text-slate-900">{item.title}</h3>
              <p className="text-sm text-slate-600">
                With <Link className="text-primary-700 hover:underline" to={item.counterpart.role === 'worker' ? `/workers/${item.counterpart._id}` : '#'}>{personName(item.counterpart)}</Link>
                {item.completedAt ? ` - completed ${formatDate(item.completedAt)}` : ''}
              </p>
            </div>
            <button type="button" className="btn btn-sm btn-primary inline-flex items-center gap-1.5" onClick={() => setReviewTarget(item)}>
              <FiStar aria-hidden="true" /> Leave a review
            </button>
          </article>
        ))
      ))}

      <ReviewModal
        isOpen={Boolean(reviewTarget)}
        onClose={() => setReviewTarget(null)}
        hiring={reviewTarget}
        reviewee={reviewTarget ? { _id: reviewTarget.counterpart._id, name: personName(reviewTarget.counterpart) } : null}
        onSuccess={refresh}
      />
      <ReviewModal
        isOpen={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        review={editTarget}
        reviewee={editTarget ? { _id: editTarget.reviewee?._id, name: personName(editTarget.reviewee) } : null}
        onSuccess={refresh}
      />
      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Delete review"
        message="This permanently removes your review and updates their rating."
        confirmLabel="Delete review"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default ReviewsCenter;
