'use client';

const inputClass = 'mt-1 w-full rounded-lg border border-[var(--iv-gold-soft)] bg-white px-3 py-2 text-sm outline-none focus:border-[var(--iv-maroon)] focus:ring-2 focus:ring-[var(--iv-maroon)]/20';

/**
 * Every fixed line of wording an uploaded design marks with data-text. Each box starts with the
 * design's own words; changing one saves it, and Reset goes back to the design's words.
 */
export function WordingFields({ fields, value, onChange }) {
  const changed = fields.filter((field) => value[field.key] !== undefined && value[field.key] !== field.fallback).length;
  const set = (key, wording) => onChange({ ...value, [key]: wording });
  const reset = (key) => {
    const next = { ...value };
    delete next[key];
    onChange(next);
  };

  return (
    <details className="group rounded-xl border border-[var(--iv-gold-soft)] bg-[var(--iv-cream)]/40 p-4">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium">
        <span>Invitation wording <span className="font-normal text-[var(--iv-muted)]">(optional)</span></span>
        <span className="text-xs font-normal text-[var(--iv-muted)]">{changed ? `${changed} changed · ` : ''}<span className="group-open:hidden">Show</span><span className="hidden group-open:inline">Hide</span></span>
      </summary>
      <p className="mt-2 text-xs leading-5 text-[var(--iv-muted)]">
        Change any heading or line of the design. Each box starts with the design&apos;s words. Keep wording about the same length so it fits the layout.
      </p>
      <div className="mt-3 space-y-3">
        {fields.map((field) => {
          const current = value[field.key] ?? field.fallback;
          const isChanged = value[field.key] !== undefined && value[field.key] !== field.fallback;
          const Input = field.multiline ? 'textarea' : 'input';
          return (
            <label key={field.key} className="block text-xs font-medium text-[var(--iv-muted)]">
              <span className="flex items-center justify-between gap-2">
                <span>{field.label}</span>
                {isChanged && <button type="button" onClick={(event) => { event.preventDefault(); reset(field.key); }} className="font-medium text-[var(--iv-maroon)] underline-offset-2 hover:underline">Reset</button>}
              </span>
              <Input value={current} maxLength={300} rows={field.multiline ? 2 : undefined} onChange={(event) => set(field.key, event.target.value)} className={`${inputClass} text-[var(--iv-ink)]`}/>
            </label>
          );
        })}
      </div>
    </details>
  );
}

/** Only wording that differs from the design and is not blank is saved. */
export function cleanTexts(fields, value) {
  const texts = {};
  for (const field of fields) {
    const wording = value[field.key];
    if (typeof wording === 'string' && wording.trim() && wording.trim() !== field.fallback) texts[field.key] = wording.trim();
  }
  return texts;
}
