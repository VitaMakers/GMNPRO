"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Modal, initialsOf } from "@/components/v2/ui";
import { leadColor, type Deal, type PipelineStage } from "@/lib/v2types";
import { DURACOES, ORIGENS, SERVICOS, DelBtn, ModalFoot, Pills, grid2, grid3, inStyle, parseNota, parseValor, stagePills, temNota } from "./shared";

export interface DealModalState {
  id: string | null;        // null = negócio novo
  base: Partial<Deal>;      // valores iniciais
}

interface Props {
  state: DealModalState | null;
  stages: PipelineStage[];
  onClose: () => void;
  onSave: (id: string | null, data: Deal) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export default function DealModal({ state, stages, onClose, onSave, onDelete }: Props) {
  const [empresa, setEmpresa] = useState("");
  const [contato, setContato] = useState("");
  const [telefone, setTelefone] = useState("");
  const [email, setEmail] = useState("");
  const [etapa, setEtapa] = useState("");
  const [valor, setValor] = useState("");
  const [fechamento, setFechamento] = useState("");
  const [responsavel, setResponsavel] = useState("");
  const [servico, setServico] = useState("");
  const [origem, setOrigem] = useState("");
  const [duracao, setDuracao] = useState("12 meses");
  const [obs, setObs] = useState("");
  const [nota, setNota] = useState("");
  const [erro, setErro] = useState("");
  const [busy, setBusy] = useState(false);
  const [sure, setSure] = useState(false);

  useEffect(() => {
    if (!state) return;
    const b = state.base;
    setEmpresa(b.empresa ?? "");
    setContato(b.contato ?? "");
    setTelefone(b.telefone ?? "");
    setEmail(b.email ?? "");
    setEtapa(b.etapa && stages.some((s) => s.id === b.etapa) ? b.etapa : stages[0]?.id ?? "");
    setValor(b.valor ? String(b.valor).replace(".", ",") : "");
    setFechamento(b.fechamento ?? "");
    setResponsavel(b.responsavel ?? "");
    setServico(b.servico ?? (state.id ? "" : "Gestão do perfil"));
    setOrigem(b.origem ?? (state.id ? "" : "Indicação"));
    setDuracao(b.duracao ?? "12 meses");
    setObs(b.obs ?? "");
    setNota(temNota(b.nota) ? String(b.nota) : "");
    setErro("");
    setBusy(false);
    setSure(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  if (!state) return null;
  const novo = state.id === null;
  const base = state.base;
  const notaNum = parseNota(nota);
  const notaCor = notaNum !== null ? leadColor(notaNum) : "var(--mut)";
  const notaMudou = notaNum !== (temNota(base.nota) ? base.nota : null);
  const fonte = notaNum === null ? undefined : notaMudou ? "Manual" : base.notaFonte;
  const stageSel = stages.find((s) => s.id === etapa);

  const salvar = async () => {
    const nome = empresa.trim();
    if (!nome) { setErro("Informe o nome da empresa."); return; }
    if (nota.trim() && notaNum === null) { setErro("A nota do lead precisa ser um número de 0 a 100."); return; }
    setBusy(true);
    const data: Deal = {
      ...(base as Deal),
      empresa: nome,
      contato: contato.trim() || undefined,
      telefone: telefone.trim() || undefined,
      email: email.trim() || undefined,
      servico: servico.trim() || "Gestão do perfil",
      valor: parseValor(valor),
      etapa,
      responsavel: responsavel.trim() || undefined,
      fechamento: fechamento || undefined,
      duracao,
      origem: origem.trim() || "Outro",
      obs: obs.trim() || undefined,
      nota: notaNum,
      notaFonte: fonte,
    };
    try {
      await onSave(state.id, data);
    } catch {
      setErro("Não foi possível salvar agora. Tente de novo.");
      setBusy(false);
    }
  };

  const q = state.id ? `?deal=${encodeURIComponent(state.id)}` : "";
  const conexoes: [string, string][] = [
    ["Proposta", `/propostas${q}`],
    ["Contrato · Signa", `/solucoes${q}`],
    ["A receber · Financeiro", "/financeiro"],
    ["Previsão de receita", "/inicio"],
    ["Avisos de renovação", ""],
  ];

  return (
    <Modal open onClose={onClose}>
      <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
        <span className="lgo" style={{ width: 44, height: 44, fontSize: 13, borderColor: "var(--line)" }}>{empresa.trim() ? initialsOf(empresa) : "+"}</span>
        <div style={{ flex: 1 }}>
          <h4>{novo ? (base.origem === "Prospecção" || base.origem === "Pré-análise" ? "Adicionar ao Pipeline" : "Novo negócio") : "Dados do negócio"}</h4>
          <p style={{ margin: 0 }}>{novo ? "Preencha uma vez: o negócio alimenta propostas, contratos e o financeiro." : "Ajuste o que precisar e salve."}</p>
        </div>
      </div>

      <div style={grid2}>
        <label><span className="fd">Empresa</span><input className="in" style={inStyle} value={empresa} onChange={(e) => setEmpresa(e.target.value)} placeholder="Nome da empresa" autoFocus={novo} /></label>
        <label><span className="fd">Contato</span><input className="in" style={inStyle} value={contato} onChange={(e) => setContato(e.target.value)} placeholder="Nome de quem decide" /></label>
      </div>
      <div style={grid2}>
        <label><span className="fd">Telefone / WhatsApp</span><input className="in" style={inStyle} value={telefone} onChange={(e) => setTelefone(e.target.value)} placeholder="(19) 90000-0000" inputMode="tel" /></label>
        <label><span className="fd">E-mail</span><input className="in" style={inStyle} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="contato@empresa.com.br" /></label>
      </div>

      <span className="fd">Etapa</span>
      <Pills label="Etapa" value={etapa} onChange={setEtapa} options={stagePills(stages)} />
      {stageSel?.tipo === "ganho" && base.etapa !== etapa ? (
        <div className="lab" style={{ marginTop: 6, fontSize: 11 }}>Ao salvar como Ganho, a mensalidade entra em A receber no Financeiro.</div>
      ) : null}

      <div style={grid3}>
        <label><span className="fd">Valor mensal (R$)</span><input className="in" style={inStyle} value={valor} onChange={(e) => setValor(e.target.value)} placeholder="0" inputMode="decimal" /></label>
        <label><span className="fd">Previsão de fechamento</span><input className="in" style={inStyle} type="date" value={fechamento} onChange={(e) => setFechamento(e.target.value)} /></label>
        <label><span className="fd">Responsável</span><input className="in" style={inStyle} value={responsavel} onChange={(e) => setResponsavel(e.target.value)} placeholder="Quem cuida" /></label>
      </div>
      <div style={grid2}>
        <label><span className="fd">Serviço</span><input className="in" style={inStyle} value={servico} onChange={(e) => setServico(e.target.value)} list="pl-servicos" placeholder="Gestão do perfil" /></label>
        <label><span className="fd">Origem</span><input className="in" style={inStyle} value={origem} onChange={(e) => setOrigem(e.target.value)} list="pl-origens" placeholder="De onde veio" /></label>
      </div>
      <datalist id="pl-servicos">{SERVICOS.map((s) => <option key={s} value={s} />)}</datalist>
      <datalist id="pl-origens">{ORIGENS.map((s) => <option key={s} value={s} />)}</datalist>

      <span className="fd">Tempo de contrato</span>
      <Pills label="Tempo de contrato" value={duracao} onChange={setDuracao} options={DURACOES.map((d) => ({ value: d, label: d }))} />

      <label><span className="fd">Observações</span><textarea className="in" rows={2} style={{ ...inStyle, resize: "vertical" }} value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Anotações da conversa, próximo passo…" /></label>

      <span className="fd">Nota do lead <span className="au m" style={{ fontSize: 9.5 }}>{fonte ? (fonte === "Manual" ? "definida à mão" : `calculada pela ${fonte}`) : "sem nota"}</span></span>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 5 }}>
        <span className="bt" style={{ flex: 1, height: 7 }}>{notaNum !== null ? <b style={{ width: `${notaNum}%`, background: notaCor }} /> : null}</span>
        <input className="in" aria-label="Nota do lead (0 a 100)" value={nota} onChange={(e) => setNota(e.target.value.replace(/[^\d]/g, "").slice(0, 3))} placeholder="—" inputMode="numeric" style={{ ...inStyle, width: 64, marginTop: 0, padding: "6px 8px", textAlign: "center", fontWeight: 600, color: notaCor }} />
      </div>
      <div className="lab" style={{ fontSize: 10.5, marginTop: 4 }}>
        {notaNum === null
          ? "Este negócio ainda não tem nota. Ela vem da Prospecção ou da Pré-análise — ou digite um valor de 0 a 100."
          : "Perfil fraco, sem site e poucas avaliações aumentam a nota — mais oportunidade para a agência."}
      </div>

      <span className="fd">Conexões — estas informações alimentam:</span>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 5 }}>
        {conexoes.map(([t, href]) => href ? <Link key={t} className="cx" data-cgo="1" href={href}>{t}</Link> : <span key={t} className="cx">{t}</span>)}
      </div>

      {erro ? <div role="alert" style={{ marginTop: 10, fontSize: 12, color: "#be123c" }}>{erro}</div> : null}
      <ModalFoot
        onCancel={onClose}
        onOk={salvar}
        busy={busy}
        okLabel={novo ? "Adicionar ao Pipeline" : "Salvar"}
        left={state.id ? <DelBtn sure={sure} label="Excluir negócio" onClick={() => { if (sure && state.id) void onDelete(state.id); else setSure(true); }} /> : null}
      />
    </Modal>
  );
}
