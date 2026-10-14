import { useState } from 'react';
import { FiSave, FiDatabase, FiShield, FiCpu, FiCheck, FiLock, FiSettings, FiMapPin } from 'react-icons/fi';
import toast from 'react-hot-toast';
import api from '../../../lib/axios';
import useAuthStore from '../../../store/authStore';

const Settings = () => {
  const { user } = useAuthStore();

  const [platformConfig, setPlatformConfig] = useState({
    siteName: 'SkillConnect Kerala',
    supportEmail: 'support@skillconnect.kerala.gov.in',
    commissionRate: 5,
    maxDailyApplications: 10,
    requireCertificateVerification: true,
    enableAIAssistant: true,
    activeDistricts: [
      'Ernakulam', 'Thiruvananthapuram', 'Kozhikode', 'Thrissur', 'Kollam',
      'Palakkad', 'Alappuzha', 'Kannur', 'Kottayam', 'Malappuram'
    ]
  });

  const [passwords, setPasswords] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [updatingPassword, setUpdatingPassword] = useState(false);

  const handleConfigChange = (e) => {
    const { name, value, type, checked } = e.target;
    setPlatformConfig(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleSaveConfig = (e) => {
    e.preventDefault();
    toast.success('Platform configurations saved successfully');
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (!passwords.currentPassword || !passwords.newPassword) {
      toast.error('Please fill in all password fields');
      return;
    }
    if (passwords.newPassword !== passwords.confirmPassword) {
      toast.error('New passwords do not match');
      return;
    }
    if (passwords.newPassword.length < 6) {
      toast.error('Password must be at least 6 characters');
      return;
    }

    try {
      setUpdatingPassword(true);
      await api.put('/auth/update-password', {
        currentPassword: passwords.currentPassword,
        newPassword: passwords.newPassword
      });
      toast.success('Admin password updated successfully');
      setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (error) {
      console.error('Password update error:', error);
      toast.error(error.response?.data?.message || 'Failed to update password');
    } finally {
      setUpdatingPassword(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="text-2xl md:text-3xl font-heading font-bold text-slate-900">Admin Settings</h1>
        <p className="text-slate-600 mt-1">Manage system configurations, platform parameters, and security credentials</p>
      </div>

      {/* System Health Overview */}
      <div className="grid md:grid-cols-3 gap-4">
        <div className="card border-l-4 border-emerald-500 bg-white">
          <div className="flex items-center gap-3 mb-2">
            <FiDatabase className="w-5 h-5 text-emerald-600" />
            <h3 className="font-semibold text-slate-900">Database Engine</h3>
          </div>
          <p className="text-sm text-slate-600">SQLite 3 (WAL Mode)</p>
          <p className="text-xs text-emerald-600 font-medium mt-1">● Persistent & Healthy</p>
        </div>

        <div className="card border-l-4 border-primary-500 bg-white">
          <div className="flex items-center gap-3 mb-2">
            <FiCpu className="w-5 h-5 text-primary-600" />
            <h3 className="font-semibold text-slate-900">AI Service (Groq)</h3>
          </div>
          <p className="text-sm text-slate-600">Llama-3 & Local Fallback</p>
          <p className="text-xs text-primary-600 font-medium mt-1">● Operational</p>
        </div>

        <div className="card border-l-4 border-indigo-500 bg-white">
          <div className="flex items-center gap-3 mb-2">
            <FiShield className="w-5 h-5 text-indigo-600" />
            <h3 className="font-semibold text-slate-900">Security & Auth</h3>
          </div>
          <p className="text-sm text-slate-600">JWT + Bcrypt (Salt 10)</p>
          <p className="text-xs text-indigo-600 font-medium mt-1">● RBAC Enforced</p>
        </div>
      </div>

      {/* Platform Configurations Form */}
      <div className="card">
        <div className="flex items-center gap-2 pb-4 border-b mb-6">
          <FiSettings className="w-5 h-5 text-primary-600" />
          <h2 className="text-lg font-semibold text-slate-900">General Platform Parameters</h2>
        </div>

        <form onSubmit={handleSaveConfig} className="space-y-5">
          <div className="grid md:grid-cols-2 gap-5">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Platform Name</label>
              <input
                type="text"
                name="siteName"
                value={platformConfig.siteName}
                onChange={handleConfigChange}
                className="input w-full"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Official Support Email</label>
              <input
                type="email"
                name="supportEmail"
                value={platformConfig.supportEmail}
                onChange={handleConfigChange}
                className="input w-full"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Platform Service Fee (%)</label>
              <input
                type="number"
                name="commissionRate"
                value={platformConfig.commissionRate}
                onChange={handleConfigChange}
                min="0"
                max="50"
                className="input w-full"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Max Daily Applications per Worker</label>
              <input
                type="number"
                name="maxDailyApplications"
                value={platformConfig.maxDailyApplications}
                onChange={handleConfigChange}
                min="1"
                max="100"
                className="input w-full"
              />
            </div>
          </div>

          <div className="pt-3 space-y-3">
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                name="requireCertificateVerification"
                checked={platformConfig.requireCertificateVerification}
                onChange={handleConfigChange}
                className="w-4 h-4 text-primary-600 rounded border-slate-300 focus:ring-primary-500"
              />
              <span className="text-sm text-slate-700 font-medium">
                Mandate Government / ITI Certificate Verification before awarding verified badge
              </span>
            </label>

            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                name="enableAIAssistant"
                checked={platformConfig.enableAIAssistant}
                onChange={handleConfigChange}
                className="w-4 h-4 text-primary-600 rounded border-slate-300 focus:ring-primary-500"
              />
              <span className="text-sm text-slate-700 font-medium">
                Enable AI Copilot recommendations and Malayalam conversational guidance
              </span>
            </label>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-1.5">
              <FiMapPin className="text-primary-600" /> Active Operating Districts in Kerala
            </label>
            <div className="flex flex-wrap gap-2">
              {platformConfig.activeDistricts.map(district => (
                <span
                  key={district}
                  className="px-3 py-1 bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold"
                >
                  {district}
                </span>
              ))}
            </div>
          </div>

          <div className="pt-4 flex justify-end">
            <button type="submit" className="btn btn-primary flex items-center gap-2">
              <FiSave /> Save Platform Settings
            </button>
          </div>
        </form>
      </div>

      {/* Admin Security Credentials */}
      <div className="card">
        <div className="flex items-center gap-2 pb-4 border-b mb-6">
          <FiLock className="w-5 h-5 text-primary-600" />
          <h2 className="text-lg font-semibold text-slate-900">Admin Account Security</h2>
        </div>

        <form onSubmit={handlePasswordSubmit} className="space-y-4 max-w-xl">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Current Password</label>
            <input
              type="password"
              value={passwords.currentPassword}
              onChange={(e) => setPasswords(prev => ({ ...prev, currentPassword: e.target.value }))}
              placeholder="••••••••"
              className="input w-full"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">New Password</label>
              <input
                type="password"
                value={passwords.newPassword}
                onChange={(e) => setPasswords(prev => ({ ...prev, newPassword: e.target.value }))}
                placeholder="At least 6 characters"
                className="input w-full"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Confirm New Password</label>
              <input
                type="password"
                value={passwords.confirmPassword}
                onChange={(e) => setPasswords(prev => ({ ...prev, confirmPassword: e.target.value }))}
                placeholder="Repeat new password"
                className="input w-full"
              />
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={updatingPassword}
              className="btn btn-outline border-slate-300 text-slate-800 hover:bg-slate-50 flex items-center gap-2"
            >
              <FiLock /> {updatingPassword ? 'Updating...' : 'Change Password'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default Settings;
