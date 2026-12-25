import { lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { LanguageProvider } from './context/LanguageContext';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import { SkeletonBlock, StatsGridSkeleton, ComplaintListSkeleton } from './components/Skeletons';
import Home from './pages/Home';
import { CIVIC_EASE } from './utils/motion';

const Submit = lazy(() => import('./pages/Submit'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Details = lazy(() => import('./pages/Details'));
const Admin = lazy(() => import('./pages/Admin'));
const Login = lazy(() => import('./pages/Login'));
const Signup = lazy(() => import('./pages/Signup'));
const MyComplaints = lazy(() => import('./pages/MyComplaints'));
const AuthorityLogin = lazy(() => import('./pages/authority/Login'));
const AuthorityDashboard = lazy(() => import('./pages/authority/Dashboard'));
const AuthorityComplaintDetail = lazy(() => import('./pages/authority/ComplaintDetail'));
const AIChatbot = lazy(() => import('./components/AIChatbot'));

const RouteSkeleton = () => (
  <div className="min-h-screen pt-20 pb-14 bg-[var(--color-canvas)]">
    <div className="civic-container space-y-6 pt-3">
      <div className="space-y-2">
        <SkeletonBlock className="h-3.5 w-28 rounded" />
        <SkeletonBlock className="h-8 w-56 max-w-full rounded-lg" />
      </div>
      <StatsGridSkeleton count={4} />
      <ComplaintListSkeleton count={3} columns="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3" />
    </div>
  </div>
);

const AnimatedRoutes = () => {
  const location = useLocation();

  return (
    <Suspense fallback={<RouteSkeleton />}>
      <AnimatePresence mode="wait">
        <Routes location={location} key={location.pathname}>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/details/:id" element={<Details />} />
          <Route
            path="/submit"
            element={
              <ProtectedRoute>
                <Submit />
              </ProtectedRoute>
            }
          />
          <Route
            path="/my-complaints"
            element={
              <ProtectedRoute>
                <MyComplaints />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute requiredRole="admin">
                <Admin />
              </ProtectedRoute>
            }
          />
          {/* Authority routes */}
          <Route path="/authority/login" element={<AuthorityLogin />} />
          <Route path="/authority/dashboard" element={<AuthorityDashboard />} />
          <Route path="/authority/complaint/:id" element={<AuthorityComplaintDetail />} />
          <Route path="/authority/complaints/:id" element={<AuthorityComplaintDetail />} />
        </Routes>
      </AnimatePresence>
    </Suspense>
  );
};

function App() {
  return (
    <MotionConfig reducedMotion="user" transition={{ ease: CIVIC_EASE, duration: 0.22 }}>
      <ThemeProvider>
        <LanguageProvider>
          <Router>
            <AuthProvider>
              <div
                className="relative min-h-screen font-sans overflow-x-clip flex flex-col"
                style={{ backgroundColor: 'var(--color-canvas)', color: 'var(--color-text)' }}
              >
                <Navbar />
                <Suspense fallback={null}>
                  <AIChatbot />
                </Suspense>
                <main className="relative flex-1 w-full">
                  <AnimatedRoutes />
                </main>
              </div>
            </AuthProvider>
          </Router>
        </LanguageProvider>
      </ThemeProvider>
    </MotionConfig>
  );
}

export default App;
