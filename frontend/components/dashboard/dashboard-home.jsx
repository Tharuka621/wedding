'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { HARDCODED_TEMPLATES, loadState } from '@/lib/mock-data';
import { getTemplate } from '@/components/templates/registry';
import { TemplatePreviewDialog } from '@/components/templates/template-live-preview';
import { MyInvitationsRow } from './my-invitations-row';
const CATEGORY_ROWS = [
    { key: 'all', title: 'All', icon: '♡' },
    { key: 'wedding', title: 'Wedding', icon: '♡' },
    { key: 'birthday', title: 'Birthday', icon: '🎁' },
    { key: 'baby_shower', title: 'Baby Shower', icon: '♡' },
    { key: 'housewarming', title: 'Housewarming', icon: '⌂' },
    { key: 'religious_cultural', title: 'Religious', icon: '✣' },
    { key: 'corporate', title: 'Corporate', icon: '▣' },
];
function toCard(template, index, tier) {
    return Object.assign(Object.assign({}, template), { bgColor: template.colors.secondary, primaryColor: template.colors.primary, secondaryColor: template.colors.accent, symbol: ['✦', '❋', '❀', '♡'][index % 4], isPremium: tier ? tier === 'pro' : index % 6 === 5 });
}
function TemplateCover({ template }) {
    const registered = getTemplate(template.id);
    if (!registered?.Component) {
        return <div className="grid h-full place-items-center text-4xl" style={{ color: template.colors.primary }}>{template.symbol}</div>;
    }
    const Preview = registered.Component;
    return <div className="iv-template-cover-preview h-full w-full overflow-hidden [&_*]:pointer-events-none"><Preview {...template.sampleData} colors={template.colors} displayMode="thumbnail" /></div>;
}
export function DashboardHome() {
    var _a;
    const [templates, setTemplates] = useState([]);
    const [previewing, setPreviewing] = useState(null);
    const closePreview = useCallback(() => setPreviewing(null), []);
    const [category, setCategory] = useState('all');
    const [loading, setLoading] = useState(true);
    const search = (_a = useSearchParams().get('q')) !== null && _a !== void 0 ? _a : '';
    useEffect(() => {
        // Load templates asynchronously to avoid synchronous setState inside effect body
        const load = async () => {
            const storedTemplates = loadState().templates;
            const response = await fetch('/api/templates').catch(() => null);
            const enabled = (response === null || response === void 0 ? void 0 : response.ok) ? await response.json() : HARDCODED_TEMPLATES.map((item, index) => (Object.assign(Object.assign({}, item), { tier: index % 6 === 5 ? 'pro' : 'free' })));
            const source = [...storedTemplates.filter(item => enabled.some(template => template.id === item.id)), ...enabled.filter((item) => !storedTemplates.some((stored) => stored.id === item.id))];
            setTemplates(source.map((template, index) => toCard(template, index, template.tier)));
            setLoading(false);
        };
        // Use microtask so setState is not called synchronously in the effect
        const id = window.setTimeout(load, 0);
        return () => window.clearTimeout(id);
    }, []);
    const normalizedSearch = search.trim().toLocaleLowerCase();
    const filteredTemplates = useMemo(() => {
        return templates.filter((template) => {
            const matchesCategory = category === 'all' || template.category === category;
            const matchesSearch = !normalizedSearch || `${template.name} ${template.description} ${template.category}`.toLocaleLowerCase().includes(normalizedSearch);
            return matchesCategory && matchesSearch;
        });
    }, [category, normalizedSearch, templates]);
    return (<main className="iv-dashboard min-h-screen overflow-hidden bg-[var(--iv-ivory)] pb-12 text-[var(--iv-ink)]">
      <section className="iv-dashboard-hero relative min-h-[440px] overflow-hidden sm:min-h-[540px]">
        <div className="mx-auto flex min-h-[440px] max-w-7xl items-center px-6 py-10 sm:min-h-[540px] sm:px-10">
          <div className="max-w-xl">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.25em] text-[var(--iv-maroon)]">Your moments, beautifully told</p>
            <h1 className="max-w-lg font-serif text-4xl font-semibold leading-[.98] tracking-tight text-[var(--iv-deep)] sm:text-6xl">Create Stunning Wedding Invitations</h1>
            <p className="mt-4 max-w-md text-sm leading-6 text-[var(--iv-muted)] sm:text-base">Discover elegant templates, personalize them effortlessly, and share your special moments in style.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/templates/wedding-classic" className="rounded-full bg-[var(--iv-maroon)] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[var(--iv-deep)]">＋ Create Invitation</Link>
              <a href="#templates" className="rounded-full border border-[var(--iv-maroon)] px-5 py-3 text-sm font-semibold text-[var(--iv-maroon)] transition hover:bg-white/70">▱ Browse Templates</a>
            </div>
          </div>
        </div>
      </section>

      <div id="templates" className="mx-auto max-w-7xl scroll-mt-20 px-4 sm:px-8">
        <section className="iv-dashboard-benefits -mt-5 grid grid-cols-2 gap-3 rounded-2xl px-5 py-4 sm:grid-cols-4 sm:gap-0">
          {[['✦', 'Choose a Template', 'From a variety of styles'], ['✎', 'Personalize Easily', 'Add your details and photos'], ['♧', 'Share Instantly', 'Send via link or QR code'], ['▣', 'Download & Print', 'Get high-quality files']].map(([icon, title, description]) => <div key={title} className="flex items-center gap-3 border-[var(--iv-gold-soft)] px-3 py-2 sm:border-r last:border-0"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#fff0f1] text-lg text-[var(--iv-maroon)]">{icon}</span><div><strong className="block text-xs text-[var(--iv-deep)]">{title}</strong><span className="text-[10px] text-[var(--iv-muted)]">{description}</span></div></div>)}
        </section>
        <MyInvitationsRow />
        <section className="iv-dashboard-template-section" aria-label="Explore templates">
          <div className="mb-4 flex items-end justify-between"><div><h2 className="font-serif text-2xl font-semibold text-[var(--iv-deep)]">Explore Templates</h2><div className="mt-3 flex flex-wrap gap-2">{CATEGORY_ROWS.map(({ key, title, icon }) => <button type="button" key={key} onClick={() => setCategory(key)} className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${category === key ? 'bg-[var(--iv-maroon)] text-white' : 'bg-white/70 text-[var(--iv-deep)] hover:bg-white'}`}><span className="mr-1">{icon}</span>{title}</button>)}</div></div><button type="button" className="hidden rounded-full border border-[var(--iv-gold-soft)] px-4 py-2 text-xs text-[var(--iv-deep)] sm:block">⌄ Most Popular</button></div>
          {loading ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">{Array.from({ length: 10 }).map((_, index) => <div key={index} className="aspect-[.82] animate-pulse rounded-xl bg-white/70"/>)}</div> : filteredTemplates.length === 0 ? <p className="py-12 text-center text-sm text-[var(--iv-muted)]">No templates match “{search}”. Try another search.</p> : <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">{filteredTemplates.map((template) => <div key={template.id} className="relative"><Link href={`/templates/${template.id}`} className="iv-dashboard-template-card group block overflow-hidden rounded-xl bg-white shadow-sm"><div className="relative aspect-[.82] overflow-hidden" style={{ background: template.bgColor }}><TemplateCover template={template}/><span className="absolute right-2 top-2 z-10 grid h-7 w-7 place-items-center rounded-full bg-white/85 text-sm text-[var(--iv-maroon)]">♡</span></div><p className="px-2 py-3 text-center font-serif text-sm text-[var(--iv-deep)]">{template.name}</p></Link><button type="button" onClick={() => setPreviewing(template)} aria-label={`Preview ${template.name}`} className="absolute left-2 top-2 z-10 rounded-full bg-[var(--iv-deep)]/85 px-3 py-1.5 text-xs font-semibold text-white shadow hover:bg-[var(--iv-deep)]">Preview</button></div>)}</div>}
          <div className="mt-6 text-center"><Link href="/#templates" className="inline-flex rounded-full border border-[var(--iv-maroon)] px-5 py-2 text-xs font-medium text-[var(--iv-maroon)]">View All Templates →</Link></div>
        </section>
      </div>
      {previewing && <TemplatePreviewDialog template={previewing} onClose={closePreview}/>}
    </main>);
}
