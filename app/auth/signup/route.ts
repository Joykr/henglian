import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/** 服务端注册：成功后同样写入会话 cookie。 */
export async function POST(request: NextRequest) {
  let body: { email?: string; password?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "请求格式无效" }, { status: 400 });
  }

  const email = body.email?.trim() ?? "";
  const password = body.password ?? "";
  if (!email || !password) {
    return NextResponse.json({ ok: false, error: "请填写邮箱和密码" }, { status: 400 });
  }

  const jar: { name: string; value: string; options: CookieOptions }[] = [];

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          jar.push(...cookiesToSet);
        },
      },
    },
  );

  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
  }
  if (!data.session) {
    return NextResponse.json({ ok: false, needsConfirm: true, error: "注册成功，但仍需邮箱确认。" }, { status: 200 });
  }

  const response = NextResponse.json({
    ok: true,
    email: data.user?.email ?? email,
    userId: data.user?.id ?? "",
  });
  jar.forEach(({ name, value, options }) => {
    response.cookies.set(name, value, options);
  });
  return response;
}
