import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FiX, FiUserCheck } from 'react-icons/fi';
import toast from 'react-hot-toast';
import LocationPicker from './LocationPicker';
import { createHiring } from '../services/hiringService';
import { getJobs } from '../services/jobService';
import { geoJsonToLatLng } from '../utils/location';

const HireWorkerModal = ({ isOpen, worker, onClose, onHired }) => {
  const [form, setForm] = useState({ title: '', description: '', jobId: '', startDate: '', agreedAmount: '' });
  const [jobs, setJobs] = useState([]);
  const [workLocation, setWorkLocation] = useState(null);
  const [loading, setLoading] = useState(false);
  const dialogRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    setForm({ title: '', description: '', jobId: '', startDate: '', agreedAmount: '' });
    setWorkLocation(null);
    getJobs({ employer: 'me', limit: 100 })
      .then((response) => setJobs(response.data || []))
      .catch(() => setJobs([]));
    setTimeout(() => dialogRef.current?.querySelector('input,select,textarea,button')?.focus(), 50);

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const focusable = [...dialogRef.current.querySelectorAll('button,input,select,textarea,a[href]')].filter((el) => !el.disabled);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const selectedJob = jobs.find((job) => String(job._id) === String(form.jobId));
  useEffect(() => {
    const point = geoJsonToLatLng(selectedJob?.location);
    if (point) {
      setWorkLocation((current) => current || {
        ...point,
        address: selectedJob.location?.address || '',
        city: selectedJob.location?.city || '',
      });
    }
  }, [selectedJob]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!worker?._id && !worker?.id) return;
    if (!form.title.trim()) {
      toast.error('Hiring title is required');
      return;
    }
    setLoading(true);
    try {
      const payload = {
        workerId: worker._id || worker.id,
        title: form.title.trim(),
        description: form.description.trim() || undefined,
        jobId: form.jobId || undefined,
        startDate: form.startDate || undefined,
        agreedAmount: form.agreedAmount ? Number(form.agreedAmount) : undefined,
        workLocation: workLocation ? {
          lat: workLocation.lat,
          lng: workLocation.lng,
          address: workLocation.address,
          city: workLocation.city,
        } : undefined,
      };
      const response = await createHiring(payload);
      toast.success('Hire request sent');
      onHired?.(response.data);
      onClose();
    } catch (error) {
      if (error.response?.status === 409) {
        toast.error('A pending or active hiring already exists for this worker');
      } else {
        toast.error(error.response?.data?.message || 'Unable to send hire request');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
          onClick={loading ? undefined : onClose}
        >
          <motion.div
            ref={dialogRef}
            initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }}
            role="dialog" aria-modal="true" aria-labelledby="hire-worker-title"
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[92vh] overflow-y-auto p-5 sm:p-6"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 mb-5">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-primary-100 text-primary-700 flex items-center justify-center">
                  <FiUserCheck className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 id="hire-worker-title" className="text-xl font-heading font-bold text-slate-900">Hire {worker?.name}</h2>
                  <p className="text-sm text-slate-600">Send a direct hire request for review.</p>
                </div>
              </div>
              <button type="button" onClick={onClose} aria-label="Close hire dialog" className="p-2 min-h-[44px] min-w-[44px] text-slate-400 hover:text-slate-700 rounded-lg">
                <FiX className="w-5 h-5 mx-auto" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="hire-title" className="label">Hiring title *</label>
                <input id="hire-title" className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} maxLength="150" required placeholder="e.g. Villa electrical wiring" />
              </div>
              <div>
                <label htmlFor="hire-description" className="label">Description</label>
                <textarea id="hire-description" className="input min-h-24" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Scope, schedule and expectations" />
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="hire-job" className="label">Link to job post</label>
                  <select id="hire-job" className="input" value={form.jobId} onChange={(e) => setForm({ ...form, jobId: e.target.value })}>
                    <option value="">No linked job</option>
                    {jobs.map((job) => <option key={job._id} value={job._id}>{job.title}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="hire-start" className="label">Start date</label>
                  <input id="hire-start" type="date" className="input" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
                </div>
                <div>
                  <label htmlFor="hire-amount" className="label">Agreed amount (₹)</label>
                  <input id="hire-amount" type="number" min="0" className="input" value={form.agreedAmount} onChange={(e) => setForm({ ...form, agreedAmount: e.target.value })} placeholder="Optional" />
                </div>
              </div>
              <LocationPicker
                label="Work site location"
                initialLocation={workLocation || geoJsonToLatLng(selectedJob?.location)}
                onLocationSelect={(point) => setWorkLocation(point)}
              />
              <div className="flex flex-col-reverse sm:flex-row gap-3 pt-2">
                <button type="button" onClick={onClose} disabled={loading} className="btn btn-outline flex-1">Cancel</button>
                <button type="submit" disabled={loading} className="btn btn-primary flex-1">{loading ? 'Sending...' : 'Send hire request'}</button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default HireWorkerModal;
