import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { useState, useEffect, useCallback } from 'react';
import {
  FiHome, FiUser, FiBriefcase, FiFileText, FiAward, FiImage,
  FiStar, FiMessageSquare, FiBell, FiSettings, FiLogOut, FiMenu, FiX,
  FiUsers, FiShield, FiBarChart, FiSearch, FiPlusCircle, FiMail, FiExternalLink, FiUserCheck
} from 'react-icons/fi';
import useAuthStore from '../store/authStore';
import api from '../lib/axios';

const DashboardLayout = () => {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();

  const fetchUnreadCount = useCallback(async () => {
    try {
      const { data } = await api.get('/notifications', { params: { isRead: false, limit: 1 } });
      setUnreadNotifications(Number(data?.unreadCount) || 0);
    } catch {
      // Ignore badge refresh error
    }
  }, []);

  useEffect(() => {
    fetchUnreadCount();
  }, [location.pathname, fetchUnreadCount]);

  useEffect(() => {
    const handleRefresh = () => fetchUnreadCount();
    window.addEventListener('notifications-updated', handleRefresh);
    return () => window.removeEventListener('notifications-updated', handleRefresh);
  }, [fetchUnreadCount]);

  useEffect(() => {
    if (window.innerWidth < 1024) {
      setMobileMenuOpen(false);
    }
  }, [location.pathname]);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const handleSearch = (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    const q = encodeURIComponent(searchQuery.trim());
    if (user?.role === 'worker') {
      navigate(`/dashboard/worker/jobs?search=${q}`);
    } else if (user?.role === 'employer') {
      navigate(`/dashboard/employer/workers?search=${q}`);
    } else if (user?.role === 'admin') {
      navigate(`/dashboard/admin/users?search=${q}`);
    } else {
      navigate(`/workers?profession=${q}`);
    }
  };

  const menuSections = {
    worker: [
      {
        heading: 'Work',
        items: [
          { path: '/dashboard/worker', icon: FiHome, label: 'Overview' },
          { path: '/dashboard/worker/jobs', icon: FiBriefcase, label: 'Browse Jobs' },
          { path: '/dashboard/worker/applications', icon: FiFileText, label: 'Applications' },
          { path: '/dashboard/worker/hirings', icon: FiUserCheck, label: 'My Hirings' },
        ],
      },
      {
        heading: 'Credentials & Profile',
        items: [
          { path: '/dashboard/worker/profile', icon: FiUser, label: 'Skills & Profile' },
          { path: '/dashboard/worker/certificates', icon: FiAward, label: 'Certificates' },
          { path: '/dashboard/worker/portfolio', icon: FiImage, label: 'Work Portfolio' },
          { path: '/dashboard/worker/reviews', icon: FiStar, label: 'Reviews' },
        ],
      },
      {
        heading: 'Account',
        items: [
          { path: '/dashboard/worker/messages', icon: FiMessageSquare, label: 'Messages' },
          { path: '/dashboard/worker/notifications', icon: FiBell, label: 'Notifications' },
          { path: '/dashboard/worker/settings', icon: FiSettings, label: 'Settings' },
        ],
      },
    ],
    employer: [
      {
        heading: 'Hiring',
        items: [
          { path: '/dashboard/employer', icon: FiHome, label: 'Overview' },
          { path: '/dashboard/employer/create-job', icon: FiPlusCircle, label: 'Post a Job' },
          { path: '/dashboard/employer/jobs', icon: FiBriefcase, label: 'My Job Posts' },
          { path: '/dashboard/employer/applications', icon: FiFileText, label: 'Applicants' },
          { path: '/dashboard/employer/workers', icon: FiUsers, label: 'Find Workers' },
          { path: '/dashboard/employer/hired', icon: FiUserCheck, label: 'Hired Workers' },
        ],
      },
      {
        heading: 'Account',
        items: [
          { path: '/dashboard/employer/reviews', icon: FiStar, label: 'Reviews' },
          { path: '/dashboard/employer/profile', icon: FiUser, label: 'Company Profile' },
          { path: '/dashboard/employer/messages', icon: FiMessageSquare, label: 'Messages' },
          { path: '/dashboard/employer/notifications', icon: FiBell, label: 'Notifications' },
          { path: '/dashboard/employer/settings', icon: FiSettings, label: 'Settings' },
        ],
      },
    ],
    admin: [
      {
        heading: 'Operations',
        items: [
          { path: '/dashboard/admin', icon: FiBarChart, label: 'Overview' },
          { path: '/dashboard/admin/certificates', icon: FiShield, label: 'Verify Certificates' },
          { path: '/dashboard/admin/hirings', icon: FiUserCheck, label: 'Hirings' },
          { path: '/dashboard/admin/users', icon: FiUsers, label: 'Users' },
          { path: '/dashboard/admin/jobs', icon: FiBriefcase, label: 'Jobs' },
          { path: '/dashboard/admin/reviews', icon: FiStar, label: 'Reviews' },
          { path: '/dashboard/admin/inquiries', icon: FiMail, label: 'Contact Inbox' },
        ],
      },
      {
        heading: 'System',
        items: [
          { path: '/dashboard/admin/messages', icon: FiMessageSquare, label: 'Support Chat' },
          { path: '/dashboard/admin/notifications', icon: FiBell, label: 'Notifications' },
          { path: '/dashboard/admin/settings', icon: FiSettings, label: 'Settings' },
        ],
      },
    ],
  };

  const currentSections = menuSections[user?.role] || [];
  const flatItems = currentSections.flatMap(s => s.items);

  const isRouteActive = (itemPath) => {
    const isOverview = itemPath === `/dashboard/${user?.role}`;
    const isPostJob = itemPath === '/dashboard/employer/create-job' && location.pathname === '/dashboard/employer/jobs/create';
    const isCreateAlias = itemPath === '/dashboard/employer/jobs' && location.pathname === '/dashboard/employer/jobs/create';
    const isJobApps = itemPath === '/dashboard/employer/applications' && /^\/dashboard\/employer\/jobs\/[^/]+\/applications$/.test(location.pathname);
    const isJobsParentOfApps = itemPath === '/dashboard/employer/jobs' && /^\/dashboard\/employer\/jobs\/[^/]+\/applications$/.test(location.pathname);
    return (
      isPostJob ||
      isJobApps ||
      location.pathname === itemPath ||
      (!isOverview && !isCreateAlias && !isJobsParentOfApps && location.pathname.startsWith(`${itemPath}/`))
    );
  };

  const activeItem = flatItems.find(item => isRouteActive(item.path));

  return (
    <div className="flex h-dvh bg-[#f7f7f5] font-sans overflow-hidden">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-lg focus:bg-primary-700 focus:text-white focus:text-sm focus:font-semibold"
      >
        Skip to main content
      </a>

      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-stone-900/40 z-40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        aria-label="Dashboard navigation"
        className={`fixed lg:static inset-y-0 left-0 z-50 bg-white border-r border-stone-200 transition-all duration-200 flex flex-col ${
          sidebarOpen ? 'w-64' : 'w-[72px]'
        } ${mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Brand */}
        <div className={`h-16 flex items-center ${sidebarOpen ? 'px-5 justify-between' : 'justify-center'} border-b border-stone-200`}>
          {sidebarOpen ? (
            <Link to="/" className="flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700">
              <img src="/logo.svg" alt="" aria-hidden="true" className="w-8 h-8 rounded-lg shrink-0" />
              <div className="leading-none">
                <span className="font-heading font-bold text-base text-stone-900 block">SkillConnect</span>
                <span className="text-[11px] text-stone-500 capitalize block">{user?.role} Portal</span>
              </div>
            </Link>
          ) : (
            <Link to="/" aria-label="SkillConnect Home" className="rounded-lg">
              <img src="/logo.svg" alt="" aria-hidden="true" className="w-8 h-8 rounded-lg" />
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100"
            aria-label="Close sidebar"
          >
            <FiX size={18} aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="hidden lg:flex w-7 h-7 items-center justify-center rounded-md text-stone-400 hover:text-stone-800 hover:bg-stone-100"
            aria-label={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
            title={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
          >
            {sidebarOpen ? <FiX size={15} aria-hidden="true" /> : <FiMenu size={15} aria-hidden="true" />}
          </button>
        </div>

        {/* Grouped Menu */}
        <nav aria-label="Role menu" className="flex-1 overflow-y-auto py-4 px-3 space-y-5">
          {currentSections.map((section) => (
            <div key={section.heading}>
              {sidebarOpen && (
                <p className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-stone-400">
                  {section.heading}
                </p>
              )}
              <div className="space-y-0.5">
                {section.items.map((item) => {
                  const active = isRouteActive(item.path);
                  return (
                    <Link
                      key={item.path}
                      to={item.path}
                      aria-current={active ? 'page' : undefined}
                      title={!sidebarOpen ? item.label : undefined}
                      className={`flex items-center gap-3 px-3 py-2 min-h-[40px] rounded-lg text-sm transition-colors ${
                        active
                          ? 'bg-primary-50 text-primary-800 font-semibold'
                          : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900 font-medium'
                      } ${!sidebarOpen && 'justify-center'}`}
                    >
                      <item.icon size={18} aria-hidden="true" className={active ? 'text-primary-700 shrink-0' : 'text-stone-400 shrink-0'} />
                      {sidebarOpen && <span className="truncate">{item.label}</span>}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Bottom User Bar */}
        <div className="border-t border-stone-200 p-3 space-y-2">
          <div className={`flex items-center gap-2.5 ${!sidebarOpen && 'justify-center'}`}>
            <img
              src={user?.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(user?.name || 'User')}&background=047857&color=fff`}
              alt={user?.name}
              className="w-9 h-9 rounded-lg object-cover shrink-0"
            />
            {sidebarOpen && (
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-stone-900 truncate">{user?.name}</p>
                <p className="text-[11px] text-stone-500 capitalize truncate">{user?.role}</p>
              </div>
            )}
          </div>
          <div className={`grid ${sidebarOpen ? 'grid-cols-2 gap-1.5' : 'grid-cols-1 gap-1.5'}`}>
            {sidebarOpen && (
              <Link
                to="/"
                className="flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-stone-600 hover:bg-stone-100 hover:text-stone-900 transition-colors"
              >
                <FiExternalLink size={14} aria-hidden="true" /> Public site
              </Link>
            )}
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Sign out"
              className="flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-rose-700 hover:bg-rose-50 transition-colors"
            >
              <FiLogOut size={14} aria-hidden="true" />
              {sidebarOpen && <span>Sign out</span>}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="h-16 bg-white border-b border-stone-200 px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 min-w-[40px] min-h-[40px] flex items-center justify-center text-stone-600 hover:bg-stone-100 rounded-lg"
              aria-label="Open navigation menu"
            >
              <FiMenu size={20} aria-hidden="true" />
            </button>

            <div className="hidden sm:block text-sm font-medium text-stone-500 truncate">
              <span className="capitalize">{user?.role}</span>
              <span className="mx-1.5 text-stone-300">/</span>
              <span className="text-stone-900 font-semibold">{activeItem?.label || 'Dashboard'}</span>
            </div>

            <form onSubmit={handleSearch} className="hidden md:flex items-center gap-2 ml-4 bg-stone-50 px-3 py-1.5 rounded-lg border border-stone-200 focus-within:border-primary-700 focus-within:bg-white">
              <label htmlFor="dashboard-search" className="sr-only">Search dashboard</label>
              <FiSearch size={16} className="text-stone-400 shrink-0" aria-hidden="true" />
              <input
                id="dashboard-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search jobs or workers..."
                className="bg-transparent border-none focus:outline-none text-sm text-stone-800 w-44 placeholder:text-stone-400"
              />
            </form>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              to={`/dashboard/${user?.role}/notifications`}
              className="relative p-2 min-w-[40px] min-h-[40px] flex items-center justify-center text-stone-600 hover:text-stone-900 hover:bg-stone-100 rounded-lg transition-colors"
              aria-label={`Notifications${unreadNotifications > 0 ? `, ${unreadNotifications} unread` : ''}`}
            >
              <FiBell size={19} aria-hidden="true" />
              {unreadNotifications > 0 && (
                <span className="absolute top-1 right-1 min-w-[16px] h-[16px] px-1 bg-secondary-700 text-white text-[10px] font-bold rounded-full flex items-center justify-center tabular-nums">
                  {unreadNotifications > 9 ? '9+' : unreadNotifications}
                </span>
              )}
            </Link>

            <Link
              to={`/dashboard/${user?.role}/profile`}
              className="flex items-center gap-2.5 p-1 sm:pr-2.5 rounded-lg hover:bg-stone-100 transition-colors"
              title="Account Profile"
            >
              <img
                src={user?.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(user?.name || 'User')}&background=047857&color=fff`}
                alt={user?.name}
                className="w-8 h-8 rounded-lg object-cover"
              />
              <span className="text-xs font-semibold text-stone-800 hidden sm:inline">{user?.name}</span>
            </Link>
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 focus:outline-none">
          <div className="max-w-7xl mx-auto">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};

export default DashboardLayout;
