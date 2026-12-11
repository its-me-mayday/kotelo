import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { publicEnv } from './config/env';

const guestPaths = ['/login', '/signup'];
const openPaths = ['/auth'];
const invitationPath = /^\/invite\/[A-Za-z0-9_-]{16,128}$/;

export async function proxy(request: NextRequest): Promise<NextResponse> {
  let response = NextResponse.next({ request });
  const { supabaseUrl, supabasePublishableKey } = publicEnv();
  const supabase = createServerClient(supabaseUrl, supabasePublishableKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet) => {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  const { data } = await supabase.auth.getUser();
  const { pathname } = request.nextUrl;
  const isGuest = guestPaths.some((path) => pathname.startsWith(path));
  const isOpen = openPaths.some((path) => pathname.startsWith(path));

  if (data.user === null && !isGuest && !isOpen) {
    const login = new URL('/login', request.url);
    if (invitationPath.test(pathname)) {
      login.searchParams.set('next', pathname);
    }
    return NextResponse.redirect(login);
  }
  if (data.user !== null && isGuest) {
    return NextResponse.redirect(new URL('/', request.url));
  }
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|webp|ico)$).*)'],
};
