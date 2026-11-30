import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import api from '../lib/axios';
import Modal from './Modal';
import StarRating from './StarRating';

const categoryLabels = {
  quality: 'Quality of work',
  punctuality: 'Punctuality',
  communication: 'Communication',
  professionalism: 'Professionalism'
};

const initialRatings = { rating: 0, quality: 0, punctuality: 0, communication: 0, professionalism: 0 };

const ReviewModal = ({ isOpen, onClose, hiring, reviewee, review, onSuccess }) => {
  const [ratings, setRatings] = useState(initialRatings);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setRatings(review ? {
        rating: review.rating || 0,
        quality: review.categories?.quality || 0,
        punctuality: review.categories?.punctuality || 0,
        communication: review.categories?.communication || 0,
        professionalism: review.categories?.professionalism || 0
      } : initialRatings);
      setComment(review?.comment || '');
    }
  }, [isOpen, review?._id]);

  const setRating = (key) => (value) => setRatings((current) => ({ ...current, [key]: value }));

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!ratings.rating) {
      toast.error('Please choose an overall rating');
      return;
    }
    try {
      setSubmitting(true);
      const categories = Object.fromEntries(
        Object.entries(categoryLabels).map(([key]) => [key, ratings[key] || ratings.rating])
      );
      const payload = { rating: ratings.rating, categories, comment: comment.trim() };
      const { data } = review
        ? await api.put(`/reviews/${review._id}`, payload)
        : await api.post('/reviews', {
          ...payload,
          reviewee: reviewee?._id || reviewee,
          hiring: hiring?._id || hiring
        });
      toast.success(review ? 'Review updated' : 'Review submitted');
      onSuccess?.(data.data);
      onClose?.();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to submit review');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`${review ? 'Edit review for' : 'Review'} ${reviewee?.name || 'hiring participant'}`} disableClose={submitting}>
      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <span className="label">Overall rating *</span>
          <StarRating value={ratings.rating} onChange={setRating('rating')} label="Overall rating" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {Object.entries(categoryLabels).map(([key, label]) => (
            <div key={key}>
              <span className="label">{label}</span>
              <StarRating size="sm" value={ratings[key]} onChange={setRating(key)} label={label} />
            </div>
          ))}
        </div>
        <div>
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="review-comment" className="label">Comment</label>
            <span className="text-xs text-slate-500">{comment.length}/2000</span>
          </div>
          <textarea
            id="review-comment"
            className="input min-h-32"
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            maxLength={2000}
            placeholder="Share what went well and anything others should know"
          />
        </div>
        <div className="flex flex-col-reverse gap-3 sm:flex-row">
          <button type="button" className="btn btn-outline flex-1" onClick={onClose} disabled={submitting}>Cancel</button>
          <button type="submit" className="btn btn-primary flex-1" disabled={submitting}>{submitting ? 'Saving…' : (review ? 'Save changes' : 'Submit review')}</button>
        </div>
      </form>
    </Modal>
  );
};

export default ReviewModal;
