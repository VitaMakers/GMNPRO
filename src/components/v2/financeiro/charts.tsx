"use client";

import type { FlowBucket } from "./calc";

/** Linha fininha dos cartões (120×34, como na prévia). */
export function Spark({ values, color = "#0f766e" }: { values: number[]; color?: string }) {
  const vs = values.length > 1 ? values : [0, 0];
  const min = Math.min(...vs), max = Math.max(...vs);
  const span = max - min;
  const pts = vs.map((v, i) => `${((i / (vs.length - 1)) * 120).toFixed(1)} ${(span ? 30 - ((v - min) / span) * 24 : 20).toFixed(1)}`);
  return (
    <svg viewBox="0 0 120 34" preserveAspectRatio="none" style={{ width: "100%", height: 34, display: "block", marginTop: 8 }} aria-hidden="true">
      <path d={`M${pts.join(" L")}`} fill="none" stroke={color} strokeWidth={2} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** Anel branco do cartão verde (percentual recebido). */
export function HeroRing({ pct, label }: { pct: number; label: string }) {
  const C = 2 * Math.PI * 60;
  const p = Math.max(0, Math.min(100, pct));
  return (
    <div className="xr" style={{ width: 132, height: 132, margin: 0 }}>
      <svg viewBox="0 0 150 150" width={132} height={132} aria-hidden="true">
        <circle cx={75} cy={75} r={60} fill="none" stroke="rgba(255,255,255,.22)" strokeWidth={9} />
        {p > 0 ? <circle cx={75} cy={75} r={60} fill="none" stroke="#fff" strokeWidth={9} strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - p / 100)} transform="rotate(-90 75 75)" /> : null}
      </svg>
      <div className="c"><div><b style={{ fontSize: 28 }}>{Math.round(p)}%</b><span>{label}</span></div></div>
    </div>
  );
}

const mil = (v: number) => {
  const a = Math.abs(v);
  if (a >= 1000) return `${v < 0 ? "−" : ""}${(a / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil`;
  return `${v < 0 ? "−" : ""}${Math.round(a).toLocaleString("pt-BR")}`;
};

/** Fluxo de caixa: barras de entradas/saídas por semana + linha do saldo acumulado. */
export function FlowChart({ buckets }: { buckets: FlowBucket[] }) {
  const n = buckets.length;
  const hi = Math.max(1, ...buckets.map((b) => Math.max(b.entradas, b.saidas, b.saldo)));
  const lo = Math.min(0, ...buckets.map((b) => b.saldo));
  const top = 22, bottom = 170, left = 62, right = 706;
  const Y = (v: number) => bottom - ((v - lo) / (hi - lo)) * (bottom - top);
  const step = (right - left) / n;
  const X = (i: number) => left + step * i + step / 2;
  const firstPrev = buckets.findIndex((b) => b.previsao);
  const pts = buckets.map((b, i) => [X(i), Y(b.saldo)] as const);
  const solid = firstPrev === -1 ? pts : pts.slice(0, firstPrev + 1);
  const dashed = firstPrev === -1 ? [] : pts.slice(Math.max(0, firstPrev));
  const path = (ps: (readonly [number, number])[]) => (ps.length > 1 ? `M${ps.map((q) => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join(" L")}` : "");
  const ticks = lo < 0 ? [hi, 0, lo] : [hi, hi / 2, 0];
  return (
    <svg viewBox="0 0 720 220" style={{ width: "100%", marginTop: 8 }} role="img" aria-label="Fluxo de caixa por semana">
      <g fontSize={9} fill="currentColor" opacity={0.55}>
        {ticks.map((v, i) => (
          <g key={i}>
            <text x={0} y={Y(v) + 3}>R$ {mil(v)}</text>
            <path d={`M56 ${Y(v)}H712`} stroke="currentColor" opacity={0.25} strokeWidth={0.6} />
          </g>
        ))}
        {buckets.map((b, i) => <text key={b.from} x={X(i)} y={192} textAnchor="middle">{b.label}</text>)}
      </g>
      {buckets.map((b, i) => {
        const h1 = Y(0) - Y(b.entradas), h2 = Y(0) - Y(b.saidas);
        return (
          <g key={b.from}>
            {b.entradas > 0 ? <rect x={X(i) - 18} y={Y(b.entradas)} width={16} height={Math.max(1, h1)} rx={3} fill="#0f766e" opacity={b.previsao ? 0.4 : 1} /> : null}
            {b.saidas > 0 ? <rect x={X(i) + 2} y={Y(b.saidas)} width={16} height={Math.max(1, h2)} rx={3} fill="#be123c" opacity={b.previsao ? 0.35 : 0.85} /> : null}
          </g>
        );
      })}
      {path(solid) ? <path d={path(solid)} fill="none" stroke="currentColor" strokeWidth={2} /> : null}
      {path(dashed) ? <path d={path(dashed)} fill="none" stroke="currentColor" strokeWidth={2} strokeDasharray="4 4" /> : null}
      {pts.map((q, i) => (
        <g key={i}>
          <circle cx={q[0]} cy={q[1]} r={3.5} fill="currentColor" />
          <text x={q[0]} y={q[1] - 9} textAnchor="middle" fontSize={9.5} fill="currentColor">{mil(buckets[i].saldo)}</text>
        </g>
      ))}
      {firstPrev >= 0 ? <text x={X(firstPrev)} y={208} textAnchor="middle" fontSize={9} fill="currentColor" opacity={0.6}>previsão a partir daqui</text> : null}
    </svg>
  );
}
