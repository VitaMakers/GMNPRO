"use client";

import type { CSSProperties, ReactNode } from "react";
import { leadColor, type PipelineStage } from "@/lib/v2types";

export const DURACOES = ["3 meses", "6 meses", "12 meses", "24 meses", "Sem prazo"];
export const ORIGENS = ["Prospecção", "Pré-análise", "Indicação", "Instagram", "Site", "Eventos", "Outro"];
export const SERVICOS = ["Gestão do perfil", "Gestão + posts", "Gestão + ranking", "Gestão + implantação", "Gestão completa"];
export const STAGE_COLORS = ["#8fd9cf", "#4fc4b6", "#14a394", "#0b5d57", "#2563eb", "#7c3aed", "#d97706", "#0ea5e9", "#db2777", "#64748b"];

const ORIGEM_COR: Record<string, string> = {
  "Prospecção": "#0f766e",
  "Pré-análise": "#14a394",
  "Indicação": "#2563eb",
  Instagram: "#16a34a",
  Site: "#7c3aed",
  Eventos: "#d97706",
};
export const origemCor = (o: string) => ORIGEM_COR[o] ?? "#94a3b8";

/** Data de hoje (fuso do navegador) em YYYY-MM-DD. */
export function hojeIso() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
/** "2026-12-05" → "05/12". */
export function diaMes(isoDate?: string | null) {
  if (!isoDate) return "";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  return m ? `${m[3]}/${m[2]}` : "";
}
/** "1.450,50" | "1450.5" | "R$ 790" → número (nunca negativo). */
export function parseValor(s: string) {
  let t = s.replace(/[^\d.,]/g, "");
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, "");
  const n = parseFloat(t);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0;
}
/** Texto da nota → 0–100 ou null quando vazio/inválido. */
export function parseNota(s: string): number | null {
  const t = s.trim();
  if (!t) return null;
  const n = Number(t.replace(",", "."));
  if (!Number.isFinite(n)) return null;
  return Math.max(0, Math.min(100, Math.round(n)));
}
export const temNota = (n: number | null | undefined): n is number => typeof n === "number" && Number.isFinite(n);

export const inStyle: CSSProperties = { width: "100%", font: "inherit", fontSize: 13, outline: 0 };
export const grid2: CSSProperties = { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 };
export const grid3: CSSProperties = { display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 };

/** Linha "Nota do lead" do cartão: barra + número, ou "sem nota". */
export function NotaLinha({ nota }: { nota?: number | null }) {
  const ok = temNota(nota);
  const cor = ok ? leadColor(nota) : "var(--mut)";
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 7 }}>
      <span className="au m" style={{ fontSize: 9, whiteSpace: "nowrap" }}>Nota do lead</span>
      <span className="bt" style={{ flex: 1, height: 5 }}>{ok ? <b style={{ width: `${nota}%`, background: cor }} /> : null}</span>
      {ok ? <b style={{ fontSize: 10.5, color: cor, display: "inline" }}>{nota}</b> : <span style={{ fontSize: 9.5, color: "var(--mut)" }}>sem nota</span>}
    </div>
  );
}

/** Pílulas de escolha única (`.dd`), usadas para etapa e tempo de contrato. */
export function Pills<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode; cor?: string }[]; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 5 }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            className="dd"
            onClick={() => onChange(o.value)}
            style={{ padding: "6px 12px", fontSize: 12, border: 0, fontFamily: "inherit", color: on ? "#fff" : "var(--ink)", ...(on ? { background: "var(--dark)" } : {}) }}
          >
            {o.cor ? <i className="lgd" style={{ background: o.cor, borderRadius: 9, marginRight: 0 }} /> : null}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export const stagePills = (stages: PipelineStage[]) => stages.map((s) => ({ value: s.id, label: s.nome, cor: s.cor }));

/** Rodapé padrão dos modais: [excluir] ...... [cancelar] [salvar]. */
export function ModalFoot({ onCancel, onOk, okLabel, busy, left }: { onCancel: () => void; onOk: () => void; okLabel: string; busy?: boolean; left?: ReactNode }) {
  return (
    <div style={{ display: "flex", gap: 6, alignItems: "center", marginTop: 14, flexWrap: "wrap" }}>
      {left}
      <span style={{ flex: 1 }} />
      <button type="button" className="bd" onClick={onCancel} style={{ background: "var(--track)", color: "var(--ink)", fontSize: 12 }}>Cancelar</button>
      <button type="button" className="bd" onClick={onOk} disabled={busy} style={{ background: "var(--acc)", opacity: busy ? 0.6 : 1 }}>{busy ? "Salvando…" : okLabel}</button>
    </div>
  );
}

/** Botão de excluir com confirmação em dois cliques. */
export function DelBtn({ sure, onClick, label }: { sure: boolean; onClick: () => void; label: string }) {
  return (
    <button type="button" className="bd" onClick={onClick} style={{ background: sure ? "#be123c" : "none", color: sure ? "#fff" : "#be123c", border: "1px solid #be123c", fontSize: 12 }}>
      {sure ? "Confirmar exclusão" : label}
    </button>
  );
}
