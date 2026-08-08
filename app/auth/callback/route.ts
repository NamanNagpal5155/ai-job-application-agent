import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

function getSafeRedirectUrl(origin: string, redirect: string | null) {
  if (!redirect) {
    return `${origin}/dashboard`;
  }

  try {
    const redirectUrl = new URL(redirect, origin);

    return redirectUrl.origin === origin ? redirectUrl.toString() : `${origin}/dashboard`;
  } catch {
    return `${origin}/dashboard`;
  }
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const redirect = searchParams.get("redirect");
  const safeRedirect = getSafeRedirectUrl(origin, redirect);

  if (code) {
    const response = NextResponse.redirect(safeRedirect);
    const supabase = await createClient(response);
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      return response;
    }
  }

  return NextResponse.redirect(`${origin}/sign-in?error=auth_callback_failed`);
}
