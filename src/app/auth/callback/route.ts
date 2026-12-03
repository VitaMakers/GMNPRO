import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Retorno do login social (Google). Apenas cria a sessão do usuário e guarda os
 * cookies. A conexão com o Perfil do Google (permissão business.manage) é feita
 * separadamente pelo fluxo /api/google/connect → /api/google/callback, para que
 * o login do dia a dia seja leve e não peça a tela de permissão toda vez.
 */
export async function GET(request: NextRequest) {
  const base = process.env.APP_BASE_URL ?? request.nextUrl.origin;
  const code = request.nextUrl.searchParams.get("code");
  if (!code) return NextResponse.redirect(new URL("/entrar?error=sem_codigo", base));

  // A resposta de redirecionamento recebe os cookies da sessão.
  const response = NextResponse.redirect(new URL("/agendamento", base));

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    const d = encodeURIComponent(error.message ?? "sem_sessao");
    return NextResponse.redirect(new URL(`/entrar?error=login_google&d=${d}`, base));
  }

  return response;
}
