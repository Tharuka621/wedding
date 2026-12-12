import { dbAdapter } from '@/lib/db';

// Guests stream the song from the public invitation, so this is not behind a login.
// Range requests are needed for seeking, and Safari will not play audio without them.
export async function GET(request, { params }) {
    const { id } = await params;
    const music = /^[A-Za-z0-9]{8,40}$/.test(id) ? await dbAdapter.getMusic(id) : null;
    if (!music)
        return new Response('Not found.', { status: 404 });
    const headers = {
        'Content-Type': music.contentType,
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'public, max-age=86400, immutable',
        'Content-Security-Policy': "sandbox; default-src 'none'",
        'X-Content-Type-Options': 'nosniff',
    };
    const total = music.size;
    const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') || '');
    if (range && (range[1] || range[2])) {
        let start = range[1] ? Number(range[1]) : Math.max(0, total - Number(range[2]));
        let end = range[1] && range[2] ? Math.min(Number(range[2]), total - 1) : total - 1;
        if (start >= total || start > end)
            return new Response(null, { status: 416, headers: Object.assign(Object.assign({}, headers), { 'Content-Range': `bytes */${total}` }) });
        return new Response(music.data.subarray(start, end + 1), {
            status: 206,
            headers: Object.assign(Object.assign({}, headers), { 'Content-Range': `bytes ${start}-${end}/${total}`, 'Content-Length': String(end - start + 1) }),
        });
    }
    return new Response(music.data, { headers: Object.assign(Object.assign({}, headers), { 'Content-Length': String(total) }) });
}
