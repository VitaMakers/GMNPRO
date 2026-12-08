import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { lookupPlace } from "@/lib/places";
import type { AuditReport } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "nao_autenticado" }, { status: 401 });
  const id = new URL(request.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "sem_id" }, { status: 400 });
  const { data } = await supabase.from("extension_scans").select("report, name, created_at, raw").eq("user_id", user.id).eq("id", id).maybeSingle();
  if (!data) return NextResponse.json({ error: "nao_encontrado" }, { status: 404 });

  // A extensão lê o painel do Google Maps, que não traz as coordenadas (lat/lng).
  // Sem elas o mapa de "Localização" fica vazio. Buscamos as coordenadas no
  // Google Places pelo nome + endereço para o mapa sempre aparecer.
  const report = data.report as AuditReport | undefined;
  const place = report?.place;
  if (place && (place.lat == null || place.lng == null) && place.name) {
    try {
      const geo = await lookupPlace([place.name, place.address].filter(Boolean).join(" "));
      if (geo?.lat != null && geo?.lng != null) {
        place.lat = geo.lat;
        place.lng = geo.lng;
      }
    } catch {
      /* best-effort: se não achar, o mapa segue mostrando "sem coordenadas" */
    }
  }

  return NextResponse.json({ ok: true, ...data, report });
}
