import { Navigate, Outlet } from 'react-router-dom';
import { Spinner } from '@/components/base/spinner/spinner';
import { useAuth } from '../hooks/useAuth';

export function ProtectedRoute() {
  const { user, isInitializing } = useAuth();

  if (isInitializing) {
    return (
      <main className="flex min-h-dvh items-center justify-center">
        <Spinner aria-label="Checking your session" size="lg" />
      </main>
    );
  }

  return user ? <Outlet /> : <Navigate to="/login" replace />;
}
