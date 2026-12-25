import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/access";
import { hasFeature } from "@/lib/features";
import { complete, systemProvider, type Provider } from "@/lib/ai";
import { decryptSecret } from "@/lib/crypto";
import { getValidAccessToken } from "@/lib/google/token";
import { getServiceItems, listLocalPosts } from "@/lib/google/business";
import { listReviewsFull } from "@/lib/google/reviews";
import { fetchPostPhotos, fetchProfileBasics, type GalleryPhoto } from "@/lib/google/postFacts";
import { friendlyGoogleError } from "@/lib/google/friendlyError";
import {
  UNCHECKED, buildFactCheckPrompt, buildPostsPrompt, checkPost, norm, parseFactCheck, parsePosts, planPosts, postIdeas, postLimit, similarity,
  type BrandVoice, type PlanItem, type PostFacts,
} from "@/lib/aiPosts";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const BATCH = 4;
const MAX_TOKENS = 2500;
const PROVIDERS: Provider[] = ["claude", "openai", "gemini", "groq"];
const USAGE = { location_name: "_ia_posts", kind: "ia_posts" };

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/**
 * IA de postagens.
 *  - mode "month": escreve os posts das datas pedidas e grava como RASCUNHO.
 *  - mode "single": escreve um texto e só devolve (não grava).
 *  - mode "ideas": sugere assuntos com os dados do perfil (não usa IA nem conta no limite).
 * Nunca publica: o publicador ignora rascunho, e só a pessoa aprova na tela.
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "nao_autenticado", detail: "Sua sessão expirou. Entre de novo." }, { status: 401 });
  if (!hasFeature(user.email, "ia_posts")) return NextResponse.json({ error: "indisponivel", detail: "Função ainda não liberada para esta conta." }, { status: 403 });
  const access = await getAccess(supabase, user.id, user.email, { meta: user.user_metadata });
  if (!access.allowed) return NextResponse.json({ error: "sem_acesso", detail: "Seu acesso expirou. Assine para continuar usando a IA." }, { status: 403 });

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const location = str(body.location, 200);
  if (!location) return NextResponse.json({ error: "sem_local", detail: "Escolha o perfil." }, { status: 400 });
  const ideas = body.mode === "ideas";
  const single = body.mode === "single" || ideas;

  const now = Date.now();
  const slots = single ? [new Date(now).toISOString()] : (Array.isArray(body.slots) ? body.slots : [])
    .map((s) => Date.parse(String(s)))
    .filter((t) => Number.isFinite(t) && t > now && t < now + 70 * 86400000)
    .sort((a, b) => a - b).slice(0, 12).map((t) => new Date(t).toISOString());
  if (!slots.length) return NextResponse.json({ error: "sem_datas", detail: "Nenhuma data livre para criar postagens." }, { status: 400 });

  const v = (body.voice ?? {}) as Record<string, unknown>;
  const voice: BrandVoice = { tom: str(v.tom, 200), publico: str(v.publico, 300), diferenciais: str(v.diferenciais, 1000), evitar: str(v.evitar, 300), emoji: v.emoji === true, exemplo: str(v.exemplo, 1200) };

  // O perfil precisa ser desta conta.
  const [{ data: loc }, { data: settings }, usage] = await Promise.all([
    supabase.from("gmb_locations").select("title").eq("user_id", user.id).eq("location_name", location).maybeSingle(),
    supabase.from("review_settings").select("business_name, keywords, provider, api_key, banned_words").eq("user_id", user.id).eq("location_name", location).maybeSingle(),
    readUsage(supabase, user.id),
  ]);
  if (!loc) return NextResponse.json({ error: "sem_local", detail: "Perfil não encontrado nesta conta." }, { status: 404 });
  const limit = postLimit(access.tier ?? "essencial");
  if (!ideas && usage + slots.length > limit) {
    return NextResponse.json({ error: "limite", detail: `O limite do mês é de ${limit} textos com IA e você já usou ${usage}. Restam ${Math.max(0, limit - usage)}.` }, { status: 429 });
  }

  // Fatos reais do perfil.
  let facts: PostFacts;
  let reviews: string[] = [];
  let photos: GalleryPhoto[] = [];
  const recent: string[] = [];
  const usedMedia = new Set<string>();
  try {
    const token = await getValidAccessToken(supabase, user.id);
    const wantReviews = ideas || (!single && body.useReviews === true);
    const [basics, services, live, saved, revs, gallery] = await Promise.all([
      fetchProfileBasics(token, location),
      getServiceItems(token, location),
      listLocalPosts(token, location),
      supabase.from("scheduled_posts").select("summary, media_url").eq("user_id", user.id).eq("location_name", location)
        .order("scheduled_at", { ascending: false }).limit(60),
      wantReviews ? listReviewsFull(token, location, 2).catch(() => []) : Promise.resolve([]),
      !single && body.usePhotos === true ? fetchPostPhotos(token, location) : Promise.resolve([]),
    ]);
    facts = {
      businessName: settings?.business_name || loc.title || basics.title || "nossa empresa",
      category: basics.category,
      city: basics.city,
      description: basics.description,
      services: services.map((s) => s.slice(0, 120)),
      keywords: String(settings?.keywords ?? "").split(/[,;\n]+/).map((k) => k.trim()).filter(Boolean),
      website: basics.website,
    };
    for (const p of saved.data ?? []) {
      if (p.summary) recent.push(p.summary);
      if (p.media_url) usedMedia.add(String(p.media_url));
    }
    recent.push(...live.map((p) => p.summary).filter(Boolean));
    const past = norm(recent.join(" "));
    reviews = revs
      .filter((r) => r.rating === 5)
      .map((r) => r.comment.split(/\(Translated by Google\)|\(Original\)/)[0].replace(/\s+/g, " ").trim())
      .filter((c) => c.length >= 40 && c.length <= 400 && !alreadyQuoted(past, c));
    photos = gallery.filter((g) => ![...usedMedia].some((u) => u.includes(g.id)));
  } catch (e) {
    console.error("[ai/posts] google:", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "google", detail: friendlyGoogleError(e) }, { status: 502 });
  }

  if (ideas) {
    return NextResponse.json({ ok: true, ideas: postIdeas(facts, voice, reviews.length > 0, new Date(now), Math.max(0, Math.floor(Number(body.seed) || 0)) % 1000) });
  }

  const idea = str(body.idea, 1000);
  // Melhorando um texto que já está salvo: ele não pode contar como "repetido" dele mesmo.
  if (single && idea) recent.splice(0, recent.length, ...recent.filter((r) => norm(r) !== norm(idea) && similarity(r, idea) < 0.5));
  if (!facts.services.length && !facts.description && !facts.keywords.length && !voice.diferenciais && !idea) {
    return NextResponse.json({ error: "sem_fatos", detail: "O perfil não tem descrição, serviços nem palavras-chave. Escreva os diferenciais da empresa para a IA não precisar inventar." }, { status: 422 });
  }

  const seed = Math.floor(now / 86400000);
  let plan: PlanItem[] = planPosts(slots, facts, voice, {
    reviews, useDates: !single && body.useDates === true, offer: single ? "" : str(body.offer, 400),
    offerUntil: /^\d{4}-\d{2}-\d{2}$/.test(String(body.offerUntil)) ? String(body.offerUntil) : undefined, seed,
  });
  if (single && idea) plan = [{ slot: slots[0], kind: "livre", assunto: idea }];

  // Provedores em ordem: a chave do cliente, a chave só das postagens (opcional)
  // e a do sistema. Se um falhar (chave vencida, cota), o próximo assume.
  let key: string | undefined;
  if (settings?.api_key) { try { key = decryptSecret(settings.api_key); } catch { key = undefined; } }
  const sources: { provider: Provider; apiKey?: string; model?: string; own?: boolean }[] = [];
  if (settings?.provider && key) sources.push({ provider: settings.provider as Provider, apiKey: key, own: true });
  if (PROVIDERS.includes(process.env.IA_POSTS_PROVIDER as Provider) && process.env.IA_POSTS_API_KEY) {
    sources.push({ provider: process.env.IA_POSTS_PROVIDER as Provider, apiKey: process.env.IA_POSTS_API_KEY, model: process.env.IA_POSTS_MODEL || undefined });
  }
  sources.push({ provider: systemProvider() });

  // Sem chave própria, a cota é a mesma das respostas automáticas: por isso há
  // teto de chamadas e pausa quando o limite por minuto estoura.
  let calls = single ? 8 : 4 + Math.ceil(plan.length / BATCH) * 6;
  let waits = 2;
  const ask = async (system: string, prompt: string, temperature?: number): Promise<string> => {
    calls--;
    for (;;) {
      let limited = false;
      let last: unknown;
      for (const src of [...sources]) {
        try {
          return await complete(src.provider, system, prompt, src.apiKey, MAX_TOKENS, temperature, src.model);
        } catch (e) {
          last = e;
          const why = aiFailure(e);
          console.error(`[ai/posts] ${src.provider}${src.own ? " (chave do perfil)" : ""}: ${why}`);
          if (why === "limite") limited = true;
          // Chave recusada ou modelo inexistente não melhora na próxima chamada.
          else if (why !== "instavel" && sources.length > 1) sources.splice(sources.indexOf(src), 1);
        }
      }
      if (!limited || waits <= 0 || Date.now() - now > 200000) throw last;
      waits--;
      await new Promise((ok) => setTimeout(ok, 30000));
    }
  };

  const texts = Array<string>(plan.length).fill("");
  const reasons = Array<string>(plan.length).fill("");
  let aiError: AiFailure | "" = "";
  for (let start = 0; start < plan.length; start += BATCH) {
    let todo = plan.map((_, i) => i).slice(start, start + BATCH);
    for (let attempt = 0; attempt < 4 && todo.length && calls >= 2; attempt++) {
      const items = todo.map((i) => plan[i]);
      const others = [...texts.filter(Boolean), ...recent];
      const { system, user: prompt } = buildPostsPrompt(items, facts, voice, {
        bannedWords: settings?.banned_words ?? "", recent: others, problems: todo.map((i) => reasons[i]),
      });
      try {
        const got = parsePosts(await ask(system, prompt), items.length, voice.emoji);
        const passed: number[] = []; // posições em `todo` aprovadas no filtro
        got.forEach((text, k) => {
          const i = todo[k];
          const peers = [...texts.filter(Boolean), ...passed.map((x) => got[x]), ...recent];
          reasons[i] = checkPost(text, plan[i], facts, voice, peers, settings?.banned_words ?? "") ?? "";
          if (!reasons[i]) passed.push(k);
        });
        // Segunda conferência: nada que a empresa não tenha informado.
        if (passed.length) {
          const fc = buildFactCheckPrompt(passed.map((k) => got[k]), passed.map((k) => items[k]), facts, voice);
          let verdicts = parseFactCheck(await ask(fc.system, fc.user, 0), passed.length);
          // Resposta ilegível não é culpa do texto: confere de novo antes de reescrever.
          if (verdicts.includes(UNCHECKED) && calls > 0) {
            const again = parseFactCheck(await ask(fc.system, fc.user, 0.3), passed.length);
            verdicts = verdicts.map((x, j) => (x === UNCHECKED ? again[j] : x));
          }
          passed.forEach((k, j) => {
            reasons[todo[k]] = verdicts[j] ?? "";
            if (verdicts[j] === null) texts[todo[k]] = got[k];
          });
        }
      } catch (e) {
        aiError = aiFailure(e);
        break;
      }
      todo = todo.filter((i) => !texts[i]);
    }
  }

  const ok = plan.map((p, i) => ({ ...p, text: texts[i] })).filter((p) => p.text);
  if (!ok.length) {
    return NextResponse.json({
      error: "sem_texto",
      detail: aiError
        ? AI_FAILURE_TEXT[aiError]
        : `Nenhum texto passou na conferência (${reasons.find(Boolean) ?? "sem resposta"}). Dê mais detalhes da empresa e tente de novo.`,
    }, { status: 502 });
  }

  if (single) {
    await addUsage(supabase, user.id, 1);
    return NextResponse.json({ ok: true, text: ok[0].text });
  }

  const media = await Promise.all(ok.map((_, i) => (photos[i] ? copyPhoto(supabase, user.id, photos[i]) : null)));
  const { data: rows, error } = await supabase.from("scheduled_posts").insert(ok.map((p, i) => ({
    user_id: user.id,
    location_name: location,
    topic: "STANDARD",
    summary: p.text,
    cta_type: facts.website ? "LEARN_MORE" : null,
    cta_url: facts.website || null,
    media_url: media[i],
    scheduled_at: p.slot,
    status: "draft",
  }))).select("id");
  if (error) {
    console.error("[ai/posts] gravar:", error.message);
    return NextResponse.json({ error: "gravar", detail: "Os textos ficaram prontos, mas não foi possível salvar. Tente de novo." }, { status: 500 });
  }
  await addUsage(supabase, user.id, rows?.length ?? ok.length);

  return NextResponse.json({
    ok: true,
    created: rows?.length ?? ok.length,
    requested: slots.length,
    withPhoto: media.filter(Boolean).length,
    fromReviews: ok.filter((p) => p.kind === "avaliacao").length,
    offerUsed: ok.some((p) => p.kind === "oferta"),
    remaining: Math.max(0, limit - usage - ok.length),
    skipped: plan.map((p, i) => ({ slot: p.slot, reason: reasons[i] || (aiError ? "a IA não respondeu" : "") })).filter((_, i) => !texts[i]),
  });
}

/** A avaliação já foi citada num post anterior? (qualquer trecho de 6 palavras) */
function alreadyQuoted(past: string, comment: string): boolean {
  const w = norm(comment).split(" ");
  for (let i = 0; i + 6 <= w.length; i++) if (past.includes(w.slice(i, i + 6).join(" "))) return true;
  return false;
}

/** Copia a foto da galeria para o nosso armazenamento (o link do Google expira). */
async function copyPhoto(supabase: SupabaseClient, userId: string, photo: GalleryPhoto): Promise<string | null> {
  try {
    const res = await fetch(photo.url, { signal: AbortSignal.timeout(15000), redirect: "error" });
    const type = (res.headers.get("content-type") ?? "").split(";")[0];
    const ext = ({ "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as Record<string, string>)[type];
    if (!res.ok || !ext) return null;
    const bytes = await res.arrayBuffer();
    if (bytes.byteLength < 10 * 1024 || bytes.byteLength > 10 * 1024 * 1024) return null;
    const path = `${userId}/ia-${photo.id}.${ext}`;
    const { error } = await supabase.storage.from("post-media").upload(path, bytes, { contentType: type });
    if (error && !/exist|duplicate/i.test(error.message)) return null;
    return supabase.storage.from("post-media").getPublicUrl(path).data.publicUrl;
  } catch {
    return null;
  }
}

type AiFailure = "limite" | "chave" | "modelo" | "instavel";
const AI_FAILURE_TEXT: Record<AiFailure, string> = {
  limite: "A cota gratuita da IA acabou por enquanto (código IA-1). Tente de novo mais tarde.",
  chave: "A chave da IA foi recusada ou não está configurada (código IA-2). Fale com o suporte.",
  modelo: "O modelo de IA configurado não está disponível (código IA-3). Fale com o suporte.",
  instavel: "O serviço de IA está instável agora (código IA-4). Tente de novo em alguns minutos.",
};
/** Classifica a falha sem expor a mensagem do provedor (pode trazer dado da conta). */
function aiFailure(e: unknown): AiFailure {
  const m = e instanceof Error ? e.message : String(e);
  if (/\b(429|413)\b|rate.?limit|sobrecarregado|quota|credit balance/i.test(m)) return "limite";
  if (/\b(401|403)\b|api.?key|não está configurada/i.test(m)) return "chave";
  if (/\b404\b|model_not_found|decommissioned/i.test(m)) return "modelo";
  return "instavel";
}

async function readUsage(supabase: SupabaseClient, userId: string): Promise<number> {
  const { data } = await supabase.from("ai_usage").select("count").eq("user_id", userId)
    .eq("location_name", USAGE.location_name).eq("ym", new Date().toISOString().slice(0, 7)).eq("kind", USAGE.kind).maybeSingle();
  return data?.count ?? 0;
}
async function addUsage(supabase: SupabaseClient, userId: string, n: number) {
  const count = (await readUsage(supabase, userId)) + n;
  await supabase.from("ai_usage").upsert(
    { user_id: userId, ...USAGE, ym: new Date().toISOString().slice(0, 7), count },
    { onConflict: "user_id,location_name,ym,kind" },
  );
}
