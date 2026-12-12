import { AdminUser } from '@/components/admin-user';
export default async function Page({ params }) { const { id } = await params; return <AdminUser id={id}/>; }
