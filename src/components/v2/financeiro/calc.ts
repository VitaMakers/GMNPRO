/**
 * Contas do módulo Financeiro (visual v2). Tudo aqui é função pura: recebe os
 * registros (`fin_receber`, `fin_pagar`, `fin_config`, `deal`) e devolve os
 * números que a tela mostra. Nada é guardado pronto — é sempre calculado.
 *
 * Dois jeitos de olhar o mês (os dois aparecem na tela):
 *  - COMPETÊNCIA: a conta pertence ao mês do VENCIMENTO (faturamento, despesas, DRE, meta).
 *  - CAIXA: a conta pertence ao dia em que foi PAGA (`pagoEm`) — movimentações,
 *    saldo, entradas e saídas, fluxo de caixa, "lucro realizado".
 *
 * REGRA DAS CONTAS RECORRENTES (mensalidades e despesas fixas):
 *  Uma conta recorrente representa uma série mensal, mas só existe UM registro
 *  por ocorrência. Enquanto a série está ativa há sempre exatamente uma
 *  ocorrência "em aberto". Quando a ocorrência atual é marcada como paga,
 *  gravamos `pagoEm` e criamos sozinhos a ocorrência do mês seguinte (mesmos
 *  dados, vencimento no mesmo dia do mês seguinte, "em aberto"). Desfazer o
 *  pagamento apaga a ocorrência seguinte se ela ainda estiver em aberto.
 *  Excluir a ocorrência em aberto encerra a série (as pagas ficam no histórico).
 *  Para ligar as ocorrências usamos dois campos extras, opcionais, no registro:
 *  `serieId` (o id do primeiro registro da série) e `diaBase` (dia original do
 *  vencimento, para 31 → 28 → 31 não "escorregar" depois de fevereiro).
 */
import type { Deal, FinConfig, FinPagar, FinReceber, PipelineStage } from "@/lib/v2types";

export type Rec = FinReceber & { serieId?: string; diaBase?: number };
/** `cliente` (opcional) liga a despesa a um cliente → entra no lucro por cliente. */
export type Pag = FinPagar & { serieId?: string; diaBase?: number; cliente?: string };
/** `saldoInicial` (opcional): quanto havia em caixa antes do primeiro lançamento. */
export type Cfg = FinConfig & { saldoInicial?: number };

export interface Row<T> { id: string; data: T; created_at: string }
export type RecRow = Row<Rec>;
export type PagRow = Row<Pag>;

export type Status = "pago" | "em aberto" | "atrasado";

/* ───────────── datas (sempre no fuso do navegador, formato YYYY-MM-DD) ───────────── */
export const pad = (n: number) => String(n).padStart(2, "0");
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayStr = () => ymd(new Date());
export const ymOf = (s: string) => s.slice(0, 7);
export function addMonths(ym: string, n: number): string {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}
export function daysIn(ym: string): number {
  const [y, m] = ym.split("-").map(Number);
  return new Date(y, m, 0).getDate();
}
export function addDays(s: string, n: number): string {
  const [y, m, d] = s.split("-").map(Number);
  return ymd(new Date(y, m - 1, d + n));
}
/** b − a, em dias. */
export function diffDays(a: string, b: string): number {
  const p = (s: string) => { const [y, m, d] = s.split("-").map(Number); return Date.UTC(y, m - 1, d); };
  return Math.round((p(b) - p(a)) / 86400000);
}
/** Vencimento da próxima ocorrência de uma conta recorrente (ver regra no topo). */
export function nextDue(venc: string, diaBase?: number): string {
  const ym = addMonths(ymOf(venc), 1);
  const day = Math.min(diaBase && diaBase > 0 ? diaBase : Number(venc.slice(8, 10)), daysIn(ym));
  return `${ym}-${pad(day)}`;
}
export const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
export const monthName = (ym: string) => MESES[Number(ym.slice(5, 7)) - 1] ?? "";
export const monthLabel = (ym: string) => `${monthName(ym)} de ${ym.slice(0, 4)}`;
export const monthShort = (ym: string) => monthName(ym).slice(0, 3);
export const dm = (s: string) => `${s.slice(8, 10)}/${s.slice(5, 7)}`;
export const dmy = (s: string) => `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`;

/* ───────────── normalização (registros podem vir de outros módulos) ───────────── */
const DATE_RE = /^\d{4}-\d{2}-\d{2}/;
export const val = (n: unknown): number => { const v = typeof n === "number" ? n : Number(n); return Number.isFinite(v) ? v : 0; };
function fixDate(s: unknown, fallback: string): string {
  return typeof s === "string" && DATE_RE.test(s) ? s.slice(0, 10) : fallback;
}
export function normRec(r: Row<Rec>): RecRow {
  const d = r.data ?? ({} as Rec);
  const venc = fixDate(d.vencimento, fixDate(r.created_at, todayStr()));
  const status = d.status === "pago" ? "pago" : "em aberto";
  return { id: r.id, created_at: r.created_at, data: { ...d, cliente: String(d.cliente ?? "").trim() || "Sem cliente", descricao: String(d.descricao ?? ""), categoria: String(d.categoria ?? "").trim() || "Outros", valor: val(d.valor), vencimento: venc, recorrente: !!d.recorrente, status, pagoEm: status === "pago" ? fixDate(d.pagoEm, venc) : undefined } };
}
export function normPag(r: Row<Pag>): PagRow {
  const d = r.data ?? ({} as Pag);
  const venc = fixDate(d.vencimento, fixDate(r.created_at, todayStr()));
  const status = d.status === "pago" ? "pago" : "em aberto";
  return { id: r.id, created_at: r.created_at, data: { ...d, descricao: String(d.descricao ?? ""), categoria: String(d.categoria ?? "").trim() || "Outros", valor: val(d.valor), vencimento: venc, tipo: d.tipo === "variavel" ? "variavel" : "fixa", recorrente: !!d.recorrente, status, pagoEm: status === "pago" ? fixDate(d.pagoEm, venc) : undefined } };
}

/** "atrasado" nunca é gravado: é "em aberto" com vencimento antes de hoje. */
export function statusOf(d: { status: "pago" | "em aberto"; vencimento: string }, today: string): Status {
  if (d.status === "pago") return "pago";
  return d.vencimento < today ? "atrasado" : "em aberto";
}
/** Dia em que o dinheiro entrou/saiu de fato (só para contas pagas). */
export const paidOn = (d: { status: string; pagoEm?: string; vencimento: string }): string | null => (d.status === "pago" ? d.pagoEm ?? d.vencimento : null);
export const serieKey = (r: { id: string; data: { serieId?: string } }) => r.data.serieId || r.id;

const sum = <T,>(xs: T[], f: (x: T) => number) => xs.reduce((a, x) => a + f(x), 0);

/* ───────────── resumo do mês ───────────── */
export interface MonthSummary {
  fat: number; fatPago: number; fatAberto: number; fatAtrasado: number; nAberto: number; nAtrasado: number;
  desp: number; despPago: number; despAberto: number;
  recebido: number; pago: number; clientes: number; ticket: number;
}
export function monthSummary(recs: RecRow[], pags: PagRow[], ym: string, today: string): MonthSummary {
  const rc = recs.filter((r) => ymOf(r.data.vencimento) === ym);
  const pg = pags.filter((p) => ymOf(p.data.vencimento) === ym);
  const st = (r: RecRow) => statusOf(r.data, today);
  const fat = sum(rc, (r) => r.data.valor);
  const clientes = new Set(rc.map((r) => r.data.cliente)).size;
  return {
    fat,
    fatPago: sum(rc.filter((r) => st(r) === "pago"), (r) => r.data.valor),
    fatAberto: sum(rc.filter((r) => st(r) === "em aberto"), (r) => r.data.valor),
    fatAtrasado: sum(rc.filter((r) => st(r) === "atrasado"), (r) => r.data.valor),
    nAberto: rc.filter((r) => st(r) === "em aberto").length,
    nAtrasado: rc.filter((r) => st(r) === "atrasado").length,
    desp: sum(pg, (p) => p.data.valor),
    despPago: sum(pg.filter((p) => p.data.status === "pago"), (p) => p.data.valor),
    despAberto: sum(pg.filter((p) => p.data.status !== "pago"), (p) => p.data.valor),
    recebido: sum(recs.filter((r) => { const d = paidOn(r.data); return !!d && ymOf(d) === ym; }), (r) => r.data.valor),
    pago: sum(pags.filter((p) => { const d = paidOn(p.data); return !!d && ymOf(d) === ym; }), (p) => p.data.valor),
    clientes,
    ticket: clientes ? fat / clientes : 0,
  };
}

/** Saldo em caixa até o fim do dia `date` (saldo inicial + tudo que foi pago até lá). */
export function saldoAte(recs: RecRow[], pags: PagRow[], cfg: Cfg, date: string): number {
  return val(cfg.saldoInicial)
    + sum(recs, (r) => { const d = paidOn(r.data); return d && d <= date ? r.data.valor : 0; })
    - sum(pags, (p) => { const d = paidOn(p.data); return d && d <= date ? p.data.valor : 0; });
}

/**
 * Receita recorrente (MRR) de um mês: soma das contas recorrentes que vencem
 * nele. Do mês atual em diante, uma série ativa cuja próxima ocorrência ainda
 * não foi gerada (a atual segue em aberto) conta pelo valor da ocorrência aberta.
 */
export function mrrOf(recs: RecRow[], ym: string, curYm: string): { total: number; series: number } {
  const map = new Map<string, { inMonth: number | null; open: { v: number; ym: string } | null }>();
  for (const r of recs) {
    if (!r.data.recorrente) continue;
    const k = serieKey(r);
    const e = map.get(k) ?? { inMonth: null, open: null };
    if (ymOf(r.data.vencimento) === ym) e.inMonth = (e.inMonth ?? 0) + r.data.valor;
    if (r.data.status !== "pago" && (!e.open || ymOf(r.data.vencimento) > e.open.ym)) e.open = { v: r.data.valor, ym: ymOf(r.data.vencimento) };
    map.set(k, e);
  }
  let total = 0, series = 0;
  for (const e of map.values()) {
    if (e.inMonth !== null) { total += e.inMonth; series++; }
    else if (ym >= curYm && e.open && e.open.ym <= ym) { total += e.open.v; series++; }
  }
  return { total, series };
}

/** Atrasados em aberto (vencidos antes de hoje e até o fim do mês olhado). */
export function overdue(recs: RecRow[], ym: string, today: string) {
  const lim = `${ym}-${pad(daysIn(ym))}`;
  const xs = recs.filter((r) => r.data.status !== "pago" && r.data.vencimento < today && r.data.vencimento <= lim);
  const oldest = xs.reduce<string | null>((a, r) => (!a || r.data.vencimento < a ? r.data.vencimento : a), null);
  return { total: sum(xs, (r) => r.data.valor), n: xs.length, clientes: new Set(xs.map((r) => r.data.cliente)).size, dias: oldest ? diffDays(oldest, today) : 0 };
}

/**
 * Inadimplência: de tudo que venceu nos 12 meses até o mês olhado (e antes de
 * hoje), quanto continua sem pagamento.
 */
export function inadimplencia(recs: RecRow[], ym: string, today: string) {
  const from = `${addMonths(ym, -11)}-01`;
  const lim = `${ym}-${pad(daysIn(ym))}`;
  const due = recs.filter((r) => r.data.vencimento >= from && r.data.vencimento <= lim && r.data.vencimento < today);
  const open = due.filter((r) => r.data.status !== "pago");
  const base = sum(due, (r) => r.data.valor);
  const aberto = sum(open, (r) => r.data.valor);
  return { pct: base ? (aberto / base) * 100 : 0, valor: aberto, clientes: new Set(open.map((r) => r.data.cliente)).size };
}

/* ───────────── histórico mensal (últimos N meses até o mês olhado) ───────────── */
export interface HistPoint { ym: string; entradas: number; saidas: number; fat: number; desp: number; mrr: number; ticket: number; inad: number; saldo: number }
export function history(recs: RecRow[], pags: PagRow[], cfg: Cfg, ym: string, today: string, n = 12): HistPoint[] {
  const curYm = ymOf(today);
  const out: HistPoint[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const m = addMonths(ym, -i);
    const s = monthSummary(recs, pags, m, today);
    const end = `${m}-${pad(daysIn(m))}`;
    out.push({ ym: m, entradas: s.recebido, saidas: s.pago, fat: s.fat, desp: s.desp, mrr: mrrOf(recs, m, curYm).total, ticket: s.ticket, inad: inadimplencia(recs, m, today).pct, saldo: saldoAte(recs, pags, cfg, end < today ? end : today) });
  }
  return out;
}

/* ───────────── despesas por grupo e categoria ───────────── */
const CAT_COLORS: Record<string, string> = { pessoal: "#7c3aed", software: "#d97706", "serviços": "#2563eb", servicos: "#2563eb", impostos: "#475569", marketing: "#be123c", outros: "#0f766e", "custos diretos": "#0f766e" };
const PALETTE = ["#0891b2", "#9333ea", "#ca8a04", "#db2777", "#4f46e5", "#16a34a", "#ea580c"];
export function catColor(cat: string): string {
  const k = cat.trim().toLowerCase();
  if (CAT_COLORS[k]) return CAT_COLORS[k];
  let h = 0;
  for (let i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) >>> 0;
  return PALETTE[h % PALETTE.length];
}
export interface CatLine { cat: string; total: number; pago: number; cor: string }
export interface CatGroup { nome: string; tipo: "fixa" | "variavel"; total: number; cats: CatLine[] }
export function expenseGroups(pags: PagRow[], ym: string): { total: number; groups: CatGroup[] } {
  const inM = pags.filter((p) => ymOf(p.data.vencimento) === ym);
  const groups: CatGroup[] = (["fixa", "variavel"] as const).map((tipo) => {
    const map = new Map<string, CatLine>();
    for (const p of inM) {
      if (p.data.tipo !== tipo) continue;
      const c = map.get(p.data.categoria) ?? { cat: p.data.categoria, total: 0, pago: 0, cor: catColor(p.data.categoria) };
      c.total += p.data.valor;
      if (p.data.status === "pago") c.pago += p.data.valor;
      map.set(p.data.categoria, c);
    }
    const cats = [...map.values()].sort((a, b) => b.total - a.total);
    return { nome: tipo === "fixa" ? "Despesas fixas" : "Despesas variáveis", tipo, total: sum(cats, (c) => c.total), cats };
  });
  return { total: sum(groups, (g) => g.total), groups };
}

/* ───────────── lucro por cliente ───────────── */
export interface ClientProfit { cliente: string; receita: number; custos: number; lucro: number; margem: number }
/** modo "comp": pelo vencimento no mês (pago ou não). modo "caixa": só o que foi pago no mês. */
export function profitByClient(recs: RecRow[], pags: PagRow[], ym: string, modo: "comp" | "caixa"): ClientProfit[] {
  const inMonth = (d: { status: string; pagoEm?: string; vencimento: string }) => {
    if (modo === "comp") return ymOf(d.vencimento) === ym;
    const p = paidOn(d);
    return !!p && ymOf(p) === ym;
  };
  const map = new Map<string, { nome: string; receita: number; custos: number }>();
  const get = (nome: string) => {
    const k = nome.trim().toLowerCase();
    let e = map.get(k);
    if (!e) map.set(k, (e = { nome: nome.trim(), receita: 0, custos: 0 }));
    return e;
  };
  for (const r of recs) if (inMonth(r.data)) get(r.data.cliente).receita += r.data.valor;
  for (const p of pags) if (p.data.cliente && p.data.cliente.trim() && inMonth(p.data)) get(p.data.cliente).custos += p.data.valor;
  return [...map.values()]
    .map((e) => ({ cliente: e.nome, receita: e.receita, custos: e.custos, lucro: e.receita - e.custos, margem: e.receita > 0 ? ((e.receita - e.custos) / e.receita) * 100 : 0 }))
    .sort((a, b) => b.lucro - a.lucro);
}

/* ───────────── movimentações (tudo que foi pago) ───────────── */
export interface Movement { id: string; kind: "in" | "out"; data: string; descricao: string; quem: string; categoria: string; valor: number; recorrente: boolean; dealId?: string }
export function movements(recs: RecRow[], pags: PagRow[]): Movement[] {
  const out: Movement[] = [];
  for (const r of recs) { const d = paidOn(r.data); if (d) out.push({ id: `r-${r.id}`, kind: "in", data: d, descricao: r.data.descricao || "Recebimento", quem: r.data.cliente, categoria: r.data.categoria, valor: r.data.valor, recorrente: r.data.recorrente, dealId: r.data.dealId }); }
  for (const p of pags) { const d = paidOn(p.data); if (d) out.push({ id: `p-${p.id}`, kind: "out", data: d, descricao: p.data.descricao || "Pagamento", quem: p.data.fornecedor ?? "", categoria: p.data.categoria, valor: -p.data.valor, recorrente: p.data.recorrente }); }
  return out.sort((a, b) => (a.data === b.data ? (a.kind === b.kind ? 0 : a.kind === "in" ? -1 : 1) : a.data < b.data ? -1 : 1));
}

/* ───────────── fluxo de caixa por semana + projeção ───────────── */
export interface FlowBucket { label: string; from: string; to: string; entradas: number; saidas: number; saldo: number; previsao: boolean }
/**
 * Semanas do mês olhado (dias 1–7, 8–14, 15–21, 22–28, 29–fim) + as duas
 * primeiras semanas do mês seguinte. Realizado = o que foi pago na semana.
 * Previsão = contas em aberto, na data do vencimento (as atrasadas contam
 * como "esperadas hoje"). O saldo é o acumulado ao fim de cada semana.
 */
export function cashFlow(recs: RecRow[], pags: PagRow[], cfg: Cfg, ym: string, today: string): { inicial: number; buckets: FlowBucket[] } {
  const ranges: { label: string; from: string; to: string }[] = [];
  const weeks = (m: string, lab: (i: number) => string, max: number) => {
    const n = daysIn(m);
    for (let i = 0; i < max; i++) {
      const a = i * 7 + 1;
      if (a > n) break;
      const b = i === 4 ? n : Math.min(a + 6, n);
      ranges.push({ label: lab(i), from: `${m}-${pad(a)}`, to: `${m}-${pad(b)}` });
    }
  };
  weeks(ym, (i) => `Sem ${i + 1}`, 5);
  const nx = addMonths(ym, 1);
  weeks(nx, (i) => `${monthShort(nx)} ${i + 1}`, 2);
  const expected = (venc: string) => (venc < today ? today : venc);
  const flowAt = (d: { status: string; pagoEm?: string; vencimento: string }) => paidOn(d) ?? expected(d.vencimento);
  const start = ranges[0].from;
  let acc = val(cfg.saldoInicial)
    + sum(recs, (r) => (flowAt(r.data) < start ? r.data.valor : 0))
    - sum(pags, (p) => (flowAt(p.data) < start ? p.data.valor : 0));
  const inicial = acc;
  const buckets = ranges.map((w) => {
    const entradas = sum(recs, (r) => { const d = flowAt(r.data); return d >= w.from && d <= w.to ? r.data.valor : 0; });
    const saidas = sum(pags, (p) => { const d = flowAt(p.data); return d >= w.from && d <= w.to ? p.data.valor : 0; });
    acc += entradas - saidas;
    return { ...w, entradas, saidas, saldo: acc, previsao: w.to >= today };
  });
  return { inicial, buckets };
}

export interface Upcoming { id: string; kind: "in" | "out"; titulo: string; sub: string; valor: number; atrasado: boolean; venc: string }
/** Contas em aberto que vencem nos próximos 30 dias (e as já vencidas). */
export function upcoming(recs: RecRow[], pags: PagRow[], today: string): Upcoming[] {
  const lim = addDays(today, 30);
  const when = (v: string) => {
    const d = diffDays(v, today);
    if (d > 0) return `atrasado há ${d} ${d === 1 ? "dia" : "dias"}`;
    if (d === 0) return "vence hoje";
    if (d === -1) return "vence amanhã";
    return `vence em ${dm(v)}`;
  };
  const out: Upcoming[] = [];
  for (const r of recs) if (r.data.status !== "pago" && r.data.vencimento <= lim) out.push({ id: `r-${r.id}`, kind: "in", titulo: r.data.cliente, sub: `${r.data.descricao ? r.data.descricao + " · " : ""}${when(r.data.vencimento)}`, valor: r.data.valor, atrasado: r.data.vencimento < today, venc: r.data.vencimento });
  for (const p of pags) if (p.data.status !== "pago" && p.data.vencimento <= lim) out.push({ id: `p-${p.id}`, kind: "out", titulo: p.data.descricao || p.data.fornecedor || "Despesa", sub: `${p.data.fornecedor ? p.data.fornecedor + " · " : ""}${when(p.data.vencimento)}`, valor: -p.data.valor, atrasado: p.data.vencimento < today, venc: p.data.vencimento });
  return out.sort((a, b) => (a.venc < b.venc ? -1 : a.venc > b.venc ? 1 : 0));
}

/* ───────────── DRE ───────────── */
export interface Dre { bruta: number; impostos: number; liquida: number; fixas: Map<string, number>; variaveis: Map<string, number>; despesas: number; resultado: number; margem: number }
const isTaxCat = (c: string) => c.trim().toLowerCase() === "impostos";
/**
 * DRE por competência para uma lista de meses.
 * Impostos: se `impostoPct` > 0, são calculados sobre a receita bruta e as
 * despesas lançadas na categoria "Impostos" ficam fora das linhas de despesa
 * (para não contar duas vezes). Se o percentual for 0, valem as despesas
 * lançadas em "Impostos".
 */
export function dre(recs: RecRow[], pags: PagRow[], cfg: Cfg, yms: string[]): Dre {
  const set = new Set(yms);
  const bruta = sum(recs, (r) => (set.has(ymOf(r.data.vencimento)) ? r.data.valor : 0));
  const pct = Math.max(0, val(cfg.impostoPct));
  const pg = pags.filter((p) => set.has(ymOf(p.data.vencimento)));
  const impostos = pct > 0 ? (bruta * pct) / 100 : sum(pg, (p) => (isTaxCat(p.data.categoria) ? p.data.valor : 0));
  const fixas = new Map<string, number>();
  const variaveis = new Map<string, number>();
  for (const p of pg) {
    if (isTaxCat(p.data.categoria)) continue;
    const m = p.data.tipo === "fixa" ? fixas : variaveis;
    m.set(p.data.categoria, (m.get(p.data.categoria) ?? 0) + p.data.valor);
  }
  const despesas = [...fixas.values(), ...variaveis.values()].reduce((a, b) => a + b, 0);
  const liquida = bruta - impostos;
  const resultado = liquida - despesas;
  return { bruta, impostos, liquida, fixas, variaveis, despesas, resultado, margem: bruta > 0 ? (resultado / bruta) * 100 : 0 };
}
export function monthsBack(ym: string, n: number, offset = 0): string[] {
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) out.push(addMonths(ym, -i - offset));
  return out;
}

/* ───────────── previsão de receita ───────────── */
export interface Forecast { total: number; mensalidades: number; pipeline: number; nDeals: number; avulsos: number }
/**
 * Previsão do mês `ym`: mensalidades ativas + negócios em aberto do Pipeline
 * ponderados pela chance da etapa (Σ valor × prob) + avulsos já lançados.
 */
export function forecast(recs: RecRow[], deals: Row<Deal>[], stages: PipelineStage[], ym: string, today: string): Forecast {
  const curYm = ymOf(today);
  const mensalidades = mrrOf(recs, ym, curYm).total;
  const avulsos = sum(recs, (r) => (!r.data.recorrente && ymOf(r.data.vencimento) === ym ? r.data.valor : 0));
  let pipeline = 0, nDeals = 0;
  if (ym >= curYm) {
    const byId = new Map(stages.map((s) => [s.id, s]));
    for (const d of deals) {
      const st = byId.get(d.data?.etapa);
      if (!st || st.tipo) continue; // ganho/perdido (ou etapa desconhecida) não entram
      const v = (val(d.data.valor) * val(st.prob)) / 100;
      if (v > 0) { pipeline += v; nDeals++; }
    }
  }
  return { total: mensalidades + pipeline + avulsos, mensalidades, pipeline, nDeals, avulsos };
}

/* ───────────── utilidades de tela ───────────── */
export function parseMoney(s: string): number {
  let t = s.replace(/[^\d.,-]/g, "");
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, "");
  const n = parseFloat(t);
  return Number.isFinite(n) ? n : 0;
}
export const moneyInput = (n: number) => (n ? n.toLocaleString("pt-BR", { maximumFractionDigits: 2 }) : "");
export const R = (n: number) => {
  const v = Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
  return "R$ " + v.toLocaleString("pt-BR", Number.isInteger(v) ? undefined : { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};
/** R$ sem centavos (cartões e gráficos). */
export const R0 = (n: number) => "R$ " + Math.round(Number.isFinite(n) ? n : 0).toLocaleString("pt-BR");
export const signed = (n: number) => `${n < 0 ? "− " : "+ "}${R(Math.abs(n))}`;
export const pctChange = (cur: number, prev: number): number | null => (prev ? ((cur - prev) / Math.abs(prev)) * 100 : null);

export function toCsv(rows: (string | number)[][]): string {
  const esc = (v: string | number) => {
    const s = typeof v === "number" ? v.toFixed(2).replace(".", ",") : v;
    return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return "﻿" + rows.map((r) => r.map(esc).join(";")).join("\r\n");
}
export function downloadCsv(name: string, rows: (string | number)[][]) {
  const url = URL.createObjectURL(new Blob([toCsv(rows)], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
