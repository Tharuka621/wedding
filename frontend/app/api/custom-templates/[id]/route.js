import { dbAdapter } from '@/lib/db';

// Public: guests without an account need the design. It holds no customer data, only placeholders.
export async function GET(request, { params }) {
  const { id } = await params;
  const template = await dbAdapter.getCustomTemplate(id);
  if (!template) return Response.json({ error: 'Design not found.' }, { status: 404 });
  const etag = `"${template.updatedAt}"`;
  const headers = { ETag: etag, 'Cache-Control': 'no-cache' };
  if (request.headers.get('if-none-match') === etag) return new Response(null, { status: 304, headers });
  return Response.json({ html: template.html }, { headers });
}
