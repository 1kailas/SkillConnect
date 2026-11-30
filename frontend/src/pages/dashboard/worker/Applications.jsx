import { useState, useEffect } from 'react';
import { FiFileText, FiMapPin, FiDollarSign, FiClock, FiEye, FiXCircle } from 'react-icons/fi';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import api from '../../../lib/axios';
import toast from 'react-hot-toast';
import { withdrawApplication } from '../../../services/jobService';
import LoadingSpinner from '../../../components/LoadingSpinner';
import ConfirmModal from '../../../components/ConfirmModal';

const Applications = () => {
  const [filter, setFilter] = useState('all');
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [withdrawTarget, setWithdrawTarget] = useState(null);
  const [withdrawing, setWithdrawing] = useState(false);

  useEffect(() => {
    fetchApplications();
  }, []);

  const fetchApplications = async () => {
    try {
      setLoading(true);
      const { data } = await api.get('/jobs/applications/me');
      const apps = data.data || [];
      
      // Format applications for display
      const formattedApps = apps.map(app => ({
        id: app.job?._id || null,
        applicationId: app._id,
        jobTitle: app.job?.title || 'Job Listing Unavailable',
        company: app.job?.employer?.companyName || app.job?.employer?.name || 'Company',
        location: app.job?.location?.city || app.job?.location?.address || 'Kerala',
        salary: formatSalary(app.job?.salary),
        appliedDate: getTimeAgo(app.appliedAt),
        status: app.status || 'pending',
        views: app.job?.views || 0
      }));
      
      setApplications(formattedApps);
    } catch (error) {
      console.error('Error fetching applications:', error);
      toast.error('Failed to fetch applications');
      setApplications([]);
    } finally {
      setLoading(false);
    }
  };

  const confirmWithdraw = async () => {
    if (!withdrawTarget?.id || !withdrawTarget?.applicationId) {
      setWithdrawTarget(null);
      return;
    }

    try {
      setWithdrawing(true);
      await withdrawApplication(withdrawTarget.id, withdrawTarget.applicationId);
      toast.success('Application withdrawn successfully');
      setWithdrawTarget(null);
      fetchApplications();
    } catch (error) {
      console.error('Error withdrawing application:', error);
      toast.error(error.response?.data?.message || 'Failed to withdraw application');
    } finally {
      setWithdrawing(false);
    }
  };

  const getTimeAgo = (dateString) => {
    if (!dateString) return 'Recently';
    const date = new Date(dateString);
    const now = new Date();
    const diffDays = Math.floor((now - date) / (1000 * 60 * 60 * 24));
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays} days ago`;
    return `${Math.floor(diffDays / 7)} weeks ago`;
  };

  const formatSalary = (salary) => {
    if (!salary) return 'Negotiable';
    if (salary.min && salary.max) {
      return `₹${salary.min.toLocaleString()} - ₹${salary.max.toLocaleString()}/${salary.type || 'month'}`;
    }
    if (salary.amount) {
      return `₹${salary.amount.toLocaleString()}/${salary.type || 'month'}`;
    }
    return 'Negotiable';
  };

  const statusConfig = {
    pending: { label: 'Pending', color: 'bg-amber-100 text-amber-700', icon: FiClock },
    under_review: { label: 'Under Review', color: 'bg-primary-100 text-primary-700', icon: FiEye },
    reviewed: { label: 'Reviewed', color: 'bg-blue-100 text-blue-700', icon: FiEye },
    shortlisted: { label: 'Shortlisted', color: 'bg-blue-100 text-blue-700', icon: FiFileText },
    accepted: { label: 'Accepted', color: 'bg-emerald-100 text-emerald-700', icon: FiFileText },
    hired: { label: 'Hired', color: 'bg-emerald-100 text-emerald-700', icon: FiFileText },
    rejected: { label: 'Rejected', color: 'bg-rose-100 text-rose-700', icon: FiXCircle },
  };

  const filteredApplications = filter === 'all' 
    ? applications 
    : applications.filter(app => {
        if (filter === 'reviewed') return app.status === 'reviewed' || app.status === 'under_review';
        if (filter === 'hired') return app.status === 'hired' || app.status === 'accepted';
        return app.status === filter;
      });

  const stats = [
    { label: 'Total Applied', value: applications.length, color: 'text-primary-600', bgColor: 'bg-primary-50' },
    { label: 'Under Review', value: applications.filter(a => ['pending', 'under_review', 'reviewed'].includes(a.status)).length, color: 'text-amber-600', bgColor: 'bg-amber-50' },
    { label: 'Shortlisted', value: applications.filter(a => a.status === 'shortlisted').length, color: 'text-blue-700', bgColor: 'bg-blue-50' },
    { label: 'Hired', value: applications.filter(a => ['hired', 'accepted'].includes(a.status)).length, color: 'text-emerald-600', bgColor: 'bg-emerald-50' },
  ];

  if (loading) {
    return <LoadingSpinner text="Loading your applications..." />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-heading font-bold text-slate-900 mb-1">My Applications</h1>
        <p className="text-slate-600">Track all your job applications</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {stats.map((stat, index) => (
          <motion.div key={index} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.1 }} className="card">
            <div className={`w-10 h-10 rounded-lg ${stat.bgColor} flex items-center justify-center mb-2`}>
              <FiFileText className={`w-5 h-5 ${stat.color}`} />
            </div>
            <div className="text-2xl font-bold text-slate-900">{stat.value}</div>
            <div className="text-xs text-slate-600">{stat.label}</div>
          </motion.div>
        ))}
      </div>

      <div className="card">
        <div className="flex gap-2 mb-6 overflow-x-auto pb-2 -mx-1 px-1">
          {['all', 'pending', 'reviewed', 'shortlisted', 'hired', 'rejected'].map((status) => (
            <button key={status} onClick={() => setFilter(status)} className={`btn btn-sm whitespace-nowrap flex-shrink-0 ${filter === status ? 'btn-primary' : 'btn-outline'}`}>
              {status === 'all' ? 'All' : status.charAt(0).toUpperCase() + status.slice(1)}
            </button>
          ))}
        </div>

        <div className="space-y-4">
          {filteredApplications.map((app, index) => {
            const statusInfo = statusConfig[app.status] || { label: app.status || 'Pending', color: 'bg-slate-100 text-slate-700', icon: FiClock };
            const StatusIcon = statusInfo.icon;
            return (
              <motion.div key={app.id || index} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.05 }} className="border border-slate-200 rounded-lg p-4 hover:border-primary-300 transition">
                <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <span className={`badge ${statusInfo.color} flex items-center gap-1`}>
                        <StatusIcon className="w-3 h-3" />
                        {statusInfo.label}
                      </span>
                      <span className="text-xs text-slate-500">Applied {app.appliedDate}</span>
                    </div>
                    <h3 className="text-lg font-semibold text-slate-900 mb-1">{app.jobTitle}</h3>
                    <p className="text-slate-600 mb-3">{app.company}</p>
                    <div className="flex flex-wrap gap-4 text-sm text-slate-500 mb-3">
                      <span className="flex items-center gap-1"><FiMapPin className="w-4 h-4" />{app.location}</span>
                      <span className="flex items-center gap-1"><FiDollarSign className="w-4 h-4" />{app.salary}</span>
                      <span className="flex items-center gap-1"><FiEye className="w-4 h-4" />{app.views} views</span>
                    </div>
                    {app.interview && (
                      <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 mb-2">
                        <p className="text-sm text-emerald-800"><span className="font-semibold">Interview Scheduled:</span> {app.interview}</p>
                      </div>
                    )}
                    {app.startDate && (
                      <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 mb-2">
                        <p className="text-sm text-emerald-800"><span className="font-semibold">Start Date:</span> {app.startDate}</p>
                      </div>
                    )}
                    {app.reason && (
                      <div className="bg-rose-50 border border-rose-200 rounded-lg p-3">
                        <p className="text-sm text-rose-800"><span className="font-semibold">Reason:</span> {app.reason}</p>
                      </div>
                    )}
                  </div>
                  <div className="flex md:flex-col gap-2">
                    {app.id && (
                      <Link to={`/jobs/${app.id}`} className="btn btn-outline flex-1 md:flex-none whitespace-nowrap">View Job</Link>
                    )}
                    {(app.status === 'hired' || app.status === 'accepted') && (
                      <Link to="/dashboard/worker/hirings" className="btn btn-primary flex-1 md:flex-none whitespace-nowrap">Hired – view hiring</Link>
                    )}
                    {app.id && app.status !== 'rejected' && app.status !== 'hired' && app.status !== 'accepted' && (
                      <button 
                        onClick={() => setWithdrawTarget(app)} 
                        className="btn btn-outline flex-1 md:flex-none text-rose-600 hover:text-rose-700 hover:border-rose-600"
                      >
                        Withdraw
                      </button>
                    )}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>

        {filteredApplications.length === 0 && (
          <div className="text-center py-12">
            <FiFileText className="w-16 h-16 mx-auto text-slate-400 mb-4" />
            <h3 className="text-xl font-semibold text-slate-900 mb-2">No applications found</h3>
            <p className="text-slate-600 mb-6">Start applying for jobs to track them here</p>
            <Link to="/jobs" className="btn btn-primary">Browse Jobs</Link>
          </div>
        )}
      </div>

      <ConfirmModal
        isOpen={Boolean(withdrawTarget)}
        title="Withdraw Application"
        message={`Are you sure you want to withdraw your application for "${withdrawTarget?.jobTitle}"? This action cannot be undone.`}
        confirmLabel="Withdraw Application"
        loading={withdrawing}
        onConfirm={confirmWithdraw}
        onCancel={() => setWithdrawTarget(null)}
      />
    </div>
  );
};

export default Applications;
