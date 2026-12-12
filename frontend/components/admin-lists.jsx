'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AddCustomer } from '@/components/admin-customers';

function useRows(url, version = 0) {
  const [rows, setRows] = useState([]);
  useEffect(() => {
    fetch(url)
      .then((response) => response.ok ? response.json() : [])
      .then((data) => setRows(Array.isArray(data) ? data : data.users ?? []))
      .catch(() => setRows([]));
  }, [url, version]);
  return rows;
}

export function UserList() {
  const [filter, setFilter] = useState('all');
  const [version, setVersion] = useState(0);
  const rows = useRows('/api/admin/users', version);
  const shown = rows.filter((user) => filter === 'all' || user.plan === filter || user.status === filter);
  return (
    <>
      <h1 className="mb-4 text-3xl">Users</h1>
      <AddCustomer onCreated={() => setVersion((current) => current + 1)}/>
      <div className="mb-3 flex flex-wrap gap-2 text-xs">
        {['all', 'free', 'pro', 'suspended'].map((value) => (
          <button key={value} onClick={() => setFilter(value)} className="rounded-full border px-3 py-1">
            {value === 'all' ? 'All' : value} · {value === 'all' ? rows.length : rows.filter((user) => user.plan === value || user.status === value).length}
          </button>
        ))}
      </div>
      {!rows.length ? <p className="rounded-xl bg-[var(--iv-cream)] p-5">No users yet.</p> : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead><tr>{['Name', 'Email', 'Phone', 'Plan', 'Status', 'Provider', 'Created'].map((label) => <th className="border-b p-3" key={label}>{label}</th>)}</tr></thead>
            <tbody>{shown.map((user) => <tr key={user.id}>
              <td className="p-3"><Link className="text-[var(--iv-maroon)] underline" href={`/admin/users/${user.id}`}>{user.name}</Link></td>
              <td className="p-3">{user.email}</td>
              <td className="p-3">{String(user.phone ?? '').replace(/^(\d{4})\d+(\d{3})$/, '$1***$2')}</td>
              <td className="p-3">{user.plan}</td><td className="p-3">{user.status}</td><td className="p-3">{user.provider}</td>
              <td className="p-3">{new Date(String(user.created_at ?? '')).toLocaleDateString()}</td>
            </tr>)}</tbody>
          </table>
        </div>
      )}
    </>
  );
}

export function InvitationList() {
  const [filter, setFilter] = useState('all');
  const rows = useRows('/api/admin/invitations');
  const shown = rows.filter((invitation) => filter === 'all' || invitation.status === filter);
  return (
    <>
      <h1 className="mb-4 text-3xl">Invitations</h1>
      <div className="mb-3 flex flex-wrap gap-2 text-xs">{['all', 'draft', 'published', 'suspended', 'archived'].map((value) => (
        <button key={value} onClick={() => setFilter(value)} className="rounded-full border px-3 py-1">{value === 'all' ? 'All' : value} · {value === 'all' ? rows.length : rows.filter((invitation) => invitation.status === value).length}</button>
      ))}</div>
      <div className="grid gap-3">{shown.map((invitation) => <Link href={`/admin/invitations/${invitation.id}`} className="rounded-xl border p-4 hover:bg-[var(--iv-cream)]" key={invitation.id}><strong>{invitation.title}</strong><p className="text-sm text-stone-600">Owner {invitation.userId} · {invitation.templateId} · {invitation.status}</p></Link>)}</div>
    </>
  );
}

export function AuditList() {
  const rows = useRows('/api/admin/audit');
  return <><h1 className="mb-4 text-3xl">Audit log</h1><div className="grid gap-2">{rows.map((entry) => <article key={entry.id} className="rounded-lg bg-[var(--iv-cream)] p-3"><strong>{entry.action}</strong><span className="ml-2 text-sm">{entry.target_type} · {entry.target_id}</span><p className="text-xs text-stone-500">{new Date(String(entry.created_at ?? '')).toLocaleString()} · {entry.admin_id}</p><pre className="overflow-auto text-xs">{entry.details}</pre></article>)}</div></>;
}

export function PaymentList() {
  const [rows, setRows] = useState([]);
  const [notice, setNotice] = useState('');
  const [slipPreview, setSlipPreview] = useState(null);
  const load = () => fetch('/api/admin/payments').then((response) => response.ok ? response.json() : []).then(setRows).catch(() => setRows([]));
  useEffect(() => { void load(); }, []);
  async function review(payment, status) {
    const response = await fetch(`/api/admin/payments/${payment.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }) });
    const result = await response.json().catch(() => ({ error: 'Invalid server response.' }));
    if (!response.ok) return setNotice(result.error || 'Unable to review payment.');
    setNotice(`Payment ${status}.`);
    void load();
  }
  async function viewSlip(payment) {
    try {
      const response = await fetch(`/api/admin/payments/${payment.id}/slip`, { cache: 'no-store' });
      const slip = await response.json();
      if (!response.ok || typeof slip.slip_data !== 'string' || !slip.slip_data.startsWith('data:')) {
        throw new Error(slip.error || 'Payment slip is unavailable.');
      }
      setSlipPreview(slip);
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : 'Unable to load payment slip.');
    }
  }
  return <><h1 className="mb-4 text-3xl">Payment submissions</h1>{notice && <p role="status" className="mb-4 rounded-lg bg-[var(--iv-cream)] p-3 text-sm">{notice}</p>}<div className="grid gap-3">{rows.map((payment) => <article key={payment.id} className="rounded-xl border p-4"><div className="flex flex-wrap justify-between gap-3"><div><h2 className="font-semibold">{payment.user_name} · {payment.email}</h2><p className="text-sm text-stone-600">Invitation {payment.invitation_id} · {payment.package_code} · LKR {Number(payment.amount).toLocaleString()} · {payment.status}</p><p className="text-xs text-stone-500">{payment.slip_name} · {new Date(payment.created_at).toLocaleString()}</p></div><div className="flex gap-2"><button onClick={() => void viewSlip(payment)} className="rounded-lg border px-3 py-2 text-sm">View slip</button>{payment.status === 'pending' && <><button onClick={() => void review(payment, 'approved')} className="rounded-lg bg-emerald-700 px-3 py-2 text-sm text-white">Approve and publish</button><button onClick={() => void review(payment, 'rejected')} className="rounded-lg bg-rose-700 px-3 py-2 text-sm text-white">Reject</button></>}</div></div></article>)}</div>{slipPreview && <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-label="Payment slip preview" onClick={() => setSlipPreview(null)}><div className="relative max-h-[90vh] w-full max-w-4xl rounded-xl bg-white p-3" onClick={(event) => event.stopPropagation()}><button type="button" onClick={() => setSlipPreview(null)} className="absolute right-3 top-3 z-10 rounded-full bg-black px-3 py-1 text-lg text-white" aria-label="Close payment slip">×</button>{slipPreview.slip_type === 'application/pdf' ? <iframe title={slipPreview.slip_name} src={slipPreview.slip_data} className="h-[80vh] w-full rounded-lg"/> : <img src={slipPreview.slip_data} alt={slipPreview.slip_name} className="mx-auto max-h-[80vh] max-w-full object-contain"/>}</div></div>}</>;
}
