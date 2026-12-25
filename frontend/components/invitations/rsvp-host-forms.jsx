'use client';
import { useState } from 'react';

const FIELD = 'mt-1.5 w-full rounded-lg border border-[var(--iv-gold-soft)] bg-white px-3 py-2.5 text-[var(--iv-ink)] outline-none focus:border-[var(--iv-gold)]';
const STATUSES = ['attending', 'not_attending', 'maybe', 'pending'];

/** Today in Sri Lanka, where RSVP deadlines end at midnight, as YYYY-MM-DD. Can be moved by a number of days. */
const sriLankaDate = (days = 0) => new Date(Date.now() + 5.5 * 3600000 + days * 86400000).toISOString().slice(0, 10);

function HostForm({ onSubmit, onCancel, saveLabel, children }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await onSubmit();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save. Please try again.');
      setSaving(false);
    }
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      {children}
      {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="rounded-lg border border-[var(--iv-gold-soft)] px-4 py-2 text-sm">Cancel</button>
        <button disabled={saving} className="rounded-lg bg-[var(--iv-maroon)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{saving ? 'Saving…' : saveLabel}</button>
      </div>
    </form>
  );
}

/** The host records a reply a guest gave by phone or in person. Works before and after the deadline. */
export function GuestRsvpForm({ guest, partyLimit, labels, onSave, onCancel }) {
  const [status, setStatus] = useState(guest.rsvpStatus === 'pending' ? 'attending' : guest.rsvpStatus);
  const [partySize, setPartySize] = useState(Math.min(guest.partySize || 1, partyLimit));
  return (
    <HostForm saveLabel="Save RSVP" onCancel={onCancel} onSubmit={() => onSave(status === 'attending' ? { rsvpStatus: status, partySize } : { rsvpStatus: status })}>
      <p className="text-sm text-[var(--iv-muted)]">Use this when a guest tells you their answer by phone or in person.</p>
      <label className="block text-sm font-medium text-[var(--iv-muted)]">Answer
        <select value={status} onChange={(event) => setStatus(event.target.value)} className={FIELD}>
          {STATUSES.map((value) => <option key={value} value={value}>{labels[value]}</option>)}
        </select>
      </label>
      {status === 'attending' && (
        <label className="block text-sm font-medium text-[var(--iv-muted)]">Number of people
          <select value={partySize} onChange={(event) => setPartySize(Number(event.target.value))} className={FIELD}>
            {Array.from({ length: partyLimit }, (_, index) => <option key={index + 1} value={index + 1}>{index + 1}</option>)}
          </select>
        </label>
      )}
    </HostForm>
  );
}

/** Opens replies again until a new date: a week from now, or the day of the event if that comes first. */
export function ExtendDeadlineForm({ eventDate, onSave, onCancel }) {
  const [today] = useState(() => sriLankaDate());
  const lastDay = /^\d{4}-\d{2}-\d{2}$/.test(eventDate ?? '') && eventDate >= today ? eventDate : undefined;
  const [deadline, setDeadline] = useState(() => {
    const nextWeek = sriLankaDate(7);
    return lastDay && lastDay < nextWeek ? lastDay : nextWeek;
  });
  return (
    <HostForm saveLabel="Extend deadline" onCancel={onCancel} onSubmit={() => onSave(deadline)}>
      <p className="text-sm text-[var(--iv-muted)]">Guests can reply, or change their answer, until the end of this day. The invitation shows the new date.</p>
      <label className="block text-sm font-medium text-[var(--iv-muted)]">New reply-by date
        <input type="date" required min={today} max={lastDay} value={deadline} onChange={(event) => setDeadline(event.target.value)} className={FIELD}/>
      </label>
    </HostForm>
  );
}
