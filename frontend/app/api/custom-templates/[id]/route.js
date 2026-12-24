import { dbAdapter } from '@/lib/db';

// Public: guests without an account need the design. It holds no customer data, only placeholders.
export async function GET(request, { params }) {
  const { id } = await params;
  const template = await dbAdapter.getCustomTemplate(id);
  if (!template) return Response.json({ error: 'Design not found.' }, { status: 404 });
  const etag = `"${template.updatedAt}"`;
  // Vercel's CDN answers repeat visits without the database. A replaced design reaches guests within a minute.
  const headers = { ETag: etag, 'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=86400' };
  if (request.headers.get('if-none-match') === etag) return new Response(null, { status: 304, headers });
  // The version goes into the design's file addresses, so each upload gets fresh, separately cached files.
  return Response.json({ html: template.html, version: String(template.updatedAt).replace(/\D/g, '') }, { headers });
}
