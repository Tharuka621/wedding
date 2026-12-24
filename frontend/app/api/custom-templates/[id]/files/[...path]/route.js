import { dbAdapter } from '@/lib/db';

/** Reads a single "bytes=start-end" range. Returns null when the header is missing or not one we serve. */
function parseRange(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(String(header ?? '').trim());
  if (!match || (match[1] === '' && match[2] === '')) return null;
  let start;
  let end;
  if (match[1] === '') {
    // "bytes=-500" means the last 500 bytes.
    start = Math.max(0, size - Number(match[2]));
    end = size - 1;
  } else {
    start = Number(match[1]);
    end = match[2] === '' ? size - 1 : Math.min(Number(match[2]), size - 1);
  }
  if (start > end || start >= size) return { unsatisfiable: true };
  return { start, end };
}

// Designs address their files as files/_v<version>/<path>, where the version changes with every upload.
// Such an address always holds the same file, so Vercel's CDN can keep it and serve guests without the database.
const VERSION_SEGMENT = /^_v[0-9a-z]{1,40}$/i;
const CACHE_VERSIONED = 'public, max-age=31536000, s-maxage=31536000, immutable';
const CACHE_UNVERSIONED = 'public, max-age=300';

export async function GET(request, { params }) {
  const { id, path } = await params;
  const versioned = path.length > 1 && VERSION_SEGMENT.test(path[0]);
  const filePath = (versioned ? path.slice(1) : path).join('/');
  const asset = await dbAdapter.getCustomTemplateAsset(id, filePath);
  if (!asset) return new Response('Not found.', { status: 404 });

  const data = asset.data;
  const size = data.byteLength;
  const headers = {
    'Content-Type': asset.contentType,
    'Cache-Control': versioned ? CACHE_VERSIONED : CACHE_UNVERSIONED,
    // Safari and iPhones only play video and audio from servers that answer byte-range requests.
    'Accept-Ranges': 'bytes',
    // The sandboxed frame has no origin, so fonts and module scripts need CORS.
    'Access-Control-Allow-Origin': '*',
    // Opening an uploaded file directly (such as an SVG with a script) can't run code on this site.
    'Content-Security-Policy': "sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src data:",
    'X-Content-Type-Options': 'nosniff',
  };

  // "bytes=0-" asks for the whole file, so it gets the whole file as a normal, cacheable response.
  const rangeHeader = request.headers.get('range');
  const range = /^bytes=0-\s*$/.test(String(rangeHeader ?? '')) ? null : parseRange(rangeHeader, size);
  if (range?.unsatisfiable) {
    return new Response(null, { status: 416, headers: { ...headers, 'Cache-Control': 'no-store', 'Content-Range': `bytes */${size}` } });
  }
  if (range) {
    return new Response(data.subarray(range.start, range.end + 1), {
      status: 206,
      // A part of a file must never be cached in place of the whole file.
      headers: { ...headers, 'Cache-Control': 'no-store', 'Content-Range': `bytes ${range.start}-${range.end}/${size}`, 'Content-Length': String(range.end - range.start + 1) },
    });
  }
  return new Response(data, { headers: { ...headers, 'Content-Length': String(size) } });
}
