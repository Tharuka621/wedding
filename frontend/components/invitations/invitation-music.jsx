'use client';
import { useEffect, useRef, useState } from 'react';

/**
 * Floating play/pause button for an invitation's background song.
 * Browsers block sound until the visitor interacts, so the song starts on the first tap or key press
 * anywhere on the page (or straight away if the browser allows it).
 */
export function InvitationMusic({ src, title, playLabel = 'Play music', pauseLabel = 'Pause music', autoStart = true }) {
    const audio = useRef(null);
    const [playing, setPlaying] = useState(false);
    const [failed, setFailed] = useState(false);
    const stoppedByGuest = useRef(false);
    useEffect(() => {
        const element = audio.current;
        if (!element || !autoStart)
            return;
        // Browsers allow sound only after a tap: these events count as one (a finger lifting, a click, a key).
        const TAP_EVENTS = ['pointerup', 'touchend', 'click', 'keydown'];
        // Tries on every tap until the song plays; a refused try (such as on the first touch) is not the end.
        const tryStart = () => {
            if (stoppedByGuest.current || !element.paused)
                return;
            element.play().then(remove).catch(() => { });
        };
        const pageTap = (event) => {
            if (event.target instanceof Element && event.target.closest('[data-music-toggle]'))
                return;
            tryStart();
        };
        const remove = () => {
            TAP_EVENTS.forEach((type) => document.removeEventListener(type, pageTap, true));
            window.removeEventListener('invitation-interaction', tryStart);
        };
        element.play().then(remove).catch(() => {
            TAP_EVENTS.forEach((type) => document.addEventListener(type, pageTap, true));
            // A tap inside the invitation design (such as on its envelope seal) arrives as this event from its frame.
            window.addEventListener('invitation-interaction', tryStart);
        });
        return () => { remove(); element.pause(); };
    }, [src, autoStart]);
    function toggle() {
        const element = audio.current;
        if (!element)
            return;
        if (element.paused) {
            stoppedByGuest.current = false;
            element.play().catch(() => setFailed(true));
        }
        else {
            stoppedByGuest.current = true;
            element.pause();
        }
    }
    if (failed)
        return null;
    const label = playing ? pauseLabel : playLabel;
    return (<>
      {/* Only the song's details load up front, so the song doesn't slow the invitation; it streams once it plays. */}
      <audio ref={audio} src={src} loop preload="metadata" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onError={() => setFailed(true)}/>
      <button type="button" data-music-toggle onClick={toggle} aria-pressed={playing} aria-label={title ? `${label}: ${title}` : label} title={label} className="fixed bottom-5 right-5 z-50 grid h-14 w-14 place-items-center rounded-full border border-[var(--iv-gold-soft)] bg-[var(--iv-maroon)] text-[var(--iv-ivory)] shadow-xl shadow-black/30 transition hover:bg-[var(--iv-deep)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--iv-gold)]">
        {playing && <span aria-hidden="true" className="absolute inset-0 rounded-full border-2 border-[var(--iv-gold)] motion-safe:animate-ping opacity-40"/>}
        <span aria-hidden="true" className="relative grid place-items-center">
          {playing
            ? <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>
            : <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M9 18V6l11-2v12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>}
        </span>
      </button>
    </>);
}
