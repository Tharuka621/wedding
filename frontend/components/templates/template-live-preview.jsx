'use client';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { getTemplate } from './registry';
import { isCustomTemplateId } from '@/lib/custom-template-render';

/**
 * A template shown at full size, so a visitor can scroll through it and try it out before choosing it.
 * Uploaded designs run in their own sandboxed frame, so they play as guests see them, envelope intro
 * included. Built-in designs use preview mode, which keeps their envelopes and frames inside the box
 * instead of covering the whole screen.
 */
export function TemplateLivePreview({ id, data }) {
    const registered = getTemplate(id);
    if (!registered?.Component)
        return null;
    const Component = registered.Component;
    return <Component {...data} displayMode={isCustomTemplateId(id) ? 'public' : 'preview'}/>;
}

/** A pop-up with a phone-sized live preview of a template and a button to start with it. */
export function TemplatePreviewDialog({ template, onClose }) {
    const closeButton = useRef(null);
    useEffect(() => {
        const overflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        closeButton.current?.focus();
        const onKey = (event) => { if (event.key === 'Escape') onClose(); };
        document.addEventListener('keydown', onKey);
        return () => {
            document.body.style.overflow = overflow;
            document.removeEventListener('keydown', onKey);
        };
    }, [onClose]);
    return <div role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }} className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm sm:p-6">
      <div role="dialog" aria-modal="true" aria-label={`${template.name} preview`} className="flex max-h-full w-full max-w-[420px] flex-col gap-3">
        <div className="flex items-center justify-between gap-3 text-white">
          <p className="truncate font-serif text-lg">{template.name}</p>
          <button ref={closeButton} type="button" onClick={onClose} aria-label="Close preview" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/15 text-2xl leading-none hover:bg-white/25">×</button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-[22px] border-[6px] border-[#231c1d] bg-white" style={{ height: 'min(74dvh, 760px)' }}>
          <TemplateLivePreview id={template.id} data={{ ...template.sampleData, colors: template.colors }}/>
        </div>
        <Link href={`/templates/${template.id}`} className="rounded-full bg-[var(--iv-maroon)] px-5 py-3 text-center text-sm font-semibold text-white hover:bg-[var(--iv-deep)]">Use this template →</Link>
      </div>
    </div>;
}
