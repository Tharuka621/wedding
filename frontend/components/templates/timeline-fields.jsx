'use client';
import { MAX_TIMELINE_ITEMS, TIMELINE_ICONS } from '@/lib/api-validation';

const ICON_LABELS = {
  rings: 'Rings', ceremony: 'Ceremony', camera: 'Photos', dinner: 'Meal', cake: 'Cake',
  music: 'Music & dance', cheers: 'Toast', car: 'Going away', heart: 'Heart',
};

const SUGGESTIONS = [
  { title: 'Guest arrival', time: '08:30', icon: 'heart' },
  { title: 'Poruwa ceremony', time: '09:30', icon: 'ceremony' },
  { title: 'Signing of the register', time: '10:30', icon: 'rings' },
  { title: 'Photo session', time: '11:00', icon: 'camera' },
  { title: 'Wedding lunch', time: '12:30', icon: 'dinner' },
  { title: 'Cake cutting', time: '14:30', icon: 'cake' },
  { title: 'First dance', time: '15:00', icon: 'music' },
  { title: 'Going away', time: '17:00', icon: 'car' },
];

const inputClass = 'rounded-lg border border-[var(--iv-gold-soft)] bg-white px-3 py-2.5 text-sm outline-none focus:border-[var(--iv-maroon)] focus:ring-2 focus:ring-[var(--iv-maroon)]/20';
const smallButton = 'grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-[var(--iv-gold-soft)] text-[var(--iv-maroon)] hover:bg-[var(--iv-cream)] disabled:opacity-35';

/** Wedding timeline editor: customers add, order and remove as many events as they need. */
export function TimelineFields({ value, onChange }) {
  const full = value.length >= MAX_TIMELINE_ITEMS;
  const update = (index, change) => onChange(value.map((item, position) => (position === index ? { ...item, ...change } : item)));
  const remove = (index) => onChange(value.filter((_, position) => position !== index));
  const move = (index, step) => {
    const next = [...value];
    [next[index], next[index + step]] = [next[index + step], next[index]];
    onChange(next);
  };
  const add = (item) => { if (!full) onChange([...value, { time: '', title: '', note: '', icon: '', ...item }]); };
  const unused = SUGGESTIONS.filter((suggestion) => !value.some((item) => item.title.trim().toLowerCase() === suggestion.title.toLowerCase()));

  return (
    <fieldset className="rounded-xl border border-[var(--iv-gold-soft)] bg-[var(--iv-cream)]/40 p-4">
      <legend className="float-left flex w-full flex-wrap items-baseline justify-between gap-2 text-sm font-medium">
        <span>Wedding timeline <span className="font-normal text-[var(--iv-muted)]">(optional)</span></span>
        <span className="text-xs font-normal text-[var(--iv-muted)]">{value.length} of {MAX_TIMELINE_ITEMS} events</span>
      </legend>
      <p className="clear-both pt-1 text-xs leading-5 text-[var(--iv-muted)]">
        Add the events of the day in order. Leave it empty and the timeline is not shown on the invitation.
      </p>

      {value.length > 0 && <ol className="mt-3 space-y-3">
        {value.map((item, index) => (
          <li key={index} className="rounded-lg border border-[var(--iv-gold-soft)] bg-white p-3">
            {/* Each field gets its own space, so nothing overlaps however narrow the editor panel is. */}
            <div className="flex items-center gap-2">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[var(--iv-cream)] text-xs font-semibold text-[var(--iv-maroon)]">{index + 1}</span>
              <input type="time" required aria-label={`Event ${index + 1} time`} value={item.time} onChange={(event) => update(index, { time: event.target.value })} className={`${inputClass} min-w-0 flex-1 sm:max-w-[11rem]`}/>
              <div className="ml-auto flex shrink-0 gap-1.5">
                <button type="button" className={smallButton} aria-label={`Move event ${index + 1} up`} disabled={index === 0} onClick={() => move(index, -1)}>↑</button>
                <button type="button" className={smallButton} aria-label={`Move event ${index + 1} down`} disabled={index === value.length - 1} onClick={() => move(index, 1)}>↓</button>
                <button type="button" className={`${smallButton} text-lg`} aria-label={`Remove event ${index + 1}`} onClick={() => remove(index)}>×</button>
              </div>
            </div>
            <input required aria-label={`Event ${index + 1} name`} value={item.title} maxLength={80} placeholder="Event name, e.g. Poruwa ceremony" onChange={(event) => update(index, { title: event.target.value })} className={`${inputClass} mt-2 block w-full`}/>
            <div className="mt-2 grid gap-2 sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)]">
              <select aria-label={`Event ${index + 1} icon`} value={item.icon || ''} onChange={(event) => update(index, { icon: event.target.value })} className={`${inputClass} w-full min-w-0`}>
                <option value="">Icon: automatic</option>
                {TIMELINE_ICONS.map((icon) => <option key={icon} value={icon}>{ICON_LABELS[icon]}</option>)}
              </select>
              <input aria-label={`Event ${index + 1} note`} value={item.note || ''} maxLength={140} placeholder="Short note (optional), e.g. Main hall" onChange={(event) => update(index, { note: event.target.value })} className={`${inputClass} w-full min-w-0`}/>
            </div>
          </li>
        ))}
      </ol>}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" disabled={full} onClick={() => add({})} className="rounded-lg bg-[var(--iv-maroon)] px-3 py-2 text-sm font-semibold text-[var(--iv-ivory)] hover:bg-[var(--iv-deep)] disabled:opacity-50">+ Add event</button>
        {value.length > 0 && <button type="button" onClick={() => { if (window.confirm('Remove every event from the timeline?')) onChange([]); }} className="rounded-lg px-3 py-2 text-sm font-medium text-[var(--iv-maroon)] underline-offset-2 hover:underline">Remove all</button>}
      </div>

      {!full && unused.length > 0 && <div className="mt-3">
        <p className="text-xs text-[var(--iv-muted)]">Quick add:</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {unused.map((suggestion) => <button key={suggestion.title} type="button" onClick={() => add(suggestion)} className="rounded-full border border-[var(--iv-gold-soft)] bg-white px-3 py-1.5 text-xs text-[var(--iv-deep)] hover:border-[var(--iv-maroon)]">+ {suggestion.title}</button>)}
        </div>
      </div>}
    </fieldset>
  );
}

/** The timeline as saved: complete events only, without empty optional fields. */
export function cleanTimeline(value) {
  return value
    .filter((item) => item.time && item.title.trim())
    .map((item) => ({
      time: item.time,
      title: item.title.trim(),
      ...(item.note?.trim() ? { note: item.note.trim() } : {}),
      ...(item.icon ? { icon: item.icon } : {}),
    }));
}
