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

  // A extensão lê o painel do Google Maps (DOM), que não traz coordenadas e às
  // vezes captura o endereço errado (o do próprio usuário, um bloco vizinho…).
  // Conferimos a empresa no Google Places PELO NOME: se o nome oficial bater,
  // usamos o endereço + coordenadas autoritativos do Google. Assim o mapa
  // sempre aparece e nunca mostramos um endereço trocado.
  const report = data.report as AuditReport | undefined;
  const place = report?.place;
  const norm = (s: string) =>
    s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  const needsGeo = !!place && (place.lat == null || place.lng == null);
  if (place && place.name && (needsGeo || place.address)) {
    try {
      const geo = await lookupPlace([place.name, place.address].filter(Boolean).join(" "));
      if (geo) {
        const a = norm(place.name);
        const b = geo.name ? norm(geo.name) : "";
        // Nome confere se um contém o outro (tolera "Loja X" vs "Loja X - Centro").
        const nameMatches = !!b && (a === b || a.includes(b) || b.includes(a));
        if (nameMatches) {
          // Google é a fonte autoritativa para endereço e coordenadas.
          if (geo.address) place.address = geo.address;
          if (geo.lat != null && geo.lng != null) {
            place.lat = geo.lat;
            place.lng = geo.lng;
          }
        } else if (needsGeo && geo.lat != null && geo.lng != null) {
          // Nome não bateu: não troca o endereço (pode ser outra empresa), mas
          // ainda aproveita as coordenadas só para o mapa não ficar vazio.
          place.lat = geo.lat;
          place.lng = geo.lng;
        }
      }
    } catch {
      /* best-effort: se não achar, segue com o que a extensão capturou */
    }
  }

  return NextResponse.json({ ok: true, ...data, report });
}
