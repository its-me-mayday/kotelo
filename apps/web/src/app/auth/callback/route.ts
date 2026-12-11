import { NextResponse, type NextRequest } from 'next/server';
import { supabaseServerClient } from '../../../adapters/supabase/server-client';
import { safeNext } from '../../../features/auth/signup-draft';

export async function GET(request: NextRequest): Promise<NextResponse> {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get('code');
  if (code === null) {
    return NextResponse.redirect(new URL('/login', origin));
  }
  const supabase = await supabaseServerClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  return NextResponse.redirect(
    new URL(error === null ? safeNext(searchParams.get('next')) : '/login', origin),
  );
}
