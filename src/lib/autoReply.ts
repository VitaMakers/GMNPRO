/**
 * Resposta automática de avaliações novas.
 * Roda a partir do cron: para cada perfil com auto-resposta ligada, pega as
 * avaliações novas (últimas 24h) ainda sem resposta, gera o texto com a IA
 * escolhida (tom, exemplos e chave do cliente) e publica no Google.
 * Negativas só entram se o dono tiver ligado "incluir negativas".
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { getValidAccessToken } from "./google/token";
import { listReviewsFull, fetchUnansweredReviews, postReviewReply } from "./google/reviews";
import { generateReply, systemProvider, type Provider } from "./ai";
import { decryptSecret } from "./crypto";
import { blockedUserIds } from "./subscriptionAccess";

const THROTTLE_MS = 10 * 60 * 1000; // no máximo 1x a cada 10 min por perfil
const FIRST_RUN_LOOKBACK_MS = 24 * 60 * 60 * 1000; // 1ª vez: responde as últimas 24h
const MAX_PROFILES = 25;            // perfis por execução (ciclo de 15 min)
const SWEEP_MAX_PROFILES = 300;     // varredura completa a cada 2h (rede de segurança)
const MAX_PER_PROFILE = 15;         // avaliações por perfil por execução (o resto dreena na próxima)

interface SettingRow {
  user_id: string;
  location_name: string;
  business_name: string | null;
  keywords: string | null;
  tone: string | null;
  signature: string | null;
  provider: string | null;
  api_key: string | null;
  examples: { review: string; reply: string }[] | null;
  auto_reply_negatives: boolean | null;
  banned_words: string | null;
  auto_reply_last_run: string | null;
}

export async function runAutoReplies(
  admin: SupabaseClient,
  opts: {
    maxProfiles?: number;
    full?: boolean;
    backfillDays?: number;
    positivesOnly?: boolean;
    dryRun?: boolean;
    maxReplies?: number;
    deep?: boolean;
    locFilter?: string;
  } = {},
): Promise<{
  profiles: number;
  replied: number;
  wouldReply?: number;
  perProfile?: {
    location_name: string;
    title: string | null;
    positives: number;
    negatives: number;
    total: number;
  }[];
}> {
  // full = varredura completa (cron a cada 2h): ignora o throttle e cobre TODOS
  // os perfis, como rede de segurança para nada escapar do ciclo de 15 min.
  // backfillDays = recuperação pontual: responde as avaliações dos últimos N dias
  // (ignora a linha de corte), sem mexer no ciclo normal (não move a linha).
  // positivesOnly = só 4–5★. dryRun = só conta, não posta nada.
  const backfillDays =
    typeof opts.backfillDays === "number" && opts.backfillDays > 0 ? opts.backfillDays : 0;
  const backfill = backfillDays > 0;
  const positivesOnly = !!opts.positivesOnly;
  const dryRun = !!opts.dryRun;
  // Limite total de respostas por disparo (0 = sem limite). Usado para postar o
  // backfill em lotes (ex.: 10 em 10). Como o backfill não move a linha de
  // corte e pula as já respondidas, cada disparo pega as próximas da fila.
  const maxReplies = typeof opts.maxReplies === "number" && opts.maxReplies > 0 ? opts.maxReplies : 0;
  // deep = modo "fila/dreno": varre TODO o histórico só de NÃO respondidas
  // (fetchUnansweredReviews), para zerar um acúmulo antigo aos poucos. Ignora a
  // linha de corte (como o backfill) e nunca mexe no ciclo normal. As já
  // respondidas são sempre puladas (vêm filtradas da origem e por `replied`).
  const deep = !!opts.deep;
  const locFilter = (opts.locFilter ?? "").trim().toLowerCase();
  const fullScan = !!opts.full || backfill || deep; // cobre todos os perfis, ignora throttle
  const maxProfiles = opts.maxProfiles ?? (fullScan ? SWEEP_MAX_PROFILES : MAX_PROFILES);
  const perProfileCap = backfill || deep ? 100 : MAX_PER_PROFILE;
  const nowIso = new Date().toISOString();
  const cutoff = new Date(Date.now() - THROTTLE_MS).toISOString();
  let wouldReply = 0;
  const perProfile: {
    location_name: string;
    title: string | null;
    positives: number;
    negatives: number;
    total: number;
  }[] = [];

  let query = admin
    .from("review_settings")
    .select(
      "user_id, location_name, business_name, keywords, tone, signature, provider, api_key, examples, auto_reply_negatives, banned_words, auto_reply_last_run",
    )
    .eq("auto_reply", true);
  // No ciclo frequente respeita o throttle (não repisar o mesmo perfil); na
  // varredura completa olha todos, mesmo os vistos há pouco.
  if (!fullScan) query = query.or(`auto_reply_last_run.is.null,auto_reply_last_run.lt.${cutoff}`);
  const { data: list } = await query.limit(1000);

  const candidates = (list as SettingRow[]) ?? [];
  let replied = 0;

  // Trava: não responde avaliações de quem testou e não assinou (ou cancelou).
  const blocked = await blockedUserIds(admin, candidates.map((s) => s.user_id));
  // Tira os bloqueados ANTES de limitar e sorteia a ordem: assim contas
  // bloqueadas ou perfis com erro não ocupam sempre as mesmas vagas e deixam
  // os demais sem atendimento.
  let settings = candidates.filter((s) => !blocked.has(s.user_id));
  // Filtro por ficha (modo fila/análise): casa com um trecho do location_name
  // OU do título do perfil (ex.: "horse"). Busca os títulos numa só consulta.
  if (locFilter) {
    const names = settings.map((s) => s.location_name);
    const { data: locs } = await admin
      .from("gmb_locations")
      .select("location_name, title")
      .in("location_name", names);
    const titleOf = new Map(
      ((locs as { location_name: string; title: string | null }[] | null) ?? []).map((l) => [
        l.location_name,
        (l.title ?? "").toLowerCase(),
      ]),
    );
    settings = settings.filter(
      (s) =>
        s.location_name.toLowerCase().includes(locFilter) ||
        (titleOf.get(s.location_name) ?? "").includes(locFilter),
    );
  }
  for (let i = settings.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [settings[i], settings[j]] = [settings[j], settings[i]];
  }
  settings.length = Math.min(settings.length, maxProfiles);

  for (const s of settings) {
    if (blocked.has(s.user_id)) continue;
    if (maxReplies && replied >= maxReplies) break; // lote cheio
    // "Linha de corte": só respondemos avaliações criadas DEPOIS deste momento.
    // Na PRIMEIRA vez (perfil ainda sem linha de corte), a linha fica em 24h
    // atrás — assim quem acabou de ligar a resposta automática já tem as
    // avaliações recentes (últimas 24h) respondidas, sem precisar fazer manual.
    // O histórico mais antigo que 24h continua sendo ignorado.
    const boundary = s.auto_reply_last_run;
    // deep (fila): sem linha de corte — vale todo o histórico (boundary 0).
    const boundaryMs = deep
      ? 0
      : backfill
        ? Date.now() - backfillDays * 86_400_000
        : boundary
          ? new Date(boundary).getTime()
          : Date.now() - FIRST_RUN_LOOKBACK_MS;

    try {
      const token = await getValidAccessToken(admin, s.user_id);
      // deep (fila): busca SÓ as não respondidas em todo o histórico (até 60
      // páginas) — alcança o acúmulo antigo que não cabe nas primeiras páginas.
      // backfill: pagina 12 (perfis movimentados têm não respondidas além da 1ª
      // página). Ciclo normal: 1 página (rápido).
      const reviews = deep
        ? await fetchUnansweredReviews(token, s.location_name, 60)
        : await listReviewsFull(token, s.location_name, backfill ? 12 : 1);

      // Apenas NOVAS (criadas após a linha de corte), ainda sem resposta e NÃO
      // negativas (negativas nunca são respondidas automaticamente).
      const novas = reviews
        .filter((r) => {
          if (r.replied || !r.createTime) return false;
          if (new Date(r.createTime).getTime() < boundaryMs) return false;
          if (positivesOnly && r.rating < 4) return false; // só positivas (4–5★)
          const negativa = r.rating > 0 && r.rating <= 3;
          if (negativa && !s.auto_reply_negatives) return false;
          return true;
        })
        .sort((a, b) => new Date(a.createTime!).getTime() - new Date(b.createTime!).getTime());

      // Teste a seco / análise: conta as NÃO respondidas na janela, separando
      // positivas (4–5★) de negativas (1–3★). Não posta nada nem mexe na linha
      // de corte.
      if (dryRun) {
        const inWindow = reviews.filter(
          (r) => !r.replied && r.createTime && new Date(r.createTime).getTime() >= boundaryMs,
        );
        const positives = inWindow.filter((r) => r.rating >= 4).length;
        const negatives = inWindow.filter((r) => r.rating > 0 && r.rating <= 3).length;
        if (inWindow.length) {
          const { data: loc } = await admin
            .from("gmb_locations")
            .select("title")
            .eq("location_name", s.location_name)
            .maybeSingle();
          perProfile.push({
            location_name: s.location_name,
            title: (loc as { title: string | null } | null)?.title ?? null,
            positives,
            negatives,
            total: inWindow.length,
          });
          wouldReply += positivesOnly ? positives : inWindow.length;
        }
        continue;
      }

      if (novas.length === 0) {
        // Nada novo: avança a linha de corte para agora (não reprocessa à toa).
        // No backfill/fila não movemos a linha de corte (recuperação pontual).
        if (!backfill && !deep) {
          await admin
            .from("review_settings")
            .update({ auto_reply_last_run: nowIso })
            .eq("user_id", s.user_id)
            .eq("location_name", s.location_name);
        }
        continue;
      }

      // Respostas recentes já publicadas, para a IA não repetir.
      let recentReplies = reviews
        .filter((r) => r.replied && r.replyComment)
        .slice(0, 6)
        .map((r) => r.replyComment as string);
      // No modo fila a origem só traz NÃO respondidas; puxamos 1 página do
      // recente só para alimentar os exemplos "evite repetir".
      if (deep && recentReplies.length === 0) {
        try {
          const recent = await listReviewsFull(token, s.location_name, 1);
          recentReplies = recent
            .filter((r) => r.replied && r.replyComment)
            .slice(0, 6)
            .map((r) => r.replyComment as string);
        } catch {
          /* exemplos são opcionais */
        }
      }

      const { data: loc } = await admin
        .from("gmb_locations")
        .select("title")
        .eq("location_name", s.location_name)
        .maybeSingle();

      const clientKey = s.api_key ? decryptSecret(s.api_key) || undefined : undefined;

      let count = 0;
      let lastDoneMs: number | null = null;
      let firstFailedMs: number | null = null; // mais antiga que falhou nesta rodada
      const ctxOf = (r: (typeof novas)[number]) => ({
        businessName: s.business_name || loc?.title || "nossa empresa",
        keywords: s.keywords ?? "",
        tone: s.tone ?? "",
        signature: s.signature ?? "",
        reviewerName: r.reviewer,
        rating: r.rating,
        reviewText: r.comment,
        examples: Array.isArray(s.examples) ? s.examples : [],
        bannedWords: s.banned_words ?? "",
        avoid: recentReplies,
      });
      // Mesma regra da resposta manual: a IA escolhida pelo cliente só vale se
      // ele cadastrou a PRÓPRIA chave; sem chave, usa a padrão do sistema (Groq).
      const chosen: Provider = clientKey && s.provider ? (s.provider as Provider) : systemProvider();
      for (const r of novas) {
        if (count >= perProfileCap) break;
        if (maxReplies && replied >= maxReplies) break; // lote cheio
        try {
          let text: string;
          try {
            text = await generateReply(chosen, ctxOf(r), clientKey);
          } catch (e) {
            // A IA escolhida falhou (chave do cliente inválida/sem saldo, limite,
            // provedor fora do ar): cai para a Groq do sistema em vez de desistir.
            if (chosen === "groq" && !clientKey) throw e;
            console.error(`[auto-reply] ${chosen} falhou em ${s.location_name}; usando Groq:`, e instanceof Error ? e.message : e);
            text = await generateReply("groq", ctxOf(r));
          }
          await postReviewReply(token, r.name, text);
          replied++;
          count++;
          lastDoneMs = new Date(r.createTime!).getTime();
        } catch (e) {
          // Falhou: guarda a data para a linha de corte NÃO passar por cima dela
          // (senão a avaliação nunca mais seria respondida).
          console.error(`[auto-reply] falha ao responder em ${s.location_name}:`, e instanceof Error ? e.message : e);
          const ms = new Date(r.createTime!).getTime();
          if (firstFailedMs == null || ms < firstFailedMs) firstFailedMs = ms;
        }
      }

      // Avança a linha de corte. Se ainda há novas além do limite desta rodada,
      // avança só até a última respondida, para a próxima rodada continuar daí
      // sem pular nenhuma.
      const hitCap = count >= perProfileCap && novas.length > count;
      let nextBoundary = hitCap && lastDoneMs ? new Date(lastDoneMs + 1).toISOString() : nowIso;
      // Houve falha: recua a linha de corte até a avaliação que falhou, para
      // tentar de novo na próxima rodada. Limite de 12h para não insistir para
      // sempre numa avaliação que nunca vai passar. (As já respondidas não
      // repetem: são filtradas por `replied`.)
      if (firstFailedMs != null) {
        const retryFrom = Math.max(firstFailedMs, Date.now() - 12 * 3_600_000);
        if (retryFrom < new Date(nextBoundary).getTime()) nextBoundary = new Date(retryFrom).toISOString();
      }
      // No backfill/fila não movemos a linha de corte (não perturba o ciclo normal).
      if (!backfill && !deep) {
        await admin
          .from("review_settings")
          .update({ auto_reply_last_run: nextBoundary })
          .eq("user_id", s.user_id)
          .eq("location_name", s.location_name);
      }
    } catch (e) {
      /* pula este perfil (não avança a linha de corte: tenta de novo depois) */
      console.error(`[auto-reply] perfil ${s.location_name} falhou:`, e instanceof Error ? e.message : e);
    }
  }

  return dryRun
    ? { profiles: settings.length, replied, wouldReply, perProfile }
    : { profiles: settings.length, replied };
}
