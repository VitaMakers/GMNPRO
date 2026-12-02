import type { ReactNode } from "react";
import AdminAccountsTabs, { type AccountRow } from "@/components/AdminAccountsTabs";
import MetricChart from "@/components/MetricChart";

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dt = (s?: string | null) => (s ? new Date(s).toLocaleDateString("pt-BR") : "—");

export interface AdminV2Props {
  mrr: number;
  ativos: number;
  emTeste: number;
  assinouTeste: number;
  semFechar: number;
  liberados: number;
  potencialTeste: number;
  previstoTotal: number;
  totalContas: number;
  series: { date: string; value: number }[];
  donutSegs: { label: string; value: number; color: string }[];
  convPct: number;
  proximas: { userId: string; email: string; plano: string | null; periodEnd: string | null; valor: number }[];
  fluxo: { label: string; value: number; color: string; hint: string }[];
  cards: { label: string; value: string }[];
  contas: { ativos: AccountRow[]; teste: AccountRow[]; expirados: AccountRow[] };
  graceDays: number;
  lost: { email: string | null; phone: string | null; reason: string | null; tier: string | null; deleted_at: string }[];
  /** Bloco de afiliados (componente de servidor `AdminAffiliates v2`). */
  affiliates: ReactNode;
}

/**
 * Painel Admin no visual novo (v2). Só apresentação: todos os números chegam
 * prontos de `src/app/admin/page.tsx` (que mantém a checagem de administrador).
 */
export default function AdminV2({
  mrr, ativos, emTeste, assinouTeste, semFechar, liberados, potencialTeste, previstoTotal, totalContas,
  series, donutSegs, convPct, proximas, fluxo, cards, contas, graceDays, lost, affiliates,
}: AdminV2Props) {
  const donutTotal = donutSegs.reduce((s, x) => s + x.value, 0);
    // Donut em conic-gradient (mesmos números do donut atual).
    let acc = 0;
    const stops = donutSegs
      .filter((s) => s.value > 0)
      .map((s) => {
        const from = (acc / donutTotal) * 100;
        acc += s.value;
        return `${s.color} ${from}% ${(acc / donutTotal) * 100}%`;
      });
    const donutBg = donutTotal === 0 ? "var(--track)" : `conic-gradient(${stops.join(",")})`;

  return (
    <>
        <div className="ph">
          <div>
            <h2>
              Admin <span className="tag w" style={{ verticalAlign: "middle", marginLeft: 6 }}>só administrador</span>
            </h2>
            <p>Visão do negócio — testes, assinaturas e receita. Esta aba aparece só para o administrador do GMN.</p>
          </div>
        </div>

        <div className="row c21">
          <div className="g">
            <span className="lab">Receita recorrente do mês (MRR)</span>
            <div style={{ display: "flex", alignItems: "baseline", gap: 10, margin: "2px 0 14px", flexWrap: "wrap" }}>
              <b style={{ fontSize: 38, fontWeight: 600 }}>{brl(mrr)}</b>
              <span className="tag">{ativos} ativo(s)</span>
            </div>
            <div className="row c4" style={{ margin: 0, gap: 10 }}>
              <div className="s"><span>Recebido/mês</span><b>{brl(mrr)}</b></div>
              <div className="s"><span>Potencial em teste</span><b>{brl(potencialTeste)}</b></div>
              <div className="s"><span>Previsto/mês</span><b>{brl(previstoTotal)}</b></div>
              <div className="s"><span>Contas</span><b>{totalContas}</b></div>
            </div>
          </div>
          <div className="g accb">
            <span style={{ fontSize: 22 }}>R$</span>
            <h3 style={{ margin: "8px 0 2px" }}>Resumo do mês</h3>
            <p style={{ fontSize: 12, opacity: 0.9, lineHeight: 1.5, margin: "6px 0 0" }}>
              {ativos > 0
                ? `Você tem ${ativos} assinante(s) ativo(s) gerando ${brl(mrr)}/mês. `
                : "Ainda sem assinantes pagantes. "}
              {emTeste + assinouTeste > 0 ? `${emTeste + assinouTeste} em teste podem virar receita. ` : ""}
              {semFechar > 0 ? `${semFechar} pessoa(s) para reativar com contato.` : "Nenhuma conta parada no momento."}
            </p>
            <div style={{ fontSize: 11, opacity: 0.75, marginTop: 10 }}>{liberados} liberado(s) pela agência (não entram no MRR).</div>
          </div>
        </div>

        <div className="row c3">
          <div className="g">
            <h3 style={{ fontSize: 14 }}>Cadastros por dia</h3>
            <div className="lab" style={{ fontSize: 10.5, marginBottom: 8 }}>Novas contas nos últimos 30 dias</div>
            <MetricChart data={series} label="Cadastros por dia" />
          </div>
          <div className="g">
            <h3 style={{ fontSize: 14 }}>Conversão para pago</h3>
            <div className="lab" style={{ fontSize: 10.5 }}>Pagando vs. em teste vs. a cobrar</div>
            <div style={{ display: "flex", alignItems: "center", gap: 16, marginTop: 10 }}>
              <div style={{ width: 84, height: 84, borderRadius: 99, background: donutBg, display: "grid", placeItems: "center", flex: "none" }}>
                <div style={{ width: 56, height: 56, borderRadius: 99, background: "var(--pop)", display: "grid", placeItems: "center", fontWeight: 700, fontSize: 15, color: "var(--ink)" }}>
                  {convPct}%
                </div>
              </div>
              <div style={{ fontSize: 12, lineHeight: 1.9 }}>
                {donutSegs.map((s) => (
                  <div key={s.label}>
                    <i style={{ display: "inline-block", width: 9, height: 9, borderRadius: 3, background: s.color, marginRight: 6 }} />
                    {s.label} <b>{s.value}</b>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="g">
            <h3 style={{ fontSize: 14 }}>Próximas cobranças</h3>
            <div className="lab" style={{ fontSize: 10.5 }}>Vencimentos mais próximos</div>
            {proximas.length === 0 ? (
              <p className="lab" style={{ fontSize: 12, textAlign: "center", marginTop: 24 }}>Nenhuma cobrança agendada ainda.</p>
            ) : (
              <div style={{ marginTop: 8 }}>
                {proximas.map((r, i) => (
                  <div key={r.userId} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "9px 0", borderTop: i === 0 ? 0 : "1px solid var(--line)" }}>
                    <div style={{ minWidth: 0 }}>
                      <b style={{ fontSize: 12, display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.email || "—"}</b>
                      <div className="lab" style={{ fontSize: 10.5 }}>{r.plano ?? "—"} · vence {dt(r.periodEnd)}</div>
                    </div>
                    <b style={{ flex: "none" }}>{r.valor ? brl(r.valor) : "—"}</b>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="g" style={{ marginBottom: 14 }}>
          <div className="hd">
            <div>
              <h3>Fluxo do mês</h3>
              <div className="lab" style={{ fontSize: 10.5 }}>Receita, custos e o que realmente sobra na conta</div>
            </div>
          </div>
          <div className="row c3" style={{ margin: "10px 0 0", gap: 10 }}>
            {fluxo.map((col) => (
              <div key={col.label} className="s">
                <span>{col.label}</span>
                <b style={{ color: col.color }}>{col.value < 0 ? `− ${brl(-col.value)}` : brl(col.value)}</b>
                <small style={{ display: "block", fontSize: 9.5, color: "var(--mut)" }}>{col.hint}</small>
              </div>
            ))}
          </div>
        </div>

        <div className="row" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 10 }}>
          {cards.map((c) => (
            <div key={c.label} className="g kv">
              <span className="lab">{c.label}</span>
              <b style={c.label.startsWith("A cobrar") ? { color: "var(--red)" } : undefined}>{c.value}</b>
            </div>
          ))}
        </div>

        <div className="g">
          <AdminAccountsTabs v2 ativos={contas.ativos} teste={contas.teste} expirados={contas.expirados} />
          <p className="lab" style={{ fontSize: 10.5, marginTop: 10 }}>
            As pessoas em vermelho (teste expirado / cancelou / pagamento falhou) são as de contato prioritário para fechar a mensalidade.
            Contas de teste expirado são <b>excluídas automaticamente {graceDays} dias</b> após o fim do teste (o contato fica salvo abaixo).
          </p>
        </div>

        {affiliates}

        <div className="g" style={{ marginTop: 14 }}>
          <h3>Contatos de contas excluídas{lost.length > 0 ? ` · ${lost.length}` : ""}</h3>
          <div className="lab" style={{ fontSize: 10.5 }}>
            Guardamos e-mail e WhatsApp mesmo após a exclusão, para você entender por que a pessoa não fechou e tentar recuperar.
          </div>
          <div style={{ overflowX: "auto" }}>
            <table style={{ marginTop: 6, minWidth: 640 }}>
              <thead>
                <tr><th>E-mail</th><th>Contato (WhatsApp)</th><th>Motivo</th><th>Plano</th><th>Excluída em</th></tr>
              </thead>
              <tbody>
                {lost.map((l, i) => (
                  <tr key={i}>
                    <td><b>{l.email ?? "—"}</b></td>
                    <td>
                      {l.phone ? (
                        <a href={`https://wa.me/${l.phone.replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer" style={{ color: "var(--acc)" }}>
                          {l.phone}
                        </a>
                      ) : (
                        <span style={{ color: "var(--mut)" }}>—</span>
                      )}
                    </td>
                    <td style={{ color: "var(--mut)" }}>{l.reason ?? "—"}</td>
                    <td style={{ color: "var(--mut)" }}>{l.tier ?? "—"}</td>
                    <td style={{ color: "var(--mut)" }}>{dt(l.deleted_at)}</td>
                  </tr>
                ))}
                {lost.length === 0 && (
                  <tr>
                    <td colSpan={5} style={{ textAlign: "center", padding: "24px 4px", color: "var(--mut)" }}>Nenhuma conta excluída ainda.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
    </>
  );
}
