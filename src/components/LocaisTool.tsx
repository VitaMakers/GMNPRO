"use client";

import { useEffect, useState } from "react";
import { setActiveProfile } from "@/lib/profileStore";
import { Icon, Logo, Modal, PageHead, Seg } from "@/components/v2/ui";
import "@/components/v2/agency.css";

/** Dados extras por perfil usados só no visual v2 (relatório, proteção, variação da nota, créditos do mês). */
export type LocalExtra = {
  email?: string | null;        // e-mail do cliente salvo no envio automático
  frequency?: string | null;    // "monthly" | "biweekly" quando o envio automático está ativo
  lastSentAt?: string | null;   // último envio automático/manual com assinatura
  lastLinkAt?: string | null;   // último link de relatório gerado
  protection?: boolean | null;  // proteção do perfil ligada? (null = sem informação)
  prevScore?: number | null;    // nota da análise anterior
  creditsUsed?: number;         // créditos de ranking usados no mês
};

type Snap = { score: number; fraco: number; razoavel: number; bom: number; analyzed_at: string } | null;
type Row = { location_name: string; title: string | null; photoUrl: string | null; creditCap?: number | null; snap: Snap };
type Branding = { name?: string | null; logo_url?: string | null; color?: string | null; phone?: string | null; site?: string | null };

export default function LocaisTool({ rows: initial, branding: initialBranding, v2, extras: initialExtras }: {
  rows: Row[]; branding: Branding | null;
  /** Visual novo (v2): mesma lógica, outra marcação. */
  v2?: boolean; extras?: Record<string, LocalExtra>;
}) {
  const [rows, setRows] = useState(initial);
  const [b, setB] = useState<Branding>(initialBranding ?? { color: "#059669" });
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState<string | "all" | "">("");
  const [link, setLink] = useState<{ loc: string; url: string } | null>(null);
  const [msg, setMsg] = useState("");
  const [filter, setFilter] = useState("");
  const [mail, setMail] = useState<{ loc: string; title: string } | null>(null);
  const [mailTo, setMailTo] = useState("");
  const [mailNote, setMailNote] = useState("");
  const [mailMonthly, setMailMonthly] = useState(true);
  const [mailBusy, setMailBusy] = useState(false);
  // Estado usado só no visual v2.
  const [extras, setExtras] = useState<Record<string, LocalExtra>>(initialExtras ?? {});
  const [sort, setSort] = useState<"nota" | "pend" | "velho" | "nome">("nota");
  const [flt, setFlt] = useState<"all" | "fraco" | "nao" | "semrel">("all");
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [cols, setCols] = useState({ prot: true, cred: true });
  const [pop, setPop] = useState<"" | "sort" | "cols">("");
  const [brandOpen, setBrandOpen] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkCapV, setBulkCapV] = useState("");
  const [capKey, setCapKey] = useState(0);
  const [links, setLinks] = useState<{ title: string; url: string }[]>([]);
  useEffect(() => {
    if (!pop) return;
    const h = (e: MouseEvent) => { if (!(e.target as Element | null)?.closest?.(".dd")) setPop(""); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [pop]);

  async function sendMail() {
    if (!mail) return;
    setMailBusy(true);
    setMsg("");
    const res = await fetch("/api/report/email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ location: mail.loc, to: mailTo.trim(), note: mailNote.trim(), monthly: mailMonthly }),
    });
    const d = await res.json();
    setMailBusy(false);
    if (!res.ok) { setMsg(d.detail ?? d.error ?? "Não foi possível enviar."); return; }
    setMsg(`E-mail enviado para ${mailTo.trim()}${mailMonthly ? " — e todo mês automaticamente." : "."}`);
    const sentLoc = mail.loc, sentTo = mailTo.trim(), now = new Date().toISOString();
    setExtras((e) => ({ ...e, [sentLoc]: { ...e[sentLoc], lastLinkAt: now, lastSentAt: mailMonthly ? now : null, frequency: mailMonthly ? "monthly" : null, email: mailMonthly ? sentTo : null } }));
    setMail(null);
    setMailTo("");
    setMailNote("");
  }

  async function saveBranding() {
    setSaving(true);
    const res = await fetch("/api/branding", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) });
    setSaving(false);
    setMsg(res.ok ? "Marca salva." : "Não foi possível salvar.");
  }

  async function analyze(loc: string) {
    const res = await fetch(`/api/google/audit-profile?location=${encodeURIComponent(loc)}`);
    const d = await res.json();
    if (res.ok && d.snapshot) {
      setRows((rs) => rs.map((r) => (r.location_name === loc ? { ...r, snap: { score: d.snapshot.score, fraco: d.snapshot.fraco, razoavel: d.snapshot.razoavel, bom: d.snapshot.bom, analyzed_at: d.snapshot.analyzed_at } } : r)));
    }
  }
  async function analyzeOne(loc: string) { setRunning(loc); await analyze(loc); setRunning(""); }
  async function analyzeAll() {
    setRunning("all");
    for (const r of rows) await analyze(r.location_name);
    setRunning("");
  }
  async function share(loc: string) {
    setMsg("");
    const res = await fetch("/api/report/share", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ location: loc }) });
    const d = await res.json();
    if (!res.ok) { setMsg(d.detail ?? d.error ?? "Erro"); return; }
    setLink({ loc, url: d.url });
    try { await navigator.clipboard.writeText(d.url); setMsg("Link copiado!"); } catch { /* ignore */ }
  }

  function exportCsv() {
    const head = ["Perfil", "Nota", "Fracos", "Razoaveis", "Bons", "Analisado em"];
    const lines = rows.map((r) => {
      const s = r.snap;
      return [
        `"${(r.title ?? "").replace(/"/g, '""')}"`,
        s?.score ?? "", s?.fraco ?? "", s?.razoavel ?? "", s?.bom ?? "",
        s ? new Date(s.analyzed_at).toLocaleString("pt-BR") : "",
      ].join(";");
    });
    const csv = "\uFEFF" + [head.join(";"), ...lines].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url; a.download = `clientes-gmnpro-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click(); URL.revokeObjectURL(url);
  }

  async function saveCap(loc: string, cap: number | null) {
    await fetch("/api/ranking/cap", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ location: loc, cap }) });
    setRows((rs) => rs.map((r) => (r.location_name === loc ? { ...r, creditCap: cap } : r)));
  }

  const list = rows.filter((r) => (r.title ?? "").toLowerCase().includes(filter.toLowerCase()));
  const pend = rows.reduce((s, r) => s + (r.snap?.fraco ?? 0), 0);
  const analyzed = rows.filter((r) => r.snap).length;
  const avg = analyzed ? Math.round(rows.reduce((s, r) => s + (r.snap?.score ?? 0), 0) / analyzed) : 0;

  if (v2) {
    const scoreColor = (n: number | null | undefined) => (n == null ? "#9ca3af" : n >= 75 ? "#059669" : n >= 50 ? "#d97706" : "#dc2626");
    const ex = (loc: string): LocalExtra => extras[loc] ?? {};
    const hasReport = (loc: string) => { const e = ex(loc); return !!(e.frequency || e.lastSentAt || e.lastLinkAt); };
    const daysAgo = (iso: string) => Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000));
    const dm = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
    const SORTS = { nota: "Pior nota primeiro", pend: "Mais pendências críticas", velho: "Analisado há mais tempo", nome: "Nome (A a Z)" } as const;
    const q = filter.trim().toLowerCase();
    const counts = {
      all: rows.length,
      fraco: rows.filter((r) => r.snap && r.snap.score < 75).length,
      nao: rows.filter((r) => !r.snap).length,
      semrel: rows.filter((r) => !hasReport(r.location_name)).length,
    };
    const shown = rows
      .filter((r) => (r.title ?? "").toLowerCase().includes(q))
      .filter((r) => flt === "all" || (flt === "fraco" && !!r.snap && r.snap.score < 75) || (flt === "nao" && !r.snap) || (flt === "semrel" && !hasReport(r.location_name)))
      .sort((a, b) => {
        if (sort === "nome") return (a.title ?? "").localeCompare(b.title ?? "", "pt-BR");
        if (sort === "pend") return (b.snap?.fraco ?? -1) - (a.snap?.fraco ?? -1);
        if (sort === "velho") return (a.snap ? new Date(a.snap.analyzed_at).getTime() : 0) - (b.snap ? new Date(b.snap.analyzed_at).getTime() : 0);
        return (a.snap?.score ?? 999) - (b.snap?.score ?? 999);
      });
    const selRows = rows.filter((r) => sel.has(r.location_name));
    const toggleSel = (loc: string) => setSel((s) => { const n = new Set(s); if (n.has(loc)) n.delete(loc); else n.add(loc); return n; });
    const allShownSel = shown.length > 0 && shown.every((r) => sel.has(r.location_name));
    const tpl = `22px 34px minmax(150px,1.6fr) 108px 78px ${cols.prot ? "78px " : ""}78px ${cols.cred ? "104px " : ""}minmax(214px,auto)`;
    const busyAny = running !== "" || bulkBusy;

    async function bulkAnalyze() {
      setBulkBusy(true); setMsg("");
      for (const r of selRows) { setRunning(r.location_name); await analyze(r.location_name); }
      setRunning(""); setBulkBusy(false);
      setMsg(`${selRows.length} ${selRows.length === 1 ? "perfil analisado" : "perfis analisados"}.`);
    }
    async function bulkLinks() {
      const targets = selRows.filter((r) => r.snap);
      if (targets.length === 0) { setMsg("Analise os perfis selecionados antes de gerar o link."); return; }
      setBulkBusy(true); setMsg(""); setLink(null);
      const out: { title: string; url: string }[] = [];
      for (const r of targets) {
        try {
          const res = await fetch("/api/report/share", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ location: r.location_name }) });
          const d = await res.json();
          if (res.ok && d.url) {
            out.push({ title: r.title ?? r.location_name, url: d.url as string });
            setExtras((e) => ({ ...e, [r.location_name]: { ...e[r.location_name], lastLinkAt: new Date().toISOString() } }));
          }
        } catch { /* segue para o próximo */ }
      }
      setLinks(out); setBulkBusy(false);
      setMsg(`${out.length} de ${selRows.length} links gerados${out.length < selRows.length ? " (perfis sem análise ficam de fora)" : ""}.`);
    }
    async function bulkCap() {
      const cap = bulkCapV.trim() === "" ? null : Number(bulkCapV);
      setBulkBusy(true); setMsg("");
      for (const r of selRows) await saveCap(r.location_name, cap);
      setBulkBusy(false); setCapKey((k) => k + 1);
      setMsg(cap ? `Teto de ${cap} créditos/mês aplicado a ${selRows.length} ${selRows.length === 1 ? "perfil" : "perfis"}.` : `Teto removido de ${selRows.length} ${selRows.length === 1 ? "perfil" : "perfis"}.`);
    }
    async function bulkMail() {
      const targets = selRows.filter((r) => r.snap && ex(r.location_name).email);
      if (targets.length === 0) { setMsg("Nenhum dos selecionados tem análise e e-mail do cliente salvo. Use o botão E-mail do perfil para cadastrar (com envio mensal marcado)."); return; }
      if (!window.confirm(`Enviar o relatório agora para ${targets.length} ${targets.length === 1 ? "cliente" : "clientes"} com e-mail salvo?`)) return;
      setBulkBusy(true); setMsg("");
      let ok = 0, fail = "";
      for (const r of targets) {
        const e = ex(r.location_name);
        try {
          const res = await fetch("/api/report/email", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ location: r.location_name, to: e.email, note: "", frequency: e.frequency ?? "monthly" }) });
          const d = await res.json().catch(() => ({}));
          if (res.ok) { ok++; setExtras((x) => ({ ...x, [r.location_name]: { ...x[r.location_name], lastSentAt: new Date().toISOString() } })); }
          else if (!fail) fail = (d as { detail?: string; error?: string }).detail ?? (d as { error?: string }).error ?? "";
        } catch { /* segue */ }
      }
      setBulkBusy(false);
      setMsg(`${ok} de ${targets.length} relatórios enviados${selRows.length > targets.length ? ` (${selRows.length - targets.length} sem e-mail salvo ou sem análise)` : ""}.${fail ? ` ${fail}` : ""}`);
    }
    const openMail = (r: Row) => { setMsg(""); setMailTo(ex(r.location_name).email ?? ""); setMail({ loc: r.location_name, title: r.title ?? "" }); };

    return (
      <div className="agx">
        <PageHead title="Gestão de Locais" sub="Todos os perfis dos seus clientes num só painel: nota, pendências, relatório e link para o cliente.">
          <button type="button" className="btn l" onClick={() => { setMsg(""); setBrandOpen(true); }}>Marca da agência nos relatórios →</button>
        </PageHead>

        <div className="row c4">
          <div className="g kv"><b>{rows.length}</b><span className="lab">Perfis</span></div>
          <div className="g kv"><b>{analyzed}/{rows.length}</b><span className="lab">Analisados</span></div>
          <div className="g kv"><b style={analyzed ? { color: scoreColor(avg) } : undefined}>{analyzed ? avg : "—"}</b><span className="lab">Nota média</span></div>
          <div className="g kv"><b style={pend > 0 ? { color: "#dc2626" } : undefined}>{pend}</b><span className="lab">Pendências críticas</span></div>
        </div>

        <div className="g" style={{ marginBottom: 14, padding: "12px 16px", display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap" }}>
          <div style={{ flex: 1, minWidth: 240 }}>
            <b style={{ fontSize: 13, fontWeight: 500 }}>Análise automática <span className="au">ativa</span></b>
            <div className="lab" style={{ fontSize: 11.5, marginTop: 2 }}>Os perfis são reanalisados sozinhos durante a noite, começando pelos que estão há mais tempo sem análise. Para atualizar na hora, use Atualizar ou Analisar todos.</div>
          </div>
        </div>

        <div className="g">
          <div className="hd" style={{ flexWrap: "wrap", gap: 8 }}>
            <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
              <input className="in" style={{ margin: 0, width: 190 }} value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Buscar perfil…" />
              <span className="dd" style={{ padding: "8px 12px" }} onClick={() => setPop(pop === "sort" ? "" : "sort")}>
                Ordenar: <b style={{ fontWeight: 500 }}>{SORTS[sort].toLowerCase()}</b><Icon name="chev" size={11} />
                <div className={`pop${pop === "sort" ? " sh" : ""}`} style={{ width: 230, left: 0, right: "auto" }}>
                  {(Object.keys(SORTS) as (keyof typeof SORTS)[]).map((k) => (
                    <div className="pi" key={k} onClick={(e) => { e.stopPropagation(); setSort(k); setPop(""); }} style={k === sort ? { color: "var(--acc)", fontWeight: 500 } : undefined}>{SORTS[k]}</div>
                  ))}
                </div>
              </span>
              <span className="dd" style={{ padding: "8px 12px" }} onClick={() => setPop(pop === "cols" ? "" : "cols")}>
                Colunas<Icon name="chev" size={11} />
                <div className={`pop${pop === "cols" ? " sh" : ""}`} style={{ width: 230, left: 0, right: "auto" }} onClick={(e) => e.stopPropagation()}>
                  <div className="tg" style={{ border: 0, fontSize: 12.5, padding: "7px 6px" }}><span>Proteção</span><span className={`sw${cols.prot ? "" : " off"}`} role="switch" aria-checked={cols.prot} onClick={() => setCols((c) => ({ ...c, prot: !c.prot }))} /></div>
                  <div className="tg" style={{ fontSize: 12.5, padding: "7px 6px" }}><span>Créditos de ranking</span><span className={`sw${cols.cred ? "" : " off"}`} role="switch" aria-checked={cols.cred} onClick={() => setCols((c) => ({ ...c, cred: !c.cred }))} /></div>
                </div>
              </span>
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              <button type="button" className="btn l" onClick={exportCsv}>Exportar CSV</button>
              <button type="button" className="btn a" onClick={analyzeAll} disabled={busyAny}>{running === "all" ? "Analisando todos…" : "Analisar todos"}</button>
            </div>
          </div>

          <Seg style={{ marginTop: 10, flexWrap: "wrap" }} value={flt} onChange={setFlt} options={[
            { value: "all", label: `Todos · ${counts.all}` },
            { value: "fraco", label: `Precisam de atenção${counts.fraco ? ` · ${counts.fraco}` : ""}` },
            { value: "nao", label: `Não analisados${counts.nao ? ` · ${counts.nao}` : ""}` },
            { value: "semrel", label: `Sem relatório enviado${counts.semrel ? ` · ${counts.semrel}` : ""}` },
          ]} />

          {sel.size > 0 && (
            <div className="s" style={{ display: "flex", marginTop: 10, padding: "9px 12px", alignItems: "center", gap: 8, flexWrap: "wrap", border: "1.5px solid var(--acc2)" }}>
              <b style={{ fontSize: 12.5, display: "inline" }}>{sel.size} {sel.size > 1 ? "clientes selecionados" : "cliente selecionado"}</b>
              <button type="button" className="btn a" style={{ padding: "6px 12px", fontSize: 11.5 }} onClick={bulkMail} disabled={busyAny}>Enviar relatório por e-mail</button>
              <button type="button" className="btn l" style={{ padding: "6px 12px", fontSize: 11.5 }} onClick={bulkLinks} disabled={busyAny}>Gerar links</button>
              <span style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>
                <input className="in capin" style={{ width: 54 }} value={bulkCapV} onChange={(e) => setBulkCapV(e.target.value.replace(/[^0-9]/g, ""))} placeholder="∞" title="Teto de créditos de ranking por mês (vazio = sem limite)" />
                <button type="button" className="btn l" style={{ padding: "6px 12px", fontSize: 11.5 }} onClick={bulkCap} disabled={busyAny}>Definir teto de créditos</button>
              </span>
              <button type="button" className="btn l" style={{ padding: "6px 12px", fontSize: 11.5 }} onClick={bulkAnalyze} disabled={busyAny}>{bulkBusy && running ? "Analisando…" : "Analisar selecionados"}</button>
              <span style={{ marginLeft: "auto", fontSize: 11.5, cursor: "pointer", color: "var(--mut)" }} role="button" onClick={() => setSel(new Set())}>limpar seleção</span>
            </div>
          )}

          {msg && <div style={{ fontSize: 12, color: "var(--acc)", marginTop: 10 }}>{msg}</div>}
          {link && (
            <div className="s" style={{ marginTop: 10, display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", fontSize: 12 }}>
              <b style={{ fontSize: 12, display: "inline" }}>Link do relatório:</b>
              <a href={link.url} target="_blank" rel="noopener noreferrer" className="ell" style={{ color: "var(--acc)", textDecoration: "underline", minWidth: 0, flex: 1 }}>{link.url}</a>
            </div>
          )}
          {links.length > 0 && (
            <div className="s" style={{ marginTop: 10, fontSize: 12 }}>
              <div className="hd"><b style={{ fontSize: 12 }}>Links dos relatórios</b><span style={{ cursor: "pointer" }} role="button" onClick={() => setLinks([])}>fechar</span></div>
              {links.map((l) => (
                <div key={l.url} style={{ display: "flex", gap: 8, marginTop: 4, color: "var(--ink)" }}>
                  <span style={{ fontSize: 12, color: "var(--ink)", flex: "none" }}>{l.title}:</span>
                  <a href={l.url} target="_blank" rel="noopener noreferrer" className="ell" style={{ color: "var(--acc)", textDecoration: "underline", minWidth: 0 }}>{l.url}</a>
                </div>
              ))}
            </div>
          )}

          <div className="tw">
            <div style={{ minWidth: 860 }}>
              <div className="lcr lab" style={{ gridTemplateColumns: tpl, fontSize: 10.5, border: 0, paddingBottom: 2, marginTop: 6 }}>
                <span className={`ck ckb${allShownSel ? " dn" : ""}`} title="Selecionar todos os perfis da lista" onClick={() => setSel(allShownSel ? new Set() : new Set(shown.map((r) => r.location_name)))} />
                <span /><span>Perfil</span><span>Relatório</span><span>Itens</span>{cols.prot && <span>Proteção</span>}<span>Nota</span>{cols.cred && <span>Créditos/mês</span>}<span />
              </div>
              {shown.map((r) => {
                const s = r.snap;
                const e = ex(r.location_name);
                const d = s ? daysAgo(s.analyzed_at) : 0;
                const delta = s && typeof e.prevScore === "number" ? s.score - e.prevScore : 0;
                const used = e.creditsUsed ?? 0;
                const cap = r.creditCap ?? null;
                return (
                  <div className="lcr" key={r.location_name} style={{ gridTemplateColumns: tpl }}>
                    <span className={`ck ckb${sel.has(r.location_name) ? " dn" : ""}`} onClick={() => toggleSel(r.location_name)} role="checkbox" aria-checked={sel.has(r.location_name)} />
                    <Logo title={r.title} photoUrl={r.photoUrl} size={34} />
                    <div style={{ minWidth: 0 }}>
                      <div className="ell" style={{ fontSize: 13, fontWeight: 500 }}>{r.title ?? r.location_name}</div>
                      <div className="lab ell" style={{ fontSize: 10.5 }} title={s ? `Analisado em ${new Date(s.analyzed_at).toLocaleString("pt-BR")}` : undefined}>
                        {s ? (d ? `analisado há ${d} ${d === 1 ? "dia" : "dias"}` : "analisado hoje") : "ainda não analisado"}
                        {e.email ? ` · ${e.email}` : s ? <> · <span style={{ color: "var(--acc)", cursor: "pointer" }} onClick={() => openMail(r)}>+ e-mail do cliente</span></> : null}
                      </div>
                    </div>
                    {e.frequency
                      ? <span className="cp" style={{ justifySelf: "start" }}>{e.frequency === "biweekly" ? "quinzenal ativo" : "mensal ativo"}</span>
                      : e.lastSentAt || e.lastLinkAt
                        ? <span className="cp w" style={{ justifySelf: "start" }} title="Último link de relatório gerado">gerado {dm((e.lastSentAt ?? e.lastLinkAt) as string)}</span>
                        : <span className="cp b" style={{ justifySelf: "start" }}>nunca enviado</span>}
                    <span style={{ display: "flex", gap: 3 }}>
                      {s ? (<><Pill n={s.fraco} c="#dc2626" /><Pill n={s.razoavel} c="#d97706" /><Pill n={s.bom} c="#059669" /></>) : <span className="lab">—</span>}
                    </span>
                    {cols.prot && (
                      e.protection == null
                        ? <span className="lab">—</span>
                        : <span className="cp" style={{ justifySelf: "start", ...(e.protection ? {} : { background: "var(--track)", color: "var(--mut)" }) }}>{e.protection ? "ativa" : "desligada"}</span>
                    )}
                    <span style={{ display: "flex", alignItems: "center", gap: 5 }}>
                      <b style={{ display: "grid", placeItems: "center", width: 34, height: 34, borderRadius: 99, background: scoreColor(s?.score), color: "#fff", fontSize: 12.5, fontWeight: 600 }}>{s ? s.score : "—"}</b>
                      {delta !== 0 && <span style={{ fontSize: 11, fontWeight: 600, color: delta > 0 ? "#15803d" : "#be123c" }} title="Variação em relação à análise anterior">{delta > 0 ? "▲" : "▼"}{Math.abs(delta)}</span>}
                    </span>
                    {cols.cred && (
                      <span title="Créditos de ranking usados no mês e o teto (vazio = sem limite)" style={{ fontSize: 11.5, whiteSpace: "nowrap" }}>
                        <b style={{ fontWeight: 500, ...(cap && used >= cap ? { color: "#be123c" } : {}) }}>{used}</b> de{" "}
                        <CapInput key={`${r.location_name}-${capKey}`} value={cap} onSave={(v) => { if (v !== cap) saveCap(r.location_name, v); }} v2 />
                      </span>
                    )}
                    <span style={{ display: "flex", gap: 4, justifyContent: "flex-end" }}>
                      <button type="button" className="btn l" style={{ padding: "5px 9px", fontSize: 10.5 }} onClick={() => analyzeOne(r.location_name)} disabled={busyAny}>{running === r.location_name ? "…" : s ? "Atualizar" : "Analisar"}</button>
                      <a href="/checklist" className="btn l" style={{ padding: "5px 9px", fontSize: 10.5 }} onClick={() => setActiveProfile(r.location_name)}>Abrir</a>
                      {s && <button type="button" className="btn" style={{ padding: "5px 9px", fontSize: 10.5 }} title="Gera o link do relatório e copia" onClick={async () => { setLinks([]); await share(r.location_name); setExtras((x) => ({ ...x, [r.location_name]: { ...x[r.location_name], lastLinkAt: x[r.location_name]?.lastLinkAt ?? new Date().toISOString() } })); }}>Link</button>}
                      {s && <button type="button" className="btn l" style={{ padding: "5px 9px", fontSize: 10.5, color: "var(--acc)" }} onClick={() => openMail(r)}>E-mail</button>}
                    </span>
                  </div>
                );
              })}
              {shown.length === 0 && <div className="lab" style={{ padding: "16px 0", fontSize: 12.5, borderTop: "1px solid var(--line)" }}>{rows.length === 0 ? "Nenhum perfil conectado ainda." : "Nenhum perfil neste filtro."}</div>}
            </div>
          </div>
        </div>

        <Modal open={!!mail} onClose={() => setMail(null)} title="Enviar relatório por e-mail" sub={mail?.title} width={460}>
          <label><span className="fd" style={{ marginTop: 0 }}>E-mail do cliente</span><input className="in" type="email" value={mailTo} onChange={(e) => setMailTo(e.target.value)} placeholder="cliente@empresa.com" /></label>
          <label><span className="fd">Mensagem (opcional)</span><textarea className="in" rows={3} value={mailNote} onChange={(e) => setMailNote(e.target.value)} placeholder="Olá! Segue a análise do seu perfil no Google…" /></label>
          <div className="tg" style={{ border: 0, fontSize: 12.5, padding: "12px 0 0", gap: 10 }}>
            <span>Enviar automaticamente todo mês (com dados atualizados)</span>
            <span className={`sw${mailMonthly ? "" : " off"}`} role="switch" aria-checked={mailMonthly} onClick={() => setMailMonthly(!mailMonthly)} />
          </div>
          {msg && mail && <div className="err" style={{ marginTop: 10 }}>{msg}</div>}
          <div style={{ display: "flex", gap: 6, justifyContent: "flex-end", marginTop: 14 }}>
            <button type="button" className="bd" style={{ background: "var(--track)", color: "var(--ink)", fontSize: 12 }} onClick={() => setMail(null)}>Cancelar</button>
            <button type="button" className="bd" style={{ background: "var(--acc)" }} onClick={sendMail} disabled={mailBusy || !mailTo.includes("@")}>{mailBusy ? "Enviando…" : "Enviar"}</button>
          </div>
        </Modal>

        <Modal open={brandOpen} onClose={() => setBrandOpen(false)} title="Marca da agência" sub="Aparece nos relatórios e links enviados aos clientes (white-label)." width={520}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <label><span className="fd" style={{ marginTop: 0 }}>Nome da agência</span><input className="in" value={b.name ?? ""} onChange={(e) => setB({ ...b, name: e.target.value })} /></label>
            <label><span className="fd" style={{ marginTop: 0 }}>URL do logo (PNG/SVG)</span><input className="in" value={b.logo_url ?? ""} onChange={(e) => setB({ ...b, logo_url: e.target.value })} /></label>
            <label><span className="fd">Telefone / WhatsApp</span><input className="in" value={b.phone ?? ""} onChange={(e) => setB({ ...b, phone: e.target.value })} /></label>
            <label><span className="fd">Site</span><input className="in" value={b.site ?? ""} onChange={(e) => setB({ ...b, site: e.target.value })} /></label>
            <label><span className="fd">Cor principal</span><input type="color" value={b.color ?? "#059669"} onChange={(e) => setB({ ...b, color: e.target.value })} style={{ display: "block", width: "100%", height: 40, marginTop: 5, borderRadius: 11, border: "1px solid var(--line)", background: "var(--track)", padding: 3 }} /></label>
          </div>
          {msg && brandOpen && <div style={{ fontSize: 12, color: "var(--acc)", marginTop: 10 }}>{msg}</div>}
          <div style={{ display: "flex", gap: 6, justifyContent: "flex-end", marginTop: 14 }}>
            <button type="button" className="bd" style={{ background: "var(--track)", color: "var(--ink)", fontSize: 12 }} onClick={() => setBrandOpen(false)}>Fechar</button>
            <button type="button" className="bd" style={{ background: "var(--acc)" }} onClick={saveBranding} disabled={saving}>{saving ? "Salvando…" : "Salvar marca"}</button>
          </div>
        </Modal>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Resumo */}
      <div className="grid gap-3 sm:grid-cols-4">
        <Stat label="Perfis" value={String(rows.length)} />
        <Stat label="Analisados" value={`${analyzed}/${rows.length}`} />
        <Stat label="Nota média" value={analyzed ? String(avg) : "—"} color={avg >= 75 ? "#059669" : avg >= 50 ? "#d97706" : "#dc2626"} />
        <Stat label="Pendências críticas" value={String(pend)} color="#dc2626" />
      </div>

      {/* Marca da agência */}
      <details className="rounded-3xl border border-border bg-white p-5 card-soft">
        <summary className="cursor-pointer text-sm font-semibold">Marca da agência (relatórios white-label)</summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <In label="Nome da agência" v={b.name ?? ""} on={(v) => setB({ ...b, name: v })} />
          <In label="URL do logo (PNG/SVG)" v={b.logo_url ?? ""} on={(v) => setB({ ...b, logo_url: v })} />
          <In label="Telefone / WhatsApp" v={b.phone ?? ""} on={(v) => setB({ ...b, phone: v })} />
          <In label="Site" v={b.site ?? ""} on={(v) => setB({ ...b, site: v })} />
          <label className="block text-xs text-muted">Cor principal
            <input type="color" value={b.color ?? "#059669"} onChange={(e) => setB({ ...b, color: e.target.value })} className="mt-1 h-10 w-full rounded-xl border border-border" />
          </label>
        </div>
        <button onClick={saveBranding} disabled={saving} className="mt-3 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{saving ? "Salvando…" : "Salvar marca"}</button>
      </details>

      {/* Lista */}
      <div className="rounded-3xl border border-border bg-white p-5 card-soft">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Buscar perfil…" className="rounded-xl border border-border bg-surface-2 px-3 py-2 text-sm outline-none focus:border-brand" />
          <div className="flex gap-2">
            <button onClick={exportCsv} className="rounded-xl border border-border px-4 py-2 text-sm font-medium transition hover:bg-surface-2">Exportar CSV</button>
            <button onClick={analyzeAll} disabled={running !== ""} className="rounded-xl border border-brand px-4 py-2 text-sm font-semibold text-brand-2 hover:bg-brand/10 disabled:opacity-60">
              {running === "all" ? "Analisando todos…" : "Analisar todos"}
            </button>
          </div>
        </div>
        {msg && <p className="mb-2 text-xs text-brand-2">{msg}</p>}
        {link && (
          <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-brand/30 bg-brand/5 p-3 text-xs">
            <span className="font-medium">Link do relatório:</span>
            <a href={link.url} target="_blank" rel="noopener noreferrer" className="truncate text-brand-2 underline">{link.url}</a>
          </div>
        )}
        <ul className="divide-y divide-border/60">
          {list.map((r) => {
            const s = r.snap;
            const c = !s ? "#9ca3af" : s.score >= 75 ? "#059669" : s.score >= 50 ? "#d97706" : "#dc2626";
            return (
              <li key={r.location_name} className="flex flex-wrap items-center gap-3 py-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-surface-2 text-xs font-bold">
                  {r.photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={r.photoUrl} alt="" className="h-full w-full object-cover" />
                  ) : (r.title ?? "?").slice(0, 1)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{r.title ?? r.location_name}</p>
                  <p className="text-xs text-muted">{s ? `Analisado ${new Date(s.analyzed_at).toLocaleString("pt-BR")}` : "Ainda não analisado"}</p>
                </div>
                {s && (
                  <div className="flex items-center gap-2 text-xs">
                    <Dot n={s.fraco} c="#dc2626" /><Dot n={s.razoavel} c="#d97706" /><Dot n={s.bom} c="#059669" />
                  </div>
                )}
                <span className="grid h-10 w-10 place-items-center rounded-full text-sm font-bold text-white" style={{ background: c }}>{s ? s.score : "—"}</span>
                <div className="flex gap-1.5">
                  <button onClick={() => analyzeOne(r.location_name)} disabled={running !== ""} className="rounded-lg border border-border px-2.5 py-1.5 text-xs hover:bg-surface-2 disabled:opacity-60">
                    {running === r.location_name ? "…" : s ? "Atualizar" : "Analisar"}
                  </button>
                  <CapInput value={r.creditCap ?? null} onSave={(v) => saveCap(r.location_name, v)} />
                  <a href="/checklist" onClick={() => setActiveProfile(r.location_name)} className="rounded-lg border border-border px-2.5 py-1.5 text-xs hover:bg-surface-2">Abrir</a>
                  {s && <button onClick={() => share(r.location_name)} className="rounded-lg bg-foreground px-2.5 py-1.5 text-xs font-medium text-white">Relatório / Link</button>}
                  {s && <button onClick={() => setMail({ loc: r.location_name, title: r.title ?? "" })} className="rounded-lg border border-brand px-2.5 py-1.5 text-xs font-medium text-brand-2 hover:bg-brand/10">E-mail</button>}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
      {mail && (
        <MailModal title={mail.title} to={mailTo} setTo={setMailTo} note={mailNote} setNote={setMailNote}
          monthly={mailMonthly} setMonthly={setMailMonthly} busy={mailBusy} onSend={sendMail} onClose={() => setMail(null)} />
      )}
    </div>
  );
}

function MailModal({ title, to, setTo, note, setNote, monthly, setMonthly, busy, onSend, onClose }: {
  title: string; to: string; setTo: (v: string) => void; note: string; setNote: (v: string) => void;
  monthly: boolean; setMonthly: (v: boolean) => void; busy: boolean; onSend: () => void; onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-[9999] grid place-items-center bg-black/40 p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <p className="text-base font-semibold">Enviar relatório por e-mail</p>
        <p className="mt-0.5 text-xs text-muted">{title}</p>
        <label className="mt-4 block text-xs text-muted">E-mail do cliente
          <input value={to} onChange={(e) => setTo(e.target.value)} type="email" placeholder="cliente@empresa.com" className="mt-1 w-full rounded-xl border border-border bg-surface-2 px-3 py-2 text-sm text-foreground outline-none focus:border-brand" />
        </label>
        <label className="mt-3 block text-xs text-muted">Mensagem (opcional)
          <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder="Olá! Segue a análise do seu perfil no Google…" className="mt-1 w-full rounded-xl border border-border bg-surface-2 px-3 py-2 text-sm text-foreground outline-none focus:border-brand" />
        </label>
        <label className="mt-3 flex items-center gap-2 text-sm">
          <input type="checkbox" checked={monthly} onChange={(e) => setMonthly(e.target.checked)} className="h-4 w-4 accent-[#059669]" />
          Enviar automaticamente todo mês (com dados atualizados)
        </label>
        <div className="mt-5 flex justify-end gap-2">
          <button onClick={onClose} className="rounded-xl border border-border px-4 py-2 text-sm">Cancelar</button>
          <button onClick={onSend} disabled={busy || !to.includes("@")} className="rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{busy ? "Enviando…" : "Enviar"}</button>
        </div>
      </div>
    </div>
  );
}

function CapInput({ value, onSave, v2 }: { value: number | null; onSave: (v: number | null) => void; v2?: boolean }) {
  const [v, setV] = useState(value != null ? String(value) : "");
  if (v2) {
    return (
      <input
        className="in capin"
        value={v}
        onChange={(e) => setV(e.target.value.replace(/[^0-9]/g, ""))}
        onBlur={() => onSave(v === "" || Number(v) <= 0 ? null : Number(v))}
        onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
        placeholder="∞"
        aria-label="Teto de créditos de ranking por mês"
      />
    );
  }
  return (
    <span className="inline-flex items-center gap-1" title="Teto de créditos de ranking por mês (vazio = sem limite)">
      <input
        value={v}
        onChange={(e) => setV(e.target.value.replace(/[^0-9]/g, ""))}
        onBlur={() => onSave(v === "" ? null : Number(v))}
        placeholder="∞"
        className="w-14 rounded-lg border border-border bg-surface-2 px-2 py-1 text-xs outline-none focus:border-brand"
      />
      <span className="text-[10px] text-muted">cr/mês</span>
    </span>
  );
}

function Stat({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className="rounded-2xl border border-border bg-white p-4 card-soft">
      <p className="text-2xl font-bold" style={color ? { color } : undefined}>{value}</p>
      <p className="text-xs text-muted">{label}</p>
    </div>
  );
}
function Dot({ n, c }: { n: number; c: string }) {
  return <span className="grid h-6 min-w-6 place-items-center rounded-full px-1 text-[11px] font-bold text-white" style={{ background: c }}>{n}</span>;
}
function In({ label, v, on }: { label: string; v: string; on: (v: string) => void }) {
  return (
    <label className="block text-xs text-muted">{label}
      <input value={v} onChange={(e) => on(e.target.value)} className="mt-1 w-full rounded-xl border border-border bg-surface-2 px-3 py-2 text-sm text-foreground outline-none focus:border-brand" />
    </label>
  );
}
function Pill({ n, c }: { n: number; c: string }) {
  return <b style={{ display: "inline-grid", placeItems: "center", minWidth: 20, height: 20, borderRadius: 99, background: c, color: "#fff", fontSize: 10, fontWeight: 600, padding: "0 4px" }}>{n}</b>;
}
