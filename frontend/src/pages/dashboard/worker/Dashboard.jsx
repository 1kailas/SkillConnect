import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FiBriefcase, FiFileText, FiStar,
  FiTrendingUp, FiCalendar, FiAward, FiMapPin, FiArrowRight, FiUserCheck
} from 'react-icons/fi';
import useAuthStore from '../../../store/authStore';
import AIJobMatcher from '../../../components/AIJobMatcher';
import api from '../../../lib/axios';
import LoadingSpinner from '../../../components/LoadingSpinner';
import { getHirings } from '../../../services/hiringService';

const WorkerDashboard = () => {
  const { user } = useAuthStore();
  const [stats, setStats] = useState({
    activeApplications: 0,
    completedJobs: 0,
    totalApplications: 0,
    averageRating: 0,
    pendingHireRequests: 0,
    activeHires: 0,
  });
  const [aiRecommendations, setAiRecommendations] = useState([]);
  const [recentActivities, setRecentActivities] = useState([]);
  const [upcomingJobs, setUpcomingJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [certificateSummary, setCertificateSummary] = useState({ total: 0, pending: 0, issues: 0, verified: false });

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const [{ data }, hiringsResponse, meResponse] = await Promise.all([
        api.get('/jobs/applications/me'),
        getHirings().catch(() => ({ data: [] })),
        api.get('/auth/me').catch(() => ({ data: { data: user } })),
      ]);
      const applications = data.data || [];
      const hirings = hiringsResponse.data || [];
      const certificates = meResponse.data?.data?.certificates || [];
      setCertificateSummary({
        total: certificates.length,
        pending: certificates.filter((cert) => cert.status === 'pending').length,
        issues: certificates.filter((cert) => ['rejected', 'expired'].includes(cert.status)).length,
        verified: Boolean(meResponse.data?.data?.isVerified)
      });

      const activeApplications = applications.filter(a => a.status === 'pending').length;
      const completedJobs = applications.filter(a => a.status === 'completed' || a.status === 'hired' || a.status === 'accepted').length;

      setStats({
        activeApplications,
        completedJobs,
        totalApplications: applications.length,
        averageRating: Number(user?.rating?.average) || 0,
        pendingHireRequests: hirings.filter((h) => h.status === 'pending').length,
        activeHires: hirings.filter((h) => h.status === 'active').length,
      });

      setRecentActivities(applications.slice(0, 3).map((app, idx) => ({
        id: idx + 1,
        title: `Applied for ${app.job?.title || 'Job'}`,
        company: app.job?.employer?.companyName || 'Employer',
        date: getTimeAgo(app.appliedAt),
        icon: FiFileText
      })));

      const hired = applications.filter(a => a.status === 'hired' || a.status === 'accepted');
      setUpcomingJobs(hired.slice(0, 2).map(app => ({
        id: app._id,
        title: app.job?.title || 'Job',
        company: app.job?.employer?.companyName || 'Employer',
        location: app.job?.location?.city || 'Kerala',
        date: 'Scheduled',
        payment: formatSalary(app.job?.salary)
      })));
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
      setStats({ activeApplications: 0, completedJobs: 0, totalApplications: 0, averageRating: 0, pendingHireRequests: 0, activeHires: 0 });
      setRecentActivities([]);
    } finally {
      setLoading(false);
    }
  };

  const getTimeAgo = (dateString) => {
    if (!dateString) return 'Recently';
    const diffHours = Math.floor((new Date() - new Date(dateString)) / (1000 * 60 * 60));
    if (diffHours < 1) return 'Just now';
    if (diffHours < 24) return `${diffHours} hours ago`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays === 1) return 'Yesterday';
    return `${diffDays} days ago`;
  };

  const formatSalary = (salary) => {
    if (!salary) return 'Negotiable';
    if (salary.min && salary.max) return `₹${salary.min.toLocaleString()} – ₹${salary.max.toLocaleString()}`;
    if (salary.amount) return `₹${salary.amount.toLocaleString()}`;
    return 'Negotiable';
  };

  const statCards = [
    { title: 'Pending Applications', value: stats.activeApplications, icon: FiFileText, color: 'text-primary-700', bgColor: 'bg-primary-50', link: '/dashboard/worker/applications' },
    { title: 'Hired / Completed', value: stats.completedJobs, icon: FiBriefcase, color: 'text-emerald-700', bgColor: 'bg-emerald-50', link: '/dashboard/worker/hirings' },
    { title: 'Total Applied', value: stats.totalApplications, icon: FiTrendingUp, color: 'text-secondary-700', bgColor: 'bg-secondary-50', link: '/dashboard/worker/applications' },
    { title: 'Average Rating', value: stats.averageRating.toFixed(1), icon: FiStar, color: 'text-amber-700', bgColor: 'bg-amber-50', link: '/dashboard/worker/reviews' },
  ];

  if (loading) {
    return <LoadingSpinner text="Loading your workspace..." />;
  }

  return (
    <div className="space-y-6">
      {/* Crisp Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-stone-200">
        <div>
          <h1 className="text-2xl font-heading font-bold text-stone-900">Welcome back, {user?.name}</h1>
          <p className="text-sm text-stone-600 mt-0.5">Track your active applications, scheduled jobs, and credentials.</p>
        </div>
        <Link to="/jobs" className="btn btn-primary btn-sm self-start sm:self-auto">
          Browse Open Jobs <FiArrowRight className="w-4 h-4" aria-hidden="true" />
        </Link>
      </div>

      {stats.pendingHireRequests > 0 && (
        <div className="card border-primary-200 bg-primary-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3" role="status">
          <div className="flex items-center gap-3">
            <FiUserCheck className="w-6 h-6 text-primary-700" aria-hidden="true" />
            <div>
              <h2 className="font-semibold text-stone-900">{stats.pendingHireRequests} pending hire request{stats.pendingHireRequests === 1 ? '' : 's'}</h2>
              <p className="text-sm text-stone-600">Review and respond before work can begin.</p>
            </div>
          </div>
          <Link to="/dashboard/worker/hirings" className="btn btn-primary btn-sm">Review hirings</Link>
        </div>
      )}

      {stats.activeHires > 0 && (
        <Link to="/dashboard/worker/hirings" className="card border-emerald-200 bg-emerald-50 flex items-center justify-between gap-3 hover:border-emerald-300">
          <div className="flex items-center gap-3">
            <FiBriefcase className="w-5 h-5 text-emerald-700" aria-hidden="true" />
            <div>
              <h2 className="font-semibold text-stone-900">{stats.activeHires} active hire{stats.activeHires === 1 ? '' : 's'}</h2>
              <p className="text-sm text-stone-600">Open My Hirings to manage employer contact and location-sharing consent.</p>
            </div>
          </div>
          <FiArrowRight className="w-5 h-5 text-emerald-700" aria-hidden="true" />
        </Link>
      )}

      <Link to="/dashboard/worker/certificates" className={`card flex flex-col gap-3 border sm:flex-row sm:items-center sm:justify-between ${certificateSummary.issues ? 'border-rose-200 bg-rose-50' : certificateSummary.verified ? 'border-emerald-200 bg-emerald-50' : 'border-amber-200 bg-amber-50'}`}>
        <div className="flex items-center gap-3">
          <FiAward className={`h-6 w-6 ${certificateSummary.issues ? 'text-rose-700' : certificateSummary.verified ? 'text-emerald-700' : 'text-amber-700'}`} aria-hidden="true" />
          <div>
            <h2 className="font-semibold text-stone-900">
              {certificateSummary.total === 0
                ? 'Upload your first certificate'
                : certificateSummary.issues > 0
                  ? 'Certificate action needed'
                  : certificateSummary.verified
                    ? 'Your profile is certificate verified'
                    : `${certificateSummary.pending} certificate${certificateSummary.pending === 1 ? '' : 's'} pending review`}
            </h2>
            <p className="text-sm text-stone-600">
              {certificateSummary.total === 0
                ? 'Verified certificates help you qualify for more jobs.'
                : certificateSummary.issues > 0
                  ? `${certificateSummary.issues} rejected or expired certificate${certificateSummary.issues === 1 ? '' : 's'} need attention.`
                  : certificateSummary.verified
                    ? 'Employers can verify your approved certificates in the public registry.'
                    : 'The admin desk will notify you when review is complete.'}
            </p>
          </div>
        </div>
        <span className="btn btn-outline btn-sm bg-white">Open certificates</span>
      </Link>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((stat) => {
          const Icon = stat.icon;
          return (
            <Link key={stat.title} to={stat.link} className="card hover:border-stone-300 p-5 block">
              <div className={`w-9 h-9 rounded-lg ${stat.bgColor} flex items-center justify-center mb-3`}>
                <Icon className={`w-4 h-4 ${stat.color}`} aria-hidden="true" />
              </div>
              <div className="text-2xl font-bold tabular-nums text-stone-900">{stat.value}</div>
              <div className="text-xs sm:text-sm text-stone-600 mt-0.5">{stat.title}</div>
            </Link>
          );
        })}
      </div>

      {/* Upcoming Work & Recent Activity */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="card flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-heading font-bold text-stone-900">Scheduled &amp; Active Jobs</h2>
            <Link to="/dashboard/worker/jobs" className="text-primary-800 hover:underline text-xs font-semibold">View all</Link>
          </div>
          <div className="space-y-3 flex-1 flex flex-col justify-center">
            {upcomingJobs.length === 0 ? (
              <div className="text-center py-8 px-4 bg-stone-50 rounded-lg border border-dashed border-stone-200">
                <FiCalendar className="w-7 h-7 text-stone-400 mx-auto mb-2" aria-hidden="true" />
                <p className="text-sm font-medium text-stone-700">No upcoming jobs yet</p>
                <p className="text-xs text-stone-500 mt-0.5">Accepted applications appear here once scheduled.</p>
              </div>
            ) : (
              upcomingJobs.map((job) => (
                <div key={job.id} className="p-4 border border-stone-200 rounded-lg hover:border-stone-300">
                  <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-2 mb-2">
                    <div>
                      <h3 className="font-semibold text-sm text-stone-900">{job.title}</h3>
                      <p className="text-xs text-stone-600">{job.company}</p>
                    </div>
                    <span className="badge badge-success w-fit tabular-nums">{job.payment}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-stone-500">
                    <span className="flex items-center gap-1"><FiMapPin className="w-3.5 h-3.5" aria-hidden="true" />{job.location}</span>
                    <span className="flex items-center gap-1"><FiCalendar className="w-3.5 h-3.5" aria-hidden="true" />{job.date}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="card flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-heading font-bold text-stone-900">Recent Applications</h2>
            <Link to="/dashboard/worker/applications" className="text-primary-800 hover:underline text-xs font-semibold">View all</Link>
          </div>
          <div className="space-y-2.5 flex-1 flex flex-col justify-center">
            {recentActivities.length === 0 ? (
              <div className="text-center py-8 px-4 bg-stone-50 rounded-lg border border-dashed border-stone-200">
                <FiFileText className="w-7 h-7 text-stone-400 mx-auto mb-2" aria-hidden="true" />
                <p className="text-sm font-medium text-stone-700">No recent activity</p>
                <p className="text-xs text-stone-500 mt-0.5">Jobs you apply for will show here.</p>
              </div>
            ) : (
              recentActivities.map((activity) => {
                const Icon = activity.icon;
                return (
                  <div key={activity.id} className="flex items-start gap-3 p-3 rounded-lg bg-stone-50 border border-stone-200/70">
                    <div className="p-2 bg-white rounded-md border border-stone-200 shrink-0"><Icon className="w-4 h-4 text-primary-700" aria-hidden="true" /></div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-stone-900 text-sm truncate">{activity.title}</p>
                      <p className="text-xs text-stone-500 truncate">{activity.company} · {activity.date}</p>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Role Suggestions & Quick Shortcuts */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 card">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-heading font-bold text-stone-900">Role Suggestions for Your Trade</h2>
              <p className="text-xs text-stone-600 mt-0.5">Find opening types suited to your listed skills and district.</p>
            </div>
            <AIJobMatcher
              workerId={user?._id}
              onMatchesFound={(matches) => setAiRecommendations(matches)}
            />
          </div>

          {aiRecommendations.length > 0 && (
            <div className="space-y-2.5 pt-2 border-t border-stone-200">
              {aiRecommendations.slice(0, 3).map((rec, idx) => (
                <div key={idx} className="p-3.5 rounded-lg bg-stone-50 border border-stone-200">
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <h3 className="font-semibold text-sm text-stone-900">{rec.jobType}</h3>
                    <span className="badge badge-success tabular-nums shrink-0">{rec.skillMatch}% match</span>
                  </div>
                  <p className="text-xs text-stone-600 mb-2">{rec.reasoning}</p>
                  <div className="flex flex-wrap gap-2 text-xs text-stone-700">
                    <span className="px-2 py-0.5 bg-white border border-stone-200 rounded">{rec.marketDemand} demand</span>
                    <span className="px-2 py-0.5 bg-white border border-stone-200 rounded tabular-nums">{rec.estimatedSalary}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 card">
          <h2 className="text-base font-heading font-bold text-stone-900 mb-4">Quick Links</h2>
          <div className="grid grid-cols-2 gap-3">
            <Link to="/dashboard/worker/profile" className="p-3.5 border border-stone-200 rounded-lg hover:border-stone-400 hover:bg-stone-50 transition-colors text-left">
              <FiFileText className="w-5 h-5 mb-2 text-primary-700" aria-hidden="true" />
              <span className="text-xs font-semibold text-stone-900 block">Edit Profile &amp; Skills</span>
            </Link>
            <Link to="/dashboard/worker/certificates" className="p-3.5 border border-stone-200 rounded-lg hover:border-stone-400 hover:bg-stone-50 transition-colors text-left">
              <FiAward className="w-5 h-5 mb-2 text-primary-700" aria-hidden="true" />
              <span className="text-xs font-semibold text-stone-900 block">Upload Certificate</span>
            </Link>
            <Link to="/jobs" className="p-3.5 border border-stone-200 rounded-lg hover:border-stone-400 hover:bg-stone-50 transition-colors text-left">
              <FiBriefcase className="w-5 h-5 mb-2 text-primary-700" aria-hidden="true" />
              <span className="text-xs font-semibold text-stone-900 block">Browse Open Jobs</span>
            </Link>
            <Link to="/dashboard/worker/messages" className="p-3.5 border border-stone-200 rounded-lg hover:border-stone-400 hover:bg-stone-50 transition-colors text-left">
              <FiTrendingUp className="w-5 h-5 mb-2 text-primary-700" aria-hidden="true" />
              <span className="text-xs font-semibold text-stone-900 block">Messages</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default WorkerDashboard;
