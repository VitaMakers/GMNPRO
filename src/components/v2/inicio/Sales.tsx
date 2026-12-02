"use client";

import { useMemo, useState } from "react";
import type { V2Record } from "@/lib/v2store";
import type { Deal, FinReceber, PipelineStage } from "@/lib/v2types";
import { Logo, Seg, brl } from "../ui";
import { fmtK, smooth } from "./bits";
import { closeDate, paidDate, parseDate } from "./useHome";

const MES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const FUNIL = ["#a9e3da", "#5ec9bb", "#22a698", "#0f766e", "#0a4f4a", "#073b37"];
const CORES = ["#0f766e", "#2563eb", "#16a34a", "#7c3aed", "#d97706", "#64748b"];

function Spark({ v, white }: { v: number[]; white?: boolean }) {
  const max = Math.max(...v, 0);
  const pts: [number, number][] = v.map((y, i) => [v.length > 1 ? i * (240 / (v.length - 1)) : 120, 46 - (max > 0 ? y / max : 0) * 38]);
  const d = smooth(pts), c = white ? "#fff" : "var(--acc)";
  const last = pts[pts.length - 1];
  return (
    <svg viewBox="0 -6 246 62" preserveAspectRatio="none" height="52" aria-hidden="true">
      <path d={`${d} L240 56 L0 56Z`} fill={white ? "rgba(255,255,255,.12)" : "rgba(15,118,110,.10)"} />
      <path d={d} fill="none" stroke={c} strokeWidth="1.8" vectorEffect="non-scaling-stroke" />
      {last ? <circle cx={last[0]} cy={last[1]} r="3.5" fill={c} /> : null}
    </svg>
  );
}

export default function Sales({
  deals, stages, receber, meta, today, ready, logoFor, go, showValues,
}: {
  deals: V2Record<Deal>[];
  stages: PipelineStage[];
  receber: V2Record<FinReceber>[];
  meta: number;
  today: Date;
  ready: boolean;
  logoFor: (nome: string | null | undefined, loc?: string | null) => string | null;
  go: (href: string) => void;
  showValues: boolean;
}) {
  const [per, setPer] = useState<"3" | "6" | "12">("12");
  const n = Number(per);
  const money = (v: number) => (showValues ? brl(Math.round(v)) : "R$ •••");
  const moneyK = (v: number) => (showValues ? "R$ " + fmtK(v) : "R$ •••");

  const x = useMemo(() => {
    const tipo = (id: string) => stages.find((s) => s.id === id)?.tipo;
    const openStages = stages.filter((s) => !s.tipo);
    const val = (d: V2Record<Deal>) => Number(d.data.valor) || 0;
    // Meses do período (o atual por último) e do período anterior, para comparar.
    const mk = (i: number) => new Date(today.getFullYear(), today.getMonth() - i, 1);
    const months = Array.from({ length: n }, (_, i) => mk(n - 1 - i));
    const from = months[0], to = mk(-1), prevFrom = mk(2 * n - 1);
    const mi = (d: Date | null) => (d && d >= from && d < to ? (d.getFullYear() - from.getFullYear()) * 12 + d.getMonth() - from.getMonth() : -1);
    const inPrev = (d: Date | null) => !!d && d >= prevFrom && d < from;
    const zero = () => months.map(() => 0);

    const rev = zero(); let revPrev = 0;
    const byClient = new Map<string, { nome: string; v: number }>();
    for (const r of receber) {
      if (r.data.status !== "pago") continue;
      const d = paidDate(r.data), v = Number(r.data.valor) || 0, i = mi(d);
      if (i >= 0) {
        rev[i] += v;
        const key = (r.data.cliente ?? "").trim().toLowerCase();
        if (key) { const c = byClient.get(key) ?? { nome: r.data.cliente, v: 0 }; c.v += v; byClient.set(key, c); }
      } else if (inPrev(d)) revPrev += v;
    }
    const revenue = rev.reduce((a, b) => a + b, 0);

    const novos = zero(); let novosPrev = 0;
    const won = zero(), lost = zero(), wonVal = zero(), cycleSum = zero();
    let wonPrev = 0, lostPrev = 0, wonValPrev = 0, cyclePrev = 0;
    const created: V2Record<Deal>[] = [];
    for (const d of deals) {
      const c = parseDate(d.created_at), ci = mi(c);
      if (ci >= 0) { novos[ci]++; created.push(d); } else if (inPrev(c)) novosPrev++;
      const t = tipo(d.data.etapa);
      if (!t) continue;
      const cd = closeDate(d), i = mi(cd);
      const days = c ? Math.max(0, Math.round((cd.getTime() - c.getTime()) / 86400000)) : 0;
      if (i >= 0) {
        if (t === "ganho") { won[i]++; wonVal[i] += val(d); cycleSum[i] += days; } else lost[i]++;
      } else if (inPrev(cd)) {
        if (t === "ganho") { wonPrev++; wonValPrev += val(d); cyclePrev += days; } else lostPrev++;
      }
    }
    const sum = (a: number[]) => a.reduce((p, c) => p + c, 0);
    const W = sum(won), L = sum(lost);
    const conv = W + L > 0 ? Math.round((W / (W + L)) * 100) : null;
    const convPrev = wonPrev + lostPrev > 0 ? Math.round((wonPrev / (wonPrev + lostPrev)) * 100) : null;
    const ticket = W > 0 ? sum(wonVal) / W : null, ticketPrev = wonPrev > 0 ? wonValPrev / wonPrev : null;
    const cycle = W > 0 ? Math.round(sum(cycleSum) / W) : null, cycPrev = wonPrev > 0 ? Math.round(cyclePrev / wonPrev) : null;
    const pct = (a: number, b: number | null) => (b && b > 0 ? Math.round(((a - b) / b) * 100) : null);

    // Funil: negócios criados no período e até onde chegaram.
    const order = [...openStages.map((s) => s.id), "__ganho"];
    const pos = (d: V2Record<Deal>) => { const t = tipo(d.data.etapa); return t === "ganho" ? order.length - 1 : t === "perdido" ? 0 : Math.max(0, order.indexOf(d.data.etapa)); };
    const reached = order.map((_, i) => created.filter((d) => pos(d) >= i).length);
    const funnel = order.map((id, i) => ({ nome: id === "__ganho" ? (stages.find((s) => s.tipo === "ganho")?.nome ?? "Ganho") : openStages[i].nome, n: reached[i], step: i === 0 ? "início" : reached[i - 1] > 0 ? `${Math.round((reached[i] / reached[i - 1]) * 100)}%` : "—" }));
    const leadToWon = created.length > 0 ? Math.round((reached[reached.length - 1] / created.length) * 100) : null;

    // Origem
    const orig = new Map<string, { n: number; won: number; closed: number }>();
    for (const d of created) {
      const o = (d.data.origem || "Outro").trim() || "Outro";
      const e = orig.get(o) ?? { n: 0, won: 0, closed: 0 };
      e.n++; const t = tipo(d.data.etapa); if (t) { e.closed++; if (t === "ganho") e.won++; }
      orig.set(o, e);
    }
    let origins = [...orig.entries()].map(([nome, e]) => ({ nome, ...e })).sort((a, b) => b.n - a.n);
    if (origins.length > 6) {
      const rest = origins.slice(5).reduce((a, o) => ({ nome: "Outras", n: a.n + o.n, won: a.won + o.won, closed: a.closed + o.closed }), { nome: "Outras", n: 0, won: 0, closed: 0 });
      origins = [...origins.slice(0, 5), rest];
    }
    const bestOrigin = [...orig.entries()].filter(([, e]) => e.won > 0).map(([nome, e]) => ({ nome, rate: Math.round((e.won / e.n) * 100) })).sort((a, b) => b.rate - a.rate)[0] ?? null;

    const clients = [...byClient.values()].sort((a, b) => b.v - a.v);
    const open = deals.filter((d) => !tipo(d.data.etapa));
    return {
      months, rev, revenue, revDelta: pct(revenue, revPrev),
      novos, novosTotal: created.length, novosDelta: pct(created.length, novosPrev),
      won, lost, W, L, conv, convDelta: conv !== null && convPrev !== null ? conv - convPrev : null,
      convSeries: months.map((_, i) => (won[i] + lost[i] > 0 ? won[i] / (won[i] + lost[i]) : 0)),
      ticket, ticketDelta: ticket !== null ? pct(ticket, ticketPrev) : null, ticketSeries: months.map((_, i) => (won[i] > 0 ? wonVal[i] / won[i] : 0)),
      cycle, cycleDelta: cycle !== null && cycPrev !== null ? cycle - cycPrev : null, cycleSeries: months.map((_, i) => (won[i] > 0 ? cycleSum[i] / won[i] : 0)),
      funnel, leadToWon, origins, bestOrigin,
      clients: clients.slice(0, 7), clientAvg: clients.length ? revenue / clients.length : 0,
      openValue: open.reduce((a, d) => a + val(d), 0),
      forecast: open.reduce((a, d) => a + val(d) * ((stages.find((s) => s.id === d.data.etapa)?.prob ?? stages[0]?.prob ?? 0) / 100), 0),
      openCount: open.length,
    };
  }, [deals, stages, receber, today, n]);

  const head = (
    <div className="ov">
      <div><h2>Visão geral de vendas</h2><p>Últimos {n} meses · negócios do Pipeline e recebimentos do Financeiro</p></div>
      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <Seg value={per} onChange={setPer} options={[{ value: "3", label: "3M" }, { value: "6", label: "6M" }, { value: "12", label: "12M" }]} />
        <button className="bd" onClick={() => go("/pipeline?novo=1")}>+ Novo negócio</button>
      </div>
    </div>
  );

  if (ready && deals.length === 0 && receber.length === 0) {
    return (
      <>
        {head}
        <div className="g" style={{ marginBottom: 14, padding: "34px 24px", textAlign: "center" }}>
          <div style={{ fontSize: 19, fontWeight: 400 }}>Sua visão de vendas <span style={{ color: "var(--acc)" }}>começa no primeiro negócio</span></div>
          <p className="lab" style={{ maxWidth: 520, margin: "6px auto 16px", fontSize: 12, lineHeight: 1.5 }}>
            Receita contra a meta, funil, negócios ganhos e perdidos, origem dos leads e maiores clientes aparecem aqui assim que você cadastrar negócios no Pipeline e recebimentos no Financeiro.
          </p>
          <button className="bd" style={{ background: "var(--acc)" }} onClick={() => go("/pipeline?novo=1")}>+ Novo negócio</button>{" "}
          <button className="bd" style={{ background: "var(--sub)", color: "var(--ink)" }} onClick={() => go("/financeiro")}>Abrir o Financeiro</button>
        </div>
      </>
    );
  }

  const delta = (d: number | null, unit: string, lowerIsBetter = false) => {
    if (d === null) return <small style={{ marginLeft: 0 }}>sem período anterior</small>;
    const good = lowerIsBetter ? d <= 0 : d >= 0;
    return <><span className={`cp${good ? "" : " b"}`}>{d >= 0 ? "↑" : "↓"} {Math.abs(d)}{unit}</span><small>vs anterior</small></>;
  };
  const kpis = [
    { lab: "Receita", v: moneyK(x.revenue), d: delta(x.revDelta, "%"), s: x.rev },
    { lab: "Novos negócios", v: String(x.novosTotal), d: delta(x.novosDelta, "%"), s: x.novos },
    { lab: "Taxa de conversão", v: x.conv === null ? "—" : `${x.conv}%`, d: delta(x.convDelta, " pts"), s: x.convSeries },
    { lab: "Ticket médio", v: x.ticket === null ? "—" : money(x.ticket), d: delta(x.ticketDelta, "%"), s: x.ticketSeries },
    { lab: "Ciclo de venda", v: x.cycle === null ? "—" : `${x.cycle} ${x.cycle === 1 ? "dia" : "dias"}`, d: delta(x.cycleDelta, "d", true), s: x.cycleSeries },
  ];

  // Receita x meta
  const goal = meta * n;
  const yMax = Math.max(...x.rev, meta, 1) * 1.15;
  const step = n > 1 ? 649 / (n - 1) : 0;
  const P: [number, number][] = x.rev.map((y, i) => [50 + i * step, 190 - (y / yMax) * 170]);
  const line = smooth(P), end = P[P.length - 1];
  const metaY = 190 - (meta / yMax) * 170;
  const ticks = [1, 2 / 3, 1 / 3, 0].map((f) => ({ y: 190 - f * 170, t: f === 0 ? "0" : "R$ " + fmtK(yMax * f) }));

  // Ganhos x perdidos
  const bMax = Math.max(...x.won, ...x.lost, 1);
  const bw = 396 / n;
  const funMax = Math.max(x.funnel[0]?.n ?? 0, 1);
  const oTot = x.origins.reduce((a, o) => a + o.n, 0);
  let off = 0;
  const cMax = Math.max(x.clients[0]?.v ?? 0, 1);

  return (
    <>
      {head}
      <div className="k5">
        {kpis.map((kp, i) => (
          <div key={kp.lab} className={`g kc${i ? "" : " ac"}`}>
            <span className="lab">{kp.lab}</span>
            <b>{kp.v}</b>
            {kp.d}
            <Spark v={kp.s} white={!i} />
          </div>
        ))}
      </div>

      <div className="row" style={{ gridTemplateColumns: "2fr 1fr", marginTop: 14 }}>
        <div className="g">
          <div className="hd">
            <div><h3>Receita x meta</h3><div className="lab" style={{ fontSize: 10.5 }}>Receita recebida por mês contra a meta mensal</div></div>
            <span className="lab" style={{ fontSize: 10.5 }}><span style={{ color: "var(--acc)" }}>—</span> Receita{meta > 0 ? <> &nbsp; ··· Meta</> : null}</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 8, flexWrap: "wrap" }}>
            <span style={{ fontSize: 30 }}>{money(x.revenue)}</span>
            {goal > 0 ? (
              <>
                <span className="lab" style={{ fontSize: 10.5 }}>de {money(goal)} de meta</span>
                <span className="tb" style={{ width: 150 }}><i className="grad gw" style={{ width: `${Math.min(100, (x.revenue / goal) * 100)}%` }} /></span>
                <span style={{ fontSize: 11, color: x.revenue >= goal ? "#15803d" : "var(--mut)", fontWeight: 600 }}>{Math.round((x.revenue / goal) * 100)}%</span>
              </>
            ) : (
              <span className="lab" style={{ fontSize: 10.5 }}>Sem meta mensal definida · <span className="ini-link" onClick={() => go("/financeiro")}>definir no Financeiro</span></span>
            )}
          </div>
          <svg viewBox="0 0 720 220" style={{ width: "100%", marginTop: 8 }} role="img" aria-label="Receita recebida por mês">
            <g fontSize="9" fill="currentColor" opacity=".55">
              {ticks.map((t) => (<g key={t.y}><text x="0" y={t.y + 3}>{showValues ? t.t : ""}</text><path d={`M46 ${t.y}H710`} stroke="currentColor" opacity=".25" strokeWidth=".6" /></g>))}
              {x.months.map((m, i) => <text key={i} x={50 + i * step} y="210" textAnchor="middle">{MES[m.getMonth()]}</text>)}
            </g>
            {P.length > 1 && <path d={`${line} L${end[0]} 190 L50 190Z`} fill="rgba(15,118,110,.12)" />}
            {meta > 0 && <path d={`M50 ${metaY}H699`} fill="none" stroke="currentColor" strokeWidth="1.2" strokeDasharray="3 4" opacity=".6" />}
            <path d={line} fill="none" stroke="var(--acc)" strokeWidth="2" />
            {end ? <circle cx={end[0]} cy={end[1]} r="5" fill="var(--acc)" stroke="#fff" strokeWidth="1.5" /> : null}
          </svg>
        </div>

        <div className="g">
          <div className="hd">
            <div><h3>Funil de vendas</h3><div className="lab" style={{ fontSize: 10.5 }}>Negócios criados no período, até onde chegaram</div></div>
            {x.leadToWon !== null && <span className="cp">{x.leadToWon}% lead → ganho</span>}
          </div>
          <div style={{ marginTop: 10 }}>
            {x.funnel.map((f, i) => (
              <div className="fz" key={f.nome + i}>
                <span><b>{f.n}</b><small>{f.nome}</small></span>
                <i className="gw" style={{ width: `${Math.max(f.n > 0 ? 8 : 3, (f.n / funMax) * 100)}%`, background: FUNIL[Math.min(i, FUNIL.length - 1)], transformOrigin: "center", opacity: f.n > 0 ? 1 : 0.35 }} />
                <span>{f.step}</span>
              </div>
            ))}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", marginTop: 18, borderTop: "1px solid var(--line)", paddingTop: 10, fontSize: 10, color: "var(--mut)" }}>
            <div>Pipeline aberto<b style={{ display: "block", fontSize: 15, color: "var(--ink)", fontWeight: 500 }}>{moneyK(x.openValue)}</b></div>
            <div>Previsão de receita<b style={{ display: "block", fontSize: 15, color: "var(--ink)", fontWeight: 500 }}>{moneyK(x.forecast)}</b></div>
            <div>Negócios abertos<b style={{ display: "block", fontSize: 15, color: "var(--ink)", fontWeight: 500 }}>{x.openCount}</b></div>
          </div>
        </div>
      </div>

      <div className="row" style={{ gridTemplateColumns: "1.25fr .8fr 1fr" }}>
        <div className="g">
          <div className="hd">
            <div>
              <h3>Negócios ganhos x perdidos</h3>
              <div className="lab" style={{ fontSize: 10.5 }}>{x.W} {x.W === 1 ? "ganho" : "ganhos"} · {x.L} {x.L === 1 ? "perdido" : "perdidos"}{x.conv !== null ? ` · ${x.conv}% de aproveitamento` : ""}</div>
            </div>
            <span className="lab" style={{ fontSize: 10.5 }}>
              <i style={{ display: "inline-block", width: 8, height: 8, borderRadius: 2, background: "var(--acc)" }} /> Ganhos &nbsp;
              <i style={{ display: "inline-block", width: 8, height: 8, borderRadius: 2, background: "var(--hatch)" }} /> Perdidos
            </span>
          </div>
          {x.W + x.L === 0 ? (
            <div className="ini-empty" style={{ marginTop: 14 }}><b>Nenhum negócio encerrado no período</b>Mova um negócio para Ganho ou Perdido no Pipeline para ver o aproveitamento.</div>
          ) : (
            <svg viewBox="0 0 440 220" style={{ width: "100%", maxHeight: 250, marginTop: 10 }} role="img" aria-label="Negócios ganhos e perdidos por mês">
              <g fontSize="9" fill="currentColor" opacity=".55">
                {[[bMax, 20], [Math.round(bMax / 2), 105], [0, 190]].map(([v, y]) => (<g key={y}><text x="0" y={y + 3}>{v}</text><path d={`M24 ${y}H436`} stroke="currentColor" opacity=".25" strokeWidth=".6" /></g>))}
                {x.months.map((m, i) => <text key={i} x={30 + bw * i + bw / 2} y="208" textAnchor="middle">{MES[m.getMonth()]}</text>)}
              </g>
              {x.months.map((_, i) => {
                const cx = 30 + bw * i + bw / 2, hw = (x.won[i] / bMax) * 170, hl = (x.lost[i] / bMax) * 170;
                return (
                  <g key={i}>
                    {hw > 0 && <rect className="gh" style={{ transformBox: "fill-box" }} x={cx - 11} y={190 - hw} width="10" height={hw} rx="2" fill="var(--acc)" />}
                    {hl > 0 && <rect x={cx + 1} y={190 - hl} width="10" height={hl} rx="2" fill="currentColor" opacity=".22" />}
                  </g>
                );
              })}
            </svg>
          )}
        </div>

        <div className="g">
          <h3>Origem dos leads</h3>
          <div className="lab" style={{ fontSize: 10.5 }}>De onde vieram os novos negócios</div>
          {oTot === 0 ? (
            <div className="ini-empty" style={{ marginTop: 14 }}><b>Sem negócios novos no período</b>A origem é preenchida ao criar o negócio.</div>
          ) : (
            <>
              <div style={{ position: "relative", width: 128, margin: "12px auto 8px" }}>
                <svg viewBox="0 0 128 128" role="img" aria-label="Origem dos negócios">
                  {x.origins.map((o, i) => {
                    const share = (o.n / oTot) * 301, l = Math.max(1, share - (x.origins.length > 1 ? 4 : 0)), o0 = off;
                    off += share;
                    return <circle key={o.nome} cx="64" cy="64" r="48" fill="none" stroke={CORES[i % CORES.length]} strokeWidth="13" strokeLinecap={x.origins.length > 1 ? "round" : "butt"} strokeDasharray={`${l} 301.6`} strokeDashoffset={-o0} transform="rotate(-90 64 64)" />;
                  })}
                </svg>
                <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", textAlign: "center" }}>
                  <div><b style={{ fontSize: 20, fontWeight: 500 }}>{oTot}</b><div className="lab" style={{ fontSize: 9.5 }}>{oTot === 1 ? "negócio novo" : "negócios novos"}</div></div>
                </div>
              </div>
              {x.origins.map((o, i) => (
                <div className="kw" key={o.nome}><i style={{ background: CORES[i % CORES.length] }} /><span>{o.nome}</span><b style={{ fontWeight: 500 }}>{o.n}</b><span>{Math.round((o.n / oTot) * 100)}%</span></div>
              ))}
              {x.bestOrigin && (
                <div className="s" style={{ marginTop: 10, fontSize: 11 }}>
                  <b style={{ display: "inline", fontSize: 11, fontWeight: 600 }}>{x.bestOrigin.nome}</b> é a origem que mais fecha: {x.bestOrigin.rate}% viraram clientes.
                </div>
              )}
            </>
          )}
        </div>

        <div className="g">
          <div className="hd"><div><h3>Maiores clientes</h3><div className="lab" style={{ fontSize: 10.5 }}>Receita recebida no período · a linha marca a média por cliente</div></div></div>
          {x.clients.length === 0 ? (
            <div className="ini-empty" style={{ marginTop: 14 }}><b>Nenhum recebimento no período</b>Marque as contas como pagas no Financeiro. <span className="ini-link" onClick={() => go("/financeiro")}>Abrir o Financeiro</span></div>
          ) : (
            <div style={{ marginTop: 8 }}>
              {x.clients.map((c) => {
                const share = x.revenue > 0 ? Math.round((c.v / x.revenue) * 100) : 0;
                return (
                  <div className="tpf" key={c.nome} style={{ gridTemplateColumns: "30px minmax(0,1fr) minmax(40px,1fr) auto 44px" }}>
                    <Logo title={c.nome} photoUrl={logoFor(c.nome)} />
                    <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{c.nome}<small>{n} meses</small></span>
                    <span className="tb"><i className="gw" style={{ width: `${(c.v / cMax) * 100}%`, background: "linear-gradient(90deg,#0b5d57,#14a394)" }} /><u style={{ left: `${Math.min(100, (x.clientAvg / cMax) * 100)}%` }} /></span>
                    <span className="v" style={{ whiteSpace: "nowrap" }}>{moneyK(c.v)}</span>
                    <span className="cp" style={{ textAlign: "center" }}>{share}%</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
