import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/access";
import { getValidAccessToken } from "@/lib/google/token";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * Link OFICIAL do Google para solicitar acesso de administrador de uma empresa
 * que já tem dono. Usa a Google Locations API (googleLocations:search), que
 * devolve `requestAdminRightsUrl` quando a ficha já é de outra pessoa.
 *
 * Não envia o pedido sozinho (o Google não permite): devolve o link para o
 * usuário confirmar o pedido, e o dono atual aprova pelo próprio Google.
 *
 * Sempre responde 200. Quando não há Google conectado ou o Google não devolve
 * o link, retorna { connected:false } / { url:null } para a interface cair no
 * passo a passo guiado — nunca quebra a tela.
 */
interface GoogleLocation {
  name?: string;
  location?: { title?: string; storefrontAddress?: { addressLines?: string[]; locality?: string; administrativeArea?: string } };
  requestAdminRightsUrl?: string;
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "nao_autenticado" }, { status: 401 });

  const access = await getAccess(supabase, user.id, user.email);
  if (!access.allowed) return NextResponse.json({ error: "sem_acesso" }, { status: 403 });

  const body = (await request.json().catch(() => ({}))) as { query?: string };
  const query = (body.query ?? "").trim();
  if (query.length < 3) return NextResponse.json({ error: "sem_consulta" }, { status: 400 });

  // Sem Google conectado: a interface usa o modo guiado.
  let token: string;
  try {
    token = await getValidAccessToken(supabase, user.id);
  } catch {
    return NextResponse.json({ connected: false, url: null, matched: null });
  }

  try {
    const res = await fetch("https://mybusinessbusinessinformation.googleapis.com/v1/googleLocations:search", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ query, pageSize: 5 }),
    });
    if (!res.ok) {
      // Escopo insuficiente, cota, etc.: cai no modo guiado sem erro de tela.
      return NextResponse.json({ connected: true, url: null, matched: null });
    }
    const data = (await res.json()) as { googleLocations?: GoogleLocation[] };
    const items = data.googleLocations ?? [];
    // Preferimos a 1ª ficha que já tem dono (tem requestAdminRightsUrl).
    const withUrl = items.find((g) => typeof g.requestAdminRightsUrl === "string" && g.requestAdminRightsUrl.length > 0);
    const best = withUrl ?? items[0] ?? null;
    const addr = best?.location?.storefrontAddress;
    const matched = best
      ? {
          title: best.location?.title ?? "",
          address: addr
            ? [addr.addressLines?.join(", "), addr.locality, addr.administrativeArea].filter(Boolean).join(" - ")
            : "",
        }
      : null;
    return NextResponse.json({
      connected: true,
      url: withUrl?.requestAdminRightsUrl ?? null, // null = sem dono (reivindicar) ou sem correspondência
      claimed: !!withUrl,
      matched,
    });
  } catch {
    return NextResponse.json({ connected: true, url: null, matched: null });
  }
}
