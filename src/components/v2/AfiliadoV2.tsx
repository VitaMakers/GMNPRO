import Link from "next/link";
import CopyBtnV2 from "./CopyBtnV2";
import { PageHead } from "./ui";

function brl(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export interface AfiliadoV2Ref {
  referred_user_id: string;
  status: string;
  first_payment_cents: number | null;
  created_at: string;
}

const SUB = "Compartilhe seu link, acompanhe as visitas e ganhe comissão por cada cliente que assinar";

/** Indicação (v2) — conta que ainda não faz parte do programa. */
export function AfiliadoV2Empty({ isAdmin, commissionPct }: { isAdmin: boolean; commissionPct: number }) {
  return (
    <>
      <PageHead title="Indicação" sub={SUB} />
      <div className="g" style={{ textAlign: "center", padding: "40px 24px" }}>
        <h3>Sua conta ainda não tem um link de indicação</h3>
        <p className="lab" style={{ fontSize: 12.5, maxWidth: 460, margin: "8px auto 0", lineHeight: 1.6 }}>
          {isAdmin
            ? "Para gerar o link desta conta, abra o Admin e use o botão “Afiliado” na linha da conta desejada."
            : "Fale com a equipe do GMN Profile para liberar o seu link de indicação e começar a ganhar comissões."}
        </p>
        <p className="lab" style={{ fontSize: 11.5, marginTop: 10 }}>
          A comissão é de {commissionPct}% de cada mensalidade paga dos seus indicados (recorrente).
        </p>
        {isAdmin ? (
          <Link href="/admin" className="btn a" style={{ marginTop: 16 }}>Abrir o Admin</Link>
        ) : null}
      </div>
    </>
  );
}

/** Indicação (v2) — mesmos dados da tela atual de afiliados. */
export default function AfiliadoV2({
  link,
  commissionCents,
  commissionPct,
  totalClicks,
  uniqueVisitors,
  signups,
  paidCount,
  refs,
  commByReferred,
}: {
  link: string;
  commissionCents: number;
  commissionPct: number;
  totalClicks: number;
  uniqueVisitors: number;
  signups: number;
  paidCount: number;
  refs: AfiliadoV2Ref[];
  commByReferred: Record<string, number>;
}) {
  const cards = [
    { label: "Visitas no link", value: totalClicks, hint: "cliques totais" },
    { label: "Pessoas (únicas)", value: uniqueVisitors, hint: "visitantes diferentes" },
    { label: "Cadastros", value: signups, hint: "entraram pelo link" },
    { label: "Clientes pagantes", value: paidCount, hint: "fizeram o 1º pagamento" },
  ];
  return (
    <>
      <PageHead title="Indicação" sub={SUB} />
      <div className="row c21">
        <div className="g">
          <span className="lab">Seu link de indicação</span>
          <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 8, flexWrap: "wrap" }}>
            <code style={{ flex: 1, minWidth: 220, background: "var(--sub)", borderRadius: 11, padding: "11px 14px", fontSize: 13, fontWeight: 600, color: "var(--ink)", overflowX: "auto", whiteSpace: "nowrap" }}>
              {link}
            </code>
            <CopyBtnV2 text={link} />
          </div>
          <div className="lab" style={{ fontSize: 11.5, marginTop: 10 }}>
            Envie esse link no grupo. Cada visita e cada cadastro aparecem aqui embaixo.
          </div>
        </div>
        <div className="g darkc">
          <span className="lab" style={{ color: "rgba(255,255,255,.65)" }}>Comissão acumulada</span>
          <b style={{ fontSize: 30, fontWeight: 600, display: "block", margin: "4px 0", color: "#2bbfb0" }}>{brl(commissionCents)}</b>
          <span className="lab" style={{ color: "rgba(255,255,255,.6)", fontSize: 11 }}>
            {commissionPct}% de cada mensalidade paga dos seus indicados (recorrente)
          </span>
        </div>
      </div>

      <div className="row c4">
        {cards.map((c) => (
          <div key={c.label} className="g kv">
            <span className="lab">{c.label}</span>
            <b>{c.value.toLocaleString("pt-BR")}</b>
            <span className="lab">{c.hint}</span>
          </div>
        ))}
      </div>

      <div className="g">
        <div className="hd">
          <h3>Suas indicações</h3>
          <span className="lab" style={{ fontSize: 11 }}>
            {paidCount} pagante{paidCount === 1 ? "" : "s"} de {signups} cadastro{signups === 1 ? "" : "s"}
          </span>
        </div>
        <div style={{ overflowX: "auto" }}>
          <table style={{ marginTop: 6, minWidth: 480 }}>
            <thead>
              <tr><th>Indicação</th><th>Status</th><th>1º pagamento</th><th>Comissão</th></tr>
            </thead>
            <tbody>
              {refs.length === 0 ? (
                <tr>
                  <td colSpan={4} style={{ textAlign: "center", padding: "28px 4px", color: "var(--mut)" }}>
                    Ainda não há indicações. Compartilhe seu link!
                  </td>
                </tr>
              ) : (
                refs.map((r, i) => {
                  const comm = commByReferred[r.referred_user_id] ?? 0;
                  return (
                    <tr key={i}>
                      <td>{new Date(r.created_at).toLocaleDateString("pt-BR")}</td>
                      <td>{r.status === "paid" ? <span className="tag">Pagante</span> : <span className="tag n">Cadastrado</span>}</td>
                      <td>{r.first_payment_cents ? brl(r.first_payment_cents) : "—"}</td>
                      <td>{comm > 0 ? <b style={{ color: "var(--acc)" }}>{brl(comm)}</b> : "—"}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
