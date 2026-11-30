import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { FiUser, FiMail, FiPhone, FiShield, FiSettings, FiSave, FiUsers, FiAward, FiInbox } from 'react-icons/fi';
import toast from 'react-hot-toast';
import useAuthStore from '../../../store/authStore';

const AdminProfile = () => {
  const { user, updateProfile } = useAuthStore();
  const [form, setForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setForm({
        name: user.name || '',
        phone: user.phone || '',
      });
    }
  }, [user]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error('Name is required');
      return;
    }
    try {
      setSaving(true);
      await updateProfile({
        name: form.name.trim(),
        phone: form.phone.trim(),
      });
    } catch (_error) {
      // Handled by authStore toast
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-heading font-bold text-slate-900">Administrator Profile</h1>
          <p className="text-slate-600 mt-1">Manage your administrator account details and quick governance links</p>
        </div>
        <Link to="/dashboard/admin/settings" className="btn btn-outline w-full sm:w-auto">
          <FiSettings /> System &amp; Password Settings
        </Link>
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        <div className="card text-center">
          <img
            src={user?.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(user?.name || 'Admin')}&background=4f46e5&color=fff`}
            alt={user?.name}
            className="w-24 h-24 rounded-full object-cover mx-auto mb-4 ring-4 ring-primary-50 shadow-md"
          />
          <h2 className="text-xl font-heading font-bold text-slate-900">{user?.name || 'Admin User'}</h2>
          <p className="text-sm text-primary-600 font-semibold uppercase tracking-wider mt-1">{user?.role || 'admin'}</p>
          <div className="mt-4 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold">
            <FiShield className="w-3.5 h-3.5" /> Active RBAC Session
          </div>
          <div className="mt-6 pt-5 border-t border-slate-100 text-left space-y-2 text-xs text-slate-500">
            <div className="flex justify-between">
              <span>Account Status</span>
              <span className="font-semibold text-emerald-600">Active</span>
            </div>
            <div className="flex justify-between">
              <span>Member Since</span>
              <span className="font-semibold text-slate-700">
                {user?.createdAt ? new Date(user.createdAt).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }) : 'Platform Core'}
              </span>
            </div>
          </div>
        </div>

        <div className="card md:col-span-2">
          <h3 className="text-lg font-heading font-bold text-slate-900 mb-5">Account Details</h3>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="label">Full Name</label>
              <div className="relative">
                <FiUser className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm(prev => ({ ...prev, name: e.target.value }))}
                  className="input pl-10"
                  required
                />
              </div>
            </div>

            <div>
              <label className="label">Email Address (Read-only)</label>
              <div className="relative">
                <FiMail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  value={user?.email || ''}
                  disabled
                  className="input pl-10 bg-slate-50 text-slate-500 cursor-not-allowed"
                />
              </div>
            </div>

            <div>
              <label className="label">Phone Number</label>
              <div className="relative">
                <FiPhone className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm(prev => ({ ...prev, phone: e.target.value }))}
                  className="input pl-10"
                  placeholder="10-digit phone number"
                />
              </div>
            </div>

            <div className="pt-2">
              <button type="submit" disabled={saving} className="btn btn-primary">
                <FiSave /> {saving ? 'Saving...' : 'Save Profile'}
              </button>
            </div>
          </form>
        </div>
      </div>

      <div className="card">
        <h3 className="text-lg font-heading font-bold text-slate-900 mb-4">Quick Governance Shortcuts</h3>
        <div className="grid sm:grid-cols-3 gap-4">
          <Link to="/dashboard/admin/users" className="p-4 rounded-xl border border-slate-200 hover:border-primary-300 hover:bg-primary-50/40 transition flex items-center gap-3">
            <FiUsers className="w-5 h-5 text-primary-600 shrink-0" />
            <span className="font-semibold text-sm text-slate-800">User Management</span>
          </Link>
          <Link to="/dashboard/admin/certificates" className="p-4 rounded-xl border border-slate-200 hover:border-primary-300 hover:bg-primary-50/40 transition flex items-center gap-3">
            <FiAward className="w-5 h-5 text-amber-600 shrink-0" />
            <span className="font-semibold text-sm text-slate-800">Certificate Queue</span>
          </Link>
          <Link to="/dashboard/admin/inquiries" className="p-4 rounded-xl border border-slate-200 hover:border-primary-300 hover:bg-primary-50/40 transition flex items-center gap-3">
            <FiInbox className="w-5 h-5 text-emerald-600 shrink-0" />
            <span className="font-semibold text-sm text-slate-800">Contact Inbox</span>
          </Link>
        </div>
      </div>
    </div>
  );
};

export default AdminProfile;
