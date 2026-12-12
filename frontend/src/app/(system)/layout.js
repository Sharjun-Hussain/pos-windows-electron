import { Suspense } from 'react';
import SystemShell from './system-shell';
import { DashboardLayoutSkeleton } from '../skeletons/dashboard/dashboard-skeleton';

// Server shell: keeps this segment static/streamable. Auth redirects still
// happen in middleware/proxy + SessionGuard; the interactive sidebar,
// guards, and tracking live in the client island below.
export default function AppLayout({ children }) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background">
          <DashboardLayoutSkeleton />
        </div>
      }
    >
      <SystemShell>{children}</SystemShell>
    </Suspense>
  );
}