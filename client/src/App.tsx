import { lazy, Suspense } from 'react';
import { BrowserRouter, Outlet, Route, Routes } from 'react-router-dom';
import { Spinner } from '@/components/base/spinner/spinner';
import { Navbar } from './components/Navbar';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { LoginPage } from './pages/LoginPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { RegisterPage } from './pages/RegisterPage';

const DashboardPage = lazy(() => import('./pages/DashboardPage').then(({ DashboardPage }) => ({
  default: DashboardPage,
})));
const MonitorDetailPage = lazy(() => import('./pages/MonitorDetailPage').then(({ MonitorDetailPage }) => ({
  default: MonitorDetailPage,
})));

function AuthLayout() {
  return (
    <main className="flex min-h-dvh items-center justify-center px-5 py-12">
      <Outlet />
    </main>
  );
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <div className="min-h-dvh bg-background-full text-text-primary">
          <Navbar />
          <Routes>
            <Route element={<AuthLayout />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
            </Route>
            <Route element={
              <Suspense fallback={<main className="flex justify-center py-12"><Spinner aria-label="Loading page" /></main>}>
                <ProtectedRoute />
              </Suspense>
            }>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/monitors/:id" element={<MonitorDetailPage />} />
            </Route>
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
