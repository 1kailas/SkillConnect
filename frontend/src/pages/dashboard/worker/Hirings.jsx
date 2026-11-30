import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiBriefcase, FiMail, FiMapPin, FiMessageSquare, FiPhone, FiStar, FiUserCheck, FiX } from 'react-icons/fi';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { cancelHiring, getHirings, respondToHiring } from '../../../services/hiringService';
import useLocationSharing from '../../../hooks/useLocationSharing';
import LoadingSpinner from '../../../components/LoadingSpinner';
import EmptyState from '../../../components/EmptyState';
import HiringStatusBadge from '../../../components/HiringStatusBadge';
import LocationMap from '../../../components/LocationMap';
import CancelHiringModal from '../../../components/CancelHiringModal';
import ReviewModal from '../../../components/ReviewModal';

const ratingText = (rating) => Number(rating?.average || rating || 0).toFixed(1);

const SharingPanel = ({ hiring, onRefresh }) => {
  const employer = hiring.employer || {};
  const {
    sharing,
    enableSharing,
    disableSharing,
    lastSentAt,
    error,
    currentPosition,
  } = useLocationSharing({ hiring, enabled: hiring.sharingEnabled, onHiringEnded: onRefresh });

  const site = hiring.workLocation;
  const markers = [];
  if (site) markers.push({ id: 'site', lat: site.lat, lng: site.lng, kind: 'site', popup: { title: 'Work site', description: site.address || site.city } });
  if (currentPosition) markers.push({ id: 'me', lat: currentPosition.lat, lng: currentPosition.lng, kind: 'worker', popup: { title: 'Your current position' } });

  return (
    <section className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-3" aria-labelledby={`sharing-${hiring._id}`}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 id={`sharing-${hiring._id}`} className="font-semibold text-slate-900">Share my live location with {employer.companyName || employer.name}</h3>
          <p className="text-sm text-slate-600 mt-1">Only this employer can see it, only while this hiring is active. You can stop any time; sharing stops automatically when the hiring ends.</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={sharing}
          onClick={sharing ? () => disableSharing() : enableSharing}
          className={`relative min-h-[44px] w-20 rounded-full px-1 transition-colors ${sharing ? 'bg-emerald-600' : 'bg-slate-300'}`}
        >
          <span className="sr-only">{sharing ? 'Disable' : 'Enable'} live location sharing</span>
          <span className={`block w-9 h-9 rounded-full bg-white shadow transition-transform ${sharing ? 'translate-x-9' : 'translate-x-0'}`} />
        </button>
      </div>
      {sharing && <p className="text-sm font-medium text-emerald-800">Sharing is on. Keep this page open while sharing.</p>}
      {lastSentAt && <p className="text-sm text-slate-600">Last sent {new Date(lastSentAt).toLocaleTimeString()}</p>}
      {error && <p className="text-sm text-rose-700" role="alert">{error}</p>}
      {!window.isSecureContext && <p className="text-sm text-amber-700">Browser location requires HTTPS in production; localhost is allowed.</p>}
      <LocationMap markers={markers} center={site ? [site.lat, site.lng] : [10.8505, 76.2711]} fitToMarkers={markers.length > 0} fitKey={`${hiring._id}-${markers.length}`} height="230px" interactive={false} />
    </section>
  );
};

const HiringCard = ({ hiring, onRefresh, onCancel, onReview }) => {
  const navigate = useNavigate();
  const employer = hiring.employer || {};
  const [responding, setResponding] = useState(false);

  const respond = async (accept) => {
    setResponding(true);
    try {
      await respondToHiring(hiring._id, accept);
      toast.success(accept ? 'Hiring accepted' : 'Hiring declined');
      onRefresh();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to respond to hiring');
    } finally {
      setResponding(false);
    }
  };

  return (
    <motion.article initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="card space-y-4">
      <div className="flex items-start gap-4">
        {employer.avatar ? <img src={employer.avatar} alt="" className="w-14 h-14 rounded-full object-cover" /> : <div className="w-14 h-14 rounded-full bg-primary-100 text-primary-700 flex items-center justify-center font-bold">{(employer.companyName || employer.name || 'E')[0]}</div>}
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">{employer.companyName || employer.name || 'Employer'}</h2>
              <p className="text-sm text-slate-600">{employer.name} • <FiStar className="inline w-3.5 h-3.5 text-amber-500" /> {ratingText(employer.rating)}</p>
            </div>
            <HiringStatusBadge status={hiring.status} />
          </div>
        </div>
      </div>

      <div className="bg-slate-50 rounded-xl p-3 text-sm space-y-1">
        <p className="font-medium text-slate-900">{hiring.title}</p>
        {hiring.job?.title && <p className="text-slate-600 flex items-center gap-2"><FiBriefcase className="w-4 h-4" /> {hiring.job.title}</p>}
        <p className="text-slate-600 flex items-center gap-2"><FiMapPin className="w-4 h-4" /> {hiring.workLocation?.city || hiring.workLocation?.address || 'Location not specified'}</p>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-slate-600">
          {hiring.startDate && <span>Starts {new Date(hiring.startDate).toLocaleDateString()}</span>}
          {hiring.agreedAmount && <span>₹{Number(hiring.agreedAmount).toLocaleString('en-IN')}</span>}
          {hiring.hiredAt && <span>Hired {new Date(hiring.hiredAt).toLocaleDateString()}</span>}
        </div>
      </div>

      {(employer.phone || employer.email) && ['active', 'completed'].includes(hiring.status) && (
        <div className="flex flex-wrap gap-3 text-sm text-slate-700">
          {employer.phone && <a className="flex items-center gap-1.5 text-primary-700 min-h-[44px]" href={`tel:${employer.phone}`}><FiPhone /> {employer.phone}</a>}
          {employer.email && <a className="flex items-center gap-1.5 text-primary-700 min-h-[44px]" href={`mailto:${employer.email}`}><FiMail /> {employer.email}</a>}
        </div>
      )}

      {hiring.status === 'active' && <SharingPanel hiring={hiring} onRefresh={onRefresh} />}

      <div className="flex flex-wrap gap-2">
        {hiring.status === 'pending' && (
          <>
            <button type="button" disabled={responding} onClick={() => respond(true)} className="btn btn-primary">Accept</button>
            <button type="button" disabled={responding} onClick={() => respond(false)} className="btn btn-outline">Decline</button>
          </>
        )}
        <button type="button" className="btn btn-outline" onClick={() => navigate('/dashboard/worker/messages', { state: { contactId: employer._id, contactName: employer.companyName || employer.name } })}><FiMessageSquare /> Message employer</button>
        {hiring.status === 'completed' && (hiring.reviewedByMe ? <span className="badge badge-success inline-flex min-h-[44px] items-center"><FiStar /> Reviewed</span> : <button type="button" className="btn btn-outline" onClick={() => onReview(hiring)}><FiStar /> Review employer</button>)}
        {['pending', 'active'].includes(hiring.status) && <button type="button" className="btn btn-outline text-rose-700 border-rose-200" onClick={() => onCancel(hiring)}><FiX /> Cancel</button>}
      </div>
      {hiring.cancelReason && <p className="text-sm text-slate-600">Cancellation reason: {hiring.cancelReason}</p>}
    </motion.article>
  );
};

const Hirings = () => {
  const [hirings, setHirings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [reviewHiring, setReviewHiring] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const response = await getHirings();
      setHirings(response.data || []);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to load hirings');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const grouped = useMemo(() => ({
    actionable: hirings.filter((h) => ['pending', 'active'].includes(h.status)),
    history: hirings.filter((h) => !['pending', 'active'].includes(h.status)),
  }), [hirings]);

  const runCancel = async (reason) => {
    setCancelling(true);
    try {
      await cancelHiring(cancelTarget._id, reason);
      toast.success('Hiring cancelled');
      setCancelTarget(null);
      load();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to cancel hiring');
    } finally {
      setCancelling(false);
    }
  };

  if (loading) return <LoadingSpinner text="Loading your hirings..." />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-heading font-bold text-slate-900">My Hirings</h1>
        <p className="text-slate-600 mt-1">Review hire requests, manage employer contact, and control live-location consent.</p>
      </div>
      {hirings.length === 0 ? (
        <EmptyState icon={FiUserCheck} title="No hirings yet" description="When employers hire you directly or through a job application, those hirings will appear here." />
      ) : (
        <>
          <section className="space-y-4" aria-labelledby="current-hirings">
            <h2 id="current-hirings" className="text-lg font-heading font-bold text-slate-900">Requests and active work</h2>
            {grouped.actionable.length ? grouped.actionable.map((hiring) => <HiringCard key={hiring._id} hiring={hiring} onRefresh={load} onCancel={setCancelTarget} onReview={setReviewHiring} />) : <p className="text-sm text-slate-600">No pending or active hirings.</p>}
          </section>
          {grouped.history.length > 0 && (
            <section className="space-y-4" aria-labelledby="hiring-history">
              <h2 id="hiring-history" className="text-lg font-heading font-bold text-slate-900">History</h2>
              {grouped.history.map((hiring) => <HiringCard key={hiring._id} hiring={hiring} onRefresh={load} onCancel={setCancelTarget} onReview={setReviewHiring} />)}
            </section>
          )}
        </>
      )}
      <CancelHiringModal isOpen={Boolean(cancelTarget)} hiring={cancelTarget} loading={cancelling} onCancel={() => setCancelTarget(null)} onConfirm={runCancel} />
      <ReviewModal isOpen={Boolean(reviewHiring)} onClose={() => setReviewHiring(null)} hiring={reviewHiring} reviewee={reviewHiring?.employer} onSuccess={load} />
    </div>
  );
};

export default Hirings;
