"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useActiveProfile, initActiveProfile } from "@/lib/profileStore";
import Link from "next/link";
import CardsTool from "@/components/CardsTool";
import { ProfileChip } from "@/components/v2/ShellV2";
import { PageHead, Seg, initialsOf, num } from "@/components/v2/ui";
import "@/components/v2/avag.css";

type LocationOption = { location_name: string; title: string | null };
type AiProvider = "claude" | "openai" | "gemini" | "groq";
type Example = { review: string; reply: string };

interface Review {
  name: string;
  reviewer: string;
  rating: number;
  comment: string;
  createTime: string;
  replied: boolean;
  replyComment: string | null;
}

interface Settings {
  keywords: string;
  tone: string;
  signature: string;
  provider: AiProvider;
  apiKey: string;
  autoReply: boolean;
  autoReplyNegatives: boolean;
  bannedWords: string;
}

type RowState = {
  draft: string;
  generating: boolean;
  sending: boolean;
  sent: boolean;
  error: string;
};

const EMPTY_SETTINGS: Settings = {
  keywords: "",
  tone: "",
  signature: "",
  provider: "groq",
  apiKey: "",
  autoReply: false,
  autoReplyNegatives: false,
  bannedWords: "",
};
const EMPTY_EXAMPLES: Example[] = [
  { review: "", reply: "" },
  { review: "", reply: "" },
  { review: "", reply: "" },
];

interface Dist {
  total: number;
  average: number;
  counts: { stars: number; count: number }[];
  unanswered: number;
}

const PROVIDERS: { value: AiProvider; label: string; short: string }[] = [
  { value: "groq", label: "Groq / Llama, grátis (recomendado)", short: "Groq / Llama, grátis" },
  { value: "gemini", label: "Gemini (Google), grátis", short: "Gemini (Google), grátis" },
  { value: "claude", label: "Claude (Anthropic)", short: "Claude (Anthropic)" },
  { value: "openai", label: "ChatGPT (OpenAI)", short: "ChatGPT (OpenAI)" },
];

export default function AvaliacoesDashboard({ locations, v2 }: { locations: LocationOption[]; v2?: boolean }) {
  const active = useActiveProfile();
  const selected = active ?? locations[0]?.location_name ?? "";
  const selectedTitle =
    locations.find((l) => l.location_name === selected)?.title ?? "perfil";
  const [settings, setSettings] = useState<Settings>(EMPTY_SETTINGS);
  const [examples, setExamples] = useState<Example[]>(EMPTY_EXAMPLES);
  const [hasApiKey, setHasApiKey] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState("");

  const [reviews, setReviews] = useState<Review[] | null>(null);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [reviewsError, setReviewsError] = useState("");
  const [rows, setRows] = useState<Record<string, RowState>>({});

  const loadSettings = useCallback(async () => {
    if (!selected) return;
    try {
      const res = await fetch(`/api/review-settings?location=${encodeURIComponent(selected)}`);
      const data = await res.json();
      const s = data.settings ?? {};
      setSettings({
        keywords: s.keywords ?? "",
        tone: s.tone ?? "",
        signature: s.signature ?? "",
        provider: (s.provider as AiProvider) ?? "groq",
        apiKey: "",
        autoReply: !!s.autoReply,
        autoReplyNegatives: !!s.autoReplyNegatives,
        bannedWords: s.bannedWords ?? "",
      });
      setHasApiKey(!!s.hasApiKey);
      const ex: Example[] = Array.isArray(s.examples) ? s.examples : [];
      setExamples([0, 1, 2].map((i) => ({ review: ex[i]?.review ?? "", reply: ex[i]?.reply ?? "" })));
    } catch {
      /* ignora */
    }
  }, [selected]);

  useEffect(() => {
    loadSettings();
    setReviews(null);
    setRows({});
  }, [loadSettings]);

  useEffect(() => {
    if (locations[0]) initActiveProfile(locations[0].location_name);
  }, [locations]);

  async function saveSettings() {
    setSavingSettings(true);
    setSettingsMsg("");
    try {
      const res = await fetch("/api/review-settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          location: selected,
          keywords: settings.keywords,
          tone: settings.tone,
          signature: settings.signature,
          provider: settings.provider,
          apiKey: settings.apiKey, // em branco = mantém a chave atual
          examples,
          autoReply: settings.autoReply,
          autoReplyNegatives: settings.autoReplyNegatives,
          bannedWords: settings.bannedWords,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Falha ao salvar.");
      setSettingsMsg("Configurações salvas!");
      if (settings.apiKey.trim()) {
        setHasApiKey(true);
        setSettings((s) => ({ ...s, apiKey: "" }));
      }
    } catch (e) {
      setSettingsMsg(e instanceof Error ? e.message : "Não foi possível salvar.");
    } finally {
      setSavingSettings(false);
    }
  }

  async function loadReviews() {
    setLoadingReviews(true);
    setReviewsError("");
    setRows({});
    try {
      const res = await fetch(`/api/google/reviews?location=${encodeURIComponent(selected)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Falha ao carregar avaliações.");
      setReviews(data.reviews as Review[]);
    } catch (e) {
      setReviewsError(e instanceof Error ? e.message : "Erro ao carregar.");
    } finally {
      setLoadingReviews(false);
    }
  }

  function patchRow(name: string, patch: Partial<RowState>) {
    setRows((r) => {
      const prev: RowState = r[name] ?? {
        draft: "",
        generating: false,
        sending: false,
        sent: false,
        error: "",
      };
      return { ...r, [name]: { ...prev, ...patch } };
    });
  }

  async function generate(review: Review) {
    patchRow(review.name, { generating: true, error: "" });
    try {
      const res = await fetch("/api/ai/review-reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          location: selected,
          reviewer: review.reviewer,
          rating: review.rating,
          comment: review.comment,
          provider: settings.provider,
          avoid: (reviews ?? [])
            .filter((x) => x.replied && x.replyComment)
            .slice(0, 6)
            .map((x) => x.replyComment as string),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Falha ao gerar.");
      patchRow(review.name, { draft: data.reply, generating: false });
    } catch (e) {
      patchRow(review.name, { generating: false, error: e instanceof Error ? e.message : "Erro ao gerar." });
    }
  }

  async function send(review: Review) {
    const row = rows[review.name];
    if (!row?.draft.trim()) return;
    patchRow(review.name, { sending: true, error: "" });
    try {
      const res = await fetch("/api/google/review-reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reviewName: review.name, comment: row.draft.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Falha ao enviar.");
      patchRow(review.name, { sending: false, sent: true });
    } catch (e) {
      patchRow(review.name, { sending: false, error: e instanceof Error ? e.message : "Erro ao enviar." });
    }
  }

  function setExample(i: number, patch: Partial<Example>) {
    setExamples((ex) => ex.map((e, idx) => (idx === i ? { ...e, ...patch } : e)));
  }

  const pending = reviews?.filter((r) => !r.replied) ?? [];
  const answered = reviews?.filter((r) => r.replied) ?? [];


  // ───────────── Visual novo (v2) ─────────────
  const [tab, setTab] = useState<"A" | "B">("A");
  const [box, setBox] = useState<"p" | "r">("p");
  const [iaOpen, setIaOpen] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [openEx, setOpenEx] = useState<boolean[]>([false, false, false]);
  const [dist, setDist] = useState<Dist | null>(null);
  const [bulk, setBulk] = useState(false);
  const [autoSaving, setAutoSaving] = useState(false);

  // No v2 a caixa já abre carregada (mesmas rotas do botão "Carregar avaliações").
  useEffect(() => {
    if (!v2 || !selected) return;
    let cancelled = false;
    setDist(null);
    setDirty(false);
    setSettingsMsg("");
    setOpenEx([false, false, false]);
    setLoadingReviews(true);
    setReviewsError("");
    fetch(`/api/google/reviews?location=${encodeURIComponent(selected)}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Falha ao carregar avaliações.");
        if (!cancelled) setReviews(Array.isArray(data.reviews) ? (data.reviews as Review[]) : []);
      })
      .catch((e) => {
        if (!cancelled) setReviewsError(e instanceof Error ? e.message : "Erro ao carregar.");
      })
      .finally(() => {
        if (!cancelled) setLoadingReviews(false);
      });
    fetch(`/api/google/review-breakdown?location=${encodeURIComponent(selected)}`)
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled && d && d.ok && typeof d.total === "number") setDist(d as Dist);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [v2, selected]);

  if (v2) {
    const edit = (patch: Partial<Settings>) => {
      setSettings((s) => ({ ...s, ...patch }));
      setDirty(true);
      setSettingsMsg("");
    };
    const saveV2 = async () => {
      await saveSettings();
      setDirty(false);
    };
    // Os interruptores da resposta automática gravam na hora (junto com o resto das configurações).
    const toggleAuto = async (patch: Partial<Settings>) => {
      const next = { ...settings, ...patch };
      setSettings(next);
      setAutoSaving(true);
      setSettingsMsg("");
      try {
        const res = await fetch("/api/review-settings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            location: selected,
            keywords: next.keywords,
            tone: next.tone,
            signature: next.signature,
            provider: next.provider,
            apiKey: next.apiKey,
            examples,
            autoReply: next.autoReply,
            autoReplyNegatives: next.autoReplyNegatives,
            bannedWords: next.bannedWords,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Falha ao salvar.");
        setSettingsMsg("Configurações salvas!");
        setDirty(false);
        if (next.apiKey.trim()) {
          setHasApiKey(true);
          setSettings((s) => ({ ...s, apiKey: "" }));
        }
      } catch (e) {
        setSettings(settings);
        setSettingsMsg(e instanceof Error ? e.message : "Não foi possível salvar.");
      } finally {
        setAutoSaving(false);
      }
    };
    const generateAll = async () => {
      setBulk(true);
      for (const r of pending) {
        const row = rows[r.name];
        if (row?.draft || row?.sent) continue;
        await generate(r);
      }
      setBulk(false);
    };

    const sentCount = pending.filter((r) => rows[r.name]?.sent).length;
    const open = pending.filter((r) => !rows[r.name]?.sent);
    const openPos = open.filter((r) => !(r.rating > 0 && r.rating <= 3)).length;
    const openNeg = open.length - openPos;
    const withoutDraft = open.filter((r) => !rows[r.name]?.draft).length;

    const sampleTotal = reviews?.length ?? 0;
    const total = dist ? dist.total : sampleTotal;
    const answeredN = Math.min(total, (dist ? Math.max(0, dist.total - dist.unanswered) : answered.length) + sentCount);
    const frac = total > 0 ? answeredN / total : 0;
    const countOf = (st: number) =>
      dist ? dist.counts.find((c) => c.stars === st)?.count ?? 0 : (reviews ?? []).filter((r) => r.rating === st).length;
    const c5 = countOf(5);
    const c4 = countOf(4);
    const c13 = countOf(1) + countOf(2) + countOf(3);
    const rated = c5 + c4 + c13;
    const avg = dist
      ? dist.average
      : rated > 0
        ? (reviews ?? []).reduce((a, r) => a + (r.rating > 0 ? r.rating : 0), 0) / rated
        : 0;
    const pct = (n: number) => (rated > 0 ? Math.round((n / rated) * 100) : 0);
    const older = dist ? Math.max(0, dist.unanswered - pending.length) : 0;
    const saveOk = settingsMsg === "Configurações salvas!";
    const providerShort = PROVIDERS.find((p) => p.value === settings.provider)?.short ?? settings.provider;

    return (
      <div>
        <PageHead
          title="Avaliações com IA"
          titleExtra={<ProfileChip />}
          sub="A IA escreve a resposta citando o nome da pessoa e as palavras-chave do negócio. Você revisa e envia; negativas vêm só como sugestão."
        >
          {tab === "A" ? (
            <>
              <button type="button" className="btn l xbtn" onClick={loadReviews} disabled={loadingReviews}>
                {loadingReviews ? "Carregando…" : reviews ? "Atualizar avaliações" : "Carregar avaliações"}
              </button>
              <button
                type="button"
                className="btn xbtn"
                onClick={generateAll}
                disabled={bulk || loadingReviews || withoutDraft === 0}
                title="Gera a sugestão da IA para todas as pendentes. Nada é enviado sem você revisar."
              >
                {bulk ? "Gerando respostas…" : "Responder todas pendentes"}
              </button>
            </>
          ) : null}
        </PageHead>

        <Seg
          value={tab}
          onChange={setTab}
          style={{ marginBottom: 14 }}
          options={[
            { value: "A", label: "Responder avaliações" },
            { value: "B", label: "Pedir avaliações (cards e QR)" },
          ]}
        />

        {tab === "B" ? (
          <CardsTool locations={locations} v2 />
        ) : (
          <>
            <div className="row" style={{ gridTemplateColumns: "1fr 1fr 1fr 1.1fr" }}>
              <div className="g">
                <span className="lab">Nota no Google</span>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span style={{ fontSize: 38, fontWeight: 400 }}>
                    {rated > 0 || dist ? avg.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : "–"}
                  </span>
                  <div>
                    <StarsV2 rating={Math.round(avg)} />
                    <div className="lab" style={{ fontSize: 10.5 }}>
                      {dist
                        ? `${num(dist.total)} avaliações`
                        : reviews
                          ? `${num(sampleTotal)} mais recentes`
                          : loadingReviews
                            ? "carregando…"
                            : "sem dados ainda"}
                    </div>
                  </div>
                </div>
                {([["5 estrelas", c5, false], ["4 estrelas", c4, false], ["1 a 3", c13, true]] as [string, number, boolean][]).map(([label, n, neg]) => (
                  <div key={label} className="chn" style={{ gridTemplateColumns: "52px 1fr 30px" }}>
                    <span>{label}</span>
                    <span className="cb">
                      <i className={neg ? "gw" : "grad gw"} style={{ width: `${pct(n)}%`, ...(neg ? { background: "#e11d48" } : {}) }} />
                      <i className="ht" style={{ flex: 1 }} />
                    </span>
                    <b>{num(n)}</b>
                  </div>
                ))}
              </div>

              <div className="g ac">
                <div className="hd">
                  <h3>Pendentes</h3>
                  <span
                    className="rb ic"
                    style={{ width: 32, height: 32 }}
                    role="button"
                    title="Ver as pendentes"
                    onClick={() => {
                      setBox("p");
                      document.getElementById("av-caixa")?.scrollIntoView({ behavior: "smooth", block: "start" });
                    }}
                  >
                    ↗
                  </span>
                </div>
                <div style={{ display: "flex", alignItems: "flex-end", gap: 8, marginTop: 10 }}>
                  <span style={{ fontSize: 54, fontWeight: 300, lineHeight: 1 }}>{reviews ? open.length : "–"}</span>
                  <span style={{ fontSize: 10.5, opacity: 0.8, marginBottom: 6 }}>
                    aguardando
                    <br />
                    resposta
                  </span>
                </div>
                <div style={{ marginTop: 14 }}>
                  <div className="hb">
                    <span>Positivas</span>
                    <u><b style={{ width: `${open.length ? Math.round((openPos / open.length) * 100) : 0}%` }} /></u>
                    <span>{openPos}</span>
                  </div>
                  <div className="hb">
                    <span>Negativas</span>
                    <u><b style={{ width: `${open.length ? Math.round((openNeg / open.length) * 100) : 0}%` }} /></u>
                    <span>{openNeg}</span>
                  </div>
                </div>
                {older > 0 && (
                  <div style={{ fontSize: 10.5, opacity: 0.8, marginTop: 10 }}>
                    + {num(older)} sem resposta mais antigas (a caixa mostra as 50 mais recentes)
                  </div>
                )}
              </div>

              <div className="g">
                <h3>Respondidas</h3>
                <svg viewBox="0 0 220 122" style={{ width: "74%", display: "block", margin: "8px auto 0" }}>
                  <path d="M22 112 A88 88 0 0 1 198 112" fill="none" stroke="var(--track)" strokeWidth={26} />
                  {frac > 0 && (
                    <path d="M22 112 A88 88 0 0 1 198 112" fill="none" stroke="url(#gg)" strokeWidth={26} strokeDasharray={277} strokeDashoffset={277 * (1 - frac)} />
                  )}
                </svg>
                <div style={{ textAlign: "center", marginTop: -30 }}>
                  <span style={{ fontSize: 22 }}>
                    {reviews || dist ? num(answeredN) : "–"}
                    <span style={{ fontSize: 12, color: "var(--mut)" }}>/{reviews || dist ? num(total) : "–"}</span>
                  </span>
                  <div className="lab" style={{ fontSize: 10.5 }}>
                    {dist ? "avaliações com resposta no Google" : reviews ? "entre as mais recentes carregadas" : "aguardando as avaliações"}
                  </div>
                </div>
              </div>

              <div className="g dkc">
                <span style={{ fontSize: 11, opacity: 0.75 }}>↗ Resposta automática{autoSaving ? " · salvando…" : ""}</span>
                <div className="tg" style={{ border: 0, fontSize: 12.5, color: "#fff", gap: 10 }}>
                  <span>
                    Responder avaliações novas automaticamente
                    <small style={{ color: "rgba(255,255,255,.6)" }}>
                      Responde sozinho as das últimas 24h, em até 1 hora, com a IA e o tom configurados.
                    </small>
                  </span>
                  <span
                    className={`sw${settings.autoReply ? "" : " off"}`}
                    role="switch"
                    aria-checked={settings.autoReply}
                    tabIndex={0}
                    onClick={() => { if (!autoSaving) void toggleAuto({ autoReply: !settings.autoReply }); }}
                    onKeyDown={(e) => { if (e.key === "Enter" && !autoSaving) void toggleAuto({ autoReply: !settings.autoReply }); }}
                  />
                </div>
                <div className="tg" style={{ borderColor: "rgba(255,255,255,.14)", fontSize: 12.5, color: "#fff", gap: 10 }}>
                  <span>
                    Incluir avaliações negativas (1 a 3 estrelas)
                    <small style={{ color: "rgba(255,255,255,.6)" }}>
                      Desligado (recomendado): negativas ficam para você responder.
                    </small>
                  </span>
                  <span
                    className={`sw${settings.autoReplyNegatives ? "" : " off"}`}
                    role="switch"
                    aria-checked={settings.autoReplyNegatives}
                    tabIndex={0}
                    onClick={() => { if (!autoSaving) void toggleAuto({ autoReplyNegatives: !settings.autoReplyNegatives }); }}
                    onKeyDown={(e) => { if (e.key === "Enter" && !autoSaving) void toggleAuto({ autoReplyNegatives: !settings.autoReplyNegatives }); }}
                  />
                </div>
              </div>
            </div>

            <div className="row" style={{ gridTemplateColumns: "1.35fr 1fr", alignItems: "start" }}>
              <div className="g" id="av-caixa">
                <div className="hd" style={{ gap: 10, flexWrap: "wrap" }}>
                  <h3>Caixa de avaliações</h3>
                  <Seg
                    value={box}
                    onChange={setBox}
                    options={[
                      { value: "p", label: `A responder · ${open.length}` },
                      { value: "r", label: `Já respondidas · ${num(answered.length + sentCount)}` },
                    ]}
                  />
                </div>

                {reviewsError && <div className="xnote b" style={{ marginTop: 12 }}>{reviewsError}</div>}
                {loadingReviews && !reviews && <p className="lab" style={{ marginTop: 14 }}>Carregando as avaliações do Google…</p>}
                {!loadingReviews && !reviews && !reviewsError && (
                  <p className="lab" style={{ marginTop: 14 }}>Clique em “Carregar avaliações” para trazer as avaliações deste perfil.</p>
                )}
                {reviews && pending.length === 0 && answered.length === 0 && (
                  <p className="lab" style={{ marginTop: 14 }}>Nenhuma avaliação encontrada para este perfil.</p>
                )}

                {box === "p" ? (
                  <div>
                    {reviews && reviews.length > 0 && open.length === 0 && (
                      <p className="lab" style={{ marginTop: 14 }}>Tudo respondido por aqui. Nenhuma avaliação aguardando resposta.</p>
                    )}
                    {pending.map((r) => (
                      <ReviewRowV2
                        key={r.name}
                        review={r}
                        row={rows[r.name]}
                        onGenerate={() => generate(r)}
                        onSend={() => send(r)}
                        onDraftChange={(v) => patchRow(r.name, { draft: v })}
                      />
                    ))}
                  </div>
                ) : (
                  <div>
                    {reviews && answered.length === 0 && sentCount === 0 && (
                      <p className="lab" style={{ marginTop: 14 }}>Nenhuma avaliação respondida entre as mais recentes.</p>
                    )}
                    {answered.map((r) => (
                      <div key={r.name} className="rv" style={{ borderColor: "var(--line)" }}>
                        <ReviewHeadV2 review={r} right={<span className="cp">respondida</span>} />
                        <div className="s" style={{ marginTop: 8, fontSize: 12, lineHeight: 1.5 }}>
                          <span>Resposta publicada no Google</span>
                          <br />
                          {r.replyComment}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <div className="g" style={{ marginBottom: 14, position: "relative", zIndex: 3 }}>
                  <div className="hd">
                    <h3>Como a IA deve responder</h3>
                    {savingSettings ? (
                      <span className="cp w">salvando…</span>
                    ) : dirty ? (
                      <span className="cp w">alterações não salvas</span>
                    ) : saveOk ? (
                      <span className="cp">salvo</span>
                    ) : null}
                  </div>

                  <label>
                    <span className="fd">Palavras-chave do negócio (separadas por vírgula)</span>
                    <input className="in xin" value={settings.keywords} onChange={(e) => edit({ keywords: e.target.value })} placeholder="Ex.: espetinho em Sorocaba, churrasco, petiscaria" />
                  </label>
                  <div className="lab" style={{ fontSize: 10.5, marginTop: 4 }}>
                    A IA cita o negócio com naturalidade e nunca diz que a pessoa elogiou algo que não escreveu.
                  </div>

                  <label>
                    <span className="fd">Tom / estilo</span>
                    <textarea className="in xin" rows={2} value={settings.tone} onChange={(e) => edit({ tone: e.target.value })} placeholder="Ex.: caloroso e próximo, tratar por você, agradecer sempre, oferecer contato nas negativas" />
                  </label>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                    <label>
                      <span className="fd">Assinatura</span>
                      <input className="in xin" value={settings.signature} onChange={(e) => edit({ signature: e.target.value })} placeholder="Ex.: Equipe Espetinho do Vale" />
                    </label>
                    <div>
                      <span className="fd">IA usada</span>
                      <div
                        className="in dd"
                        style={{ display: "flex", borderRadius: 11, justifyContent: "space-between" }}
                        onClick={() => setIaOpen((o) => !o)}
                        onBlur={() => setIaOpen(false)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => { if (e.key === "Enter") setIaOpen((o) => !o); if (e.key === "Escape") setIaOpen(false); }}
                      >
                        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{providerShort}</span>
                        <svg className="chv" viewBox="0 0 12 12"><path d="M2.5 4.5L6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" /></svg>
                        <div className={`pop${iaOpen ? " sh" : ""}`} style={{ width: 250, top: 44 }}>
                          {PROVIDERS.map((p) => (
                            <div
                              key={p.value}
                              className="pi"
                              style={p.value === settings.provider ? { fontWeight: 600 } : undefined}
                              onClick={(e) => { e.stopPropagation(); edit({ provider: p.value }); setIaOpen(false); }}
                            >
                              {p.label}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  <label>
                    <span className="fd">Palavras que não podemos usar</span>
                    <input className="in xin" value={settings.bannedWords} onChange={(e) => edit({ bannedWords: e.target.value })} placeholder="Ex.: barato, promoção, desconto, parceiro" />
                  </label>
                  <div className="lab" style={{ fontSize: 10.5, marginTop: 4 }}>A IA fica proibida de usar essas palavras nas respostas.</div>

                  <label>
                    <span className="fd">Minha própria chave de IA (opcional)</span>
                    <input
                      className="in xin"
                      type="password"
                      autoComplete="off"
                      value={settings.apiKey}
                      onChange={(e) => edit({ apiKey: e.target.value })}
                      placeholder={hasApiKey ? "Chave salva. Deixe em branco para manter, ou cole uma nova" : "Cole a chave do provedor escolhido, ou deixe em branco"}
                    />
                  </label>
                  <div className="lab" style={{ fontSize: 10.5, marginTop: 4 }}>
                    Guardada de forma criptografada. Em branco, usa a IA gratuita do sistema. Chaves grátis: Groq em console.groq.com/keys e Gemini em aistudio.google.com/apikey.
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 12, flexWrap: "wrap" }}>
                    <button type="button" className="bd xbtn" style={{ background: "var(--acc)" }} onClick={saveV2} disabled={savingSettings}>
                      {savingSettings ? "Salvando…" : "Salvar configurações"}
                    </button>
                    {settingsMsg && !saveOk && <span className="xnote b" style={{ padding: "5px 10px" }}>{settingsMsg}</span>}
                  </div>
                </div>

                <div className="g">
                  <h3>Ensinar o tom do cliente</h3>
                  <div className="lab" style={{ fontSize: 10.5, marginTop: 2 }}>
                    Cole até 3 avaliações já respondidas pelo cliente. A IA aprende o jeito de falar dele. Vale ao salvar as configurações.
                  </div>
                  {examples.map((ex, i) =>
                    ex.review || ex.reply || openEx[i] ? (
                      <div key={i} className="s" style={{ marginTop: i === 0 ? 10 : 8 }}>
                        <span>Exemplo {i + 1} · avaliação</span>
                        <textarea
                          className="in xin"
                          rows={2}
                          style={{ fontSize: 12, margin: "4px 0 8px" }}
                          value={ex.review}
                          onChange={(e) => { setExample(i, { review: e.target.value }); setDirty(true); setSettingsMsg(""); }}
                          placeholder="Cole a avaliação que o cliente recebeu"
                        />
                        <span>Resposta que o cliente deu</span>
                        <textarea
                          className="in xin"
                          rows={2}
                          style={{ fontSize: 12, marginTop: 4 }}
                          value={ex.reply}
                          onChange={(e) => { setExample(i, { reply: e.target.value }); setDirty(true); setSettingsMsg(""); }}
                          placeholder="Cole a resposta que ele escreveu"
                        />
                      </div>
                    ) : (
                      <button key={i} type="button" className="xdash" onClick={() => setOpenEx((o) => o.map((v, idx) => (idx === i ? true : v)))}>
                        + Adicionar exemplo {i + 1}
                      </button>
                    ),
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Configurações */}
      <div className="rounded-3xl border border-border bg-white card-soft p-5">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-semibold">Como a IA deve responder</h2>
          <span className="inline-flex items-center gap-2 rounded-full border border-brand/30 bg-brand/5 px-3 py-1.5 text-sm font-medium text-brand-2">
            <span className="h-1.5 w-1.5 rounded-full bg-brand" />
            {selectedTitle}
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block sm:col-span-2">
            <span className="mb-1 block text-xs text-muted">Palavras-chave do negócio (separadas por vírgula)</span>
            <input
              value={settings.keywords}
              onChange={(e) => setSettings((s) => ({ ...s, keywords: e.target.value }))}
              placeholder="Ex.: espetinho em Sorocaba, churrasco, petiscaria"
              className="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm outline-none focus:border-brand"
            />
            <span className="mt-1 block text-xs text-muted">
              Servem para a IA citar o negócio com naturalidade — ela nunca vai dizer que a pessoa
              elogiou algo que não escreveu.
            </span>
          </label>
          <label className="block sm:col-span-2">
            <span className="mb-1 block text-xs text-muted">Tom / estilo (como você quer responder)</span>
            <textarea
              value={settings.tone}
              onChange={(e) => setSettings((s) => ({ ...s, tone: e.target.value }))}
              rows={2}
              placeholder="Ex.: caloroso e próximo, tratar por você, agradecer sempre, oferecer contato em negativas"
              className="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm outline-none focus:border-brand"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-muted">Assinatura</span>
            <input
              value={settings.signature}
              onChange={(e) => setSettings((s) => ({ ...s, signature: e.target.value }))}
              placeholder="Ex.: Equipe Espetinho do Vale"
              className="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm outline-none focus:border-brand"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-muted">IA usada</span>
            <select
              value={settings.provider}
              onChange={(e) => setSettings((s) => ({ ...s, provider: e.target.value as AiProvider }))}
              className="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm outline-none focus:border-brand"
            >
              <option value="groq">Groq / Llama — grátis (recomendado)</option>
              <option value="gemini">Gemini (Google) — grátis</option>
              <option value="claude">Claude (Anthropic)</option>
              <option value="openai">ChatGPT (OpenAI)</option>
            </select>
          </label>
          <label className="block sm:col-span-2">
            <span className="mb-1 block text-xs text-muted">Palavras que NÃO podemos usar (separadas por vírgula)</span>
            <input
              value={settings.bannedWords}
              onChange={(e) => setSettings((s) => ({ ...s, bannedWords: e.target.value }))}
              placeholder="Ex.: barato, promoção, desconto, parceiro"
              className="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm outline-none focus:border-brand"
            />
            <span className="mt-1 block text-xs text-muted">
              A IA fica proibida de usar essas palavras/expressões nas respostas.
            </span>
          </label>
          <label className="block sm:col-span-2">
            <span className="mb-1 block text-xs text-muted">Minha própria chave de IA (opcional)</span>
            <input
              type="password"
              value={settings.apiKey}
              onChange={(e) => setSettings((s) => ({ ...s, apiKey: e.target.value }))}
              placeholder={
                hasApiKey
                  ? "Chave salva ✓ — deixe em branco para manter, ou cole uma nova"
                  : "Cole sua chave do provedor acima — ou deixe em branco"
              }
              autoComplete="off"
              className="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm outline-none focus:border-brand"
            />
            <span className="mt-1 block text-xs text-muted">
              Guardada de forma criptografada. Em branco = usa a IA gratuita do sistema. Chaves
              grátis: Groq em console.groq.com/keys, Gemini em aistudio.google.com/apikey.
            </span>
          </label>
        </div>

        {/* Exemplos de tom do cliente */}
        <div className="mt-5 rounded-xl border border-border bg-surface-2 p-4">
          <p className="text-sm font-medium">Ensinar o tom do cliente (opcional)</p>
          <p className="mt-1 text-xs text-muted">
            Cole até 3 avaliações já respondidas pelo cliente. A IA aprende o jeito de falar dele e
            responde no mesmo estilo.
          </p>
          <div className="mt-3 space-y-3">
            {examples.map((ex, i) => (
              <div key={i} className="grid gap-2 sm:grid-cols-2">
                <textarea
                  value={ex.review}
                  onChange={(e) => setExample(i, { review: e.target.value })}
                  rows={2}
                  placeholder={`Exemplo ${i + 1} — a avaliação`}
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-brand"
                />
                <textarea
                  value={ex.reply}
                  onChange={(e) => setExample(i, { reply: e.target.value })}
                  rows={2}
                  placeholder={`Exemplo ${i + 1} — a resposta que o cliente deu`}
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-brand"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Resposta automática */}
        <div className="mt-5 space-y-3 rounded-xl border border-brand/30 bg-brand/5 p-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium">Responder avaliações novas automaticamente</p>
              <p className="mt-0.5 text-xs text-muted">
                O sistema responde sozinho as avaliações novas (últimas 24h), com a IA e o tom
                configurados — em até ~1 hora. Enquanto estiver desligado, nada é respondido
                automaticamente.
              </p>
            </div>
            <Toggle
              checked={settings.autoReply}
              onChange={(v) => setSettings((s) => ({ ...s, autoReply: v }))}
            />
          </div>

          <div className="flex items-start justify-between gap-4 border-t border-brand/20 pt-3">
            <div>
              <p className="text-sm font-medium">Incluir avaliações negativas (1–3 estrelas)</p>
              <p className="mt-0.5 text-xs text-muted">
                Desligado (recomendado): negativas ficam para você responder à mão. Ligado: a IA
                também responde as negativas. Só vale com a resposta automática ligada.
              </p>
            </div>
            <Toggle
              checked={settings.autoReplyNegatives}
              onChange={(v) => setSettings((s) => ({ ...s, autoReplyNegatives: v }))}
            />
          </div>
        </div>

        <div className="mt-4 flex items-center gap-3">
          <button
            onClick={saveSettings}
            disabled={savingSettings}
            className="rounded-lg border border-border px-4 py-2 text-sm font-medium transition hover:bg-surface-2 disabled:opacity-60"
          >
            {savingSettings ? "Salvando…" : "Salvar configurações"}
          </button>
          <button
            onClick={loadReviews}
            disabled={loadingReviews}
            className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
          >
            {loadingReviews ? "Carregando…" : "Carregar avaliações"}
          </button>
          {settingsMsg && <span className="text-xs text-brand-2">{settingsMsg}</span>}
        </div>
      </div>

      {reviewsError && (
        <div className="rounded-xl border border-red-400/40 bg-red-400/10 p-3 text-sm text-red-400">{reviewsError}</div>
      )}

      {reviews && pending.length === 0 && answered.length === 0 && (
        <div className="rounded-3xl border border-border bg-white card-soft p-5 text-sm text-muted">
          Nenhuma avaliação encontrada para este perfil.
        </div>
      )}

      {pending.length > 0 && (
        <div className="space-y-4">
          <h2 className="font-semibold">A responder ({pending.length})</h2>
          {pending.map((r) => (
            <ReviewCard
              key={r.name}
              review={r}
              row={rows[r.name]}
              onGenerate={() => generate(r)}
              onSend={() => send(r)}
              onDraftChange={(v) => patchRow(r.name, { draft: v })}
            />
          ))}
        </div>
      )}

      {answered.length > 0 && (
        <div className="space-y-4">
          <h2 className="font-semibold text-muted">Já respondidas ({answered.length})</h2>
          {answered.map((r) => (
            <div key={r.name} className="rounded-3xl border border-border bg-white card-soft p-5 opacity-80">
              <ReviewHeader review={r} />
              <div className="mt-3 rounded-lg border border-brand-2/30 bg-brand-2/5 p-3 text-sm">
                <span className="text-xs font-medium text-brand-2">Sua resposta:</span>
                <p className="mt-1 text-muted">{r.replyComment}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
        checked ? "bg-brand" : "bg-surface-2 border border-border"
      }`}
    >
      <span
        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
          checked ? "translate-x-5" : "translate-x-0.5"
        }`}
      />
    </button>
  );
}

function Stars({ rating }: { rating: number }) {
  return (
    <span className="text-accent" aria-label={`${rating} estrelas`}>
      {"★".repeat(rating)}
      <span className="text-border">{"★".repeat(Math.max(0, 5 - rating))}</span>
    </span>
  );
}

function ReviewHeader({ review }: { review: Review }) {
  const negativa = review.rating > 0 && review.rating <= 3;
  const date = review.createTime ? new Date(review.createTime).toLocaleDateString("pt-BR") : "";
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">{review.reviewer}</span>
        <Stars rating={review.rating} />
        {date && <span className="text-xs text-muted">· {date}</span>}
        {negativa && (
          <span className="rounded-full border border-red-400/40 bg-red-400/10 px-2 py-0.5 text-[11px] font-medium text-red-400">
            Negativa — revise antes de enviar
          </span>
        )}
      </div>
      {review.comment && <p className="mt-2 text-sm text-muted">{review.comment}</p>}
    </div>
  );
}

function ReviewCard({
  review,
  row,
  onGenerate,
  onSend,
  onDraftChange,
}: {
  review: Review;
  row?: RowState;
  onGenerate: () => void;
  onSend: () => void;
  onDraftChange: (v: string) => void;
}) {
  const r = row ?? { draft: "", generating: false, sending: false, sent: false, error: "" };
  return (
    <div className="rounded-3xl border border-border bg-white card-soft p-5">
      <ReviewHeader review={review} />

      {r.sent ? (
        <div className="mt-3 rounded-lg border border-brand-2/40 bg-brand-2/10 p-3 text-sm text-brand-2">
          ✓ Resposta publicada no Google.
        </div>
      ) : (
        <div className="mt-4">
          {!r.draft && (
            <button
              onClick={onGenerate}
              disabled={r.generating}
              className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
            >
              {r.generating ? "Gerando…" : "Gerar resposta com IA"}
            </button>
          )}

          {r.draft && (
            <div className="space-y-3">
              <textarea
                value={r.draft}
                onChange={(e) => onDraftChange(e.target.value)}
                rows={4}
                className="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm outline-none focus:border-brand"
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={onSend}
                  disabled={r.sending}
                  className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
                >
                  {r.sending ? "Enviando…" : "Enviar resposta"}
                </button>
                <button
                  onClick={onGenerate}
                  disabled={r.generating}
                  className="rounded-lg border border-border px-4 py-2 text-sm transition hover:bg-surface-2 disabled:opacity-60"
                >
                  {r.generating ? "Gerando…" : "Gerar outra"}
                </button>
              </div>
            </div>
          )}

          {r.error && <p className="mt-2 text-sm text-red-400">{r.error}</p>}
        </div>
      )}
    </div>
  );
}

/* ───────────── Peças do visual novo (v2) ───────────── */

/** Página sem Google conectado / sem perfis (v2). */
export function AvaliacoesEmptyV2() {
  return (
    <div>
      <PageHead
        title="Avaliações com IA"
        sub="A IA escreve a resposta citando o nome da pessoa e as palavras-chave do negócio. Você revisa e envia; negativas vêm só como sugestão."
      />
      <div className="g" style={{ fontSize: 13, lineHeight: 1.6 }}>
        <h3>Conecte o Google para começar</h3>
        <p className="lab" style={{ fontSize: 12.5, margin: "4px 0 12px" }}>
          Conecte a conta do Google e sincronize os perfis em Agendamentos. Depois disso as avaliações aparecem aqui para responder.
        </p>
        <Link href="/agendamento" className="btn a xbtn">Ir para Agendamentos</Link>
      </div>
    </div>
  );
}

function StarsV2({ rating }: { rating: number }) {
  const r = Math.max(0, Math.min(5, rating));
  return (
    <div className="stars" aria-label={`${r} estrelas`}>
      {"★".repeat(r)}
      {r < 5 && <span style={{ opacity: 0.3 }}>{"★".repeat(5 - r)}</span>}
    </div>
  );
}

function agoV2(iso: string) {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const diff = Date.now() - d.getTime();
  const h = Math.floor(diff / 3600000);
  if (h < 1) return "agora há pouco";
  if (h < 24) return `há ${h} hora${h > 1 ? "s" : ""}`;
  if (h < 48) return "ontem";
  return d.toLocaleDateString("pt-BR");
}

function ReviewHeadV2({ review, right }: { review: Review; right?: ReactNode }) {
  return (
    <>
      <div className="hd" style={{ gap: 10 }}>
        <div style={{ display: "flex", gap: 10, alignItems: "center", minWidth: 0 }}>
          <span className="lgo" style={{ width: 32, height: 32 }}>{initialsOf(review.reviewer)}</span>
          <div style={{ minWidth: 0 }}>
            <b style={{ fontSize: 13, fontWeight: 500 }}>{review.reviewer}</b>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <StarsV2 rating={review.rating} />
              {right ? <span className="lab" style={{ fontSize: 10.5 }}>· {agoV2(review.createTime)}</span> : null}
            </div>
          </div>
        </div>
        {right ?? <span className="lab" style={{ fontSize: 11, whiteSpace: "nowrap" }}>{agoV2(review.createTime)}</span>}
      </div>
      {review.comment ? (
        <p style={{ fontSize: 12.5, marginTop: 8, lineHeight: 1.5 }}>{review.comment}</p>
      ) : (
        <p className="lab" style={{ fontSize: 12, marginTop: 8 }}>Avaliação sem texto, só a nota.</p>
      )}
    </>
  );
}

function ReviewRowV2({
  review,
  row,
  onGenerate,
  onSend,
  onDraftChange,
}: {
  review: Review;
  row?: RowState;
  onGenerate: () => void;
  onSend: () => void;
  onDraftChange: (v: string) => void;
}) {
  const r = row ?? { draft: "", generating: false, sending: false, sent: false, error: "" };
  const negativa = review.rating > 0 && review.rating <= 3;
  return (
    <div className="rv" style={{ borderColor: "var(--line)" }}>
      <ReviewHeadV2
        review={review}
        right={r.sent ? <span className="cp">respondida</span> : negativa ? <span className="cp b">Negativa · revise antes de enviar</span> : undefined}
      />
      {r.sent ? (
        <>
          <div className="s" style={{ marginTop: 8, fontSize: 12, lineHeight: 1.5 }}>
            <span>Resposta publicada no Google</span>
            <br />
            {r.draft}
          </div>
          <div style={{ marginTop: 9 }}>
            <span className="cp" style={{ padding: "7px 12px", fontSize: 12 }}>✓ Resposta publicada no Google</span>
          </div>
        </>
      ) : r.draft ? (
        <>
          <div className="lab" style={{ fontSize: 10.5, marginTop: 10 }}>{negativa ? "Sugestão para você aprovar:" : "Sua resposta:"}</div>
          <textarea className="in xin" rows={3} style={{ minHeight: 62 }} value={r.draft} onChange={(e) => onDraftChange(e.target.value)} />
          <div style={{ marginTop: 9, display: "flex", gap: 6, flexWrap: "wrap" }}>
            <button type="button" className="btn a xbtn" onClick={onSend} disabled={r.sending || !r.draft.trim()}>
              {r.sending ? "Enviando…" : "Enviar resposta"}
            </button>
            <button type="button" className="btn l xbtn" onClick={onGenerate} disabled={r.generating}>
              {r.generating ? "Gerando…" : "Gerar outra"}
            </button>
          </div>
        </>
      ) : (
        <div style={{ marginTop: 9 }}>
          <button type="button" className="btn xbtn" onClick={onGenerate} disabled={r.generating}>
            {r.generating ? "Gerando…" : "Gerar resposta com IA"}
          </button>
        </div>
      )}
      {r.error && <div className="xnote b" style={{ marginTop: 8 }}>{r.error}</div>}
    </div>
  );
}
