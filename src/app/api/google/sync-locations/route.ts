import { NextResponse } from "next/server";
import { friendlyGoogleError } from "@/lib/google/friendlyError";
import { createClient } from "@/lib/supabase/server";
import { getValidAccessToken } from "@/lib/google/token";
import { listAccounts, listLocations } from "@/lib/google/business";
import { getLocationGeo } from "@/lib/google/audit";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "nao_autenticado" }, { status: 401 });

  try {
    const accessToken = await getValidAccessToken(supabase, user.id);
    const accounts = await listAccounts(accessToken);

    let count = 0;
    const seen = new Set<string>();
    for (const acc of accounts) {
      const locations = await listLocations(accessToken, acc.name);
      for (const loc of locations) {
        const fullName = `${acc.name}/${loc.name}`;
        seen.add(fullName);
        const addr = loc.storefrontAddress;
        const address = addr
          ? [addr.addressLines?.join(", "), addr.locality, addr.administrativeArea]
              .filter(Boolean)
              .join(" - ")
          : null;
        // Pré-aquece a coordenada pela API do dono (grátis) para a prévia do
        // mapa já ficar pronta. Se não vier latlng, omite (não apaga cache
        // existente) — a prévia resolve pela fonte pública na 1ª abertura.
        const row: {
          user_id: string; location_name: string; title: string | null; address: string | null;
          lat?: number; lng?: number;
        } = { user_id: user.id, location_name: fullName, title: loc.title ?? null, address };
        try {
          const g = await getLocationGeo(accessToken, fullName);
          if (g.lat != null && g.lng != null) { row.lat = g.lat; row.lng = g.lng; }
        } catch { /* sem coordenada agora; a prévia resolve depois */ }
        await supabase.from("gmb_locations").upsert(row, { onConflict: "user_id,location_name" });
        count++;
      }
    }

    // Poda: remove as empresas que o Google não devolve mais (ex.: a conta
    // perdeu o acesso de admin). Só poda se veio ao menos uma empresa, para
    // que uma resposta vazia por engano não apague a lista inteira.
    let removed = 0;
    if (seen.size > 0) {
      const { data: existing } = await supabase
        .from("gmb_locations")
        .select("id, location_name")
        .eq("user_id", user.id);
      const stale = (existing ?? [])
        .filter((r) => !seen.has((r as { location_name: string }).location_name))
        .map((r) => (r as { id: string }).id);
      if (stale.length > 0) {
        await supabase.from("gmb_locations").delete().in("id", stale);
        removed = stale.length;
      }
    }

    return NextResponse.json({ ok: true, count, removed, accounts: accounts.length });
  } catch (e) {
    const message = e instanceof Error ? e.message : "erro";
    if (/ACCESS_TOKEN_SCOPE_INSUFFICIENT|insufficient authentication scopes|PERMISSION_DENIED/i.test(message)) {
      return NextResponse.json({ error: "escopo_insuficiente" }, { status: 403 });
    }
    console.error("[google/sync-locations] falha:", message);
    return NextResponse.json({ error: friendlyGoogleError(e) }, { status: 502 });
  }
}
