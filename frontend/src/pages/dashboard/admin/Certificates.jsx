import { useState, useEffect } from 'react';
import { FiAward, FiCheck, FiX, FiExternalLink, FiFileText } from 'react-icons/fi';
import toast from 'react-hot-toast';
import api from '../../../lib/axios';
import LoadingSpinner from '../../../components/LoadingSpinner';

const AdminCertificates = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchPending();
  }, []);

  const fetchPending = async () => {
    try {
      setLoading(true);
      const { data } = await api.get('/admin/certificates/pending');
      setItems(data.data || []);
    } catch (err) {
      console.error('Failed to load pending certificates:', err);
      toast.error('Failed to load certificates');
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async (workerId, certId, approve) => {
    try {
      await api.post('/certificates/verify', {
        workerId,
        certificateId: certId,
        isVerified: approve
      });
      toast.success(approve ? 'Certificate successfully verified!' : 'Certificate rejected');
      setItems(prev => prev.filter(item => item.certificate?._id !== certId));
    } catch (err) {
      toast.error(err.response?.data?.message || 'Verification action failed');
    }
  };

  if (loading) {
    return <LoadingSpinner text="Loading certificate verification requests..." />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-bold text-slate-900">Certificate Verification Desk</h1>
        <p className="text-slate-600 text-sm mt-0.5">
          Review credentials submitted by Kerala workers to award official verification badges.
        </p>
      </div>

      {items.length === 0 ? (
        <div className="card text-center py-12">
          <div className="w-16 h-16 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-3 text-2xl">
            <FiAward />
          </div>
          <h3 className="text-lg font-bold text-slate-900">All Caught Up!</h3>
          <p className="text-slate-500 text-sm mt-1 max-w-sm mx-auto">
            There are no pending certificate verification requests at this moment.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {items.map((item, idx) => {
            const cert = item.certificate;
            return (
              <div key={cert?._id || idx} className="card border border-slate-200 hover:border-primary-200 transition-all">
                <div className="flex items-start justify-between gap-4 mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center text-xl font-bold">
                      <FiFileText />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900">{cert?.title}</h3>
                      <p className="text-xs text-slate-500">Issuer: {cert?.issuer}</p>
                    </div>
                  </div>
                </div>

                <div className="space-y-2 py-3 border-y border-slate-100 text-sm text-slate-600 mb-4">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Worker:</span>
                    <span className="font-medium text-slate-800">{item.workerName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Certificate ID:</span>
                    <span className="font-mono text-xs text-slate-700">{cert?.certificateId || 'N/A'}</span>
                  </div>
                  {cert?.fileUrl && (
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400">Document File:</span>
                      <a
                        href={cert.fileUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs font-semibold text-primary-600 hover:underline flex items-center gap-1"
                      >
                        View Attachment <FiExternalLink size={12} />
                      </a>
                    </div>
                  )}
                </div>

                <div className="flex gap-3">
                  <button
                    onClick={() => handleVerify(item.workerId, cert?._id, true)}
                    className="btn btn-primary flex-1 text-xs py-2 flex items-center justify-center gap-1"
                  >
                    <FiCheck /> Approve & Verify
                  </button>
                  <button
                    onClick={() => handleVerify(item.workerId, cert?._id, false)}
                    className="btn btn-outline border-rose-200 text-rose-600 hover:bg-rose-50 text-xs py-2 flex items-center justify-center gap-1"
                  >
                    <FiX /> Reject
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default AdminCertificates;
