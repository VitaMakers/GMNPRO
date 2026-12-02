import Link from "next/link";
import { PageHead } from "./ui";

export interface EstatisticasV2Props {
  /** Perfis gerenciados (gmb_locations). */
  total: number;
  /** Perfis com Análise Completa rodada (último snapshot por perfil). */
  analyzed: number;
  /** Saúde média dos perfis analisados (ou null quando não há nota). */
  avg: number | null;
  /** Notas do último snapshot de cada perfil analisado. */
  scores: number[];
  /** Perfis gerenciados com a nota mais recente, já ordenados por saúde. */
  rows: { title: string; score: number | null }[];
}

const AMBER = "#d97706";
const RED = "#e11d48";
const tone = (s: number) => (s >= 80 ? { bar: "var(--acc)", pc: "pc" } : s >= 60 ? { bar: AMBER, pc: "pc w" } : { bar: RED, pc: "pc b" });

export default function EstatisticasV2({ total, analyzed, avg, scores, rows }: EstatisticasV2Props) {
  const good = scores.filter((s) => s >= 80).length;
  const mid = scores.filter((s) => s >= 60 && s < 80).length;
  const low = scores.filter((s) => s < 60).length;
  const pct = (n: number) => (scores.length ? Math.round((n / scores.length) * 100) : 0);
  const pending = rows.filter((r) => r.score == null).length;
  const dist: [string, number, string][] = [
    ["Boa saúde (80+)", good, "var(--acc)"],
    ["Mediana (60–79)", mid, AMBER],
    ["Abaixo de 60", low, RED],
  ];

  return (
    <>
      <PageHead title="Estatísticas de uso" sub="Visão agregada da carteira: todos os perfis que você gerencia, numa tela só" />
      <div className="row c4">
        <div className="g kv"><span className="lab">Perfis gerenciados</span><b>{total}</b><span className="lab">na sua conta</span></div>
        <div className="g kv"><span className="lab">Perfis analisados</span><b>{analyzed}</b><span className="lab">com Análise Completa rodada</span></div>
        <div className="g kv"><span className="lab">Saúde média</span><b>{avg ?? "—"}</b><span className="lab">dos perfis analisados</span></div>
        <div className="g kv darkc">
          <span className="lab" style={{ color: "rgba(255,255,255,.6)" }}>Em boa saúde (80+)</span>
          <b>{good}</b>
          <span className="lab" style={{ color: "rgba(255,255,255,.6)" }}>
            de {scores.length} analisado{scores.length === 1 ? "" : "s"}
          </span>
        </div>
      </div>
      <div className="row c21">
        <div className="g">
          <div className="hd"><h3>Saúde por perfil</h3><span className="lab" style={{ fontSize: 11 }}>ordenado por saúde</span></div>
          <div style={{ marginTop: 8 }}>
            {rows.length === 0 ? (
              <div className="lab" style={{ fontSize: 12.5, lineHeight: 1.6, padding: "10px 0" }}>
                Conecte perfis e rode a Análise Completa para ver as estatísticas agregadas.
              </div>
            ) : (
              rows.map((r, i) => {
                const t = r.score != null ? tone(r.score) : null;
                return (
                  <div key={`${r.title}-${i}`} className="eb">
                    <span title={r.title}>{r.title}</span>
                    <span className="bt">{t && <b style={{ width: `${Math.max(0, Math.min(100, r.score ?? 0))}%`, background: t.bar }} />}</span>
                    {t ? <span className={t.pc}>{r.score}</span> : <span className="lab" style={{ textAlign: "center", fontSize: 11 }}>—</span>}
                  </div>
                );
              })
            )}
          </div>
        </div>
        <div className="g">
          <h3>Distribuição</h3>
          <div style={{ marginTop: 12 }}>
            {dist.map(([label, n, color], i) => (
              <div key={label}>
                <div className="dbr"><span><i style={{ background: color }} />{label}</span><b>{n}</b></div>
                <span className="bt" style={{ display: "block", margin: i === dist.length - 1 ? "0 0 4px" : "0 0 12px" }}>
                  <b style={{ width: `${pct(n)}%`, background: color }} />
                </span>
              </div>
            ))}
          </div>
          <div className="lab" style={{ fontSize: 11.5, lineHeight: 1.6, marginTop: 14, borderTop: "1px solid var(--line)", paddingTop: 12 }}>
            A saúde vem da{" "}
            <Link href="/auditoria" style={{ color: "var(--ink)", fontWeight: 700 }}>Análise Completa</Link> de cada perfil.{" "}
            {total === 0
              ? "Conecte seus perfis do Google para começar."
              : pending === 0
                ? "Todos os perfis da sua conta já foram analisados."
                : pending === 1
                  ? "1 perfil ainda não foi analisado. Rode a análise para incluí-lo aqui."
                  : `${pending} perfis ainda não foram analisados. Rode a análise para incluí-los aqui.`}
          </div>
        </div>
      </div>
    </>
  );
}
