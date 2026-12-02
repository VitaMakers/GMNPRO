"use client";

import { useState } from "react";
import Link from "next/link";
import { Modal } from "./ui";
import { useV2Records, v2Create } from "@/lib/v2store";
import { DEFAULT_STAGES, leadColor, type Deal, type PipelineStagesData } from "@/lib/v2types";
import "./tools3.css";

const DURACOES = ["3 meses", "6 meses", "12 meses", "24 meses", "Sem prazo"];

export interface PipelineSeed {
  empresa: string;
  telefone?: string;
  placeId?: string;
  nota: number;
  /** Explica de onde veio a nota (ex.: "perfil fraco, sem site"). */
  notaMotivo?: string;
  /** Texto que vai junto no negócio (nota do perfil, o que melhorar, link). */
  obs?: string;
}

/** Janela "Adicionar ao Pipeline" da Pré-análise: cria o negócio (kind "deal"). */
export default function AddToPipelineModal({ open, onClose, seed }: { open: boolean; onClose: () => void; seed: PipelineSeed }) {
  const stagesRec = useV2Records<PipelineStagesData>("pipeline_stages");
  const saved = stagesRec.rows[0]?.data?.stages;
  const stages = (Array.isArray(saved) && saved.length ? saved : DEFAULT_STAGES).filter((s) => !s.tipo);

  const [empresa, setEmpresa] = useState(seed.empresa);
  const [contato, setContato] = useState("");
  const [telefone, setTelefone] = useState(seed.telefone ?? "");
  const [email, setEmail] = useState("");
  const [etapa, setEtapa] = useState<string | null>(null);
  const [valor, setValor] = useState("");
  const [fechamento, setFechamento] = useState("");
  const [responsavel, setResponsavel] = useState("");
  const [servico, setServico] = useState("Gestão do perfil");
  const [duracao, setDuracao] = useState("12 meses");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState(false);

  const etapaSel = etapa && stages.some((s) => s.id === etapa) ? etapa : stages[0]?.id ?? "novo";

  async function add() {
    if (!empresa.trim()) { setErr("Informe o nome da empresa."); return; }
    setBusy(true);
    setErr("");
    try {
      const deal: Deal = {
        empresa: empresa.trim(),
        contato: contato.trim() || undefined,
        telefone: telefone.trim() || undefined,
        email: email.trim() || undefined,
        servico: servico.trim() || "Gestão do perfil",
        valor: Number(valor) || 0,
        etapa: etapaSel,
        responsavel: responsavel.trim() || undefined,
        fechamento: fechamento || undefined,
        duracao,
        origem: "Pré-análise",
        obs: seed.obs,
        nota: seed.nota,
        notaFonte: "Pré-análise",
        placeId: seed.placeId,
      };
      await v2Create<Deal>("deal", deal);
      setDone(true);
    } catch {
      setErr("Não foi possível adicionar agora. Tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  const g2 = { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 } as const;

  if (done) {
    return (
      <Modal open={open} onClose={onClose} title="Negócio adicionado" sub={`${empresa.trim()} entrou no Pipeline com a nota e as observações da pré-análise.`}>
        {!stagesRec.persisted && <div className="s" style={{ marginTop: 10, fontSize: 11.5 }}>Por enquanto o negócio ficou salvo só neste navegador.</div>}
        <div style={{ display: "flex", gap: 6, justifyContent: "flex-end", marginTop: 14 }}>
          <button className="bd" onClick={onClose} style={{ background: "var(--track)", color: "var(--ink)" }}>Continuar aqui</button>
          <Link className="bd" href="/pipeline" style={{ background: "var(--acc)", textDecoration: "none" }}>Abrir o Pipeline</Link>
        </div>
      </Modal>
    );
  }

  return (
    <Modal open={open} onClose={onClose} title="Adicionar ao Pipeline" sub="O negócio entra na etapa escolhida, já com a nota da pré-análise.">
      <div style={g2}>
        <div><span className="fd">Empresa</span><input className="in" value={empresa} onChange={(e) => setEmpresa(e.target.value)} /></div>
        <div><span className="fd">Contato</span><input className="in" value={contato} onChange={(e) => setContato(e.target.value)} placeholder="Nome de quem decide" /></div>
      </div>
      <div style={g2}>
        <div><span className="fd">Telefone / WhatsApp</span><input className="in" value={telefone} onChange={(e) => setTelefone(e.target.value)} placeholder="opcional" /></div>
        <div><span className="fd">E-mail</span><input className="in" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="opcional" /></div>
      </div>
      <span className="fd">Etapa</span>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 5 }}>
        {stages.map((s) => (
          <button key={s.id} type="button" className={`t3pill${etapaSel === s.id ? " on" : ""}`} onClick={() => setEtapa(s.id)}>{s.nome}</button>
        ))}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
        <div><span className="fd">Valor mensal (R$)</span><input className="in" inputMode="numeric" value={valor} onChange={(e) => setValor(e.target.value.replace(/\D/g, ""))} placeholder="0" /></div>
        <div><span className="fd">Previsão de fechamento</span><input className="in" type="date" value={fechamento} onChange={(e) => setFechamento(e.target.value)} /></div>
        <div><span className="fd">Responsável</span><input className="in" value={responsavel} onChange={(e) => setResponsavel(e.target.value)} placeholder="Você" /></div>
      </div>
      <div style={g2}>
        <div><span className="fd">Serviço</span><input className="in" value={servico} onChange={(e) => setServico(e.target.value)} /></div>
        <div><span className="fd">Origem</span><div className="in">Pré-análise</div></div>
      </div>
      <span className="fd">Tempo de contrato</span>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 5 }}>
        {DURACOES.map((d) => (
          <button key={d} type="button" className={`t3pill${duracao === d ? " on" : ""}`} onClick={() => setDuracao(d)}>{d}</button>
        ))}
      </div>
      <div className="s" style={{ marginTop: 10, fontSize: 12 }}>
        Nota do lead: <b style={{ display: "inline", fontSize: 13, color: leadColor(seed.nota) }}>{seed.nota}</b>{" "}
        <span className="au m" style={{ fontSize: 10 }}>da Pré-análise{seed.notaMotivo ? ` · ${seed.notaMotivo}` : ""}</span>
      </div>
      <div className="s" style={{ marginTop: 8, fontSize: 11.5 }}>Vai junto: nota do perfil, o que melhorar e o link da pré-análise, para usar na proposta.</div>
      {err && <p className="t3err" style={{ marginTop: 8 }}>{err}</p>}
      <div style={{ display: "flex", gap: 6, justifyContent: "flex-end", marginTop: 14 }}>
        <button className="bd" onClick={onClose} style={{ background: "var(--track)", color: "var(--ink)" }}>Cancelar</button>
        <button className="bd" onClick={add} disabled={busy} style={{ background: "var(--acc)" }}>{busy ? "Adicionando…" : "Adicionar ao Pipeline"}</button>
      </div>
    </Modal>
  );
}
