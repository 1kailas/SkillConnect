import { useState, useEffect } from 'react';
import { FiBriefcase, FiSearch, FiTrash2, FiExternalLink, FiCheckCircle, FiClock } from 'react-icons/fi';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import api from '../../../lib/axios';
import LoadingSpinner from '../../../components/LoadingSpinner';
import ConfirmModal from '../../../components/ConfirmModal';

const Jobs = () => {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetchJobs();
  }, []);

  const fetchJobs = async () => {
    try {
      setLoading(true);
      const res = await api.get('/jobs', { params: { limit: 100 } });
      setJobs(res.data?.data || []);
    } catch (error) {
      console.error('Failed to load jobs for admin:', error);
      toast.error('Failed to fetch job listings');
    } finally {
      setLoading(false);
    }
  };

  const confirmDeleteJob = async () => {
    if (!deleteTarget) return;

    try {
      setDeleting(true);
      await api.delete(`/jobs/${deleteTarget._id}`);
      setJobs(prev => prev.filter(j => j._id !== deleteTarget._id));
      toast.success('Job listing removed successfully');
      setDeleteTarget(null);
    } catch (error) {
      console.error('Failed to delete job:', error);
      toast.error('Failed to delete job listing');
    } finally {
      setDeleting(false);
    }
  };

  const filteredJobs = jobs.filter(job => {
    const matchesSearch =
      job.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      job.category?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      job.location?.city?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      job.employer?.name?.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus = statusFilter === 'all' || job.status === statusFilter;
    const matchesCategory = categoryFilter === 'all' || job.category?.toLowerCase() === categoryFilter.toLowerCase();

    return matchesSearch && matchesStatus && matchesCategory;
  });

  const categories = ['all', ...new Set(jobs.map(j => j.category).filter(Boolean))];

  const statusColors = {
    open: 'bg-emerald-100 text-emerald-800',
    'in-progress': 'bg-blue-100 text-blue-800',
    completed: 'bg-primary-100 text-primary-800',
    cancelled: 'bg-rose-100 text-rose-800',
    closed: 'bg-slate-100 text-slate-800'
  };

  const stats = [
    { label: 'Total Jobs', count: jobs.length, color: 'text-primary-700', bg: 'bg-primary-50', icon: FiBriefcase },
    { label: 'Open Positions', count: jobs.filter(j => j.status === 'open').length, color: 'text-emerald-700', bg: 'bg-emerald-50', icon: FiCheckCircle },
    { label: 'In Progress', count: jobs.filter(j => j.status === 'in-progress').length, color: 'text-blue-700', bg: 'bg-blue-50', icon: FiClock },
    { label: 'Completed', count: jobs.filter(j => j.status === 'completed').length, color: 'text-secondary-700', bg: 'bg-secondary-50', icon: FiCheckCircle },
  ];

  if (loading) {
    return <LoadingSpinner text="Loading all platform jobs..." />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-heading font-bold text-slate-900">Manage All Jobs</h1>
          <p className="text-slate-600 mt-1">Audit, moderate, and monitor all job postings across Kerala</p>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {stats.map((s, idx) => {
          const Icon = s.icon;
          return (
            <motion.div
              key={idx}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.05 }}
              className="card flex items-center gap-4"
            >
              <div className={`w-12 h-12 rounded-xl ${s.bg} flex items-center justify-center flex-shrink-0`}>
                <Icon className={`w-6 h-6 ${s.color}`} />
              </div>
              <div>
                <p className="text-2xl font-bold text-slate-900">{s.count}</p>
                <p className="text-xs text-slate-500 font-medium">{s.label}</p>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Filter and Search Bar */}
      <div className="card space-y-4">
        <div className="grid md:grid-cols-3 gap-4">
          <div className="relative md:col-span-1">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search by title, location, employer..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="input pl-10 w-full"
            />
          </div>

          <div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="input w-full"
            >
              <option value="all">All Statuses</option>
              <option value="open">Open</option>
              <option value="in-progress">In Progress</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
              <option value="closed">Closed</option>
            </select>
          </div>

          <div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="input w-full capitalize"
            >
              {categories.map(cat => (
                <option key={cat} value={cat} className="capitalize">
                  {cat === 'all' ? 'All Categories' : cat}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Jobs Table */}
      <div className="card overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="bg-slate-50 text-slate-700 font-semibold border-b">
              <tr>
                <th className="px-6 py-4">Job Title & Category</th>
                <th className="px-6 py-4">Location</th>
                <th className="px-6 py-4">Employer</th>
                <th className="px-6 py-4">Budget / Salary</th>
                <th className="px-6 py-4">Applicants</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan="7" className="text-center py-12">
                    <div className="w-8 h-8 border-4 border-primary-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
                    <p className="mt-2 text-slate-500">Loading jobs...</p>
                  </td>
                </tr>
              ) : filteredJobs.length === 0 ? (
                <tr>
                  <td colSpan="7" className="text-center py-12 text-slate-500">
                    No jobs matching your filter criteria.
                  </td>
                </tr>
              ) : (
                filteredJobs.map(job => (
                  <tr key={job._id} className="hover:bg-slate-50/80 transition">
                    <td className="px-6 py-4 font-medium text-slate-900">
                      <div>{job.title}</div>
                      <span className="inline-block mt-1 text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-normal">
                        {job.category}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      {job.location?.city || 'Kerala'}, {job.location?.state || 'Kerala'}
                    </td>
                    <td className="px-6 py-4">
                      {job.employer?.name || 'SkillConnect Employer'}
                    </td>
                    <td className="px-6 py-4 font-medium text-slate-800">
                      {job.salary?.min && job.salary?.max && job.salary.min !== job.salary.max
                        ? `₹${job.salary.min.toLocaleString()} - ₹${job.salary.max.toLocaleString()}`
                        : (job.salary?.amount || job.salary?.min)
                        ? `₹${(job.salary.amount || job.salary.min).toLocaleString()}`
                        : job.budget?.min && job.budget?.max
                        ? `₹${job.budget.min.toLocaleString()} - ₹${job.budget.max.toLocaleString()}`
                        : (typeof job.budget === 'number' && job.budget > 0)
                        ? `₹${job.budget.toLocaleString()}`
                        : 'Fixed / Negotiable'}
                    </td>
                    <td className="px-6 py-4">
                      <span className="font-semibold text-slate-900">
                        {Array.isArray(job.applicants) ? job.applicants.length : 0}
                      </span>{' '}
                      applied
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold capitalize ${statusColors[job.status] || 'bg-slate-100 text-slate-700'}`}>
                        {job.status || 'open'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          to={`/jobs/${job._id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-2 hover:bg-slate-100 rounded-lg text-slate-600 hover:text-primary-600 transition"
                          title="View Public Listing"
                        >
                          <FiExternalLink className="w-4 h-4" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(job)}
                          className="p-2 hover:bg-rose-50 rounded-lg text-rose-600 hover:text-rose-700 transition"
                          title="Delete Job"
                        >
                          <FiTrash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Remove Job Listing"
        message={`Are you sure you want to permanently remove "${deleteTarget?.title}"?`}
        confirmLabel="Remove Job"
        loading={deleting}
        onConfirm={confirmDeleteJob}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default Jobs;
