import { notFound, redirect } from 'next/navigation';
import { dbAdapter } from '@/lib/db';
export default async function Page({ params }) {
    const { token } = await params;
    if (!/^[23456789abcdefghjkmnpqrstuvwxyz]{8}$/.test(token))
        notFound();
    const guest = await dbAdapter.getGuestByCode(token);
    if (!guest)
        notFound();
    redirect(`/s/${encodeURIComponent(token)}`);
}
