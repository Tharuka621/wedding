import { notFound } from 'next/navigation';
import { AdminInvitation } from '@/components/admin-invitation';
import { dbAdapter } from '@/lib/db';
export default async function Page({ params }) { const { id } = await params; const invitation = await dbAdapter.getInvitation(id); if (!invitation)
    notFound(); return <AdminInvitation id={id} initial={Object.assign(Object.assign({}, invitation), { guests: await dbAdapter.getGuests(id) })}/>; }
