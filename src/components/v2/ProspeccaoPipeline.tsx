"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Modal } from "@/components/v2/ui";
import { useV2Records, v2Create } from "@/lib/v2store";
import { DEFAULT_STAGES, leadColor, leadScore, type Deal, type PipelineStagesData } from "@/lib/v2types";

/** Resultado da Prospecção (mesmo formato de /api/prospeccao). */
export interface ProspectRow {
  rank: number;
  name: string;
  category: string | null;
  address: string | null;
  phone: string | null;
  website: string | null;
  rating: number | null;
  reviews: number | null;
  claimed: boolean | null;
  placeId: string | null;
  mapsUrl: string | null;
}

const DURACOES = ["3 meses", "6 meses", "12 meses", "24 meses", "Sem prazo"] as const;
const SERVICOS = ["Gestão do perfil", "Gestão do perfil + posts", "Otimização inicial", "Gestão de avaliações", "Consultoria"];
const keyOf = (p: ProspectRow) => p.placeId ?? `${p.rank}-${p.name}`;
const norm = (s: string) => s.trim().toLowerCase();

/** Nota do lead a partir dos sinais públicos que a busca traz (nota, nº de avaliações, site). */
function scoreOf(p: ProspectRow) {
  return leadScore({ hasWebsite: !!p.website, reviews: p.reviews, rating: p.rating });
}
function scoreWhy(p: ProspectRow) {
  const w: string[] = [];
  w.push(p.website ? "tem site" : "sem site");
  if (p.reviews != null) w.push(p.reviews < 20 ? "poucas avaliações" : `${p.reviews.toLocaleString("pt-BR")} avaliações`);
  if (p.rating != null) w.push(`nota ${p.rating.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}`);
  if (p.claimed === false) w.push("perfil não reivindicado");
  return w.join(", ");
}

/**
 * Tabela de resultados da Prospecção no visual v2, com a ação "+ Pipeline":
 * cria um negócio (kind "deal") já ligado ao place id, com origem "Prospecção".
 */
export default function ProspectTableV2({ items }: { items: ProspectRow[] }) {
  const deals = useV2Records<Deal>("deal");
  const stagesRec = useV2Records<PipelineStagesData>("pipeline_stages");
  const stages = useMemo(() => {
    const st = stagesRec.rows[0]?.data?.stages;
    const all = Array.isArray(st) && st.length > 0 ? st : DEFAULT_STAGES;
    const open = all.filter((s) => !s.tipo);
    return open.length > 0 ? open : DEFAULT_STAGES.filter((s) => !s.tipo);
  }, [stagesRec.rows]);

  // Negócios que já existem para as empresas da lista (pelo place id ou pelo nome).
  const inPipeline = useMemo(() => {
    const ids = new Set<string>(), names = new Set<string>();
    for (const d of deals.rows) {
      if (d.data?.placeId) ids.add(d.data.placeId);
      if (d.data?.empresa) names.add(norm(d.data.empresa));
    }
    return (p: ProspectRow) => (p.placeId ? ids.has(p.placeId) : false) || names.has(norm(p.name));
  }, [deals.rows]);

  const [target, setTarget] = useState<ProspectRow | null>(null);
  const [added, setAdded] = useState<{ nome: string; etapa: string } | null>(null);

  return (
    <>
      {added && (
        <div className="s" style={{ marginBottom: 10, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", fontSize: 12.5, color: "var(--ink)", border: "1.5px solid var(--acc2)" }}>
          <span style={{ fontSize: 12.5, color: "var(--ink)" }}><b style={{ display: "inline", fontSize: 12.5 }}>{added.nome}</b> entrou no Pipeline em &ldquo;{added.etapa}&rdquo;.</span>
          <Link href="/pipeline" className="btn a sm">Abrir o Pipeline</Link>
          <span style={{ marginLeft: "auto", cursor: "pointer", fontSize: 11.5 }} role="button" onClick={() => setAdded(null)}>fechar</span>
        </div>
      )}
      {!deals.loading && !deals.persisted && (
        <div className="lab" style={{ fontSize: 11, marginBottom: 8 }}>Os negócios do Pipeline estão sendo guardados só neste navegador por enquanto.</div>
      )}
      <div className="tw">
        <table style={{ minWidth: 900 }}>
          <thead>
            <tr><th>Negócio</th><th>Nota</th><th>Avaliações</th><th>Site</th><th>Telefone</th><th>Situação</th><th /></tr>
          </thead>
          <tbody>
            {items.map((p) => {
              const has = inPipeline(p);
              return (
                <tr key={keyOf(p)}>
                  <td style={{ maxWidth: 300 }}>
                    <b style={{ fontWeight: 500 }}>{p.name}</b>
                    <div className="lab" style={{ fontSize: 10.5, lineHeight: 1.4 }}>{[p.category, p.address].filter(Boolean).join(" · ") || "—"}</div>
                  </td>
                  <td>{p.rating != null ? p.rating.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : "—"}</td>
                  <td>{p.rating != null || p.reviews != null ? (p.reviews ?? 0).toLocaleString("pt-BR") : <span className="lab">sem avaliações</span>}</td>
                  <td>
                    {p.website
                      ? <a href={p.website} target="_blank" rel="noreferrer" className="tag" title={p.website.replace(/^https?:\/\/(www\.)?/, "")} style={{ textDecoration: "none" }}>tem site</a>
                      : <span className="tag b">sem site</span>}
                  </td>
                  <td style={{ whiteSpace: "nowrap" }}>{p.phone ?? <span className="lab">—</span>}</td>
                  <td>
                    {p.claimed === false ? <span className="tag w">não reivindicado</span> : p.claimed === true ? <span className="tag n">reivindicado</span> : <span className="lab">—</span>}
                  </td>
                  <td style={{ lineHeight: 2.1, whiteSpace: "nowrap", textAlign: "right" }}>
                    {p.placeId && <Link className="btn l" href={`/auditoria?placeId=${encodeURIComponent(p.placeId)}`}>Pré-análise</Link>}{" "}
                    {p.placeId && <Link className="btn l" href={`/ranking?placeId=${encodeURIComponent(p.placeId)}&nome=${encodeURIComponent(p.name)}`}>Ranking</Link>}{" "}
                    {p.mapsUrl && <a className="btn l" href={p.mapsUrl} target="_blank" rel="noreferrer">Maps</a>}{" "}
                    {has
                      ? <Link className="btn l" href="/pipeline" style={{ color: "var(--acc)", padding: "9px 12px" }} title="Esta empresa já tem um negócio no Pipeline">No Pipeline</Link>
                      : <button type="button" className="btn a" style={{ padding: "9px 12px" }} onClick={() => { setAdded(null); setTarget(p); }}>+ Pipeline</button>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <AddToPipelineModal
        prospect={target}
        stages={stages}
        onClose={() => setTarget(null)}
        onAdded={(nome, etapa) => { setTarget(null); setAdded({ nome, etapa }); }}
      />
    </>
  );
}

function AddToPipelineModal({ prospect, stages, onClose, onAdded }: {
  prospect: ProspectRow | null;
  stages: { id: string; nome: string; cor: string }[];
  onClose: () => void;
  onAdded: (nome: string, etapa: string) => void;
}) {
  const [empresa, setEmpresa] = useState("");
  const [contato, setContato] = useState("");
  const [telefone, setTelefone] = useState("");
  const [email, setEmail] = useState("");
  const [etapa, setEtapa] = useState("");
  const [valor, setValor] = useState("");
  const [fechamento, setFechamento] = useState("");
  const [responsavel, setResponsavel] = useState("");
  const [servico, setServico] = useState(SERVICOS[0]);
  const [duracao, setDuracao] = useState<string>("12 meses");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  // Preenche com o que a busca já trouxe, cada vez que abre para outra empresa.
  useEffect(() => {
    if (!prospect) return;
    setEmpresa(prospect.name);
    setContato("");
    setTelefone(prospect.phone ?? "");
    setEmail("");
    setEtapa(stages[0]?.id ?? "novo");
    setValor("");
    setFechamento("");
    setResponsavel("");
    setServico(SERVICOS[0]);
    setDuracao("12 meses");
    setErr("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prospect]);

  if (!prospect) return null;
  const nota = scoreOf(prospect);
  const valorNum = Number(valor.replace(/\./g, "").replace(",", ".").replace(/[^0-9.]/g, "")) || 0;
  const etapaSel = stages.find((s) => s.id === etapa) ?? stages[0];

  async function save() {
    if (!prospect || !etapaSel) return;
    const nome = empresa.trim();
    if (!nome) { setErr("Informe o nome da empresa."); return; }
    setBusy(true);
    setErr("");
    try {
      const obs = [prospect.category, prospect.address, prospect.website, prospect.mapsUrl].filter(Boolean).join(" · ");
      const deal: Deal = {
        empresa: nome,
        servico: servico.trim() || SERVICOS[0],
        valor: valorNum,
        etapa: etapaSel.id,
        duracao,
        origem: "Prospecção",
        nota,
        notaFonte: "Prospecção",
        ...(contato.trim() ? { contato: contato.trim() } : {}),
        ...(telefone.trim() ? { telefone: telefone.trim() } : {}),
        ...(email.trim() ? { email: email.trim() } : {}),
        ...(responsavel.trim() ? { responsavel: responsavel.trim() } : {}),
        ...(fechamento ? { fechamento } : {}),
        ...(obs ? { obs } : {}),
        ...(prospect.placeId ? { placeId: prospect.placeId } : {}),
      };
      await v2Create<Deal>("deal", deal);
      onAdded(nome, etapaSel.nome);
    } catch {
      setErr("Não foi possível adicionar agora. Tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  const two = { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 } as const;
  return (
    <Modal open onClose={onClose} title="Adicionar ao Pipeline" sub="O negócio é criado com os dados da busca e entra na etapa escolhida.">
      <div style={two}>
        <label><span className="fd" style={{ marginTop: 0 }}>Empresa</span><input className="in" value={empresa} onChange={(e) => setEmpresa(e.target.value)} /></label>
        <label><span className="fd" style={{ marginTop: 0 }}>Contato</span><input className="in" value={contato} onChange={(e) => setContato(e.target.value)} placeholder="Nome de quem decide" /></label>
      </div>
      <div style={two}>
        <label><span className="fd">Telefone / WhatsApp</span><input className="in" value={telefone} onChange={(e) => setTelefone(e.target.value)} placeholder="opcional" /></label>
        <label><span className="fd">E-mail</span><input className="in" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="opcional" /></label>
      </div>
      <span className="fd">Etapa</span>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 5 }}>
        {stages.map((s) => (
          <button type="button" key={s.id} className={`btn ${s.id === etapaSel?.id ? "a" : "l"}`} style={{ padding: "6px 12px", fontSize: 11.5 }} onClick={() => setEtapa(s.id)}>
            <i className="lgd" style={{ background: s.cor, borderRadius: 9, margin: 0 }} />{s.nome}
          </button>
        ))}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
        <label><span className="fd">Valor mensal (R$)</span><input className="in" inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value.replace(/[^0-9.,]/g, ""))} placeholder="0" /></label>
        <label><span className="fd">Previsão de fechamento</span><input className="in" type="date" value={fechamento} onChange={(e) => setFechamento(e.target.value)} /></label>
        <label><span className="fd">Responsável</span><input className="in" value={responsavel} onChange={(e) => setResponsavel(e.target.value)} placeholder="Você" /></label>
      </div>
      <div style={two}>
        <label>
          <span className="fd">Serviço</span>
          <input className="in" list="agx-servicos" value={servico} onChange={(e) => setServico(e.target.value)} />
          <datalist id="agx-servicos">{SERVICOS.map((s) => <option key={s} value={s} />)}</datalist>
        </label>
        <div><span className="fd">Origem</span><div className="in">Prospecção</div></div>
      </div>
      <span className="fd">Tempo de contrato</span>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 5 }}>
        {DURACOES.map((d) => (
          <button type="button" key={d} className={`btn ${d === duracao ? "a" : "l"}`} style={{ padding: "6px 12px", fontSize: 11.5 }} onClick={() => setDuracao(d)}>{d}</button>
        ))}
      </div>
      <div className="s" style={{ marginTop: 10, fontSize: 12, color: "var(--ink)" }}>
        Nota do lead: <b style={{ display: "inline", fontSize: 14, color: leadColor(nota) }}>{nota}</b>{" "}
        <span className="au m" style={{ fontSize: 10 }}>da Prospecção: {scoreWhy(prospect)}</span>
      </div>
      <div className="s" style={{ marginTop: 10, fontSize: 11.5, color: "var(--mut)" }}>Vai junto: categoria, endereço, site e link do Google Maps, para usar na abordagem e na proposta.</div>
      {err && <div className="err" style={{ marginTop: 10 }}>{err}</div>}
      <div style={{ display: "flex", gap: 6, justifyContent: "flex-end", marginTop: 14 }}>
        <button type="button" className="bd" style={{ background: "var(--track)", color: "var(--ink)", fontSize: 12 }} onClick={onClose}>Cancelar</button>
        <button type="button" className="bd" style={{ background: "var(--acc)" }} onClick={save} disabled={busy}>{busy ? "Adicionando…" : "Adicionar ao Pipeline"}</button>
      </div>
    </Modal>
  );
}
