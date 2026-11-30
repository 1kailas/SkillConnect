import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { FiArrowLeft, FiMail, FiMessageSquare, FiPhone, FiCheck, FiX } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { cancelHiring, completeHiring, getHiring } from '../../../services/hiringService';
import LoadingSpinner from '../../../components/LoadingSpinner';
import EmptyState from '../../../components/EmptyState';
import HiringStatusBadge from '../../../components/HiringStatusBadge';
import LiveTrackingMap from '../../../components/LiveTrackingMap';
import ConfirmModal from '../../../components/ConfirmModal';
import CancelHiringModal from '../../../components/CancelHiringModal';
import ReviewModal from '../../../components/ReviewModal';

const HiringTracking = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [hiring, setHiring] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [completeOpen, setCompleteOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const response = await getHiring(id);
      setHiring(response.data);
    } catch (error) {
      if ([403, 404].includes(error.response?.status)) setNotFound(true);
      else toast.error('Unable to load hiring');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  const runAction = async (action, success) => {
    setActionLoading(true);
    try {
      await action(id);
      toast.success(success);
      setCompleteOpen(false);
      setCancelOpen(false);
      load();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Action failed');
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) return <LoadingSpinner text="Loading hiring details..." />;
  if (notFound || !hiring) return <EmptyState title="Hiring unavailable" description="This hiring does not exist or you do not have access to it." actionLabel="Back to hired workers" action={() => navigate('/dashboard/employer/hired')} />;

  const worker = hiring.worker || {};
  return (
    <div className="space-y-6">
      <Link to="/dashboard/employer/hired" className="inline-flex items-center gap-2 text-primary-700 font-medium min-h-[44px]"><FiArrowLeft /> Back to hired workers</Link>
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl md:text-3xl font-heading font-bold text-slate-900">{hiring.title}</h1>
            <HiringStatusBadge status={hiring.status} />
          </div>
          <p className="text-slate-600 mt-1">{worker.name} • {worker.profession || 'Skilled worker'}{hiring.job?.title ? ` • ${hiring.job.title}` : ''}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-outline" onClick={() => navigate('/dashboard/employer/messages', { state: { contactId: worker._id, contactName: worker.name } })}><FiMessageSquare /> Message</button>
          {hiring.status === 'active' && <button type="button" className="btn btn-primary" onClick={() => setCompleteOpen(true)}><FiCheck /> Mark complete</button>}
          {hiring.status === 'completed' && (hiring.reviewedByMe ? <span className="badge badge-success inline-flex min-h-[44px] items-center">Reviewed</span> : <button type="button" className="btn btn-outline" onClick={() => setReviewOpen(true)}>Leave a review</button>)}
          {['pending', 'active'].includes(hiring.status) && <button type="button" className="btn btn-outline text-rose-700 border-rose-200" onClick={() => setCancelOpen(true)}><FiX /> Cancel</button>}
        </div>
      </div>

      <div className="grid xl:grid-cols-[1fr_340px] gap-6">
        <LiveTrackingMap hiring={hiring} hiringId={id} height="clamp(320px, 40vw, 560px)" />
        <aside className="space-y-4">
          <div className="card">
            <h2 className="font-heading font-bold text-slate-900 mb-3">Hiring details</h2>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between gap-3"><dt className="text-slate-600">Worker</dt><dd className="font-medium text-right">{worker.name}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-slate-600">Site</dt><dd className="font-medium text-right">{hiring.workLocation?.city || 'Not specified'}</dd></div>
              {hiring.startDate && <div className="flex justify-between gap-3"><dt className="text-slate-600">Starts</dt><dd className="font-medium">{new Date(hiring.startDate).toLocaleDateString()}</dd></div>}
              {hiring.agreedAmount && <div className="flex justify-between gap-3"><dt className="text-slate-600">Amount</dt><dd className="font-medium">₹{Number(hiring.agreedAmount).toLocaleString('en-IN')}</dd></div>}
              {hiring.hiredAt && <div className="flex justify-between gap-3"><dt className="text-slate-600">Hired</dt><dd className="font-medium">{new Date(hiring.hiredAt).toLocaleDateString()}</dd></div>}
            </dl>
          </div>
          {(worker.phone || worker.email) && (
            <div className="card">
              <h2 className="font-heading font-bold text-slate-900 mb-3">Contact</h2>
              <div className="space-y-2 text-sm">
                {worker.phone && <a href={`tel:${worker.phone}`} className="flex items-center gap-2 min-h-[44px] text-primary-700"><FiPhone /> {worker.phone}</a>}
                {worker.email && <a href={`mailto:${worker.email}`} className="flex items-center gap-2 min-h-[44px] text-primary-700 break-all"><FiMail /> {worker.email}</a>}
              </div>
            </div>
          )}
          {hiring.description && <div className="card"><h2 className="font-heading font-bold text-slate-900 mb-2">Description</h2><p className="text-sm text-slate-600 leading-relaxed">{hiring.description}</p></div>}
        </aside>
      </div>

      <ConfirmModal isOpen={completeOpen} title="Mark hiring complete" message="Complete this hiring? Live location sharing will stop automatically." confirmLabel="Mark complete" loading={actionLoading} onCancel={() => setCompleteOpen(false)} onConfirm={() => runAction(completeHiring, 'Hiring marked complete')} variant="primary" />
      <CancelHiringModal isOpen={cancelOpen} hiring={hiring} loading={actionLoading} onCancel={() => setCancelOpen(false)} onConfirm={(reason) => runAction((target) => cancelHiring(target, reason), 'Hiring cancelled')} />
      <ReviewModal isOpen={reviewOpen} onClose={() => setReviewOpen(false)} hiring={hiring} reviewee={worker} onSuccess={load} />
    </div>
  );
};

export default HiringTracking;
