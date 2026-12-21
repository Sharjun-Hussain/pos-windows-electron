import React, { Suspense, lazy, useMemo } from 'react';
import { HashRouter, Routes, Route, Navigate, Outlet, useParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuthStore } from '@/shims/next-auth';
import SystemShell from '@/app/(system)/system-shell';

const PageLoader = ({ fullScreen = false }) => (
  <div
    className={`${
      fullScreen ? 'min-h-screen' : 'min-h-[60vh]'
    } w-full flex flex-col items-center justify-center gap-3 bg-background text-foreground`}
  >
    <Loader2 className="w-7 h-7 animate-spin text-emerald-600" />
    {fullScreen && <span className="text-[13px] font-medium text-muted-foreground">Loading CoDesk...</span>}
  </div>
);

const LoginPage = lazy(() => import('@/app/(auth)/login/page'));
const ForgotPasswordPage = lazy(() => import('@/app/(auth)/forgot-password/page'));
const ResetPasswordPage = lazy(() => import('@/app/(auth)/reset-password/page'));
const VerifyTokenPage = lazy(() => import('@/app/(auth)/verify-token/page'));
const DashboardPage = lazy(() => import('@/components/dashboard/DashboardPage'));
const AccountingClientLayout = lazy(() => import('@/components/accounting/layout/AccountingClientLayout'));

// Automatically discover and lazy-load every page inside src/app/(system)
const systemPageModules = import.meta.glob('./app/\\(system\\)/**/page.{js,jsx}');

const systemRoutes = Object.entries(systemPageModules).map(([filePath, loader]) => {
  const routePath = filePath
    .replace('./app/(system)/', '')
    .replace(/\/page\.jsx?$/, '')
    .replace(/\[([^\]]+)\]/g, ':$1');

  return {
    path: routePath,
    Component: lazy(loader),
  };
});

function ProtectedSystemLayout() {
  const status = useAuthStore((s) => s.status);
  if (status !== 'authenticated') {
    return <Navigate to="/login" replace />;
  }
  return (
    <SystemShell>
      <Suspense fallback={<PageLoader />}>
        <Outlet />
      </Suspense>
    </SystemShell>
  );
}

function RouteComponentWrapper({ Component, isAccounting }) {
  const params = useParams();
  if (isAccounting) {
    return (
      <AccountingClientLayout>
        <Component params={params} />
      </AccountingClientLayout>
    );
  }
  return <Component params={params} />;
}

export default function App() {
  const routeElements = useMemo(
    () =>
      systemRoutes.map(({ path, Component }) => {
        const isAccounting = path === 'accounting' || path.startsWith('accounting/');
        return (
          <Route
            key={path}
            path={path}
            element={<RouteComponentWrapper Component={Component} isAccounting={isAccounting} />}
          />
        );
      }),
    []
  );

  return (
    <HashRouter>
      <Suspense fallback={<PageLoader fullScreen />}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/verify-token" element={<VerifyTokenPage />} />

          <Route path="/" element={<ProtectedSystemLayout />}>
            <Route index element={<DashboardPage />} />
            <Route path="dashboard" element={<DashboardPage />} />
            {routeElements}
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </HashRouter>
  );
}
