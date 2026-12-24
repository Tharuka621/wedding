'use client';
import { useEffect, useRef, useState } from 'react';
import { buildTemplateDocument } from '@/lib/custom-template-render';

const MIN_HEIGHT = 480;
const MAX_HEIGHT = 20000;
const PREVIEW_DELAY_MS = 300;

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

export function CustomTemplateFrame({ templateId, displayMode, onPhotoChange, onPhotoUploadStateChange, rsvpContent, onOpenRsvp, onDesignSettings, ...data }) {
  const frame = useRef(null);
  const [html, setHtml] = useState(null);
  const [failed, setFailed] = useState(false);
  const [srcDoc, setSrcDoc] = useState('');
  const [height, setHeight] = useState(MIN_HEIGHT);
  const isThumbnail = displayMode === 'thumbnail';
  const dataKey = JSON.stringify(data);

  useEffect(() => {
    let active = true;
    fetch(`/api/custom-templates/${encodeURIComponent(templateId)}`)
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error('unavailable'))))
      .then((result) => { if (active) setHtml(result.html); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [templateId]);

  useEffect(() => {
    if (html === null) return undefined;
    // displayMode lets a design skip intros, such as an envelope opening, in editor previews and thumbnails.
    const build = () => setSrcDoc(buildTemplateDocument({ html, templateId, origin: window.location.origin, data: { ...JSON.parse(dataKey), displayMode: displayMode || 'public' } }));
    // Rebuilding reloads the frame, so wait for a pause in typing once it is showing.
    const timer = window.setTimeout(build, srcDoc ? PREVIEW_DELAY_MS : 0);
    return () => window.clearTimeout(timer);
  }, [html, templateId, dataKey, displayMode]); // eslint-disable-line react-hooks/exhaustive-deps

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
    return () => window.removeEventListener('message', onMessage);
  }, [isThumbnail, onOpenRsvp, onDesignSettings]);

  if (failed) return <div className="grid min-h-48 place-items-center p-6 text-center text-sm text-stone-500">This invitation design is unavailable.</div>;
  if (!srcDoc) return <div className="grid h-full min-h-48 place-items-center text-sm text-stone-500" role="status">Loading design…</div>;

  const title = `${data.eventTitle || 'Invitation'} design`;
  if (isThumbnail) {
    return (
      <div className="relative h-full min-h-48 w-full overflow-hidden">
        <iframe ref={frame} title={title} srcDoc={srcDoc} sandbox="allow-scripts" loading="lazy" tabIndex={-1} className="pointer-events-none absolute left-0 top-0 h-[200%] w-[200%] origin-top-left scale-50 border-0"/>
      </div>
    );
  }
  return <iframe ref={frame} title={title} srcDoc={srcDoc} sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-top-navigation-to-custom-protocols" allow="autoplay" loading="lazy" style={{ height }} className="block w-full border-0"/>;
}
