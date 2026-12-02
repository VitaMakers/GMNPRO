"use client";

import { useMemo, useRef, useState } from "react";
import type { Deal } from "@/lib/v2types";
import type { V2Record } from "@/lib/v2store";
import {
  DURACOES, MERGE_FIELDS, defaultTitle, fromDeal, isHeading, missingFields, moneyShort, renderBody,
  type SignaConfig, type SignaContract,
} from "./signa";

export interface TemplateOption { key: string; nome: string; descricao?: string; corpo: string; cor: [string, string]; userId?: string }

export interface EditorForm {
  titulo: string;
  tituloAuto: boolean;
  cliente: string;
  signatario: string;
  email: string;
  servico: string;
  valor: string;
  duracao: string;
  corpo: string;
  dealId?: string;
  modelo?: string;
}
export interface EditorDraft { id: string | null; form: EditorForm; tplKey: string }

export const parseValor = (s: string) => {
  const n = Number(String(s).replace(/[^\d,.-]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : 0;
};

/** Folha do contrato (pré-visualização) — também usada no painel de detalhes. */
export function Paper({ c, cfg, note }: { c: Pick<SignaContract, "titulo" | "cliente" | "signatario" | "email" | "valor" | "duracao" | "servico" | "corpo" | "enviadoEm">; cfg: SignaConfig; note?: string }) {
  const lines = renderBody(c.corpo, c, cfg).split("\n");
  return (
    <div className="cspdoc">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, background: "#0a2149", color: "#fff", margin: "-34px -38px 22px", padding: "18px 38px" }}>
        <b style={{ fontSize: 15 }}>{cfg.contratada?.trim() || "Sua empresa"}</b>
        <span style={{ fontSize: 9.5, letterSpacing: ".18em", opacity: 0.8 }}>CONTRATO</span>
      </div>
      <span style={{ fontSize: 11, color: "#64748b" }}>Para</span>
      <div style={{ fontSize: 19, fontWeight: 600 }}>{c.cliente?.trim() || "Cliente"}</div>
      <p style={{ fontWeight: 600, margin: "14px 0 12px", fontSize: 12.5 }}>{c.titulo?.trim() || "Contrato"}</p>
      {lines.map((l, i) => (l.trim() ? <p key={i} className={isHeading(l) ? "h" : undefined}>{l}</p> : <div key={i} style={{ height: 5 }} />))}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginTop: 30 }}>
        <div><div style={{ height: 34 }} /><div className="cssig">{(c.signatario?.trim() || c.cliente?.trim() || "Cliente")} · Contratante</div></div>
        <div><div style={{ height: 34 }} /><div className="cssig">{cfg.contratada?.trim() || "Sua empresa"} · Contratada</div></div>
      </div>
      {note ? <p style={{ fontSize: 10.5, color: "#64748b", marginTop: 12 }}>{note}</p> : null}
    </div>
  );
}

export default function SignaEditor({
  draft, deals, templates, cfg, saving, error, onCancel, onSave,
}: {
  draft: EditorDraft;
  deals: V2Record<Deal>[];
  templates: TemplateOption[];
  cfg: SignaConfig;
  saving: boolean;
  error: string | null;
  onCancel: () => void;
  onSave: (form: EditorForm, markSent: boolean) => void;
}) {
  const [f, setF] = useState<EditorForm>(draft.form);
  const [tplKey, setTplKey] = useState(draft.tplKey);
  const [mode, setMode] = useState<"ver" | "editar">("ver");
  const ta = useRef<HTMLTextAreaElement | null>(null);
  const touched = useRef(false); // sem cursor no texto ainda → o campo entra no fim

  const valor = parseValor(f.valor);
  const view = useMemo(() => ({ ...f, valor }), [f, valor]);
  const faltam = useMemo(() => missingFields(f.corpo, view, cfg), [f.corpo, view, cfg]);

  const set = (patch: Partial<EditorForm>) =>
    setF((p) => {
      const n = { ...p, ...patch };
      if (n.tituloAuto && ("cliente" in patch || "servico" in patch)) n.titulo = defaultTitle(n.servico, n.cliente);
      return n;
    });

  const pickDeal = (id: string) => {
    if (!id) return set({ dealId: undefined });
    const d = deals.find((x) => x.id === id);
    if (!d) return;
    set({ ...fromDeal(d.data), valor: String(Number(d.data.valor) || ""), dealId: id });
  };

  const pickTemplate = (key: string) => {
    const t = templates.find((x) => x.key === key);
    if (!t) return;
    const cur = templates.find((x) => x.key === tplKey);
    const edited = f.corpo.trim() !== "" && (!cur || cur.corpo.trim() !== f.corpo.trim());
    if (edited && !window.confirm("Trocar o modelo substitui o texto atual do contrato. Continuar?")) return;
    setTplKey(key);
    set({ corpo: t.corpo, modelo: t.nome });
  };

  const insert = (key: string) => {
    const token = `{{${key}}}`;
    setMode("editar");
    const el = ta.current;
    if (!el || !touched.current) {
      set({ corpo: f.corpo + token });
      return;
    }
    const a = el.selectionStart ?? f.corpo.length;
    const b = el.selectionEnd ?? a;
    set({ corpo: f.corpo.slice(0, a) + token + f.corpo.slice(b) });
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(a + token.length, a + token.length);
    });
  };

  const deal = f.dealId ? deals.find((d) => d.id === f.dealId) : undefined;
  const s1 = f.corpo.trim() !== "";
  const s2 = f.cliente.trim() !== "" && f.signatario.trim() !== "";
  const s3 = s1 && faltam.length === 0;
  const canSave = f.cliente.trim() !== "" && f.titulo.trim() !== "" && s1 && !saving;

  return (
    <div>
      <div className="csstep">
        <span className={s1 ? "on" : ""}><i>1</i>Documento</span>
        <span className={s2 ? "on" : ""}><i>2</i>Signatário</span>
        <span className={s3 ? "on" : ""}><i>3</i>Campos</span>
        <span><i>4</i>Revisar e enviar</span>
      </div>
      <div className="cs2 sgn-n">
        <div>
          <div className="cscard" style={{ marginBottom: 12 }}>
            <b>Documento</b>
            <label className="csfl">Puxar de um negócio</label>
            <select className="csin" value={f.dealId ?? ""} onChange={(e) => pickDeal(e.target.value)}>
              <option value="">{deals.length ? "Escolher um negócio do Pipeline…" : "Nenhum negócio no Pipeline ainda"}</option>
              {deals.map((d) => (
                <option key={d.id} value={d.id}>{d.data.empresa} · {d.data.servico} · {moneyShort(Number(d.data.valor) || 0)}/mês</option>
              ))}
            </select>
            {deal ? (
              <div className="csfile">
                <span className="csic" style={{ background: "#eef2ff", color: "#4338ca" }}>NEG</span>
                <div><b>{deal.data.empresa}</b><span>cliente, valor, duração e contato vieram do negócio</span></div>
                <span className="cslink" onClick={() => set({ dealId: undefined })}>desligar</span>
              </div>
            ) : (
              <div className="csmu" style={{ marginTop: 6 }}>O negócio preenchido uma vez no Pipeline alimenta o contrato. Também dá para preencher à mão.</div>
            )}
            <label className="csfl">Modelo</label>
            <select className="csin" value={tplKey} onChange={(e) => pickTemplate(e.target.value)}>
              {!templates.some((t) => t.key === tplKey) ? <option value={tplKey}>{f.modelo || "Texto próprio"}</option> : null}
              {templates.map((t) => <option key={t.key} value={t.key}>{t.nome}</option>)}
            </select>
            <label className="csfl">Título do contrato</label>
            <input className="csin" value={f.titulo} onChange={(e) => set({ titulo: e.target.value, tituloAuto: false })} placeholder="Contrato de gestão do perfil · Cliente" />
          </div>

          <div className="cscard" style={{ marginBottom: 12 }}>
            <b>Signatário</b>
            <label className="csfl">Cliente (empresa) *</label>
            <input className="csin" value={f.cliente} onChange={(e) => set({ cliente: e.target.value })} placeholder="Nome da empresa contratante" />
            <label className="csfl">Quem assina pelo cliente</label>
            <input className="csin" value={f.signatario} onChange={(e) => set({ signatario: e.target.value })} placeholder="Nome completo" />
            <label className="csfl">E-mail do signatário</label>
            <input className="csin" type="email" value={f.email} onChange={(e) => set({ email: e.target.value })} placeholder="nome@empresa.com.br" />
            <div className="cssg" style={{ marginTop: 10 }}>
              <i style={{ background: "#0ea5e9" }}>2</i>
              <div><b>Você · {cfg.contratada?.trim() || "sua empresa"}</b><span>dados da contratada ficam em Configurações</span></div>
              <span className="cspill">assina</span>
            </div>
          </div>

          <div className="cscard" style={{ marginBottom: 12 }}>
            <b>Campos</b>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <div style={{ gridColumn: "1 / -1" }}>
                <label className="csfl">Serviço</label>
                <input className="csin" value={f.servico} onChange={(e) => set({ servico: e.target.value })} placeholder="Gestão do perfil" />
              </div>
              <div>
                <label className="csfl">Valor por mês (R$)</label>
                <input className="csin" inputMode="decimal" value={f.valor} onChange={(e) => set({ valor: e.target.value })} placeholder="0,00" />
              </div>
              <div>
                <label className="csfl">Duração</label>
                <select className="csin" value={f.duracao} onChange={(e) => set({ duracao: e.target.value })}>
                  {!DURACOES.includes(f.duracao) && f.duracao ? <option value={f.duracao}>{f.duracao}</option> : null}
                  {DURACOES.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
            </div>
            <div className="csmu" style={{ margin: "12px 0 8px" }}>Clique para inserir no texto. Cada campo é trocado pelo dado do contrato na hora de gerar o documento.</div>
            <div className="cschips">
              {MERGE_FIELDS.map((m) => <span key={m.key} onClick={() => insert(m.key)} title={`{{${m.key}}}`}>{m.label}</span>)}
            </div>
            {faltam.length > 0 ? (
              <div className="csmu" style={{ marginTop: 10, color: "#b45309" }}>Em branco no texto: {faltam.join(", ")}.</div>
            ) : null}
          </div>

          <div className="cscard">
            <b>Envio e assinatura</b>
            <div className="csopt">
              <div><b>Assinatura eletrônica por link</b><span>O cliente assina pelo celular, com confirmação de identidade</span></div>
              <span className="cspill g">Disponível na próxima etapa</span>
            </div>
            <div className="csopt">
              <div><b>Prazo e lembrete automático</b><span>Envio por e-mail com lembretes até a assinatura</span></div>
              <span className="cspill g">Disponível na próxima etapa</span>
            </div>
            <div className="csnote" style={{ marginTop: 6 }}>
              Por enquanto o envio é feito por você: salve, baixe ou copie o contrato e mande ao cliente. Depois registre aqui a assinatura ou a recusa.
            </div>
            {error ? <div className="csmu" style={{ marginTop: 10, color: "#be123c" }}>{error}</div> : null}
            <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
              <button type="button" className={`csb${canSave ? "" : " off"}`} style={{ flex: 1, textAlign: "center" }} disabled={!canSave} onClick={() => onSave(f, false)}>
                {saving ? "Salvando…" : "Salvar rascunho"}
              </button>
              <button type="button" className={`csb p${canSave ? "" : " off"}`} style={{ flex: 1.4, textAlign: "center" }} disabled={!canSave} onClick={() => onSave(f, true)}>
                Salvar e marcar como enviado
              </button>
            </div>
            <div style={{ marginTop: 10, textAlign: "center" }}><span className="cslink" onClick={onCancel}>Cancelar</span></div>
          </div>
        </div>

        <div className="cspaper">
          <div className="cspbar" style={{ alignItems: "center" }}>
            <span>{mode === "ver" ? "Pré-visualização com os dados do contrato" : "Texto do contrato · os {{campos}} são preenchidos sozinhos"}</span>
            <span className="csseg">
              <span className={mode === "ver" ? "on" : ""} onClick={() => setMode("ver")}>Visualizar</span>
              <span className={mode === "editar" ? "on" : ""} onClick={() => setMode("editar")}>Editar texto</span>
            </span>
          </div>
          {mode === "ver" ? (
            <Paper c={view} cfg={cfg} note="Modelo de referência: revise o texto com o seu jurídico antes de enviar." />
          ) : (
            <div style={{ maxWidth: 560, margin: "0 auto", padding: "0 14px" }}>
              <textarea ref={ta} className="csin" style={{ minHeight: 620, padding: "18px 20px", borderRadius: 6 }} value={f.corpo} onChange={(e) => set({ corpo: e.target.value })} onFocus={() => { touched.current = true; }} spellCheck />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
