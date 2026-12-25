'use client';
import { useEffect, useRef, useState } from 'react';
import { buildTemplateDocument } from '@/lib/custom-template-render';

const MIN_HEIGHT = 480;
const MAX_HEIGHT = 20000;
const PREVIEW_DELAY_MS = 300;

// One download per design per visit, shared by every place that shows it (thumbnails, previews, the invitation).
const designRequests = new Map();
function loadDesign(templateId) {
  if (!designRequests.has(templateId)) {
    const request = fetch(`/api/custom-templates/${encodeURIComponent(templateId)}`)
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error('unavailable'))));
    // A failed download is tried again next time rather than remembered.
    request.catch(() => designRequests.delete(templateId));
    designRequests.set(templateId, request);
  }
  return designRequests.get(templateId);
}

/**
 * Shows an uploaded design in a sandboxed iframe. Without allow-same-origin the design runs as an
 * unknown origin, so its code cannot read this site's cookies, pages or logged-in APIs.
 */
/** Settings a design can ask for with postMessage({ type: 'invitation-settings', rsvp: 'below', accent: '#a8843a' }). */
function readDesignSettings(message) {
  return {
    rsvpBelow: message.rsvp === 'below',
    accent: /^#[0-9a-fA-F]{6}$/.test(String(message.accent ?? '')) ? message.accent : undefined,
  };
}

const buildDocument = (design, templateId, origin, dataKey, displayMode) => buildTemplateDocument({
  html: design.html, version: design.version, templateId, origin,
  data: { ...JSON.parse(dataKey), displayMode: displayMode || 'public' },
});

/** initialDesign ({ html, version, origin }) puts the design in the server's response; without it the browser fetches it. */
export function CustomTemplateFrame({ templateId, initialDesign, displayMode, fitScreen, onPhotoChange, onPhotoUploadStateChange, rsvpContent, onOpenRsvp, onDesignSettings, ...data }) {
  const frame = useRef(null);
  const [design, setDesign] = useState(initialDesign ?? null);
  const html = design?.html ?? null;
  const [failed, setFailed] = useState(false);
  const isThumbnail = displayMode === 'thumbnail';
  const dataKey = JSON.stringify(data);
  const [srcDoc, setSrcDoc] = useState(() => (initialDesign ? buildDocument(initialDesign, templateId, initialDesign.origin, dataKey, displayMode) : ''));
  // Until the design reports its height, a full-screen intro gets the screen's height (up to its own largest size).
  const [height, setHeight] = useState(fitScreen ? 'min(100svh, 782px)' : MIN_HEIGHT);

  useEffect(() => {
    if (initialDesign) return undefined;
    let active = true;
    loadDesign(templateId)
      .then((result) => { if (active) setDesign(result); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [templateId, initialDesign]);

  useEffect(() => {
    if (html === null) return undefined;
    // displayMode lets a design skip intros, such as an envelope opening, in editor previews and thumbnails.
    const build = () => setSrcDoc(buildDocument(design, templateId, window.location.origin, dataKey, displayMode));
    // Rebuilding reloads the frame, so wait for a pause in typing once it is showing.
    const timer = window.setTimeout(build, srcDoc ? PREVIEW_DELAY_MS : 0);
    return () => window.clearTimeout(timer);
  }, [html, templateId, dataKey, displayMode]); // eslint-disable-line react-hooks/exhaustive-deps

  // On the guest's invitation the design learns the screen height, so an intro such as the envelope can fill it.
  useEffect(() => {
    const element = frame.current;
    if (!fitScreen || isThumbnail || !element) return undefined;
    const send = () => element.contentWindow?.postMessage({ type: 'invitation-viewport', height: window.innerHeight }, '*');
    element.addEventListener('load', send);
    window.addEventListener('resize', send);
    send();
    return () => {
      element.removeEventListener('load', send);
      window.removeEventListener('resize', send);
    };
  }, [fitScreen, isThumbnail, srcDoc]);

  useEffect(() => {
    if (isThumbnail) return undefined;
    const onMessage = (event) => {
      if (event.source !== frame.current?.contentWindow) return;
      const type = event.data?.type;
      if (type === 'invitation-frame-height') {
        const next = Number(event.data.height);
        if (Number.isFinite(next)) setHeight(Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, next)));
      } else if (type === 'invitation-interaction') {
        // Taps inside the frame don't reach this page, so pass them on: the music player starts on a guest's first tap.
        window.dispatchEvent(new Event('invitation-interaction'));
      } else if (type === 'invitation-open-rsvp') {
        onOpenRsvp?.();
      } else if (type === 'invitation-settings') {
        onDesignSettings?.(readDesignSettings(event.data));
      }
    };
    window.addEventListener('message', onMessage);
    // Messages the design sent before this code ran (see FrameMessageBuffer).
    const early = window.__frameMessages;
    if (early) {
      early.stop();
      delete window.__frameMessages;
      early.list.forEach(onMessage);
    }
    return () => window.removeEventListener('message', onMessage);
  }, [isThumbnail, onOpenRsvp, onDesignSettings]);

  if (failed) return <div className="grid min-h-48 place-items-center p-6 text-center text-sm text-stone-500">This invitation design is unavailable.</div>;
  // A soft, wordless card while the design arrives, so guests never see a "loading" message.
  if (!srcDoc) {
    return (
      <div role="status" className={`grid h-full w-full place-items-center bg-[#f6efe4] ${isThumbnail ? 'min-h-48' : 'min-h-[480px]'}`}>
        <span aria-hidden="true" className="text-3xl text-[#b08a3e]/60 motion-safe:animate-pulse">♡</span>
        <span className="sr-only">Opening the invitation</span>
      </div>
    );
  }

  const title = `${data.eventTitle || 'Invitation'} design`;
  if (isThumbnail) {
    return (
      <div className="relative h-full min-h-48 w-full overflow-hidden">
        <iframe ref={frame} title={title} srcDoc={srcDoc} sandbox="allow-scripts" loading="lazy" tabIndex={-1} className="pointer-events-none absolute left-0 top-0 h-[200%] w-[200%] origin-top-left scale-50 border-0"/>
      </div>
    );
  }
  return <iframe ref={frame} title={title} srcDoc={srcDoc} sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-top-navigation-to-custom-protocols" allow="autoplay" loading={fitScreen ? 'eager' : 'lazy'} style={{ height }} className="block w-full border-0"/>;
}
