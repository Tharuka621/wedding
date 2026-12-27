'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRef } from 'react';
import { useRouter } from 'next/navigation';
import { createInvitation, updateInvitation } from '@/lib/invitations';
import { getCurrentUser } from '@/lib/auth';
import { uploadInvitationPhoto } from '@/lib/storage';
import { getTemplate, registerCustomTemplates, templateRegistry } from './registry';
import { HARDCODED_TEMPLATES } from '@/lib/mock-data';
import { GOLDEN_WEDDING_DETAILS } from '@/lib/wedding-golden';
import { WeddingGoldenFields } from './wedding-golden-fields';
import { getInvitationPackage } from '@/lib/packages';
import { MAX_MUSIC_BYTES, MUSIC_ACCEPT } from '@/lib/music';
import { customPhotoSlotLabel, isCustomTemplateId, templatePhotoSlots, templateTexts, templateUsesPlaceholder } from '@/lib/custom-template-render';
import { TemplatePhotoSlot } from './template-photo-slot';
import { TimelineFields, cleanTimeline } from './timeline-fields';
import { WordingFields, cleanTexts } from './wording-fields';
export function TemplateEditor({ template, invitation, packageCode: initialPackageCode, adminFor }) {
    var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l, _m, _o, _p, _q, _r, _s, _t, _u, _v, _w, _x, _y, _z, _0, _1, _2;
    const router = useRouter();
    const saved = invitation === null || invitation === void 0 ? void 0 : invitation.customData;
    const packageCode = initialPackageCode || (saved === null || saved === void 0 ? void 0 : saved.packageCode) || 'basic';
    const selectedPackage = getInvitationPackage(packageCode);
    const sample = template.layout === 'page' ? (_a = HARDCODED_TEMPLATES.find((item) => item.id === template.id)) === null || _a === void 0 ? void 0 : _a.sampleData : undefined;
    const [hostNames, setHostNames] = useState((_c = (_b = saved === null || saved === void 0 ? void 0 : saved.hostNames) !== null && _b !== void 0 ? _b : sample === null || sample === void 0 ? void 0 : sample.hostNames) !== null && _c !== void 0 ? _c : 'Amaya & Dilan');
    const [eventTitle, setEventTitle] = useState((_f = (_e = (_d = saved === null || saved === void 0 ? void 0 : saved.eventTitle) !== null && _d !== void 0 ? _d : invitation === null || invitation === void 0 ? void 0 : invitation.title) !== null && _e !== void 0 ? _e : sample === null || sample === void 0 ? void 0 : sample.eventTitle) !== null && _f !== void 0 ? _f : 'Wedding Celebration');
    const [date, setDate] = useState((_h = (_g = saved === null || saved === void 0 ? void 0 : saved.date) !== null && _g !== void 0 ? _g : sample === null || sample === void 0 ? void 0 : sample.date) !== null && _h !== void 0 ? _h : '2027-02-14');
    const [time, setTime] = useState((_k = (_j = saved === null || saved === void 0 ? void 0 : saved.time) !== null && _j !== void 0 ? _j : sample === null || sample === void 0 ? void 0 : sample.time) !== null && _k !== void 0 ? _k : '16:30');
    const [rsvpDeadline, setRsvpDeadline] = useState((_m = (_l = saved === null || saved === void 0 ? void 0 : saved.rsvpDeadline) !== null && _l !== void 0 ? _l : sample === null || sample === void 0 ? void 0 : sample.rsvpDeadline) !== null && _m !== void 0 ? _m : '');
    const [maxPartySize, setMaxPartySize] = useState((_o = saved === null || saved === void 0 ? void 0 : saved.maxPartySize) !== null && _o !== void 0 ? _o : (template.supportsWeddingDetails ? 10 : 6));
    const [venue, setVenue] = useState((_q = (_p = saved === null || saved === void 0 ? void 0 : saved.venue) !== null && _p !== void 0 ? _p : sample === null || sample === void 0 ? void 0 : sample.venue) !== null && _q !== void 0 ? _q : 'Lotus Garden Hall, Galle');
    const [mapLink, setMapLink] = useState((_r = saved === null || saved === void 0 ? void 0 : saved.mapLink) !== null && _r !== void 0 ? _r : '');
    const [message, setMessage] = useState((_t = (_s = saved === null || saved === void 0 ? void 0 : saved.message) !== null && _s !== void 0 ? _s : sample === null || sample === void 0 ? void 0 : sample.message) !== null && _t !== void 0 ? _t : 'We would be delighted to celebrate this special day with you.');
    const [photo, setPhoto] = useState((_u = saved === null || saved === void 0 ? void 0 : saved.photo) !== null && _u !== void 0 ? _u : '');
    const [photos, setPhotos] = useState((_v = saved === null || saved === void 0 ? void 0 : saved.photos) !== null && _v !== void 0 ? _v : {});
    const [weddingDetails, setWeddingDetails] = useState((_x = (_w = saved === null || saved === void 0 ? void 0 : saved.weddingDetails) !== null && _w !== void 0 ? _w : sample === null || sample === void 0 ? void 0 : sample.weddingDetails) !== null && _x !== void 0 ? _x : GOLDEN_WEDDING_DETAILS);
    const [uploadingSlots, setUploadingSlots] = useState(new Set());
    const [photoError, setPhotoError] = useState('');
    const [photoLoading, setPhotoLoading] = useState(false);
    const photoInput = useRef(null);
    const [music, setMusic] = useState((saved === null || saved === void 0 ? void 0 : saved.music) || null);
    const [musicLoading, setMusicLoading] = useState(false);
    const [musicError, setMusicError] = useState('');
    const musicInput = useRef(null);
    const [texts, setTexts] = useState((saved === null || saved === void 0 ? void 0 : saved.texts) || {});
    const [timeline, setTimeline] = useState(Array.isArray(saved === null || saved === void 0 ? void 0 : saved.timeline) ? saved.timeline : []);
    const [firstParents, setFirstParents] = useState((saved === null || saved === void 0 ? void 0 : saved.firstParents) || '');
    const [secondParents, setSecondParents] = useState((saved === null || saved === void 0 ? void 0 : saved.secondParents) || '');
    const [guestName, setGuestName] = useState((_y = saved === null || saved === void 0 ? void 0 : saved.guestName) !== null && _y !== void 0 ? _y : '');
    const [invitationType, setInvitationType] = useState((_z = invitation === null || invitation === void 0 ? void 0 : invitation.type) !== null && _z !== void 0 ? _z : 'common');
    const [colors, setColors] = useState((_0 = saved === null || saved === void 0 ? void 0 : saved.colors) !== null && _0 !== void 0 ? _0 : template.defaultColors);
    const [selectedTemplateId, setSelectedTemplateId] = useState((_1 = invitation === null || invitation === void 0 ? void 0 : invitation.templateId) !== null && _1 !== void 0 ? _1 : template.id);
    const [dirty, setDirty] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const selectedTemplate = (_2 = getTemplate(selectedTemplateId)) !== null && _2 !== void 0 ? _2 : template;
    const isGolden = selectedTemplate.supportsWeddingDetails === true;
    const uploading = photoLoading || musicLoading || uploadingSlots.size > 0;
    const Invitation = selectedTemplate.Component;
    const [uploadedTemplates, setUploadedTemplates] = useState([]);
    useEffect(() => {
        fetch('/api/templates').then((response) => response.ok ? response.json() : []).then((rows) => {
            const uploaded = rows.filter((row) => row.custom);
            registerCustomTemplates(uploaded);
            setUploadedTemplates(uploaded);
        }).catch(() => setUploadedTemplates([]));
    }, []);
    const templateOptions = [...uploadedTemplates, ...templateRegistry];
    // Uploaded designs list their photo spaces as {{photos.<slot>}} placeholders in their HTML.
    const [designInfo, setDesignInfo] = useState({ templateId: '', slots: [], parents: false, timeline: false, texts: [] });
    useEffect(() => {
        if (!isCustomTemplateId(selectedTemplateId))
            return undefined;
        let active = true;
        fetch(`/api/custom-templates/${encodeURIComponent(selectedTemplateId)}`)
            .then((response) => response.ok ? response.json() : null)
            .then((result) => {
            if (active && result)
                setDesignInfo({
                    templateId: selectedTemplateId,
                    slots: templatePhotoSlots(result.html),
                    parents: templateUsesPlaceholder(result.html, 'firstParents') || templateUsesPlaceholder(result.html, 'secondParents'),
                    timeline: templateUsesPlaceholder(result.html, 'timeline'),
                    texts: templateTexts(result.html),
                });
        })
            .catch(() => { });
        return () => { active = false; };
    }, [selectedTemplateId]);
    const currentDesign = designInfo.templateId === selectedTemplateId ? designInfo : { slots: [], parents: false, timeline: false, texts: [] };
    const designPhotoSlots = currentDesign.slots;
    const usesParents = !isGolden && currentDesign.parents;
    const usesTimeline = !isGolden && currentDesign.timeline;
    const textFields = isGolden ? [] : currentDesign.texts;
    const usesPhotoSlots = !isGolden && designPhotoSlots.length > 0;
    const allowedPhotoSlots = designPhotoSlots.slice(0, selectedPackage.maxPhotos);
    const changeSlotPhoto = (slot, value) => {
        if (slot === 'hero')
            setPhoto('');
        setPhotos((current) => { const next = Object.assign({}, current); if (value)
            next[slot] = value;
        else
            delete next[slot]; return next; });
        setDirty(true);
    };
    const slotBusy = (slot, busy) => setUploadingSlots((current) => { const next = new Set(current); if (busy)
        next.add(slot);
    else
        next.delete(slot); return next; });
    useEffect(() => {
        if (!dirty)
            return;
        const beforeUnload = (event) => { event.preventDefault(); event.returnValue = ''; };
        const confirmNavigation = (event) => {
            const target = event.target;
            if (!(target instanceof Element))
                return;
            const anchor = target.closest('a[href]');
            if (!(anchor instanceof HTMLAnchorElement) || anchor.target === '_blank')
                return;
            const targetUrl = new URL(anchor.href, window.location.href);
            if (targetUrl.origin === window.location.origin && targetUrl.pathname === window.location.pathname && targetUrl.search === window.location.search)
                return;
            if (targetUrl.origin === window.location.origin && targetUrl.href !== window.location.href && !window.confirm('You have unsaved changes. Leave this page?')) {
                event.preventDefault();
                event.stopPropagation();
            }
        };
        window.addEventListener('beforeunload', beforeUnload);
        document.addEventListener('click', confirmNavigation, true);
        return () => {
            window.removeEventListener('beforeunload', beforeUnload);
            document.removeEventListener('click', confirmNavigation, true);
        };
    }, [dirty]);
    async function saveInvitation(event) {
        event.preventDefault();
        if (uploading)
            return;
        setError('');
        if (invitationType === 'personal' && !guestName.trim()) {
            setError('Add a guest name for a personal invitation.');
            return;
        }
        setSaving(true);
        try {
            const customData = Object.assign(Object.assign({ packageCode, hostNames: hostNames.trim(), eventTitle: eventTitle.trim(), date,
                time, rsvpDeadline: rsvpDeadline || undefined, maxPartySize, venue: venue.trim(), mapLink: mapLink.trim() || undefined, message: message.trim(), photo: photo.trim() || undefined }, (isGolden ? {
                photos,
                weddingDetails: Object.assign(Object.assign({}, weddingDetails), { events: weddingDetails.events.map((event, index) => index === 1 ? Object.assign(Object.assign({}, event), { time, venue: venue.trim() }) : event) }),
            } : usesPhotoSlots ? {
                photos: Object.fromEntries(allowedPhotoSlots.filter((slot) => photos[slot]).map((slot) => [slot, photos[slot]])),
            } : {})), (usesParents ? {
                firstParents: firstParents.trim() || undefined,
                secondParents: secondParents.trim() || undefined,
            } : {}), (usesTimeline ? {
                timeline: cleanTimeline(timeline),
            } : {}), (textFields.length ? {
                texts: cleanTexts(textFields, texts),
            } : {}), { colors, music: music || undefined, whatsappMessages: invitation?.customData?.whatsappMessages, guestName: invitationType === 'personal' ? guestName.trim() : undefined });
            if (adminFor) {
                const title = eventTitle.trim() || hostNames;
                const response = await fetch(invitation ? `/api/admin/invitations/${invitation.id}` : `/api/admin/users/${adminFor}/invitations`, {
                    method: invitation ? 'PATCH' : 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: 'content', title, templateId: selectedTemplateId, type: invitationType, customData }),
                });
                const result = await response.json().catch(() => ({}));
                if (!response.ok)
                    throw new Error(result.error || 'Unable to save this invitation.');
                setDirty(false);
                router.push(`/admin/invitations/${result.id}`);
            }
            else if (invitation) {
                await updateInvitation(invitation.id, {
                    title: eventTitle.trim() || hostNames,
                    templateId: selectedTemplateId,
                    type: invitationType,
                    customData,
                });
                setDirty(false);
                router.push(`/invitations/${invitation.id}`);
            }
            else {
                const user = getCurrentUser();
                if (!user)
                    throw new Error('Please sign in again to save this invitation.');
                const created = await createInvitation({
                    title: eventTitle.trim() || hostNames,
                    templateId: selectedTemplateId,
                    userId: user.id,
                    type: invitationType,
                    customData,
                });
                setDirty(false);
                router.push(`/invitations/${created.id}`);
            }
        }
        catch (cause) {
            setError(cause instanceof Error ? cause.message : 'Unable to save this invitation.');
            setSaving(false);
        }
    }
    async function uploadMusic(event) {
        var _a;
        const file = (_a = event.target.files) === null || _a === void 0 ? void 0 : _a[0];
        if (!file)
            return;
        setMusicError('');
        if (file.size > MAX_MUSIC_BYTES) {
            setMusicError('The song must be 4 MB or smaller.');
            event.target.value = '';
            return;
        }
        setMusicLoading(true);
        try {
            const response = await fetch(`/api/music${adminFor ? `?for=${encodeURIComponent(adminFor)}` : ''}`, {
                method: 'POST',
                headers: { 'Content-Type': file.type || 'application/octet-stream', 'X-File-Name': encodeURIComponent(file.name) },
                body: file,
            });
            const result = await response.json().catch(() => ({}));
            if (!response.ok)
                throw new Error(result.error || 'Could not upload the song.');
            setMusic({ url: result.url, name: result.name });
            setDirty(true);
        }
        catch (cause) {
            setMusicError(cause instanceof Error ? cause.message : 'Could not upload the song.');
            event.target.value = '';
        }
        finally {
            setMusicLoading(false);
        }
    }
    const Shell = adminFor ? 'div' : 'main';
    return (<Shell className="iv-editor min-h-screen bg-[var(--iv-ivory)] px-4 py-8 text-[var(--iv-ink)] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-7">
            <p className="text-xs font-semibold uppercase tracking-[.2em] text-[var(--iv-maroon)]">{selectedTemplate.category.replace('_', ' ')}</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">{invitation ? 'Edit invitation' : selectedTemplate.name}</h1>
          <p className="mt-2 max-w-2xl text-sm text-[var(--iv-muted)]">{selectedTemplate.description}</p>
        </div>

        <div className="grid items-start gap-7 lg:grid-cols-[minmax(300px,440px)_minmax(0,1fr)] lg:gap-10">
          <form onSubmit={saveInvitation} className="iv-editor-form order-1 space-y-5 rounded-2xl border border-[var(--iv-gold-soft)] bg-[var(--iv-cream)] p-5 shadow-sm sm:p-7">
            <div className="rounded-lg border border-[var(--iv-gold-soft)] bg-[var(--iv-ivory)] p-3"><p className="text-xs uppercase tracking-wider text-[var(--iv-muted)]">Selected package</p><p className="mt-1 font-semibold">{selectedPackage.name} · LKR {selectedPackage.amount.toLocaleString()}</p><p className="mt-1 text-xs text-[var(--iv-muted)]">{adminFor ? 'Editing options are based on this package.' : 'Your editing options are based on this package.'}</p></div>
            {selectedPackage.canSwitchTemplate ? <label className="block text-sm font-medium">Template<select value={selectedTemplateId} onChange={(event) => { setSelectedTemplateId(event.target.value); setDirty(true); }} className="mt-1.5 w-full rounded-lg border border-[var(--iv-gold-soft)] bg-white px-3 py-2.5 text-sm outline-none focus:border-[var(--iv-maroon)]">{templateOptions.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.category.replace('_', ' ')}</option>)}</select></label> : <p className="rounded-lg border border-[var(--iv-gold-soft)] px-3 py-2.5 text-sm">Design: <strong>{selectedTemplate.name}</strong><span className="mt-1 block text-xs text-[var(--iv-muted)]">Template changes are available with Premium.</span></p>}
            <fieldset>
              <legend className="mb-3 text-sm font-semibold">Invitation type</legend>
              <div className="grid grid-cols-2 gap-2">
                {['common', 'personal'].map((type) => (<button key={type} type="button" disabled={type === 'personal' && !selectedPackage.canUsePersonal} onClick={() => { setInvitationType(type); setDirty(true); }} aria-pressed={invitationType === type} className={`rounded-lg border px-3 py-2.5 text-sm font-medium capitalize disabled:cursor-not-allowed disabled:opacity-40 ${invitationType === type ? 'border-[var(--iv-maroon)] bg-[var(--iv-maroon)] text-[var(--iv-ivory)]' : 'border-[var(--iv-gold-soft)] text-[var(--iv-deep)] hover:bg-[var(--iv-cream)]'}`}>
                    {type === 'common' ? 'Common' : 'Personal'}
                  </button>))}
              </div>
              <p className="mt-2 text-xs text-[var(--iv-muted)]">{invitationType === 'common' ? 'One shared invitation for everyone.' : 'Personal invitations include a guest greeting.'}</p>
            </fieldset>

            {invitationType === 'personal' && <Field label="Guest name" value={guestName} onChange={(value) => { setGuestName(value); setDirty(true); }} placeholder="e.g. Nadeesha Perera"/>}
            <Field label="Host name(s)" value={hostNames} onChange={(value) => { setHostNames(value); setDirty(true); }} required/>
            <Field label="Event title" value={eventTitle} onChange={(value) => { setEventTitle(value); setDirty(true); }} required/>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Date" type="date" value={date} onChange={(value) => { setDate(value); setDirty(true); }} required/>
              <Field label="Time" type="time" value={time} onChange={(value) => { setTime(value); setDirty(true); }} required/>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="RSVP deadline (optional)" type="date" value={rsvpDeadline} onChange={(value) => { setRsvpDeadline(value); setDirty(true); }}/>
              <label className="block text-sm font-medium">Maximum guest count<select value={maxPartySize} onChange={(event) => { setMaxPartySize(Number(event.target.value)); setDirty(true); }} className="mt-1.5 w-full rounded-lg border border-[var(--iv-gold-soft)] bg-white px-3 py-2.5 text-sm outline-none focus:border-[var(--iv-maroon)]">{Array.from({ length: 20 }, (_, index) => index + 1).map((size) => <option key={size} value={size}>{size} {size === 1 ? 'person' : 'people'}</option>)}</select></label>
            </div>
            {usesParents && <>
              <Field label="Bride's parents (optional)" value={firstParents} onChange={(value) => { setFirstParents(value); setDirty(true); }} placeholder="e.g. Mr. Sisira Jayarathna & Mrs. Pushpa Thennakoon"/>
              <Field label="Groom's parents (optional)" value={secondParents} onChange={(value) => { setSecondParents(value); setDirty(true); }} placeholder="e.g. Mr. Champaka Paranawithana & Mrs. Susila Gamage"/>
            </>}
            {textFields.length > 0 && <WordingFields fields={textFields} value={texts} onChange={(value) => { setTexts(value); setDirty(true); }}/>}
            {usesTimeline && <TimelineFields value={timeline} onChange={(value) => { setTimeline(value); setDirty(true); }}/>}
            <Field label="Venue" value={venue} onChange={(value) => { setVenue(value); setDirty(true); }} required/>
            <Field label="Map link (optional)" type="url" value={mapLink} onChange={(value) => { setMapLink(value); setDirty(true); }} placeholder="https://maps.google.com/..."/>
            {isGolden && selectedPackage.maxPhotos > 3 && <WeddingGoldenFields value={weddingDetails} onChange={(value) => { setWeddingDetails(value); setDirty(true); }}/>}
            {usesPhotoSlots && selectedPackage.maxPhotos > 0 && <div>
              <p className="text-sm font-medium">Photos (optional)</p>
              <p className="mt-1 text-xs text-[var(--iv-muted)]">Add your own pictures. Empty spaces keep the design&apos;s sample photo. JPG, PNG, or WebP · up to 5 MB each.</p>
              <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {allowedPhotoSlots.map((slot) => <div key={slot}>
                  <TemplatePhotoSlot slot={slot} label={customPhotoSlotLabel(slot)} src={photos[slot] || (slot === 'hero' ? photo : '') || undefined} onChange={changeSlotPhoto} onBusyChange={slotBusy} className="aspect-[3/4] rounded-lg border border-[var(--iv-gold-soft)]"/>
                  <p className="mt-1 text-center text-xs text-[var(--iv-muted)]">{customPhotoSlotLabel(slot)}</p>
                </div>)}
              </div>
              {allowedPhotoSlots.length < designPhotoSlots.length && <p className="mt-2 text-xs text-[var(--iv-muted)]">This design has {designPhotoSlots.length} photo spaces. The {selectedPackage.name ?? 'current'} package includes {selectedPackage.maxPhotos}; the rest keep the sample photos.</p>}
            </div>}
            {!isGolden && !usesPhotoSlots && selectedPackage.maxPhotos > 0 && <div>
              <label className="block text-sm font-medium">Invitation photo (optional)<input ref={photoInput} type="file" accept="image/jpeg,image/png,image/webp" onChange={async (event) => {
                var _a;
                const file = (_a = event.target.files) === null || _a === void 0 ? void 0 : _a[0];
                if (!file)
                    return;
                setPhotoError('');
                setPhotoLoading(true);
                try {
                    const optimizedPhoto = await uploadInvitationPhoto(file);
                    setPhoto(optimizedPhoto);
                    setDirty(true);
                }
                catch (cause) {
                    setPhotoError(cause instanceof Error ? cause.message : 'Could not process this image.');
                    event.target.value = '';
                }
                finally {
                    setPhotoLoading(false);
                }
            }} className="mt-1.5 block w-full rounded-lg border border-[var(--iv-gold-soft)] bg-white px-3 py-2.5 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-[var(--iv-cream)] file:px-3 file:py-1.5 file:text-xs file:font-semibold"/></label>
              <p className="mt-1 text-xs text-[var(--iv-muted)]">JPG, PNG, or WebP · up to 5 MB · resized to 1600 px wide</p>
              {photoLoading && <p role="status" className="mt-2 text-xs text-[var(--iv-maroon)]">Optimizing photo…</p>}
              {photoError && <p role="alert" className="mt-2 text-xs text-red-700">{photoError}</p>}
              {photo && <div className="mt-3 flex items-center gap-3"><img src={photo} alt="Invitation photo preview" className="h-20 w-28 rounded-lg border border-[var(--iv-gold-soft)] object-cover"/><button type="button" onClick={() => { setPhoto(''); setDirty(true); if (photoInput.current)
            photoInput.current.value = ''; }} className="text-xs font-medium text-[var(--iv-maroon)] underline">Remove photo</button></div>}
            </div>}
            <label className="block text-sm font-medium">{isGolden ? 'Our story' : 'Message'}<textarea value={message} onChange={(event) => { setMessage(event.target.value); setDirty(true); }} rows={4} maxLength={500} className="mt-1.5 w-full rounded-lg border border-[var(--iv-gold-soft)] px-3 py-2.5 text-sm outline-none focus:border-[var(--iv-maroon)] focus:ring-2 focus:ring-[var(--iv-maroon)]/20"/></label>
            <div>
              <label className="block text-sm font-medium">Background music (optional)<input ref={musicInput} type="file" accept={MUSIC_ACCEPT} onChange={uploadMusic} disabled={musicLoading} className="mt-1.5 block w-full rounded-lg border border-[var(--iv-gold-soft)] bg-white px-3 py-2.5 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-[var(--iv-cream)] file:px-3 file:py-1.5 file:text-xs file:font-semibold"/></label>
              <p className="mt-1 text-xs text-[var(--iv-muted)]">MP3, M4A or OGG · up to 4 MB · plays on a loop when guests open the invitation</p>
              {musicLoading && <p role="status" className="mt-2 text-xs text-[var(--iv-maroon)]">Uploading song…</p>}
              {musicError && <p role="alert" className="mt-2 text-xs text-red-700">{musicError}</p>}
              {music && <div className="mt-3 space-y-2 rounded-lg border border-[var(--iv-gold-soft)] bg-white p-3">
                <p className="truncate text-xs font-medium text-[var(--iv-deep)]" title={music.name}>♪ {music.name}</p>
                <audio controls preload="none" src={music.url} className="w-full"/>
                <button type="button" onClick={() => { setMusic(null); setDirty(true); if (musicInput.current)
            musicInput.current.value = ''; }} className="text-xs font-medium text-[var(--iv-maroon)] underline">Remove music</button>
              </div>}
            </div>
            {selectedPackage.canCustomizeColors && <fieldset>
              <legend className="mb-2 text-sm font-medium">Invitation colors</legend>
              <div className="flex flex-wrap gap-4">
                {['primary', 'secondary', 'accent'].map((key) => <label key={key} className="flex items-center gap-2 text-xs capitalize text-[var(--iv-muted)]">{key}<input type="color" value={colors[key]} onChange={(event) => { setColors((current) => (Object.assign(Object.assign({}, current), { [key]: event.target.value }))); setDirty(true); }} className="h-8 w-10 cursor-pointer rounded border border-[var(--iv-gold-soft)] bg-white p-1"/></label>)}
              </div>
            </fieldset>}
            {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            <div className="flex gap-3"><button type="submit" disabled={saving || uploading} className="flex-1 rounded-lg bg-[var(--iv-maroon)] px-4 py-3 text-sm font-semibold text-[var(--iv-ivory)] transition hover:bg-[var(--iv-deep)] disabled:opacity-60">{saving ? 'Saving…' : musicLoading ? 'Uploading song…' : uploading ? 'Adding photos…' : invitation ? 'Save changes' : 'Save invitation'}</button>{invitation && <Link href={`/invitations/${invitation.id}`} className="rounded-lg border border-[var(--iv-gold-soft)] px-4 py-3 text-sm font-medium text-[var(--iv-deep)]">Cancel</Link>}</div>
          </form>

          <section className="order-2 min-w-0 lg:sticky lg:top-20" aria-label="Live invitation preview">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Live preview</h2>
              <span className="text-xs text-[var(--iv-muted)]">Updates as you type</span>
            </div>
            {isGolden && <p className="mb-3 rounded-lg border border-[var(--iv-gold-soft)] bg-[var(--iv-cream)] p-3 text-xs leading-5 text-[var(--iv-muted)]">Select the + on any photo space below to add a picture. Each space saves its own photo. JPG, PNG or WebP · up to 5 MB per picture.</p>}
            <div className={`iv-editor-preview overflow-hidden rounded-2xl border border-[var(--iv-gold-soft)] bg-white shadow-lg${selectedTemplate.layout === 'page' ? ' max-h-[780px] overflow-y-auto' : ''}`}>
              <Invitation displayMode="preview" rsvpDeadline={rsvpDeadline} weddingDetails={weddingDetails} photos={photos} onPhotoChange={(slot, value) => { if (slot === 'hero')
        setPhoto(''); setPhotos((current) => { const next = Object.assign({}, current); if (value)
        next[slot] = value;
    else
        delete next[slot]; return next; }); setDirty(true); }} onPhotoUploadStateChange={(slot, busy) => setUploadingSlots((current) => { const next = new Set(current); if (busy)
        next.add(slot);
    else
        next.delete(slot); return next; })} hostNames={hostNames || 'Host names'} eventTitle={eventTitle || 'Event title'} date={date} time={time} venue={venue || 'Venue'} mapLink={mapLink || undefined} message={message} firstParents={usesParents ? firstParents : undefined} secondParents={usesParents ? secondParents : undefined} timeline={usesTimeline ? cleanTimeline(timeline) : undefined} texts={textFields.length ? cleanTexts(textFields, texts) : undefined} photo={photo || undefined} colors={colors} guestName={invitationType === 'personal' ? guestName || 'Guest name' : undefined}/>
            </div>
          </section>
        </div>
      </div>
    </Shell>);
}
function Field({ label, value, onChange, type = 'text', placeholder, required = false }) {
    return <label className="block text-sm font-medium">{label}<input type={type} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} required={required} className="mt-1.5 w-full rounded-lg border border-[var(--iv-gold-soft)] px-3 py-2.5 text-sm outline-none focus:border-[var(--iv-maroon)] focus:ring-2 focus:ring-[var(--iv-maroon)]/20"/></label>;
}
