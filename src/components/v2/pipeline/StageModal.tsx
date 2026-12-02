"use client";

import { useEffect, useState } from "react";
import { Modal } from "@/components/v2/ui";
import type { PipelineStage } from "@/lib/v2types";
import { DelBtn, ModalFoot, STAGE_COLORS, grid2, inStyle } from "./shared";

interface Props {
  /** etapa em edição; `novo` = ainda não existe na lista */
  state: { stage: PipelineStage; novo: boolean } | null;
  dealsNaEtapa: number;
  onClose: () => void;
  onSave: (stage: PipelineStage, novo: boolean) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export default function StageModal({ state, dealsNaEtapa, onClose, onSave, onDelete }: Props) {
  const [nome, setNome] = useState("");
  const [prob, setProb] = useState("");
  const [cor, setCor] = useState("#2563eb");
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState("");

  useEffect(() => {
    if (!state) return;
    setNome(state.novo ? "" : state.stage.nome);
    setProb(String(state.stage.prob));
    setCor(state.stage.cor);
    setSure(false);
    setBusy(false);
    setErro("");
  }, [state]);

  if (!state) return null;
  const salvar = async () => {
    const n = nome.trim();
    if (!n) { setErro("Dê um nome para a etapa."); return; }
    const p = Math.max(0, Math.min(100, Math.round(Number(prob) || 0)));
    setBusy(true);
    try {
      await onSave({ ...state.stage, nome: n, prob: p, cor }, state.novo);
    } catch {
      setErro("Não foi possível salvar agora. Tente de novo.");
      setBusy(false);
    }
  };

  return (
    <Modal open onClose={onClose} width={460} title={state.novo ? "Nova etapa" : "Editar etapa"} sub="A probabilidade entra na previsão ponderada: valor do negócio × chance de fechar.">
      <div style={grid2}>
        <label><span className="fd">Nome da etapa</span><input className="in" style={inStyle} value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Reunião marcada" autoFocus onKeyDown={(e) => { if (e.key === "Enter") void salvar(); }} /></label>
        <label><span className="fd">Chance de fechar (%)</span><input className="in" style={inStyle} value={prob} onChange={(e) => setProb(e.target.value.replace(/[^\d]/g, "").slice(0, 3))} inputMode="numeric" /></label>
      </div>
      <span className="fd">Cor</span>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 7 }}>
        {STAGE_COLORS.map((c) => (
          <button key={c} type="button" aria-label={`Cor ${c}`} aria-pressed={c === cor} onClick={() => setCor(c)} style={{ width: 24, height: 24, borderRadius: 99, background: c, border: 0, cursor: "pointer", boxShadow: c === cor ? "0 0 0 2px var(--pop), 0 0 0 4px var(--acc2)" : "none" }} />
        ))}
      </div>
      {erro ? <div role="alert" style={{ marginTop: 10, fontSize: 12, color: "#be123c" }}>{erro}</div> : null}
      {!state.novo && dealsNaEtapa > 0 ? <div className="lab" style={{ marginTop: 12, fontSize: 11 }}>Para excluir esta etapa, mova antes {dealsNaEtapa === 1 ? "o negócio que está nela" : `os ${dealsNaEtapa} negócios que estão nela`}.</div> : null}
      <ModalFoot
        onCancel={onClose}
        onOk={salvar}
        busy={busy}
        okLabel={state.novo ? "Criar etapa" : "Salvar"}
        left={!state.novo && dealsNaEtapa === 0 ? <DelBtn sure={sure} label="Excluir etapa" onClick={() => { if (sure) void onDelete(state.stage.id); else setSure(true); }} /> : null}
      />
    </Modal>
  );
}
