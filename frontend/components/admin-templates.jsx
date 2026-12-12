'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { getTemplate, registerCustomTemplates } from '@/components/templates/registry';
import { CUSTOM_TEMPLATE_CATEGORIES, CUSTOM_TEMPLATE_SAMPLE, TEMPLATE_PLACEHOLDERS } from '@/lib/custom-template-render';

const FIELD = 'mt-1 w-full rounded-lg border px-3 py-2 text-sm';
const NEW_DESIGN = { name: '', category: 'wedding', description: '', primary: '#7a1424', secondary: '#fff8f0', accent: '#c49a45' };

function UploadForm({ replacing, onCancelReplace, onUploaded }) {
  const [details, setDetails] = useState(replacing
    ? { name: replacing.name, category: replacing.category, description: replacing.description, primary: replacing.colors.primary, secondary: replacing.colors.secondary, accent: replacing.colors.accent }
    : NEW_DESIGN);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const fileInput = useRef(null);
  const form = useRef(null);

  useEffect(() => {
    if (replacing) form.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [replacing]);

  const update = (key) => (event) => setDetails((current) => ({ ...current, [key]: event.target.value }));

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const body = new FormData();
    Object.entries(details).forEach(([key, value]) => body.append(key, value));
    body.append('file', fileInput.current.files[0] ?? new Blob());
    if (replacing) body.append('replaceId', replacing.id);
    try {
      const response = await fetch('/api/admin/templates/upload', { method: 'POST', body });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Unable to upload the design.');
      setDetails(NEW_DESIGN);
      fileInput.current.value = '';
      onUploaded(result, details.name);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to upload the design.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form ref={form} onSubmit={submit} className="rounded-xl border p-4">
      <h2 className="font-semibold">{replacing ? `Replace files for ${replacing.name}` : 'Upload a new design'}</h2>
      <p className="mt-1 text-sm text-stone-600">Upload a ZIP with <code>index.html</code>, plus any CSS, JavaScript, images and fonts. Maximum 4 MB.{replacing ? ' Invitations using this design will show the new version.' : ' New designs stay hidden until you turn them on.'}</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="text-sm">Design name<input required maxLength={80} value={details.name} onChange={update('name')} className={FIELD}/></label>
        <label className="text-sm">Category<select value={details.category} onChange={update('category')} className={FIELD}>{CUSTOM_TEMPLATE_CATEGORIES.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
        <label className="text-sm sm:col-span-2">Description<input maxLength={300} value={details.description} onChange={update('description')} className={FIELD}/></label>
        <label className="text-sm sm:col-span-2">ZIP file<input ref={fileInput} required type="file" accept=".zip,application/zip" className={FIELD}/></label>
      </div>
      <fieldset className="mt-3 flex flex-wrap gap-4 text-sm"><legend className="mb-1">Default colors</legend>
        {[['primary', 'Primary'], ['secondary', 'Secondary'], ['accent', 'Accent']].map(([key, label]) => <label key={key} className="flex items-center gap-2"><input type="color" value={details[key]} onChange={update(key)} className="h-8 w-10 rounded border"/>{label}</label>)}
      </fieldset>
      <details className="mt-3 text-sm"><summary className="cursor-pointer font-medium">How to prepare a design</summary>
        <p className="mt-2 text-stone-600">Put these placeholders in <code>index.html</code>, and each customer&apos;s details will replace them:</p>
        <ul className="mt-2 grid gap-1 sm:grid-cols-2">{TEMPLATE_PLACEHOLDERS.map(([key, label]) => <li key={key}><code className="rounded bg-[var(--iv-cream)] px-1">{`{{${key}}}`}</code> {label}</li>)}</ul>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-stone-600">
          <li>Use relative paths such as <code>images/flower.png</code>, and include those files in the ZIP.</li>
          <li>Google Fonts, cdnjs, jsDelivr and unpkg can be used. Other outside sites are blocked.</li>
          <li>Inside scripts, read the details from <code>window.INVITATION</code>, for example <code>window.INVITATION.hostNames</code>.</li>
          <li>Do not add an RSVP form. The site shows its RSVP panel beside the design.</li>
        </ul>
      </details>
      {error && <p role="alert" className="mt-3 rounded-lg bg-rose-50 p-3 text-sm text-rose-900">{error}</p>}
      <div className="mt-3 flex gap-2">
        <button disabled={busy} className="rounded-lg bg-[var(--iv-maroon)] px-4 py-2 text-sm text-white disabled:opacity-60">{busy ? 'Uploading…' : replacing ? 'Replace design' : 'Upload design'}</button>
        {replacing && <button type="button" onClick={onCancelReplace} className="rounded-lg border px-4 py-2 text-sm">Cancel</button>}
      </div>
    </form>
  );
}

function TemplateControls({ template, onSaved }) {
  const saved = { enabled: template.enabled === true, tier: template.tier ?? 'free' };
  const [values, setValues] = useState(saved);
  async function save(patch) {
    const next = { ...values, ...patch };
    setValues(next);
    const response = await fetch('/api/admin/templates', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: template.id, ...next }) }).catch(() => null);
    if (!response?.ok) setValues(values);
    onSaved(response?.ok ? `${template.name} saved.` : `Unable to save ${template.name}.`);
  }
  return (
    <div className="mt-3 flex flex-wrap gap-3 text-sm">
      <label><input type="checkbox" checked={values.enabled} onChange={(event) => void save({ enabled: event.target.checked })}/> Enabled</label>
      <label>Tier <select value={values.tier} onChange={(event) => void save({ tier: event.target.value })}><option value="free">Free</option><option value="pro">Pro</option></select></label>
    </div>
  );
}

export function TemplateList() {
  const [templates, setTemplates] = useState([]);
  const [notice, setNotice] = useState('');
  const [warnings, setWarnings] = useState([]);
  const [replacing, setReplacing] = useState(null);

  async function load() {
    const response = await fetch('/api/admin/templates').catch(() => null);
    const rows = response?.ok ? await response.json() : [];
    registerCustomTemplates(rows.filter((template) => template.custom));
    setTemplates(rows);
  }
  useEffect(() => { void load(); }, []); // eslint-disable-line react-hooks/set-state-in-effect

  const saved = (message) => { setNotice(message); setWarnings([]); void load(); };

  async function remove(template) {
    if (!window.confirm(`Delete the design "${template.name}"? This cannot be undone.`)) return;
    const response = await fetch(`/api/admin/templates?id=${encodeURIComponent(template.id)}`, { method: 'DELETE' });
    const result = await response.json().catch(() => ({}));
    saved(response.ok ? `${template.name} deleted.` : result.error || 'Unable to delete the design.');
  }

  function uploaded(result, name) {
    setReplacing(null);
    setNotice(`${name} uploaded with ${result.files} file${result.files === 1 ? '' : 's'}. Preview it, then turn it on when it looks right.`);
    setWarnings([...result.warnings, ...(result.skipped.length ? [`Not used from the ZIP: ${result.skipped.join(', ')}.`] : [])]);
    void load();
  }

  const custom = templates.filter((template) => template.custom);
  const builtIn = templates.filter((template) => !template.custom);
  return (
    <>
      <h1 className="mb-4 text-3xl">Templates</h1>
      <UploadForm key={replacing?.id ?? 'new'} replacing={replacing} onCancelReplace={() => setReplacing(null)} onUploaded={uploaded}/>
      {notice && <p role="status" className="mt-4 rounded-lg bg-[var(--iv-cream)] p-3 text-sm">{notice}</p>}
      {warnings.length > 0 && <ul className="mt-2 list-disc space-y-1 rounded-lg bg-amber-50 p-3 pl-7 text-sm text-amber-900">{warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>}

      <h2 className="mb-3 mt-6 text-xl">Uploaded designs</h2>
      {!custom.length ? <p className="rounded-xl bg-[var(--iv-cream)] p-5 text-sm">No uploaded designs yet.</p> : (
        <div className="grid gap-3 sm:grid-cols-2">{custom.map((template) => {
          const Preview = getTemplate(template.id).Component;
          return (
            <article className="overflow-hidden rounded-xl border" key={template.id}>
              <div className="h-52 overflow-hidden bg-[var(--iv-cream)]"><Preview {...CUSTOM_TEMPLATE_SAMPLE} colors={template.colors} displayMode="thumbnail"/></div>
              <div className="p-4">
                <h3 className="font-semibold">{template.name}</h3>
                <p className="text-xs text-stone-500">{template.category.replace('_', ' ')} · {template.enabled ? 'Live for customers' : 'Hidden'}</p>
                <TemplateControls template={template} onSaved={saved}/>
                <div className="mt-3 flex flex-wrap gap-2 text-sm">
                  <Link href={`/admin/templates/${template.id}/preview`} className="rounded-lg border px-3 py-1.5">Preview</Link>
                  <button onClick={() => setReplacing(template)} className="rounded-lg border px-3 py-1.5">Replace files</button>
                  <button onClick={() => void remove(template)} className="rounded-lg border border-rose-300 px-3 py-1.5 text-rose-800">Delete</button>
                </div>
              </div>
            </article>
          );
        })}</div>
      )}

      <h2 className="mb-3 mt-6 text-xl">Built-in designs</h2>
      <div className="grid gap-3 sm:grid-cols-2">{builtIn.map((template) => (
        <article className="rounded-xl border p-4" key={template.id}>
          <h3 className="font-semibold">{template.name}</h3>
          <p className="text-xs text-stone-500">{template.category} · {template.id}</p>
          <TemplateControls template={template} onSaved={saved}/>
        </article>
      ))}</div>
    </>
  );
}
