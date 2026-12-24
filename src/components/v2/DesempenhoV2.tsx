"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import MetricChart from "@/components/MetricChart";
import ProfileStrengthCard from "@/components/ProfileStrengthCard";
import { buildInsights, fmtK, type Kpi, type Report, type EngMetric } from "@/components/DesempenhoDashboard";
import { useActiveProfile, initActiveProfile, setActiveProfile } from "@/lib/profileStore";
import { Icon, Logo, Modal, PageHead, Seg, num } from "./ui";
import { useProfilesV2 } from "./profiles";
import "./desempenho.css";

/* ------------------------------------------------------------------ tipos */

type Loc = { location_name: string; title: string | null };
type Mode = "30" | "90" | "180" | "365" | "custom";

/** O que /api/google/performance devolve além do que o painel antigo já tipava. */
interface Rep extends Report {
  daily?: {
    labels: string[];
    viewsTotal: number[];
    actTotal: number[];
    actWebsite: number[];
    actCalls: number[];
    actRoutes: number[];
  };
  sources: { key?: string; label: string; value: number }[];
}

interface OvProfile {
  location_name: string;
  title: string | null;
  photoUrl: string | null;
  score: number | null;
  bom: number;
  razoavel: number;
  fraco: number;
  analyzed_at: string | null;
}
interface OvPost { id: string; location_name: string; kind: string; topic: string; summary: string; scheduled_at: string; published_at: string | null; error?: string }
interface OvRank { location_name: string; keyword: string; grid_size: number; avg_rank: number | null; top3_pct: number | null; top10_pct: number | null; created_at: string }
interface OvProt { location_name: string; enabled: boolean; auto_revert: boolean; last_checked: string | null; changes: { at: string; reverted: boolean; manual: boolean; fields: string[] }[] }
interface Overview {
  profiles: OvProfile[];
  scores: { location_name: string; score: number; analyzed_at: string }[];
  posts: { upcoming: OvPost[]; recent: OvPost[]; failed: OvPost[]; published: Record<string, { count: number; last: string | null; dates: string[] }> };
  ranking: OvRank[];
  protection: OvProt[];
}
interface Dist { total: number; average: number; sampled: number; counts: { stars: number; count: number }[]; unanswered?: number }
interface Ai { praises: string[]; complaints: string[]; summary: string }

/* ------------------------------------------------------------- utilidades */

const MAX_ALL = 40; // teto de perfis somados no modo "Todos"
const TTL = 10 * 60 * 1000;
const REP_CACHE = new Map<string, { at: number; data: Rep }>();

async function fetchRep(loc: string, qs: string): Promise<Rep> {
  const key = `${loc}|${qs}`;
  const hit = REP_CACHE.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.data;
  const res = await fetch(`/api/google/performance?location=${encodeURIComponent(loc)}&${qs}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "falha");
  REP_CACHE.set(key, { at: Date.now(), data });
  return data as Rep;
}

function pct(cur: number, prev: number): number | null {
  if (prev === 0) return cur === 0 ? 0 : null;
  return Math.round(((cur - prev) / prev) * 1000) / 10;
}
/** Base do ano anterior a partir do valor e da variação (para somar perfis). */
function yoyBase(value: number, change: number | null | undefined): number | null {
  if (change == null || change <= -100) return null;
  return value / (1 + change / 100);
}
function sumArr(list: (number[] | undefined)[]): number[] {
  const n = Math.max(0, ...list.map((a) => a?.length ?? 0));
  return Array.from({ length: n }, (_, i) => list.reduce((s, a) => s + (a?.[i] ?? 0), 0));
}

/** Soma os relatórios de vários perfis num só (modo "Todos"). */
function aggregate(reps: Rep[]): Rep | null {
  if (reps.length === 0) return null;
  if (reps.length === 1) return reps[0];
  const base = reps.reduce((a, b) => (b.series.length > a.series.length ? b : a));
  const kpi = (pick: (r: Rep) => Kpi | undefined): Kpi => {
    const cur = reps.reduce((s, r) => s + (pick(r)?.current ?? 0), 0);
    const prev = reps.reduce((s, r) => s + (pick(r)?.previous ?? 0), 0);
    let yCur = 0, yPrev = 0, has = false;
    for (const r of reps) {
      const k = pick(r);
      const b = k ? yoyBase(k.current, k.changeYoY) : null;
      if (k && b != null) { yCur += k.current; yPrev += b; has = true; }
    }
    return { current: cur, previous: prev, change: pct(cur, prev), changeYoY: has ? pct(yCur, yPrev) : null };
  };
  const eng = (pick: (r: Rep) => EngMetric | undefined, key: string, label: string): EngMetric => {
    const value = reps.reduce((s, r) => s + (pick(r)?.value ?? 0), 0);
    let yCur = 0, yPrev = 0, has = false;
    for (const r of reps) {
      const m = pick(r);
      const b = m ? yoyBase(m.value, m.changeYoY) : null;
      if (m && b != null) { yCur += m.value; yPrev += b; has = true; }
    }
    return { key, label, value, changeYoY: has ? pct(yCur, yPrev) : null, series: sumArr(reps.map((r) => pick(r)?.series)) };
  };
  const dayMap = new Map<string, number>();
  for (const r of reps) for (const p of r.series) dayMap.set(p.date, (dayMap.get(p.date) ?? 0) + p.value);
  const srcMap = new Map<string, { key?: string; label: string; value: number }>();
  for (const r of reps) for (const s of r.sources ?? []) {
    const k = s.key ?? s.label;
    const e = srcMap.get(k);
    if (e) e.value += s.value; else srcMap.set(k, { ...s });
  }
  const kwMap = new Map<string, { keyword: string; value: number; approx: boolean }>();
  for (const r of reps) for (const k of r.keywords ?? []) {
    const e = kwMap.get(k.keyword);
    if (e) { e.value += k.value; e.approx = e.approx && k.approx; } else kwMap.set(k.keyword, { ...k });
  }
  const sTotal = reps.reduce((s, r) => s + (r.searches?.total ?? 0), 0);
  let sCur = 0, sPrev = 0, sHas = false;
  for (const r of reps) {
    const b = r.searches ? yoyBase(r.searches.total, r.searches.changeYoY) : null;
    if (r.searches && b != null) { sCur += r.searches.total; sPrev += b; sHas = true; }
  }
  const revs = reps.map((r) => r.reviews).filter((r): r is NonNullable<Rep["reviews"]> => !!r);
  const revTotal = revs.reduce((s, r) => s + r.total, 0);
  const days = revs.map((r) => r.daysSinceLast).filter((d): d is number => d != null);
  const engBase = base.engagement;
  const withDaily = reps.filter((r) => r.daily);
  return {
    periodDays: base.periodDays,
    range: base.range,
    kpis: {
      impressions: kpi((r) => r.kpis.impressions),
      interactions: kpi((r) => r.kpis.interactions),
      website: kpi((r) => r.kpis.website),
      calls: kpi((r) => r.kpis.calls),
      directions: kpi((r) => r.kpis.directions),
      conversations: kpi((r) => r.kpis.conversations),
    },
    engagement: engBase
      ? {
          monthLabels: engBase.monthLabels,
          all: eng((r) => r.engagement?.all, engBase.all.key, engBase.all.label),
          metrics: engBase.metrics.map((m) => eng((r) => r.engagement?.metrics.find((x) => x.key === m.key), m.key, m.label)),
        }
      : undefined,
    series: [...dayMap.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([date, value]) => ({ date, value })),
    daily: withDaily.length
      ? {
          labels: base.daily?.labels ?? [],
          viewsTotal: sumArr(withDaily.map((r) => r.daily?.viewsTotal)),
          actTotal: sumArr(withDaily.map((r) => r.daily?.actTotal)),
          actWebsite: sumArr(withDaily.map((r) => r.daily?.actWebsite)),
          actCalls: sumArr(withDaily.map((r) => r.daily?.actCalls)),
          actRoutes: sumArr(withDaily.map((r) => r.daily?.actRoutes)),
        }
      : undefined,
    sources: [...srcMap.values()],
    keywords: [...kwMap.values()].sort((a, b) => b.value - a.value).slice(0, 20),
    searches: { total: sTotal, changeYoY: sHas ? pct(sCur, sPrev) : null },
    reviews: revs.length
      ? {
          total: revTotal,
          average: revTotal ? revs.reduce((s, r) => s + r.average * r.total, 0) / revTotal : 0,
          newThisWeek: revs.reduce((s, r) => s + r.newThisWeek, 0),
          daysSinceLast: days.length ? Math.min(...days) : null,
          latest: [],
        }
      : null,
    reviewLink: null,
  };
}

function fmtDate(iso: string) {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}
function dec(n: number, d = 1) {
  return n.toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d });
}
function ago(iso: string | null | undefined): string {
  if (!iso) return "";
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return "";
  const min = Math.floor((Date.now() - t) / 60000);
  if (min < 5) return "agora há pouco";
  if (min < 60) return `há ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `há ${h} hora${h === 1 ? "" : "s"}`;
  const d = Math.floor(h / 24);
  if (d === 1) return "ontem";
  if (d < 31) return `há ${d} dias`;
  return new Date(iso).toLocaleDateString("pt-BR");
}
function dayStart(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}
function inDays(iso: string): string {
  const diff = Math.round((dayStart(new Date(iso)) - dayStart(new Date())) / 86400000);
  if (diff <= 0) return "hoje";
  if (diff === 1) return "amanhã";
  return `em ${diff}d`;
}
function smooth(p: [number, number][]): string {
  if (p.length === 0) return "";
  let d = `M${p[0][0]} ${p[0][1]}`;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i], b = p[i + 1], m = (a[0] + b[0]) / 2;
    d += ` C${m} ${a[1]} ${m} ${b[1]} ${b[0]} ${b[1]}`;
  }
  return d;
}
/** Reduz uma série diária a no máximo `n` pontos (soma por faixa). */
function bucket(v: number[] | undefined, n = 12): number[] {
  if (!v || v.length === 0) return [];
  if (v.length <= n) return v;
  const size = v.length / n;
  return Array.from({ length: n }, (_, i) => v.slice(Math.floor(i * size), Math.floor((i + 1) * size)).reduce((s, x) => s + x, 0));
}
const scoreCls = (v: number) => (v >= 75 ? "" : v >= 50 ? "w" : "b");
const scoreBg = (v: number) => (v >= 75 ? "linear-gradient(90deg,#0b5d57,#14a394)" : v >= 50 ? "#d97706" : "#e11d48");
const KW_COLORS = ["#0f766e", "#2563eb", "#16a34a", "#7c3aed", "#d97706"];
const TOPIC: Record<string, string> = { STANDARD: "Post", EVENT: "Evento", OFFER: "Oferta" };
const ENG_SHORT: Record<string, string> = { all: "Todas", calls: "Ligações", bookings: "Reservas", directions: "Rotas", website: "Cliques no site", menu: "Cardápio", messages: "Conversas", orders: "Pedidos" };

/* ---------------------------------------------------------- peças pequenas */

function Chg({ v, suffix }: { v: number | null | undefined; suffix?: string }) {
  if (v === undefined) return null;
  if (v === null) return <span className="cp w">novo</span>;
  return (
    <span className={`cp ${v < 0 ? "b" : v === 0 ? "w" : ""}`}>
      {v > 0 ? "↑ " : v < 0 ? "↓ " : ""}
      {dec(Math.abs(v), Number.isInteger(v) ? 0 : 1)}%{suffix ? ` ${suffix}` : ""}
    </span>
  );
}

function Spark({ values, white }: { values: number[]; white?: boolean }) {
  if (values.length < 2) return <svg viewBox="0 -6 246 62" preserveAspectRatio="none" height="52" />;
  const max = Math.max(1, ...values);
  const p = values.map((y, i) => [i * (240 / (values.length - 1)), 46 - (y / max) * 38] as [number, number]);
  const d = smooth(p);
  const c = white ? "#fff" : "var(--acc)";
  const last = p[p.length - 1];
  return (
    <svg viewBox="0 -6 246 62" preserveAspectRatio="none" height="52">
      <path d={`${d} L240 56 L0 56Z`} fill={white ? "rgba(255,255,255,.12)" : "var(--acc)"} fillOpacity={white ? 1 : 0.1} />
      <path d={d} fill="none" stroke={c} strokeWidth="1.8" vectorEffect="non-scaling-stroke" />
      <circle cx={last[0]} cy={last[1]} r="3.5" fill={c} />
    </svg>
  );
}

function Arrow({ size = 13 }: { size?: number }) {
  return <Icon name="arrow" size={size} />;
}

/** Filtro de cliente: mesma seleção do seletor do topo + "Todos". */
function ClientFilter({ locations, value, all, onPick, allowAll, alignLeft }: { locations: Loc[]; value: string; all: boolean; onPick: (loc: string | null) => void; allowAll: boolean; alignLeft?: boolean }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const ref = useRef<HTMLSpanElement>(null);
  const { profiles } = useProfilesV2();
  const photo = (ln: string) => profiles.find((p) => p.location_name === ln)?.photoUrl ?? null;
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [open]);
  const cur = locations.find((l) => l.location_name === value);
  const list = locations.filter((l) => (l.title ?? l.location_name).toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <span ref={ref} className={`dd ${alignLeft ? "dsp-pop-l" : ""}`} style={alignLeft ? { marginLeft: 10, verticalAlign: "middle", fontWeight: 400, letterSpacing: 0, padding: "5px 12px 5px 6px" } : undefined} onClick={() => setOpen((v) => !v)} role="button" aria-haspopup="listbox">
      {alignLeft && (all ? <span className="lgo" style={{ background: "var(--dark)", color: "#fff", width: 22, height: 22 }}>∑</span> : <Logo title={cur?.title} photoUrl={photo(value)} size={22} />)}
      <span className="dsp-ell" style={{ maxWidth: 180 }}>{all ? "Todos" : cur?.title ?? "Perfil"}</span>
      <svg className="chv" viewBox="0 0 12 12"><path d="M2.5 4.5L6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
      <div className={`pop ${open ? "sh" : ""}`} onClick={(e) => e.stopPropagation()}>
        {locations.length > 6 && <input placeholder="Buscar cliente…" value={q} onChange={(e) => setQ(e.target.value)} />}
        <div className="dsp-list">
          {allowAll && !q.trim() && (
            <div className="pi" onClick={() => { onPick(null); setOpen(false); }}>
              <span className="lgo" style={{ background: "var(--dark)", color: "#fff" }}>∑</span>
              Todos
            </div>
          )}
          {list.map((l) => (
            <div key={l.location_name} className="pi" onClick={() => { onPick(l.location_name); setOpen(false); }}>
              <Logo title={l.title} photoUrl={photo(l.location_name)} />
              <span className="dsp-ell">{l.title ?? l.location_name}</span>
            </div>
          ))}
          {list.length === 0 && <div className="lab" style={{ padding: 8 }}>Nenhum cliente encontrado.</div>}
        </div>
      </div>
    </span>
  );
}

/* ====================================================== componente principal */

export default function DesempenhoV2({ locations, isAgency = false }: { locations: Loc[]; isAgency?: boolean }) {
  const active = useActiveProfile();
  const location = active ?? locations[0]?.location_name ?? "";
  const titleOf = useCallback((ln: string) => locations.find((l) => l.location_name === ln)?.title ?? "Perfil", [locations]);
  const activeTitle = locations.find((l) => l.location_name === location)?.title ?? "seu perfil";
  const { profiles } = useProfilesV2();
  const photoOf = useCallback((ln: string) => profiles.find((p) => p.location_name === ln)?.photoUrl ?? null, [profiles]);

  // ---- período (mesma lógica do painel atual, com 6M e 12M a mais)
  const [mode, setMode] = useState<Mode>("30");
  const now = new Date();
  const defEnd = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const sixAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);
  const defStart = `${sixAgo.getFullYear()}-${String(sixAgo.getMonth() + 1).padStart(2, "0")}`;
  const [customStart, setCustomStart] = useState(defStart);
  const [customEnd, setCustomEnd] = useState(defEnd);
  const [appliedRange, setAppliedRange] = useState<{ start: string; end: string } | null>(null);
  const [customOpen, setCustomOpen] = useState(false);
  const customRef = useRef<HTMLSpanElement>(null);

  // ---- "Todos" (soma da carteira). Trocar o perfil no topo volta para um só.
  const [all, setAll] = useState(false);
  const lastActive = useRef(active);
  useEffect(() => {
    if (lastActive.current !== active) {
      lastActive.current = active;
      setAll(false);
    }
  }, [active]);
  const pick = useCallback((loc: string | null) => {
    if (loc === null) setAll(true);
    else {
      setActiveProfile(loc);
      setAll(false);
    }
  }, []);

  useEffect(() => {
    if (locations[0]) initActiveProfile(locations[0].location_name);
  }, [locations]);

  useEffect(() => {
    if (!customOpen) return;
    const h = (e: MouseEvent) => { if (customRef.current && !customRef.current.contains(e.target as Node)) setCustomOpen(false); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [customOpen]);

  const qs = mode === "custom" && appliedRange ? `start=${appliedRange.start}&end=${appliedRange.end}` : `period=${mode === "365" ? 365 : mode === "180" ? 180 : mode === "90" ? 90 : 30}`;

  // ---- relatórios por perfil (1 no modo normal; vários no modo "Todos")
  const targets = useMemo(() => {
    if (!location) return [] as string[];
    if (!all) return [location];
    return [location, ...locations.map((l) => l.location_name).filter((n) => n !== location)].slice(0, MAX_ALL);
  }, [all, location, locations]);
  const targetsKey = targets.join("|");
  const [store, setStore] = useState<{ qs: string; map: Record<string, Rep>; err: Record<string, string> }>({ qs: "", map: {}, err: {} });

  useEffect(() => {
    if (targets.length === 0) return;
    let alive = true;
    setStore((s) => (s.qs === qs ? { ...s, err: {} } : { qs, map: {}, err: {} }));
    const queue = [...targets];
    const worker = async () => {
      while (alive && queue.length) {
        const loc = queue.shift() as string;
        try {
          const data = await fetchRep(loc, qs);
          if (alive) setStore((s) => (s.qs === qs ? { ...s, map: { ...s.map, [loc]: data } } : s));
        } catch (e) {
          const msg = e instanceof Error ? e.message : "erro";
          if (alive) setStore((s) => (s.qs === qs ? { ...s, err: { ...s.err, [loc]: msg } } : s));
        }
      }
    };
    Promise.all(Array.from({ length: Math.min(3, queue.length) }, worker));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetsKey, qs]);

  const fresh = store.qs === qs;
  const focus: Rep | null = fresh ? store.map[location] ?? null : null;
  const loaded = fresh ? targets.filter((t) => store.map[t]).length : 0;
  const failed = fresh ? targets.filter((t) => store.err[t]).length : 0;
  const loading = targets.length > 0 && loaded + failed < targets.length;
  const report: Rep | null = useMemo(() => {
    if (!fresh) return null;
    if (!all) return store.map[location] ?? null;
    return aggregate(targets.map((t) => store.map[t]).filter((r): r is Rep => !!r));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, all, location, targetsKey, fresh]);
  const error = !loading && !report && failed > 0 ? `Não foi possível carregar: ${store.err[location] ?? Object.values(store.err)[0] ?? "erro"}` : "";

  function applyCustom() {
    const [sy, sm] = customStart.split("-").map(Number);
    const [ey, em] = customEnd.split("-").map(Number);
    if (!sy || !sm || !ey || !em) return;
    const start = `${sy}-${String(sm).padStart(2, "0")}-01`;
    const lastDay = new Date(Date.UTC(ey, em, 0)).getUTCDate();
    const end = `${ey}-${String(em).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
    setAppliedRange({ start, end });
    setMode("custom");
    setCustomOpen(false);
  }

  // ---- visão da carteira (só Supabase)
  const [ov, setOv] = useState<Overview | null>(null);
  const [ovLoading, setOvLoading] = useState(true);
  useEffect(() => {
    let ok = true;
    fetch("/api/v2/overview")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: (Partial<Overview> & { ok?: boolean }) | null) => {
        if (!ok || !d?.ok) return;
        setOv({
          profiles: d.profiles ?? [],
          scores: d.scores ?? [],
          posts: { upcoming: d.posts?.upcoming ?? [], recent: d.posts?.recent ?? [], failed: d.posts?.failed ?? [], published: d.posts?.published ?? {} },
          ranking: d.ranking ?? [],
          protection: d.protection ?? [],
        });
      })
      .catch(() => {})
      .finally(() => { if (ok) setOvLoading(false); });
    return () => { ok = false; };
  }, []);

  // ---- distribuição por estrela (perfil em foco) — mesmo cache de sessão do painel atual
  const [dist, setDist] = useState<Dist | null>(null);
  const [loadingDist, setLoadingDist] = useState(true);
  useEffect(() => {
    setDist(null);
    if (!location) { setLoadingDist(false); return; }
    try {
      const cached = sessionStorage.getItem(`gmn_revdist_v3_${location}`);
      if (cached) { setDist(JSON.parse(cached)); setLoadingDist(false); return; }
    } catch { /* ignora */ }
    let ok = true;
    setLoadingDist(true);
    fetch(`/api/google/review-breakdown?location=${encodeURIComponent(location)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => {
        if (!ok || !d?.ok) return;
        setDist(d);
        try { sessionStorage.setItem(`gmn_revdist_v3_${location}`, JSON.stringify(d)); } catch { /* ignora */ }
      })
      .catch(() => {})
      .finally(() => { if (ok) setLoadingDist(false); });
    return () => { ok = false; };
  }, [location]);

  // ---- resumo com IA das avaliações: só quando o card aparece na tela (como a aba do painel atual)
  const [ai, setAi] = useState<Ai | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);
  const [aiSeen, setAiSeen] = useState(false);
  const aiRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = aiRef.current;
    if (!el || aiSeen) return;
    if (typeof IntersectionObserver === "undefined") { setAiSeen(true); return; }
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) setAiSeen(true); }, { rootMargin: "120px" });
    io.observe(el);
    return () => io.disconnect();
  });
  useEffect(() => {
    setAi(null);
    if (!location || !aiSeen) return;
    try {
      const cached = sessionStorage.getItem(`gmn_revai_v2_${location}`);
      if (cached) { setAi(JSON.parse(cached)); setLoadingAi(false); return; }
    } catch { /* ignora */ }
    let ok = true;
    setLoadingAi(true);
    fetch(`/api/google/review-ai?location=${encodeURIComponent(location)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => {
        if (!ok || !d?.ok) return;
        const val: Ai = { praises: d.praises ?? [], complaints: d.complaints ?? [], summary: d.summary ?? "" };
        setAi(val);
        try { sessionStorage.setItem(`gmn_revai_v2_${location}`, JSON.stringify(val)); } catch { /* ignora */ }
      })
      .catch(() => {})
      .finally(() => { if (ok) setLoadingAi(false); });
    return () => { ok = false; };
  }, [location, aiSeen]);

  // ---- QR do link de avaliação (perfil em foco)
  const reviewLink = !all ? focus?.reviewLink ?? null : null;
  const [qr, setQr] = useState("");
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    setQr("");
    if (!reviewLink) return;
    QRCode.toDataURL(reviewLink, { width: 256, margin: 1 }).then(setQr).catch(() => setQr(""));
  }, [reviewLink]);

  const [cmpOpen, setCmpOpen] = useState(false);
  const [actTab, setActTab] = useState<"all" | "p" | "a">("all");
  const [engSel, setEngSel] = useState("all");

  /* ------------------------------------------------------------ derivados */

  const insights = report ? buildInsights(report) : [];
  const periodLabel = mode === "365" ? "Últimos 12 meses" : mode === "180" ? "Últimos 6 meses" : mode === "90" ? "Últimos 3 meses" : mode === "custom" ? "Período escolhido" : "Últimos 30 dias";
  const who = all ? (targets.length < locations.length ? `${targets.length} de ${locations.length} clientes` : "todos os clientes") : activeTitle;

  // Saúde dos perfis
  const saude = useMemo(() => {
    const list = ov?.profiles ?? [];
    return [...list].sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
  }, [ov]);
  const scored = saude.filter((p) => p.score !== null);
  const avgScore = scored.length ? Math.round(scored.reduce((s, p) => s + (p.score ?? 0), 0) / scored.length) : null;

  // Melhor posição no mapa (última análise de cada perfil)
  const bestRank = useMemo(() => {
    const runs = ov?.ranking ?? [];
    const latest = new Map<string, OvRank>();
    for (const r of runs) if (!latest.has(r.location_name)) latest.set(r.location_name, r);
    let best: OvRank | null = null;
    for (const r of latest.values()) if (r.avg_rank != null && (best === null || r.avg_rank < (best.avg_rank ?? 99))) best = r;
    if (!best) return null;
    const b = best;
    const prev = runs.find((r) => r.location_name === b.location_name && r.keyword === b.keyword && r.created_at < b.created_at && r.avg_rank != null);
    return { run: b, delta: prev?.avg_rank != null && b.avg_rank != null ? prev.avg_rank - b.avg_rank : null };
  }, [ov]);

  // Histórico de ranking e de nota do perfil em foco
  const rankHist = useMemo(() => {
    const runs = (ov?.ranking ?? []).filter((r) => r.location_name === location && r.avg_rank != null);
    if (runs.length === 0) return null;
    const kw = runs[0].keyword;
    return { keyword: kw, runs: runs.filter((r) => r.keyword === kw).slice(0, 12).reverse() };
  }, [ov, location]);
  const scoreHist = useMemo(() => (ov?.scores ?? []).filter((s) => s.location_name === location).slice(0, 12).reverse(), [ov, location]);

  // Atividade recente
  const acts = useMemo(() => {
    const out: { key: string; loc: string; icon: string; red?: boolean; cat: "" | "p" | "a"; at: string; href: string; body: ReactNode }[] = [];
    if (ov) {
      for (const p of ov.posts.recent) {
        out.push({ key: `pp${p.id}`, loc: p.location_name, icon: "cal", cat: "", at: p.published_at ?? p.scheduled_at, href: "/agendamento", body: <><b>{p.kind === "photo" ? "Foto publicada" : "Post publicado"}</b> em {titleOf(p.location_name)}{p.summary ? ` · ${p.summary}` : ""}</> });
      }
      for (const p of ov.posts.failed) {
        out.push({ key: `pf${p.id}`, loc: p.location_name, icon: "x", red: true, cat: "a", at: p.scheduled_at, href: "/agendamento", body: <><b>Falha ao publicar</b> em {titleOf(p.location_name)}{p.summary ? ` · ${p.summary}` : ""}</> });
      }
      for (const pr of ov.protection) {
        pr.changes.forEach((c, i) => {
          if (!c.at) return;
          const what = c.fields.length ? c.fields.join(", ").toLowerCase() : "dados do perfil";
          out.push({
            key: `pt${pr.location_name}${i}`, loc: pr.location_name, icon: "shield", red: !c.reverted, cat: "a", at: c.at, href: "/protecao",
            body: c.reverted ? <><b>Proteção</b> reverteu {what} de {titleOf(pr.location_name)}{c.manual ? " (manual)" : ""}</> : <><b>Alteração detectada</b> em {titleOf(pr.location_name)}: {what}</>,
          });
        });
      }
      const byLoc = new Map<string, { score: number; analyzed_at: string }[]>();
      for (const s of ov.scores) {
        const a = byLoc.get(s.location_name) ?? [];
        a.push(s);
        byLoc.set(s.location_name, a);
      }
      for (const [ln, arr] of byLoc) {
        const [cur, prev] = arr; // mais recente primeiro
        if (!cur) continue;
        if (prev && prev.score !== cur.score) {
          const up = cur.score > prev.score;
          out.push({ key: `sc${ln}`, loc: ln, icon: "chart", red: !up, cat: up ? "p" : "a", at: cur.analyzed_at, href: "/auditoria", body: <><b>{titleOf(ln)}</b> {up ? "subiu" : "caiu"} de {prev.score} para {cur.score} na nota do perfil</> });
        } else {
          out.push({ key: `sc${ln}`, loc: ln, icon: "check", cat: "", at: cur.analyzed_at, href: "/auditoria", body: <><b>Análise completa</b> de {titleOf(ln)}: nota {cur.score}</> });
        }
      }
      const seen = new Set<string>();
      for (const r of ov.ranking) {
        if (seen.has(r.location_name) || r.avg_rank == null) continue;
        seen.add(r.location_name);
        out.push({ key: `rk${r.location_name}`, loc: r.location_name, icon: "pin", cat: r.avg_rank <= 3 ? "p" : "", at: r.created_at, href: "/ranking", body: <><b>{titleOf(r.location_name)}</b> ficou na posição média {dec(r.avg_rank)} em “{r.keyword}”</> });
      }
    }
    for (const [i, rv] of (focus?.reviews?.latest ?? []).entries()) {
      const txt = rv.comment ? `: “${rv.comment.length > 70 ? `${rv.comment.slice(0, 69)}…` : rv.comment}”` : "";
      out.push({ key: `rv${i}`, loc: location, icon: "star", red: rv.stars <= 3, cat: rv.stars >= 4 ? "p" : "a", at: rv.createTime, href: "/avaliacoes", body: <><b>{rv.author || "Cliente"}</b> avaliou {activeTitle} com {rv.stars} estrela{rv.stars === 1 ? "" : "s"}{txt}</> });
    }
    return out.filter((a) => a.at).sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 30);
  }, [ov, focus, location, activeTitle, titleOf]);
  const actsShown = acts.filter((a) => actTab === "all" || a.cat === actTab).slice(0, 12);
  const attention = acts.filter((a) => a.cat === "a").length;

  // Oportunidades e alertas
  const alerts = useMemo(() => {
    const out: { icon: string; red?: boolean; title: string; sub: string }[] = [];
    if (ov) {
      const pend = ov.protection.reduce((s, p) => s + (p.changes[0] && !p.changes[0].reverted ? 1 : 0), 0);
      if (pend > 0) out.push({ icon: "shield", red: true, title: `${pend} perfil${pend === 1 ? "" : "s"} com alteração não revertida`, sub: "Veja em Proteção do perfil" });
      if (ov.posts.failed.length > 0) out.push({ icon: "cal", red: true, title: `${ov.posts.failed.length} postagem${ov.posts.failed.length === 1 ? "" : "ns"} com falha ao publicar`, sub: "Abra o Agendamento para tentar de novo" });
      const weak = ov.profiles.filter((p) => p.score !== null && p.score < 50);
      if (weak.length > 0) out.push({ icon: "chart", red: true, title: `${weak.length} perfil${weak.length === 1 ? "" : "s"} com nota abaixo de 50`, sub: weak.slice(0, 3).map((p) => p.title ?? "Perfil").join(", ") });
      const stale = ov.profiles.filter((p) => {
        const last = ov.posts.published[p.location_name]?.last;
        return !!last && Date.now() - new Date(last).getTime() > 30 * 86400000;
      });
      if (stale.length > 0) out.push({ icon: "cal", title: `${stale.length} perfil${stale.length === 1 ? "" : "s"} há mais de 30 dias sem post pelo sistema`, sub: stale.slice(0, 3).map((p) => p.title ?? "Perfil").join(", ") });
      const none = ov.profiles.filter((p) => p.score === null);
      if (none.length > 0) out.push({ icon: "scan", title: `${none.length} perfil${none.length === 1 ? "" : "s"} ainda sem Análise Completa`, sub: none.slice(0, 3).map((p) => p.title ?? "Perfil").join(", ") });
    }
    if (dist && (dist.unanswered ?? 0) > 0) out.push({ icon: "star", red: true, title: `${num(dist.unanswered ?? 0)} avaliaç${dist.unanswered === 1 ? "ão" : "ões"} sem resposta`, sub: activeTitle });
    for (const t of insights) out.push({ icon: "chart", title: t, sub: all ? "Carteira" : activeTitle });
    return out.slice(0, 7);
  }, [ov, dist, insights, all, activeTitle]);

  // Efeito dos posts (perfil em foco)
  const postEffect = useMemo(() => {
    const series = focus?.series ?? [];
    const dates = new Set((ov?.posts.published[location]?.dates ?? []).map((d) => d.slice(0, 10)));
    const marks = series.filter((p) => dates.has(p.date)).map((p) => p.date);
    if (marks.length === 0 || series.length < 7) return { marks, lift: null as number | null };
    const idx = new Set<number>();
    series.forEach((p, i) => { if (dates.has(p.date)) { idx.add(i + 1); idx.add(i + 2); } });
    let a = 0, an = 0, b = 0, bn = 0;
    series.forEach((p, i) => { if (idx.has(i)) { a += p.value; an++; } else { b += p.value; bn++; } });
    if (!an || !bn || b === 0) return { marks, lift: null };
    return { marks, lift: Math.round((a / an / (b / bn) - 1) * 100) };
  }, [focus, ov, location]);

  // Empresas em destaque (modo "Todos")
  const ranking = useMemo(() => {
    if (!all || !fresh) return [];
    return targets
      .map((t) => ({ loc: t, rep: store.map[t] }))
      .filter((x): x is { loc: string; rep: Rep } => !!x.rep)
      .map((x) => ({ loc: x.loc, views: x.rep.kpis.impressions.current, change: x.rep.kpis.impressions.change }))
      .sort((a, b) => b.views - a.views);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, fresh, store, targetsKey]);

  const k = report?.kpis;
  const searches = report ? report.searches?.total ?? (report.keywords ?? []).reduce((s, x) => s + x.value, 0) : 0;
  const src = (key: string, i: number) => report?.sources?.find((s) => s.key === key)?.value ?? report?.sources?.[i]?.value ?? 0;
  const sMob = src("search_mobile", 0), sDesk = src("search_desktop", 1), mMob = src("maps_mobile", 2), mDesk = src("maps_desktop", 3);
  const srcTotal = sMob + sDesk + mMob + mDesk;
  const mapsPct = srcTotal ? Math.round(((mMob + mDesk) / srcTotal) * 100) : 0;
  const mobPct = srcTotal ? Math.round(((sMob + mMob) / srcTotal) * 100) : 0;

  const eng = report?.engagement;
  const engOptions = eng ? [eng.all, ...eng.metrics.filter((m) => m.value > 0 || ["calls", "bookings", "directions", "website", "menu"].includes(m.key))] : [];
  const engCur = engOptions.find((o) => o.key === engSel) ?? eng?.all ?? null;
  const yoyOf = (key: string) => eng?.metrics.find((m) => m.key === key)?.changeYoY;

  const answered = dist ? Math.max(0, dist.sampled - (dist.unanswered ?? 0)) : 0;
  const answeredPct = dist && dist.sampled > 0 ? answered / dist.sampled : 0;
  const focusReviews = focus?.reviews ?? null;
  const stale = !!focusReviews && focusReviews.daysSinceLast !== null && focusReviews.daysSinceLast > 30;
  const kws = report?.keywords ?? [];
  const kwTop = kws.slice(0, 5);
  const kwTopTotal = kwTop.reduce((s, x) => s + x.value, 0);

  const upcoming = ov?.posts.upcoming ?? [];

  /* -------------------------------------------------------------- desenho */

  return (
    <>
      <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
        <defs>
          <linearGradient id="dsp-gg" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#0b5d57" />
            <stop offset="100%" stopColor="#14a394" />
          </linearGradient>
        </defs>
      </svg>

      <PageHead
        title="Desempenho"
        titleExtra={<ClientFilter locations={locations} value={location} all={all} onPick={pick} allowAll={locations.length > 1} alignLeft />}
        sub={isAgency ? "Resultados dos perfis no Google, de todos os clientes ou de um só" : "Como seu perfil do Google vem crescendo: visualizações, ações e avaliações"}
      >
        <span className="btn l dsp-click dsp-noprint" onClick={() => setCmpOpen(true)} role="button">Comparar períodos</span>
        {isAgency ? (
          <Link href="/relatorio" className="btn dsp-noprint">Gerar relatório</Link>
        ) : (
          <span className="btn dsp-click dsp-noprint" onClick={() => window.print()} role="button">Baixar relatório</span>
        )}
      </PageHead>

      {/* ---------- linha 1: saúde · respostas · melhor posição ---------- */}
      <div className="row" style={{ gridTemplateColumns: "1.15fr 1fr 1.05fr" }}>
        <div className="g">
          <div className="hd">
            <div>
              <h3>Saúde dos perfis</h3>
              <div className="lab" style={{ fontSize: 10.5 }}>
                Nota da última análise · {num(locations.length)} perfi{locations.length === 1 ? "l" : "s"}
                {avgScore !== null ? ` · média ${avgScore}` : ""}
              </div>
            </div>
            <Link href="/auditoria" className="rb ic" style={{ width: 32, height: 32 }} title="Fazer uma análise" aria-label="Fazer uma análise"><Icon name="plus" size={13} /></Link>
          </div>
          <div className="scr">
            {ovLoading && <div className="lab" style={{ padding: "18px 0" }}>Carregando…</div>}
            {!ovLoading && saude.length === 0 && <div className="lab" style={{ padding: "18px 0" }}>Nenhuma análise salva ainda. Rode a Análise Completa para ver a nota de cada perfil.</div>}
            {saude.map((p) => (
              <div key={p.location_name} className="tm dsp-saude" onClick={() => pick(p.location_name)} title="Ver este perfil">
                <Logo title={p.title} photoUrl={p.photoUrl ?? photoOf(p.location_name)} style={{ width: 30, height: 30 }} />
                <span className="dsp-ell">
                  <span className="dsp-ell" style={{ display: "block" }}>{p.title ?? "Perfil"}</span>
                  <small>{p.analyzed_at ? `analisado ${ago(p.analyzed_at)}` : "sem análise"}</small>
                </span>
                <span className="br">
                  {p.score !== null && <i className="gw" style={{ width: `${p.score}%`, background: scoreBg(p.score) }} />}
                  <i className="ht" style={{ flex: 1 }} />
                </span>
                {p.score !== null ? <span className={`cp ${scoreCls(p.score)}`} style={{ textAlign: "center" }}>{p.score}</span> : <span className="cp w" style={{ textAlign: "center" }}>—</span>}
              </div>
            ))}
          </div>
        </div>

        <div className="g">
          <div className="hd">
            <h3>Respostas de avaliações</h3>
            <span className="lab dsp-ell" style={{ fontSize: 10.5, maxWidth: 130 }}>{activeTitle}</span>
          </div>
          <svg viewBox="0 0 220 122" style={{ width: "78%", display: "block", margin: "14px auto 0" }}>
            <path d="M22 112 A88 88 0 0 1 198 112" fill="none" stroke="var(--track)" strokeWidth="26" />
            {dist && dist.sampled > 0 && answeredPct > 0 && (
              <path d="M22 112 A88 88 0 0 1 198 112" fill="none" stroke="url(#dsp-gg)" strokeWidth="26" strokeDasharray={`${276.5 * answeredPct} 400`} />
            )}
          </svg>
          <div style={{ textAlign: "center", marginTop: -34 }}>
            <span style={{ fontSize: 24 }}>
              {loadingDist ? "…" : dist ? num(answered) : "—"}
              {dist && <span style={{ fontSize: 12, color: "var(--mut)" }}>/{num(dist.sampled)}</span>}
            </span>
            <div className="lab" style={{ fontSize: 10.5 }}>
              {loadingDist ? "lendo as avaliações do perfil…" : dist ? "avaliações respondidas neste perfil" : "não foi possível ler as avaliações agora"}
            </div>
          </div>
          <div className="s3" style={{ gridTemplateColumns: "1fr 1fr", marginTop: 16 }}>
            <div className="s" style={{ display: "block" }}>
              <span>Taxa de resposta</span>
              <b>{dist && dist.sampled > 0 ? `${Math.round(answeredPct * 100)}%` : "—"}</b>
            </div>
            <Link href="/avaliacoes" className="s" style={{ display: "block", textDecoration: "none", color: "inherit" }} title="Responder avaliações">
              <span>Pendentes</span>
              <b>{dist ? num(dist.unanswered ?? 0) : "—"}</b>
            </Link>
          </div>
        </div>

        <div className="g dkc">
          <div className="hd">
            <span style={{ fontSize: 11, opacity: 0.75, display: "inline-flex", alignItems: "center", gap: 5 }}><Arrow size={11} /> Melhor posição no mapa</span>
            {bestRank && <Logo title={titleOf(bestRank.run.location_name)} photoUrl={photoOf(bestRank.run.location_name)} />}
          </div>
          {bestRank ? (
            <>
              <div className="dsp-click" style={{ fontSize: 22, margin: "12px 0 10px" }} onClick={() => pick(bestRank.run.location_name)}>{titleOf(bestRank.run.location_name)}</div>
              <div>
                <span className="dp a">ARP {dec(bestRank.run.avg_rank ?? 0)}</span>
                <span className="dp">{bestRank.run.keyword}</span>
                <span className="dp">grade {bestRank.run.grid_size}×{bestRank.run.grid_size}</span>
              </div>
              <div style={{ marginTop: 6 }}>
                {bestRank.run.top3_pct != null && <span className="dc"><i>✓</i>Top 3 em {bestRank.run.top3_pct}%</span>}
                {bestRank.run.top10_pct != null && <span className="dc"><i>✓</i>Top 10 em {bestRank.run.top10_pct}%</span>}
                {bestRank.delta != null && Math.abs(bestRank.delta) >= 0.1 && (
                  <span className="dc"><i style={bestRank.delta < 0 ? { background: "#e11d48" } : undefined}>{bestRank.delta > 0 ? "✓" : "!"}</i>{bestRank.delta > 0 ? "Subiu" : "Caiu"} {dec(Math.abs(bestRank.delta))} posiç{Math.abs(bestRank.delta) === 1 ? "ão" : "ões"}</span>
                )}
              </div>
              <div style={{ marginTop: "auto", borderTop: "1px solid rgba(255,255,255,.14)", paddingTop: 12, display: "flex", alignItems: "center", gap: 10 }}>
                <Logo title={titleOf(bestRank.run.location_name)} photoUrl={photoOf(bestRank.run.location_name)} size={32} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 19 }}>ARP {dec(bestRank.run.avg_rank ?? 0)}</div>
                  <div style={{ fontSize: 10.5, opacity: 0.65 }}>Posição média · análise de {new Date(bestRank.run.created_at).toLocaleDateString("pt-BR")}</div>
                </div>
                <Link href="/ranking" title="Abrir o Ranking" aria-label="Abrir o Ranking" style={{ width: 34, height: 34, borderRadius: 99, background: "#fff", color: "#141b26", display: "grid", placeItems: "center" }}><Arrow /></Link>
              </div>
            </>
          ) : (
            <div style={{ margin: "auto 0", textAlign: "center", fontSize: 12.5, opacity: 0.8, lineHeight: 1.5 }}>
              {ovLoading ? "Carregando…" : <>Nenhuma análise de ranking ainda.<br /><Link href="/ranking" className="dsp-dk">Fazer a primeira análise</Link></>}
            </div>
          )}
        </div>
      </div>

      {/* ---------- linha 2: próximos posts · atividade ---------- */}
      <div className="row" style={{ gridTemplateColumns: "1.4fr 1fr" }}>
        <div className="g">
          <div className="hd">
            <div>
              <h3>Próximos posts</h3>
              <div className="lab" style={{ fontSize: 10.5 }}>Agendados por data de publicação</div>
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              <Link href="/agendamento" className="rb ic" style={{ width: 32, height: 32 }} title="Agendar um post" aria-label="Agendar um post"><Icon name="plus" size={13} /></Link>
              <Link href="/agendamento" className="rb ic" style={{ width: 32, height: 32 }} title="Abrir o Agendamento" aria-label="Abrir o Agendamento"><Arrow /></Link>
            </div>
          </div>
          <div style={{ marginTop: 8 }}>
            {ovLoading && <div className="lab" style={{ padding: "18px 0" }}>Carregando…</div>}
            {!ovLoading && upcoming.length === 0 && <div className="lab" style={{ padding: "18px 0" }}>Nenhum post agendado. Programe os próximos em Agendamento.</div>}
            {upcoming.slice(0, 7).map((p) => {
              const w = inDays(p.scheduled_at);
              const d = new Date(p.scheduled_at);
              return (
                <div key={p.id} className="cs dsp-post">
                  <Logo title={titleOf(p.location_name)} photoUrl={photoOf(p.location_name)} />
                  <span className="dsp-ell">
                    <span className="dsp-ell" style={{ display: "block" }}>{titleOf(p.location_name)}</span>
                    <small className="dsp-ell">{p.summary || (p.kind === "photo" ? "Foto" : "Sem texto")}</small>
                  </span>
                  <span className="au m">{p.kind === "photo" ? "Foto" : TOPIC[p.topic] ?? "Post"}</span>
                  <span className={`wh ${w === "hoje" ? "u" : ""}`}>{w}</span>
                  <span className="lab dsp-hide" style={{ fontSize: 10.5 }}>{d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })} às {d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</span>
                  <span className="v dsp-hide">{num(ov?.posts.published[p.location_name]?.count ?? 0)} publicados</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="g">
          <div className="hd">
            <h3>Atividade recente {attention > 0 && <span className="cnt" title="Merecem atenção">{attention}</span>}</h3>
          </div>
          <Seg value={actTab} onChange={setActTab} style={{ margin: "10px 0 2px" }} options={[{ value: "all", label: "Todas" }, { value: "p", label: "Principais" }, { value: "a", label: "Merecem atenção" }]} />
          <div className="scr" style={{ maxHeight: 312, marginTop: 4 }}>
            {actsShown.length === 0 && <div className="lab" style={{ padding: "18px 0" }}>{ovLoading ? "Carregando…" : "Nada por aqui ainda."}</div>}
            {actsShown.map((a) => (
              <div key={a.key} className="upd">
                <span className="lgo" style={photoOf(a.loc) ? { backgroundImage: `url(${photoOf(a.loc)})` } : undefined}>
                  {photoOf(a.loc) ? null : (titleOf(a.loc).slice(0, 2).toUpperCase())}
                  <span className={`bj ${a.red ? "r" : ""}`}><Icon name={a.icon} size={7} /></span>
                </span>
                <span>{a.body}<small>{ago(a.at)}</small></span>
                <Link href={a.href} style={{ color: "var(--mut)" }} aria-label="Abrir"><Arrow size={12} /></Link>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ---------- visão geral ---------- */}
      <div className="ov dsp-ov">
        <div>
          <h2>Visão geral</h2>
          <p>
            {periodLabel} · {who}
            {report ? ` · ${fmtDate(report.range.start)} a ${fmtDate(report.range.end)}, comparado com os ${report.periodDays} dias anteriores` : ""}
          </p>
        </div>
        <div className="dsp-ctl dsp-noprint">
          <Seg
            value={mode === "custom" ? ("" as Mode) : mode}
            onChange={(m) => setMode(m)}
            options={[{ value: "30", label: "30D" }, { value: "90", label: "3M" }, { value: "180", label: "6M" }, { value: "365", label: "12M" }]}
          />
          <span ref={customRef} className="dd" style={mode === "custom" ? { background: "var(--dark)", color: "#fff" } : undefined} onClick={() => setCustomOpen((v) => !v)} role="button">
            Personalizado
            <svg className="chv" viewBox="0 0 12 12"><path d="M2.5 4.5L6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
            <div className={`pop ${customOpen ? "sh" : ""}`} style={{ width: 230 }} onClick={(e) => e.stopPropagation()}>
              <h5>Período personalizado</h5>
              <span className="fd" style={{ margin: "0 6px 4px" }}>De</span>
              <div style={{ margin: "0 6px" }}><input type="month" className="dsp-month" value={customStart} max={customEnd} onChange={(e) => setCustomStart(e.target.value)} /></div>
              <span className="fd" style={{ margin: "8px 6px 4px" }}>Até</span>
              <div style={{ margin: "0 6px" }}><input type="month" className="dsp-month" value={customEnd} min={customStart} onChange={(e) => setCustomEnd(e.target.value)} /></div>
              <button className="bd" style={{ margin: "10px 6px 4px" }} onClick={applyCustom}>Aplicar</button>
            </div>
          </span>
          <ClientFilter locations={locations} value={location} all={all} onPick={pick} allowAll={locations.length > 1} />
          <span className="rb ic" title="Baixar em PDF" role="button" onClick={() => window.print()}>
            <svg viewBox="0 0 24 24"><path d="M12 4v11M7 11l5 5 5-5M5 20h14" /></svg>
          </span>
          {isAgency && <Link href="/agendamento" className="bd" title="Conectar ou sincronizar perfis do Google">+ Novo cliente</Link>}
        </div>
      </div>

      {all && (
        <p className="lab" style={{ margin: "-4px 0 10px" }}>
          {loading ? `Somando os perfis: ${loaded + failed} de ${targets.length}…` : `Soma de ${loaded} perfi${loaded === 1 ? "l" : "s"}.`}
          {failed > 0 ? ` ${failed} não responderam e ficaram de fora.` : ""}
          {locations.length > MAX_ALL ? ` A soma considera os primeiros ${MAX_ALL} perfis.` : ""}
          {" "}Os cards que dependem de um perfil mostram {activeTitle}.
        </p>
      )}
      {loading && !report && <p className="lab" style={{ margin: "8px 0 14px" }}>Carregando dados do Google…</p>}
      {error && <p className="g" style={{ borderColor: "rgba(225,29,72,.4)", color: "#e11d48", fontSize: 12.5, marginBottom: 14 }}>{error}</p>}

      {report && k && (
        <>
          <div className="k5 dsp-k5">
            {([
              ["Visualizações", k.impressions, bucket(report.daily?.viewsTotal ?? report.series.map((p) => p.value))],
              ["Ligações", k.calls, bucket(report.daily?.actCalls)],
              ["Rotas pedidas", k.directions, bucket(report.daily?.actRoutes)],
              ["Cliques no site", k.website, bucket(report.daily?.actWebsite)],
              ["Conversas", k.conversations, eng?.metrics.find((m) => m.key === "messages")?.series ?? []],
            ] as [string, Kpi, number[]][]).map(([label, kpi, sp], i) => (
              <div key={label} className={`g kc ${i ? "" : "ac"}`}>
                <span className="lab">{label}</span>
                <b>{fmtK(kpi.current)}</b>
                <Chg v={kpi.change} />
                <small>vs anterior</small>
                <Spark values={sp} white={!i} />
              </div>
            ))}
          </div>

          {/* força · resumo · alertas */}
          <div className="row" style={{ gridTemplateColumns: "1fr 1fr 1.1fr", marginTop: 14 }}>
            {all ? (
              <div className="g">
                <div className="hd">
                  <div>
                    <h3>Nota do perfil (GMN)</h3>
                    <div className="lab" style={{ fontSize: 10.5 }}>Média de {scored.length} cliente{scored.length === 1 ? "" : "s"} analisado{scored.length === 1 ? "" : "s"}</div>
                  </div>
                  <Link href="/auditoria" className="rb ic" style={{ width: 32, height: 32 }} title="Ver análise completa" aria-label="Ver análise completa"><Arrow /></Link>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 18, marginTop: 12 }}>
                  <div style={{ position: "relative", width: 112, flex: "none" }}>
                    <svg viewBox="0 0 120 120">
                      <circle cx="60" cy="60" r="48" fill="none" stroke="var(--track)" strokeWidth="10" />
                      {avgScore !== null && <circle cx="60" cy="60" r="48" fill="none" stroke="url(#dsp-gg)" strokeWidth="10" strokeLinecap="round" strokeDasharray="302" strokeDashoffset={302 * (1 - avgScore / 100)} transform="rotate(-90 60 60)" style={{ transition: "stroke-dashoffset .6s" }} />}
                    </svg>
                    <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", textAlign: "center" }}>
                      <div>
                        <b style={{ fontSize: 28, fontWeight: 400 }}>{avgScore ?? "—"}</b>
                        <div className="lab" style={{ fontSize: 9.5 }}>de 100</div>
                      </div>
                    </div>
                  </div>
                  <div style={{ flex: 1, fontSize: 12 }}>
                    <div className="tg" style={{ border: 0, padding: "5px 0", fontSize: 12 }}><span>Itens em dia</span><span className="cp">{num(scored.reduce((s, p) => s + p.bom, 0))}</span></div>
                    <div className="tg" style={{ padding: "5px 0", fontSize: 12 }}><span>Para melhorar</span><span className="cp w">{num(scored.reduce((s, p) => s + p.razoavel, 0))}</span></div>
                    <div className="tg" style={{ padding: "5px 0", fontSize: 12 }}><span>Críticos</span><span className="cp b">{num(scored.reduce((s, p) => s + p.fraco, 0))}</span></div>
                  </div>
                </div>
                {scored.length === 0 && !ovLoading && <p className="lab" style={{ fontSize: 11, marginTop: 10 }}>Nenhum perfil analisado ainda. Escolha um cliente para rodar a Análise Completa.</p>}
              </div>
            ) : (
              <ProfileStrengthCard location={location} title={activeTitle} v2 />
            )}

            <div className="g ac" style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span style={{ width: 34, height: 34, borderRadius: 99, background: "rgba(255,255,255,.2)", display: "grid", placeItems: "center", fontSize: 12, fontWeight: 600 }}>IA</span>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 500 }}>Resumo do período</div>
                  <div className="lab" style={{ fontSize: 10.5 }}>{all ? "Leitura dos números da carteira" : "Leitura do seu perfil"}</div>
                </div>
              </div>
              <p style={{ fontSize: 12.5, lineHeight: 1.55, margin: "12px 0", opacity: 0.95 }}>
                {insights[0] ?? "Seu perfil está ativo. Mantenha fotos novas, postagens semanais e pedidos de avaliação para crescer."}
              </p>
              <Link href="/avaliacoes" className="bw" style={{ marginTop: "auto", alignSelf: "flex-start" }}>Responder avaliações →</Link>
            </div>

            <div className="g">
              <div className="hd">
                <h3>Oportunidades e alertas</h3>
                {alerts.length > 0 && <span className="cnt" style={{ width: 18, height: 18 }}>{alerts.length}</span>}
              </div>
              <div className="scr" style={{ marginTop: 6, maxHeight: 250 }}>
                {alerts.map((a, i) => (
                  <div key={i} className="tk" style={{ gridTemplateColumns: "28px 1fr" }}>
                    <span className={`te ${a.red ? "" : "a"}`} style={a.red ? { background: "rgba(225,29,72,.12)", color: "#e11d48" } : undefined}><Icon name={a.icon} size={13} /></span>
                    <span>{a.title}<small>{a.sub}</small></span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* visualizações · jornada */}
          <div className="row" style={{ gridTemplateColumns: "2fr 1fr" }}>
            <div className="g">
              <div className="hd">
                <div>
                  <h3>Visualizações</h3>
                  <div className="lab" style={{ fontSize: 10.5 }}>Visualizações do perfil por dia · {periodLabel.toLowerCase()}</div>
                </div>
                {k.impressions.changeYoY != null && <Chg v={k.impressions.changeYoY} suffix="vs ano anterior" />}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 8, flexWrap: "wrap" }}>
                <span style={{ fontSize: 30 }}>{num(k.impressions.current)}</span>
                <span className="lab" style={{ fontSize: 10.5 }}>contra {num(k.impressions.previous)} no período anterior</span>
                {k.impressions.previous > 0 && (
                  <>
                    <span className="tb" style={{ width: 150 }}><i className="grad gw" style={{ width: `${Math.min(100, (k.impressions.current / k.impressions.previous) * 100)}%` }} /></span>
                    <span style={{ fontSize: 11, color: k.impressions.current >= k.impressions.previous ? "#15803d" : "#be123c", fontWeight: 600 }}>{Math.round((k.impressions.current / k.impressions.previous) * 100)}%</span>
                  </>
                )}
              </div>
              <MetricChart data={report.series} label="Visualizações por dia" v2 />
            </div>

            <div className="g">
              <div className="hd">
                <div>
                  <h3>Jornada no Google</h3>
                  <div className="lab" style={{ fontSize: 10.5 }}>Do perfil visto até a ação, no período</div>
                </div>
                {k.impressions.current > 0 && <span className="cp">{dec((k.interactions.current / k.impressions.current) * 100)}% interagiram</span>}
              </div>
              <div style={{ marginTop: 10 }}>
                {([
                  ["Viram o perfil", k.impressions.current, "início", "#a9e3da"],
                  ["Interagiram", k.interactions.current, k.impressions.current ? `${dec((k.interactions.current / k.impressions.current) * 100)}%` : "—", "#5ec9bb"],
                  ["Pediram rota", k.directions.current, k.interactions.current ? `${Math.round((k.directions.current / k.interactions.current) * 100)}%` : "—", "#22a698"],
                  ["Foram ao site", k.website.current, k.interactions.current ? `${Math.round((k.website.current / k.interactions.current) * 100)}%` : "—", "#0f766e"],
                  ["Ligaram", k.calls.current, k.interactions.current ? `${Math.round((k.calls.current / k.interactions.current) * 100)}%` : "—", "#0a4f4a"],
                ] as [string, number, string, string][]).map(([label, value, share, color]) => {
                  const topV = Math.max(1, k.impressions.current);
                  const w = value > 0 ? Math.max(8, (Math.log(1 + value) / Math.log(1 + topV)) * 100) : 4;
                  return (
                    <div key={label} className="fz">
                      <span><b>{fmtK(value)}</b><small>{label}</small></span>
                      <i className="gw" style={{ width: `${w}%`, background: color, transformOrigin: "center" }} />
                      <span>{share}</span>
                    </div>
                  );
                })}
              </div>
              <div className="lab" style={{ fontSize: 9.5, marginTop: 8 }}>Barras em escala comprimida. À direita: interações sobre as visualizações e cada ação sobre as interações.</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", marginTop: 12, borderTop: "1px solid var(--line)", paddingTop: 10, fontSize: 10, color: "var(--mut)" }}>
                <div>Pesquisas<b style={{ display: "block", fontSize: 15, color: "var(--ink)", fontWeight: 500 }}>{fmtK(searches)}</b></div>
                <div>Conversas<b style={{ display: "block", fontSize: 15, color: "var(--ink)", fontWeight: 500 }}>{fmtK(k.conversations.current)}</b></div>
                <div>Total de ações<b style={{ display: "block", fontSize: 15, color: "var(--ink)", fontWeight: 500 }}>{fmtK(k.website.current + k.calls.current + k.directions.current + k.conversations.current)}</b></div>
              </div>
            </div>
          </div>

          {/* engajamento · avaliações · pedir avaliações */}
          <div className="row" style={{ gridTemplateColumns: "1.35fr 1fr .8fr" }}>
            <div className="g">
              <div className="hd">
                <div>
                  <h3>Engajamento por ação</h3>
                  <div className="lab" style={{ fontSize: 10.5 }}>O que as pessoas fizeram no perfil, mês a mês</div>
                </div>
              </div>
              {eng && engCur ? (
                <>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
                    {engOptions.map((o) => (
                      <span key={o.key} className={`dd dsp-chip ${o.key === engCur.key ? "on" : ""}`} onClick={() => setEngSel(o.key)} role="button" title={o.label}>
                        {ENG_SHORT[o.key] ?? o.label}
                      </span>
                    ))}
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 12 }}>
                    <span style={{ fontSize: 30 }}>{num(engCur.value)}</span>
                    {engCur.changeYoY != null && (
                      <>
                        <Chg v={engCur.changeYoY} />
                        <span className="lab" style={{ fontSize: 10.5 }}>contra o ano anterior</span>
                      </>
                    )}
                  </div>
                  <MonthLine series={engCur.series} labels={eng.monthLabels} />
                </>
              ) : (
                <p className="lab" style={{ padding: "24px 0" }}>Sem dados de engajamento no período.</p>
              )}
            </div>

            <div className="g" ref={aiRef}>
              <div className="hd">
                <div>
                  <h3>Avaliações em detalhe</h3>
                  <div className="lab" style={{ fontSize: 10.5 }}>Todo o período · avaliação no Google{all ? ` · ${activeTitle}` : ""}</div>
                </div>
                <Link href="/avaliacoes" className="rb ic" style={{ width: 32, height: 32 }} title="Acessar as avaliações" aria-label="Acessar as avaliações"><Arrow /></Link>
              </div>
              {focusReviews ? (
                <>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 8 }}>
                    <span style={{ fontSize: 34, fontWeight: 400 }}>{focusReviews.average ? dec(focusReviews.average) : "—"}</span>
                    <div>
                      <div className="stars">{"★".repeat(Math.round(focusReviews.average || 0))}<span style={{ opacity: 0.3 }}>{"★".repeat(5 - Math.round(focusReviews.average || 0))}</span></div>
                      <div className="lab" style={{ fontSize: 10.5 }}>{num(focusReviews.total)} avaliações</div>
                    </div>
                  </div>
                  <div style={{ marginTop: 6 }}>
                    {loadingDist && <p className="lab" style={{ fontSize: 11 }}>Calculando a distribuição por estrela…</p>}
                    {!loadingDist && dist && dist.sampled > 0 && (
                      <>
                        {[5, 4, 3, 2, 1].map((st) => {
                          const c = dist.counts.find((x) => x.stars === st)?.count ?? 0;
                          const p = Math.round((c / dist.sampled) * 100);
                          return (
                            <div key={st} className="chn" style={{ gridTemplateColumns: "52px 1fr 34px" }}>
                              <span>{st} estrela{st === 1 ? "" : "s"}</span>
                              <span className="cb">
                                <i className={st >= 4 ? "grad gw" : "gw"} style={{ width: `${p}%`, ...(st >= 4 ? {} : { background: st === 3 ? "#d97706" : "#e11d48" }) }} />
                                <i className="ht" style={{ flex: 1 }} />
                              </span>
                              <b>{p}%</b>
                            </div>
                          );
                        })}
                        {dist.total > dist.sampled && <p className="lab" style={{ fontSize: 10, marginTop: 6 }}>Baseado em {num(dist.sampled)} avaliações lidas.</p>}
                      </>
                    )}
                    {!loadingDist && (!dist || dist.sampled === 0) && <p className="lab" style={{ fontSize: 11 }}>Não foi possível carregar a distribuição agora.</p>}
                  </div>
                  <div className="s3" style={{ gridTemplateColumns: "1fr 1fr", marginTop: 12 }}>
                    <div className="s" style={{ display: "block" }}>
                      <span>Mais elogiado (IA)</span>
                      <b style={{ fontSize: 12, lineHeight: 1.35 }}>{loadingAi ? "Analisando…" : ai?.praises.length ? ai.praises.slice(0, 3).join(", ") : "—"}</b>
                    </div>
                    <div className="s" style={{ display: "block" }}>
                      <span>Pontos de atenção (IA)</span>
                      <b style={{ fontSize: 12, lineHeight: 1.35 }}>{loadingAi ? "Analisando…" : ai?.complaints.length ? ai.complaints.slice(0, 3).join(", ") : "—"}</b>
                    </div>
                    <div className="s" style={{ display: "block" }}>
                      <span>Novas na semana</span>
                      <b>{num(focusReviews.newThisWeek)}</b>
                    </div>
                    <div className="s" style={{ display: "block" }}>
                      <span>Última avaliação</span>
                      <b style={stale ? { color: "#b45309" } : undefined}>{focusReviews.daysSinceLast === null ? "—" : focusReviews.daysSinceLast === 0 ? "hoje" : `há ${focusReviews.daysSinceLast} dia${focusReviews.daysSinceLast === 1 ? "" : "s"}`}</b>
                    </div>
                  </div>
                  {ai?.summary && <p className="lab" style={{ fontSize: 11, lineHeight: 1.5, marginTop: 10 }}>{ai.summary}</p>}
                  {!loadingAi && aiSeen && ai && !ai.summary && ai.praises.length === 0 && ai.complaints.length === 0 && <p className="lab" style={{ fontSize: 11, marginTop: 10 }}>Sem comentários suficientes para resumir ainda.</p>}
                  {stale && <p style={{ fontSize: 11, color: "#b45309", marginTop: 8 }}>Faz mais de 30 dias sem uma avaliação nova. Use o link ou o QR ao lado para pedir avaliações.</p>}
                </>
              ) : (
                <p className="lab" style={{ padding: "24px 0" }}>{loading ? "Carregando…" : "Sem avaliações no período."}</p>
              )}
            </div>

            <div className="g dkc">
              <span style={{ fontSize: 11, opacity: 0.75, display: "inline-flex", alignItems: "center", gap: 5 }}><Arrow size={11} /> Pedir avaliações</span>
              {all ? (
                <div style={{ margin: "auto 0", textAlign: "center", fontSize: 12.5, opacity: 0.8, lineHeight: 1.5 }}>Escolha um cliente no filtro da Visão geral para gerar o link e o QR de avaliação dele.</div>
              ) : reviewLink ? (
                <div>
                  <div className="dsp-ell" style={{ fontSize: 18, margin: "10px 0" }}>{activeTitle}</div>
                  <div style={{ width: 118, height: 118, borderRadius: 12, background: "#fff", padding: 6, margin: "0 auto" }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {qr && <img src={qr} alt="QR code para avaliar" style={{ width: "100%", height: "100%", display: "block" }} />}
                  </div>
                  <a href={reviewLink} target="_blank" rel="noopener noreferrer" className="dp dsp-ell" style={{ display: "block", textAlign: "center", margin: "12px 0 8px", color: "#fff", textDecoration: "none" }} title="Abrir link de avaliação">{reviewLink.replace(/^https?:\/\//, "")}</a>
                  <div style={{ display: "flex", gap: 6 }}>
                    <span className="bw" style={{ margin: 0, flex: 1, justifyContent: "center", fontSize: 11 }} role="button" onClick={() => { navigator.clipboard?.writeText(reviewLink); setCopied(true); setTimeout(() => setCopied(false), 1800); }}>{copied ? "Copiado" : "Copiar link"}</span>
                    <a className="bw" style={{ margin: 0, flex: 1, justifyContent: "center", fontSize: 11, background: "#25D366", color: "#fff" }} target="_blank" rel="noopener noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`Sua opinião ajuda muito! Avalie ${activeTitle} no Google: ${reviewLink}`)}`}>WhatsApp</a>
                  </div>
                </div>
              ) : (
                <div style={{ margin: "auto 0", textAlign: "center", fontSize: 12.5, opacity: 0.8, lineHeight: 1.5 }}>{loading ? "Carregando…" : "O Google não devolveu o link de avaliação deste perfil."}</div>
              )}
            </div>
          </div>

          {/* evolução da nota · posição no mapa · efeito dos posts */}
          <div className="row" style={{ gridTemplateColumns: "1fr 1fr 1.2fr" }}>
            <div className="g">
              <div className="hd">
                <div>
                  <h3>Evolução da nota</h3>
                  <div className="lab" style={{ fontSize: 10.5 }}>Nota do perfil a cada Análise Completa · {activeTitle}</div>
                </div>
                {scoreHist.length >= 2 && <DeltaChip v={scoreHist[scoreHist.length - 1].score - scoreHist[0].score} unit="ponto" />}
              </div>
              {scoreHist.length >= 2 ? (
                <HistChart values={scoreHist.map((s) => s.score)} dates={scoreHist.map((s) => s.analyzed_at)} min={0} max={100} fmt={(v) => String(Math.round(v))} />
              ) : (
                <p className="lab" style={{ padding: "28px 0", fontSize: 12 }}>{scoreHist.length === 1 ? `Só uma análise até agora (nota ${scoreHist[0].score}). A evolução aparece a partir da segunda.` : "Este perfil ainda não tem análises salvas."}</p>
              )}
            </div>
            <div className="g">
              <div className="hd">
                <div style={{ minWidth: 0 }}>
                  <h3>Evolução da posição no mapa</h3>
                  <div className="lab" style={{ fontSize: 10.5 }}>Posição média (ARP) a cada análise · quanto menor, melhor{rankHist ? ` · “${rankHist.keyword}”` : ""}</div>
                </div>
                {rankHist && rankHist.runs.length >= 2 && <DeltaChip v={(rankHist.runs[0].avg_rank ?? 0) - (rankHist.runs[rankHist.runs.length - 1].avg_rank ?? 0)} unit="posição" plural="posições" />}
              </div>
              {rankHist && rankHist.runs.length >= 2 ? (
                <HistChart values={rankHist.runs.map((r) => r.avg_rank ?? 0)} dates={rankHist.runs.map((r) => r.created_at)} min={1} max={Math.max(4, Math.ceil(Math.max(...rankHist.runs.map((r) => r.avg_rank ?? 0))))} invert fmt={(v) => dec(v)} suffix="º" />
              ) : (
                <p className="lab" style={{ padding: "28px 0", fontSize: 12 }}>{rankHist ? `Só uma análise de ranking até agora (ARP ${dec(rankHist.runs[0].avg_rank ?? 0)}). Repita a análise para ver a evolução.` : "Este perfil ainda não tem análises de ranking."}</p>
              )}
            </div>
            <div className="g">
              <div className="hd">
                <div>
                  <h3>Efeito dos posts</h3>
                  <div className="lab" style={{ fontSize: 10.5 }}>Visualizações por dia, com os dias em que saiu post · {activeTitle}</div>
                </div>
                <span className="lab" style={{ fontSize: 10.5, whiteSpace: "nowrap" }}><i style={{ display: "inline-block", width: 8, height: 8, borderRadius: 9, background: "var(--dark)" }} /> Post publicado</span>
              </div>
              {focus ? <MetricChart data={focus.series} label="Visualizações por dia com posts" v2 marks={postEffect.marks} /> : <p className="lab" style={{ padding: "28px 0" }}>Carregando…</p>}
              <div className="s" style={{ marginTop: 8, fontSize: 11 }}>
                {postEffect.marks.length === 0
                  ? "Nenhum post publicado pelo sistema neste período para este perfil."
                  : postEffect.lift === null
                    ? `${postEffect.marks.length} dia${postEffect.marks.length === 1 ? "" : "s"} com post publicado pelo sistema no período.`
                    : <>Nos 2 dias depois de um post, as visualizações ficam em média <b style={{ display: "inline", fontSize: 11, fontWeight: 600 }}>{Math.abs(postEffect.lift)}% {postEffect.lift >= 0 ? "acima" : "abaixo"}</b> dos outros dias.</>}
              </div>
            </div>
          </div>

          {/* resumo · palavras-chave · empresas em destaque */}
          <div className="row" style={{ gridTemplateColumns: all ? "1.25fr .8fr 1fr" : "1.5fr 1fr" }}>
            <div className="g">
              <div className="hd">
                <div>
                  <h3>Resumo de visualizações</h3>
                  <div className="lab" style={{ fontSize: 10.5 }}>Tudo que o Google registrou no período, contra o período anterior</div>
                </div>
                <span className="cp">{num(k.website.current + k.calls.current + k.directions.current + k.conversations.current)} ações</span>
              </div>
              <table className="dsp-cmp" style={{ marginTop: 8 }}>
                <thead><tr><th>Métrica</th><th>Período</th><th>Anterior</th><th>Variação</th></tr></thead>
                <tbody>
                  {([["Visualizações totais", k.impressions], ["Interações", k.interactions], ["Cliques no site", k.website], ["Ligações", k.calls], ["Pedidos de rota", k.directions], ["Conversas", k.conversations]] as [string, Kpi][]).map(([label, kp]) => (
                    <tr key={label}><td>{label}</td><td>{num(kp.current)}</td><td>{num(kp.previous)}</td><td><Chg v={kp.change} /></td></tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="g">
              <h3>Palavras-chave</h3>
              <div className="lab" style={{ fontSize: 10.5 }}>Termos que trouxeram mais alcance</div>
              {kwTop.length > 0 ? (
                <>
                  <div style={{ position: "relative", width: 128, margin: "12px auto 8px" }}>
                    <svg viewBox="0 0 128 128">
                      {(() => {
                        let off = 0;
                        return kwTop.map((kw, i) => {
                          const full = (kw.value / (kwTopTotal || 1)) * 301;
                          const o = off;
                          off += full;
                          return <circle key={kw.keyword} cx="64" cy="64" r="48" fill="none" stroke={KW_COLORS[i]} strokeWidth="13" strokeLinecap="round" strokeDasharray={`${Math.max(0.5, full - 4)} 301`} strokeDashoffset={-o} transform="rotate(-90 64 64)" />;
                        });
                      })()}
                    </svg>
                    <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", textAlign: "center" }}>
                      <div>
                        <b style={{ fontSize: 16, fontWeight: 500 }}>{fmtK(searches)}</b>
                        <div className="lab" style={{ fontSize: 9.5 }}>buscas</div>
                      </div>
                    </div>
                  </div>
                  {kwTop.map((kw, i) => (
                    <div key={kw.keyword} className="kw">
                      <i style={{ background: KW_COLORS[i] }} />
                      <span className="dsp-ell">{kw.keyword}</span>
                      <b style={{ fontWeight: 500 }}>{kw.approx ? "<" : ""}{fmtK(kw.value)}</b>
                      <span>{searches ? Math.round((kw.value / searches) * 100) : 0}%</span>
                    </div>
                  ))}
                  <div className="s" style={{ marginTop: 10, fontSize: 11, lineHeight: 1.45 }}>
                    Termos mais fortes: <b style={{ display: "inline", fontSize: 11, fontWeight: 600 }}>{kwTop.slice(0, 3).map((x) => x.keyword).join(", ")}</b>. Use na descrição, nos serviços e nas postagens para reforçar o alcance.
                  </div>
                </>
              ) : (
                <p className="lab" style={{ padding: "28px 0", textAlign: "center" }}>Sem dados suficientes no período.</p>
              )}
            </div>

            {all && (
              <div className="g">
                <div className="hd">
                  <div>
                    <h3>Empresas em destaque</h3>
                    <div className="lab" style={{ fontSize: 10.5 }}>Visualizações no período · a linha marca a média da carteira</div>
                  </div>
                </div>
                <div className="scr" style={{ marginTop: 8, maxHeight: 330 }}>
                  {(() => {
                    const top = Math.max(1, ...ranking.map((r) => r.views));
                    const avg = ranking.length ? ranking.reduce((s, r) => s + r.views, 0) / ranking.length : 0;
                    return ranking.map((r) => {
                      const c = r.change;
                      const tone = c == null ? "w" : c >= 10 ? "" : c >= 0 ? "w" : "b";
                      return (
                        <div key={r.loc} className="tpf dsp-tpf" onClick={() => pick(r.loc)} title="Ver este perfil">
                          <Logo title={titleOf(r.loc)} photoUrl={photoOf(r.loc)} />
                          <span className="dsp-ell">{titleOf(r.loc)}<small>{report.periodDays} dias</small></span>
                          <span className="tb">
                            <i className="gw" style={{ width: `${(r.views / top) * 100}%`, background: tone === "" ? "linear-gradient(90deg,#0b5d57,#14a394)" : tone === "w" ? "#d97706" : "#e11d48" }} />
                            <u style={{ left: `${(avg / top) * 100}%` }} />
                          </span>
                          <span className="v">{fmtK(r.views)}</span>
                          <span className={`cp ${tone}`} style={{ textAlign: "center" }}>{c == null ? "novo" : `${c > 0 ? "+" : ""}${Math.round(c)}%`}</span>
                        </div>
                      );
                    });
                  })()}
                  {loading && <div className="lab" style={{ padding: "10px 0" }}>Carregando os demais perfis…</div>}
                </div>
              </div>
            )}
          </div>

          {/* origem · aparelho · termos */}
          <div className="row" style={{ gridTemplateColumns: "1fr 1fr 1.3fr" }}>
            <div className="g">
              <h3>Onde te encontram</h3>
              <div className="lab" style={{ fontSize: 10.5 }}>Origem das visualizações no período</div>
              {srcTotal > 0 ? (
                <>
                  <div style={{ display: "flex", alignItems: "center", gap: 18, marginTop: 16 }}>
                    <svg viewBox="0 0 120 120" width="118">
                      <circle cx="60" cy="60" r="46" fill="none" stroke="var(--track)" strokeWidth="13" />
                      <circle cx="60" cy="60" r="46" fill="none" stroke="var(--acc)" strokeWidth="13" strokeLinecap="round" strokeDasharray="289" strokeDashoffset={289 * (1 - mapsPct / 100)} transform="rotate(-90 60 60)" />
                    </svg>
                    <div>
                      <b style={{ fontSize: 24, fontWeight: 400 }}>{mapsPct}%</b>
                      <div className="lab" style={{ fontSize: 11 }}>Google Maps</div>
                      <b style={{ fontSize: 24, fontWeight: 400, display: "block", marginTop: 8 }}>{100 - mapsPct}%</b>
                      <div className="lab" style={{ fontSize: 11 }}>Busca do Google</div>
                    </div>
                  </div>
                  <div style={{ marginTop: 12 }}>
                    {(report.sources ?? []).map((s) => (
                      <div key={s.key ?? s.label} className="tg" style={{ padding: "5px 0", fontSize: 11 }}>
                        <span className="dsp-ell" style={{ color: "var(--mut)" }}>{s.label}</span>
                        <span style={{ whiteSpace: "nowrap" }}>{num(s.value)} <span style={{ color: "var(--mut)" }}>{Math.round((s.value / srcTotal) * 100)}%</span></span>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <p className="lab" style={{ padding: "28px 0", textAlign: "center" }}>Sem dados suficientes no período.</p>
              )}
            </div>
            <div className="g">
              <h3>Aparelho usado</h3>
              <div className="lab" style={{ fontSize: 10.5 }}>Como as pessoas chegam ao perfil</div>
              {srcTotal > 0 ? (
                <>
                  {([["Celular", mobPct], ["Computador", 100 - mobPct]] as [string, number][]).map(([label, p], i) => (
                    <div key={label} className="tm" style={{ gridTemplateColumns: "86px 1fr 40px", marginTop: i ? 0 : 22 }}>
                      <span>{label}</span>
                      <span className="br" style={{ height: 8 }}>
                        <i className="grad gw" style={{ width: `${p}%` }} />
                        <i className="ht" style={{ flex: 1 }} />
                      </span>
                      <b style={{ fontWeight: 500 }}>{p}%</b>
                    </div>
                  ))}
                  <div className="s" style={{ marginTop: 20, fontSize: 11 }}>
                    {Math.round(mobPct / 10)} em cada 10 visualizações vêm do celular.
                    {k.impressions.changeYoY != null ? ` ${fmtK(k.impressions.current)} pessoas viram o perfil, ${k.impressions.changeYoY >= 0 ? "+" : ""}${dec(k.impressions.changeYoY)}% contra o ano anterior.` : ` ${fmtK(k.impressions.current)} pessoas viram o perfil.`}
                  </div>
                </>
              ) : (
                <p className="lab" style={{ padding: "28px 0", textAlign: "center" }}>Sem dados suficientes no período.</p>
              )}
            </div>
            <div className="g">
              <div className="hd">
                <div>
                  <h3>Termos buscados</h3>
                  <div className="lab" style={{ fontSize: 10.5 }}>{num(searches)} pesquisas mostraram {all ? "os perfis" : "seu perfil"}</div>
                </div>
                {report.searches?.changeYoY != null && <Chg v={report.searches.changeYoY} suffix="vs ano anterior" />}
              </div>
              {kws.length > 0 ? (
                <div className="scr" style={{ maxHeight: 300 }}>
                  <table className="dsp-terms">
                    <thead><tr><th>Termo</th><th>Impressões</th></tr></thead>
                    <tbody>
                      {kws.slice(0, 10).map((kw, i) => (
                        <tr key={kw.keyword}><td><span style={{ color: "var(--mut)", marginRight: 6 }}>{i + 1}.</span>{kw.keyword}</td><td>{kw.approx ? "<" : ""}{num(kw.value)}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="lab" style={{ padding: "28px 0", textAlign: "center" }}>Sem termos no período.</p>
              )}
            </div>
          </div>
        </>
      )}

      {/* ---------- comparar períodos ---------- */}
      <Modal open={cmpOpen} onClose={() => setCmpOpen(false)} title="Comparar períodos" sub={report ? `${fmtDate(report.range.start)} a ${fmtDate(report.range.end)} · ${who} · contra os ${report.periodDays} dias anteriores e o mesmo período do ano passado` : "Carregando os números…"} width={680}>
        {report && k ? (
          <table className="dsp-cmp">
            <thead><tr><th>Métrica</th><th>Período</th><th>Anterior</th><th>Variação</th><th>Ano anterior</th></tr></thead>
            <tbody>
              {([
                ["Visualizações", k.impressions, k.impressions.changeYoY],
                ["Interações", k.interactions, k.interactions.changeYoY],
                ["Cliques no site", k.website, yoyOf("website")],
                ["Ligações", k.calls, yoyOf("calls")],
                ["Pedidos de rota", k.directions, yoyOf("directions")],
                ["Conversas", k.conversations, yoyOf("messages")],
              ] as [string, Kpi, number | null | undefined][]).map(([label, kp, yoy]) => (
                <tr key={label}>
                  <td>{label}</td>
                  <td>{num(kp.current)}</td>
                  <td>{num(kp.previous)}</td>
                  <td><Chg v={kp.change} /></td>
                  <td>{yoy == null ? <span className="lab">—</span> : <Chg v={yoy} />}</td>
                </tr>
              ))}
              {(eng?.metrics ?? []).filter((m) => ["bookings", "menu", "orders"].includes(m.key) && m.value > 0).map((m) => (
                <tr key={m.key}><td>{m.label}</td><td>{num(m.value)}</td><td><span className="lab">—</span></td><td><span className="lab">—</span></td><td>{m.changeYoY == null ? <span className="lab">—</span> : <Chg v={m.changeYoY} />}</td></tr>
              ))}
              <tr><td>Pesquisas</td><td>{num(searches)}</td><td><span className="lab">—</span></td><td><span className="lab">—</span></td><td>{report.searches?.changeYoY == null ? <span className="lab">—</span> : <Chg v={report.searches.changeYoY} />}</td></tr>
            </tbody>
          </table>
        ) : (
          <p className="lab">Sem dados para comparar ainda.</p>
        )}
        <p className="lab" style={{ fontSize: 10.5, margin: "12px 0 0" }}>Para outro intervalo, use 30D, 3M, 6M, 12M ou Personalizado na Visão geral.</p>
      </Modal>
    </>
  );
}

/* --------------------------------------------------------------- gráficos */

function DeltaChip({ v, unit, plural }: { v: number; unit: string; plural?: string }) {
  const a = Math.abs(v);
  if (a < 0.05) return <span className="cp w">estável</span>;
  const txt = Number.isInteger(a) ? String(a) : dec(a);
  return <span className={`cp ${v < 0 ? "b" : ""}`}>{v > 0 ? "↑" : "↓"} {txt} {a === 1 ? unit : plural ?? `${unit}s`}</span>;
}

/** Linha mensal (engajamento). Com um mês só, mostra o ponto. */
function MonthLine({ series, labels }: { series: number[]; labels: string[] }) {
  const n = series.length;
  if (n === 0) return <p className="lab" style={{ padding: "24px 0" }}>Sem dados no período.</p>;
  const max = Math.max(1, ...series);
  const x = (i: number) => (n === 1 ? 306 : 20 + (i * 572) / (n - 1));
  const p = series.map((v, i) => [x(i), 120 - (v / max) * 105] as [number, number]);
  const d = smooth(p);
  const last = p[n - 1];
  const step = Math.max(1, Math.ceil(n / 12));
  return (
    <svg viewBox="0 0 612 150" style={{ width: "100%", marginTop: 6 }}>
      <g fontSize="9" fill="currentColor" opacity=".55">
        {labels.map((l, i) => (i % step === 0 ? <text key={i} x={x(i)} y="144" textAnchor="middle">{l}</text> : null))}
      </g>
      {n > 1 && <path d={`${d} L${last[0]} 126 L${p[0][0]} 126Z`} fill="var(--acc)" fillOpacity=".12" />}
      {n > 1 && <path d={d} fill="none" stroke="var(--acc)" strokeWidth="2" />}
      {p.map((pt, i) => (i === n - 1 ? null : <circle key={i} cx={pt[0]} cy={pt[1]} r="2" fill="var(--acc)" />))}
      <circle cx={last[0]} cy={last[1]} r="4.5" fill="var(--acc)" stroke="#fff" strokeWidth="1.5" />
    </svg>
  );
}

/** Histórico por análise (nota do perfil ou posição média). `invert`: menor valor em cima. */
function HistChart({ values, dates, min, max, invert, fmt, suffix = "" }: { values: number[]; dates: string[]; min: number; max: number; invert?: boolean; fmt: (v: number) => string; suffix?: string }) {
  const n = values.length;
  const T = 24, B = 156, L = 30, R = 396;
  const span = Math.max(0.0001, max - min);
  const y = (v: number) => (invert ? T + ((v - min) / span) * (B - T) : B - ((v - min) / span) * (B - T));
  const x = (i: number) => (n === 1 ? (L + R) / 2 : L + (i * (R - L)) / (n - 1));
  const p = values.map((v, i) => [x(i), y(Math.min(max, Math.max(min, v)))] as [number, number]);
  const d = smooth(p);
  const ticks = invert ? [min, (min + max) / 2, max] : [max, (min + max) / 2, min];
  const step = Math.max(1, Math.ceil(n / 6));
  return (
    <svg viewBox="0 0 410 190" style={{ width: "100%", marginTop: 10 }}>
      <g fontSize="9" fill="currentColor" opacity=".55">
        {ticks.map((t, i) => (
          <g key={i}>
            <text x="0" y={y(t) + 3}>{Number.isInteger(t) ? t : dec(t)}{suffix}</text>
            <path d={`M22 ${y(t)}H404`} stroke="currentColor" opacity=".25" strokeWidth=".6" />
          </g>
        ))}
        {dates.map((dt, i) => (i % step === 0 || i === n - 1 ? <text key={i} x={x(i)} y="180" textAnchor="middle">{new Date(dt).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}</text> : null))}
      </g>
      <path d={`${d} L${p[n - 1][0]} ${B + 4} L${p[0][0]} ${B + 4}Z`} fill="var(--acc)" fillOpacity=".1" />
      <path d={d} fill="none" stroke="var(--acc)" strokeWidth="2.2" />
      {p.map((pt, i) => <circle key={i} cx={pt[0]} cy={pt[1]} r={i === n - 1 ? 4.5 : 2.5} fill="var(--acc)" stroke="#fff" strokeWidth="1.2" />)}
      <text x={Math.min(p[0][0] + 2, 380)} y={p[0][1] - 9} fontSize="11" textAnchor="middle" fill="currentColor">{fmt(values[0])}</text>
      <text x={Math.min(p[n - 1][0], 392)} y={p[n - 1][1] - 10} fontSize="11" textAnchor="end" fill="currentColor">{fmt(values[n - 1])}</text>
    </svg>
  );
}
