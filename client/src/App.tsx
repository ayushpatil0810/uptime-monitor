import { RiPulseLine } from '@remixicon/react';
import { BrowserRouter, Link, Outlet, Route, Routes } from 'react-router-dom';
import { Navbar } from './components/Navbar';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { DashboardPage } from './pages/DashboardPage';
import { LoginPage } from './pages/LoginPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { RegisterPage } from './pages/RegisterPage';

function AuthLayout() {
  return (
    <main className="flex min-h-dvh items-center justify-center px-5 py-12">
      <div className="flex w-full max-w-md flex-col gap-6">
        <div className="flex items-center justify-center gap-3">
          <span className="rounded-xl bg-background-secondary-default p-2 text-foreground-icon-primary">
            <RiPulseLine className="size-5" aria-hidden />
          </span>
          <span className="text-headline-medium">Service Uptime Monitor</span>
        </div>
        <section className="rounded-3xl border border-border-button-default bg-background-primary-default p-6 shadow-card sm:p-8">
          <Outlet />
        </section>
      </div>
    </main>
  );
}

function MonitorRoute({ detail = false }: { detail?: boolean }) {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-5 py-10">
      <h1 className="text-title-2-medium">{detail ? 'Monitor details' : 'Monitors'}</h1>
      {detail && <Link className="text-body-medium underline" to="/">Back to monitors</Link>}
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
            <Route element={<ProtectedRoute />}>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/monitors/:id" element={<MonitorRoute detail />} />
            </Route>
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
