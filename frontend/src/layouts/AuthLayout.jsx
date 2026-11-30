import { Outlet, Navigate, Link } from 'react-router-dom';
import useAuthStore from '../store/authStore';

const AuthLayout = () => {
  const { isAuthenticated, user } = useAuthStore();

  if (isAuthenticated) {
    const dashboardRoute = user?.role === 'worker'
      ? '/dashboard/worker'
      : user?.role === 'employer'
      ? '/dashboard/employer'
      : user?.role === 'admin'
      ? '/dashboard/admin'
      : '/';
    return <Navigate to={dashboardRoute} replace />;
  }

  return (
    <div className="min-h-dvh bg-[#f7f7f5] flex flex-col items-center justify-center px-4 py-10">
      {/* Wordmark */}
      <div className="mb-6 text-center">
        <Link
          to="/"
          className="inline-flex items-center gap-2.5 rounded-lg p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700"
        >
          <img src="/logo.svg" alt="" aria-hidden="true" className="w-9 h-9 rounded-lg" />
          <div className="text-left leading-tight">
            <span className="font-heading text-xl font-bold text-stone-900 block">
              SkillConnect
            </span>
            <span className="text-[11px] font-medium text-stone-500 block">
              Kerala Skilled Trades
            </span>
          </div>
        </Link>
      </div>

      {/* Main Card */}
      <main id="main-content" className="w-full max-w-md bg-white rounded-xl border border-stone-200 shadow-soft overflow-hidden">
        <Outlet />
      </main>

      {/* Footer Links */}
      <nav aria-label="Account help links" className="mt-6 flex items-center gap-6 text-xs text-stone-500">
        <Link to="/contact" className="hover:text-stone-900 transition-colors">Help &amp; Support</Link>
        <Link to="/privacy" className="hover:text-stone-900 transition-colors">Privacy</Link>
        <Link to="/terms" className="hover:text-stone-900 transition-colors">Terms</Link>
      </nav>
    </div>
  );
};

export default AuthLayout;
