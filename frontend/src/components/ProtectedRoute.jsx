import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ShieldOff } from 'lucide-react';
import { SkeletonBlock, StatsGridSkeleton, ComplaintListSkeleton } from './Skeletons';

const ProtectedRoute = ({ children, requiredRole }) => {
  const { user, userData, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--color-canvas)] pt-20 pb-12">
        <div className="civic-container space-y-6">
          <div className="flex flex-col gap-2">
            <SkeletonBlock className="h-4 w-28 rounded" />
            <SkeletonBlock className="h-8 w-56 max-w-full rounded-lg" />
          </div>
          <StatsGridSkeleton count={4} />
          <ComplaintListSkeleton count={3} columns="grid-cols-1 md:grid-cols-2 lg:grid-cols-3" />
        </div>
      </div>
    );
  }

  // Not logged in -> redirect to login
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // Role check (e.g. admin)
  if (requiredRole && userData?.role !== requiredRole) {
    return (
      <div className="min-h-screen pt-24 px-4 sm:px-6 flex items-center justify-center bg-[var(--color-canvas)]">
        <div className="max-w-sm w-full bg-white border border-gray-200 rounded-2xl shadow-sm p-8 text-center">
          <div className="w-12 h-12 bg-red-50 border border-red-100 rounded-xl flex items-center justify-center mx-auto mb-4">
            <ShieldOff className="w-6 h-6 text-red-600" />
          </div>
          <h2 className="font-display text-lg font-bold text-gray-900 mb-1.5">Access Denied</h2>
          <p className="text-gray-500 text-sm mb-4">
            You don&apos;t have permission to access this page.
          </p>
          <Navigate to="/" replace />
        </div>
      </div>
    );
  }

  return children;
};

export default ProtectedRoute;
