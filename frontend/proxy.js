import { NextResponse } from 'next/server';

const ADMIN_COOKIE = 'invite_admin_session';
const USER_COOKIE = 'invite_user_session';
const PROTECTED = ['/dashboard', '/invitations', '/templates', '/profile'];
const AUTH_PAGES = ['/login', '/signup'];

export function proxy(request) {
  const user = request.cookies.get(USER_COOKIE)?.value;
  const { pathname } = request.nextUrl;
  const isAdminPage = pathname === '/admin' || pathname.startsWith('/admin/');
  const isAdminApi = pathname === '/api/admin' || pathname.startsWith('/api/admin/');

  if (isAdminPage && !request.cookies.get(ADMIN_COOKIE)?.value) {
    return new NextResponse(null, { status: 404 });
  }
  if (isAdminApi && !(pathname === '/api/admin/session' && request.method === 'POST') && !request.cookies.get(ADMIN_COOKIE)?.value) {
    return Response.json({ error: 'Not found.' }, { status: 404 });
  }

  const isProtected = PROTECTED.some((path) => pathname.startsWith(path));
  const isAuthPage = AUTH_PAGES.some((path) => pathname.startsWith(path));
  if (isProtected && !user) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('from', pathname);
    return NextResponse.redirect(loginUrl);
  }

  const response = NextResponse.next();
  if (isProtected) response.headers.set('Cache-Control', 'private, no-store, max-age=0');
  if (isAuthPage && user) return NextResponse.redirect(new URL('/dashboard', request.url));
  return response;
}

export const config = {
  matcher: ['/api/admin/:path*', '/admin/:path*', '/((?!api|_next/static|_next/image|favicon.ico|public).*)'],
};
