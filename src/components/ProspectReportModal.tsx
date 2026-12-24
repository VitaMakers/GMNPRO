"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { isIncomplete, type AuditReport } from "@/lib/audit";
import { buildProspectSnapshot, isPartial, PROSPECT_SECTIONS, type ProspectSection } from "@/lib/prospectReport";
import ProspectReport, { type ProspectBranding } from "@/components/ProspectReport";

/** Janela "Gerar relatório": escolhe as seções, vê a prévia, gera link ou PDF. */
export default function ProspectReportModal({ report, competitors, onClose }: { report: AuditReport; competitors: AuditReport["competitors"] | null; onClose: () => void }) {
  const incomplete = isIncomplete(report.place);
  // Só dados básicos: a nota começa desmarcada.
  const partial = isPartial(report);
  const [on, setOn] = useState<Record<ProspectSection, boolean>>(() => Object.fromEntries(PROSPECT_SECTIONS.map((s) => [s.key, s.key === "nota" ? !partial : true])) as Record<ProspectSection, boolean>);
  const [branding, setBranding] = useState<ProspectBranding | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState(false);
  const [err, setErr] = useState("");
  const [createdAt] = useState(() => new Date().toISOString());

  useEffect(() => {
    fetch("/api/branding").then((r) => (r.ok ? r.json() : null)).then((d) => setBranding(d?.branding ?? null)).catch(() => undefined);
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", esc);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.body.classList.add("pr-printing");
    return () => { window.removeEventListener("keydown", esc); document.body.style.overflow = overflow; document.body.classList.remove("pr-printing"); };
  }, [onClose]);

  const hasComp = !!competitors?.list?.length;
  const selected = useMemo(() => PROSPECT_SECTIONS.map((s) => s.key).filter((k) => on[k] && (k !== "concorrentes" || hasComp) && (k !== "nota" || !incomplete)), [on, hasComp, incomplete]);
  const snapshot = useMemo(() => buildProspectSnapshot(report, competitors, selected), [report, competitors, selected]);

  async function share() {
    setBusy(true); setErr(""); setCopied(false);
    try {
      const res = await fetch("/api/report/prospect", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ report, competitors, sections: selected, accessCode: code }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok || !d.url) { setErr("Não foi possível gerar o link agora. Tente de novo."); return; }
      setLink(d.url);
    } catch { setErr("Falha de conexão. Tente de novo."); }
    finally { setBusy(false); }
  }
  async function copy() {
    try { await navigator.clipboard.writeText(link); setCopied(true); } catch { setErr("Selecione o link e copie manualmente."); }
  }
  function print() {
    const old = document.title;
    document.title = `Relatório - ${snapshot.title}`; // vira o nome do arquivo PDF
    window.print();
    document.title = old;
  }

  return createPortal(
    <div className="pr-ov" role="dialog" aria-modal="true" aria-label="Gerar relatório">
      <aside className="pr-side">
        <div className="pr-side-head"><h2>Gerar relatório</h2><button className="pr-close" onClick={onClose}>Fechar</button></div>
        {incomplete && <p className="pr-warn">A leitura deste perfil ficou incompleta, por isso o relatório sai sem nota. Rode a análise de novo com a extensão atualizada para incluir.</p>}
        {partial && <p className="pr-warn">Esta análise usa só dados básicos, então a nota pode estar mais alta que o real. Por isso ela começa desmarcada.</p>}
        {PROSPECT_SECTIONS.map((s) => {
          const noComp = s.key === "concorrentes" && !hasComp;
          const off = noComp || (s.key === "nota" && incomplete);
          return (
            <label key={s.key} className={`pr-opt${off ? " off" : ""}`}>
              <input type="checkbox" disabled={off} checked={on[s.key] && !off} onChange={(e) => { setOn((v) => ({ ...v, [s.key]: e.target.checked })); setLink(""); }} />
              <span>{s.label}{noComp && <small>Feche esta janela e clique em &ldquo;Ver concorrentes&rdquo; na análise para incluir.</small>}</span>
            </label>
          );
        })}
        <label className="pr-field">Código de acesso do link (opcional)
          <input value={code} maxLength={40} onChange={(e) => { setCode(e.target.value); setLink(""); }} />
        </label>
        <div className="pr-acts">
          <button className="pr-btn" onClick={share} disabled={busy || !selected.length}>{busy ? "Gerando…" : "Gerar link"}</button>
          <button className="pr-btn sec" onClick={print} disabled={!selected.length}>Baixar PDF</button>
        </div>
        {err && <p className="pr-err" role="alert">{err}</p>}
        {link && (
          <div className="pr-link"><label>Link do relatório<input readOnly value={link} onFocus={(e) => e.target.select()} /></label>
            <div className="pr-acts"><button className="pr-btn sec" onClick={copy}>{copied ? "Link copiado" : "Copiar link"}</button></div>
          </div>
        )}
      </aside>
      <div className="pr-view"><ProspectReport snapshot={snapshot} branding={branding} createdAt={createdAt} /></div>
    </div>,
    document.body,
  );
}
