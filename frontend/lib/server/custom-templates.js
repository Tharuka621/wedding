import 'server-only';
import { unzipSync } from 'fflate';
import { customAlphabet } from 'nanoid';
import { dbAdapter } from '@/lib/db';
import { ALLOWED_EXTERNAL_HOSTS, CUSTOM_TEMPLATE_CATEGORIES, CUSTOM_TEMPLATE_SAMPLE, newCustomTemplateId } from '@/lib/custom-template-render';

// Vercel accepts request bodies up to 4.5 MB, so uploads stay below that.
export const MAX_ZIP_BYTES = 4 * 1024 * 1024;
// Each file is served on its own, so it must also fit in a 4.5 MB Vercel response.
const MAX_FILE_BYTES = 4 * 1024 * 1024;
const MAX_TOTAL_BYTES = 30 * 1024 * 1024;
const MAX_FILES = 300;

// .html and .xml are excluded on purpose: only index.html runs, inside the sandboxed frame.
const CONTENT_TYPES = {
  css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', json: 'application/json',
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', avif: 'image/avif', svg: 'image/svg+xml', ico: 'image/x-icon',
  woff: 'font/woff', woff2: 'font/woff2', ttf: 'font/ttf', otf: 'font/otf',
  mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', mp4: 'video/mp4', webm: 'video/webm',
};

const randomSuffix = customAlphabet('23456789abcdefghjkmnpqrstuvwxyz', 12);

export class TemplateUploadError extends Error {}

const cleanPath = (name) => name.replace(/\\/g, '/').replace(/^\.\//, '');
const isJunk = (path) => path.endsWith('/') || path.split('/').some((part) => part === '..' || part === '__MACOSX' || part.startsWith('.'));

function unzip(bytes) {
  let total = 0;
  let count = 0;
  try {
    return unzipSync(bytes, {
      filter(file) {
        const path = cleanPath(file.name);
        if (isJunk(path)) return false;
        count += 1;
        total += file.originalSize;
        if (count > MAX_FILES) throw new TemplateUploadError(`The ZIP has more than ${MAX_FILES} files.`);
        if (file.originalSize > MAX_FILE_BYTES) throw new TemplateUploadError(`${path} is larger than 4 MB.`);
        if (total > MAX_TOTAL_BYTES) throw new TemplateUploadError('The ZIP contents are larger than 30 MB.');
        return true;
      },
    });
  } catch (error) {
    if (error instanceof TemplateUploadError) throw error;
    throw new TemplateUploadError('This file could not be read as a ZIP.');
  }
}

function findRootFolder(paths) {
  const indexes = paths.filter((path) => /(^|\/)index\.html$/i.test(path)).sort((a, b) => a.split('/').length - b.split('/').length);
  if (indexes.length) return indexes[0].slice(0, indexes[0].length - 'index.html'.length);
  if (paths.some((path) => /\.(jsx|tsx)$/i.test(path))) {
    throw new TemplateUploadError('This ZIP has React source files but no index.html. Upload a design built with HTML and CSS.');
  }
  throw new TemplateUploadError('The ZIP must contain an index.html file.');
}

function findWarnings(html) {
  const warnings = [];
  if (!/\{\{\s*[\w.]+\s*\}\}/.test(html)) warnings.push('No {{placeholders}} found, so customer details will not appear in this design.');
  if (/\b(?:src|href)\s*=\s*["']\/(?!\/)/i.test(html)) warnings.push('Some paths start with "/". Use relative paths such as images/photo.jpg, or those files will not load.');
  const external = new Set();
  for (const match of html.matchAll(/<(?:img|script|link|source|video|audio)\b[^>]*?\b(?:src|href)\s*=\s*["'](?:https?:)?\/\/([^/"']+)/gi)) {
    if (!ALLOWED_EXTERNAL_HOSTS.includes(match[1].toLowerCase())) external.add(match[1]);
  }
  if (external.size) warnings.push(`These outside sites are blocked, so put the files in the ZIP instead: ${[...external].join(', ')}.`);
  return warnings;
}

/** Reads the upload into memory only. Nothing from the ZIP is written to the file system. */
export function readTemplateZip(bytes) {
  const files = unzip(bytes);
  const paths = Object.keys(files).map(cleanPath);
  const root = findRootFolder(paths);
  const skipped = [];
  const assets = [];
  let html = '';
  for (const [name, data] of Object.entries(files)) {
    const fullPath = cleanPath(name);
    if (!fullPath.startsWith(root)) {
      skipped.push(fullPath);
      continue;
    }
    const path = fullPath.slice(root.length);
    if (path.toLowerCase() === 'index.html') {
      html = new TextDecoder().decode(data);
      continue;
    }
    const contentType = CONTENT_TYPES[path.split('.').pop().toLowerCase()];
    if (contentType) assets.push({ path, contentType, data });
    else skipped.push(path);
  }
  return { html, assets, skipped, warnings: findWarnings(html) };
}

export function validateTemplateDetails({ name, category, description, primary, secondary, accent }) {
  if (typeof name !== 'string' || !name.trim() || name.length > 80) return 'Enter a design name of 80 characters or fewer.';
  if (!CUSTOM_TEMPLATE_CATEGORIES.some(([key]) => key === category)) return 'Choose a category.';
  if (typeof description !== 'string' || description.length > 300) return 'The description must be 300 characters or fewer.';
  if (![primary, secondary, accent].every((color) => /^#[0-9a-fA-F]{6}$/.test(String(color)))) return 'Choose valid colors.';
  return null;
}

export const createCustomTemplateId = () => newCustomTemplateId(randomSuffix());

/** Uploaded designs in the same shape as the built-in templates, ready to merge into a catalogue. */
export async function customTemplateCatalog(templateSettings) {
  const [settingsList, templates] = await Promise.all([templateSettings ?? dbAdapter.listTemplateSettings(), dbAdapter.listCustomTemplates()]);
  const settings = new Map(settingsList.map((setting) => [setting.id, setting]));
  return templates.map((template) => ({
    id: template.id,
    name: template.name,
    category: template.category,
    description: template.description,
    colors: template.colors,
    sampleData: CUSTOM_TEMPLATE_SAMPLE,
    custom: true,
    updatedAt: template.updatedAt,
    enabled: settings.get(template.id)?.enabled ?? false,
    tier: settings.get(template.id)?.tier ?? 'free',
  }));
}
