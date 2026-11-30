import { useState, useEffect } from 'react';
import { FiStar, FiFilter, FiThumbsUp } from 'react-icons/fi';
import { motion } from 'framer-motion';
import api from '../../../lib/axios';
import useAuthStore from '../../../store/authStore';
import LoadingSpinner from '../../../components/LoadingSpinner';

const Reviews = () => {
  const { user } = useAuthStore();
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user?._id) {
      fetchReviews();
    } else {
      setLoading(false);
    }
  }, [user?._id]);

  const fetchReviews = async () => {
    try {
      setLoading(true);
      const res = await api.get(`/reviews/${user._id}`);
      const apiReviews = res.data?.data || [];
      const mapped = apiReviews.map(r => ({
        id: r._id,
        worker: r.reviewer?.name || 'Skilled Worker',
        profession: r.reviewer?.profession || 'Verified Specialist',
        rating: Number(r.rating) || 0,
        date: r.createdAt ? new Date(r.createdAt).toLocaleDateString() : 'Recent',
        comment: r.comment || '',
        job: r.job?.title || 'Contract Work',
        helpful: Array.isArray(r.helpful) ? r.helpful.length : (Number(r.helpful) || 0)
      }));
      setReviews(mapped);
    } catch (err) {
      console.error('Failed to load employer reviews:', err);
      setReviews([]);
    } finally {
      setLoading(false);
    }
  };

  const [filterRating, setFilterRating] = useState('All');

  const filteredReviews = filterRating === 'All' 
    ? reviews 
    : reviews.filter(r => r.rating === parseInt(filterRating));

  const averageRating = reviews.length > 0 
    ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
    : '0.0';

  const stats = [
    { label: 'Average Rating', value: averageRating, subtext: 'out of 5.0' },
    { label: 'Total Reviews', value: reviews.length, subtext: 'from verified workers' },
    { label: '5-Star Reviews', value: reviews.filter(r => r.rating === 5).length, subtext: reviews.length > 0 ? `${Math.round((reviews.filter(r => r.rating === 5).length / reviews.length) * 100)}% of total` : '0% of total' },
  ];

  const renderStars = (rating) => {
    return Array.from({ length: 5 }, (_, i) => (
      <FiStar key={i} className={`w-4 h-4 ${i < rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />
    ));
  };

  const handleHelpful = async (reviewId) => {
    try {
      const res = await api.post(`/reviews/${reviewId}/helpful`);
      const helpful = res.data?.data?.helpful;
      if (Array.isArray(helpful)) {
        setReviews(prev => prev.map(r => r.id === reviewId ? { ...r, helpful: helpful.length } : r));
      }
    } catch (error) {
      console.error('Failed to mark review as helpful:', error);
    }
  };

  if (loading) {
    return <LoadingSpinner text="Loading company reviews..." />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-heading font-bold text-slate-900">Company Reviews</h1>
        <p className="text-slate-600 mt-1">See what workers across Kerala say about your projects and work environment</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {stats.map((stat, index) => (
          <motion.div key={index} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.1 }} className="card text-center">
            <div className="text-3xl sm:text-4xl font-bold text-primary-600 mb-2">{stat.value}</div>
            <div className="text-sm font-medium text-slate-900">{stat.label}</div>
            <div className="text-xs text-slate-500 mt-1">{stat.subtext}</div>
          </motion.div>
        ))}
      </div>

      <div className="card">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <FiFilter className="text-slate-500" />
            <span className="font-medium text-slate-700 text-sm">Filter by rating:</span>
            <div className="flex gap-2 flex-wrap">
              {['All', '5', '4', '3'].map(rating => (
                <button
                  key={rating}
                  onClick={() => setFilterRating(rating)}
                  className={`px-3 py-1 rounded-lg text-sm font-medium transition ${
                    filterRating === rating
                      ? 'bg-primary-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {rating === 'All' ? 'All' : `${rating} Stars`}
                </button>
              ))}
            </div>
          </div>
          <p className="text-xs sm:text-sm text-slate-500">Showing {filteredReviews.length} review{filteredReviews.length !== 1 ? 's' : ''}</p>
        </div>
      </div>

      <div className="space-y-4">
        {filteredReviews.length === 0 && (
          <div className="card text-center py-12">
            <FiStar className="w-12 h-12 mx-auto text-slate-300 mb-3" />
            <h3 className="text-lg font-semibold text-slate-900 mb-1">No reviews yet</h3>
            <p className="text-sm text-slate-500">
              {reviews.length === 0
                ? 'Reviews from workers will appear here after you complete projects together.'
                : 'No reviews match the selected rating filter.'}
            </p>
          </div>
        )}
        {filteredReviews.map((review, index) => (
          <motion.div
            key={review.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.05 }}
            className="card"
          >
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-4">
              <div className="flex items-start gap-3">
                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-primary-500 to-secondary-500 flex items-center justify-center text-white font-bold text-lg flex-shrink-0">
                  {review.worker.charAt(0)}
                </div>
                <div>
                  <h3 className="font-semibold text-slate-900">{review.worker}</h3>
                  <p className="text-sm text-slate-600">{review.profession}</p>
                  <p className="text-xs text-slate-500 mt-1">{review.date}</p>
                </div>
              </div>
              <div className="flex gap-1">
                {renderStars(review.rating)}
              </div>
            </div>
            <div className="bg-primary-50 border-l-4 border-primary-500 p-3 rounded mb-3">
              <p className="text-xs font-medium text-primary-900 mb-1">Project: {review.job}</p>
              <p className="text-sm text-slate-700">{review.comment}</p>
            </div>
            <div className="flex items-center justify-end">
              <button 
                onClick={() => handleHelpful(review.id)}
                className="text-xs text-slate-500 hover:text-primary-600 flex items-center gap-1.5 transition-colors"
              >
                <FiThumbsUp className="w-3.5 h-3.5" /> Helpful ({review.helpful})
              </button>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
};

export default Reviews;
