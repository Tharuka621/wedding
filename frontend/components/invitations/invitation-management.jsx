'use client';
import Papa from 'papaparse';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { addGuest, addGuests, deleteGuest, getCommonInvitationUrl, getGuestInvitationUrl, normalizeSriLankanPhone, revokeGuestLink, updateGuest, updateInvitation } from '@/lib/invitations';
import { getInvitationPackage } from '@/lib/packages';
import { DEFAULT_WHATSAPP_MESSAGES, MAX_WHATSAPP_MESSAGE_LENGTH, WHATSAPP_PLACEHOLDERS, fillWhatsappMessage, savedWhatsappMessage } from '@/lib/whatsapp-messages';
import { uploadInvitationPhoto } from '@/lib/storage';
import { getPartyLimit, isRsvpClosed } from '@/lib/rsvp-rules';
import { ExtendDeadlineForm, GuestRsvpForm } from './rsvp-host-forms';
// Slip photos are resized before upload so they fit the server's 4.5 MB request limit.
const SLIP_PHOTO_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const STATUS_LABEL = {
    pending: 'No reply', attending: 'Attending', not_attending: 'Not attending', maybe: 'Maybe',
};
function guestLink(_invitation, guest) {
    return getGuestInvitationUrl(guest);
}
function whatsappLink(guest, message) {
    return `https://wa.me/${guest.phone.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`;
}
function statusClass(status) {
    const classes = {
        pending: 'iv-status-pending', attending: 'iv-status-attending',
        not_attending: 'iv-status-declined', maybe: 'iv-status-maybe',
    };
    return classes[status];
}
export function InvitationManagement({ invitation, guests, onGuestsChange, onInvitationChange }) {
    var _a, _b, _c, _d, _e, _f, _g;
    const [filter, setFilter] = useState('all');
    const [search, setSearch] = useState('');
    const [addOpen, setAddOpen] = useState(false);
    const [editing, setEditing] = useState(null);
    // The guest whose reply the host is recording, and whether the host is choosing a new reply-by date.
    const [settingRsvp, setSettingRsvp] = useState(null);
    const [extending, setExtending] = useState(false);
    const [queue, setQueue] = useState(null);
    const [queueIndex, setQueueIndex] = useState(0);
    // Before a bulk send, the owner checks or rewords the message: { kind: 'invite' | 'reminder', list }.
    const [composer, setComposer] = useState(null);
    const [draft, setDraft] = useState('');
    const [savingMessage, setSavingMessage] = useState(false);
    const [notice, setNotice] = useState('');
    const [publishing, setPublishing] = useState(false);
    const [paymentOpen, setPaymentOpen] = useState(false);
    const [payment, setPayment] = useState(null);
    const [packageCode, setPackageCode] = useState(invitation.customData?.packageCode || 'basic');
    const [slip, setSlip] = useState(null);
    const [whatsappOpened, setWhatsappOpened] = useState(false);
    const selectedPackage = getInvitationPackage(packageCode);
    useEffect(() => {
        fetch(`/api/payments?invitationId=${encodeURIComponent(invitation.id)}`)
            .then((response) => response.ok ? response.json() : null)
            .then(setPayment)
            .catch(() => setPayment(null));
    }, [invitation.id]);
    const canShare = invitation.status === 'published';
    const rsvpClosed = isRsvpClosed(invitation.customData.rsvpDeadline);
    async function submitPayment() {
        if (!slip)
            return setNotice('Upload your payment slip before submitting.');
        // Photos are resized below. A PDF is sent as it is, and the server accepts about 2.8 MB of file.
        const resizable = SLIP_PHOTO_TYPES.has(slip.type);
        if (!resizable && slip.size > 2.8 * 1024 * 1024)
            return setNotice('The payment slip must be 2.8 MB or smaller. Upload a photo or screenshot instead.');
        if (!whatsappOpened)
            return setNotice('Open WhatsApp and send your payment slip before submitting.');
        setPublishing(true);
        try {
            const slipData = resizable
                ? await uploadInvitationPhoto(slip, { maxDataUrlLength: 2500000 })
                : await new Promise((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onload = () => resolve(String(reader.result));
                    reader.onerror = () => reject(new Error('Could not read the payment slip.'));
                    reader.readAsDataURL(slip);
                });
            const response = await fetch('/api/payments', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ invitationId: invitation.id, packageCode, slipData, slipName: slip.name, slipType: resizable ? slipData.slice(5, slipData.indexOf(";")) : slip.type }),
            });
            const result = await response.json();
            if (!response.ok)
                throw new Error(result.error || 'Could not submit payment.');
            setPayment(result);
            setPaymentOpen(false);
            setNotice('Payment slip submitted. Your invitation will publish after admin approval.');
        }
        catch (cause) {
            setNotice(cause instanceof Error ? cause.message : 'Could not publish this invitation.');
        }
        finally {
            setPublishing(false);
        }
    }
    function openPaymentWhatsApp() {
        if (!slip)
            return setNotice('Upload your payment slip first.');
        const adminPhone = process.env.NEXT_PUBLIC_WHATSAPP_ADMIN_PHONE?.replace(/\D/g, '');
        if (!adminPhone)
            return setNotice('WhatsApp administrator number is not configured. Please contact support.');
        const message = `Hello, I am sending the payment slip for my Invitely invitation "${invitation.title}". Package: ${packageCode}. Please review my payment and approve my invitation. I will attach the payment slip in this WhatsApp chat.`;
        window.open(`https://wa.me/${adminPhone}?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
        setWhatsappOpened(true);
        setNotice('WhatsApp opened. Select the administrator, attach the same payment slip, and send it.');
    }
    const count = (status) => guests.filter((guest) => guest.rsvpStatus === status).length;
    const attending = guests.filter((guest) => guest.rsvpStatus === 'attending');
    const headcount = attending.reduce((sum, guest) => { var _a; return sum + ((_a = guest.partySize) !== null && _a !== void 0 ? _a : 1); }, 0);
    const stats = [
        { label: 'Invited', value: guests.length },
        { label: 'Opened', value: guests.filter((guest) => Boolean(guest.openedAt)).length },
        { label: 'Attending', value: count('attending') },
        { label: 'Not attending', value: count('not_attending') },
        { label: 'Maybe', value: count('maybe') },
        { label: 'No reply', value: count('pending') },
        { label: 'Total headcount', value: headcount },
    ];
    const filteredGuests = useMemo(() => guests.filter((guest) => {
        const matchesStatus = filter === 'all' || guest.rsvpStatus === filter;
        const matchesName = guest.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase());
        return matchesStatus && matchesName;
    }), [filter, guests, search]);
    function exportCsv() {
        const csvValue = (value) => {
            const safe = /^[=+\-@\t\r]/.test(String(value)) ? `'${value}` : String(value);
            return `"${safe.replace(/"/g, '""')}"`;
        };
        const rows = [
            ['Name', 'Phone', 'Status', 'Party size', 'Message', 'Responded date'],
            ...filteredGuests.map((guest) => {
                var _a, _b;
                return [
                    guest.name,
                    guest.phone,
                    STATUS_LABEL[guest.rsvpStatus],
                    (_a = guest.partySize) !== null && _a !== void 0 ? _a : '',
                    (_b = guest.rsvpMessage) !== null && _b !== void 0 ? _b : '',
                    guest.respondedAt ? new Date(guest.respondedAt).toISOString() : '',
                ];
            }),
        ];
        const csv = `\ufeff${rows.map((row) => row.map((value) => csvValue(value)).join(',')).join('\r\n')}`;
        const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = `${invitation.slug || invitation.id}-guests.csv`;
        anchor.click();
        URL.revokeObjectURL(url);
        setNotice(`Exported ${filteredGuests.length} guest${filteredGuests.length === 1 ? '' : 's'} from the current filter.`);
    }
    const buildQueue = (list, reminder = false) => {
        if (!canShare)
            return setNotice('Publish this invitation before sharing guest links.');
        if (!list.length)
            return setNotice('There are no guests to send to.');
        const kind = reminder ? 'reminder' : 'invite';
        setComposer({ kind, list: list.filter((guest) => !guest.revoked) });
        setDraft(savedWhatsappMessage(invitation, kind));
    };
    const draftProblem = !draft.trim() ? 'Write a message first.' : draft.length > MAX_WHATSAPP_MESSAGE_LENGTH ? `Keep the message to ${MAX_WHATSAPP_MESSAGE_LENGTH} characters or fewer.` : '';
    /** Saves the wording with the invitation, so the next send starts from it. Returns whether it worked. */
    async function saveMessage() {
        if (!composer || draftProblem)
            return false;
        if (draft === savedWhatsappMessage(invitation, composer.kind))
            return true;
        setSavingMessage(true);
        try {
            const updated = await updateInvitation(invitation.id, { whatsappMessages: { [composer.kind]: draft } });
            onInvitationChange?.(updated);
            setNotice('Message saved.');
            return true;
        }
        catch (cause) {
            setNotice(cause instanceof Error ? cause.message : 'Could not save the message.');
            return false;
        }
        finally {
            setSavingMessage(false);
        }
    }
    async function startSending() {
        if (!composer || !(await saveMessage()))
            return;
        if (!composer.list.length) {
            setComposer(null);
            return setNotice('There are no guests to send to.');
        }
        setQueue(composer.list.map((guest) => ({ guest, message: fillWhatsappMessage(draft, { name: guest.name, title: invitation.title, link: guestLink(invitation, guest) }) })));
        setQueueIndex(0);
        setComposer(null);
    }
    async function copyLink(guest) {
        if (!canShare)
            return setNotice('Publish this invitation before sharing guest links.');
        try {
            await navigator.clipboard.writeText(guestLink(invitation, guest));
            setNotice(`Personal link copied for ${guest.name}.`);
        }
        catch (cause) {
            setNotice(cause instanceof Error ? cause.message : 'Unable to access the clipboard.');
        }
    }
    async function copyCommonLink() {
        if (!canShare)
            return setNotice('Publish this invitation before sharing guest links.');
        try {
            const link = getCommonInvitationUrl(invitation);
            await navigator.clipboard.writeText(link);
            setNotice('Common invitation link copied.');
        }
        catch (cause) {
            setNotice(cause instanceof Error ? cause.message : 'Unable to create the invitation link.');
        }
    }
    async function openWhatsApp(guest) {
        if (!canShare)
            return setNotice('Publish this invitation before sharing guest links.');
        const popup = window.open('about:blank', '_blank');
        if (popup)
            popup.opener = null;
        try {
            const link = guestLink(invitation, guest);
            const message = fillWhatsappMessage(savedWhatsappMessage(invitation, 'invite'), { name: guest.name, title: invitation.title, link });
            const target = whatsappLink(guest, message);
            if (popup)
                popup.location.href = target;
            else
                setNotice('Allow pop-ups to open WhatsApp, or copy the personal link.');
        }
        catch (cause) {
            popup === null || popup === void 0 ? void 0 : popup.close();
            setNotice(cause instanceof Error ? cause.message : 'Could not create the invitation link.');
        }
    }
    async function removeGuest(guest) {
        if (!window.confirm(`Delete ${guest.name} from this invitation?`))
            return;
        await deleteGuest(guest.id);
        onGuestsChange(guests.filter((item) => item.id !== guest.id));
        setNotice(`${guest.name} was removed.`);
    }
    async function revoke(guest) {
        try {
            const updated = await revokeGuestLink(guest.id);
            onGuestsChange(guests.map((item) => item.id === updated.id ? updated : item));
            setNotice(`Personal link revoked for ${guest.name}.`);
        }
        catch (cause) {
            setNotice(cause instanceof Error ? cause.message : 'Could not revoke this link.');
        }
    }
    async function saveGuestRsvp(reply) {
        const updated = await updateGuest(settingRsvp.id, reply);
        onGuestsChange(guests.map((item) => item.id === updated.id ? updated : item));
        setSettingRsvp(null);
        setNotice(`${updated.name}: ${STATUS_LABEL[updated.rsvpStatus]}${updated.rsvpStatus === 'attending' ? `, party of ${updated.partySize}` : ''}.`);
    }
    async function saveDeadline(rsvpDeadline) {
        const updated = await updateInvitation(invitation.id, { rsvpDeadline });
        onInvitationChange?.(updated);
        setExtending(false);
        setNotice(`Guests can reply until ${formatDate(`${rsvpDeadline}T12:00:00`)}. You can now send a reminder.`);
    }
    async function saveGuest(event) {
        var _a, _b, _c, _d, _e, _f, _g;
        event.preventDefault();
        if (!editing)
            return;
        const form = new FormData(event.currentTarget);
        const name = String((_a = form.get('name')) !== null && _a !== void 0 ? _a : '').trim();
        const phone = normalizeSriLankanPhone(String((_b = form.get('phone')) !== null && _b !== void 0 ? _b : ''));
        if (!name || !/^947\d{8}$/.test(phone))
            return setNotice('Enter a name and valid Sri Lankan mobile number.');
        const partyLimitValue = String((_c = form.get('maxPartySize')) !== null && _c !== void 0 ? _c : '').trim();
        const maxPartySize = partyLimitValue ? Number(partyLimitValue) : (_d = invitation.customData.maxPartySize) !== null && _d !== void 0 ? _d : 6;
        if (maxPartySize !== undefined && (!Number.isInteger(maxPartySize) || maxPartySize < 1 || maxPartySize > ((_e = invitation.customData.maxPartySize) !== null && _e !== void 0 ? _e : 6)))
            return setNotice(`Guest party limit must be between 1 and ${(_f = invitation.customData.maxPartySize) !== null && _f !== void 0 ? _f : 6}.`);
        const updated = await updateGuest(editing.id, { name, phone, email: String((_g = form.get('email')) !== null && _g !== void 0 ? _g : '').trim() || undefined, maxPartySize });
        onGuestsChange(guests.map((item) => item.id === updated.id ? updated : item));
        setEditing(null);
        setNotice('Guest details updated.');
    }
    return (<section className="mt-8 space-y-6">
      {!canShare && <div role="status" className="flex flex-col gap-3 rounded-xl border border-amber-800 bg-amber-950/40 p-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="font-semibold text-amber-200">This invitation is a draft</p><p className="mt-1 text-sm text-amber-100/70">{payment?.status === 'pending' ? 'Payment is waiting for admin approval.' : 'Choose a package and submit your payment slip to publish.'}</p></div>{payment?.status !== 'pending' && <button type="button" onClick={() => setPaymentOpen(true)} className="shrink-0 rounded-lg bg-amber-400 px-4 py-2.5 text-sm font-semibold text-[var(--iv-deep)] hover:bg-amber-300">Pay and publish</button>}</div>}
      {paymentOpen && <div className="rounded-2xl border border-[var(--iv-gold-soft)] bg-[var(--iv-cream)] p-5"><h2 className="text-lg font-semibold">Publish your invitation</h2><p className="mt-1 text-sm text-[var(--iv-muted)]">Follow these simple steps. An admin will review your payment before publishing.</p><ol className="mt-4 grid gap-2 text-sm"><li className="rounded-lg bg-[var(--iv-ivory)] p-3"><strong>1. Choose a package</strong><span className="mt-1 block text-[var(--iv-muted)]">Select the package you want below.</span></li><li className="rounded-lg bg-[var(--iv-ivory)] p-3"><strong>2. Make payment and upload the slip</strong><span className="mt-1 block text-[var(--iv-muted)]">Pay using the details below, then choose the receipt image or PDF.</span></li><li className="rounded-lg bg-[var(--iv-ivory)] p-3"><strong>3. Send the slip on WhatsApp</strong><span className="mt-1 block text-[var(--iv-muted)]">Open WhatsApp, choose the administrator, attach the same slip, and send it.</span></li></ol><div className="mt-4 rounded-lg border border-[var(--iv-gold-soft)] bg-[var(--iv-ivory)] p-4 text-sm"><p className="font-semibold">Payment details</p><p className="mt-2">Account name: Tharuka</p><p>Account number: 0000000000</p><p>Branch: Kurunegala</p></div>      <div className="mt-4 rounded-lg border border-amber-400 bg-amber-400/20 p-3"><strong>{selectedPackage.name} package</strong><span className="block text-sm">LKR {selectedPackage.amount.toLocaleString()}</span><span className="mt-1 block text-xs text-[var(--iv-muted)]">This package was selected before editing your invitation.</span></div><input type="file" accept="image/*,.pdf" onChange={(event) => { setSlip(event.target.files?.[0] || null); setWhatsappOpened(false); }} className="mt-4 block w-full rounded-lg border border-[var(--iv-gold-soft)] p-3 text-sm"/>{slip && <p className="mt-2 text-xs text-emerald-700">Receipt selected: {slip.name}</p>}<button type="button" onClick={openPaymentWhatsApp} disabled={!slip} className="mt-4 w-full rounded-lg bg-[#25D366] px-4 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{whatsappOpened ? 'WhatsApp opened — send the slip there' : 'Open WhatsApp and send payment slip'}</button><label className="mt-3 flex items-start gap-2 text-sm"><input type="checkbox" checked={whatsappOpened} onChange={(event) => setWhatsappOpened(event.target.checked)} className="mt-1" /><span>I sent the payment slip to the administrator on WhatsApp.</span></label><div className="mt-4 flex justify-end gap-2"><button type="button" onClick={() => setPaymentOpen(false)} className="rounded-lg border px-4 py-2">Cancel</button><button type="button" onClick={() => void submitPayment()} disabled={publishing || !slip || !whatsappOpened} className="rounded-lg bg-amber-400 px-4 py-2 font-semibold text-[var(--iv-deep)] disabled:cursor-not-allowed disabled:opacity-50">{publishing ? 'Submitting…' : 'Submit for admin review'}</button></div></div>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-7">
        {stats.map((stat) => <article key={stat.label} className="rounded-xl border border-[var(--iv-gold-soft)] bg-[var(--iv-cream)] p-4"><p className="text-xs text-[var(--iv-muted)]">{stat.label}</p><p className="mt-2 text-2xl font-semibold text-[var(--iv-ivory)]">{stat.value}</p></article>)}
      </div>

      {rsvpClosed && canShare && <div className="flex flex-col gap-3 rounded-xl border border-[var(--iv-gold)] bg-[var(--iv-cream)] p-4 text-[var(--iv-ink)] sm:flex-row sm:items-center sm:justify-between"><div><p className="font-semibold">RSVP deadline passed on {formatDate(`${invitation.customData.rsvpDeadline}T12:00:00`)}</p><p className="mt-1 text-sm">{count('pending') ? `${count('pending')} guest${count('pending') === 1 ? ' has' : 's have'} not replied. ` : ''}Guests can no longer reply. Extend the deadline to send reminders, or use “Set RSVP” to record a late reply yourself.</p></div><button type="button" onClick={() => setExtending(true)} className="shrink-0 rounded-lg bg-[var(--iv-maroon)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--iv-deep)]">Extend deadline</button></div>}

      <div className="flex flex-col gap-3 rounded-2xl border border-[var(--iv-gold-soft)] bg-[var(--iv-cream)] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div><h2 className="text-lg font-semibold">Guest list</h2><p className="mt-1 text-sm text-[var(--iv-muted)]">Manage invitations and track replies.</p></div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={exportCsv} disabled={!filteredGuests.length} className="rounded-lg border border-[var(--iv-gold-soft)] px-4 py-2.5 text-sm font-medium hover:bg-[var(--iv-cream)] disabled:cursor-not-allowed disabled:opacity-40">Export CSV</button>
          <button type="button" onClick={() => void copyCommonLink()} disabled={!canShare} title={!canShare ? 'Publish this invitation before sharing' : undefined} className="rounded-lg border border-[var(--iv-gold-soft)] px-4 py-2.5 text-sm font-medium hover:bg-[var(--iv-cream)] disabled:cursor-not-allowed disabled:opacity-40">Copy common link</button>
          <button type="button" onClick={() => buildQueue(guests)} disabled={!canShare} title={!canShare ? 'Publish this invitation before sharing' : undefined} className="rounded-lg border border-[var(--iv-gold-soft)] px-4 py-2.5 text-sm font-medium hover:bg-[var(--iv-cream)] disabled:cursor-not-allowed disabled:opacity-40">Send to all</button>
          {!rsvpClosed && <button type="button" onClick={() => buildQueue(guests.filter((guest) => guest.rsvpStatus === 'pending'), true)} disabled={!canShare || !guests.some((guest) => guest.rsvpStatus === 'pending')} className="rounded-lg border border-[var(--iv-gold-soft)] px-4 py-2.5 text-sm font-medium hover:bg-[var(--iv-cream)] disabled:cursor-not-allowed disabled:opacity-40">Send reminder</button>}
          <button type="button" onClick={() => setAddOpen(true)} className="rounded-lg bg-amber-400 px-4 py-2.5 text-sm font-semibold text-[var(--iv-deep)] hover:bg-amber-300">＋ Add guests</button>
        </div>
      </div>

      {notice && <div role="status" className="flex items-center justify-between rounded-lg border border-[var(--iv-gold-soft)] bg-[var(--iv-cream)] px-4 py-3 text-sm text-[var(--iv-muted)]"><span>{notice}</span><button onClick={() => setNotice('')} aria-label="Dismiss message" className="ml-4 text-[var(--iv-muted)] hover:text-[var(--iv-ivory)]">×</button></div>}

      <div className="flex flex-col gap-3 sm:flex-row">
        <label className="relative flex-1"><span className="sr-only">Search guests by name</span><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search guests by name…" className="w-full rounded-lg border border-[var(--iv-gold-soft)] bg-[var(--iv-cream)] px-4 py-3 text-sm text-[var(--iv-ivory)] placeholder:text-[var(--iv-muted)] focus:border-[var(--iv-gold)] focus:outline-none"/></label>
        <label className="sm:w-52"><span className="sr-only">Filter guests by RSVP status</span><select value={filter} onChange={(event) => setFilter(event.target.value)} className="w-full rounded-lg border border-[var(--iv-gold-soft)] bg-[var(--iv-cream)] px-3 py-3 text-sm text-[var(--iv-ivory)] focus:border-[var(--iv-gold)] focus:outline-none"><option value="all">All RSVP statuses</option><option value="pending">No reply</option><option value="attending">Attending</option><option value="not_attending">Not attending</option><option value="maybe">Maybe</option></select></label>
      </div>

      <div className="hidden overflow-x-auto rounded-2xl border border-[var(--iv-gold-soft)] md:block">
        <table className="w-full min-w-[1050px] border-collapse text-left text-sm">
          <thead className="bg-[var(--iv-cream)] text-xs uppercase tracking-wide text-[var(--iv-muted)]"><tr>{['Guest', 'Phone', 'RSVP', 'Party size', 'Guest limit', 'Message', 'Responded', 'Actions'].map((label) => <th key={label} className="px-4 py-3 font-medium">{label}</th>)}</tr></thead>
          <tbody className="divide-y divide-[var(--iv-gold-soft)] bg-[var(--iv-ivory)]">{filteredGuests.map((guest) => { var _a, _b, _c; return <tr key={guest.id} className="text-[var(--iv-muted)]"><td className="px-4 py-4"><div className="font-medium text-[var(--iv-ivory)]">{guest.name}</div><button disabled={!canShare} onClick={() => void copyLink(guest)} className="mt-1 text-xs text-sky-300 hover:underline disabled:cursor-not-allowed disabled:opacity-40">Copy personal link</button></td><td className="px-4 py-4">{guest.phone}</td><td className="px-4 py-4"><StatusBadge status={guest.rsvpStatus}/></td><td className="px-4 py-4">{(_a = guest.partySize) !== null && _a !== void 0 ? _a : '—'}</td><td className="px-4 py-4">{(_c = (_b = guest.maxPartySize) !== null && _b !== void 0 ? _b : invitation.customData.maxPartySize) !== null && _c !== void 0 ? _c : 6}</td><td className="max-w-52 truncate px-4 py-4 text-[var(--iv-muted)]" title={guest.rsvpMessage}>{guest.rsvpMessage || '—'}</td><td className="px-4 py-4 text-[var(--iv-muted)]">{formatDate(guest.respondedAt)}</td><td className="px-4 py-4"><GuestActions guest={guest} canShare={canShare} onCopy={() => void copyLink(guest)} onWhatsApp={() => void openWhatsApp(guest)} onSetRsvp={() => setSettingRsvp(guest)} onEdit={() => setEditing(guest)} onDelete={() => void removeGuest(guest)} onRevoke={() => void revoke(guest)}/></td></tr>; })}</tbody>
        </table>
        {!filteredGuests.length && <p className="bg-[var(--iv-ivory)] p-8 text-center text-sm text-[var(--iv-muted)]">No guests match this search.</p>}
      </div>

      <div className="space-y-3 md:hidden">{filteredGuests.map((guest) => { var _a, _b, _c, _d; return <article key={guest.id} className="rounded-xl border border-[var(--iv-gold-soft)] bg-[var(--iv-cream)] p-4"><div className="flex items-start justify-between gap-3"><div><h3 className="font-semibold text-[var(--iv-ivory)]">{guest.name}</h3><p className="mt-1 text-sm text-[var(--iv-muted)]">{guest.phone}</p></div><StatusBadge status={guest.rsvpStatus}/></div><div className="mt-4 grid grid-cols-2 gap-3 text-xs"><Info label="Party size" value={(_b = (_a = guest.partySize) === null || _a === void 0 ? void 0 : _a.toString()) !== null && _b !== void 0 ? _b : '—'}/><Info label="Guest limit" value={((_d = (_c = guest.maxPartySize) !== null && _c !== void 0 ? _c : invitation.customData.maxPartySize) !== null && _d !== void 0 ? _d : 6).toString()}/><Info label="Responded" value={formatDate(guest.respondedAt)}/></div>{guest.rsvpMessage && <p className="mt-3 rounded-lg bg-[var(--iv-ivory)] p-3 text-sm text-[var(--iv-muted)]">{guest.rsvpMessage}</p>}<GuestActions guest={guest} canShare={canShare} onCopy={() => void copyLink(guest)} onWhatsApp={() => void openWhatsApp(guest)} onSetRsvp={() => setSettingRsvp(guest)} onEdit={() => setEditing(guest)} onDelete={() => void removeGuest(guest)} onRevoke={() => void revoke(guest)}/></article>; })}{!filteredGuests.length && <p className="rounded-xl border border-[var(--iv-gold-soft)] bg-[var(--iv-cream)] p-8 text-center text-sm text-[var(--iv-muted)]">No guests match this search.</p>}</div>

      {addOpen && <AddGuestsModal invitationId={invitation.id} invitationMaxPartySize={invitation.customData.maxPartySize} guests={guests} onClose={() => setAddOpen(false)} onAdded={(newGuests) => { onGuestsChange([...guests, ...newGuests]); setAddOpen(false); setNotice(`${newGuests.length} guest${newGuests.length === 1 ? '' : 's'} added.`); }}/>}
      {editing && <Modal title="Edit guest" onClose={() => setEditing(null)}><form onSubmit={saveGuest} className="space-y-4"><InputField label="Name" name="name" defaultValue={editing.name} required/><InputField label="Phone" name="phone" defaultValue={editing.phone} required/><InputField label="Email (optional)" name="email" type="email" defaultValue={(_a = editing.email) !== null && _a !== void 0 ? _a : ''}/><InputField label={`Maximum party size (invitation max ${(_b = invitation.customData.maxPartySize) !== null && _b !== void 0 ? _b : 6})`} name="maxPartySize" type="number" min={1} max={(_c = invitation.customData.maxPartySize) !== null && _c !== void 0 ? _c : 6} defaultValue={(_e = (_d = editing.maxPartySize) === null || _d === void 0 ? void 0 : _d.toString()) !== null && _e !== void 0 ? _e : ''}/><div className="flex justify-end gap-2"><button type="button" onClick={() => setEditing(null)} className="rounded-lg border border-[var(--iv-gold-soft)] px-4 py-2 text-sm">Cancel</button><button className="rounded-lg bg-[var(--iv-cream)] px-4 py-2 text-sm font-semibold text-[var(--iv-ivory)]">Save changes</button></div></form></Modal>}
      {settingRsvp && <Modal title={`RSVP for ${settingRsvp.name}`} onClose={() => setSettingRsvp(null)}><GuestRsvpForm guest={settingRsvp} partyLimit={getPartyLimit(invitation.customData.maxPartySize, settingRsvp.maxPartySize)} labels={STATUS_LABEL} onSave={saveGuestRsvp} onCancel={() => setSettingRsvp(null)}/></Modal>}
      {extending && <Modal title="Extend the RSVP deadline" onClose={() => setExtending(false)}><ExtendDeadlineForm eventDate={invitation.customData.date} onSave={saveDeadline} onCancel={() => setExtending(false)}/></Modal>}
      {composer && <MessageComposer kind={composer.kind} guests={composer.list} draft={draft} onDraftChange={setDraft} problem={draftProblem} saving={savingMessage} preview={(guest) => fillWhatsappMessage(draft, { name: guest?.name ?? 'Guest name', title: invitation.title, link: guest ? guestLink(invitation, guest) : 'https://…' })} onSave={() => void saveMessage()} onSend={() => void startSending()} onClose={() => setComposer(null)}/>}
      {queue && <Modal title={queue.length ? `Send invitations · ${queueIndex + 1} of ${queue.length}` : 'Send invitations'} onClose={() => setQueue(null)}><div className="space-y-4"><p className="text-sm text-[var(--iv-muted)]">{(_f = queue[queueIndex]) === null || _f === void 0 ? void 0 : _f.guest.name}</p><div className="whitespace-pre-wrap break-words rounded-lg bg-[var(--iv-cream)] p-3 text-sm leading-6 text-[var(--iv-muted)]">{(_g = queue[queueIndex]) === null || _g === void 0 ? void 0 : _g.message}</div><div className="flex flex-wrap justify-end gap-2"><button onClick={() => setQueue(null)} className="rounded-lg border border-[var(--iv-gold-soft)] px-4 py-2 text-sm">Close</button><a target="_blank" rel="noreferrer" href={queue[queueIndex] ? whatsappLink(queue[queueIndex].guest, queue[queueIndex].message) : '#'} onClick={() => { if (queueIndex + 1 >= queue.length)
        setQueue(null);
    else
        setQueueIndex(queueIndex + 1); }} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-[var(--iv-ivory)]">Open WhatsApp</a><button onClick={() => queueIndex + 1 >= queue.length ? setQueue(null) : setQueueIndex(queueIndex + 1)} className="rounded-lg border border-[var(--iv-gold-soft)] px-4 py-2 text-sm">{queueIndex + 1 >= queue.length ? 'Finish' : 'Next guest →'}</button></div></div></Modal>}
    </section>);
}
/** Lets the owner reword the WhatsApp message before a bulk send, with a live preview for the first guest. */
function MessageComposer({ kind, guests, draft, onDraftChange, problem, saving, preview, onSave, onSend, onClose }) {
    const field = useRef(null);
    const sample = guests[0];
    function insertPlaceholder(token) {
        const element = field.current;
        const start = element?.selectionStart ?? draft.length;
        const end = element?.selectionEnd ?? draft.length;
        onDraftChange(`${draft.slice(0, start)}${token}${draft.slice(end)}`);
        requestAnimationFrame(() => { element?.focus(); element?.setSelectionRange(start + token.length, start + token.length); });
    }
    return <Modal title={kind === 'reminder' ? 'Reminder message' : 'Invitation message'} onClose={onClose}><div className="space-y-4">
      <p className="text-sm text-[var(--iv-muted)]">This message goes to {guests.length} guest{guests.length === 1 ? '' : 's'} on WhatsApp. Edit it if you like: it is saved for next time.</p>
      <label className="block text-sm font-medium text-[var(--iv-muted)]">Message
        <textarea ref={field} value={draft} onChange={(event) => onDraftChange(event.target.value)} rows={6} maxLength={MAX_WHATSAPP_MESSAGE_LENGTH} className="mt-1.5 w-full rounded-lg border border-[var(--iv-gold-soft)] bg-[var(--iv-ivory)] px-3 py-2.5 text-sm leading-6 text-[var(--iv-ink)] outline-none focus:border-[var(--iv-gold)]"/>
      </label>
      <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--iv-muted)]"><span>Insert:</span>{WHATSAPP_PLACEHOLDERS.map(([token, label]) => <button key={token} type="button" onClick={() => insertPlaceholder(token)} title={token} className="rounded-full border border-[var(--iv-gold-soft)] px-2.5 py-1 hover:bg-[var(--iv-cream)]">{label}</button>)}<span className="ml-auto">{draft.length}/{MAX_WHATSAPP_MESSAGE_LENGTH}</span></div>
      <div><p className="text-xs font-medium uppercase tracking-wide text-[var(--iv-muted)]">Preview{sample ? ` for ${sample.name}` : ''}</p><p className="mt-1.5 whitespace-pre-wrap break-words rounded-lg bg-[var(--iv-cream)] p-3 text-sm leading-6 text-[var(--iv-muted)]">{preview(sample)}</p>{!/\{link\}/i.test(draft) && <p className="mt-1.5 text-xs text-[var(--iv-muted)]">The guest&apos;s personal link is added at the end.</p>}</div>
      {problem && <p role="alert" className="text-sm text-rose-600">{problem}</p>}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {draft !== DEFAULT_WHATSAPP_MESSAGES[kind] && <button type="button" onClick={() => onDraftChange(DEFAULT_WHATSAPP_MESSAGES[kind])} className="mr-auto text-sm text-[var(--iv-muted)] underline underline-offset-2">Use the standard message</button>}
        <button type="button" onClick={onClose} className="rounded-lg border border-[var(--iv-gold-soft)] px-4 py-2 text-sm">Cancel</button>
        <button type="button" onClick={onSave} disabled={saving || Boolean(problem)} className="rounded-lg border border-[var(--iv-gold-soft)] px-4 py-2 text-sm disabled:opacity-50">{saving ? 'Saving…' : 'Save message'}</button>
        <button type="button" onClick={onSend} disabled={saving || Boolean(problem)} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Save and start sending</button>
      </div>
    </div></Modal>;
}
function StatusBadge({ status }) { const icon = status === 'attending' ? '✓' : status === 'not_attending' ? '×' : status === 'maybe' ? '?' : '·'; return <span className={`iv-status inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${statusClass(status)}`}><span aria-hidden="true">{icon}</span>{STATUS_LABEL[status]}</span>; }
function formatDate(value) { return value ? new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—'; }
function Info({ label, value }) { return <div><p className="text-[var(--iv-muted)]">{label}</p><p className="mt-1 text-sm text-[var(--iv-muted)]">{value}</p></div>; }
function GuestActions({ guest, canShare, onCopy, onWhatsApp, onSetRsvp, onEdit, onDelete, onRevoke }) {
    return <div className="mt-4 flex flex-wrap gap-2 md:mt-0"><button type="button" onClick={onSetRsvp} aria-label={`Set RSVP for ${guest.name}`} className="rounded-md bg-[var(--iv-maroon)] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[var(--iv-deep)]">Set RSVP</button><button type="button" disabled={!canShare} onClick={onWhatsApp} className="rounded-md bg-emerald-700 px-2.5 py-1.5 text-xs font-medium text-[var(--iv-ivory)] hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-40">WhatsApp</button><button type="button" disabled title="Coming soon" className="cursor-not-allowed rounded-md border border-[var(--iv-gold-soft)] px-2.5 py-1.5 text-xs text-[var(--iv-muted)]">Email · Coming soon</button><button type="button" onClick={onCopy} disabled={guest.revoked || !canShare} className="rounded-md border border-[var(--iv-gold-soft)] px-2.5 py-1.5 text-xs hover:bg-[var(--iv-cream)] disabled:opacity-40">Copy link</button><button type="button" disabled={guest.revoked} onClick={onRevoke} className="rounded-md border border-amber-800 px-2.5 py-1.5 text-xs text-amber-300 disabled:opacity-40">{guest.revoked ? 'Link revoked' : 'Revoke link'}</button><button type="button" onClick={onEdit} className="rounded-md border border-[var(--iv-gold-soft)] px-2.5 py-1.5 text-xs hover:bg-[var(--iv-cream)]">Edit</button><button type="button" onClick={onDelete} className="rounded-md border border-rose-900 px-2.5 py-1.5 text-xs text-rose-300 hover:bg-rose-950">Delete</button></div>;
}
function InputField({ label, name, defaultValue, type = 'text', required, min, max }) { return <label className="block text-sm font-medium text-[var(--iv-muted)]">{label}<input name={name} type={type} defaultValue={defaultValue} required={required} min={min} max={max} className="mt-1.5 w-full rounded-lg border border-[var(--iv-gold-soft)] px-3 py-2.5 outline-none focus:border-[var(--iv-gold)]"/></label>; }
function Modal({ title, children, onClose }) {
    const dialogRef = useRef(null);
    const titleId = useId();
    const closeRef = useRef(onClose);
    useEffect(() => { closeRef.current = onClose; }, [onClose]);
    useEffect(() => {
        var _a;
        const dialog = dialogRef.current;
        if (!dialog)
            return;
        const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        const handleClose = () => closeRef.current();
        dialog.addEventListener('close', handleClose);
        if (!dialog.open)
            dialog.showModal();
        (_a = dialog.querySelector('button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])')) === null || _a === void 0 ? void 0 : _a.focus();
        return () => {
            dialog.removeEventListener('close', handleClose);
            previousFocus === null || previousFocus === void 0 ? void 0 : previousFocus.focus();
        };
    }, []);
    return <dialog ref={dialogRef} aria-labelledby={titleId} onClick={(event) => { var _a; if (event.target === dialogRef.current)
        (_a = dialogRef.current) === null || _a === void 0 ? void 0 : _a.close(); }} className="backdrop:bg-[var(--iv-deep)]/60 m-auto max-h-[92vh] w-[calc(100%-1rem)] max-w-3xl overflow-y-auto rounded-t-2xl bg-white p-5 text-[var(--iv-deep)] shadow-2xl sm:rounded-2xl sm:p-7"><div className="mb-5 flex items-center justify-between"><h2 id={titleId} className="text-xl font-semibold">{title}</h2><button type="button" onClick={() => { var _a; return (_a = dialogRef.current) === null || _a === void 0 ? void 0 : _a.close(); }} aria-label="Close dialog" className="rounded-md px-2 py-1 text-2xl leading-none text-[var(--iv-muted)] hover:bg-[var(--iv-cream)]">×</button></div>{children}</dialog>;
}
function AddGuestsModal({ invitationId, invitationMaxPartySize, guests, onClose, onAdded }) {
    const [tab, setTab] = useState('single');
    const [name, setName] = useState('');
    const [phone, setPhone] = useState('');
    const [email, setEmail] = useState('');
    const [maxPartySize, setMaxPartySize] = useState('');
    const [sourceText, setSourceText] = useState('');
    const [candidates, setCandidates] = useState([]);
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);
    function makeCandidates(rows) {
        const seen = new Set(guests.map((guest) => guest.phone.replace(/\D/g, '')));
        const next = rows.flatMap((row) => {
            var _a, _b, _c, _d, _e;
            const cells = row.map((cell) => cell.trim());
            if (!cells.some(Boolean) || (((_a = cells[0]) === null || _a === void 0 ? void 0 : _a.toLowerCase()) === 'name' && ((_b = cells[1]) === null || _b === void 0 ? void 0 : _b.toLowerCase().includes('phone'))))
                return [];
            const candidateName = (_c = cells[0]) !== null && _c !== void 0 ? _c : '';
            const rawPhone = (_d = cells[1]) !== null && _d !== void 0 ? _d : '';
            const rawMaxPartySize = (_e = cells[3]) !== null && _e !== void 0 ? _e : '';
            const guestPartyLimit = rawMaxPartySize ? Number(rawMaxPartySize) : undefined;
            const normalized = normalizeSriLankanPhone(rawPhone);
            const validPhone = /^947\d{8}$/.test(normalized);
            const validPartyLimit = guestPartyLimit === undefined || (Number.isInteger(guestPartyLimit) && guestPartyLimit >= 1 && guestPartyLimit <= (invitationMaxPartySize !== null && invitationMaxPartySize !== void 0 ? invitationMaxPartySize : 6));
            const duplicate = validPhone && seen.has(normalized);
            if (validPhone && !duplicate)
                seen.add(normalized);
            return [{ name: candidateName, phone: rawPhone, email: cells[2] || undefined, maxPartySize: guestPartyLimit, normalized, state: !candidateName || !validPhone || !validPartyLimit ? 'invalid' : duplicate ? 'duplicate' : 'ready' }];
        });
        setCandidates(next);
        return next;
    }
    function parseText(text) {
        setSourceText(text);
        const normalizedText = text.split(/\r?\n/).map((line) => line.includes('\t') && !line.includes(',') ? line.replace(/\t/g, ',') : line).join('\n');
        const result = Papa.parse(normalizedText, { skipEmptyLines: true });
        makeCandidates(result.data);
    }
    function handleCsv(event) {
        var _a;
        const file = (_a = event.target.files) === null || _a === void 0 ? void 0 : _a[0];
        if (!file)
            return;
        if (!file.name.toLowerCase().endsWith('.csv') || (file.type && file.type !== 'text/csv' && file.type !== 'application/vnd.ms-excel')) {
            setCandidates([]);
            setError('Please choose a CSV file.');
            event.target.value = '';
            return;
        }
        setError('');
        Papa.parse(file, { skipEmptyLines: true, complete: (result) => makeCandidates(result.data) });
    }
    async function submit() {
        setError('');
        setSaving(true);
        try {
            if (tab === 'single') {
                const normalized = normalizeSriLankanPhone(phone);
                if (!name.trim() || !/^947\d{8}$/.test(normalized))
                    throw new Error('Enter a name and valid Sri Lankan mobile number.');
                if (guests.some((guest) => guest.phone.replace(/\D/g, '') === normalized))
                    throw new Error('This phone number is already on the guest list.');
                const guestLimit = maxPartySize ? Number(maxPartySize) : undefined;
                if (guestLimit !== undefined && (!Number.isInteger(guestLimit) || guestLimit < 1 || guestLimit > (invitationMaxPartySize !== null && invitationMaxPartySize !== void 0 ? invitationMaxPartySize : 6)))
                    throw new Error(`Party limit must be between 1 and ${invitationMaxPartySize !== null && invitationMaxPartySize !== void 0 ? invitationMaxPartySize : 6}.`);
                const created = await addGuest(invitationId, { name, phone: normalized, email, maxPartySize: guestLimit });
                onAdded([created]);
            }
            else {
                const preview = candidates.length ? candidates : makeCandidates(Papa.parse(sourceText, { skipEmptyLines: true }).data);
                const valid = preview.filter((candidate) => candidate.state === 'ready');
                if (!valid.length)
                    throw new Error('There are no valid, unique guests to add.');
                const created = await addGuests(invitationId, valid.map(({ name: guestName, normalized, email: guestEmail, maxPartySize: guestLimit }) => ({ name: guestName, phone: normalized, email: guestEmail, maxPartySize: guestLimit })));
                onAdded(created);
            }
        }
        catch (cause) {
            setError(cause instanceof Error ? cause.message : 'Could not add guests.');
            setSaving(false);
        }
    }
    return <Modal title="Add guests" onClose={onClose}>
    <div className="mb-5 grid grid-cols-3 rounded-lg bg-[var(--iv-cream)] p-1">{['single', 'paste', 'csv'].map((item) => <button key={item} type="button" onClick={() => { setTab(item); setError(''); }} className={`rounded-md px-2 py-2 text-sm font-medium capitalize ${tab === item ? 'bg-white text-[var(--iv-deep)] shadow-sm' : 'text-[var(--iv-muted)]'}`}>{item === 'csv' ? 'Upload CSV' : item === 'paste' ? 'Paste list' : 'Single'}</button>)}</div>
    {tab === 'single' ? <div key="single" className="grid gap-3 sm:grid-cols-2"><label className="block text-sm font-medium text-[var(--iv-muted)]">Name<input value={name} onChange={(event) => setName(event.target.value)} placeholder="Guest name" className="mt-1.5 w-full rounded-lg border border-[var(--iv-gold-soft)] px-3 py-2.5"/></label><label className="block text-sm font-medium text-[var(--iv-muted)]">Phone<input value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="0771234567" className="mt-1.5 w-full rounded-lg border border-[var(--iv-gold-soft)] px-3 py-2.5"/><span className="mt-1 block text-xs text-[var(--iv-muted)]">Saved as 94XXXXXXXXX</span></label><label className="block text-sm font-medium text-[var(--iv-muted)]">Guest max party size (optional)<input type="number" min={1} max={invitationMaxPartySize !== null && invitationMaxPartySize !== void 0 ? invitationMaxPartySize : 6} value={maxPartySize} onChange={(event) => setMaxPartySize(event.target.value)} placeholder={`Invitation default: ${invitationMaxPartySize !== null && invitationMaxPartySize !== void 0 ? invitationMaxPartySize : 6}`} className="mt-1.5 w-full rounded-lg border border-[var(--iv-gold-soft)] px-3 py-2.5"/></label><label className="block text-sm font-medium text-[var(--iv-muted)] sm:col-span-2">Email (optional)<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} className="mt-1.5 w-full rounded-lg border border-[var(--iv-gold-soft)] px-3 py-2.5"/></label></div> : tab === 'paste' ? <div key="paste"><label className="block text-sm font-medium text-[var(--iv-muted)]">Paste rows as name, phone, email, max party size<textarea value={sourceText} onChange={(event) => parseText(event.target.value)} rows={6} placeholder={'Name, Phone, Email, Max party size\nNadeesha Perera, 0771234567, nadeesha@example.com, 3'} className="mt-2 w-full rounded-lg border border-[var(--iv-gold-soft)] px-3 py-2.5 font-mono text-sm"/></label><p className="mt-2 text-xs text-[var(--iv-muted)]">Party size is optional; leave blank to use the invitation limit.</p></div> : <div key="csv"><label className="block text-sm font-medium text-[var(--iv-muted)]">Choose a CSV file<input type="file" accept=".csv,text/csv" onChange={handleCsv} className="mt-2 block w-full rounded-lg border border-[var(--iv-gold-soft)] p-3 text-sm"/></label><p className="mt-2 text-xs text-[var(--iv-muted)]">Columns: name, phone, email, max party size. Header row is optional.</p></div>}
    {candidates.length > 0 && tab !== 'single' && <div className="mt-5 overflow-x-auto rounded-lg border border-[var(--iv-gold-soft)]"><table className="w-full min-w-[540px] text-left text-xs"><thead className="bg-[var(--iv-cream)] text-[var(--iv-muted)]"><tr><th className="px-3 py-2">Name</th><th className="px-3 py-2">Phone</th><th className="px-3 py-2">Normalized</th><th className="px-3 py-2">Email</th><th className="px-3 py-2">Check</th></tr></thead><tbody className="divide-y divide-[var(--iv-gold-soft)]">{candidates.map((candidate, index) => <tr key={`${candidate.phone}-${index}`}><td className="px-3 py-2">{candidate.name || '—'}</td><td className="px-3 py-2">{candidate.phone || '—'}</td><td className="px-3 py-2">{candidate.normalized || '—'}</td><td className="px-3 py-2">{candidate.email || '—'}</td><td className={`px-3 py-2 font-medium ${candidate.state === 'ready' ? 'text-emerald-700' : 'text-rose-700'}`}>{candidate.state === 'ready' ? 'Ready' : candidate.state === 'duplicate' ? 'Duplicate' : 'Invalid'}</td></tr>)}</tbody></table></div>}
    {error && <p role="alert" className="mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
    <div className="mt-6 flex justify-end gap-2"><button type="button" onClick={onClose} className="rounded-lg border border-[var(--iv-gold-soft)] px-4 py-2.5 text-sm">Cancel</button><button type="button" disabled={saving} onClick={() => void submit()} className="rounded-lg bg-[var(--iv-cream)] px-4 py-2.5 text-sm font-semibold text-[var(--iv-ivory)] disabled:opacity-50">{saving ? 'Adding…' : 'Add guests'}</button></div>
  </Modal>;
}
