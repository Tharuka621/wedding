import { dbAdapter } from '@/lib/db';

export async function GET(_request, { params }) {
  const { id, path } = await params;
  const asset = await dbAdapter.getCustomTemplateAsset(id, path.join('/'));
  if (!asset) return new Response('Not found.', { status: 404 });
  return new Response(asset.data, {
    headers: {
      'Content-Type': asset.contentType,
      'Cache-Control': 'public, max-age=300',
      // The sandboxed frame has no origin, so fonts and module scripts need CORS.
      'Access-Control-Allow-Origin': '*',
      // Opening an uploaded file directly (such as an SVG with a script) can't run code on this site.
      'Content-Security-Policy': "sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src data:",
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
