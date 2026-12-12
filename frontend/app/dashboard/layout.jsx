/** Dashboard content shell; the shared app header lives in the root layout. */
import { AppShell } from '@/components/layout/app-shell';
import { TempPasswordNotice } from '@/components/dashboard/temp-password-notice';
export const metadata = {
    title: 'Dashboard — Invitely',
    description: 'Your invitation dashboard',
};
export default function DashboardLayout({ children }) {
    return (<AppShell>
    <div className="iv-dashboard-shell min-h-screen bg-[var(--iv-ivory)] text-[var(--iv-ink)]">
      <TempPasswordNotice/>
      {/* Page content */}
      <div id="dashboard-content">
        {children}
      </div>
    </div>
    </AppShell>);
}
