"use client";

import { useEffect, useRef, useState } from "react";
import { PageHead } from "./ui";
import { useV2Records } from "@/lib/v2store";
import type { Deal } from "@/lib/v2types";
import "./tools3.css";

type Branding = { name: string | null; logo_url: string | null; color: string | null; phone: string | null; site: string | null };

const SERVICOS = [
  "Otimização do perfil",
  "Postagens (8 por mês)",
  "Respostas de avaliações com IA",
  "Relatório mensal com sua marca",
  "Proteção do perfil 24h",
  "Análise de ranking no mapa",
  "Geotag de fotos",
];
const TITULO_PADRAO = "Gestão do Perfil no Google Meu Negócio";

/** Propostas no visual v2: mesma proposta imprimível, agora puxando os dados de um negócio do Pipeline. */
export default function PropostaV2({ branding }: { branding: Branding }) {
  const deals = useV2Records<Deal>("deal");
  const [dealId, setDealId] = useState("");
  const [cliente, setCliente] = useState("");
  const [titulo, setTitulo] = useState(TITULO_PADRAO);
  const [valor, setValor] = useState("790");
  const [duracao, setDuracao] = useState("");
  const [validade, setValidade] = useState("7");
  const [obs, setObs] = useState("");
  const [sel, setSel] = useState<string[]>(SERVICOS.slice(0, 4));
  const color = branding.color || "#0a2149";
  const agencia = branding.name || "Sua Agência";

  function pullDeal(id: string) {
    setDealId(id);
    const d = deals.rows.find((r) => r.id === id)?.data;
    if (!d) return;
    setCliente(d.empresa ?? "");
    setTitulo(d.servico?.trim() || TITULO_PADRAO);
    setValor(d.valor ? String(Math.round(d.valor)) : "");
    setDuracao(d.duracao ?? "");
  }

  // Atalhos: /propostas?deal=<id> (vindo do Pipeline) e ?cliente=<nome> (vindo da Pré-análise).
  const qsDone = useRef(false);
  useEffect(() => {
    if (qsDone.current) return;
    const qs = new URLSearchParams(window.location.search);
    const id = qs.get("deal");
    if (id) {
      if (deals.loading) return;
      qsDone.current = true;
      pullDeal(id);
      return;
    }
    qsDone.current = true;
    const c = qs.get("cliente");
    if (c) setCliente(c);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deals.loading]);

  function toggle(s: string) {
    setSel((cur) => (cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s]));
  }

  const valorFmt = valor ? `R$ ${Number(valor).toLocaleString("pt-BR")}` : "R$ —";
  const semPrazo = !duracao || /sem prazo/i.test(duracao);

  return (
    <div className="t3print-root">
      <PageHead title="Propostas" sub="Proposta comercial com a sua marca, pronta em um minuto." />
      <div className="row t3grid" style={{ gridTemplateColumns: "380px 1fr", alignItems: "start" }}>
        <div className="g">
          <span className="rlb">Puxar de um negócio</span>
          {deals.loading ? (
            <div className="lab" style={{ marginTop: 6 }}>Carregando negócios…</div>
          ) : deals.rows.length === 0 ? (
            <div className="lab" style={{ marginTop: 6, lineHeight: 1.5 }}>
              Nenhum negócio no <a href="/pipeline" style={{ color: "var(--acc)" }}>Pipeline</a> ainda. Preencha os dados abaixo ou crie o negócio lá: ele alimenta a proposta.
            </div>
          ) : (
            <>
              <select className="in" value={dealId} onChange={(e) => pullDeal(e.target.value)}>
                <option value="">Escolher um negócio do Pipeline…</option>
                {deals.rows.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.data.empresa}{r.data.valor ? ` · R$ ${Number(r.data.valor).toLocaleString("pt-BR")}/mês` : ""}
                  </option>
                ))}
              </select>
              <div className="lab" style={{ fontSize: 10.5, marginTop: 4 }}>Cliente, serviço, valor e tempo de contrato vêm do negócio. Você pode ajustar abaixo.</div>
            </>
          )}

          <span className="rlb" style={{ marginTop: 16 }}>Proposta</span>
          <span className="fd">Cliente</span>
          <input className="in" value={cliente} onChange={(e) => setCliente(e.target.value)} placeholder="Ex.: Pizzaria do João" />
          <span className="fd">Serviço</span>
          <input className="in" value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder={TITULO_PADRAO} />
          <span className="fd">Serviços inclusos</span>
          <div>
            {SERVICOS.map((s, i) => (
              <div key={s} className="tg" style={{ fontSize: 12.5, padding: "7px 0", ...(i === 0 ? { borderTop: 0 } : {}) }}>
                <span>{s}</span>
                <span className={`sw${sel.includes(s) ? "" : " off"}`} role="switch" aria-checked={sel.includes(s)} aria-label={s} tabIndex={0} onClick={() => toggle(s)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(s); } }} />
              </div>
            ))}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <div><span className="fd">Valor mensal (R$)</span><input className="in" inputMode="numeric" value={valor} onChange={(e) => setValor(e.target.value.replace(/\D/g, ""))} /></div>
            <div><span className="fd">Validade (dias)</span><input className="in" inputMode="numeric" value={validade} onChange={(e) => setValidade(e.target.value.replace(/\D/g, ""))} /></div>
          </div>
          <span className="fd">Tempo de contrato</span>
          <input className="in" value={duracao} onChange={(e) => setDuracao(e.target.value)} placeholder="Ex.: 12 meses (opcional)" />
          <span className="fd">Observação (opcional)</span>
          <textarea className="in" rows={2} value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Condições, prazo de início…" />
          <button className="bd" onClick={() => window.print()} style={{ marginTop: 14, width: "100%", justifyContent: "center", background: "var(--acc)" }}>Baixar proposta (PDF)</button>
          <div className="lab" style={{ fontSize: 10.5, marginTop: 6, textAlign: "center" }}>Use &ldquo;Salvar como PDF&rdquo; na janela de impressão.</div>
        </div>

        <div className="doc t3print">
          <div className="dh" style={{ background: color }}>
            <span style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {branding.logo_url ? <img src={branding.logo_url} alt="" style={{ height: 34, width: "auto" }} /> : null}
              <b style={{ fontSize: 16 }}>{agencia}</b>
            </span>
            <span style={{ fontSize: 10, letterSpacing: ".18em", opacity: 0.8 }}>PROPOSTA COMERCIAL</span>
          </div>
          <div className="db" style={{ color: "#1c2530", padding: "22px 26px" }}>
            <span style={{ fontSize: 11, color: "#5f6b78" }}>Para</span>
            <div style={{ fontSize: 20, fontWeight: 600, color: cliente ? undefined : "#9aa4af" }}>{cliente || "Nome do cliente"}</div>
            <p style={{ fontWeight: 600, margin: "16px 0 4px", fontSize: 13 }}>{titulo.trim() || TITULO_PADRAO}</p>
            {sel.length === 0 ? (
              <p style={{ padding: "9px 0", borderTop: "1px solid #eef1f5", fontSize: 12.5, color: "#5f6b78" }}>Selecione os serviços ao lado.</p>
            ) : sel.map((s) => (
              <div key={s} style={{ display: "flex", justifyContent: "space-between", padding: "9px 0", borderTop: "1px solid #eef1f5", fontSize: 12.5 }}>
                <span>{s}</span><b style={{ color }}>incluso</b>
              </div>
            ))}
            <div style={{ background: color, color: "#fff", borderRadius: 14, padding: "14px 18px", display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 14 }}>
              <span>Investimento mensal{semPrazo ? "" : <small style={{ display: "block", opacity: 0.8, fontSize: 11 }}>Contrato de {duracao}</small>}</span>
              <b style={{ fontSize: 22 }}>{valorFmt}</b>
            </div>
            {obs && <p style={{ marginTop: 14, fontSize: 12.5, color: "#5f6b78", whiteSpace: "pre-wrap" }}>{obs}</p>}
            <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8, borderTop: "1px solid #e6eaee", marginTop: 18, paddingTop: 10, fontSize: 11, color: "#5f6b78" }}>
              <span>Proposta válida por {validade || "7"} dias.</span>
              <span>{[agencia, branding.phone, branding.site].filter(Boolean).join(" · ")}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
