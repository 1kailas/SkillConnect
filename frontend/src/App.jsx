import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { Toaster } from 'react-hot-toast';
import ErrorBoundary from './components/ErrorBoundary';
import LoadingSpinner from './components/LoadingSpinner';
import ProtectedRoute from './components/ProtectedRoute';
import useAuthStore from './store/authStore';

// Layouts (kept eager so navigation shell renders immediately)
import MainLayout from './layouts/MainLayout';
import DashboardLayout from './layouts/DashboardLayout';
import AuthLayout from './layouts/AuthLayout';

// Public Pages
const Home = lazy(() => import('./pages/Home'));
const About = lazy(() => import('./pages/About'));
const Contact = lazy(() => import('./pages/Contact'));
const Features = lazy(() => import('./pages/Features'));
const Pricing = lazy(() => import('./pages/Pricing'));
const PrivacyPolicy = lazy(() => import('./pages/PrivacyPolicy'));
const Terms = lazy(() => import('./pages/Terms'));
const WorkerSearch = lazy(() => import('./pages/WorkerSearch'));
const WorkerProfile = lazy(() => import('./pages/WorkerProfile'));
const JobListings = lazy(() => import('./pages/JobListings'));
const JobDetails = lazy(() => import('./pages/JobDetails'));
const CertificateVerification = lazy(() => import('./pages/CertificateVerification'));

// Auth Pages
const Login = lazy(() => import('./pages/auth/Login'));
const Signup = lazy(() => import('./pages/auth/Signup'));
const ForgotPassword = lazy(() => import('./pages/auth/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/auth/ResetPassword'));

// Worker Dashboard
const WorkerDashboard = lazy(() => import('./pages/dashboard/worker/Dashboard'));
const WorkerProfilePage = lazy(() => import('./pages/dashboard/worker/Profile'));
const WorkerJobs = lazy(() => import('./pages/dashboard/worker/Jobs'));
const WorkerApplications = lazy(() => import('./pages/dashboard/worker/Applications'));
const WorkerHirings = lazy(() => import('./pages/dashboard/worker/Hirings'));
const WorkerCertificates = lazy(() => import('./pages/dashboard/worker/Certificates'));
const WorkerPortfolio = lazy(() => import('./pages/dashboard/worker/Portfolio'));
const WorkerReviews = lazy(() => import('./pages/dashboard/worker/Reviews'));
const WorkerSettings = lazy(() => import('./pages/dashboard/worker/Settings'));

// Employer Dashboard
const EmployerDashboard = lazy(() => import('./pages/dashboard/employer/Dashboard'));
const EmployerProfilePage = lazy(() => import('./pages/dashboard/employer/Profile'));
const EmployerJobs = lazy(() => import('./pages/dashboard/employer/Jobs'));
const CreateJob = lazy(() => import('./pages/dashboard/employer/CreateJob'));
const EditJob = lazy(() => import('./pages/dashboard/employer/EditJob'));
const JobApplicationsPage = lazy(() => import('./pages/dashboard/employer/Applications'));
const EmployerWorkers = lazy(() => import('./pages/dashboard/employer/Workers'));
const EmployerWorkerMap = lazy(() => import('./pages/dashboard/employer/WorkerSearch'));
const HiredWorkers = lazy(() => import('./pages/dashboard/employer/HiredWorkers'));
const HiringTracking = lazy(() => import('./pages/dashboard/employer/HiringTracking'));
const EmployerReviews = lazy(() => import('./pages/dashboard/employer/Reviews'));
const EmployerSettings = lazy(() => import('./pages/dashboard/employer/Settings'));

// Admin Dashboard
const AdminDashboard = lazy(() => import('./pages/dashboard/admin/Dashboard'));
const AdminProfile = lazy(() => import('./pages/dashboard/admin/Profile'));
const AdminUsers = lazy(() => import('./pages/dashboard/admin/Users'));
const AdminCertificates = lazy(() => import('./pages/dashboard/admin/Certificates'));
const AdminJobs = lazy(() => import('./pages/dashboard/admin/Jobs'));
const AdminHirings = lazy(() => import('./pages/dashboard/admin/Hirings'));
const AdminReviews = lazy(() => import('./pages/dashboard/admin/Reviews'));
const AdminInquiries = lazy(() => import('./pages/dashboard/admin/Inquiries'));
const AdminSettings = lazy(() => import('./pages/dashboard/admin/Settings'));

// Shared Dashboard Pages
const Messages = lazy(() => import('./pages/dashboard/Messages'));
const Notifications = lazy(() => import('./pages/dashboard/Notifications'));

// 404 Page
const NotFound = lazy(() => import('./pages/NotFound'));

const ROLE_SUBROUTES = {
  worker: new Set(['jobs', 'applications', 'hirings', 'reviews', 'certificates', 'portfolio', 'messages', 'notifications', 'profile', 'settings']),
  employer: new Set(['jobs', 'applications', 'reviews', 'workers', 'hired', 'create-job', 'messages', 'notifications', 'profile', 'settings']),
  admin: new Set(['users', 'certificates', 'hirings', 'jobs', 'reviews', 'inquiries', 'messages', 'notifications', 'profile', 'settings']),
};

const DashboardRedirect = ({ to = '' }) => {
  const { user, isAuthenticated } = useAuthStore();
  if (!isAuthenticated) return <Navigate to="/auth/login" replace />;
  const role = ROLE_SUBROUTES[user?.role] ? user.role : 'worker';
  const target = to && ROLE_SUBROUTES[role].has(to) ? `/${to}` : '';
  return <Navigate to={`/dashboard/${role}${target}`} replace />;
};

const ScrollToTop = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
};

function App() {
  return (
    <MotionConfig reducedMotion="user">
      <Router>
        <ScrollToTop />
        <ErrorBoundary>
          <Toaster
            position="top-right"
            toastOptions={{
              duration: 3500,
              style: {
                background: '#0f172a',
                color: '#f8fafc',
                borderRadius: '12px',
              },
              success: {
                duration: 3000,
                iconTheme: {
                  primary: '#10b981',
                  secondary: '#fff',
                },
              },
              error: {
                duration: 4500,
                iconTheme: {
                  primary: '#ef4444',
                  secondary: '#fff',
                },
              },
            }}
          />

        <Suspense fallback={<LoadingSpinner fullScreen text="Loading SkillConnect..." />}>
          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<MainLayout />}>
              <Route index element={<Home />} />
              <Route path="about" element={<About />} />
              <Route path="contact" element={<Contact />} />
              <Route path="features" element={<Features />} />
              <Route path="pricing" element={<Pricing />} />
              <Route path="privacy" element={<PrivacyPolicy />} />
              <Route path="terms" element={<Terms />} />
              <Route path="workers" element={<WorkerSearch />} />
              <Route path="workers/:id" element={<WorkerProfile />} />
              <Route path="worker/:id" element={<WorkerProfile />} />
              <Route path="jobs" element={<JobListings />} />
              <Route path="jobs/:id" element={<JobDetails />} />
              <Route path="job/:id" element={<JobDetails />} />
              <Route path="verify-certificate" element={<CertificateVerification />} />
            </Route>

            {/* Auth Routes */}
            <Route path="/auth" element={<AuthLayout />}>
              <Route index element={<Navigate to="login" replace />} />
              <Route path="login" element={<Login />} />
              <Route path="signup" element={<Signup />} />
              <Route path="forgot-password" element={<ForgotPassword />} />
              <Route path="reset-password/:token" element={<ResetPassword />} />
            </Route>

            {/* Worker Dashboard */}
            <Route
              path="/dashboard/worker"
              element={
                <ProtectedRoute allowedRoles={['worker']}>
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<WorkerDashboard />} />
              <Route path="profile" element={<WorkerProfilePage />} />
              <Route path="jobs" element={<WorkerJobs />} />
              <Route path="applications" element={<WorkerApplications />} />
              <Route path="hirings" element={<WorkerHirings />} />
              <Route path="certificates" element={<WorkerCertificates />} />
              <Route path="portfolio" element={<WorkerPortfolio />} />
              <Route path="reviews" element={<WorkerReviews />} />
              <Route path="messages" element={<Messages />} />
              <Route path="notifications" element={<Notifications />} />
              <Route path="settings" element={<WorkerSettings />} />
            </Route>

            {/* Employer Dashboard */}
            <Route
              path="/dashboard/employer"
              element={
                <ProtectedRoute allowedRoles={['employer']}>
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<EmployerDashboard />} />
              <Route path="profile" element={<EmployerProfilePage />} />
              <Route path="jobs" element={<EmployerJobs />} />
              <Route path="create-job" element={<CreateJob />} />
              <Route path="applications" element={<JobApplicationsPage />} />
              <Route path="hired" element={<HiredWorkers />} />
              <Route path="hired/:id" element={<HiringTracking />} />
              <Route path="jobs/create" element={<CreateJob />} />
              <Route path="jobs/:id/edit" element={<EditJob />} />
              <Route path="jobs/:id/applications" element={<JobApplicationsPage />} />
              <Route path="workers" element={<EmployerWorkers />} />
              <Route path="workers/map" element={<EmployerWorkerMap />} />
              <Route path="reviews" element={<EmployerReviews />} />
              <Route path="messages" element={<Messages />} />
              <Route path="notifications" element={<Notifications />} />
              <Route path="settings" element={<EmployerSettings />} />
            </Route>

            {/* Admin Dashboard */}
            <Route
              path="/dashboard/admin"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<AdminDashboard />} />
              <Route path="profile" element={<AdminProfile />} />
              <Route path="users" element={<AdminUsers />} />
              <Route path="certificates" element={<AdminCertificates />} />
              <Route path="hirings" element={<AdminHirings />} />
              <Route path="jobs" element={<AdminJobs />} />
              <Route path="reviews" element={<AdminReviews />} />
              <Route path="inquiries" element={<AdminInquiries />} />
              <Route path="messages" element={<Messages />} />
              <Route path="notifications" element={<Notifications />} />
              <Route path="settings" element={<AdminSettings />} />
            </Route>

            {/* Dashboard Convenience Redirects */}
            <Route path="/dashboard" element={<DashboardRedirect />} />
            <Route path="/dashboard/jobs" element={<DashboardRedirect to="jobs" />} />
            <Route path="/dashboard/applications" element={<DashboardRedirect to="applications" />} />
            <Route path="/dashboard/reviews" element={<DashboardRedirect to="reviews" />} />
            <Route path="/dashboard/certificates" element={<DashboardRedirect to="certificates" />} />
            <Route path="/dashboard/messages" element={<DashboardRedirect to="messages" />} />
            <Route path="/dashboard/notifications" element={<DashboardRedirect to="notifications" />} />
            <Route path="/dashboard/profile" element={<DashboardRedirect to="profile" />} />
            <Route path="/dashboard/settings" element={<DashboardRedirect to="settings" />} />

            {/* 404 */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </ErrorBoundary>
    </Router>
    </MotionConfig>
  );
}

export default App;
