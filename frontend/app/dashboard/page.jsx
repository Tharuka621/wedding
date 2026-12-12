import { DashboardHome } from '@/components/dashboard/dashboard-home';
export const metadata = {
    title: 'Dashboard',
    robots: { index: false, follow: false },
};
export default function DashboardPage() {
    return <DashboardHome />;
}
