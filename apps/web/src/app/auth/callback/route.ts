import { NextResponse, type NextRequest } from 'next/server';
import { supabaseServerClient } from '../../../adapters/supabase/server-client';
import { parseBirthDate, peopleUrl } from '../../../features/auth/google';
import { safeNext } from '../../../features/auth/signup-draft';

const rememberBirthDate = async (
  supabase: Awaited<ReturnType<typeof supabaseServerClient>>,
  token: string,
): Promise<void> => {
  const response = await fetch(peopleUrl, { headers: { Authorization: `Bearer ${token}` } });
  if (!response.ok) {
    return;
  }
  const birthDate = parseBirthDate(await response.json());
  if (birthDate !== null) {
    await supabase.auth.updateUser({ data: { birth_date: birthDate } });
  }
};

export async function GET(request: NextRequest): Promise<NextResponse> {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get('code');
  if (code === null) {
    return NextResponse.redirect(new URL('/login', origin));
  }
  const supabase = await supabaseServerClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  const token = data.session?.provider_token;
  if (error === null && typeof token === 'string' && token !== '') {
    await rememberBirthDate(supabase, token).catch(() => undefined);
  }
  return NextResponse.redirect(
    new URL(error === null ? safeNext(searchParams.get('next')) : '/login', origin),
  );
}
