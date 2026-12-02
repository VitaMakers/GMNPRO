"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useV2Records } from "@/lib/v2store";
import { DEFAULT_STAGES, type Deal, type PipelineStagesData } from "@/lib/v2types";
import { Icon, Logo, PageHead, Seg } from "./ui";
import { useProfilesV2 } from "./profiles";
import {
  addMonths, cashFlow, daysIn, diffDays, dm, dmy, downloadCsv, dre, expenseGroups, forecast, history, inadimplencia,
  monthLabel, monthName, monthShort, monthSummary, monthsBack, movements, mrrOf, nextDue, normPag, normRec, overdue, pad,
  pctChange, profitByClient, R, R0, saldoAte, serieKey, signed, statusOf, todayStr, upcoming, val, ymOf,
  type Cfg, type Pag, type PagRow, type Rec, type RecRow, type Status,
} from "./financeiro/calc";
import { FlowChart, HeroRing, Spark } from "./financeiro/charts";
import { CfgModal, PagModal, RecModal, cfgOf, draftOf, type CfgDraft } from "./financeiro/forms";
import "./financeiro/financeiro.css";

type Tab = "v" | "m" | "d" | "mv" | "fc" | "dre" | "g";
const TABS: { value: Tab; label: string }[] = [
  { value: "v", label: "Visão geral" }, { value: "m", label: "A receber" }, { value: "d", label: "A pagar" }, { value: "mv", label: "Movimentações" },
  { value: "fc", label: "Fluxo de caixa" }, { value: "dre", label: "DRE" }, { value: "g", label: "Metas" },
];
// Textos usam variáveis (tons mais claros no modo escuro, ver financeiro.css); fundos usam o tom cheio.
const RED = "var(--fr)", GREEN = "var(--fg)", AMBER = "var(--fa)", RED_BG = "#be123c";
const CHIP: Record<Status, string> = { pago: "", "em aberto": "w", atrasado: "b" };
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const Arrow = () => <svg viewBox="0 0 24 24" width={14} fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true"><path d="M7 17L17 7M9 7h8v8" /></svg>;
const Chev = () => <svg className="chv" viewBox="0 0 12 12" width={12} height={12} aria-hidden="true"><path d="M2.5 4.5L6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" /></svg>;

/** Filtro em pílula com lista (`.dd` + `.pop`). Valor "" = todos. */
function Drop({ value, onChange, all, options, width = 220 }: { value: string; onChange: (v: string) => void; all: string; options: string[]; width?: number }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [open]);
  return (
    <span className="dd" ref={ref} style={{ padding: "8px 12px", ...(value ? { color: "var(--acc)", fontWeight: 600 } : {}) }} onClick={() => setOpen((o) => !o)} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter") setOpen((o) => !o); if (e.key === "Escape") setOpen(false); }}>
      <span style={{ maxWidth: 150, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{value || all}</span><Chev />
      <div className={`pop${open ? " sh" : ""}`} style={{ width, fontWeight: 400, color: "var(--ink)" }}>
        <div className={`pi${value ? "" : " on"}`} onClick={() => onChange("")}>{all}</div>
        {options.length === 0 ? <div className="lab" style={{ padding: "6px" }}>Nada lançado ainda</div> : null}
        {options.map((o) => <div key={o} className={`pi${o === value ? " on" : ""}`} onClick={() => onChange(o)}>{o}</div>)}
      </div>
    </span>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}

export default function FinanceiroV2() {
  const recS = useV2Records<Rec>("fin_receber");
  const pagS = useV2Records<Pag>("fin_pagar");
  const cfgS = useV2Records<Cfg>("fin_config");
  const dealS = useV2Records<Deal>("deal");
  const stageS = useV2Records<PipelineStagesData>("pipeline_stages");
  const { profiles } = useProfilesV2();

  const [today] = useState(todayStr);
  const curYm = ymOf(today);
  const [ym, setYm] = useState(curYm);
  const [tab, setTab] = useState<Tab>("v");
  const [fCli, setFCli] = useState("");
  const [fForn, setFForn] = useState("");
  const [fCat, setFCat] = useState("");
  const [recModal, setRecModal] = useState<{ row: RecRow | null } | null>(null);
  const [pagModal, setPagModal] = useState<{ row: PagRow | null } | null>(null);
  const [cfgOpen, setCfgOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const loading = recS.loading || pagS.loading || cfgS.loading;
  const persisted = recS.persisted && pagS.persisted && cfgS.persisted;

  /* ── dados normalizados ── */
  const allRecs = useMemo(() => recS.rows.map(normRec), [recS.rows]);
  const allPags = useMemo(() => pagS.rows.map(normPag), [pagS.rows]);
  const cfg: Cfg = useMemo(() => {
    const d = cfgS.rows[0]?.data;
    return { ...(d ?? {}), metaMensal: val(d?.metaMensal), impostoPct: val(d?.impostoPct), saldoInicial: val(d?.saldoInicial) };
  }, [cfgS.rows]);
  const stages = useMemo(() => { const s = stageS.rows[0]?.data?.stages; return Array.isArray(s) && s.length ? s : DEFAULT_STAGES; }, [stageS.rows]);
  const dealById = useMemo(() => new Map(dealS.rows.map((d) => [d.id, d.data])), [dealS.rows]);

  const uniq = (xs: (string | undefined)[]) => [...new Set(xs.map((x) => (x ?? "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const clientes = useMemo(() => uniq(allRecs.map((r) => r.data.cliente)), [allRecs]);
  const fornecedores = useMemo(() => uniq(allPags.map((p) => p.data.fornecedor)), [allPags]);
  const recCats = useMemo(() => uniq(allRecs.map((r) => r.data.categoria)), [allRecs]);
  const pagCats = useMemo(() => uniq(allPags.map((p) => p.data.categoria)), [allPags]);
  const categorias = useMemo(() => uniq([...recCats, ...pagCats]), [recCats, pagCats]);
  const clienteSug = useMemo(() => uniq([...clientes, ...profiles.map((p) => p.title ?? ""), ...dealS.rows.map((d) => d.data?.empresa)]), [clientes, profiles, dealS.rows]);
  const photoOf = (nome: string) => profiles.find((p) => (p.title ?? "").trim().toLowerCase() === nome.trim().toLowerCase())?.photoUrl ?? null;

  /* ── filtros do topo: valem para a tela inteira ── */
  const recs = useMemo(() => allRecs.filter((r) => (!fCli || r.data.cliente === fCli) && (!fCat || !recCats.includes(fCat) || r.data.categoria === fCat)), [allRecs, fCli, fCat, recCats]);
  const pags = useMemo(() => allPags.filter((p) => (!fCli || p.data.cliente === fCli) && (!fForn || p.data.fornecedor === fForn) && (!fCat || !pagCats.includes(fCat) || p.data.categoria === fCat)), [allPags, fCli, fForn, fCat, pagCats]);
  const filtered = !!(fCli || fForn || fCat);

  /* ── ações ──
   * Pagar / desfazer seguem a REGRA DAS CONTAS RECORRENTES descrita em
   * financeiro/calc.ts: pagar uma recorrente lança a ocorrência do mês
   * seguinte; desfazer apaga essa ocorrência se ela ainda estiver em aberto. */
  type Serial = { status: "pago" | "em aberto"; pagoEm?: string; vencimento: string; recorrente: boolean; serieId?: string; diaBase?: number };
  async function spawnNext<T extends Serial>(store: { create: (d: T) => Promise<unknown> }, all: { id: string; data: T }[], row: { id: string; data: T }) {
    if (!row.data.recorrente) return;
    const key = serieKey(row);
    const venc = nextDue(row.data.vencimento, row.data.diaBase);
    if (all.some((r) => r.id !== row.id && serieKey(r) === key && r.data.vencimento >= venc)) return; // já existe
    await store.create({ ...row.data, status: "em aberto", pagoEm: undefined, vencimento: venc, serieId: key, diaBase: row.data.diaBase ?? Number(row.data.vencimento.slice(8, 10)) });
  }
  async function dropNext<T extends Serial>(store: { remove: (id: string) => Promise<void> }, all: { id: string; data: T }[], row: { id: string; data: T }) {
    if (!row.data.recorrente) return;
    const key = serieKey(row);
    const venc = nextDue(row.data.vencimento, row.data.diaBase);
    const nx = all.find((r) => r.id !== row.id && serieKey(r) === key && r.data.status !== "pago" && r.data.vencimento === venc);
    if (nx) await store.remove(nx.id);
  }
  const guard = async (id: string, f: () => Promise<void>) => { if (busy) return; setBusy(id); try { await f(); } finally { setBusy(null); } };

  const payRec = (row: RecRow) => guard(row.id, async () => { await recS.update(row.id, { ...row.data, status: "pago", pagoEm: today }); await spawnNext(recS, allRecs, row); });
  const undoRec = (row: RecRow) => guard(row.id, async () => { await recS.update(row.id, { ...row.data, status: "em aberto", pagoEm: undefined }); await dropNext(recS, allRecs, row); });
  const payPag = (row: PagRow) => guard(row.id, async () => { await pagS.update(row.id, { ...row.data, status: "pago", pagoEm: today }); await spawnNext(pagS, allPags, row); });
  const undoPag = (row: PagRow) => guard(row.id, async () => { await pagS.update(row.id, { ...row.data, status: "em aberto", pagoEm: undefined }); await dropNext(pagS, allPags, row); });

  async function saveRec(data: Rec, row: RecRow | null) {
    if (!row) { const c = await recS.create(data); if (data.status === "pago") await spawnNext(recS, allRecs, { id: c.id, data }); return; }
    await recS.update(row.id, data);
    if (row.data.status !== "pago" && data.status === "pago") await spawnNext(recS, allRecs, { id: row.id, data });
    else if (row.data.status === "pago" && data.status !== "pago") await dropNext(recS, allRecs, row);
  }
  async function savePag(data: Pag, row: PagRow | null) {
    if (!row) { const c = await pagS.create(data); if (data.status === "pago") await spawnNext(pagS, allPags, { id: c.id, data }); return; }
    await pagS.update(row.id, data);
    if (row.data.status !== "pago" && data.status === "pago") await spawnNext(pagS, allPags, { id: row.id, data });
    else if (row.data.status === "pago" && data.status !== "pago") await dropNext(pagS, allPags, row);
  }
  async function saveCfg(c: Cfg) {
    const cur = cfgS.rows[0];
    if (cur) await cfgS.update(cur.id, c); else await cfgS.create(c);
  }

  /* ── números do mês ── */
  const monthEnd = `${ym}-${pad(daysIn(ym))}`;
  const monthStart = `${ym}-01`;
  const sm = useMemo(() => monthSummary(recs, pags, ym, today), [recs, pags, ym, today]);
  const prev = useMemo(() => monthSummary(recs, pags, addMonths(ym, -1), today), [recs, pags, ym, today]);
  const hist = useMemo(() => history(recs, pags, cfg, ym, today, 12), [recs, pags, cfg, ym, today]);
  const mrr = useMemo(() => mrrOf(recs, ym, curYm), [recs, ym, curYm]);
  const mrrPrev = useMemo(() => mrrOf(recs, addMonths(ym, -1), curYm), [recs, ym, curYm]);
  const dreM = useMemo(() => dre(recs, pags, cfg, [ym]), [recs, pags, cfg, ym]);
  const inad = useMemo(() => inadimplencia(recs, ym, today), [recs, ym, today]);
  const od = useMemo(() => overdue(recs, ym, today), [recs, ym, today]);
  const saldo = useMemo(() => saldoAte(recs, pags, cfg, monthEnd < today ? monthEnd : today), [recs, pags, cfg, monthEnd, today]);
  /** Listas do mês: o que vence nele + o que ficou atrasado de meses anteriores. */
  const inView = (d: { status: string; vencimento: string }) => ymOf(d.vencimento) === ym || (d.status !== "pago" && d.vencimento < monthStart && d.vencimento < today);
  const recList = useMemo(() => recs.filter((r) => inView(r.data)).sort((a, b) => (a.data.vencimento < b.data.vencimento ? -1 : a.data.vencimento > b.data.vencimento ? 1 : a.data.cliente.localeCompare(b.data.cliente))), [recs, ym, today]); // eslint-disable-line react-hooks/exhaustive-deps
  const pagList = useMemo(() => pags.filter((p) => inView(p.data)).sort((a, b) => (a.data.vencimento < b.data.vencimento ? -1 : a.data.vencimento > b.data.vencimento ? 1 : 0)), [pags, ym, today]); // eslint-disable-line react-hooks/exhaustive-deps
  const recOpen = recList.filter((r) => r.data.status !== "pago");
  const pagOpen = pagList.filter((p) => p.data.status !== "pago");

  const isCur = ym === curYm;
  const empty = allRecs.length === 0 && allPags.length === 0;
  const ctx: Ctx = { ym, today, curYm, isCur, recs, pags, cfg, sm, prev, hist, mrr, mrrPrev, dreM, inad, od, saldo, recList, pagList, recOpen, pagOpen, busy, setTab, photoOf, dealById, payRec, undoRec, payPag, undoPag, editRec: (row) => setRecModal({ row }), editPag: (row) => setPagModal({ row }), openCfg: () => setCfgOpen(true), newRec: () => setRecModal({ row: null }), newPag: () => setPagModal({ row: null }), deals: dealS.rows, stages, saveCfg, empty, filtered };

  return (
    <div className="fin">
      <PageHead title="Financeiro" sub="O dinheiro da agência em um lugar: o que entrou, o que saiu, o que falta receber e pagar, e o que sobra.">
        <button className="bd" style={{ background: "var(--acc)" }} onClick={() => setRecModal({ row: null })}>+ A receber</button>
        <button className="bd" style={{ background: RED_BG }} onClick={() => setPagModal({ row: null })}>+ A pagar</button>
      </PageHead>

      {!loading && !persisted ? (
        <div className="note"><Icon name="shield" size={14} />Por enquanto estes lançamentos ficam guardados só neste navegador. Eles passam a ser salvos na sua conta assim que a atualização do banco de dados for aplicada.</div>
      ) : null}

      <div className="hd" style={{ marginBottom: 12, flexWrap: "wrap", gap: 8 }}>
        <Seg value={tab} onChange={setTab} options={TABS} style={{ flexWrap: "wrap" }} />
        <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
          <span className="dd" style={{ padding: "8px 12px", cursor: "default" }}>
            <span className="nav" role="button" aria-label="Mês anterior" onClick={() => setYm(addMonths(ym, -1))}>‹</span>
            <span style={{ minWidth: 118, textAlign: "center", cursor: isCur ? "default" : "pointer" }} title={isCur ? undefined : "Voltar para o mês atual"} onClick={() => setYm(curYm)}>{monthLabel(ym)}</span>
            <span className="nav" role="button" aria-label="Próximo mês" onClick={() => setYm(addMonths(ym, 1))}>›</span>
          </span>
          <Drop value={fCli} onChange={setFCli} all="Todos clientes" options={clientes} />
          <Drop value={fForn} onChange={setFForn} all="Todos fornecedores" options={fornecedores} />
          <Drop value={fCat} onChange={setFCat} all="Todas categorias" options={categorias} />
          {filtered ? <span className="btn l mini" onClick={() => { setFCli(""); setFForn(""); setFCat(""); }}>Limpar filtros</span> : null}
        </div>
      </div>

      {loading ? (
        <div className="g"><Empty>Carregando o financeiro…</Empty></div>
      ) : tab === "v" ? <Overview c={ctx} />
        : tab === "m" ? <Receber c={ctx} />
        : tab === "d" ? <Pagar c={ctx} />
        : tab === "mv" ? <Movs c={ctx} />
        : tab === "fc" ? <Fluxo c={ctx} />
        : tab === "dre" ? <DreTab c={ctx} />
        : <Metas c={ctx} />}

      <RecModal open={!!recModal} onClose={() => setRecModal(null)} row={recModal?.row ?? null} today={today} clientes={clienteSug} onSave={saveRec}
        onDelete={async (row) => { await recS.remove(row.id); }} />
      <PagModal open={!!pagModal} onClose={() => setPagModal(null)} row={pagModal?.row ?? null} today={today} fornecedores={fornecedores} clientes={clienteSug} categorias={pagCats} onSave={savePag}
        onDelete={async (row) => { await pagS.remove(row.id); }} />
      <CfgModal open={cfgOpen} onClose={() => setCfgOpen(false)} cfg={cfg} onSave={saveCfg} />
    </div>
  );
}

interface Ctx {
  ym: string; today: string; curYm: string; isCur: boolean; recs: RecRow[]; pags: PagRow[]; cfg: Cfg;
  sm: ReturnType<typeof monthSummary>; prev: ReturnType<typeof monthSummary>; hist: ReturnType<typeof history>;
  mrr: ReturnType<typeof mrrOf>; mrrPrev: ReturnType<typeof mrrOf>; dreM: ReturnType<typeof dre>;
  inad: ReturnType<typeof inadimplencia>; od: ReturnType<typeof overdue>; saldo: number;
  recList: RecRow[]; pagList: PagRow[]; recOpen: RecRow[]; pagOpen: PagRow[]; busy: string | null;
  setTab: (t: Tab) => void; photoOf: (nome: string) => string | null; dealById: Map<string, Deal>;
  payRec: (r: RecRow) => void; undoRec: (r: RecRow) => void; payPag: (p: PagRow) => void; undoPag: (p: PagRow) => void;
  editRec: (r: RecRow) => void; editPag: (p: PagRow) => void; openCfg: () => void; newRec: () => void; newPag: () => void;
  deals: { id: string; data: Deal; created_at: string }[]; stages: PipelineStagesData["stages"]; saveCfg: (c: Cfg) => Promise<void>;
  empty: boolean; filtered: boolean;
}

/* ═════════════════════ Visão geral ═════════════════════ */
function Overview({ c }: { c: Ctx }) {
  const { sm, ym, today } = c;
  const [meses, setMeses] = useState<"6" | "12">("6");
  const [modo, setModo] = useState<"comp" | "caixa">("caixa");
  const lucro = sm.recebido - sm.pago;
  const pill = c.isCur ? "parcial até hoje" : ym < c.curYm ? "mês fechado" : "previsão";
  const totalRec = c.recOpen.reduce((a, r) => a + r.data.valor, 0);
  const totalPag = c.pagOpen.reduce((a, p) => a + p.data.valor, 0);
  const pagLate = c.pagOpen.filter((p) => p.data.vencimento < today);
  const pagNext = c.pagOpen.filter((p) => p.data.vencimento >= today).sort((a, b) => (a.data.vencimento < b.data.vencimento ? -1 : 1))[0];
  const hs = c.hist.slice(meses === "6" ? -6 : -12);
  const hmax = Math.max(1, ...hs.map((h) => Math.max(h.entradas, h.saidas)));
  const hasHist = hs.some((h) => h.entradas || h.saidas);
  const eg = useMemo(() => expenseGroups(c.pags, ym), [c.pags, ym]);
  const lc = useMemo(() => profitByClient(c.recs, c.pags, ym, modo), [c.recs, c.pags, ym, modo]);
  const nx = addMonths(ym, 1);
  const fc = useMemo(() => forecast(c.recs, c.deals, c.stages, nx, today), [c.recs, c.deals, c.stages, nx, today]);
  const fcDelta = pctChange(fc.total, sm.fat);
  const meta = val(c.cfg.metaMensal);
  const metaPct = meta > 0 ? (sm.fat / meta) * 100 : 0;
  const tkDelta = pctChange(sm.ticket, c.prev.ticket);
  const mrrDelta = pctChange(c.mrr.total, c.mrrPrev.total);
  const compact = (n: number) => (Math.abs(n) >= 1000 ? `${n < 0 ? "− " : "+ "}R$ ${(Math.abs(n) / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil` : signed(n));

  return (
    <div>
      {c.empty ? (
        <div className="g" style={{ marginBottom: 14, padding: "30px 26px" }}>
          <h3 style={{ fontSize: 18, fontWeight: 500 }}>Seu financeiro começa aqui</h3>
          <p className="lab" style={{ fontSize: 12.5, marginTop: 4, maxWidth: 620 }}>Ainda não há nenhum lançamento. Cadastre as mensalidades dos seus clientes e as despesas da agência: a visão geral, o fluxo de caixa e o DRE se montam sozinhos a partir deles.</p>
          <div className="row c3" style={{ marginTop: 16, marginBottom: 0 }}>
            <div className="s"><b style={{ color: "var(--ink)", fontSize: 13 }}>1. Lance o que tem a receber</b><span style={{ display: "block", marginTop: 4 }}>Mensalidades (repetem todo mês) ou serviços avulsos.</span></div>
            <div className="s"><b style={{ color: "var(--ink)", fontSize: 13 }}>2. Lance as despesas</b><span style={{ display: "block", marginTop: 4 }}>Fixas e variáveis, por categoria, com ou sem cliente ligado.</span></div>
            <div className="s"><b style={{ color: "var(--ink)", fontSize: 13 }}>3. Marque o que foi pago</b><span style={{ display: "block", marginTop: 4 }}>É isso que alimenta Movimentações, Fluxo de caixa e DRE.</span></div>
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 16, flexWrap: "wrap" }}>
            <button className="bd" style={{ background: "var(--acc)" }} onClick={c.newRec}>+ A receber</button>
            <button className="bd" style={{ background: RED_BG }} onClick={c.newPag}>+ A pagar</button>
            <button className="bd" style={{ background: "var(--track)", color: "var(--ink)" }} onClick={c.openCfg}>Definir meta e impostos</button>
          </div>
        </div>
      ) : (
        <>
          <div className="row" style={{ gridTemplateColumns: "1.9fr 1fr", alignItems: "stretch" }}>
            <div className="xh" style={{ marginBottom: 0, alignItems: "stretch", padding: "24px 28px", gap: 16, flexWrap: "wrap" }}>
              <div style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
                <span className="pl0" style={{ alignSelf: "flex-start" }}><i />{monthLabel(ym)} · {pill}</span>
                <div style={{ fontSize: 12, opacity: 0.8, marginTop: 14 }}>Lucro realizado</div>
                <div style={{ fontSize: 46, fontWeight: 300, letterSpacing: "-.02em", lineHeight: 1.05 }}>{lucro < 0 ? "− " : ""}{R0(Math.abs(lucro))}</div>
                <div style={{ fontSize: 12, opacity: 0.85, marginTop: 4 }}>
                  {sm.fat || sm.desp ? <>Fechando o mês como previsto, {c.dreM.resultado >= 0 ? "sobra" : "falta"} <b style={{ fontWeight: 600 }}>{R0(Math.abs(c.dreM.resultado))}</b>{sm.fat > 0 ? <> · margem de {Math.round(c.dreM.margem)}%</> : null}</> : "Nenhuma conta vence neste mês."}
                </div>
                <div className="xs" style={{ margin: "18px 0 0", flexWrap: "wrap", rowGap: 8 }}>
                  <div><b>{R0(sm.recebido)}</b><span>recebido</span></div>
                  <div><b>{R0(sm.pago)}</b><span>pago</span></div>
                  <div><b>{R0(c.mrr.total)}</b><span>recorrente por mês</span></div>
                </div>
              </div>
              <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", gap: 6, marginRight: 6 }}>
                <HeroRing pct={sm.fat > 0 ? (sm.fatPago / sm.fat) * 100 : 0} label="recebido" />
                <span style={{ fontSize: 11, opacity: 0.8 }}>{R0(sm.fatPago)} de {R0(sm.fat)}</span>
              </div>
            </div>
            <div style={{ display: "grid", gap: 14 }}>
              <div className="g" style={{ margin: 0, cursor: "pointer" }} onClick={() => c.setTab("m")}>
                <div className="hd"><span className="lab" style={{ fontSize: 11 }}>A receber</span><span className="rb ic" style={{ width: 30, height: 30, color: "var(--acc)" }}><Arrow /></span></div>
                <div style={{ fontSize: 26, fontWeight: 400, color: "var(--acc)" }}>{R0(totalRec)}</div>
                <div className="lab" style={{ fontSize: 11 }}>
                  {c.recOpen.length === 0 ? "Tudo recebido" : <>{plural(new Set(c.recOpen.map((r) => r.data.cliente)).size, "cliente", "clientes")}{c.od.n > 0 ? <> · <span style={{ color: RED }}>{plural(c.od.n, "atrasado", "atrasados")} há {plural(c.od.dias, "dia", "dias")}</span></> : null}</>}
                </div>
              </div>
              <div className="g" style={{ margin: 0, cursor: "pointer" }} onClick={() => c.setTab("d")}>
                <div className="hd"><span className="lab" style={{ fontSize: 11 }}>A pagar</span><span className="rb ic" style={{ width: 30, height: 30, color: RED }}><Arrow /></span></div>
                <div style={{ fontSize: 26, fontWeight: 400, color: RED }}>{R0(totalPag)}</div>
                <div className="lab" style={{ fontSize: 11 }}>
                  {c.pagOpen.length === 0 ? "Nada pendente" : <>{plural(c.pagOpen.length, "conta", "contas")}{pagLate.length ? <> · <span style={{ color: RED }}>{plural(pagLate.length, "atrasada", "atrasadas")}</span></> : pagNext ? <> · {pagNext.data.vencimento === today ? "vence hoje" : `próxima em ${dm(pagNext.data.vencimento)}`}</> : null}</>}
                </div>
              </div>
            </div>
          </div>

          <div className="row c4">
            <div className="g" style={{ paddingBottom: 0, overflow: "hidden" }}>
              <span className="lab" style={{ fontSize: 11 }}>Saldo em caixa</span>
              <div style={{ fontSize: 22, fontWeight: 500, color: c.saldo < 0 ? RED : undefined }}>{c.saldo < 0 ? "− " : ""}{R0(Math.abs(c.saldo))}</div>
              <span className={`cp${lucro < 0 ? " b" : ""}`}>{lucro < 0 ? "↓" : "↑"} {R0(Math.abs(lucro))} no mês</span>
              <Spark values={c.hist.map((h) => h.saldo)} />
            </div>
            <div className="g" style={{ paddingBottom: 0, overflow: "hidden" }}>
              <span className="lab" style={{ fontSize: 11 }}>Receita recorrente</span>
              <div style={{ fontSize: 22, fontWeight: 500 }}>{R0(c.mrr.total)}</div>
              <span className={`cp${mrrDelta !== null && mrrDelta < 0 ? " b" : ""}`}>{mrrDelta !== null && Math.round(mrrDelta) !== 0 ? `${mrrDelta > 0 ? "↑" : "↓"} ${Math.abs(Math.round(mrrDelta))}% · ` : ""}{plural(c.mrr.series, "mensalidade", "mensalidades")}</span>
              <Spark values={c.hist.map((h) => h.mrr)} />
            </div>
            <div className="g" style={{ paddingBottom: 0, overflow: "hidden" }}>
              <span className="lab" style={{ fontSize: 11 }}>Ticket médio</span>
              <div style={{ fontSize: 22, fontWeight: 500 }}>{R0(sm.ticket)}</div>
              <span className={`cp${tkDelta !== null && tkDelta < 0 ? " b" : ""}`}>{tkDelta !== null && Math.round(tkDelta) !== 0 ? `${tkDelta > 0 ? "↑" : "↓"} ${Math.abs(Math.round(tkDelta))}% · ` : ""}{plural(sm.clientes, "cliente", "clientes")}</span>
              <Spark values={c.hist.map((h) => h.ticket)} />
            </div>
            <div className="g" style={{ paddingBottom: 0, overflow: "hidden" }}>
              <span className="lab" style={{ fontSize: 11 }}>Inadimplência</span>
              <div style={{ fontSize: 22, fontWeight: 500, color: c.inad.valor > 0 ? AMBER : undefined }}>{c.inad.pct.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%</div>
              {c.inad.valor > 0 ? <span className="cp w">{R0(c.inad.valor)} · {plural(c.inad.clientes, "cliente", "clientes")}</span> : <span className="cp">tudo em dia</span>}
              <Spark values={c.hist.map((h) => h.inad)} color="#d97706" />
            </div>
          </div>

          <div className="row" style={{ gridTemplateColumns: "1.25fr 1fr", alignItems: "start" }}>
            <div className="g">
              <div className="hd" style={{ flexWrap: "wrap", gap: 8 }}>
                <div><h3>Entradas e saídas</h3><div className="lab" style={{ fontSize: 10.5 }}>Últimos {meses} meses · o valor à direita é o que sobrou</div></div>
                <span style={{ display: "flex", gap: 10, alignItems: "center" }}>
                  <span className="lab" style={{ fontSize: 10.5 }}><i className="lgd" style={{ background: "var(--acc2)", borderRadius: 9 }} />Entradas <i className="lgd" style={{ background: RED_BG, borderRadius: 9, marginLeft: 8 }} />Saídas</span>
                  <Seg value={meses} onChange={setMeses} options={[{ value: "6", label: "6 meses" }, { value: "12", label: "12 meses" }]} />
                </span>
              </div>
              {hasHist ? (
                <div style={{ marginTop: 8 }}>
                  {hs.map((h) => (
                    <div key={h.ym} style={{ display: "grid", gridTemplateColumns: "34px 1fr 96px", gap: 10, alignItems: "center", padding: "7px 0", fontSize: 12 }}>
                      <span style={h.ym === ym ? { color: "var(--acc)", fontWeight: 600 } : { color: "var(--mut)" }}>{monthShort(h.ym)}</span>
                      <span>
                        <i style={{ display: "block", height: 9, borderRadius: 9, width: `${(h.entradas / hmax) * 100}%`, minWidth: h.entradas ? 3 : 0, background: "linear-gradient(90deg,#0b5d57,#14a394)" }} />
                        <i style={{ display: "block", height: 6, borderRadius: 9, width: `${(h.saidas / hmax) * 100}%`, minWidth: h.saidas ? 3 : 0, background: RED_BG, marginTop: 3, opacity: 0.85 }} />
                      </span>
                      <b style={{ fontWeight: 500, textAlign: "right", color: h.entradas - h.saidas < 0 ? RED : GREEN }}>{h.entradas || h.saidas ? compact(h.entradas - h.saidas) : "—"}</b>
                    </div>
                  ))}
                </div>
              ) : <Empty>Nada foi pago nem recebido neste período ainda. Marque as contas como pagas para ver as barras.</Empty>}
            </div>
            <div className="g">
              <div className="hd">
                <div><h3>Para onde vai o dinheiro</h3><div className="lab" style={{ fontSize: 10.5 }}>{R0(eg.total)} em despesas no mês</div></div>
                <span className="rb ic" style={{ width: 30, height: 30 }} onClick={() => c.setTab("d")} role="button" aria-label="Ver contas a pagar"><Arrow /></span>
              </div>
              {eg.total > 0 ? (
                <>
                  <div style={{ display: "flex", height: 14, borderRadius: 99, overflow: "hidden", margin: "12px 0 4px", gap: 2 }}>
                    {eg.groups.flatMap((g) => g.cats).map((k) => <i key={k.cat + k.cor} title={`${k.cat} · ${R(k.total)}`} style={{ width: `${(k.total / eg.total) * 100}%`, background: k.cor }} />)}
                  </div>
                  {eg.groups.filter((g) => g.cats.length).map((g) => (
                    <div key={g.tipo}>
                      <div className="hd" style={{ marginTop: 10 }}><span className="lab" style={{ fontSize: 10.5, letterSpacing: ".05em", textTransform: "uppercase" }}>{g.nome}</span><b style={{ fontWeight: 600, fontSize: 12.5 }}>{R0(g.total)}</b></div>
                      {g.cats.map((k) => (
                        <div key={k.cat} className="hd" style={{ fontSize: 12.5, padding: "6px 0", borderTop: "1px solid var(--line)" }}>
                          <span><i className="lgd" style={{ background: k.cor, borderRadius: 9 }} />{k.cat}</span>
                          <span style={{ display: "flex", gap: 10, alignItems: "center" }}>
                            {k.total - k.pago > 0.004 ? <span className="cp b" style={{ fontSize: 9.5 }}>{R0(k.total - k.pago)} a pagar</span> : <span className="lab" style={{ fontSize: 10.5 }}>pago</span>}
                            <b style={{ fontWeight: 500, minWidth: 66, textAlign: "right" }}>{R0(k.total)}</b>
                          </span>
                        </div>
                      ))}
                    </div>
                  ))}
                </>
              ) : <Empty>Nenhuma despesa vence em {monthName(ym).toLowerCase()}.</Empty>}
            </div>
          </div>

          <div className="row" style={{ gridTemplateColumns: "1.5fr 1fr", alignItems: "start" }}>
            <div className="g">
              <div className="hd" style={{ flexWrap: "wrap", gap: 8 }}>
                <div><h3>Lucro por cliente</h3><div className="lab" style={{ fontSize: 10.5 }}>Receita menos os custos ligados a cada cliente</div></div>
                <Seg value={modo} onChange={setModo} options={[{ value: "comp", label: "Competência" }, { value: "caixa", label: "Fluxo de caixa" }]} />
              </div>
              {lc.length ? (
                <div className="fscroll" style={{ marginTop: 8 }}>
                  <div style={{ minWidth: 520 }}>
                    <div className="lcr lab" style={{ gridTemplateColumns: "34px 1.5fr 1fr 1fr 1fr 1.4fr", fontSize: 10.5, border: 0, paddingBottom: 2 }}><span /><span>Cliente</span><span>Receita</span><span>Custos vinculados</span><span>Lucro</span><span>Margem</span></div>
                    {lc.map((x) => (
                      <div key={x.cliente} className="lcr" style={{ gridTemplateColumns: "34px 1.5fr 1fr 1fr 1fr 1.4fr" }}>
                        <Logo title={x.cliente} photoUrl={c.photoOf(x.cliente)} size={32} />
                        <span style={{ fontSize: 13, fontWeight: 500, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{x.cliente}</span>
                        <span style={{ fontSize: 12.5 }}>{R0(x.receita)}</span>
                        <span style={{ fontSize: 12.5, color: x.custos ? RED : "var(--mut)" }}>{x.custos ? `− ${R0(x.custos)}` : "—"}</span>
                        <b style={{ fontSize: 12.5, fontWeight: 600, color: x.lucro < 0 ? RED : GREEN }}>{x.lucro < 0 ? "− " : ""}{R0(Math.abs(x.lucro))}</b>
                        <span style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 11.5 }}>
                          <span className="br" style={{ height: 6, flex: 1 }}><i className="grad" style={{ width: `${Math.max(0, Math.min(100, x.margem))}%` }} /><i className="ht" style={{ flex: 1 }} /></span>{x.receita > 0 ? `${Math.round(x.margem)}%` : "—"}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : <Empty>{modo === "caixa" ? "Nenhum recebimento neste mês ainda. Veja por Competência para o que está previsto." : "Nenhuma conta de cliente vence neste mês."}</Empty>}
              {lc.length && !lc.some((x) => x.custos) ? <div className="lab" style={{ fontSize: 10.5, marginTop: 8 }}>Para ver o custo de cada cliente, ligue a despesa a ele em “Vincular a um cliente” ao lançar uma conta a pagar.</div> : null}
            </div>
            <div className="g dkc">
              <span style={{ fontSize: 11, opacity: 0.75 }}>↗ O que entra sozinho</span>
              <div style={{ fontSize: 17, margin: "8px 0 10px" }}>Você lança o mínimo. O resto se preenche.</div>
              <div>
                {([
                  ["Negócio ganho no Pipeline", "já chega aqui como conta a receber"],
                  ["Conta recorrente", "ao ser paga, a do mês seguinte é lançada sozinha"],
                  ["Marcar como pago", "alimenta Movimentações, Fluxo de caixa e DRE"],
                  ["Atrasos", "aparecem sozinhos quando o vencimento passa"],
                  ["Impostos", "são calculados no DRE pelo percentual que você definir"],
                  ["Negócios em aberto", "entram na previsão pela chance de cada etapa"],
                ] as const).map((x) => (
                  <div key={x[0]} style={{ display: "grid", gridTemplateColumns: "16px 1fr", gap: 9, fontSize: 12, padding: "5px 0" }}>
                    <i style={{ width: 14, height: 14, borderRadius: 99, background: "var(--acc)", display: "grid", placeItems: "center", marginTop: 2 }}><svg viewBox="0 0 12 12" width={8} height={8} aria-hidden="true"><path d="M2.5 6.2l2.3 2.3 4.7-5" fill="none" stroke="#fff" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" /></svg></i>
                    <span><b style={{ fontWeight: 500 }}>{x[0]}</b> <span style={{ opacity: 0.7 }}>{x[1]}</span></span>
                  </div>
                ))}
              </div>
              <div style={{ marginTop: "auto", borderTop: "1px solid rgba(255,255,255,.14)", paddingTop: 10, fontSize: 11, opacity: 0.75 }}>Só é manual: o valor de cada conta, as despesas avulsas e marcar o que foi pago.</div>
            </div>
          </div>
        </>
      )}

      <div className="row c2">
        <div className="g">
          <div className="hd"><h3>Meta do mês</h3><span style={{ display: "flex", gap: 6, alignItems: "center" }}>{meta > 0 ? <span className={`cp${metaPct >= 100 ? "" : " w"}`}>{Math.round(metaPct)}%</span> : null}<span className="btn l mini" onClick={c.openCfg}>{meta > 0 ? "Editar" : "Definir meta"}</span></span></div>
          {meta > 0 ? (
            <>
              <div style={{ fontSize: 26, fontWeight: 400, marginTop: 6 }}>{R0(sm.fat)} <span style={{ fontSize: 12, color: "var(--mut)" }}>de {R0(meta)}</span></div>
              {(() => {
                const scale = Math.max(meta, sm.fat) * 1.12 || 1;
                const done = (sm.fat / scale) * 100, mk = (meta / scale) * 100;
                return (
                  <div className="fb" style={{ margin: "26px 0 6px" }}>
                    <i className="grad" style={{ width: `${done}%` }} /><i className="ht" style={{ flex: 1 }} />
                    <span className="t" style={{ left: `${mk}%` }}>Meta</span><span className="m" style={{ left: `${mk}%` }} />
                  </div>
                );
              })()}
              <div className="lab" style={{ fontSize: 11 }}>{sm.fat >= meta ? `Meta batida, ${R0(sm.fat - meta)} acima.` : `Faltam ${R0(meta - sm.fat)} em faturamento para bater a meta.`} Recebido até agora: {R0(sm.fatPago)}.</div>
            </>
          ) : <Empty>Defina quanto quer faturar por mês para acompanhar o progresso aqui e no Início.</Empty>}
        </div>
        <div className="g">
          <div className="hd"><h3>Previsão para {monthName(nx).toLowerCase()}</h3>{fcDelta !== null && fc.total > 0 ? <span className={`cp${fcDelta < 0 ? " w" : ""}`}>{fcDelta < 0 ? "−" : "+"} {Math.abs(Math.round(fcDelta))}%</span> : null}</div>
          {fc.total > 0 ? (
            <>
              <div style={{ fontSize: 26, fontWeight: 400, marginTop: 6 }}>{R0(fc.total)}</div>
              <div style={{ display: "flex", height: 9, borderRadius: 99, overflow: "hidden", margin: "14px 0 8px", gap: 2 }}>
                {fc.mensalidades > 0 ? <i style={{ width: `${(fc.mensalidades / fc.total) * 100}%`, background: "#0f766e" }} /> : null}
                {fc.pipeline > 0 ? <i style={{ width: `${(fc.pipeline / fc.total) * 100}%`, background: "#14a394", opacity: 0.6 }} /> : null}
                {fc.avulsos > 0 ? <i className="ht" style={{ width: `${(fc.avulsos / fc.total) * 100}%` }} /> : null}
              </div>
              <div className="lab" style={{ fontSize: 11 }}>
                {R0(fc.mensalidades)} em mensalidades · {R0(fc.pipeline)} do Pipeline ({plural(fc.nDeals, "negócio em aberto", "negócios em aberto")}, pela chance de cada etapa) · {R0(fc.avulsos)} em avulsos agendados
              </div>
            </>
          ) : <Empty>Sem previsão ainda. Ela soma as mensalidades ativas, os avulsos agendados e os negócios em aberto do Pipeline.</Empty>}
        </div>
      </div>
    </div>
  );
}

/* ═════════════════════ A receber ═════════════════════ */
type F4 = "all" | "pago" | "em aberto" | "atrasado";
function waLink(tel: string | undefined, msg: string): string | null {
  const d = (tel ?? "").replace(/\D/g, "");
  if (d.length < 10) return null;
  return `https://wa.me/${d.length <= 11 ? "55" + d : d}?text=${encodeURIComponent(msg)}`;
}
function DueCell({ venc, st, today, pagoEm }: { venc: string; st: Status; today: string; pagoEm?: string }) {
  return (
    <span style={{ fontSize: 12, ...(st === "atrasado" ? { color: RED, fontWeight: 600 } : {}) }}>
      {dm(venc)}{st === "atrasado" ? ` · ${diffDays(venc, today)}d` : ""}
      {st === "pago" && pagoEm ? <small className="lab" style={{ display: "block", fontSize: 10, fontWeight: 400 }}>pago em {dm(pagoEm)}</small> : null}
    </span>
  );
}

function Receber({ c }: { c: Ctx }) {
  const [f, setF] = useState<F4>("all");
  const [q, setQ] = useState("");
  const st = (r: RecRow) => statusOf(r.data, c.today);
  const count = (s: Status) => c.recList.filter((r) => st(r) === s).length;
  const tot = (s: Status) => c.recList.filter((r) => st(r) === s).reduce((a, r) => a + r.data.valor, 0);
  const qq = q.trim().toLowerCase();
  const rows = c.recList.filter((r) => (f === "all" || st(r) === f) && (!qq || `${r.data.cliente} ${r.data.descricao}`.toLowerCase().includes(qq)));
  const cols = "34px 1.5fr 1fr 96px 86px 92px 250px";
  const exportar = () => downloadCsv(`a-receber-${c.ym}.csv`, [["Cliente", "Serviço", "Categoria", "Valor", "Vencimento", "Status", "Pago em", "Recorrente"], ...rows.map((r) => [r.data.cliente, r.data.descricao, r.data.categoria, r.data.valor, dmy(r.data.vencimento), st(r), r.data.pagoEm ? dmy(r.data.pagoEm) : "", r.data.recorrente ? "sim" : "não"])]);
  return (
    <div className="g">
      <div className="hd" style={{ flexWrap: "wrap", gap: 8 }}>
        <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
          <input className="in" style={{ margin: 0, width: 200, minHeight: 0, padding: "8px 12px" }} placeholder="Buscar cliente…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar cliente" />
          <Seg value={f} onChange={setF} options={[{ value: "all", label: `Todos · ${c.recList.length}` }, { value: "pago", label: `Pagos · ${count("pago")}` }, { value: "em aberto", label: `Em aberto · ${count("em aberto")}` }, { value: "atrasado", label: `Atrasados · ${count("atrasado")}` }]} />
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          {rows.length ? <span className="btn l" style={{ cursor: "pointer" }} onClick={exportar}>Exportar</span> : null}
        </div>
      </div>
      {c.recList.length === 0 ? (
        <Empty>Nenhuma conta a receber em {monthLabel(c.ym).toLowerCase()}{c.filtered ? " com estes filtros" : ""}.<div style={{ marginTop: 10 }}><button className="bd" style={{ background: "var(--acc)" }} onClick={c.newRec}>+ A receber</button></div></Empty>
      ) : (
        <div className="fscroll">
          <div style={{ minWidth: 900 }}>
            <div className="lcr lab" style={{ gridTemplateColumns: cols, fontSize: 10.5, border: 0, paddingBottom: 2, marginTop: 8 }}><span /><span>Cliente</span><span>Serviço</span><span>Valor</span><span>Vencimento</span><span>Status</span><span /></div>
            {rows.length === 0 ? <Empty>Nada encontrado com esta busca ou filtro.</Empty> : null}
            {rows.map((r) => {
              const s = st(r);
              const deal = r.data.dealId ? c.dealById.get(r.data.dealId) : undefined;
              const wa = s !== "pago" ? waLink(deal?.telefone, `Olá! Passando para lembrar ${r.data.descricao ? `de "${r.data.descricao}"` : "da sua fatura"} no valor de ${R(r.data.valor)}, com vencimento em ${dmy(r.data.vencimento)}.`) : null;
              return (
                <div key={r.id} className="lcr" style={{ gridTemplateColumns: cols, opacity: c.busy === r.id ? 0.5 : 1 }}>
                  <Logo title={r.data.cliente} photoUrl={c.photoOf(r.data.cliente)} size={34} />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.data.cliente}</div>
                    <div className="lab" style={{ fontSize: 10.5 }}>
                      {r.data.categoria} · <span className={`au${r.data.recorrente ? "" : " m"}`}>{r.data.recorrente ? "recorrente" : "avulso"}</span>
                      {r.data.dealId ? <> · <Link className="lnk" href={`/pipeline?deal=${encodeURIComponent(r.data.dealId)}`}>ver negócio</Link></> : null}
                    </div>
                  </div>
                  <span style={{ fontSize: 12, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={r.data.descricao}>{r.data.descricao || "—"}</span>
                  <b style={{ fontSize: 12.5, fontWeight: 500 }}>{R(r.data.valor)}</b>
                  <DueCell venc={r.data.vencimento} st={s} today={c.today} pagoEm={r.data.pagoEm} />
                  <span className={`cp ${CHIP[s]}`} style={{ justifySelf: "start" }}>{s}</span>
                  <span style={{ display: "flex", gap: 4, justifyContent: "flex-end" }}>
                    {s === "pago" ? <span className="btn l mini" onClick={() => c.undoRec(r)}>Desfazer</span> : <span className="btn a mini" onClick={() => c.payRec(r)}>Marcar pago</span>}
                    {wa ? <a className="btn l mini" style={{ color: GREEN, textDecoration: "none" }} href={wa} target="_blank" rel="noopener noreferrer">Cobrar no WhatsApp</a> : null}
                    <span className="btn l mini" onClick={() => c.editRec(r)}>Editar</span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
      <div className="hd" style={{ borderTop: "1px solid var(--line)", marginTop: 4, paddingTop: 12, fontSize: 12.5, flexWrap: "wrap", gap: 6 }}>
        <span className="lab">{plural(new Set(c.recList.map((r) => r.data.cliente)).size, "cliente", "clientes")} · {plural(c.recList.length, "lançamento", "lançamentos")}</span>
        <span>Mensalidades: <b style={{ fontWeight: 600 }}>{R(c.mrr.total)}</b> · Recebido: <b style={{ fontWeight: 600, color: GREEN }}>{R(tot("pago"))}</b> · Em aberto: <b style={{ fontWeight: 600, color: AMBER }}>{R(tot("em aberto"))}</b> · Atrasado: <b style={{ fontWeight: 600, color: RED }}>{R(tot("atrasado"))}</b></span>
      </div>
    </div>
  );
}

/* ═════════════════════ A pagar ═════════════════════ */
function Pagar({ c }: { c: Ctx }) {
  const [f, setF] = useState<F4>("all");
  const st = (p: PagRow) => statusOf(p.data, c.today);
  const count = (s: Status) => c.pagList.filter((p) => st(p) === s).length;
  const rows = c.pagList.filter((p) => f === "all" || st(p) === f);
  const total = c.pagList.reduce((a, p) => a + p.data.valor, 0);
  const pago = c.pagList.filter((p) => p.data.status === "pago").reduce((a, p) => a + p.data.valor, 0);
  const cols = "1.5fr 1fr 1fr 96px 80px 76px 92px 170px";
  const exportar = () => downloadCsv(`a-pagar-${c.ym}.csv`, [["Despesa", "Fornecedor", "Categoria", "Valor", "Vencimento", "Tipo", "Status", "Pago em", "Cliente vinculado"], ...rows.map((p) => [p.data.descricao, p.data.fornecedor ?? "", p.data.categoria, p.data.valor, dmy(p.data.vencimento), p.data.tipo === "fixa" ? "fixa" : "variável", st(p), p.data.pagoEm ? dmy(p.data.pagoEm) : "", p.data.cliente ?? ""])]);
  return (
    <div className="g">
      <div className="hd" style={{ flexWrap: "wrap", gap: 8 }}>
        <Seg value={f} onChange={setF} options={[{ value: "all", label: `Todas · ${c.pagList.length}` }, { value: "pago", label: `Pagas · ${count("pago")}` }, { value: "em aberto", label: `A pagar · ${count("em aberto")}` }, { value: "atrasado", label: `Atrasadas · ${count("atrasado")}` }]} />
        <div style={{ display: "flex", gap: 6 }}>{rows.length ? <span className="btn l" style={{ cursor: "pointer" }} onClick={exportar}>Exportar</span> : null}</div>
      </div>
      {c.pagList.length === 0 ? (
        <Empty>Nenhuma conta a pagar em {monthLabel(c.ym).toLowerCase()}{c.filtered ? " com estes filtros" : ""}.<div style={{ marginTop: 10 }}><button className="bd" style={{ background: RED_BG }} onClick={c.newPag}>+ A pagar</button></div></Empty>
      ) : (
        <div className="fscroll">
          <div style={{ minWidth: 900 }}>
            <div className="lcr lab" style={{ gridTemplateColumns: cols, fontSize: 10.5, border: 0, paddingBottom: 2, marginTop: 8 }}><span>Despesa</span><span>Fornecedor</span><span>Categoria</span><span>Valor</span><span>Vence</span><span>Tipo</span><span>Status</span><span /></div>
            {rows.length === 0 ? <Empty>Nada neste filtro.</Empty> : null}
            {rows.map((p) => {
              const s = st(p);
              return (
                <div key={p.id} className="lcr" style={{ gridTemplateColumns: cols, opacity: c.busy === p.id ? 0.5 : 1 }}>
                  <span style={{ fontSize: 13, minWidth: 0 }}>
                    <span style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.data.descricao || "—"}</span>
                    {p.data.recorrente || p.data.cliente ? <small className="lab" style={{ fontSize: 10.5 }}>{p.data.recorrente ? <span className="au">recorrente</span> : null}{p.data.recorrente && p.data.cliente ? " · " : ""}{p.data.cliente ? `cliente: ${p.data.cliente}` : ""}</small> : null}
                  </span>
                  <span className="lab" style={{ fontSize: 12, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.data.fornecedor || "—"}</span>
                  <span className="au m" style={{ justifySelf: "start", maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.data.categoria}</span>
                  <b style={{ fontSize: 12.5, fontWeight: 500 }}>{R(p.data.valor)}</b>
                  <DueCell venc={p.data.vencimento} st={s} today={c.today} pagoEm={p.data.pagoEm} />
                  <span className="lab" style={{ fontSize: 11.5 }}>{p.data.tipo === "fixa" ? "fixa" : "variável"}</span>
                  <span className={`cp ${s === "pago" ? "" : "b"}`} style={{ justifySelf: "start" }}>{s === "pago" ? "pago" : s === "atrasado" ? "atrasada" : "a pagar"}</span>
                  <span style={{ display: "flex", gap: 4, justifyContent: "flex-end" }}>
                    {s === "pago" ? <span className="btn l mini" onClick={() => c.undoPag(p)}>Desfazer</span> : <span className="btn a mini" onClick={() => c.payPag(p)}>Marcar pago</span>}
                    <span className="btn l mini" onClick={() => c.editPag(p)}>Editar</span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
      <div className="hd" style={{ borderTop: "1px solid var(--line)", marginTop: 4, paddingTop: 12, fontSize: 12.5, flexWrap: "wrap", gap: 6 }}>
        <span className="lab">{plural(c.pagList.length, "lançamento", "lançamentos")}</span>
        <span>Total: <b style={{ fontWeight: 600 }}>{R(total)}</b> · Pago: <b style={{ fontWeight: 600, color: GREEN }}>{R(pago)}</b> · A pagar: <b style={{ fontWeight: 600, color: RED }}>{R(total - pago)}</b></span>
      </div>
    </div>
  );
}

/* ═════════════════════ Movimentações ═════════════════════ */
function Movs({ c }: { c: Ctx }) {
  const [f, setF] = useState<"all" | "in" | "out">("all");
  const [q, setQ] = useState("");
  const start = `${c.ym}-01`;
  const all = useMemo(() => movements(c.recs, c.pags), [c.recs, c.pags]);
  const inicial = useMemo(() => val(c.cfg.saldoInicial) + all.filter((m) => m.data < start).reduce((a, m) => a + m.valor, 0), [all, start, c.cfg]);
  const month = useMemo(() => { let s = inicial; return all.filter((m) => ymOf(m.data) === c.ym).map((m) => ({ ...m, saldo: (s += m.valor) })); }, [all, c.ym, inicial]);
  const qq = q.trim().toLowerCase();
  const rows = month.filter((m) => (f === "all" || m.kind === f) && (!qq || `${m.descricao} ${m.quem} ${m.categoria}`.toLowerCase().includes(qq)));
  const cols = "70px 1.6fr 1fr 1fr 110px 110px";
  const exportar = () => downloadCsv(`movimentacoes-${c.ym}.csv`, [["Data", "Tipo", "Descrição", "Cliente / fornecedor", "Categoria", "Valor", "Saldo"], ...rows.map((m) => [dmy(m.data), m.kind === "in" ? "Entrada" : "Saída", m.descricao, m.quem, m.categoria, m.valor, m.saldo])]);
  return (
    <div className="g">
      <div className="hd" style={{ flexWrap: "wrap", gap: 8 }}>
        <div><h3>Movimentações</h3><div className="lab" style={{ fontSize: 10.5 }}>Tudo que entrou e saiu em {monthLabel(c.ym).toLowerCase()}, em ordem de data</div></div>
        <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
          <input className="in" style={{ margin: 0, width: 190, minHeight: 0, padding: "8px 12px" }} placeholder="Buscar…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar movimentação" />
          <Seg value={f} onChange={setF} options={[{ value: "all", label: "Tudo" }, { value: "in", label: "Entradas" }, { value: "out", label: "Saídas" }]} />
          <span className="btn l" style={{ cursor: rows.length ? "pointer" : "default", opacity: rows.length ? 1 : 0.5 }} onClick={() => { if (rows.length) exportar(); }}>Exportar CSV</span>
        </div>
      </div>
      <div className="fscroll">
        <div style={{ minWidth: 760 }}>
          <div className="lcr lab" style={{ gridTemplateColumns: cols, fontSize: 10.5, border: 0, paddingBottom: 2, marginTop: 8 }}><span>Data</span><span>Descrição</span><span>Cliente / fornecedor</span><span>Categoria</span><span style={{ textAlign: "right" }}>Valor</span><span style={{ textAlign: "right" }}>Saldo</span></div>
          <div className="lcr" style={{ gridTemplateColumns: cols }}><span className="lab" style={{ fontSize: 12 }}>{dm(start)}</span><span style={{ fontSize: 13 }}>Saldo inicial</span><span /><span /><span /><b style={{ fontSize: 12.5, fontWeight: 500, textAlign: "right", color: inicial < 0 ? RED : undefined }}>{inicial < 0 ? "− " : ""}{R(Math.abs(inicial))}</b></div>
          {rows.map((m) => (
            <div key={m.id} className="lcr" style={{ gridTemplateColumns: cols }}>
              <span className="lab" style={{ fontSize: 12 }}>{dm(m.data)}</span>
              <span style={{ fontSize: 13, minWidth: 0 }}>{m.descricao} {m.recorrente ? <span className="au">recorrente</span> : null}{m.dealId ? <> <Link className="lnk" style={{ fontSize: 10.5 }} href={`/pipeline?deal=${encodeURIComponent(m.dealId)}`}>ver negócio</Link></> : null}</span>
              <span className="lab" style={{ fontSize: 12, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.quem || "—"}</span>
              <span className="au m" style={{ justifySelf: "start", maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.categoria}</span>
              <b style={{ fontSize: 12.5, fontWeight: 600, textAlign: "right", color: m.valor > 0 ? GREEN : RED }}>{signed(m.valor)}</b>
              <b style={{ fontSize: 12.5, fontWeight: 500, textAlign: "right", color: m.saldo < 0 ? RED : undefined }}>{m.saldo < 0 ? "− " : ""}{R(Math.abs(m.saldo))}</b>
            </div>
          ))}
        </div>
      </div>
      {rows.length === 0 ? <Empty>{month.length ? "Nada encontrado com esta busca ou filtro." : "Nenhuma movimentação neste mês. Uma conta aparece aqui quando é marcada como paga."}</Empty> : null}
    </div>
  );
}

/* ═════════════════════ Fluxo de caixa ═════════════════════ */
function Fluxo({ c }: { c: Ctx }) {
  const cf = useMemo(() => cashFlow(c.recs, c.pags, c.cfg, c.ym, c.today), [c.recs, c.pags, c.cfg, c.ym, c.today]);
  const up = useMemo(() => upcoming(c.recs, c.pags, c.today), [c.recs, c.pags, c.today]);
  const start = `${c.ym}-01`;
  const inicial = useMemo(() => saldoAte(c.recs, c.pags, c.cfg, `${addMonths(c.ym, -1)}-${pad(daysIn(addMonths(c.ym, -1)))}`), [c.recs, c.pags, c.cfg, c.ym]);
  const hasFlow = cf.buckets.some((b) => b.entradas || b.saidas);
  const neg = (n: number) => `${n < 0 ? "− " : ""}${R0(Math.abs(n))}`;
  return (
    <div>
      <div className="row c4">
        <div className="g kv"><span className="lab">Saldo em {dm(start)}</span><b style={{ color: inicial < 0 ? RED : undefined }}>{neg(inicial)}</b></div>
        <div className="g kv"><span className="lab">Entradas</span><b style={{ color: "var(--acc)" }}>{R0(c.sm.recebido)}</b></div>
        <div className="g kv"><span className="lab">Saídas</span><b style={{ color: RED }}>{R0(c.sm.pago)}</b></div>
        <div className="g kv dkc"><span className="lab" style={{ color: "rgba(255,255,255,.6)" }}>{c.ym < c.curYm ? "Saldo no fim do mês" : "Saldo hoje"}</span><b>{neg(c.saldo)}</b></div>
      </div>
      <div className="row" style={{ gridTemplateColumns: "1.6fr 1fr", alignItems: "start" }}>
        <div className="g">
          <div className="hd"><div><h3>Fluxo de caixa</h3><div className="lab" style={{ fontSize: 10.5 }}>Por semana · a linha é o saldo acumulado · a parte clara é previsão</div></div>
            <span className="lab" style={{ fontSize: 10.5 }}><i className="lgd" style={{ background: "#0f766e", borderRadius: 9 }} />Entradas <i className="lgd" style={{ background: RED_BG, borderRadius: 9, marginLeft: 8 }} />Saídas</span></div>
          {hasFlow || cf.inicial ? <FlowChart buckets={cf.buckets} /> : <Empty>Sem entradas ou saídas neste período. Lance contas com vencimento neste mês para ver o fluxo e a previsão.</Empty>}
        </div>
        <div className="g">
          <h3>Próximos 30 dias</h3>
          <div className="lab" style={{ fontSize: 10.5 }}>O que já está previsto para entrar e sair</div>
          <div style={{ marginTop: 6 }}>
            {up.length === 0 ? <Empty>Nada em aberto para os próximos 30 dias.</Empty> : null}
            {up.slice(0, 12).map((x) => (
              <div key={x.id} className="tk" style={{ gridTemplateColumns: "1fr auto" }}>
                <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{x.titulo}<small className={x.atrasado ? "l" : ""}>{x.sub}</small></span>
                <b style={{ fontWeight: 600, fontSize: 12.5, color: x.valor > 0 ? GREEN : RED }}>{signed(x.valor)}</b>
              </div>
            ))}
            {up.length > 12 ? <div className="lab" style={{ textAlign: "center", fontSize: 11, marginTop: 8 }}>+ {up.length - 12} contas</div> : null}
            {up.length ? <div className="hd" style={{ borderTop: "1px solid var(--line)", paddingTop: 10, marginTop: 4, fontSize: 12.5 }}><span className="lab">Saldo previsto do período</span><b style={{ fontWeight: 600, color: up.reduce((a, x) => a + x.valor, 0) < 0 ? RED : GREEN }}>{signed(up.reduce((a, x) => a + x.valor, 0))}</b></div> : null}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ═════════════════════ DRE ═════════════════════ */
function DreTab({ c }: { c: Ctx }) {
  const [per, setPer] = useState<"1" | "3" | "12">("1");
  const n = Number(per);
  const cur = useMemo(() => dre(c.recs, c.pags, c.cfg, monthsBack(c.ym, n)), [c.recs, c.pags, c.cfg, c.ym, n]);
  const ant = useMemo(() => dre(c.recs, c.pags, c.cfg, monthsBack(c.ym, n, n)), [c.recs, c.pags, c.cfg, c.ym, n]);
  const range = (off: number) => { const ms = monthsBack(c.ym, n, off); return n === 1 ? monthName(ms[0]) : `${monthShort(ms[0])}/${ms[0].slice(2, 4)} – ${monthShort(ms[n - 1])}/${ms[n - 1].slice(2, 4)}`; };
  const pct = val(c.cfg.impostoPct);
  // [rótulo, atual, anterior, tipo: 0 detalhe · 1 subtotal · 2 resultado · 3 título de grupo]
  type Line = [string, number, number, 0 | 1 | 2 | 3];
  const lines: Line[] = [["Receita bruta", cur.bruta, ant.bruta, 1], [`(−) Impostos sobre a receita${pct > 0 ? ` (${pct.toLocaleString("pt-BR")}%)` : ""}`, -cur.impostos, -ant.impostos, 0], ["Receita líquida", cur.liquida, ant.liquida, 1]];
  const group = (nome: string, a: Map<string, number>, b: Map<string, number>) => {
    const cats = [...new Set([...a.keys(), ...b.keys()])].sort((x, y) => (a.get(y) ?? 0) - (a.get(x) ?? 0));
    if (!cats.length) return;
    const ta = [...a.values()].reduce((s, v) => s + v, 0), tb = [...b.values()].reduce((s, v) => s + v, 0);
    lines.push([nome, -ta, -tb, 3]);
    for (const k of cats) lines.push([`(−) ${k}`, -(a.get(k) ?? 0), -(b.get(k) ?? 0), 0]);
  };
  group("Despesas fixas", cur.fixas, ant.fixas);
  group("Despesas variáveis", cur.variaveis, ant.variaveis);
  lines.push([n === 1 ? "Resultado do mês" : "Resultado do período", cur.resultado, ant.resultado, 2]);
  const cols = "1.8fr 1fr 1fr 1fr";
  const has = cur.bruta || cur.despesas || ant.bruta || ant.despesas;
  const money = (v: number) => `${v < 0 ? "− " : ""}${R(Math.abs(v))}`;
  const exportar = () => downloadCsv(`dre-${c.ym}.csv`, [["Linha", range(0), range(n)], ...lines.map((l) => [l[0], l[1], l[2]] as (string | number)[]), ["Margem (%)", Math.round(cur.margem), Math.round(ant.margem)]]);
  return (
    <div className="g">
      <div className="hd" style={{ flexWrap: "wrap", gap: 8 }}>
        <div><h3>DRE · demonstrativo de resultado</h3><div className="lab" style={{ fontSize: 10.5 }}>Quanto a agência ganhou de verdade no período, linha por linha · pelo vencimento das contas</div></div>
        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
          <Seg value={per} onChange={setPer} options={[{ value: "1", label: "Mês" }, { value: "3", label: "Trimestre" }, { value: "12", label: "Ano" }]} />
          {has ? <span className="btn l" style={{ cursor: "pointer" }} onClick={exportar}>Exportar CSV</span> : null}
        </div>
      </div>
      {!has ? <Empty>Sem receitas nem despesas neste período. O DRE se monta sozinho com as contas a receber e a pagar.</Empty> : (
        <div className="fscroll" style={{ marginTop: 10 }}>
          <div style={{ minWidth: 560 }}>
            <div className="lcr lab" style={{ gridTemplateColumns: cols, fontSize: 10.5, border: 0, paddingBottom: 2 }}><span /><span style={{ textAlign: "right" }}>{range(0)}</span><span style={{ textAlign: "right" }}>{range(n)}</span><span style={{ textAlign: "right" }}>Variação</span></div>
            {lines.map((d) => {
              const v = d[3] === 2 ? (d[2] ? Math.round(((d[1] - d[2]) / Math.abs(d[2])) * 100) : null) : d[2] ? Math.round(((Math.abs(d[1]) - Math.abs(d[2])) / Math.abs(d[2])) * 100) : null;
              const good = v === null ? false : d[3] === 2 ? v > 0 : d[1] < 0 || (d[1] === 0 && d[2] < 0) ? v < 0 : v > 0;
              const bold = d[3] !== 0;
              return (
                <div key={d[0]} className="lcr" style={{ gridTemplateColumns: cols, ...(d[3] === 2 ? { background: "var(--sub)", borderRadius: 12, padding: "12px 10px", border: 0, marginTop: 6 } : {}) }}>
                  <span style={{ fontSize: d[3] === 3 ? 11 : 13, ...(d[3] === 3 ? { color: "var(--mut)", letterSpacing: ".05em", textTransform: "uppercase" as const } : bold ? { fontWeight: 600 } : { paddingLeft: 14, color: "var(--mut)" }) }}>{d[0]}</span>
                  <b style={{ textAlign: "right", fontSize: d[3] === 2 ? 16 : 13, fontWeight: d[3] === 0 ? 400 : d[3] === 3 ? 500 : 600, color: d[1] < 0 ? RED : d[3] === 2 ? GREEN : undefined }}>{money(d[1])}</b>
                  <span style={{ textAlign: "right", fontSize: 12.5, color: "var(--mut)" }}>{money(d[2])}</span>
                  <span style={{ textAlign: "right", fontSize: 12, color: v === null || v === 0 ? "var(--mut)" : good ? GREEN : RED }}>{v === null ? "—" : `${v > 0 ? "+" : ""}${v}%`}</span>
                </div>
              );
            })}
            <div className="hd" style={{ marginTop: 10, fontSize: 12.5 }}><span className="lab">Margem {n === 1 ? "do mês" : "do período"}</span><span><b style={{ fontWeight: 600 }}>{cur.bruta > 0 ? `${Math.round(cur.margem)}%` : "—"}</b> <span className="lab">· {range(n).toLowerCase()} {ant.bruta > 0 ? `${Math.round(ant.margem)}%` : "—"}</span></span></div>
          </div>
        </div>
      )}
      <div className="lab" style={{ fontSize: 10.5, marginTop: 10 }}>
        {pct > 0 ? `Impostos calculados em ${pct.toLocaleString("pt-BR")}% da receita bruta. Despesas lançadas na categoria “Impostos” ficam fora das linhas para não contar duas vezes.` : "Nenhum percentual de imposto definido: valem as despesas lançadas na categoria “Impostos”."}{" "}
        <span className="lnk" onClick={c.openCfg}>Alterar percentual</span>
      </div>
    </div>
  );
}

/* ═════════════════════ Metas ═════════════════════ */
function Metas({ c }: { c: Ctx }) {
  const [d, setD] = useState<CfgDraft>(() => draftOf(c.cfg));
  const [state, setState] = useState<"idle" | "saving" | "ok" | "err">("idle");
  const base = useRef(c.cfg);
  useEffect(() => { if (base.current !== c.cfg) { base.current = c.cfg; setD(draftOf(c.cfg)); } }, [c.cfg]);
  const next = cfgOf(d, c.cfg);
  const dirty = next.metaMensal !== val(c.cfg.metaMensal) || next.impostoPct !== val(c.cfg.impostoPct) || val(next.saldoInicial) !== val(c.cfg.saldoInicial);
  const set = (k: keyof CfgDraft) => (e: React.ChangeEvent<HTMLInputElement>) => { setD({ ...d, [k]: e.target.value }); setState("idle"); };
  const save = async () => { setState("saving"); try { await c.saveCfg(next); setState("ok"); } catch { setState("err"); } };
  const pct = next.metaMensal > 0 ? Math.round((c.sm.fat / next.metaMensal) * 100) : null;
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (dirty) save(); }}>
      <div className="row c3" style={{ alignItems: "stretch" }}>
        <div className="g" style={{ marginBottom: 0 }}>
          <h3>Meta de faturamento</h3><div className="lab" style={{ fontSize: 11 }}>Aparece no Início e na Visão geral</div>
          <label><span className="fd">Meta mensal (R$)</span><input className="in" inputMode="decimal" value={d.meta} onChange={set("meta")} placeholder="0" /></label>
          <div className="tg" style={{ fontSize: 12.5, marginTop: 12 }}><span>Faturamento de {monthName(c.ym).toLowerCase()}<small>Contas que vencem no mês, pagas ou não</small></span><b style={{ fontWeight: 600 }}>{R0(c.sm.fat)}{pct !== null ? <span className="lab" style={{ fontWeight: 400 }}> · {pct}%</span> : null}</b></div>
        </div>
        <div className="g" style={{ marginBottom: 0 }}>
          <h3>Impostos sobre a receita</h3><div className="lab" style={{ fontSize: 11 }}>Usado no DRE para chegar à receita líquida</div>
          <label><span className="fd">Percentual (%)</span><input className="in" inputMode="decimal" value={d.imposto} onChange={set("imposto")} placeholder="Ex.: 6" /></label>
          <div className="tg" style={{ fontSize: 12.5, marginTop: 12 }}><span>Imposto estimado no mês<small>{next.impostoPct > 0 ? `${next.impostoPct.toLocaleString("pt-BR")}% de ${R0(c.sm.fat)}` : "Defina o percentual para calcular"}</small></span><b style={{ fontWeight: 600, color: next.impostoPct > 0 ? RED : undefined }}>{next.impostoPct > 0 ? R0((c.sm.fat * next.impostoPct) / 100) : "—"}</b></div>
        </div>
        <div className="g" style={{ marginBottom: 0 }}>
          <h3>Caixa</h3><div className="lab" style={{ fontSize: 11 }}>Ponto de partida do saldo e do fluxo de caixa</div>
          <label><span className="fd">Saldo inicial (R$)</span><input className="in" inputMode="decimal" value={d.saldo} onChange={set("saldo")} placeholder="0" /></label>
          <div className="tg" style={{ fontSize: 12.5, marginTop: 12 }}><span>Saldo em caixa hoje<small>Saldo inicial + recebido − pago</small></span><b style={{ fontWeight: 600, color: c.saldo < 0 ? RED : undefined }}>{c.saldo < 0 ? "− " : ""}{R0(Math.abs(c.saldo))}</b></div>
        </div>
      </div>
      <div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 14 }}>
        <button type="submit" className="bd" style={{ background: "var(--acc)", opacity: dirty && state !== "saving" ? 1 : 0.5 }} disabled={!dirty || state === "saving"}>{state === "saving" ? "Salvando…" : "Salvar metas"}</button>
        {state === "ok" && !dirty ? <span className="lab" style={{ color: GREEN }}>Metas salvas.</span> : null}
        {state === "err" ? <span className="lab" style={{ color: RED }}>Não foi possível salvar. Tente de novo.</span> : null}
      </div>
    </form>
  );
}
