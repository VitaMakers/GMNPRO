"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useV2Records, type V2Record } from "@/lib/v2store";
import { DEFAULT_STAGES, type Deal, type FinConfig, type FinReceber, type Lead, type PipelineStage, type PipelineStagesData, type Task } from "@/lib/v2types";
import { Logo, Modal, Seg, brl, initialsOf } from "./ui";
import { useProfilesV2 } from "./profiles";
import { ActIcon, CountUp, IntroCtx, Switch, TaskIcon } from "./inicio/bits";
import TasksModal, { TaskRow, taskBucket, type TaskTab } from "./inicio/TasksModal";
import Sales from "./inicio/Sales";
import { EV_INTRO, EV_NEW_TASK, FAT_DEF, INTRO_KEY, addDays, closeDate, paidDate, parseDate, startOfDay, timeAgo, useHome, usePref, ymd, type FatPrefs } from "./inicio/useHome";
import "./inicio/inicio.css";

const ORBIT: [number, number][] = [[60, -12], [118, 22], [118, 96], [60, 130], [2, 96], [2, 22]];
const WD = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
const cap = (s: string) => s.replace(/^./, (c) => c.toUpperCase());
const sameDay = (a: Date | null, b: Date) => !!a && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const norm = (s: string | null | undefined) => (s ?? "").trim().toLowerCase();

export default function InicioV2({ isAgency }: { isAgency: boolean }) {
  const router = useRouter();
  const go = useCallback((href: string) => router.push(href), [router]);

  const dealsQ = useV2Records<Deal>("deal");
  const leadsQ = useV2Records<Lead>("lead");
  const stagesQ = useV2Records<PipelineStagesData>("pipeline_stages");
  const recQ = useV2Records<FinReceber>("fin_receber");
  const cfgQ = useV2Records<FinConfig>("fin_config");
  const tasksQ = useV2Records<Task>("task");
  const { profiles } = useProfilesV2();
  const { data: home, loading: homeLoading } = useHome();
  const fat = usePref<FatPrefs>("inicio_faturamento", FAT_DEF);

  const ready = !dealsQ.loading && !leadsQ.loading && !recQ.loading && !tasksQ.loading;
  const deals = dealsQ.rows, leads = leadsQ.rows, receber = recQ.rows, tasks = tasksQ.rows;

  // "Agora" só no navegador (evita diferença entre servidor e cliente).
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => { setNow(new Date()); }, []);
  const today = useMemo(() => startOfDay(now ?? new Date(0)), [now]);

  // ── Animação de entrada ────────────────────────────────────────────────
  const rootRef = useRef<HTMLDivElement>(null);
  const [run, setRun] = useState(0);
  const playIntro = useCallback(() => {
    const m = rootRef.current;
    if (!m || document.querySelector(".v2.rm")) return;
    m.classList.remove("in1");
    void m.offsetWidth;
    m.classList.add("in1");
    m.querySelectorAll<HTMLElement>(".g,.xh").forEach((e, i) => { e.style.animationDelay = `${Math.min(i * 45, 600)}ms`; });
    setRun((r) => r + 1);
    // Depois da entrada a classe sai, para os cartões não ficarem presos em camadas próprias.
    window.setTimeout(() => { m.classList.remove("in1"); m.querySelectorAll<HTMLElement>(".g,.xh").forEach((e) => { e.style.animationDelay = ""; }); }, 2400);
  }, []);
  useEffect(() => {
    if (!now) return;
    let on = true;
    try { on = localStorage.getItem(INTRO_KEY) !== "0"; } catch { /* ignora */ }
    if (on) playIntro();
    const h = () => playIntro();
    window.addEventListener(EV_INTRO, h);
    return () => window.removeEventListener(EV_INTRO, h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!now]);

  // ── Etapas e negócios ──────────────────────────────────────────────────
  const stages: PipelineStage[] = useMemo(() => {
    const s = stagesQ.rows[0]?.data?.stages;
    return Array.isArray(s) && s.length > 0 ? s : DEFAULT_STAGES;
  }, [stagesQ.rows]);
  const openStages = useMemo(() => stages.filter((s) => !s.tipo), [stages]);
  const stageOf = useCallback((id: string) => stages.find((s) => s.id === id) ?? openStages[0] ?? stages[0], [stages, openStages]);

  const k = useMemo(() => {
    const open: V2Record<Deal>[] = [], won: V2Record<Deal>[] = [], lost: V2Record<Deal>[] = [];
    for (const d of deals) {
      const t = stageOf(d.data.etapa)?.tipo;
      (t === "ganho" ? won : t === "perdido" ? lost : open).push(d);
    }
    const val = (d: V2Record<Deal>) => Number(d.data.valor) || 0;
    const openValue = open.reduce((a, d) => a + val(d), 0);
    const forecast = open.reduce((a, d) => a + val(d) * ((stageOf(d.data.etapa)?.prob ?? 0) / 100), 0);
    const conv = won.length + lost.length > 0 ? Math.round((won.length / (won.length + lost.length)) * 100) : null;
    return { open, won, lost, openValue, forecast, conv, val };
  }, [deals, stageOf]);

  // ── Tarefas e posts ────────────────────────────────────────────────────
  const buckets = useMemo(() => {
    const b = { atr: 0, hoje: 0, vir: 0 };
    for (const t of tasks) { const x = taskBucket(t.data, today); if (x !== "feita") b[x]++; }
    return b;
  }, [tasks, today]);
  const postsToday = useMemo(() => home.posts.filter((p) => p.status === "scheduled" && sameDay(parseDate(p.scheduled_at), today)).length, [home.posts, today]);
  const paraHoje = buckets.atr + buckets.hoje + postsToday;

  const toggleTask = useCallback((r: V2Record<Task>) => {
    const feito = !r.data.feito;
    void tasksQ.update(r.id, { ...r.data, feito, feitoEm: feito ? new Date().toISOString() : undefined });
  }, [tasksQ]);

  const [tkOpen, setTkOpen] = useState(false);
  const [tkTab, setTkTab] = useState<TaskTab>("todas");
  const openTasks = useCallback((t: TaskTab) => { setTkTab(t); setTkOpen(true); }, []);
  useEffect(() => {
    const h = () => openTasks("nova");
    window.addEventListener(EV_NEW_TASK, h);
    try {
      const u = new URL(window.location.href);
      if (u.searchParams.get("tarefa") === "1") { openTasks("nova"); u.searchParams.delete("tarefa"); window.history.replaceState(null, "", u.pathname + u.search + u.hash); }
    } catch { /* ignora */ }
    return () => window.removeEventListener(EV_NEW_TASK, h);
  }, [openTasks]);

  // ── Saúde média e logos em órbita ──────────────────────────────────────
  const avgHealth = home.health.length > 0 ? Math.round(home.health.reduce((a, h) => a + h.score, 0) / home.health.length) : null;
  const [slots, setSlots] = useState<number[]>([]);
  const [swapping, setSwapping] = useState(-1);
  const nextRef = useRef(6);
  useEffect(() => {
    setSlots(profiles.slice(0, 6).map((_, i) => i));
    nextRef.current = 6;
    if (profiles.length <= 6) return;
    let tick = 0;
    let to = 0;
    const iv = window.setInterval(() => {
      if (document.querySelector(".v2.rm")) return;
      const slot = tick % 6, idx = nextRef.current % profiles.length;
      tick++; nextRef.current++;
      setSwapping(slot);
      to = window.setTimeout(() => { setSlots((s) => s.map((v, i) => (i === slot ? idx : v))); setSwapping(-1); }, 450);
    }, 2200);
    return () => { window.clearInterval(iv); window.clearTimeout(to); };
  }, [profiles]);

  const logoFor = useCallback((nome: string | undefined | null, locationName?: string | null) => {
    const p = (locationName && profiles.find((x) => x.location_name === locationName)) || profiles.find((x) => norm(x.title) === norm(nome) && norm(nome) !== "");
    return p?.photoUrl ?? null;
  }, [profiles]);

  // ── Faturamento ────────────────────────────────────────────────────────
  const meta = Number(cfgQ.rows[0]?.data?.metaMensal) || 0;
  const bill = useMemo(() => {
    const per = fat.value.periodo;
    const mStart = new Date(today.getFullYear(), today.getMonth(), 1);
    const from = per === "30d" ? addDays(today, -29) : per === "tri" ? new Date(today.getFullYear(), today.getMonth() - 2, 1) : mStart;
    const to = per === "30d" ? addDays(today, 1) : new Date(today.getFullYear(), today.getMonth() + 1, 1);
    const inP = (d: Date | null) => !!d && d >= from && d < to;
    let received = 0, pending = 0;
    for (const r of receber) {
      const v = Number(r.data.valor) || 0;
      if (r.data.status === "pago") { if (inP(paidDate(r.data))) received += v; }
      else if (inP(parseDate(r.data.vencimento))) pending += v;
    }
    const goal = meta * (per === "tri" ? 3 : 1);
    const d30 = addDays(today, -29);
    const won30 = k.won.filter((d) => closeDate(d) >= d30);
    const newClients = k.won.filter((d) => closeDate(d) >= mStart).length;
    const clients = new Map<string, { nome: string; loc?: string }>();
    for (const d of k.won) clients.set(norm(d.data.empresa), { nome: d.data.empresa, loc: d.data.locationName });
    for (const r of receber) if (r.data.recorrente && !clients.has(norm(r.data.cliente))) clients.set(norm(r.data.cliente), { nome: r.data.cliente });
    clients.delete("");
    return { received, pending, goal, won30Value: won30.reduce((a, d) => a + k.val(d), 0), won30Count: won30.length, newClients, clients: [...clients.values()] };
  }, [receber, fat.value.periodo, today, meta, k]);
  const [fatOpen, setFatOpen] = useState(false);
  const [metaDraft, setMetaDraft] = useState("");
  const [metaMsg, setMetaMsg] = useState("");
  useEffect(() => { if (fatOpen) { setMetaDraft(meta ? String(meta) : ""); setMetaMsg(""); } }, [fatOpen, meta]);
  async function saveMeta() {
    const v = Math.max(0, Math.round(Number(metaDraft.replace(/\./g, "").replace(",", ".")) || 0));
    const row = cfgQ.rows[0];
    try {
      if (row) await cfgQ.update(row.id, { ...row.data, metaMensal: v });
      else await cfgQ.create({ metaMensal: v, impostoPct: 0 });
      setMetaMsg("Meta salva.");
    } catch { setMetaMsg("Não foi possível salvar a meta."); }
  }
  const money = (n: number) => (fat.value.valores ? brl(Math.round(n)) : "R$ •••");
  const scale = Math.max(bill.goal, bill.received + bill.pending, 1) * 1.08;
  const perLabel = fat.value.periodo === "30d" ? "últimos 30 dias" : fat.value.periodo === "tri" ? "este trimestre" : "mês atual";

  // ── Pipeline por etapas ────────────────────────────────────────────────
  const [pipeMetric, setPipeMetric] = useState<"valor" | "qtd">("valor");
  const [pipeDd, setPipeDd] = useState(false);
  const [pipeSel, setPipeSel] = useState<string | null>(null);
  const pipeDdRef = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!pipeDd) return;
    const h = (e: MouseEvent) => { if (pipeDdRef.current && !pipeDdRef.current.contains(e.target as Node)) setPipeDd(false); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [pipeDd]);
  const pipe = useMemo(() => {
    const rows = openStages.map((s) => {
      const ds = k.open.filter((d) => stageOf(d.data.etapa)?.id === s.id);
      return { id: s.id, nome: s.nome, count: ds.length, value: ds.reduce((a, d) => a + k.val(d), 0) };
    });
    const m = (r: { count: number; value: number }) => (pipeMetric === "valor" ? r.value : r.count);
    const max = Math.max(...rows.map(m), 0);
    const top = max > 0 ? rows.find((r) => m(r) === max)!.id : null;
    return { rows, max, top, m };
  }, [openStages, k, stageOf, pipeMetric]);
  const pipeOn = pipeSel && pipe.rows.some((r) => r.id === pipeSel && r.count > 0) ? pipeSel : pipe.top;

  // ── Leads quentes ──────────────────────────────────────────────────────
  const heat = useMemo(() => {
    const notas: number[] = [];
    for (const d of k.open) if (typeof d.data.nota === "number") notas.push(d.data.nota);
    for (const l of leads) if (typeof l.data.nota === "number" && (l.data.status === "n" || l.data.status === "c" || l.data.status === "q")) notas.push(l.data.nota);
    const hot = notas.filter((n) => n >= 75).length, warm = notas.filter((n) => n >= 50 && n < 75).length, cold = notas.filter((n) => n < 50).length;
    return { total: notas.length, hot, warm, cold };
  }, [k.open, leads]);

  // ── Hoje (semana) ──────────────────────────────────────────────────────
  const weekStart = useMemo(() => addDays(today, -((today.getDay() + 6) % 7)), [today]);
  const [dayIdx, setDayIdx] = useState<number | null>(null);
  const selIdx = dayIdx ?? (today.getDay() + 6) % 7;
  const selDay = addDays(weekStart, selIdx);
  const isSelToday = sameDay(selDay, today);
  const week = useMemo(() => {
    const end = addDays(weekStart, 7);
    const inWeek = (d: Date | null) => !!d && d >= weekStart && d < end;
    const days = WD.map((label, i) => {
      const d = addDays(weekStart, i);
      const n = tasks.filter((t) => sameDay(parseDate(t.data.quando), d)).length + home.posts.filter((p) => sameDay(parseDate(p.scheduled_at), d)).length;
      return { label, d, n };
    });
    const wt = tasks.filter((t) => inWeek(parseDate(t.data.quando)));
    const wp = home.posts.filter((p) => inWeek(parseDate(p.scheduled_at)));
    const pair = (tipo: Task["tipo"][]) => { const s = wt.filter((t) => tipo.includes(t.data.tipo)); return [s.filter((t) => t.data.feito).length, s.length] as [number, number]; };
    const rings: { label: string; v: [number, number] }[] = [
      { label: "Posts", v: [wp.filter((p) => p.status === "published").length, wp.length] },
      { label: "Respostas", v: pair(["resposta"]) },
      { label: "Reuniões", v: pair(["reuniao"]) },
      { label: "Tarefas", v: pair(["tarefa", "post"]) },
    ];
    return { days, done: wt.filter((t) => t.data.feito).length, total: wt.length, rings };
  }, [weekStart, tasks, home.posts]);
  const dayTasks = useMemo(() => {
    const list = tasks.filter((t) => {
      const d = parseDate(t.data.quando);
      if (sameDay(d, selDay)) return true;
      if (!isSelToday || t.data.feito) return false;
      return !d || d < today; // hoje também mostra as atrasadas e as sem data
    });
    const rank = (t: V2Record<Task>) => (t.data.feito ? 3 : taskBucket(t.data, today) === "atr" ? 0 : 1);
    return list.sort((a, b) => rank(a) - rank(b) || (a.data.quando ?? "9").localeCompare(b.data.quando ?? "9"));
  }, [tasks, selDay, isSelToday, today]);
  const dayPosts = useMemo(() => home.posts.filter((p) => sameDay(parseDate(p.scheduled_at), selDay)), [home.posts, selDay]);

  // ── Mensalidades do mês ────────────────────────────────────────────────
  const fees = useMemo(() => {
    const rows = receber
      .filter((r) => { const d = parseDate(r.data.vencimento); return !!d && d.getFullYear() === today.getFullYear() && d.getMonth() === today.getMonth(); })
      .map((r) => {
        const d = parseDate(r.data.vencimento)!;
        const st: "pago" | "atrasado" | "em aberto" = r.data.status === "pago" ? "pago" : d < today ? "atrasado" : "em aberto";
        return { r, d, st };
      })
      .sort((a, b) => (a.st === b.st ? a.d.getTime() - b.d.getTime() : (a.st === "atrasado" ? 0 : a.st === "em aberto" ? 1 : 2) - (b.st === "atrasado" ? 0 : b.st === "em aberto" ? 1 : 2)));
    return { rows, paid: rows.filter((x) => x.st === "pago").length };
  }, [receber, today]);

  // ── Acompanhamento ─────────────────────────────────────────────────────
  const [follow, setFollow] = useState<"semana" | "mes">("semana");
  const fol = useMemo(() => {
    const from = follow === "semana" ? weekStart : new Date(today.getFullYear(), today.getMonth(), 1);
    const to = follow === "semana" ? addDays(weekStart, 7) : new Date(today.getFullYear(), today.getMonth() + 1, 1);
    const inP = (d: Date | null) => !!d && d >= from && d < to;
    const set = tasks.filter((t) => inP(parseDate(t.data.quando)) || (t.data.feito && inP(parseDate(t.data.feitoEm))));
    const days = follow === "semana" ? 7 : 30;
    const since = addDays(today, -(days - 1));
    return { done: set.filter((t) => t.data.feito).length, total: set.length, won: k.won.filter((d) => closeDate(d) >= since).length, days };
  }, [follow, weekStart, today, tasks, k.won]);
  const GAUGE = 277;

  // ── Melhor oportunidade ────────────────────────────────────────────────
  const best = useMemo(() => {
    let top: V2Record<Deal> | null = null, score = -1;
    for (const d of k.open) {
      const s = k.val(d) * ((stageOf(d.data.etapa)?.prob ?? 0) / 100);
      if (s > score) { score = s; top = d; }
    }
    if (!top) return null;
    const st = stageOf(top.data.etapa);
    const idx = openStages.findIndex((s) => s.id === st?.id);
    return { d: top, st, passed: openStages.slice(Math.max(0, idx - 2), idx + 1) };
  }, [k, stageOf, openStages]);

  // ── Atividade ──────────────────────────────────────────────────────────
  const [actTab, setActTab] = useState<"all" | "p" | "a">("all");
  const acts = home.activity.filter((a) => actTab === "all" || a.tom === actTab).slice(0, 8);
  const nextPosts = useMemo(() => home.posts.filter((p) => p.status === "scheduled" && (parseDate(p.scheduled_at)?.getTime() ?? 0) >= today.getTime()).slice(0, 6), [home.posts, today]);

  const clientes = useMemo(() => {
    const s = new Set<string>();
    for (const p of profiles) if (p.title) s.add(p.title);
    for (const d of deals) if (d.data.empresa) s.add(d.data.empresa);
    return [...s].sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [profiles, deals]);

  if (!now) return null;

  const hour = now.getHours();
  const greet = hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";
  const hasDeals = deals.length > 0;
  const plural = (n: number, s: string, p: string) => `${n} ${n === 1 ? s : p}`;

  return (
    <IntroCtx.Provider value={run}>
      <div ref={rootRef}>
        {/* ── Destaque ─────────────────────────────────────────────── */}
        <div className="xh">
          <div>
            <span className="pl0"><i />{!ready ? "Carregando…" : hasDeals ? `${plural(k.open.length, "negócio", "negócios")} em aberto` : "Comece pelo pipeline"}</span>
            {hasDeals || !ready ? (
              <h2>{greet}, seu funil está <em>{k.open.length > 0 ? "em movimento" : "esperando novos negócios"}</em></h2>
            ) : (
              <h2>{greet}, vamos <em>montar o seu funil</em></h2>
            )}
            <p>
              {!ready ? " " : hasDeals
                ? `${plural(k.open.length, "negócio aberto", "negócios abertos")} e ${paraHoje === 1 ? "1 acompanhamento precisa" : `${paraHoje} acompanhamentos precisam`} de você hoje.`
                : "Cadastre o primeiro negócio para acompanhar previsão, conversão e faturamento por aqui."}
            </p>
            <div className="xs">
              <div><b><CountUp value={k.open.length} /></b><span>negócios abertos</span></div>
              <div><b><CountUp value={paraHoje} /></b><span>para hoje</span></div>
              <div><b>{k.conv === null ? "—" : <><CountUp value={k.conv} />%</>}</b><span>taxa de conversão</span></div>
            </div>
            <span className="bw" role="button" tabIndex={0} onClick={() => go("/pipeline")}>Abrir pipeline ↗</span>
            <span className="bg2" role="button" tabIndex={0} onClick={() => go("/pipeline?novo=1")}>+ Novo negócio</span>
          </div>
          <div className="xr" style={{ cursor: "pointer" }} role="button" tabIndex={0} onClick={() => go("/checklist")}
            title={avgHealth === null ? "A saúde aparece depois da primeira Análise Completa de um perfil" : `Média da saúde de ${plural(home.health.length, "perfil analisado", "perfis analisados")}`}>
            <svg viewBox="0 0 150 150" width="150" height="150">
              <circle cx="75" cy="75" r="52" fill="none" stroke="rgba(255,255,255,.22)" strokeWidth="6" />
              {avgHealth !== null && (
                <circle className="dr" style={{ ["--len" as string]: 327, ["--off" as string]: 327 * (1 - avgHealth / 100) }} cx="75" cy="75" r="52" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" transform="rotate(-90 75 75)" />
              )}
            </svg>
            <div className="c">
              <div>
                <b>{avgHealth === null ? "—" : <CountUp value={avgHealth} />}</b>
                <span>{avgHealth === null ? (homeLoading ? "carregando" : "sem análise") : "saúde média"}</span>
              </div>
            </div>
            <div>
              {slots.map((pi, i) => {
                const p = profiles[pi];
                if (!p) return null;
                return (
                  <span key={i} className={`lg6${swapping === i ? " sw" : ""}`} title={p.title ?? ""} style={{ left: ORBIT[i][0], top: ORBIT[i][1], ...(p.photoUrl ? { backgroundImage: `url(${p.photoUrl})` } : {}) }}>
                    {p.photoUrl ? null : initialsOf(p.title)}
                  </span>
                );
              })}
            </div>
          </div>
        </div>

        <div className="row" style={{ gridTemplateColumns: "2fr 1fr" }}>
          <div>
            {/* ── Faturamento ─────────────────────────────────────── */}
            <div className="g" style={{ marginBottom: 14 }}>
              <div className="hd">
                <div>
                  <div className="lab">Faturamento · {perLabel}{" "}
                    <span style={{ cursor: "pointer", opacity: 0.7, marginLeft: 4 }} role="button" tabIndex={0} title="Personalizar o que aparece aqui" onClick={() => setFatOpen(true)}>✎ personalizar</span>
                  </div>
                  <div style={{ fontSize: 21, fontWeight: 400, marginTop: 2 }}>Feche o mês <span style={{ color: "var(--acc)" }}>mais forte</span></div>
                </div>
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  {bill.clients.length > 0 && (
                    <span className="stk">
                      {bill.clients.slice(0, 4).map((c) => <Logo key={c.nome} title={c.nome} photoUrl={logoFor(c.nome, c.loc)} />)}
                      {plural(bill.clients.length, "cliente", "clientes")}
                    </span>
                  )}
                  <button className="bd" onClick={() => go("/pipeline?novo=1")}>+ Novo cliente</button>
                </div>
              </div>
              <div style={{ fontSize: 42, fontWeight: 400, marginTop: 6 }}>
                {fat.value.valores ? <>R$ <CountUp value={Math.round(bill.received)} /></> : "R$ •••"}{" "}
                {bill.newClients > 0 && <span className="cp" style={{ verticalAlign: "middle" }}>+ {plural(bill.newClients, "cliente novo", "clientes novos")} este mês</span>}
              </div>
              <div className="fb" title={`Recebido ${money(bill.received)} · a receber ${money(bill.pending)}`}>
                {bill.received > 0 && <i className="grad gw" style={{ width: `${(bill.received / scale) * 100}%` }} />}
                {bill.pending > 0 && <i className="ht" style={{ width: `${(bill.pending / scale) * 100}%` }} />}
                {bill.received + bill.pending === 0 && <i className="ht" style={{ width: "100%", opacity: 0.45 }} />}
                {bill.goal > 0 && (
                  <>
                    <span className="t" style={{ left: `${Math.min(92, Math.max(8, (bill.goal / scale) * 100))}%` }}>Meta {money(bill.goal)}</span>
                    <span className="m" style={{ left: `${(bill.goal / scale) * 100}%` }} />
                  </>
                )}
              </div>
              {ready && (bill.goal === 0 || receber.length === 0) && (
                <div className="lab" style={{ margin: "-6px 0 12px" }}>
                  {receber.length === 0 ? <>Nenhum recebimento lançado ainda. <span className="ini-link" onClick={() => go("/financeiro")}>Abrir o Financeiro</span></> : null}
                  {receber.length === 0 && bill.goal === 0 ? " · " : null}
                  {bill.goal === 0 ? <span className="ini-link" onClick={() => setFatOpen(true)}>Definir meta mensal</span> : null}
                </div>
              )}
              <div className="s3" style={{ gridTemplateColumns: `repeat(${1 + (fat.value.previsao ? 1 : 0) + (fat.value.conversao ? 1 : 0)},1fr)` }}>
                <div className="s">
                  <span className="si"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg></span>
                  <div><span>Fechamento últimos 30 dias</span><b>{money(bill.won30Value)}</b><small>{plural(bill.won30Count, "negócio ganho", "negócios ganhos")}</small></div>
                </div>
                {fat.value.previsao && (
                  <div className="s">
                    <span className="si"><svg viewBox="0 0 24 24"><path d="M3 17l6-6 4 4 8-8M15 7h6v6" /></svg></span>
                    <div><span>Previsão de receita</span><b>{money(k.forecast)}</b><small>ponderada por etapa · {plural(k.open.length, "negócio", "negócios")}</small></div>
                  </div>
                )}
                {fat.value.conversao && (
                  <div className="s">
                    <span className="si"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="4" /></svg></span>
                    <div><span>Taxa de conversão</span><b>{k.conv === null ? "—" : `${k.conv}%`}</b><small>{k.conv === null ? "sem negócios encerrados" : `${k.won.length} ganhos x ${k.lost.length} perdidos`}</small></div>
                  </div>
                )}
              </div>
            </div>

            <div className="row" style={{ gridTemplateColumns: "1.45fr 1fr", marginBottom: 0 }}>
              {/* ── Pipeline por etapas ───────────────────────────── */}
              <div className="g" style={{ position: "relative", zIndex: pipeDd ? 5 : undefined }}>
                <div className="hd">
                  <div>
                    <h3>Pipeline por etapas</h3>
                    <div style={{ fontSize: 28, fontWeight: 400 }}>{money(k.openValue)} <span style={{ fontSize: 12, color: "var(--mut)" }}>em aberto</span></div>
                  </div>
                  <div style={{ display: "flex", gap: 6 }}>
                    <span className="dd" style={{ padding: "7px 12px" }} ref={pipeDdRef} onClick={() => setPipeDd((o) => !o)}>
                      {pipeMetric === "valor" ? "Por valor" : "Por quantidade"}
                      <svg className="chv" viewBox="0 0 12 12"><path d="M2.5 4.5L6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
                      <div className={`pop${pipeDd ? " sh" : ""}`} style={{ width: 190 }}>
                        <div className="pi" onClick={() => setPipeMetric("valor")}>Por valor em aberto</div>
                        <div className="pi" onClick={() => setPipeMetric("qtd")}>Por quantidade de negócios</div>
                      </div>
                    </span>
                    <span className="rb ic" style={{ width: 32, height: 32 }} role="button" tabIndex={0} title="Abrir pipeline" onClick={() => go("/pipeline")}>↗</span>
                  </div>
                </div>
                <div className="pz">
                  {pipe.rows.map((r) => {
                    const on = r.id === pipeOn;
                    const h = pipe.max > 0 ? Math.round(26 + (pipe.m(r) / pipe.max) * 60) : 30;
                    return (
                      <div key={r.id} className={`pq ini-pq${on ? " on" : ""}`} onMouseEnter={() => setPipeSel(r.id)} onClick={() => go("/pipeline")} title={`${r.nome}: ${plural(r.count, "negócio", "negócios")}`}>
                        {on && <span className="tp"><b>{money(r.value)}</b>{plural(r.count, "negócio", "negócios")}</span>}
                        <i className={on ? "gh" : "ht"} style={{ height: h }} />
                        <span className="n">{r.nome}</span>
                      </div>
                    );
                  })}
                </div>
                {ready && k.open.length === 0 && (
                  <div className="lab" style={{ textAlign: "center", marginTop: 8 }}>Nenhum negócio em aberto. <span className="ini-link" onClick={() => go("/pipeline?novo=1")}>+ Novo negócio</span></div>
                )}
              </div>

              {/* ── Leads quentes ─────────────────────────────────── */}
              <div className="g ac">
                <div className="hd"><h3>Leads quentes</h3><span className="rb ic" style={{ width: 32, height: 32 }} role="button" tabIndex={0} title="Abrir pipeline" onClick={() => go("/pipeline")}>↗</span></div>
                <div style={{ display: "flex", alignItems: "flex-end", gap: 8, marginTop: 16 }}>
                  <span style={{ fontSize: 54, fontWeight: 300, lineHeight: 1 }}><CountUp value={heat.hot} /></span>
                  <span style={{ fontSize: 10.5, opacity: 0.8, marginBottom: 6 }}>de {heat.total}<br />{heat.total === 1 ? "lead com nota" : "leads com nota"}</span>
                </div>
                {ready && heat.total === 0 ? (
                  <div className="ini-empty" style={{ marginTop: 22 }}>
                    <b>Sem leads com nota ainda</b>
                    A nota vem da {isAgency ? "Prospecção e da " : ""}Pré-análise.{" "}
                    <span style={{ textDecoration: "underline", cursor: "pointer" }} onClick={() => go(isAgency ? "/prospeccao" : "/auditoria")}>Encontrar leads</span>
                  </div>
                ) : (
                  <div style={{ marginTop: 44 }}>
                    {([["Quente 75+", heat.hot], ["Morno 50 a 74", heat.warm], ["Frio até 49", heat.cold]] as [string, number][]).map(([l, n]) => (
                      <div className="hb" key={l}><span>{l}</span><u><b className="gw" style={{ width: `${heat.total ? (n / heat.total) * 100 : 0}%` }} /></u><span>{n}</span></div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* ── Hoje ──────────────────────────────────────────────── */}
          <div className="g">
            <div className="hd">
              <div>
                <h3 style={{ fontSize: 17 }}>{isSelToday ? "Hoje" : WD[selIdx]}</h3>
                <div className="lab" style={{ fontSize: 10.5 }}>{cap(selDay.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" }))}</div>
              </div>
              <span className="rb ic" role="button" tabIndex={0} title="Nova tarefa" onClick={() => openTasks("nova")}>+</span>
            </div>
            <div className="wk">
              {week.days.map((d, i) => (
                <div key={i} className={`wd${i === selIdx ? " on" : ""}`} role="button" tabIndex={0} onClick={() => setDayIdx(i)} title={sameDay(d.d, today) ? "Hoje" : undefined}>
                  {d.label}<b>{d.d.getDate()}</b><u>{Array.from({ length: Math.min(3, d.n) }).map((_, j) => <i key={j} />)}</u>
                </div>
              ))}
            </div>
            <div>
              {dayPosts.map((p) => {
                const d = parseDate(p.scheduled_at);
                const st = p.status === "published" ? "publicado" : p.status === "failed" ? "com erro" : "agendado";
                return (
                  <div className="tk" key={p.id}>
                    <span className={`te${p.status === "failed" ? " a" : ""}`} style={p.status === "failed" ? { background: "rgba(225,29,72,.12)", color: "#e11d48" } : undefined}><TaskIcon tipo="postagem" /></span>
                    <span style={{ minWidth: 0 }}>{p.resumo || (p.kind === "post" ? "Post agendado" : "Publicação agendada")}
                      <small className={p.status === "failed" ? "l" : ""}>{d ? d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : ""} · {p.perfil} · {st}</small>
                    </span>
                    <span className="jn" role="button" tabIndex={0} onClick={() => go("/agendamento")}>Abrir</span>
                  </div>
                );
              })}
              {dayTasks.map((r) => <TaskRow key={r.id} rec={r} today={today} onToggle={() => toggleTask(r)} />)}
              {ready && dayTasks.length === 0 && dayPosts.length === 0 && (
                <div className="tk" style={{ gridTemplateColumns: "1fr", color: "var(--mut)" }}>
                  <span>Nada marcado para este dia. <span className="ini-link" onClick={() => openTasks("nova")}>+ Criar tarefa</span></span>
                </div>
              )}
            </div>
            <div className="hd" style={{ marginTop: 10, fontSize: 11.5 }}>
              <span><b style={{ fontWeight: 600 }}>Esta semana</b> <span className="lab">{week.total === 0 ? "sem tarefas" : `${week.done} de ${week.total} feitas`}</span></span>
              <span style={{ cursor: "pointer" }} role="button" tabIndex={0} onClick={() => openTasks("todas")}>Todas as tarefas →</span>
            </div>
            <div className="r4">
              {week.rings.map((r) => (
                <div key={r.label}>
                  <b style={{ background: `conic-gradient(var(--acc) ${r.v[1] ? (r.v[0] / r.v[1]) * 360 : 0}deg,var(--track) 0)` }}>
                    <span style={{ display: "grid", placeItems: "center", width: 25, height: 25, borderRadius: 99, background: "var(--pop)" }}>{r.v[0]}/{r.v[1]}</span>
                  </b>
                  {r.label}
                </div>
              ))}
            </div>
            <div className="c3x">
              <div className={buckets.atr > 0 ? "l" : ""} role="button" tabIndex={0} onClick={() => openTasks("atr")}>Atrasadas <b>{buckets.atr}</b></div>
              <div role="button" tabIndex={0} onClick={() => openTasks("hoje")}>Hoje <b>{buckets.hoje}</b></div>
              <div role="button" tabIndex={0} onClick={() => openTasks("vir")}>Por vir <b>{buckets.vir}</b></div>
            </div>
          </div>
        </div>

        <div className="row" style={{ gridTemplateColumns: "1.15fr 1fr 1.05fr" }}>
          {/* ── Mensalidades do mês ─────────────────────────────── */}
          <div className="g">
            <div className="hd">
              <div>
                <h3>Mensalidades do mês</h3>
                <div className="lab" style={{ fontSize: 10.5 }}>{fees.rows.length === 0 ? "Contas a receber com vencimento neste mês" : `A receber neste mês · ${fees.paid} de ${fees.rows.length} pagas`}</div>
              </div>
              <span className="rb ic" style={{ width: 32, height: 32 }} role="button" tabIndex={0} title="Abrir o Financeiro" onClick={() => go("/financeiro")}>+</span>
            </div>
            {ready && fees.rows.length === 0 ? (
              <div className="ini-empty" style={{ marginTop: 14 }}>
                <b>Nenhuma mensalidade neste mês</b>
                Quando um negócio é ganho, a mensalidade entra aqui.{" "}
                <span className="ini-link" onClick={() => go("/financeiro")}>Lançar no Financeiro</span>
              </div>
            ) : (
              <div className="scr">
                {fees.rows.map(({ r, d, st }) => (
                  <div className="ini-mens" key={r.id} style={{ cursor: "pointer" }} onClick={() => go("/financeiro")}>
                    <Logo title={r.data.cliente} photoUrl={logoFor(r.data.cliente)} />
                    <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.data.cliente || "Sem cliente"}
                      <small>{r.data.descricao || "Mensalidade"} · vence {d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}</small>
                    </span>
                    <b style={{ fontWeight: 500 }}>{money(Number(r.data.valor) || 0)}</b>
                    <span className={`cp${st === "atrasado" ? " b" : st === "em aberto" ? " w" : ""}`}>{st}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* ── Acompanhamento ──────────────────────────────────── */}
          <div className="g">
            <div className="hd"><h3>Acompanhamento</h3><Seg value={follow} onChange={setFollow} options={[{ value: "semana", label: "Semana" }, { value: "mes", label: "Mês" }]} /></div>
            <svg viewBox="0 0 220 122" style={{ width: "78%", display: "block", margin: "14px auto 0" }}>
              <path d="M22 112 A88 88 0 0 1 198 112" fill="none" stroke="var(--track)" strokeWidth="26" />
              {fol.total > 0 && fol.done > 0 && (
                <path key={follow} className="dr" style={{ ["--len" as string]: GAUGE, ["--off" as string]: GAUGE * (1 - fol.done / fol.total) }} d="M22 112 A88 88 0 0 1 198 112" fill="none" stroke="url(#gg)" strokeWidth="26" />
              )}
            </svg>
            <div style={{ textAlign: "center", marginTop: -34 }}>
              <span style={{ fontSize: 24 }}><CountUp value={fol.done} /><span style={{ fontSize: 12, color: "var(--mut)" }}>/{fol.total}</span></span>
              <div className="lab" style={{ fontSize: 10.5 }}>{fol.total === 0 ? <>sem tarefas {follow === "semana" ? "nesta semana" : "neste mês"} · <span className="ini-link" onClick={() => openTasks("nova")}>criar</span></> : `tarefas concluídas ${follow === "semana" ? "esta semana" : "este mês"}`}</div>
            </div>
            <div className="s3" style={{ gridTemplateColumns: "1fr 1fr", marginTop: 16 }}>
              <div className="s" style={{ display: "block" }}><span>Negócios ganhos · {fol.days}d</span><b>{fol.won}</b></div>
              <div className="s" style={{ display: "block" }}><span>Em andamento</span><b>{k.open.length}</b></div>
            </div>
          </div>

          {/* ── Melhor oportunidade ─────────────────────────────── */}
          <div className="g dkc">
            <div className="hd">
              <span style={{ fontSize: 11, opacity: 0.75 }}>↗ Melhor oportunidade</span>
              {best ? <Logo title={best.d.data.empresa} photoUrl={logoFor(best.d.data.empresa, best.d.data.locationName)} style={{ background: best.d.data.locationName ? undefined : "#fff" }} /> : null}
            </div>
            {best ? (
              <>
                <div style={{ fontSize: 22, margin: "12px 0 10px" }}>{best.d.data.empresa}</div>
                <div>
                  <span className="dp a">{best.st?.prob ?? 0}% provável</span>
                  {parseDate(best.d.data.fechamento) && <span className="dp">◷ previsto para {parseDate(best.d.data.fechamento)!.toLocaleDateString("pt-BR", { day: "numeric", month: "short" }).replace(".", "")}</span>}
                  {best.d.data.origem ? <span className="dp">{best.d.data.origem}</span> : null}
                  {typeof best.d.data.nota === "number" ? <span className="dp">nota {best.d.data.nota}</span> : null}
                </div>
                <div style={{ marginTop: 6 }}>{best.passed.map((s) => <span className="dc" key={s.id}><i>✓</i>{s.nome}</span>)}</div>
                <div style={{ marginTop: "auto", borderTop: "1px solid rgba(255,255,255,.14)", paddingTop: 12, display: "flex", alignItems: "center", gap: 10 }}>
                  {best.d.data.responsavel ? <span className="lgo" style={{ width: 32, height: 32, background: "#14a394", color: "#fff", border: 0 }}>{initialsOf(best.d.data.responsavel)}</span> : null}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 19 }}>{money(k.val(best.d))} <span style={{ fontSize: 11, opacity: 0.55 }}>por mês</span></div>
                    <div style={{ fontSize: 10.5, opacity: 0.65 }}>{[best.d.data.servico, best.d.data.duracao, best.d.data.responsavel].filter(Boolean).join(" · ")}</div>
                  </div>
                  <span role="button" tabIndex={0} title="Abrir no pipeline" onClick={() => go("/pipeline")} style={{ width: 34, height: 34, borderRadius: 99, background: "#fff", color: "#141b26", display: "grid", placeItems: "center", cursor: "pointer" }}>↗</span>
                </div>
              </>
            ) : (
              <div className="ini-empty" style={{ margin: "auto 0" }}>
                <b>Nenhum negócio em aberto</b>
                O negócio com mais chance de fechar aparece aqui.<br />
                <span className="bw" style={{ marginTop: 10, marginRight: 0 }} role="button" tabIndex={0} onClick={() => go("/pipeline?novo=1")}>+ Novo negócio</span>
              </div>
            )}
          </div>
        </div>

        <Sales deals={deals} stages={stages} receber={receber} meta={meta} today={today} ready={ready} logoFor={logoFor} go={go} showValues={fat.value.valores} />

        {/* ── Atividade ───────────────────────────────────────────── */}
        <div className="ov" id="atividade"><div><h2>Atividade dos perfis</h2><p>O que aconteceu nos perfis do Google nos últimos 30 dias e o que vem a seguir</p></div></div>
        <div className="row" style={{ gridTemplateColumns: "1.25fr 1fr" }}>
          <div className="g">
            <div className="hd">
              <h3 style={{ fontSize: 18 }}>Últimas atualizações</h3>
              <Seg value={actTab} onChange={setActTab} options={[{ value: "all", label: "Tudo" }, { value: "p", label: "Positivas" }, { value: "a", label: "Alertas" }]} />
            </div>
            <div style={{ marginTop: 8 }}>
              {acts.map((a) => (
                <div className="upd" key={a.id} style={{ cursor: "pointer" }} onClick={() => go(a.href)}>
                  <span className="lgo" style={logoFor(a.perfil, a.location_name) ? { backgroundImage: `url(${logoFor(a.perfil, a.location_name)})` } : undefined}>
                    {logoFor(a.perfil, a.location_name) ? null : initialsOf(a.perfil)}
                    <span className={`bj${a.tom === "a" ? " r" : ""}`}><ActIcon type={a.type} tom={a.tom} /></span>
                  </span>
                  <span style={{ minWidth: 0 }}><b style={{ fontWeight: 600 }}>{a.titulo}</b> {a.texto}<small>{timeAgo(a.at, now.getTime())}{a.detalhe ? ` · ${a.detalhe}` : ""}</small></span>
                  <span style={{ color: "var(--mut)" }}>↗</span>
                </div>
              ))}
              {!homeLoading && acts.length === 0 && (
                <div className="ini-empty" style={{ marginTop: 8 }}>
                  {profiles.length === 0 ? (
                    <><b>Nenhum perfil conectado ainda</b>Conecte o Google para ver posts, alterações e análises por aqui.{" "}<span className="ini-link" onClick={() => go("/agendamento")}>Conectar o Google</span></>
                  ) : actTab !== "all" && home.activity.length > 0 ? (
                    <><b>Nada neste filtro</b>Veja todas as atualizações em “Tudo”.</>
                  ) : (
                    <><b>Sem atividade nos últimos 30 dias</b>Posts publicados, alterações detectadas pela Proteção e análises aparecem aqui.{" "}<span className="ini-link" onClick={() => go("/checklist")}>Rodar uma Análise Completa</span></>
                  )}
                </div>
              )}
            </div>
          </div>
          <div className="g">
            <div className="hd"><h3 style={{ fontSize: 18 }}>Próximos posts</h3><span className="rb ic" role="button" tabIndex={0} title="Agendar post" onClick={() => go("/agendamento")}>+</span></div>
            <div style={{ marginTop: 8 }}>
              {nextPosts.map((p) => {
                const d = parseDate(p.scheduled_at)!;
                const diff = Math.round((startOfDay(d).getTime() - today.getTime()) / 86400000);
                return (
                  <div className="upd" key={p.id} style={{ gridTemplateColumns: "32px 1fr auto", cursor: "pointer" }} onClick={() => go("/agendamento")}>
                    <Logo title={p.perfil} photoUrl={logoFor(p.perfil, p.location_name)} />
                    <span style={{ minWidth: 0 }}>{p.perfil}<small style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{p.resumo || "Publicação agendada"}</small></span>
                    <span className={`cp${diff === 0 ? "" : " w"}`} style={diff === 0 ? undefined : { background: "var(--sub)", color: "var(--ink)" }}>{diff === 0 ? "hoje" : diff === 1 ? "amanhã" : `em ${diff}d`} · {d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</span>
                  </div>
                );
              })}
              {!homeLoading && nextPosts.length === 0 && (
                <div className="ini-empty" style={{ marginTop: 8 }}>
                  <b>Nenhum post agendado</b>
                  Deixe a semana pronta em poucos minutos.{" "}
                  <span className="ini-link" onClick={() => go("/agendamento")}>Agendar post</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ── Janelas ─────────────────────────────────────────────── */}
      <TasksModal
        open={tkOpen} onClose={() => setTkOpen(false)} tab={tkTab} setTab={setTkTab} tasks={tasks} today={today}
        defaultDay={ymd(selDay < today ? today : selDay)} clientes={clientes}
        onToggle={toggleTask} onCreate={(t) => tasksQ.create(t)} onUpdate={(id, t) => tasksQ.update(id, t)} onRemove={(id) => tasksQ.remove(id)}
      />
      <Modal open={fatOpen} onClose={() => setFatOpen(false)} title="Personalizar este bloco" sub="Escolha o que o cartão de faturamento mostra. Os valores vêm do Financeiro e do Pipeline.">
        <div className="tg"><span>Mostrar valores em reais<small>Desligue para esconder quando estiver com a tela compartilhada</small></span><Switch label="Mostrar valores em reais" on={fat.value.valores} onChange={(v) => void fat.set({ valores: v })} /></div>
        <div className="tg">
          <span>Meta mensal<small>{metaMsg || "A mesma meta usada no Financeiro"}</small></span>
          <span style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <span style={{ fontSize: 12, color: "var(--mut)" }}>R$</span>
            <input className="in" style={{ margin: 0, width: 110 }} inputMode="numeric" aria-label="Meta mensal em reais" value={metaDraft} placeholder="0" onChange={(e) => { setMetaDraft(e.target.value.replace(/[^\d.,]/g, "")); setMetaMsg(""); }} onKeyDown={(e) => { if (e.key === "Enter") void saveMeta(); }} />
            <button className="bd" onClick={() => void saveMeta()}>Salvar</button>
          </span>
        </div>
        <div className="tg"><span>Período</span><Seg value={fat.value.periodo} onChange={(v) => void fat.set({ periodo: v })} options={[{ value: "30d", label: "30 dias" }, { value: "mes", label: "Mês atual" }, { value: "tri", label: "Trimestre" }]} /></div>
        <div className="tg"><span>Mostrar previsão de receita</span><Switch label="Mostrar previsão de receita" on={fat.value.previsao} onChange={(v) => void fat.set({ previsao: v })} /></div>
        <div className="tg"><span>Mostrar taxa de conversão</span><Switch label="Mostrar taxa de conversão" on={fat.value.conversao} onChange={(v) => void fat.set({ conversao: v })} /></div>
      </Modal>
    </IntroCtx.Provider>
  );
}
