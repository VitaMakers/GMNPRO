import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getValidAccessToken } from "@/lib/google/token";
import { listReviewsFull, fetchUnansweredReviews } from "@/lib/google/reviews";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "nao_autenticado" }, { status: 401 });

  const params = new URL(request.url).searchParams;
  const location = params.get("location");
  if (!location) return NextResponse.json({ error: "sem_local" }, { status: 400 });
  const pendentes = params.get("pendentes") === "1";

  try {
    const token = await getValidAccessToken(supabase, user.id);
    let reviews;
    if (pendentes) {
      // Só as sem resposta (histórico completo).
      reviews = await fetchUnansweredReviews(token, location);
    } else {
      // Caixa de avaliações: TODAS as sem resposta (para "A responder" refletir
      // o total real, não só as 50 do topo) + as respondidas recentes (para
      // "Já respondidas" e para a IA evitar repetir respostas). Antes só trazia
      // 1 página (50), então perfis movimentados mostravam poucas pendentes.
      const [unanswered, recent] = await Promise.all([
        fetchUnansweredReviews(token, location),
        listReviewsFull(token, location, 1),
      ]);
      const answeredRecent = recent.filter((r) => r.replied);
      const seen = new Set(unanswered.map((r) => r.name));
      reviews = [...unanswered, ...answeredRecent.filter((r) => !seen.has(r.name))];
    }
    return NextResponse.json({ ok: true, reviews });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "erro ao buscar avaliações" },
      { status: 502 },
    );
  }
}
