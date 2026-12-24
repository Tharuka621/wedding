// Turns an uploaded design's HTML into a locked-down document for a sandboxed iframe. Runs in the browser.
import { GOLDEN_PHOTO_SLOTS } from './wedding-golden';

const CUSTOM_PREFIX = 'custom-';
export const isCustomTemplateId = (id) => typeof id === 'string' && id.startsWith(CUSTOM_PREFIX);
export const newCustomTemplateId = (suffix) => `${CUSTOM_PREFIX}${suffix}`;

export const CUSTOM_TEMPLATE_CATEGORIES = [
  ['wedding', 'Wedding'],
  ['birthday', 'Birthday'],
  ['baby_shower', 'Baby shower'],
  ['housewarming', 'Housewarming'],
  ['religious_cultural', 'Religious & cultural'],
  ['corporate', 'Corporate'],
];

export const CUSTOM_TEMPLATE_SAMPLE = {
  hostNames: 'Amaya & Dilan',
  eventTitle: 'You are invited',
  date: '2027-12-12',
  time: '16:30',
  venue: 'Lotus Garden Hall, Galle',
  message: 'We would be delighted to celebrate this special day with you.',
};

export const TEMPLATE_PLACEHOLDERS = [
  ['hostNames', 'Host names'],
  ['eventTitle', 'Event title'],
  ['date', 'Date as 2027-12-12'],
  ['dateLong', 'Date as 12 December 2027'],
  ['time', 'Time'],
  ['venue', 'Venue'],
  ['mapLink', 'Map link (use in an href)'],
  ['mapEmbed', 'Google Maps embed of the venue (use in an iframe src). Found from the map link, or the venue name when the link has no place in it'],
  ['message', 'Message'],
  ['firstParents', "Bride's parents (the editor shows this field only when the design uses it)"],
  ['secondParents', "Groom's parents (the editor shows this field only when the design uses it)"],
  ['guestName', 'Guest name on personal links'],
  ['rsvpDeadlineLong', 'RSVP reply-by date as 10 January 2027'],
  ['timeline', 'Wedding timeline as text, e.g. "09:30 Poruwa ceremony · 12:00 Lunch". Its use makes the editor show timeline fields; window.INVITATION.timeline has the items'],
  ['photo', 'Photo (use in an img src)'],
  ['photos.hero', 'Main photo the customer adds (img src). Falls back to {{photo}}'],
  ['photos.story', 'Second photo the customer adds (img src)'],
  ['photos.gallery1', 'Gallery photos, gallery1 to gallery6 (img src)'],
  ['colors.primary', 'Primary color'],
  ['colors.secondary', 'Secondary color'],
  ['colors.accent', 'Accent color'],
];

// Photo spaces a design can offer. The editor shows one upload for each {{photos.<slot>}} the design uses.
export const CUSTOM_PHOTO_SLOTS = GOLDEN_PHOTO_SLOTS;
const PHOTO_SLOT_LABELS = { hero: 'Main photo', story: 'Second photo' };
export const customPhotoSlotLabel = (slot) => PHOTO_SLOT_LABELS[slot] ?? `Gallery photo ${slot.replace('gallery', '')}`;

/** Whether a design's HTML uses {{key}}, so the editor only shows fields the design displays. */
export function templateUsesPlaceholder(html, key) {
  return new RegExp(`\\{\\{\\s*${key.replace('.', '\\.')}\\s*\\}\\}`).test(String(html ?? '').replace(/<!--[\s\S]*?-->/g, ''));
}

/**
 * Wording a design lets customers change: elements marked data-text="key", with an optional
 * data-label for the editor. The element's own text is the default. Runs in the browser.
 */
export function templateTexts(html) {
  if (typeof DOMParser === 'undefined') return [];
  const doc = new DOMParser().parseFromString(String(html ?? ''), 'text/html');
  const seen = new Set();
  const texts = [];
  for (const element of doc.querySelectorAll('[data-text]')) {
    const key = element.getAttribute('data-text');
    if (!/^[a-zA-Z][\w-]{0,39}$/.test(key) || seen.has(key) || texts.length >= 60) continue;
    seen.add(key);
    const fallback = element.textContent.replace(/\s+/g, ' ').trim();
    texts.push({ key, label: element.getAttribute('data-label') || fallback || key, fallback, multiline: element.hasAttribute('data-multiline') });
  }
  return texts;
}

/** The photo slots a design's HTML uses, in the standard slot order. */
export function templatePhotoSlots(html) {
  const used = new Set();
  for (const match of String(html ?? '').replace(/<!--[\s\S]*?-->/g, '').matchAll(/\{\{\s*photos\.(\w+)\s*\}\}/g)) used.add(match[1]);
  return CUSTOM_PHOTO_SLOTS.filter((slot) => used.has(slot));
}

// External libraries and fonts a design may load. Everything else must be inside its ZIP.
const SCRIPT_HOSTS = 'https://cdnjs.cloudflare.com https://cdn.jsdelivr.net https://unpkg.com';
const STYLE_HOSTS = `https://fonts.googleapis.com ${SCRIPT_HOSTS}`;
const FONT_HOSTS = `https://fonts.gstatic.com ${SCRIPT_HOSTS}`;
export const ALLOWED_EXTERNAL_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com', 'cdnjs.cloudflare.com', 'cdn.jsdelivr.net', 'unpkg.com'];

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;', '\\': '&#92;', $: '&#36;' };
const escapeHtml = (value) => String(value ?? '').replace(/[&<>"'`\\$]/g, (character) => ESCAPES[character]);
const safeLink = (value) => (/^https?:\/\//i.test(value ?? '') ? value : '');
const safeImage = (value) => (/^(?:https?:\/\/|data:image\/(?:jpeg|png|webp);base64,)/i.test(value ?? '') ? value : '');

/**
 * A Google Maps embed address for the venue. Uses the place or coordinates in a Google Maps link when
 * it has them; short links (maps.app.goo.gl) cannot be read here, so those fall back to the venue name.
 */
function mapEmbedUrl(mapLink, venue) {
  let query = '';
  try {
    const url = new URL(safeLink(mapLink));
    if (/(^|\.)google\.[a-z.]+$/i.test(url.hostname) || /^maps\.google\./i.test(url.hostname)) {
      const coords = url.pathname.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
      const place = url.pathname.match(/\/place\/([^/@]+)/);
      query = url.searchParams.get('q') || url.searchParams.get('query') || url.searchParams.get('destination')
        || (place ? decodeURIComponent(place[1].replace(/\+/g, ' ')) : '')
        || (coords ? `${coords[1]},${coords[2]}` : '');
    }
  } catch {
    // Not a link: use the venue name.
  }
  query = String(query || venue || '').trim().slice(0, 300);
  return query ? `https://maps.google.com/maps?q=${encodeURIComponent(query)}&z=15&output=embed` : '';
}

function longDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value ?? '')) return '';
  return new Date(`${value}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

function photoValues(data) {
  const photos = {};
  for (const slot of CUSTOM_PHOTO_SLOTS) {
    const value = safeImage(data.photos?.[slot]) || (slot === 'hero' ? safeImage(data.photo) : '');
    if (value) photos[slot] = value;
  }
  return photos;
}

function placeholderValues(data) {
  const photos = photoValues(data);
  return {
    ...Object.fromEntries(CUSTOM_PHOTO_SLOTS.map((slot) => [`photos.${slot}`, photos[slot]])),
    hostNames: data.hostNames,
    eventTitle: data.eventTitle,
    date: data.date,
    dateLong: longDate(data.date),
    time: data.time,
    venue: data.venue,
    mapLink: safeLink(data.mapLink),
    mapEmbed: mapEmbedUrl(data.mapLink, data.venue),
    message: data.message,
    firstParents: data.firstParents,
    secondParents: data.secondParents,
    guestName: data.guestName,
    rsvpDeadlineLong: longDate(data.rsvpDeadline),
    timeline: Array.isArray(data.timeline) ? data.timeline.map((item) => `${item.time} ${item.title}`).join(' · ') : '',
    photo: safeImage(data.photo),
    'colors.primary': data.colors?.primary,
    'colors.secondary': data.colors?.secondary,
    'colors.accent': data.colors?.accent,
  };
}

// Reports its height so the page can size the frame, and keeps links working under <base> and the sandbox.
const FRAME_SCRIPT = `(function(){
function send(){var b=document.body,d=document.documentElement;parent.postMessage({type:'invitation-frame-height',height:Math.ceil(Math.max(d.scrollHeight,b?b.scrollHeight:0))},'*');}
addEventListener('load',send);
// The page tells the design its screen height, which a frame cannot measure; designs use it as var(--screen-height).
addEventListener('message',function(e){if(e.source!==parent||!e.data||e.data.type!=='invitation-viewport')return;var h=Number(e.data.height);if(h>0)document.documentElement.style.setProperty('--screen-height',h+'px');});
// Sent on the events that count as a tap for sound (a finger lifting, a click, a key), so the page's music can start.
function touched(){parent.postMessage({type:'invitation-interaction'},'*');}
['pointerup','touchend','click','keydown'].forEach(function(t){addEventListener(t,touched,true);});
addEventListener('DOMContentLoaded',function(){send();if(window.ResizeObserver&&document.body)new ResizeObserver(send).observe(document.body);});
document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href]');if(!a)return;var h=a.getAttribute('href');
if(h.charAt(0)==='#'){e.preventDefault();var t=h.length>1&&document.getElementById(h.slice(1));if(t)t.scrollIntoView({behavior:'smooth'});}
else if(/^https?:/i.test(h)){a.target='_blank';a.rel='noopener noreferrer';}});
})();`;

export function buildTemplateDocument({ html, templateId, origin, data, version }) {
  const assets = `${origin}/api/custom-templates/${encodeURIComponent(templateId)}/files/${version ? `_v${version}/` : ''}`;
  const policy = [
    "default-src 'none'",
    `base-uri ${assets}`,
    `script-src 'unsafe-inline' ${assets} ${SCRIPT_HOSTS}`,
    `style-src 'unsafe-inline' ${assets} ${STYLE_HOSTS}`,
    `font-src data: ${assets} ${FONT_HOSTS}`,
    `img-src data: blob: ${assets}`,
    `media-src data: blob: ${assets}`,
    `connect-src ${assets}`,
    // Only Google Maps may be shown in a frame, for {{mapEmbed}}.
    'frame-src https://maps.google.com https://www.google.com',
    "form-action 'none'",
  ].join('; ');

  const values = placeholderValues(data);
  // One pass only, so text typed by a customer can never be treated as another placeholder.
  const filled = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, key) => escapeHtml(values[key]));

  const invitationJson = JSON.stringify({ ...data, mapLink: values.mapLink, mapEmbed: values.mapEmbed, photo: values.photo, photos: photoValues(data) }).replace(/</g, '\\u003c');
  const injected = [
    `<meta http-equiv="Content-Security-Policy" content="${policy}">`,
    `<base href="${assets}">`,
    // The frame always grows to fit the design, so its own scrollbar is hidden: it only flickered over the design.
    '<style>img[src=""],a[href=""],iframe[src=""]{display:none}html,body{scrollbar-width:none}html::-webkit-scrollbar,body::-webkit-scrollbar{display:none}</style>',
    `<script>window.INVITATION=${invitationJson};${FRAME_SCRIPT}</script>`,
  ].join('');

  if (/<head\b[^>]*>/i.test(filled)) return filled.replace(/<head\b[^>]*>/i, (tag) => `${tag}${injected}`);
  if (/<html\b[^>]*>/i.test(filled)) return filled.replace(/<html\b[^>]*>/i, (tag) => `${tag}<head>${injected}</head>`);
  return `<!doctype html><head>${injected}</head>${filled}`;
}
