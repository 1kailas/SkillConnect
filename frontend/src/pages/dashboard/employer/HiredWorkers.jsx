import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FiMessageSquare, FiMapPin, FiPhone, FiMail, FiStar, FiUserCheck, FiCheck, FiX, FiEye, FiNavigation } from 'react-icons/fi';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { getHirings, completeHiring, cancelHiring } from '../../../services/hiringService';
import LoadingSpinner from '../../../components/LoadingSpinner';
import EmptyState from '../../../components/EmptyState';
import HiringStatusBadge from '../../../components/HiringStatusBadge';
import LocationMap from '../../../components/LocationMap';
import ConfirmModal from '../../../components/ConfirmModal';
import CancelHiringModal from '../../../components/CancelHiringModal';
import ReviewModal from '../../../components/ReviewModal';

const ratingText = (rating) => Number(rating?.average || rating || 0).toFixed(1);
const personId = (person) => person?._id || person?.id || person;

const HiredWorkers = () => {
  const navigate = useNavigate();
  const [hirings, setHirings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [completeTarget, setCompleteTarget] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [reviewHiring, setReviewHiring] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const completeMessage = completeTarget ? `Mark "${completeTarget.title}" as completed? Live location sharing will stop automatically.` : '';

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const response = await getHirings();
      setHirings(response.data || []);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to load hired workers');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const counts = useMemo(() => ({
    active: hirings.filter((h) => h.status === 'active').length,
    pending: hirings.filter((h) => h.status === 'pending').length,
    completed: hirings.filter((h) => h.status === 'completed').length,
  }), [hirings]);

  const filtered = statusFilter === 'all' ? hirings : hirings.filter((h) => h.status === statusFilter);
  const mapMarkers = hirings.flatMap((hiring) => {
    if (hiring.status !== 'active' || !hiring.sharingEnabled) return [];
    const markers = [];
    if (hiring.lastLocation) {
      markers.push({
        id: `${hiring._id}-worker`, lat: hiring.lastLocation.lat, lng: hiring.lastLocation.lng, kind: 'worker',
        popup: {
          title: hiring.worker?.name || 'Worker', description: hiring.title,
          action: () => navigate(`/dashboard/employer/hired/${hiring._id}`), actionLabel: 'Track live',
        },
      });
    }
    if (hiring.workLocation) {
      markers.push({ id: `${hiring._id}-site`, lat: hiring.workLocation.lat, lng: hiring.workLocation.lng, kind: 'site', popup: { title: 'Work site', description: hiring.title } });
    }
    return markers;
  });

  const runComplete = async () => {
    setActionLoading(true);
    try {
      await completeHiring(completeTarget._id);
      toast.success('Hiring marked complete');
      setCompleteTarget(null);
      load();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to complete hiring');
    } finally {
      setActionLoading(false);
    }
  };

  const runCancel = async (reason) => {
    setActionLoading(true);
    try {
      await cancelHiring(cancelTarget._id, reason);
      toast.success('Hiring cancelled');
      setCancelTarget(null);
      load();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to cancel hiring');
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) return <LoadingSpinner text="Loading hired workers..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-heading font-bold text-slate-900">Hired Workers</h1>
          <p className="text-slate-600 mt-1">Manage direct hires, application hires, and consented live tracking.</p>
        </div>
        <Link to="/dashboard/employer/workers" className="btn btn-primary">Find more workers</Link>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {[['active', counts.active], ['pending', counts.pending], ['completed', counts.completed]].map(([label, value]) => (
          <div key={label} className="card !p-4 text-center">
            <div className="text-2xl font-bold text-slate-900">{value}</div>
            <div className="text-xs sm:text-sm capitalize text-slate-600">{label}</div>
          </div>
        ))}
      </div>

      {mapMarkers.length > 0 && (
        <section aria-labelledby="live-overview-title" className="space-y-3">
          <h2 id="live-overview-title" className="text-lg font-heading font-bold text-slate-900">Live location overview</h2>
          <LocationMap markers={mapMarkers} fitToMarkers fitKey={mapMarkers.length} height="330px" interactive={false} />
        </section>
      )}

      <div className="flex flex-wrap gap-2 pb-1" role="tablist" aria-label="Filter hirings by status">
        {['all', 'pending', 'active', 'completed', 'cancelled', 'declined'].map((status) => (
          <button key={status} type="button" onClick={() => setStatusFilter(status)} className={`min-h-[44px] px-4 rounded-lg text-sm font-medium capitalize whitespace-nowrap ${statusFilter === status ? 'bg-primary-700 text-white' : 'bg-white text-slate-700 border border-slate-200'}`}>
            {status}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={FiUserCheck} title="No hirings found" description="Hire workers from the worker directory or respond to job applicants to build your hiring list." />
      ) : (
        <div className="grid xl:grid-cols-2 gap-4">
          {filtered.map((hiring, index) => {
            const worker = hiring.worker || {};
            const workerId = personId(worker);
            const sharing = hiring.status === 'active' && hiring.sharingEnabled;
            return (
              <motion.article key={hiring._id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.03 }} className="card space-y-4">
                <div className="flex items-start gap-4">
                  {worker.avatar ? <img src={worker.avatar} alt="" className="w-14 h-14 rounded-full object-cover" /> : <div className="w-14 h-14 rounded-full bg-primary-100 text-primary-700 flex items-center justify-center font-bold">{worker.name?.[0] || 'W'}</div>}
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 justify-between">
                      <h2 className="text-lg font-semibold text-slate-900">{worker.name || 'Worker'}</h2>
                      <HiringStatusBadge status={hiring.status} />
                    </div>
                    <p className="text-sm text-slate-600">{worker.profession || 'Skilled worker'} • <FiStar className="inline w-3.5 h-3.5 text-amber-500" /> {ratingText(worker.rating)}</p>
                    <p className={`mt-2 text-sm font-medium flex items-center gap-2 ${sharing ? 'text-emerald-700' : 'text-slate-500'}`}>
                      <span className={`w-2.5 h-2.5 rounded-full ${sharing ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                      {sharing ? 'Sharing live' : 'Not sharing'}
                    </p>
                  </div>
                </div>

                <div className="bg-slate-50 rounded-xl p-3 text-sm space-y-1">
                  <p className="font-medium text-slate-900">{hiring.title}</p>
                  {hiring.job?.title && <p className="text-slate-600">Linked job: {hiring.job.title}</p>}
                  <p className="text-slate-600 flex items-center gap-2"><FiMapPin className="w-4 h-4" /> {hiring.workLocation?.city || hiring.workLocation?.address || 'Location not specified'}</p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-slate-600">
                    {hiring.hiredAt && <span>Hired {new Date(hiring.hiredAt).toLocaleDateString()}</span>}
                    {hiring.agreedAmount && <span>₹{Number(hiring.agreedAmount).toLocaleString('en-IN')}</span>}
                  </div>
                </div>

                {(worker.phone || worker.email) && (
                  <div className="flex flex-wrap gap-3 text-sm text-slate-700">
                    {worker.phone && <a className="flex items-center gap-1.5 text-primary-700 min-h-[44px]" href={`tel:${worker.phone}`}><FiPhone /> {worker.phone}</a>}
                    {worker.email && <a className="flex items-center gap-1.5 text-primary-700 min-h-[44px]" href={`mailto:${worker.email}`}><FiMail /> {worker.email}</a>}
                  </div>
                )}

                <div className="flex flex-wrap gap-2 pt-1">
                  {hiring.status === 'active' && <Link to={`/dashboard/employer/hired/${hiring._id}`} className="btn btn-primary"><FiNavigation /> Track live</Link>}
                  <button type="button" className="btn btn-outline" onClick={() => navigate('/dashboard/employer/messages', { state: { contactId: workerId, contactName: worker.name } })}><FiMessageSquare /> Message</button>
                  {workerId && <Link to={`/workers/${workerId}`} className="btn btn-outline"><FiEye /> View profile</Link>}
                  {hiring.status === 'completed' && workerId && (hiring.reviewedByMe ? <span className="badge badge-success inline-flex min-h-[44px] items-center"><FiStar /> Reviewed</span> : <button type="button" className="btn btn-outline" onClick={() => setReviewHiring(hiring)}><FiStar /> Leave a review</button>)}
                  {hiring.status === 'active' && <button type="button" className="btn btn-outline" onClick={() => setCompleteTarget(hiring)}><FiCheck /> Mark complete</button>}
                  {['pending', 'active'].includes(hiring.status) && <button type="button" className="btn btn-outline text-rose-700 border-rose-200" onClick={() => setCancelTarget(hiring)}><FiX /> Cancel hiring</button>}
                </div>
              </motion.article>
            );
          })}
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(completeTarget)}
        title="Mark hiring complete"
        message={completeMessage}
        confirmLabel="Mark complete"
        loading={actionLoading}
        onCancel={() => setCompleteTarget(null)}
        onConfirm={runComplete}
        variant="primary"
      />
      <CancelHiringModal isOpen={Boolean(cancelTarget)} hiring={cancelTarget} loading={actionLoading} onCancel={() => setCancelTarget(null)} onConfirm={runCancel} />
      <ReviewModal isOpen={Boolean(reviewHiring)} onClose={() => setReviewHiring(null)} hiring={reviewHiring} reviewee={reviewHiring?.worker} onSuccess={load} />
    </div>
  );
};

export default HiredWorkers;
