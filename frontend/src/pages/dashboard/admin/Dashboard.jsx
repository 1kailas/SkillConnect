import { useState, useEffect } from 'react';
import { FiUsers, FiBriefcase, FiAward, FiStar, FiShield, FiTrendingUp } from 'react-icons/fi';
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
        <StatCard
          icon={FiUsers}
          label="Total Registered Users"
          value={stats?.users?.total || 0}
          color="primary"
          trend={{ type: 'up', value: stats?.users?.recent || 0 }}
        />
        <StatCard
          icon={FiBriefcase}
          label="Active Job Postings"
          value={stats?.jobs?.active || 0}
          color="success"
        />
        <StatCard
          icon={FiShield}
          label="Pending Certifications"
          value={stats?.certificates?.pending || 0}
          color="warning"
        />
        <StatCard
          icon={FiStar}
          label="Total Platform Reviews"
          value={stats?.reviews?.total || 0}
          color="secondary"
        />
      </div>

      {/* Detailed Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* User Breakdown */}
        <div className="card">
          <h2 className="text-lg font-heading font-bold text-slate-900 mb-4 flex items-center justify-between">
            <span>User Distribution</span>
            <Link to="/dashboard/admin/users" className="text-sm font-normal text-primary-600 hover:underline">
              View All Users →
            </Link>
          </h2>
          <div className="space-y-4">
            <div className="flex items-center justify-between p-3 bg-slate-50 rounded-xl">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-primary-100 text-primary-700 flex items-center justify-center font-bold">
                  👷
                </div>
                <div>
                  <div className="font-semibold text-slate-900">Skilled Workers</div>
                  <div className="text-xs text-slate-500">Electricians, Plumbers, Carpenters</div>
                </div>
              </div>
              <span className="text-xl font-bold text-slate-800">{stats?.users?.workers || 0}</span>
            </div>

            <div className="flex items-center justify-between p-3 bg-slate-50 rounded-xl">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
                  🏢
                </div>
                <div>
                  <div className="font-semibold text-slate-900">Employers & Contractors</div>
                  <div className="text-xs text-slate-500">Builders, Companies, Homeowners</div>
                </div>
              </div>
              <span className="text-xl font-bold text-slate-800">{stats?.users?.employers || 0}</span>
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
          <div className="p-5 bg-gradient-to-br from-amber-50 to-orange-50 border border-amber-200 rounded-2xl">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-xl bg-amber-500 text-white flex items-center justify-center text-xl shadow-md shadow-amber-300">
                <FiAward />
              </div>
              <div>
                <h3 className="font-bold text-slate-900">
                  {stats?.certificates?.pending || 0} Certificate(s) Awaiting Review
                </h3>
                <p className="text-sm text-slate-600 mt-1">
                  Worker credentials from Kerala State Electrical Inspectorate, ANERT, and ITI vocational boards need verification.
                </p>
                <div className="mt-4">
                  <Link
                    to="/dashboard/admin/certificates"
                    className="btn btn-sm btn-primary bg-amber-600 hover:bg-amber-700 border-none"
                  >
                    Open Verification Desk
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
