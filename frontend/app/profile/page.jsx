import { ProfilePage } from '@/components/profile/profile-page';
export const metadata = {
    title: 'Profile',
    robots: { index: false, follow: false },
};
export default function Page() {
    return <ProfilePage />;
}
