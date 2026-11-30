import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { FiBriefcase, FiUsers, FiEye, FiPlus, FiClock, FiStar, FiTrendingUp, FiUserCheck } from 'react-icons/fi';
import useAuthStore from '../../../store/authStore';
import api from '../../../lib/axios';
import LoadingSpinner from '../../../components/LoadingSpinner';
import { getHirings } from '../../../services/hiringService';

const EmployerDashboard = () => {
  const { user } = useAuthStore();
  const [stats, setStats] = useState({ activeJobs: 0, totalApplicants: 0, hiredWorkers: 0, activeHires: 0, averageRating: 0 });
  const [recentJobs, setRecentJobs] = useState([]);
  const [recentApplicants, setRecentApplicants] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      // Fetch employer's jobs
      const [{ data }, hiringsResponse] = await Promise.all([
        api.get('/jobs', { params: { employer: 'me', limit: 100 } }),
        getHirings().catch(() => ({ data: [] })),
      ]);
      const jobs = data.data || [];
      const hirings = hiringsResponse.data || [];
      
      // Calculate stats
      const activeJobs = jobs.filter(j => j.status === 'open').length;
      const totalApplicants = jobs.reduce((sum, j) => sum + (j.applicants?.length || 0), 0);
      const hiredCountFromApps = jobs.reduce(
        (sum, j) => sum + (Array.isArray(j.applicants) ? j.applicants.filter(a => a.status === 'hired' || a.status === 'accepted').length : 0),
        0
      );
      const hiredWorkers = Math.max(jobs.filter(j => j.hiredWorker).length, hiredCountFromApps);
      
      setStats({
        activeJobs,
        totalApplicants,
        hiredWorkers,
        activeHires: hirings.filter((h) => h.status === 'active').length,
        averageRating: Number(user?.rating?.average) || 0
      });

      // Format recent jobs
      setRecentJobs(jobs.slice(0, 3).map(job => ({
        id: job._id,
        title: job.title,
        applicants: job.applicants?.length || 0,
        status: job.status === 'open' ? 'Active' : job.status.charAt(0).toUpperCase() + job.status.slice(1),
        postedDate: getTimeAgo(job.createdAt),
        views: job.views || 0
      })));

      // Extract real applicants from jobs if any
      const realApps = [];
      jobs.forEach(job => {
        if (Array.isArray(job.applicants)) {
          job.applicants.forEach(app => {
            const worker = typeof app.worker === 'object' && app.worker !== null ? app.worker : {};
            if (worker.name) {
              realApps.push({
                id: app._id || Math.random(),
                name: worker.name,
                profession: worker.profession || job.category || 'Specialist',
                rating: worker.rating?.average ? Number(worker.rating.average).toFixed(1) : '—',
                applied: getTimeAgo(app.appliedAt || job.createdAt),
                status: app.status === 'pending' ? 'New' : app.status ? (app.status.charAt(0).toUpperCase() + app.status.slice(1)) : 'New'
              });
            }
          });
        }
      });
      setRecentApplicants(realApps.slice(0, 3));
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
      setStats({ activeJobs: 0, totalApplicants: 0, hiredWorkers: 0, activeHires: 0, averageRating: 0 });
      setRecentJobs([]);
      setRecentApplicants([]);
    } finally {
      setLoading(false);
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
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
    return `${Math.floor(diffDays / 30)} months ago`;
  };


  const statCards = [
    { title: 'Active Job Posts', value: stats.activeJobs, icon: FiBriefcase, color: 'text-primary-700', bgColor: 'bg-primary-50', link: '/dashboard/employer/jobs' },
    { title: 'Total Applicants', value: stats.totalApplicants, icon: FiUsers, color: 'text-emerald-700', bgColor: 'bg-emerald-50', link: '/dashboard/employer/applications' },
    { title: 'Active Hires', value: stats.activeHires, icon: FiUserCheck, color: 'text-secondary-700', bgColor: 'bg-secondary-50', link: '/dashboard/employer/hired' },
    { title: 'Company Rating', value: stats.averageRating, icon: FiStar, color: 'text-amber-700', bgColor: 'bg-amber-50', link: '/dashboard/employer/reviews' },
  ];

  if (loading) {
    return <LoadingSpinner text="Loading employer dashboard..." />;
  }

  return (
    <div className="space-y-6">
      {/* Crisp Executive Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-stone-200">
        <div>
          <h1 className="text-2xl font-heading font-bold text-stone-900">Welcome, {user?.name}</h1>
          <p className="text-sm text-stone-600 mt-0.5">Manage your active job postings, review applicants, and connect with workers.</p>
        </div>
        <Link to="/dashboard/employer/create-job" className="btn btn-primary btn-sm self-start sm:self-auto">
          <FiPlus aria-hidden="true" /> Post New Job
        </Link>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((stat) => {
          const Icon = stat.icon;
          return (
            <Link key={stat.title} to={stat.link} className="card hover:border-stone-300 transition-colors p-5 block">
              <div className={`w-9 h-9 rounded-lg ${stat.bgColor} flex items-center justify-center mb-3`}>
                <Icon className={`w-4 h-4 ${stat.color}`} aria-hidden="true" />
              </div>
              <div className="text-2xl font-bold tabular-nums text-stone-900">{stat.value}</div>
              <div className="text-xs sm:text-sm text-stone-600 mt-0.5">{stat.title}</div>
            </Link>
          );
        })}
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="card flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg md:text-xl font-heading font-bold text-slate-900">Recent Job Posts</h2>
            <Link to="/dashboard/employer/jobs" className="text-primary-600 hover:text-primary-700 text-sm font-medium">View All</Link>
          </div>
          <div className="space-y-3 flex-1 flex flex-col justify-center">
            {recentJobs.length === 0 ? (
              <div className="text-center py-8 px-4 bg-slate-50/70 rounded-xl border border-dashed border-slate-200">
                <FiBriefcase className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <p className="text-sm font-medium text-slate-700">No active job posts yet</p>
                <p className="text-xs text-slate-400 mt-1">Post a requirement to receive skilled applicants</p>
                <Link to="/dashboard/employer/create-job" className="btn btn-primary btn-sm text-xs mt-3 inline-flex">
                  <FiPlus className="w-3.5 h-3.5" /> Post Your First Job
                </Link>
              </div>
            ) : (
              recentJobs.map((job) => (
                <Link
                  key={job.id}
                  to={`/dashboard/employer/jobs/${job.id}/applications`}
                  className="block p-4 border border-slate-200 rounded-xl hover:border-primary-300 hover:shadow-sm transition"
                >
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <h3 className="font-semibold text-slate-900 text-sm md:text-base">{job.title}</h3>
                      <p className="text-xs text-slate-400 mt-0.5">{job.postedDate}</p>
                    </div>
                    <span className={`badge ${job.status === 'Active' ? 'badge-success' : 'badge-primary'}`}>{job.status}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 mt-3 pt-2 border-t border-slate-100">
                    <span className="flex items-center gap-1"><FiUsers className="w-3.5 h-3.5 text-slate-400" />{job.applicants} applicants</span>
                    <span className="flex items-center gap-1"><FiEye className="w-3.5 h-3.5 text-slate-400" />{job.views} views</span>
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>

        <div className="card flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg md:text-xl font-heading font-bold text-slate-900">Recent Applicants</h2>
            <Link to="/dashboard/employer/applications" className="text-primary-600 hover:text-primary-700 text-sm font-medium">View All</Link>
          </div>
          <div className="space-y-3 flex-1 flex flex-col justify-center">
            {recentApplicants.length === 0 ? (
              <div className="text-center py-8 px-4 bg-slate-50/70 rounded-xl border border-dashed border-slate-200">
                <FiUsers className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <p className="text-sm font-medium text-slate-700">No applicants yet</p>
                <p className="text-xs text-slate-400 mt-1">Workers who apply to your postings will show up here</p>
                <Link to="/dashboard/employer/workers" className="btn btn-outline btn-sm text-xs mt-3 inline-flex">
                  Scout Talent
                </Link>
              </div>
            ) : (
              recentApplicants.map((applicant) => (
                <Link
                  key={applicant.id}
                  to="/dashboard/employer/applications"
                  className="flex items-center justify-between p-3.5 border border-slate-200 rounded-xl hover:border-primary-300 hover:shadow-sm transition"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-primary-100 rounded-xl flex items-center justify-center text-primary-700 font-bold text-sm">{applicant.name.charAt(0)}</div>
                    <div>
                      <h3 className="font-semibold text-slate-900 text-sm">{applicant.name}</h3>
                      <p className="text-xs text-slate-500">{applicant.profession}</p>
                      <div className="flex items-center gap-1 text-xs text-amber-600 mt-0.5">
                        <FiStar className="w-3 h-3 fill-current" />{applicant.rating}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className={`badge ${applicant.status === 'New' ? 'badge-primary' : 'badge-success'}`}>{applicant.status}</span>
                    <p className="text-[11px] text-slate-400 mt-1">{applicant.applied}</p>
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="card">
        <h2 className="text-lg md:text-xl font-heading font-bold mb-4 text-slate-900">Quick Actions</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
          <Link to="/dashboard/employer/create-job" className="p-4 border border-slate-200 rounded-xl hover:border-primary-300 hover:bg-primary-50/30 transition text-center group">
            <FiPlus className="w-6 h-6 md:w-7 md:h-7 mx-auto mb-2 text-primary-600 group-hover:scale-110 transition-transform" />
            <span className="text-xs md:text-sm font-semibold text-slate-800">Post Job</span>
          </Link>
          <Link to="/workers" className="p-4 border border-slate-200 rounded-xl hover:border-primary-300 hover:bg-primary-50/30 transition text-center group">
            <FiUsers className="w-6 h-6 md:w-7 md:h-7 mx-auto mb-2 text-primary-600 group-hover:scale-110 transition-transform" />
            <span className="text-xs md:text-sm font-semibold text-slate-800">Find Workers</span>
          </Link>
          <Link to="/dashboard/employer/applications" className="p-4 border border-slate-200 rounded-xl hover:border-primary-300 hover:bg-primary-50/30 transition text-center group">
            <FiClock className="w-6 h-6 md:w-7 md:h-7 mx-auto mb-2 text-primary-600 group-hover:scale-110 transition-transform" />
            <span className="text-xs md:text-sm font-semibold text-slate-800">Applications</span>
          </Link>
          <Link to="/dashboard/employer/messages" className="p-4 border border-slate-200 rounded-xl hover:border-primary-300 hover:bg-primary-50/30 transition text-center group">
            <FiTrendingUp className="w-6 h-6 md:w-7 md:h-7 mx-auto mb-2 text-primary-600 group-hover:scale-110 transition-transform" />
            <span className="text-xs md:text-sm font-semibold text-slate-800">Messages</span>
          </Link>
        </div>
      </div>
    </div>
  );
};

export default EmployerDashboard;
