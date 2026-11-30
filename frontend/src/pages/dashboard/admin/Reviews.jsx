import { useState, useEffect } from 'react';
import { FiStar, FiSearch, FiTrash2, FiBriefcase, FiThumbsUp, FiMessageSquare, FiFlag, FiCheck } from 'react-icons/fi';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import api from '../../../lib/axios';
import LoadingSpinner from '../../../components/LoadingSpinner';
import ConfirmModal from '../../../components/ConfirmModal';

const Reviews = () => {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [ratingFilter, setRatingFilter] = useState('all');
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetchReviews();
  }, []);

  const fetchReviews = async () => {
    try {
      setLoading(true);
      const res = await api.get('/admin/reviews', { params: { limit: 100 } });
      setReviews(res.data?.data || []);
    } catch (error) {
      console.error('Failed to load reviews for admin:', error);
      toast.error('Failed to load reviews');
    } finally {
      setLoading(false);
    }
  };

  const dismissReports = async (review) => {
    try {
      await api.put(`/admin/reviews/${review._id}/dismiss-reports`);
      setReviews(prev => prev.map(r => (r._id === review._id ? { ...r, reports: [], reportCount: 0 } : r)));
      toast.success('Reports dismissed, review kept');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to dismiss reports');
    }
  };

  const confirmDeleteReview = async () => {
    if (!deleteTarget) return;

    try {
      setDeleting(true);
      await api.delete(`/reviews/${deleteTarget._id}`);
      setReviews(prev => prev.filter(r => r._id !== deleteTarget._id));
      toast.success('Review deleted successfully');
      setDeleteTarget(null);
    } catch (error) {
      console.error('Failed to delete review:', error);
      toast.error('Failed to delete review');
    } finally {
      setDeleting(false);
    }
  };

  const filteredReviews = reviews.filter(rev => {
    const term = searchTerm.toLowerCase();
    const matchesSearch =
      rev.comment?.toLowerCase().includes(term) ||
      rev.reviewer?.name?.toLowerCase().includes(term) ||
      rev.reviewee?.name?.toLowerCase().includes(term) ||
      rev.job?.title?.toLowerCase().includes(term);

    const matchesRating = ratingFilter === 'all' || Math.round(rev.rating) === Number(ratingFilter);

    return matchesSearch && matchesRating && (!flaggedOnly || rev.reportCount > 0);
  });

  const avgRating = reviews.length > 0
    ? (reviews.reduce((sum, r) => sum + (Number(r.rating) || 0), 0) / reviews.length).toFixed(1)
    : '0.0';

  const flaggedCount = reviews.filter(r => r.reportCount > 0).length;
  const fiveStarCount = reviews.filter(r => Number(r.rating) >= 5).length;

  if (loading) {
    return <LoadingSpinner text="Loading review moderation list..." />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-heading font-bold text-slate-900">Manage Reviews</h1>
        <p className="text-slate-600 mt-1">Audit customer reviews, ratings, and feedback across the platform</p>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-50 flex items-center justify-center text-amber-500">
            <FiStar className="w-6 h-6 fill-amber-500" />
          </div>
          <div>
            <p className="text-2xl font-bold text-slate-900">{avgRating} / 5.0</p>
            <p className="text-xs text-slate-500 font-medium">Platform Average Rating</p>
          </div>
        </div>

        <div className="card flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-primary-50 flex items-center justify-center text-primary-600">
            <FiMessageSquare className="w-6 h-6" />
          </div>
          <div>
            <p className="text-2xl font-bold text-slate-900">{reviews.length}</p>
            <p className="text-xs text-slate-500 font-medium">Total Reviews Submitted</p>
          </div>
        </div>

        <div className="card flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600">
            <FiThumbsUp className="w-6 h-6" />
          </div>
          <div>
            <p className="text-2xl font-bold text-slate-900">{fiveStarCount}</p>
            <p className="text-xs text-slate-500 font-medium">5-Star Feedback Count</p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="card flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search by worker, employer, keyword, or job..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="input pl-10 w-full"
          />
        </div>
        <button
          type="button"
          onClick={() => setFlaggedOnly(value => !value)}
          aria-pressed={flaggedOnly}
          className={`btn inline-flex items-center justify-center gap-2 ${flaggedOnly ? 'btn-primary' : 'btn-outline'}`}
        >
          <FiFlag aria-hidden="true" /> Reported ({flaggedCount})
        </button>
        <div className="sm:w-48">
          <select
            value={ratingFilter}
            onChange={(e) => setRatingFilter(e.target.value)}
            className="input w-full"
          >
            <option value="all">All Ratings</option>
            <option value="5">5 Stars</option>
            <option value="4">4 Stars</option>
            <option value="3">3 Stars</option>
            <option value="2">2 Stars</option>
            <option value="1">1 Star</option>
          </select>
        </div>
      </div>

      {/* Reviews List */}
      <div className="space-y-4">
        {loading ? (
          <div className="card text-center py-12">
            <div className="w-8 h-8 border-4 border-primary-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
            <p className="mt-2 text-slate-500">Loading reviews...</p>
          </div>
        ) : filteredReviews.length === 0 ? (
          <div className="card text-center py-12 text-slate-500">
            <FiMessageSquare className="w-12 h-12 mx-auto text-slate-300 mb-2" />
            <p className="text-lg font-medium text-slate-700">No reviews found</p>
            <p className="text-sm">Try adjusting your search or rating filters.</p>
          </div>
        ) : (
          filteredReviews.map((rev, idx) => (
            <motion.div
              key={rev._id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.03 }}
              className="card hover:shadow-md transition"
            >
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="flex items-start gap-4 flex-1">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary-500 to-secondary-500 text-white font-bold flex items-center justify-center flex-shrink-0">
                    {rev.reviewer?.name?.charAt(0) || 'U'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="font-semibold text-slate-900">{rev.reviewer?.name || 'Anonymous User'}</span>
                      <span className="text-slate-400 text-sm">reviewed</span>
                      <span className="font-semibold text-primary-700">{rev.reviewee?.name || 'Worker/Employer'}</span>
                    </div>

                    <div className="flex items-center gap-2 mb-2">
                      <div className="flex text-amber-400">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <FiStar
                            key={star}
                            className={`w-4 h-4 ${star <= rev.rating ? 'fill-amber-400' : 'text-slate-200'}`}
                          />
                        ))}
                      </div>
                      <span className="text-xs font-semibold text-slate-700">
                        {Number(rev.rating).toFixed(1)} / 5.0
                      </span>
                      {rev.job?.title && (
                        <>
                          <span className="text-slate-300">•</span>
                          <span className="text-xs text-slate-500 flex items-center gap-1">
                            <FiBriefcase className="w-3 h-3" /> {rev.job.title}
                          </span>
                        </>
                      )}
                    </div>

                    <p className="text-slate-700 text-sm leading-relaxed mb-3">{rev.comment}</p>

                    <div className="flex items-center gap-4 text-xs text-slate-400">
                      <span>{rev.createdAt ? new Date(rev.createdAt).toLocaleDateString() : 'Recent'}</span>
                      {rev.helpful > 0 && (
                        <span className="flex items-center gap-1 text-slate-500">
                          <FiThumbsUp className="w-3 h-3" /> {rev.helpful} found helpful
                        </span>
                      )}
                    </div>
                    {rev.response?.text && (
                      <p className="mt-3 rounded-lg border-l-4 border-primary-500 bg-slate-50 p-2 text-xs text-slate-600"><strong>Reply:</strong> {rev.response.text}</p>
                    )}
                    {rev.reportCount > 0 && (
                      <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-2 text-xs text-rose-800">
                        <p className="flex items-center gap-1 font-semibold"><FiFlag aria-hidden="true" /> Reported {rev.reportCount} time{rev.reportCount > 1 ? 's' : ''}</p>
                        <ul className="mt-1 list-disc pl-5">
                          {(rev.reports || []).map((report, index) => (
                            <li key={index}>{report.reason}{report.details ? `: ${report.details}` : ''}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex md:flex-col items-center justify-end gap-2">
                  {rev.reportCount > 0 && (
                    <button type="button" onClick={() => dismissReports(rev)} className="btn btn-outline text-xs px-3 py-1.5 flex items-center gap-1" title="Keep the review and clear its reports">
                      <FiCheck className="w-3.5 h-3.5" /> Keep review
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(rev)}
                    className="btn btn-outline text-rose-600 hover:text-rose-700 hover:border-rose-300 text-xs px-3 py-1.5 flex items-center gap-1"
                    title="Delete inappropriate or spam review"
                  >
                    <FiTrash2 className="w-3.5 h-3.5" /> Remove
                  </button>
                </div>
              </div>
            </motion.div>
          ))
        )}
      </div>

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Delete Review"
        message="Are you sure you want to delete this review? The recipient's rating will be recalculated automatically."
        confirmLabel="Delete Review"
        loading={deleting}
        onConfirm={confirmDeleteReview}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default Reviews;
