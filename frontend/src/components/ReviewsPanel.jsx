import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiCornerDownRight, FiFlag, FiStar, FiThumbsUp } from 'react-icons/fi';
import api from '../lib/axios';
import useAuthStore from '../store/authStore';
import { formatDate } from '../utils/date';
import LoadingSpinner from './LoadingSpinner';
import Modal from './Modal';
import StarRating from './StarRating';

const categoryLabels = {
  quality: 'Quality of work',
  punctuality: 'Punctuality',
  communication: 'Communication',
  professionalism: 'Professionalism'
};

const reportReasons = [
  { value: 'spam', label: 'Spam or advertising' },
  { value: 'offensive', label: 'Offensive or abusive language' },
  { value: 'fake', label: 'Fake or not a real hiring' },
  { value: 'irrelevant', label: 'Not relevant to the work done' },
  { value: 'other', label: 'Something else' }
];

const sorters = {
  newest: (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
  highest: (a, b) => b.rating - a.rating || new Date(b.createdAt) - new Date(a.createdAt),
  lowest: (a, b) => a.rating - b.rating || new Date(b.createdAt) - new Date(a.createdAt),
  helpful: (a, b) => b.helpful - a.helpful || new Date(b.createdAt) - new Date(a.createdAt)
};

export const RatingSummary = ({ summary, activeFilter, onFilter }) => {
  const total = summary?.count || 0;
  return (
    <div className="card" data-testid="rating-summary">
      <div className="flex flex-col items-center gap-6 md:flex-row">
        <div className="text-center md:w-40">
          <div className="text-5xl font-bold text-slate-900">{Number(summary?.average || 0).toFixed(1)}</div>
          <div className="my-2 flex justify-center"><StarRating value={Math.round(summary?.average || 0)} label="Average rating" /></div>
          <p className="text-sm text-slate-500">{total} review{total === 1 ? '' : 's'}</p>
        </div>
        <div className="w-full flex-1">
          {[5, 4, 3, 2, 1].map((star) => {
            const count = summary?.distribution?.[star] || 0;
            const pct = total ? (count / total) * 100 : 0;
            const active = String(activeFilter) === String(star);
            return (
              <button
                key={star}
                type="button"
                disabled={!count}
                onClick={() => onFilter?.(active ? 'all' : String(star))}
                aria-pressed={active}
                aria-label={`${star} star reviews: ${count}`}
                className={`mb-1 flex w-full items-center gap-2 rounded-lg px-2 py-0.5 text-left transition ${active ? 'bg-amber-50' : 'hover:bg-slate-50'} disabled:cursor-default disabled:hover:bg-transparent`}
              >
                <span className="w-3 text-sm">{star}</span>
                <FiStar className="h-4 w-4 text-amber-500" aria-hidden="true" />
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                  <span className="block h-full rounded-full bg-amber-500 transition-all" style={{ width: `${pct}%` }} />
                </span>
                <span className="w-8 text-right text-sm text-slate-500">{count}</span>
              </button>
            );
          })}
        </div>
        {total > 0 && Object.values(summary?.categories || {}).some(Boolean) && (
          <dl className="grid w-full grid-cols-2 gap-x-6 gap-y-2 md:w-72 md:grid-cols-1">
            {Object.entries(categoryLabels).map(([key, label]) => (
              <div key={key} className="flex items-center justify-between gap-3 text-sm">
                <dt className="text-slate-600">{label}</dt>
                <dd className="font-semibold text-slate-900">{summary.categories[key] ? summary.categories[key].toFixed(1) : '-'}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </div>
  );
};

const ReportModal = ({ review, onClose, onDone }) => {
  const [reason, setReason] = useState('spam');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    try {
      setBusy(true);
      await api.post(`/reviews/${review._id}/report`, { reason, details: details.trim() });
      toast.success('Thanks, the review was sent to moderators');
      onDone?.(review._id);
      onClose();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to report review');
      if (error.response?.status === 409) onDone?.(review._id);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal isOpen={Boolean(review)} onClose={onClose} title="Report this review" size="sm" disableClose={busy}>
      <form onSubmit={submit} className="space-y-4">
        <fieldset className="space-y-2">
          <legend className="label">Why are you reporting it?</legend>
          {reportReasons.map((item) => (
            <label key={item.value} className="flex items-center gap-2 text-sm text-slate-700">
              <input type="radio" name="report-reason" value={item.value} checked={reason === item.value} onChange={() => setReason(item.value)} />
              {item.label}
            </label>
          ))}
        </fieldset>
        <div>
          <label htmlFor="report-details" className="label">Details (optional)</label>
          <textarea id="report-details" className="input min-h-20" value={details} onChange={(event) => setDetails(event.target.value)} maxLength={500} />
        </div>
        <div className="flex flex-col-reverse gap-3 sm:flex-row">
          <button type="button" className="btn btn-outline flex-1" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className="btn btn-primary flex-1" disabled={busy}>{busy ? 'Sending…' : 'Send report'}</button>
        </div>
      </form>
    </Modal>
  );
};

const ReplyBox = ({ review, onSaved, onCancel }) => {
  const [text, setText] = useState(review.response?.text || '');
  const [busy, setBusy] = useState(false);

  const save = async (event) => {
    event.preventDefault();
    if (text.trim().length < 2) {
      toast.error('Write at least 2 characters');
      return;
    }
    try {
      setBusy(true);
      const { data } = await api.put(`/reviews/${review._id}/reply`, { text: text.trim() });
      toast.success('Reply posted');
      onSaved(data.data.response);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to post reply');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save} className="mt-3 space-y-2">
      <label htmlFor={`reply-${review._id}`} className="sr-only">Your reply</label>
      <textarea id={`reply-${review._id}`} className="input min-h-20" value={text} onChange={(event) => setText(event.target.value)} maxLength={1000} placeholder="Write a polite public reply" autoFocus />
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs text-slate-500">{text.length}/1000</span>
        <div className="flex gap-2">
          <button type="button" className="btn btn-sm btn-outline" onClick={onCancel} disabled={busy}>Cancel</button>
          <button type="submit" className="btn btn-sm btn-primary" disabled={busy}>{busy ? 'Posting…' : 'Post reply'}</button>
        </div>
      </div>
    </form>
  );
};

const ReviewsPanel = ({ userId, reloadKey = 0, emptyText = 'No reviews yet.', onLoaded }) => {
  const { isAuthenticated, user } = useAuthStore();
  const [reviews, setReviews] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState('newest');
  const [replying, setReplying] = useState(null);
  const [reporting, setReporting] = useState(null);

  const load = useCallback(async () => {
    if (!userId) return;
    try {
      setLoading(true);
      setError(false);
      const { data } = await api.get(`/reviews/${userId}`);
      setReviews(data.data || []);
      setSummary(data.summary || null);
      onLoaded?.(data.summary || null);
    } catch {
      setError(true);
      setReviews([]);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => { load(); }, [load, reloadKey, isAuthenticated]);

  const visible = useMemo(() => {
    const list = filter === 'all' ? reviews : reviews.filter((review) => Math.round(review.rating) === Number(filter));
    return [...list].sort(sorters[sort]);
  }, [reviews, filter, sort]);

  const patch = (id, changes) => setReviews((current) => current.map((review) => (review._id === id ? { ...review, ...changes } : review)));

  const toggleHelpful = async (review) => {
    if (!isAuthenticated) {
      toast.error('Log in to mark reviews as helpful');
      return;
    }
    try {
      const { data } = await api.post(`/reviews/${review._id}/helpful`);
      patch(review._id, data.data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to update');
    }
  };

  const removeReply = async (review) => {
    try {
      await api.delete(`/reviews/${review._id}/reply`);
      patch(review._id, { response: null });
      toast.success('Reply removed');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to remove reply');
    }
  };

  if (loading) return <div className="card py-8"><LoadingSpinner text="Loading reviews..." /></div>;

  if (error) {
    return (
      <div className="card py-8 text-center text-slate-600">
        <p>Reviews could not be loaded.</p>
        <button type="button" className="btn btn-sm btn-outline mt-3" onClick={load}>Try again</button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <RatingSummary summary={summary} activeFilter={filter} onFilter={setFilter} />

      {reviews.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-1">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter reviews by rating">
            {['all', '5', '4', '3', '2', '1'].map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setFilter(value)}
                aria-pressed={filter === value}
                className={`rounded-lg px-3 py-1 text-sm font-medium transition ${filter === value ? 'bg-primary-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
              >
                {value === 'all' ? 'All' : `${value} star${value === '1' ? '' : 's'}`}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-600">
            Sort by
            <select className="input !w-auto !py-1" value={sort} onChange={(event) => setSort(event.target.value)}>
              <option value="newest">Newest</option>
              <option value="highest">Highest rated</option>
              <option value="lowest">Lowest rated</option>
              <option value="helpful">Most helpful</option>
            </select>
          </label>
        </div>
      )}

      {visible.length === 0 ? (
        <div className="card py-10 text-center text-slate-500">
          <FiStar className="mx-auto mb-3 h-12 w-12 opacity-50" aria-hidden="true" />
          <p>{reviews.length === 0 ? emptyText : 'No reviews match this filter.'}</p>
          {reviews.length > 0 && <button type="button" className="btn btn-sm btn-outline mt-3" onClick={() => setFilter('all')}>Show all reviews</button>}
        </div>
      ) : visible.map((review) => {
        const reviewer = review.reviewer || {};
        const name = reviewer.role === 'employer' && reviewer.companyName ? reviewer.companyName : (reviewer.name || 'Anonymous');
        const canReport = isAuthenticated && !review.isMine && user?.role !== 'admin';
        return (
          <article key={review._id} className="card" data-testid="review-item">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary-400 to-primary-600 font-bold text-white" aria-hidden="true">
                {name.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h4 className="font-semibold text-slate-900">{name}</h4>
                    <p className="text-xs text-slate-500">{reviewer.role === 'employer' ? 'Employer' : (reviewer.profession || 'Worker')}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StarRating value={review.rating} label="Rating" size="sm" />
                    <span className="text-sm text-slate-500">{formatDate(review.createdAt)}</span>
                  </div>
                </div>
                {review.hiringTitle && <p className="mt-2 text-sm text-slate-500">Hiring: {review.hiringTitle}</p>}
                {review.comment && <p className="mt-2 whitespace-pre-line break-words text-slate-700">{review.comment}</p>}
                {review.categories && Object.keys(review.categories).length > 0 && (
                  <ul className="mt-3 flex flex-wrap gap-2 text-xs text-slate-600">
                    {Object.entries(categoryLabels).filter(([key]) => review.categories[key]).map(([key, label]) => (
                      <li key={key} className="rounded-full bg-slate-100 px-2.5 py-1">{label}: <strong>{review.categories[key]}/5</strong></li>
                    ))}
                  </ul>
                )}

                {review.response?.text && replying !== review._id && (
                  <div className="mt-4 rounded-lg border-l-4 border-primary-500 bg-slate-50 p-3">
                    <p className="mb-1 flex items-center gap-2 text-sm font-medium text-slate-900">
                      <FiCornerDownRight className="h-4 w-4 text-primary-600" aria-hidden="true" /> {review.canReply ? 'Your reply' : `Reply from the ${reviewer.role === 'employer' ? 'worker' : 'employer'}`}
                      <span className="text-xs font-normal text-slate-500">{formatDate(review.response.respondedAt)}</span>
                    </p>
                    <p className="whitespace-pre-line break-words text-sm text-slate-700">{review.response.text}</p>
                    {review.canReply && (
                      <div className="mt-2 flex gap-3 text-xs">
                        <button type="button" className="text-primary-700 hover:underline" onClick={() => setReplying(review._id)}>Edit reply</button>
                        <button type="button" className="text-rose-700 hover:underline" onClick={() => removeReply(review)}>Delete reply</button>
                      </div>
                    )}
                  </div>
                )}

                {replying === review._id && (
                  <ReplyBox
                    review={review}
                    onCancel={() => setReplying(null)}
                    onSaved={(response) => { patch(review._id, { response }); setReplying(null); }}
                  />
                )}

                <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3 text-sm">
                  <button
                    type="button"
                    onClick={() => toggleHelpful(review)}
                    disabled={review.isMine}
                    aria-pressed={review.helpfulByMe}
                    title={review.isMine ? 'You cannot vote on your own review' : undefined}
                    className={`inline-flex items-center gap-1.5 transition ${review.helpfulByMe ? 'font-semibold text-primary-700' : 'text-slate-600 hover:text-primary-700'} disabled:cursor-not-allowed disabled:opacity-60`}
                  >
                    <FiThumbsUp className={`h-4 w-4 ${review.helpfulByMe ? 'fill-primary-100' : ''}`} aria-hidden="true" /> Helpful ({review.helpful})
                  </button>
                  {review.canReply && !review.response?.text && replying !== review._id && (
                    <button type="button" className="inline-flex items-center gap-1.5 text-slate-600 hover:text-primary-700" onClick={() => setReplying(review._id)}>
                      <FiCornerDownRight className="h-4 w-4" aria-hidden="true" /> Reply
                    </button>
                  )}
                  {canReport && (
                    review.reportedByMe ? (
                      <span className="inline-flex items-center gap-1.5 text-slate-400"><FiFlag className="h-4 w-4" aria-hidden="true" /> Reported</span>
                    ) : (
                      <button type="button" className="inline-flex items-center gap-1.5 text-slate-600 hover:text-rose-700" onClick={() => setReporting(review)}>
                        <FiFlag className="h-4 w-4" aria-hidden="true" /> Report
                      </button>
                    )
                  )}
                  {!isAuthenticated && <Link to="/auth/login" className="text-xs text-primary-700 hover:underline">Log in to vote or report</Link>}
                </div>
              </div>
            </div>
          </article>
        );
      })}

      {reporting && <ReportModal review={reporting} onClose={() => setReporting(null)} onDone={(id) => patch(id, { reportedByMe: true })} />}
    </div>
  );
};

export default ReviewsPanel;
