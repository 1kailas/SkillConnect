import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FiX, FiAlertTriangle } from 'react-icons/fi';

const CancelHiringModal = ({ isOpen, hiring, loading, onCancel, onConfirm }) => {
  const [reason, setReason] = useState('');
  useEffect(() => {
    if (isOpen) setReason('');
  }, [isOpen]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50" onClick={loading ? undefined : onCancel}>
          <motion.div initial={{ scale: 0.96, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.96, opacity: 0 }} role="dialog" aria-modal="true" aria-labelledby="cancel-hiring-title" className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center"><FiAlertTriangle aria-hidden="true" /></div>
                <h3 id="cancel-hiring-title" className="text-lg font-heading font-bold text-slate-900">Cancel hiring</h3>
              </div>
              <button type="button" aria-label="Close" onClick={onCancel} className="p-2 min-h-[44px] min-w-[44px] text-slate-400 hover:text-slate-700"><FiX className="mx-auto" /></button>
            </div>
            <p className="text-sm text-slate-600 mb-4">Cancel "{hiring?.title}"? The other party will be notified and live location sharing will stop.</p>
            <label htmlFor="cancel-reason" className="label">Reason (optional)</label>
            <textarea id="cancel-reason" className="input min-h-24" value={reason} onChange={(e) => setReason(e.target.value)} maxLength="500" placeholder="Let the other party know what changed" />
            <div className="flex gap-3 mt-5">
              <button type="button" className="btn btn-outline flex-1" onClick={onCancel} disabled={loading}>Keep hiring</button>
              <button type="button" className="btn flex-1 bg-rose-600 hover:bg-rose-700 text-white" onClick={() => onConfirm(reason.trim() || undefined)} disabled={loading}>{loading ? 'Cancelling...' : 'Cancel hiring'}</button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default CancelHiringModal;
