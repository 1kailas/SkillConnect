import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiUser, FiLock, FiBell, FiShield, FiTrash2, FiSave } from 'react-icons/fi';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import api from '../../../lib/axios';
import useAuthStore from '../../../store/authStore';
import ConfirmModal from '../../../components/ConfirmModal';

const Settings = () => {
  const { user, setUser, logout } = useAuthStore();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('account');
  const [accountForm, setAccountForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    language: user?.language || 'English',
    timeZone: user?.timeZone || 'IST (UTC +5:30)',
    available: user?.availability?.status !== 'busy'
  });
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [savingAccount, setSavingAccount] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [savingPreferences, setSavingPreferences] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);

  const [notifications, setNotifications] = useState({
    emailJobAlerts: true,
    emailMessages: true,
    emailApplications: true,
    pushJobAlerts: false,
    pushMessages: true,
    smsImportant: true,
  });

  const [privacy, setPrivacy] = useState({
    profileVisible: true,
    showPhone: false,
    showLocation: true,
  });

  useEffect(() => {
    if (user) {
      setAccountForm(prev => ({
        ...prev,
        name: user.name || prev.name,
        email: user.email || prev.email,
        phone: user.phone || prev.phone,
        language: user.language || prev.language,
        timeZone: user.timeZone || prev.timeZone,
        available: user.availability?.status !== 'busy'
      }));
      if (user.preferences?.notifications) {
        setNotifications(prev => ({ ...prev, ...user.preferences.notifications }));
      }
      if (user.preferences?.privacy) {
        setPrivacy(prev => ({ ...prev, ...user.preferences.privacy }));
      }
    }
  }, [user]);

  const tabs = [
    { id: 'account', label: 'Account', icon: FiUser },
    { id: 'password', label: 'Password', icon: FiLock },
    { id: 'notifications', label: 'Notifications', icon: FiBell },
    { id: 'privacy', label: 'Privacy & Security', icon: FiShield },
  ];

  const handleSaveAccount = async (e) => {
    e.preventDefault();
    try {
      setSavingAccount(true);
      const { data } = await api.put('/auth/update-profile', {
        name: accountForm.name,
        phone: accountForm.phone,
        language: accountForm.language,
        timeZone: accountForm.timeZone,
        availability: accountForm.available ? 'available' : 'busy'
      });
      if (data.data) {
        setUser(data.data);
      }
      toast.success('Account profile updated successfully!');
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || 'Failed to update account settings');
    } finally {
      setSavingAccount(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (!passwordForm.currentPassword || !passwordForm.newPassword) {
      toast.error('Please fill in both current and new passwords');
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      toast.error('New passwords do not match');
      return;
    }
    if (passwordForm.newPassword.length < 6) {
      toast.error('New password must be at least 6 characters');
      return;
    }

    try {
      setSavingPassword(true);
      await api.put('/auth/update-password', {
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword
      });
      toast.success('Password changed successfully!');
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || 'Failed to update password');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleSaveNotifications = async () => {
    try {
      setSavingPreferences(true);
      const { data } = await api.put('/auth/update-profile', {
        preferences: { notifications, privacy }
      });
      if (data.data) setUser(data.data);
      toast.success('Notification preferences saved!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save notification preferences');
    } finally {
      setSavingPreferences(false);
    }
  };

  const handleSavePrivacy = async (nextPrivacy) => {
    setPrivacy(nextPrivacy);
    try {
      const { data } = await api.put('/auth/update-profile', {
        preferences: { notifications, privacy: nextPrivacy }
      });
      if (data.data) setUser(data.data);
      toast.success('Privacy settings updated');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update privacy settings');
    }
  };

  const handleDeleteAccount = async () => {
    try {
      setDeletingAccount(true);
      await api.delete('/workers/profile');
      setShowDeleteConfirm(false);
      logout();
      navigate('/');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to deactivate account');
    } finally {
      setDeletingAccount(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-heading font-bold text-slate-900">Settings</h1>
        <p className="text-slate-600 mt-1">Manage your account preferences and security</p>
      </div>

      <div className="grid md:grid-cols-4 gap-6">
        <div className="card md:col-span-1 h-fit">
          <nav className="space-y-1">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition ${
                    activeTab === tab.id
                      ? 'bg-primary-50 text-primary-700 font-medium'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="md:col-span-3">
          {activeTab === 'account' && (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="card">
              <h2 className="text-xl font-semibold text-slate-900 mb-4">Account Information</h2>
              <form onSubmit={handleSaveAccount} className="space-y-4">
                <div>
                  <label className="label">Full Name</label>
                  <input 
                    type="text" 
                    className="input" 
                    value={accountForm.name} 
                    onChange={(e) => setAccountForm({ ...accountForm, name: e.target.value })} 
                    required 
                  />
                </div>
                <div>
                  <label className="label">Email Address (Read-only)</label>
                  <input 
                    type="email" 
                    className="input bg-slate-50 text-slate-500 cursor-not-allowed" 
                    value={accountForm.email} 
                    disabled 
                  />
                </div>
                <div>
                  <label className="label">Phone Number</label>
                  <input 
                    type="tel" 
                    className="input" 
                    value={accountForm.phone} 
                    onChange={(e) => setAccountForm({ ...accountForm, phone: e.target.value })} 
                    placeholder="10-digit mobile number"
                    required 
                  />
                </div>
                <div>
                  <label className="label">Language</label>
                  <select 
                    className="input"
                    value={accountForm.language}
                    onChange={(e) => setAccountForm({ ...accountForm, language: e.target.value })}
                  >
                    <option>English</option>
                    <option>Hindi</option>
                    <option>Malayalam</option>
                    <option>Tamil</option>
                  </select>
                </div>
                <div>
                  <label className="label">Time Zone</label>
                  <select 
                    className="input"
                    value={accountForm.timeZone}
                    onChange={(e) => setAccountForm({ ...accountForm, timeZone: e.target.value })}
                  >
                    <option>IST (UTC +5:30)</option>
                    <option>GMT (UTC +0:00)</option>
                  </select>
                </div>
                <div className="flex items-center gap-2">
                  <input 
                    type="checkbox" 
                    id="available" 
                    className="w-4 h-4 text-primary-600 rounded" 
                    checked={accountForm.available}
                    onChange={(e) => setAccountForm({ ...accountForm, available: e.target.checked })}
                  />
                  <label htmlFor="available" className="text-sm text-slate-700">I am currently available for work in Kerala</label>
                </div>
                <button type="submit" disabled={savingAccount} className="btn btn-primary">
                  <FiSave /> {savingAccount ? 'Saving...' : 'Save Changes'}
                </button>
              </form>
            </motion.div>
          )}

          {activeTab === 'password' && (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="card">
              <h2 className="text-xl font-semibold text-slate-900 mb-4">Change Password</h2>
              <form onSubmit={handleChangePassword} className="space-y-4">
                <div>
                  <label className="label">Current Password</label>
                  <input 
                    type="password" 
                    className="input" 
                    value={passwordForm.currentPassword}
                    onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })}
                    required 
                  />
                </div>
                <div>
                  <label className="label">New Password</label>
                  <input 
                    type="password" 
                    className="input" 
                    value={passwordForm.newPassword}
                    onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                    required 
                  />
                </div>
                <div>
                  <label className="label">Confirm New Password</label>
                  <input 
                    type="password" 
                    className="input" 
                    value={passwordForm.confirmPassword}
                    onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
                    required 
                  />
                </div>
                <div className="bg-primary-50 border border-primary-200 rounded-lg p-4">
                  <h3 className="font-medium text-primary-900 mb-2">Password Requirements:</h3>
                  <ul className="text-sm text-primary-800 space-y-1 list-disc list-inside">
                    <li>At least 6 characters long</li>
                    <li>Ensure passwords match exactly</li>
                  </ul>
                </div>
                <button type="submit" disabled={savingPassword} className="btn btn-primary">
                  <FiLock /> {savingPassword ? 'Updating...' : 'Change Password'}
                </button>
              </form>
            </motion.div>
          )}

          {activeTab === 'notifications' && (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="card">
              <h2 className="text-xl font-semibold text-slate-900 mb-4">Notification Preferences</h2>
              <div className="space-y-6">
                <div>
                  <h3 className="font-medium text-slate-900 mb-3">Email Notifications</h3>
                  <div className="space-y-3">
                    {[
                      { key: 'emailJobAlerts', label: 'Job alerts and recommendations' },
                      { key: 'emailMessages', label: 'New messages from employers' },
                      { key: 'emailApplications', label: 'Application status updates' },
                    ].map((item) => (
                      <div key={item.key} className="flex items-center justify-between">
                        <label className="text-sm text-slate-700">{item.label}</label>
                        <input
                          type="checkbox"
                          checked={notifications[item.key]}
                          onChange={(e) => setNotifications({ ...notifications, [item.key]: e.target.checked })}
                          className="w-4 h-4 text-primary-600"
                        />
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <h3 className="font-medium text-slate-900 mb-3">Push Notifications</h3>
                  <div className="space-y-3">
                    {[
                      { key: 'pushJobAlerts', label: 'Job alerts' },
                      { key: 'pushMessages', label: 'Messages' },
                    ].map((item) => (
                      <div key={item.key} className="flex items-center justify-between">
                        <label className="text-sm text-slate-700">{item.label}</label>
                        <input
                          type="checkbox"
                          checked={notifications[item.key]}
                          onChange={(e) => setNotifications({ ...notifications, [item.key]: e.target.checked })}
                          className="w-4 h-4 text-primary-600"
                        />
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <h3 className="font-medium text-slate-900 mb-3">SMS Notifications</h3>
                  <div className="flex items-center justify-between">
                    <label className="text-sm text-slate-700">Important updates only</label>
                    <input
                      type="checkbox"
                      checked={notifications.smsImportant}
                      onChange={(e) => setNotifications({ ...notifications, smsImportant: e.target.checked })}
                      className="w-4 h-4 text-primary-600"
                    />
                  </div>
                </div>
                <button onClick={handleSaveNotifications} disabled={savingPreferences} className="btn btn-primary">
                  <FiSave /> {savingPreferences ? 'Saving...' : 'Save Preferences'}
                </button>
              </div>
            </motion.div>
          )}

          {activeTab === 'privacy' && (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
              <div className="card">
                <h2 className="text-xl font-semibold text-slate-900 mb-4">Privacy Settings</h2>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-medium text-slate-900">Profile Visibility</h3>
                      <p className="text-sm text-slate-600">Make your profile visible to employers</p>
                    </div>
                    <input
                      type="checkbox"
                      className="w-4 h-4 text-primary-600"
                      checked={privacy.profileVisible}
                      onChange={(e) => handleSavePrivacy({ ...privacy, profileVisible: e.target.checked })}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-medium text-slate-900">Show Phone Number</h3>
                      <p className="text-sm text-slate-600">Display phone number on public profile</p>
                    </div>
                    <input
                      type="checkbox"
                      className="w-4 h-4 text-primary-600"
                      checked={privacy.showPhone}
                      onChange={(e) => handleSavePrivacy({ ...privacy, showPhone: e.target.checked })}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-medium text-slate-900">Show Location</h3>
                      <p className="text-sm text-slate-600">Share your city with employers</p>
                    </div>
                    <input
                      type="checkbox"
                      className="w-4 h-4 text-primary-600"
                      checked={privacy.showLocation}
                      onChange={(e) => handleSavePrivacy({ ...privacy, showLocation: e.target.checked })}
                    />
                  </div>
                </div>
              </div>

              <div className="card border-2 border-rose-200 bg-rose-50">
                <h2 className="text-xl font-semibold text-rose-900 mb-4">Danger Zone</h2>
                <div className="space-y-4">
                  <div>
                    <h3 className="font-medium text-rose-900">Deactivate Account</h3>
                    <p className="text-sm text-rose-700 mb-3">Once you deactivate your account, your profile will be hidden and you will be signed out.</p>
                    <button onClick={() => setShowDeleteConfirm(true)} className="btn bg-rose-600 hover:bg-rose-700 text-white">
                      <FiTrash2 /> Deactivate My Account
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </div>
      </div>

      <ConfirmModal
        isOpen={showDeleteConfirm}
        title="Deactivate Worker Account"
        message="Are you sure you want to deactivate your account? Your profile will no longer appear in employer searches and you will be logged out."
        confirmLabel="Deactivate Account"
        loading={deletingAccount}
        onConfirm={handleDeleteAccount}
        onCancel={() => setShowDeleteConfirm(false)}
      />
    </div>
  );
};

export default Settings;
