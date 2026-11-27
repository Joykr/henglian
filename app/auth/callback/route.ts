import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";

/** 邮箱确认 / OAuth 回调：用 code 换会话，并把 cookie 写到跳转响应上。 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const code = url.searchParams.get("code");
  const nextPath = url.searchParams.get("next") || "/";
  const safeNext = nextPath.startsWith("/") ? nextPath : "/";
  const origin = url.origin;

  if (!code) {
    return NextResponse.redirect(new URL("/login?error=auth_callback_missing", origin));
  }

  const response = NextResponse.redirect(new URL(safeNext, origin));

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, options);
          });
        },
      },
    },
  );

  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return NextResponse.redirect(
      new URL(
        `/login?error=auth_callback_failed&error_description=${encodeURIComponent(error.message)}`,
        origin,
      ),
    );
  }

  return response;
}
