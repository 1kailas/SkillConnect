import { useState, useEffect } from 'react';
import { FiUsers, FiBriefcase, FiAward, FiStar, FiShield, FiTool } from 'react-icons/fi';
import { Link } from 'react-router-dom';
import api from '../../../lib/axios';
import StatCard from '../../../components/StatCard';
import LoadingSpinner from '../../../components/LoadingSpinner';

const AdminDashboard = () => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      setLoading(true);
      const { data } = await api.get('/admin/stats');
      setStats(data.data);
    } catch (err) {
      console.error('Failed to load admin stats:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <LoadingSpinner text="Loading platform analytics..." />;
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl md:text-3xl font-heading font-bold text-slate-900">
          Platform Administration & Analytics
        </h1>
        <p className="text-slate-600 mt-1">
          Monitor users, job postings, and vocational verifications across Kerala.
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <Link to="/dashboard/admin/users" className="block">
          <StatCard
            icon={FiUsers}
            label={`Registered Users (${stats?.users?.recent || 0} recent)`}
            value={stats?.users?.total || 0}
            color="primary"
          />
        </Link>
        <Link to="/dashboard/admin/jobs" className="block">
          <StatCard
            icon={FiBriefcase}
            label="Active Job Postings"
            value={stats?.jobs?.active || 0}
            color="success"
          />
        </Link>
        <Link to="/dashboard/admin/certificates" className="block">
          <StatCard
            icon={FiShield}
            label="Pending Certifications"
            value={stats?.certificates?.pending || 0}
            color="warning"
          />
        </Link>
        <Link to="/dashboard/admin/reviews" className="block">
          <StatCard
            icon={FiStar}
            label="Total Platform Reviews"
            value={stats?.reviews?.total || 0}
            color="secondary"
          />
        </Link>
      </div>

      {/* Detailed Overview Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* User Breakdown */}
        <div className="card">
          <h2 className="text-lg font-heading font-bold text-slate-900 mb-4 flex items-center justify-between">
            <span>User Distribution</span>
            <Link to="/dashboard/admin/users" className="text-sm font-normal text-primary-600 hover:underline">
              View All Users →
            </Link>
          </h2>
          <div className="space-y-4">
            <div className="flex items-center justify-between p-3.5 bg-slate-50 rounded-xl border border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-primary-100 text-primary-700 flex items-center justify-center">
                  <FiTool className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <div className="font-semibold text-slate-900">Skilled Workers</div>
                  <div className="text-xs text-slate-500">Electricians, Plumbers, Carpenters</div>
                </div>
              </div>
              <span className="text-xl font-bold tabular-nums text-slate-900">{stats?.users?.workers || 0}</span>
            </div>

            <div className="flex items-center justify-between p-3.5 bg-slate-50 rounded-xl border border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-secondary-100 text-secondary-700 flex items-center justify-center">
                  <FiBriefcase className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <div className="font-semibold text-slate-900">Employers &amp; Contractors</div>
                  <div className="text-xs text-slate-500">Builders, Companies, Homeowners</div>
                </div>
              </div>
              <span className="text-xl font-bold tabular-nums text-slate-900">{stats?.users?.employers || 0}</span>
            </div>
          </div>
        </div>

        {/* Verification Hub */}
        <div className="card">
          <h2 className="text-lg font-heading font-bold text-slate-900 mb-4 flex items-center justify-between">
            <span>Verification Queue</span>
            <Link to="/dashboard/admin/certificates" className="text-sm font-normal text-primary-600 hover:underline">
              Review Queue →
            </Link>
          </h2>
          <div className="p-5 bg-stone-50 border border-stone-200 rounded-xl">
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                <FiAward className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="font-bold text-stone-900 text-sm sm:text-base">
                  {stats?.certificates?.pending || 0} Certificate(s) Awaiting Review
                </h3>
                <p className="text-sm text-stone-600 mt-1">
                  Submitted trade credentials from Kerala Electrical Inspectorate, ANERT, and ITI vocational boards await review.
                </p>
                <div className="mt-3 flex flex-wrap gap-2 text-xs font-medium text-stone-700">
                  <span className="rounded-full bg-white px-2 py-1">Verified: {stats?.certificates?.verified || 0}</span>
                  <span className="rounded-full bg-white px-2 py-1">Rejected: {stats?.certificates?.rejected || 0}</span>
                  <span className="rounded-full bg-white px-2 py-1">Expired: {stats?.certificates?.expired || 0}</span>
                </div>
                <div className="mt-4">
                  <Link
                    to="/dashboard/admin/certificates"
                    className="btn btn-primary btn-sm"
                  >
                    Open Verification Desk
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Hiring Oversight */}
        <div className="card">
          <h2 className="text-lg font-heading font-bold text-slate-900 mb-4 flex items-center justify-between">
            <span>Hiring Activity</span>
            <Link to="/dashboard/admin/hirings" className="text-sm font-normal text-primary-600 hover:underline">
              Oversight →
            </Link>
          </h2>
          <div className="space-y-3">
            <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 p-3.5"><span className="text-sm text-slate-600">Total hirings</span><strong className="tabular-nums text-slate-900">{stats?.hirings?.total || 0}</strong></div>
            <div className="flex items-center justify-between rounded-xl border border-emerald-100 bg-emerald-50 p-3.5"><span className="text-sm text-emerald-700">Active</span><strong className="tabular-nums text-emerald-800">{stats?.hirings?.active || 0}</strong></div>
            <div className="flex items-center justify-between rounded-xl border border-primary-100 bg-primary-50 p-3.5"><span className="text-sm text-primary-700">Completed</span><strong className="tabular-nums text-primary-800">{stats?.hirings?.completed || 0}</strong></div>
            <Link to="/dashboard/admin/hirings" className="btn btn-outline btn-sm w-full">Open Hirings Oversight</Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
