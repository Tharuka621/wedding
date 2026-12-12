'use client';
import Link from 'next/link';
import { useState } from 'react';
import { getTemplate, registerCustomTemplates } from './registry';
import { TemplateEditor } from './template-editor';
import { INVITATION_PACKAGES } from '@/lib/packages';
export function TemplateBuilderPage({ templateId, customTemplate }) {
    if (customTemplate)
        registerCustomTemplates([customTemplate]);
    const template = getTemplate(templateId);
    const [packageCode, setPackageCode] = useState('');
    if (!template)
        return <main className="iv-state-page"><span className="iv-state-icon" aria-hidden="true">✉</span><h1>Template not found</h1><Link className="iv-state-link" href="/#templates">Browse templates</Link></main>;
    if (!packageCode)
        return <main className="iv-editor min-h-screen bg-[var(--iv-ivory)] px-4 py-8 text-[var(--iv-ink)] sm:px-6 lg:px-8">
          <div className="mx-auto max-w-5xl">
            <Link href="/#templates" className="text-sm font-medium text-[var(--iv-maroon)]">← Browse templates</Link>
            <div className="mt-8 text-center"><p className="text-xs font-semibold uppercase tracking-[.2em] text-[var(--iv-maroon)]">Choose your package</p><h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Select a package before you start</h1><p className="mx-auto mt-3 max-w-2xl text-sm text-[var(--iv-muted)]">Your package determines the invitation editing options available to you. You can see the exact features before entering your event details.</p></div>
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {Object.entries(INVITATION_PACKAGES).map(([code, item]) => <button type="button" key={code} onClick={() => setPackageCode(code)} className="rounded-2xl border border-[var(--iv-gold-soft)] bg-[var(--iv-cream)] p-5 text-left shadow-sm transition hover:-translate-y-1 hover:border-[var(--iv-maroon)]">
                <p className="text-lg font-semibold">{item.name}</p><p className="mt-2 text-2xl font-semibold text-[var(--iv-maroon)]">LKR {item.amount.toLocaleString()}</p><p className="mt-2 text-sm text-[var(--iv-muted)]">{item.description}</p><ul className="mt-4 space-y-2 text-sm">{item.features.map((feature) => <li key={feature}>✓ {feature}</li>)}</ul><span className="mt-5 block rounded-lg bg-[var(--iv-maroon)] px-4 py-2.5 text-center text-sm font-semibold text-[var(--iv-ivory)]">Select {item.name}</span>
              </button>)}
            </div>
          </div>
        </main>;
    return <div className="relative"><Link href="/#templates" className="absolute right-4 top-4 z-10 rounded-full bg-white/90 px-4 py-2 text-sm font-medium text-[var(--iv-deep)] shadow-sm hover:bg-white">← Browse templates</Link><TemplateEditor template={template} packageCode={packageCode}/></div>;
}
