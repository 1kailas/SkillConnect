import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { useState, useEffect, useRef } from 'react';
import { FiMenu, FiX, FiChevronDown, FiLayout, FiUser, FiLogOut } from 'react-icons/fi';
import useAuthStore from '../store/authStore';
import { SITE_CONTACT } from '../config/site';

const MainLayout = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const { isAuthenticated, user, logout } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const userMenuRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target)) {
        setUserMenuOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setUserMenuOpen(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
    setUserMenuOpen(false);
  }, [location.pathname]);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const getDashboardLink = () => {
    if (user?.role === 'worker') return '/dashboard/worker';
    if (user?.role === 'employer') return '/dashboard/employer';
    if (user?.role === 'admin') return '/dashboard/admin';
    return '/';
  };

  const isActive = (path) => {
    if (path === '/') return location.pathname === '/';
    return location.pathname === path || location.pathname.startsWith(`${path}/`);
  };

  const navLinks = [
    { name: 'Find Workers', path: '/workers' },
    { name: 'Browse Jobs', path: '/jobs' },
    { name: 'Verify Certificate', path: '/verify-certificate' },
    { name: 'How It Works', path: '/features' },
    { name: 'Pricing', path: '/pricing' },
  ];

  return (
    <div className="min-h-dvh flex flex-col font-sans bg-[#f7f7f5]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-lg focus:bg-primary-700 focus:text-white focus:text-sm focus:font-semibold"
      >
        Skip to main content
      </a>

      {/* Header */}
      <header className="sticky top-0 z-40 bg-white border-b border-stone-200">
        <div className="container-custom">
          <div className="flex items-center justify-between h-16">
            {/* Brand */}
            <Link
              to="/"
              className="flex items-center gap-2.5 rounded-lg py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700"
            >
              <img src="/logo.svg" alt="" aria-hidden="true" className="w-8 h-8 rounded-lg" />
              <div className="leading-none">
                <span className="font-heading text-lg font-bold text-stone-900 block">
                  SkillConnect
                </span>
                <span className="text-[11px] font-medium text-stone-500 block">
                  Kerala
                </span>
              </div>
            </Link>

            {/* Primary Navigation */}
            <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-1">
              {navLinks.map((item) => (
                <Link
                  key={item.path}
                  to={item.path}
                  aria-current={isActive(item.path) ? 'page' : undefined}
                  className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700 ${
                    isActive(item.path)
                      ? 'bg-primary-50 text-primary-800 font-semibold'
                      : 'text-stone-600 hover:text-stone-900 hover:bg-stone-100/70'
                  }`}
                >
                  {item.name}
                </Link>
              ))}
            </nav>

            {/* Account Actions */}
            <div className="hidden lg:flex items-center gap-3">
              {isAuthenticated ? (
                <div className="relative" ref={userMenuRef}>
                  <button
                    type="button"
                    onClick={() => setUserMenuOpen(!userMenuOpen)}
                    aria-expanded={userMenuOpen}
                    aria-haspopup="menu"
                    className="flex items-center gap-2.5 pl-2 pr-3 py-1.5 min-h-[40px] bg-white border border-stone-200 rounded-lg hover:border-stone-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700"
                  >
                    <img
                      src={user?.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(user?.name || 'User')}&background=047857&color=fff`}
                      alt={user?.name}
                      className="w-7 h-7 rounded-md object-cover"
                    />
                    <div className="text-left">
                      <div className="font-semibold text-xs text-stone-900 leading-tight">{user?.name}</div>
                      <div className="text-[11px] text-stone-500 capitalize leading-tight">{user?.role}</div>
                    </div>
                    <FiChevronDown aria-hidden="true" className={`w-4 h-4 text-stone-400 transition-transform ${userMenuOpen ? 'rotate-180' : ''}`} />
                  </button>

                  {userMenuOpen && (
                    <div
                      role="menu"
                      className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-medium border border-stone-200 py-1.5 overflow-hidden"
                    >
                      <div className="px-3.5 py-2.5 border-b border-stone-100">
                        <p className="text-[11px] text-stone-500">Signed in as</p>
                        <p className="font-medium text-xs text-stone-900 truncate">{user?.email}</p>
                      </div>
                      <Link
                        to={getDashboardLink()}
                        role="menuitem"
                        className="flex items-center gap-2.5 px-3.5 py-2 text-sm text-stone-700 hover:bg-stone-50 hover:text-stone-900"
                        onClick={() => setUserMenuOpen(false)}
                      >
                        <FiLayout className="w-4 h-4 text-stone-400" aria-hidden="true" />
                        Dashboard
                      </Link>
                      <Link
                        to={`${getDashboardLink()}/profile`}
                        role="menuitem"
                        className="flex items-center gap-2.5 px-3.5 py-2 text-sm text-stone-700 hover:bg-stone-50 hover:text-stone-900"
                        onClick={() => setUserMenuOpen(false)}
                      >
                        <FiUser className="w-4 h-4 text-stone-400" aria-hidden="true" />
                        Profile
                      </Link>
                      <div className="h-px bg-stone-100 my-1" />
                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2.5 px-3.5 py-2 text-sm text-rose-700 hover:bg-rose-50"
                      >
                        <FiLogOut className="w-4 h-4" aria-hidden="true" />
                        Sign out
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <Link
                    to="/auth/login"
                    className="btn btn-ghost btn-sm text-sm px-3.5"
                  >
                    Log in
                  </Link>
                  <Link
                    to="/auth/signup"
                    className="btn btn-primary btn-sm text-sm px-4"
                  >
                    Create account
                  </Link>
                </>
              )}
            </div>

            {/* Mobile menu toggle */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 min-w-[42px] min-h-[42px] flex items-center justify-center text-stone-700 hover:bg-stone-100 rounded-lg"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <FiX size={22} aria-hidden="true" /> : <FiMenu size={22} aria-hidden="true" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <nav aria-label="Mobile navigation" className="lg:hidden border-t border-stone-200 bg-white px-4 py-4 space-y-1">
            {navLinks.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                aria-current={isActive(item.path) ? 'page' : undefined}
                className={`block px-3 py-2.5 rounded-lg text-sm font-medium ${
                  isActive(item.path)
                    ? 'bg-primary-50 text-primary-800 font-semibold'
                    : 'text-stone-700 hover:bg-stone-50'
                }`}
                onClick={() => setMobileMenuOpen(false)}
              >
                {item.name}
              </Link>
            ))}
            <div className="pt-3 mt-3 border-t border-stone-200 flex flex-col gap-2">
              {isAuthenticated ? (
                <>
                  <Link
                    to={getDashboardLink()}
                    className="btn btn-secondary w-full"
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    Open Dashboard
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="btn btn-outline text-rose-700 border-rose-200 hover:bg-rose-50 w-full"
                  >
                    Sign out
                  </button>
                </>
              ) : (
                <>
                  <Link to="/auth/login" className="btn btn-secondary w-full" onClick={() => setMobileMenuOpen(false)}>
                    Log in
                  </Link>
                  <Link to="/auth/signup" className="btn btn-primary w-full" onClick={() => setMobileMenuOpen(false)}>
                    Create account
                  </Link>
                </>
              )}
            </div>
          </nav>
        )}
      </header>

      {/* Main Content */}
      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="bg-stone-900 text-stone-300 border-t border-stone-800 mt-auto">
        <div className="container-custom py-12">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 pb-10 border-b border-stone-800">
            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <img src="/logo.svg" alt="" aria-hidden="true" className="w-8 h-8 rounded-lg" />
                <span className="font-heading text-lg font-bold text-white">SkillConnect Kerala</span>
              </div>
              <p className="text-sm text-stone-400 leading-relaxed">
                Connecting skilled tradespeople directly with homeowners and contractors across Kerala — without agency cuts.
              </p>
              <ul className="space-y-1.5 pt-1 text-sm">
                <li><a href={`tel:+91${SITE_CONTACT.phone}`} className="hover:text-white transition-colors">{SITE_CONTACT.phoneDisplay}</a></li>
                <li><a href={`mailto:${SITE_CONTACT.email}`} className="hover:text-white transition-colors break-all">{SITE_CONTACT.email}</a></li>
                <li className="text-stone-400">{SITE_CONTACT.address}</li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-400 mb-3">Directory</h3>
              <ul className="space-y-2 text-sm">
                <li><Link to="/workers" className="hover:text-white transition-colors">Find Skilled Workers</Link></li>
                <li><Link to="/jobs" className="hover:text-white transition-colors">Browse Open Jobs</Link></li>
                <li><Link to="/verify-certificate" className="hover:text-white transition-colors">Verify a Certificate</Link></li>
                <li><Link to="/auth/signup?role=worker" className="hover:text-white transition-colors">Register as a Worker</Link></li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-400 mb-3">Kerala Cities</h3>
              <ul className="space-y-2 text-sm">
                <li><Link to="/workers?location=Kochi" className="hover:text-white transition-colors">Workers in Kochi</Link></li>
                <li><Link to="/workers?location=Thiruvananthapuram" className="hover:text-white transition-colors">Workers in Thiruvananthapuram</Link></li>
                <li><Link to="/workers?location=Kozhikode" className="hover:text-white transition-colors">Workers in Kozhikode</Link></li>
                <li><Link to="/workers?location=Thrissur" className="hover:text-white transition-colors">Workers in Thrissur</Link></li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-400 mb-3">Company &amp; Support</h3>
              <ul className="space-y-2 text-sm">
                <li><Link to="/features" className="hover:text-white transition-colors">How It Works</Link></li>
                <li><Link to="/pricing" className="hover:text-white transition-colors">Pricing &amp; Plans</Link></li>
                <li><Link to="/about" className="hover:text-white transition-colors">About Us</Link></li>
                <li><Link to="/contact" className="hover:text-white transition-colors">Contact Support</Link></li>
              </ul>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row justify-between items-center gap-4 text-xs text-stone-400">
            <p>&copy; {new Date().getFullYear()} SkillConnect Kerala. Direct local hiring across Kerala.</p>
            <div className="flex gap-6">
              <Link to="/privacy" className="hover:text-white transition-colors">Privacy Policy</Link>
              <Link to="/terms" className="hover:text-white transition-colors">Terms of Service</Link>
              <Link to="/contact" className="hover:text-white transition-colors">Help Desk</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default MainLayout;
