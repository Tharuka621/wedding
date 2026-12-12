'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { INVITATION_PACKAGES } from '@/lib/packages';

const FIELD = 'mt-1 w-full rounded-lg border px-3 py-2 text-sm';
const eventDate = (date) => new Date(`${date}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

export function AddCustomer({ onCreated }) {
  const [open, setOpen] = useState(false);
  const [details, setDetails] = useState({ name: '', email: '', phone: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [created, setCreated] = useState(null);
  const [copied, setCopied] = useState(false);
  const update = (key) => (event) => setDetails((current) => ({ ...current, [key]: event.target.value }));

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/admin/users', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(details) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Unable to create the customer.');
      setCreated(result);
      onCreated();
      setCopied(false);
      setDetails({ name: '', email: '', phone: '' });
      setOpen(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to create the customer.');
    } finally {
      setBusy(false);
    }
  }
  async function copy() {
    await navigator.clipboard.writeText(created.tempPassword).then(() => setCopied(true)).catch(() => setCopied(false));
  }

  return (
    <div className="mb-5">
      {!open && <button onClick={() => setOpen(true)} className="rounded-lg bg-[var(--iv-maroon)] px-4 py-2 text-sm text-white">+ Add customer</button>}
      {open && (
        <form onSubmit={submit} className="rounded-xl border p-4">
          <h2 className="font-semibold">Add customer</h2>
          <p className="mt-1 text-sm text-stone-600">A temporary password is created and emailed to the customer.</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <label className="text-sm">Name<input required maxLength={120} value={details.name} onChange={update('name')} className={FIELD}/></label>
            <label className="text-sm">Email<input required type="email" maxLength={254} value={details.email} onChange={update('email')} className={FIELD}/></label>
            <label className="text-sm">Phone (optional)<input maxLength={40} value={details.phone} onChange={update('phone')} className={FIELD}/></label>
          </div>
          {error && <p role="alert" className="mt-3 rounded-lg bg-rose-50 p-3 text-sm text-rose-900">{error}</p>}
          <div className="mt-3 flex gap-2">
            <button disabled={busy} className="rounded-lg bg-[var(--iv-maroon)] px-4 py-2 text-sm text-white disabled:opacity-60">{busy ? 'Creating…' : 'Create customer'}</button>
            <button type="button" onClick={() => setOpen(false)} className="rounded-lg border px-4 py-2 text-sm">Cancel</button>
          </div>
        </form>
      )}
      {created && (
        <section role="status" className="mt-4 rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-950">
          <h2 className="font-semibold">{created.user.name} was created</h2>
          <p className="mt-1">{created.emailSent ? `The login details were emailed to ${created.user.email}.` : `The email could not be sent, so please send these login details to ${created.user.email} yourself.`}</p>
          <p className="mt-3">Temporary password: <code data-testid="temp-password" className="rounded bg-white px-2 py-1 text-base">{created.tempPassword}</code> <button onClick={() => void copy()} className="ml-1 rounded border border-emerald-400 px-2 py-1">{copied ? 'Copied' : 'Copy'}</button></p>
          <p className="mt-2 text-xs">This password is shown only once.</p>
          <Link href={`/admin/users/${created.user.id}`} className="mt-3 inline-block rounded-lg bg-emerald-800 px-4 py-2 text-white">Create their invitation →</Link>
        </section>
      )}
    </div>
  );
}

export function CreateInvitationForCustomer({ customerId }) {
  const [templates, setTemplates] = useState([]);
  const [template, setTemplate] = useState('');
  const [packageCode, setPackageCode] = useState('standard');

  useEffect(() => {
    fetch('/api/admin/templates').then((response) => (response.ok ? response.json() : [])).then((rows) => {
      const enabled = rows.filter((row) => row.enabled);
      setTemplates(enabled);
      setTemplate((current) => current || enabled[0]?.id || '');
    }).catch(() => setTemplates([]));
  }, []);

  return (
    <section className="mb-6 rounded-xl border p-4">
      <h2 className="font-semibold">Create an invitation for this customer</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="text-sm">Design<select value={template} onChange={(event) => setTemplate(event.target.value)} className={FIELD}>{templates.map((row) => <option key={row.id} value={row.id}>{row.name} · {row.category.replace('_', ' ')}</option>)}</select></label>
        <label className="text-sm">Package<select value={packageCode} onChange={(event) => setPackageCode(event.target.value)} className={FIELD}>{Object.entries(INVITATION_PACKAGES).map(([code, item]) => <option key={code} value={code}>{item.name} · LKR {item.amount.toLocaleString()}</option>)}</select></label>
      </div>
      {template && <Link href={`/admin/users/${customerId}/invitations/new?template=${encodeURIComponent(template)}&package=${packageCode}`} className="mt-3 inline-block rounded-lg bg-[var(--iv-maroon)] px-4 py-2 text-sm text-white">Open editor</Link>}
    </section>
  );
}

/** Deleting cannot be undone, so the admin must type the customer's email (or name, if they have no email). */
function DeleteDialog({ customer, requiresOverride, onClose, onDeleted }) {
  const expected = customer.email || customer.name;
  const [confirmation, setConfirmation] = useState('');
  const [override, setOverride] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const canDelete = confirmation.trim().toLowerCase() === expected.toLowerCase() && (!requiresOverride || override);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`/api/admin/users/${customer.id}`, { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ confirmation, force: requiresOverride && override }) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Unable to delete the customer data.');
      onDeleted(result);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to delete the customer data.');
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label={`Delete data for ${customer.name}`}>
      <form onSubmit={submit} className="w-full max-w-lg rounded-xl bg-white p-5 text-sm">
        <h2 className="text-lg font-semibold text-rose-900">Permanently delete {customer.name}&apos;s data?</h2>
        <p className="mt-2 font-medium">This cannot be undone. These will be deleted:</p>
        <ul className="mt-1 list-disc pl-5"><li>Their account and login</li><li>All their invitations, and the links will stop working</li><li>All guests and RSVP replies</li><li>Payment slips, and payment details that identify them</li></ul>
        <p className="mt-2">Kept: only the payment amount, package, status, date and reference, with no name or contact details.</p>
        {requiresOverride && <label className="mt-3 flex gap-2 rounded-lg bg-amber-50 p-3 text-amber-950"><input type="checkbox" checked={override} onChange={(event) => setOverride(event.target.checked)}/><span>This customer has an event that has not passed, or no event date. I still want to delete their data.</span></label>}
        <label className="mt-3 block">Type <strong>{expected}</strong> to confirm<input autoFocus value={confirmation} onChange={(event) => setConfirmation(event.target.value)} autoComplete="off" className={FIELD}/></label>
        {error && <p role="alert" className="mt-3 rounded-lg bg-rose-50 p-3 text-rose-900">{error}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg border px-4 py-2">Cancel</button>
          <button disabled={!canDelete || busy} className="rounded-lg bg-rose-700 px-4 py-2 text-white disabled:opacity-40">{busy ? 'Deleting…' : 'Delete permanently'}</button>
        </div>
      </form>
    </div>
  );
}

export function DeleteCustomerButton({ customer, invitations }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const today = new Date().toLocaleDateString('en-CA');
  const allPassed = invitations.length > 0 && invitations.every((invitation) => /^\d{4}-\d{2}-\d{2}$/.test(invitation.customData?.date ?? '') && invitation.customData.date < today);
  return (
    <section className="mt-7 rounded-xl border border-rose-200 p-4">
      <h2 className="font-semibold text-rose-900">Delete customer data</h2>
      <p className="mt-1 text-sm text-stone-600">Use this after their event has passed. It removes all of their personal data.</p>
      <button onClick={() => setOpen(true)} className="mt-3 rounded-lg border border-rose-400 px-4 py-2 text-sm text-rose-800">Delete customer data…</button>
      {open && <DeleteDialog customer={customer} requiresOverride={!allPassed} onClose={() => setOpen(false)} onDeleted={() => router.push('/admin/cleanup')}/>}
    </section>
  );
}

export function CleanupPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(null);
  const [notice, setNotice] = useState('');

  async function load() {
    try {
      const response = await fetch('/api/admin/cleanup', { cache: 'no-store' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Unable to load customers.');
      setData(result);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load customers.');
    }
  }
  useEffect(() => { void load(); }, []); // eslint-disable-line react-hooks/set-state-in-effect

  function deleted(customer, result) {
    setDeleting(null);
    setNotice(`${customer.name}'s data was deleted: ${result.invitations} invitation(s), ${result.guests} guest(s). ${result.archivedPayments} payment record(s) kept without personal details.`);
    void load();
  }

  if (error) return <p role="alert">{error}</p>;
  if (!data) return <p>Loading…</p>;
  return (
    <>
      <h1 className="mb-1 text-3xl">Data cleanup</h1>
      <p className="mb-4 text-sm text-stone-600">Customers whose events have all passed. Nothing is deleted automatically.</p>
      {notice && <p role="status" className="mb-4 rounded-lg bg-[var(--iv-cream)] p-3 text-sm">{notice}</p>}
      {!data.customers.length ? <p className="rounded-xl bg-[var(--iv-cream)] p-5 text-sm">No customers are ready for deletion.</p> : (
        <div className="grid gap-3">{data.customers.map((customer) => (
          <article key={customer.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4">
            <div>
              <Link href={`/admin/users/${customer.id}`} className="font-semibold text-[var(--iv-maroon)] underline">{customer.name}</Link>
              <p className="text-sm text-stone-600">{customer.email} · last event {eventDate(customer.lastEventDate)}</p>
              <p className="text-xs text-stone-500">{customer.invitations.map((invitation) => invitation.title).join(', ')} · {customer.guests} guest(s)</p>
            </div>
            <button onClick={() => setDeleting(customer)} className="rounded-lg border border-rose-400 px-4 py-2 text-sm text-rose-800">Delete data…</button>
          </article>
        ))}</div>
      )}
      {deleting && <DeleteDialog customer={deleting} requiresOverride={false} onClose={() => setDeleting(null)} onDeleted={(result) => deleted(deleting, result)}/>}

      <h2 className="mb-1 mt-8 text-xl">Kept payment records</h2>
      <p className="mb-3 text-sm text-stone-600">Payments from deleted customers, with no personal details.</p>
      {!data.archiveAvailable ? <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Payment records could not be loaded. Check that the backend is running.</p> : !data.archive.length ? <p className="rounded-xl bg-[var(--iv-cream)] p-5 text-sm">No records yet.</p> : (
        <div className="overflow-x-auto"><table className="w-full text-left text-sm">
          <thead><tr>{['Reference', 'Package', 'Amount', 'Status', 'Paid'].map((label) => <th className="border-b p-3" key={label}>{label}</th>)}</tr></thead>
          <tbody>{data.archive.map((payment) => <tr key={payment.reference}><td className="p-3 font-mono text-xs">{payment.reference}</td><td className="p-3">{payment.package_code}</td><td className="p-3">{payment.currency} {Number(payment.amount).toLocaleString()}</td><td className="p-3">{payment.status}</td><td className="p-3">{new Date(payment.paid_at).toLocaleDateString()}</td></tr>)}</tbody>
        </table></div>
      )}
    </>
  );
}
