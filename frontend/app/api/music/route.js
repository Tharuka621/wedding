import { dbAdapter } from '@/lib/db';
import { apiErrorResponse } from '@/lib/api-errors';
import { isAuthFailure, requireApiUser } from '@/lib/api-auth';
import { requireAdmin } from '@/lib/server/admin';
import { detectAudioType, MAX_MUSIC_BYTES } from '@/lib/music';

// Vercel accepts request bodies up to 4.5 MB, so songs stay below 4 MB (see lib/music.js).
async function uploader(request) {
    const user = await requireApiUser(request);
    if (!isAuthFailure(user))
        return user.id;
    try {
        const admin = await requireAdmin();
        // Admins edit on behalf of a customer; the song belongs to that customer so it is removed with their data.
        const forUser = new URL(request.url).searchParams.get('for');
        return forUser && await dbAdapter.getAdminUser(forUser) ? forUser : admin.id;
    }
    catch {
        return null;
    }
}

export async function POST(request) {
    try {
        const ownerId = await uploader(request);
        if (!ownerId)
            return Response.json({ error: 'Authentication required.' }, { status: 401 });
        const declared = Number(request.headers.get('content-length') || 0);
        if (declared > MAX_MUSIC_BYTES)
            return Response.json({ error: 'The song must be 4 MB or smaller.' }, { status: 413 });
        const data = new Uint8Array(await request.arrayBuffer());
        if (!data.length)
            return Response.json({ error: 'Choose a song to upload.' }, { status: 400 });
        if (data.length > MAX_MUSIC_BYTES)
            return Response.json({ error: 'The song must be 4 MB or smaller.' }, { status: 413 });
        const contentType = detectAudioType(data);
        if (!contentType)
            return Response.json({ error: 'Choose an MP3, M4A or OGG audio file.' }, { status: 415 });
        let name = 'Song';
        try {
            name = decodeURIComponent(request.headers.get('x-file-name') || 'Song');
        }
        catch {
            // Keep the default name when the header is not valid percent-encoding.
        }
        name = name.replace(/[\u0000-\u001f]/g, '').trim().slice(0, 200) || 'Song';
        const saved = await dbAdapter.saveMusic({ ownerId, name, contentType, data });
        return Response.json({ url: `/api/music/${saved.id}`, name: saved.name }, { status: 201 });
    }
    catch (error) {
        return apiErrorResponse('POST /api/music', error, 'Could not upload the song.');
    }
}
