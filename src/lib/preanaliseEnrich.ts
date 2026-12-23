/**
 * Enriquecimento da pré-análise com dados REAIS do Google Business Profile.
 *
 * A Places API (e a extensão, que lê a página pública do Maps) não informa qual
 * foto é a CAPA nem o LOGO — por isso a pré-análise "chuta" pela quantidade de
 * fotos. Quando a empresa analisada é um cliente CONECTADO do usuário (o nome
 * bate com um perfil em gmb_locations), buscamos a verdade na API do Business
 * Profile e cravamos capa/logo/fotos com certeza.
 *
 * Sempre best-effort: qualquer falha mantém a estimativa, sem quebrar a análise.
 */

import { createAdminClient } from "@/lib/supabase/server";
import { getValidAccessToken } from "@/lib/google/token";
import { fetchMediaSummary } from "@/lib/google/media";
import type { PlaceData } from "@/lib/audit";

/** Normaliza nome para casar a empresa analisada com um perfil conectado. */
function normName(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export async function enrichWithRealData(place: PlaceData, userId: string): Promise<void> {
  try {
    const target = normName(place.name);
    if (!target) return;
    const admin = createAdminClient();
    const { data } = await admin
      .from("gmb_locations")
      .select("location_name, title")
      .eq("user_id", userId);
    const rows = (data as { location_name: string; title: string | null }[] | null) ?? [];
    if (!rows.length) return;
    // Só nome IGUAL e único: "Loja" não pode emprestar fotos para "Loja Unidade 2".
    const same = rows.filter((r) => normName(r.title ?? "") === target);
    const match = same.length === 1 ? same[0] : null;
    if (!match) return;
    const token = await getValidAccessToken(admin, userId);
    const sum = await fetchMediaSummary(token, match.location_name);
    place.hasCover = sum.hasCover;
    place.hasLogo = sum.hasLogo;
    place.photoCount = sum.photoCount;
    place.realData = true;
  } catch (e) {
    console.error("[pre-analise] dados reais do perfil conectado falharam:", e instanceof Error ? e.message : e);
  }
}
