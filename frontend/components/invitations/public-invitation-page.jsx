'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { preload } from 'react-dom';
import { isCustomTemplateId } from '@/lib/custom-template-render';
import { submitCommonRsvp, submitRsvp } from '@/lib/invitations';
import { getTemplate } from '@/components/templates/registry';
import { GuestEventExtras } from './guest-event-extras';
import { InvitationMusic } from './invitation-music';
import { guestMessages } from '@/lib/i18n';
import { getPartyLimit, isRsvpClosed } from '@/lib/rsvp-rules';
/** Lightens (amount > 0) or darkens (amount < 0) a #rrggbb color. */
function shadeColor(hex, amount) {
    const target = amount > 0 ? 255 : 0;
    const channels = [1, 3, 5].map((index) => {
        const value = parseInt(hex.slice(index, index + 2), 16);
        return Math.round(value + (target - value) * Math.abs(amount)).toString(16).padStart(2, '0');
    });
    return `#${channels.join('')}`;
}
export function PublicInvitationPage({ invitation, guest: initialGuest }) {
    var _a, _b, _d, _e;
    const [guest, setGuest] = useState(initialGuest !== null && initialGuest !== void 0 ? initialGuest : null);
    const [guestName, setGuestName] = useState((_a = initialGuest === null || initialGuest === void 0 ? void 0 : initialGuest.name) !== null && _a !== void 0 ? _a : '');
    const [phone, setPhone] = useState((_b = initialGuest === null || initialGuest === void 0 ? void 0 : initialGuest.phone) !== null && _b !== void 0 ? _b : '');
    // Guests choose between attending and not attending; an older "maybe" answer starts the form on attending.
    const [status, setStatus] = useState((initialGuest === null || initialGuest === void 0 ? void 0 : initialGuest.rsvpStatus) === 'not_attending' ? 'not_attending' : 'attending');
    const [partySize, setPartySize] = useState((initialGuest === null || initialGuest === void 0 ? void 0 : initialGuest.partySize) || 1);
    const [message, setMessage] = useState((_d = initialGuest === null || initialGuest === void 0 ? void 0 : initialGuest.rsvpMessage) !== null && _d !== void 0 ? _d : '');
    const [editing, setEditing] = useState(!(initialGuest === null || initialGuest === void 0 ? void 0 : initialGuest.respondedAt));
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [language, setLanguage] = useState('en');
    useEffect(() => {
        const saved = window.localStorage.getItem('guest-language');
        if (saved === 'en' || saved === 'si' || saved === 'ta') {
            const timer = window.setTimeout(() => setLanguage(saved), 0);
            return () => window.clearTimeout(timer);
        }
    }, []);
    const [, refreshDeadline] = useState(0);
    useEffect(() => {
        const timer = window.setInterval(() => refreshDeadline(Date.now()), 30000);
        return () => window.clearInterval(timer);
    }, []);
    // Uploaded designs can ask for the RSVP form below them in their own accent color, and can open it.
    const [designSettings, setDesignSettings] = useState(null);
    const rsvpRef = useRef(null);
    // A design's RSVP form below it stays hidden until the guest taps the design's RSVP button.
    const [rsvpOpen, setRsvpOpen] = useState(false);
    // Designs say within a moment of loading whether they want the form below them. Until then nothing but
    // the design shows, so the page does not flash the form first. Designs that never say get the usual layout.
    const customTemplate = isCustomTemplateId(invitation.templateId);
    useEffect(() => {
        if (!customTemplate)
            return undefined;
        const timer = window.setTimeout(() => setDesignSettings((current) => current !== null && current !== void 0 ? current : {}), 6000);
        return () => window.clearTimeout(timer);
    }, [customTemplate]);
    // While the RSVP pop-up is open the page behind it does not scroll, and Escape closes it.
    const rsvpPopupOpen = rsvpOpen && Boolean(designSettings === null || designSettings === void 0 ? void 0 : designSettings.rsvpBelow);
    useEffect(() => {
        if (!rsvpPopupOpen)
            return undefined;
        const previous = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        const onKey = (event) => { if (event.key === 'Escape') setRsvpOpen(false); };
        window.addEventListener('keydown', onKey);
        return () => { document.body.style.overflow = previous; window.removeEventListener('keydown', onKey); };
    }, [rsvpPopupOpen]);
    const openRsvp = useCallback(() => {
        setRsvpOpen(true);
        // Wait a frame so the form is shown before scrolling to it.
        window.requestAnimationFrame(() => {
            const panel = rsvpRef.current;
            if (!panel)
                return;
            panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
            const field = panel.querySelector('input:not([type="radio"]), input:checked, textarea, button');
            if (field)
                field.focus({ preventScroll: true });
        });
    }, []);
    const template = getTemplate(invitation.templateId);
    if (!template) {
        return <main className="grid min-h-screen place-items-center bg-[var(--iv-ivory)] px-5 text-center text-[var(--iv-muted)]">This invitation design is unavailable.</main>;
    }
    const InvitationTemplate = template.Component;
    const isPersonal = Boolean(initialGuest);
    const labels = guestMessages[language];
    const rsvpClosed = isRsvpClosed(invitation.customData.rsvpDeadline);
    const partyLimit = getPartyLimit(invitation.customData.maxPartySize, guest === null || guest === void 0 ? void 0 : guest.maxPartySize);
    const responseLabel = (value) => value === 'not_attending' ? labels.notAttending : value === 'maybe' ? labels.maybe : labels.attending;
    async function submit(event) {
        var _a;
        event.preventDefault();
        if (!isPersonal && !guestName.trim()) {
            setError('Please enter your name.');
            return;
        }
        setSaving(true);
        setError('');
        try {
            const response = { rsvpStatus: status, partySize: status === 'attending' ? Math.min(partySize, partyLimit) : 0, rsvpMessage: message.trim() || undefined };
            const updated = isPersonal
                ? await submitRsvp(guest.id, response)
                : guest
                    ? await submitRsvp(guest.id, response)
                    : await submitCommonRsvp(invitation.id, Object.assign(Object.assign({}, response), { name: guestName.trim(), phone: phone.trim() }));
            setGuest(updated);
            setGuestName(updated.name);
            setPhone((_a = updated.phone) !== null && _a !== void 0 ? _a : '');
            setEditing(false);
        }
        catch (cause) {
            setError(cause instanceof Error ? cause.message : 'Your response could not be saved. Please try again.');
        }
        finally {
            setSaving(false);
        }
    }
    const data = Object.assign(Object.assign({}, invitation.customData), { guestName: (_e = guest === null || guest === void 0 ? void 0 : guest.name) !== null && _e !== void 0 ? _e : invitation.customData.guestName });
    const rsvpPanel = (<aside ref={rsvpRef} id="rsvp" className="order-2 h-fit scroll-mt-6 rounded-2xl border border-[var(--iv-gold-soft)] bg-[var(--iv-cream)] p-5 shadow-xl shadow-black/20 sm:p-7">
          <div className="flex items-center justify-between gap-3"><p className="text-xs font-semibold uppercase tracking-[.2em] text-amber-300">{labels.youAreInvited}</p><label className="flex items-center gap-2 text-xs text-[var(--iv-muted)]"><span>{labels.language}</span><select value={language} onChange={(event) => { const next = event.target.value; setLanguage(next); window.localStorage.setItem('guest-language', next); }} aria-label={labels.language} className="rounded-md border border-[var(--iv-gold-soft)] bg-[var(--iv-ivory)] px-2 py-1.5 text-[var(--iv-ivory)]"><option value="en">English</option><option value="si">සිංහල</option><option value="ta">தமிழ்</option></select></label></div>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[var(--iv-ivory)]">{invitation.title}</h1>
          <p className="mt-3 text-sm leading-6 text-[var(--iv-muted)]">
            <time dateTime={invitation.customData.date}>{invitation.customData.date}</time>
            {invitation.customData.time ? ` · ${invitation.customData.time}` : ''}
            {invitation.customData.venue && <><br />{invitation.customData.venue}</>}
          </p>

          {template.layout !== 'page' && !(designSettings === null || designSettings === void 0 ? void 0 : designSettings.rsvpBelow) && <GuestEventExtras invitation={invitation} messages={labels}/>}

          {rsvpClosed ? (<div role="status" className="mt-6 rounded-xl border border-amber-900 bg-amber-950/40 p-4">
              <p className="font-semibold text-amber-200">{labels.closed}</p>
              <p className="mt-1 text-sm text-amber-100/80">{labels.closedDescription}</p>
              <p className="mt-3 text-sm text-[var(--iv-muted)]">{(guest === null || guest === void 0 ? void 0 : guest.respondedAt) ? `${labels.existingAnswer}: ${responseLabel(guest.rsvpStatus)}${guest.partySize ? ` · ${guest.partySize}` : ''}` : labels.noAnswer}</p>
            </div>) : guest && !editing ? (<div role="status" className="mt-6 rounded-xl border border-emerald-800 bg-emerald-950/50 p-4">
              <p className="font-semibold text-emerald-200">{labels.thankYou}{isPersonal ? `, ${guest.name}` : ''}!</p>
              <p className="mt-1 text-sm text-emerald-100/80">{labels.responseSaved}: {responseLabel(guest.rsvpStatus)}.</p>
              <button type="button" onClick={() => setEditing(true)} className="mt-3 text-sm font-semibold text-emerald-200 underline underline-offset-2">{labels.changeAnswer}</button>
            </div>) : (<form onSubmit={submit} className="mt-6 space-y-4">
              {isPersonal ? (<div className="rounded-lg border border-[var(--iv-gold-soft)] bg-[var(--iv-cream)] px-3 py-2.5 text-sm text-[var(--iv-muted)]">{labels.name}: <strong>{guest === null || guest === void 0 ? void 0 : guest.name}</strong></div>) : (<>
                  <label className="block text-sm font-medium text-[var(--iv-muted)]">{labels.name}<input value={guestName} onChange={(event) => setGuestName(event.target.value)} required className="mt-1.5 w-full rounded-lg border border-[var(--iv-gold-soft)] bg-[var(--iv-ivory)] px-3 py-2.5 text-[var(--iv-ivory)] outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20"/></label>
                  <label className="block text-sm font-medium text-[var(--iv-muted)]">{labels.phone}<input type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} className="mt-1.5 w-full rounded-lg border border-[var(--iv-gold-soft)] bg-[var(--iv-ivory)] px-3 py-2.5 text-[var(--iv-ivory)] outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20"/></label>
                </>)}
              <fieldset>
                <legend className="mb-2 text-sm font-medium text-[var(--iv-muted)]">{labels.rsvpQuestion}</legend>
                {/* Two choice cards: joyfully coming, or sending love from afar. */}
                <div className="grid grid-cols-2 gap-3">
                  {[['attending', labels.attending, labels.attendingNote], ['not_attending', labels.notAttending, labels.notAttendingNote]].map(([value, label, note]) => {
                      const chosen = status === value;
                      return (<label key={value} className={`relative flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 px-3 pb-4 pt-5 text-center transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[var(--iv-maroon)]/40 ${chosen ? 'border-[var(--iv-maroon)] bg-[var(--iv-maroon)]/10 shadow-lg shadow-[var(--iv-maroon)]/15' : 'border-[var(--iv-gold-soft)] bg-[var(--iv-ivory)] hover:border-[var(--iv-gold)]'}`}>
                        <input type="radio" name="rsvp" value={value} checked={chosen} onChange={() => setStatus(value)} className="sr-only"/>
                        <span aria-hidden="true" className={`grid h-12 w-12 place-items-center rounded-full transition ${chosen ? 'bg-[var(--iv-maroon)] text-white scale-110' : 'bg-[var(--iv-cream)] text-[var(--iv-maroon)]'}`}>
                          {value === 'attending'
                            ? <svg viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor"><path d="M12 21s-7.5-4.6-9.6-9.4C.9 8 3.1 4 7 4c2.1 0 3.6 1.1 5 2.9C13.4 5.1 14.9 4 17 4c3.9 0 6.1 4 4.6 7.6C19.5 16.4 12 21 12 21z"/></svg>
                            : <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="m3.5 7 8.5 6.5L20.5 7"/></svg>}
                        </span>
                        <span className={`text-sm font-semibold ${chosen ? 'text-[var(--iv-maroon)]' : 'text-[var(--iv-ink)]'}`}>{label}</span>
                        {note && <span className="text-xs italic leading-snug text-[var(--iv-muted)]">{note}</span>}
                        {chosen && <span aria-hidden="true" className="absolute right-2.5 top-2.5 grid h-5 w-5 place-items-center rounded-full bg-[var(--iv-maroon)] text-[11px] text-white">✓</span>}
                      </label>);
                  })}
                </div>
              </fieldset>
              {status === 'attending' && <label className="block text-sm font-medium text-[var(--iv-muted)]">{labels.partySize}<select value={Math.min(partySize, partyLimit)} onChange={(event) => setPartySize(Number(event.target.value))} className="mt-1.5 w-full rounded-lg border border-[var(--iv-gold-soft)] bg-[var(--iv-ivory)] px-3 py-2.5 text-[var(--iv-ivory)] outline-none focus:border-amber-400">{Array.from({ length: partyLimit }, (_, index) => index + 1).map((number) => <option key={number} value={number}>{number}</option>)}</select></label>}
              <label className="block text-sm font-medium text-[var(--iv-muted)]">{labels.message}<textarea value={message} onChange={(event) => setMessage(event.target.value)} rows={3} className="mt-1.5 w-full rounded-lg border border-[var(--iv-gold-soft)] bg-[var(--iv-ivory)] px-3 py-2.5 text-[var(--iv-ivory)] outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20"/></label>
              {error && <p role="alert" className="rounded-lg border border-rose-900 bg-rose-950/60 p-3 text-sm text-rose-200">{error}</p>}
              <button disabled={saving} className="w-full min-h-12 rounded-full bg-[var(--iv-maroon)] px-4 py-3 text-sm font-semibold text-[var(--iv-ivory)] transition hover:bg-[var(--iv-deep)] disabled:cursor-wait disabled:opacity-60">{saving ? labels.saving : guest ? labels.updateRsvp : labels.sendRsvp}</button>
              {guest && <button type="button" onClick={() => setEditing(false)} className="w-full text-sm text-[var(--iv-muted)] hover:text-[var(--iv-ivory)]">{labels.cancel}</button>}
            </form>)}
        </aside>);
    const music = invitation.customData.music && <InvitationMusic src={invitation.customData.music.url} title={invitation.customData.music.name} playLabel={labels.playMusic} pauseLabel={labels.pauseMusic}/>;
    if (template.layout === 'page') {
        return <main lang={language} className="iv-public-page min-h-screen">
      <InvitationTemplate {...data} displayMode="public" rsvpContent={rsvpPanel}/>
      {music}
    </main>;
    }
    const customDesign = isCustomTemplateId(invitation.templateId);
    // Starts downloading an uploaded design with the page itself, before the page's scripts run.
    if (customDesign)
        preload(`/api/custom-templates/${encodeURIComponent(invitation.templateId)}`, { as: 'fetch', crossOrigin: 'anonymous' });
    const rsvpBelow = customDesign && (designSettings === null || designSettings === void 0 ? void 0 : designSettings.rsvpBelow);
    const accent = rsvpBelow ? designSettings.accent : undefined;
    const settingsPending = customDesign && designSettings === null;
    const rsvpHidden = settingsPending || (rsvpBelow && !rsvpOpen);
    const narrowLayout = rsvpBelow || settingsPending;
    const fontFamily = language === 'si' ? 'var(--font-noto-sinhala), var(--font-outfit), sans-serif' : language === 'ta' ? 'var(--font-noto-tamil), var(--font-outfit), sans-serif' : 'var(--font-outfit), sans-serif';
    return (<main lang={language} style={Object.assign({ fontFamily }, accent ? { '--iv-maroon': accent, '--iv-deep': shadeColor(accent, -0.32), '--iv-gold': accent, '--iv-gold-soft': shadeColor(accent, 0.62) } : {})} className={`iv-public-page min-h-screen bg-[var(--iv-ivory)] text-[var(--iv-ink)] sm:px-8 sm:py-10 ${narrowLayout ? 'px-0 py-0' : 'px-4 py-6'}`}>
      <div className={narrowLayout ? 'mx-auto grid max-w-[680px] items-start gap-6' : 'mx-auto grid max-w-6xl items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-10'}>
        {/* On phones a design with its own RSVP fills the screen edge to edge; larger screens show it as a card. */}
        <section className={`order-1 overflow-hidden bg-white sm:rounded-2xl sm:border sm:border-[var(--iv-gold-soft)] sm:shadow-2xl sm:shadow-black/30 ${narrowLayout ? '' : 'rounded-2xl border border-[var(--iv-gold-soft)] shadow-2xl shadow-black/30'}`} aria-label="Invitation design">
          <InvitationTemplate {...data} {...(customDesign ? { onOpenRsvp: openRsvp, onDesignSettings: setDesignSettings, fitScreen: true } : {})}/>
        </section>
        {!rsvpBelow && <div className={rsvpHidden ? 'order-2 hidden' : 'order-2'}>{rsvpPanel}</div>}
      </div>
      {/* Designs with their own RSVP button open the form as a pop-up over the invitation. */}
      {rsvpBelow && rsvpOpen && (<div role="dialog" aria-modal="true" aria-label={labels.rsvpQuestion} onClick={(event) => { if (event.target === event.currentTarget) setRsvpOpen(false); }} className="iv-rsvp-popup fixed inset-0 z-[100] flex items-end justify-center bg-black/60 p-3 backdrop-blur-sm sm:items-center sm:p-6">
          {/* The close button stays in its own bar above the form; only the form scrolls. */}
          <div className="iv-rsvp-popup-card flex max-h-[calc(100dvh-1.5rem)] w-full max-w-md flex-col sm:max-h-[calc(100dvh-3rem)]">
            <div className="flex shrink-0 justify-end pb-2">
              <button type="button" onClick={() => setRsvpOpen(false)} aria-label={labels.close} className="grid h-10 w-10 place-items-center rounded-full bg-white/95 text-xl leading-none text-stone-700 shadow-lg transition hover:bg-white">×</button>
            </div>
            <div className="min-h-0 overflow-y-auto overscroll-contain rounded-2xl">{rsvpPanel}</div>
          </div>
        </div>)}
      {music}
    </main>);
}
