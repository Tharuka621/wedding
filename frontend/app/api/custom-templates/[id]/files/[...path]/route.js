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

export async function GET(request, { params }) {
  const { id, path } = await params;
  const asset = await dbAdapter.getCustomTemplateAsset(id, path.join('/'));
  if (!asset) return new Response('Not found.', { status: 404 });

  const data = asset.data;
  const size = data.byteLength;
  const headers = {
    'Content-Type': asset.contentType,
    'Cache-Control': 'public, max-age=300',
    // Safari and iPhones only play video and audio from servers that answer byte-range requests.
    'Accept-Ranges': 'bytes',
    // The sandboxed frame has no origin, so fonts and module scripts need CORS.
    'Access-Control-Allow-Origin': '*',
    // Opening an uploaded file directly (such as an SVG with a script) can't run code on this site.
    'Content-Security-Policy': "sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src data:",
    'X-Content-Type-Options': 'nosniff',
  };

  const range = parseRange(request.headers.get('range'), size);
  if (range?.unsatisfiable) {
    return new Response(null, { status: 416, headers: { ...headers, 'Content-Range': `bytes */${size}` } });
  }
  if (range) {
    return new Response(data.subarray(range.start, range.end + 1), {
      status: 206,
      headers: { ...headers, 'Content-Range': `bytes ${range.start}-${range.end}/${size}`, 'Content-Length': String(range.end - range.start + 1) },
    });
  }
  return new Response(data, { headers: { ...headers, 'Content-Length': String(size) } });
}
