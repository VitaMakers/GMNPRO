"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Deal } from "@/lib/v2types";
import { useV2Records, type V2Record } from "@/lib/v2store";
import { initialsOf } from "../ui";
import SignaEditor, { Paper, parseValor, type EditorDraft, type EditorForm, type TemplateOption } from "./SignaEditor";
import {
  BUILTIN_TEMPLATES, FILTERS, KIND_CONFIG, KIND_CONTRACT, KIND_TEMPLATE, STATUS,
  contractHtml, contractText, copyText, daysSince, defaultTitle, downloadFile, ev, fileSlug, fmtDay, fmtEvent,
  fromDeal, moneyShort, now, printContract, timelineText,
  type SignaConfig, type SignaContract, type SignaTemplate, type Status,
} from "./signa";

export type SignaSub = "h" | "c" | "n" | "m" | "k" | "v" | "g";
type Row = V2Record<SignaContract>;
const NEXT = "Disponível na próxima etapa";
const QUOTA = 15;

function Pill({ s }: { s: Status }) {
  const st = STATUS[s] ?? STATUS.d;
  return <span className="cspill" style={{ color: st.fg, background: st.bg }}><i style={{ background: st.fg }} />{st.label}</span>;
}
const Soon = () => <span className="cspill g">{NEXT}</span>;

export default function SignaApp({ agencyName, initialSub = "c", persistedNotice }: { agencyName: string; initialSub?: SignaSub; persistedNotice?: (persisted: boolean) => void }) {
  const contracts = useV2Records<SignaContract>(KIND_CONTRACT);
  const dealsRec = useV2Records<Deal>("deal");
  const tplRec = useV2Records<SignaTemplate>(KIND_TEMPLATE);
  const cfgRec = useV2Records<SignaConfig>(KIND_CONFIG);

  const [sub, setSub] = useState<SignaSub>(initialSub);
  const [selId, setSelId] = useState<string | null>(null);
  const [flt, setFlt] = useState<"all" | Status>("all");
  const [q, setQ] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [draft, setDraft] = useState<EditorDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [ask, setAsk] = useState<{ kind: "ok" | "x" | "del"; text: string } | null>(null);
  const [showDoc, setShowDoc] = useState(false);
  const [tplForm, setTplForm] = useState<{ id: string | null; nome: string; descricao: string; corpo: string } | null>(null);
  const [bulkTpl, setBulkTpl] = useState("b:gestao");
  const [bulkSel, setBulkSel] = useState<string[]>([]);
  const [cfgForm, setCfgForm] = useState<SignaConfig | null>(null);

  const persisted = contracts.persisted;
  useEffect(() => { if (!contracts.loading) persistedNotice?.(persisted); }, [persisted, contracts.loading, persistedNotice]);

  const cfg: SignaConfig = useMemo(() => cfgRec.rows[0]?.data ?? { contratada: agencyName }, [cfgRec.rows, agencyName]);
  const rows = useMemo(() => [...contracts.rows].sort((a, b) => (a.created_at < b.created_at ? 1 : -1)), [contracts.rows]);
  const deals = useMemo(() => dealsRec.rows.filter((d) => d.data && d.data.etapa !== "perdido"), [dealsRec.rows]);
  const templates: TemplateOption[] = useMemo(() => [
    ...BUILTIN_TEMPLATES.map((t) => ({ key: `b:${t.id}`, nome: t.nome, descricao: t.descricao, corpo: t.corpo, cor: t.cor })),
    ...tplRec.rows.map((t) => ({ key: `u:${t.id}`, nome: t.data.nome, descricao: t.data.descricao, corpo: t.data.corpo, cor: ["#f1f3f9", "#475569"] as [string, string], userId: t.id })),
  ], [tplRec.rows]);

  const flash = useCallback((t: string) => {
    setMsg(t);
    window.setTimeout(() => setMsg((m) => (m === t ? null : m)), 4200);
  }, []);
  const go = (s: SignaSub) => { setSub(s); setAsk(null); if (s !== "n") setDraft(null); };

  /* ------------------------------ novo / editar ------------------------------ */
  const openNew = useCallback((opts?: { dealId?: string; tplKey?: string }) => {
    const tplKey = opts?.tplKey ?? "b:gestao";
    const t = templates.find((x) => x.key === tplKey) ?? templates[0];
    const d = opts?.dealId ? dealsRec.rows.find((x) => x.id === opts.dealId) : undefined;
    const base = d ? fromDeal(d.data) : { cliente: "", signatario: "", email: "", servico: "", valor: 0, duracao: "12 meses" };
    setErr(null);
    setDraft({
      id: null,
      tplKey: t.key,
      form: {
        ...base,
        valor: base.valor ? String(base.valor) : "",
        titulo: defaultTitle(base.servico, base.cliente),
        tituloAuto: true,
        corpo: t.corpo,
        modelo: t.nome,
        dealId: d?.id,
      },
    });
    setSub("n");
  }, [templates, dealsRec.rows]);

  const openEdit = (r: Row) => {
    const c = r.data;
    setErr(null);
    setDraft({
      id: r.id,
      tplKey: templates.find((t) => t.nome === c.modelo && t.corpo.trim() === (c.corpo ?? "").trim())?.key ?? "proprio",
      form: {
        titulo: c.titulo ?? "", tituloAuto: false, cliente: c.cliente ?? "", signatario: c.signatario ?? "", email: c.email ?? "",
        servico: c.servico ?? "", valor: c.valor ? String(c.valor) : "", duracao: c.duracao || "12 meses", corpo: c.corpo ?? "",
        dealId: c.dealId, modelo: c.modelo,
      },
    });
    setSub("n");
  };

  // /solucoes?deal=<id> abre um contrato novo já preenchido com o negócio (link vindo do Pipeline).
  const urlDone = useRef(false);
  useEffect(() => {
    if (urlDone.current || dealsRec.loading) return;
    urlDone.current = true;
    const p = new URLSearchParams(window.location.search);
    const dealId = p.get("deal");
    if (dealId && dealsRec.rows.some((d) => d.id === dealId)) openNew({ dealId });
    else if (p.get("novo")) openNew();
  }, [dealsRec.loading, dealsRec.rows, openNew]);

  const saveDraft = async (f: EditorForm, markSent: boolean) => {
    if (!draft) return;
    setSaving(true);
    setErr(null);
    try {
      const prev = draft.id ? contracts.rows.find((r) => r.id === draft.id)?.data : undefined;
      const eventos = [...(prev?.eventos ?? [])];
      if (!prev) eventos.push(ev(f.dealId ? "Rascunho criado a partir de um negócio do Pipeline" : "Rascunho criado"));
      else if (eventos[eventos.length - 1]?.texto === "Rascunho atualizado") eventos[eventos.length - 1] = ev("Rascunho atualizado");
      else eventos.push(ev("Rascunho atualizado"));
      const data: SignaContract = {
        ...(prev ?? {}),
        titulo: f.titulo.trim(), cliente: f.cliente.trim(), signatario: f.signatario.trim() || undefined, email: f.email.trim() || undefined,
        valor: parseValor(f.valor), duracao: f.duracao, status: "d", corpo: f.corpo, dealId: f.dealId, eventos,
        servico: f.servico.trim() || undefined, modelo: f.modelo,
      };
      if (markSent) {
        data.status = "w";
        data.enviadoEm = now();
        data.eventos = [...eventos, ev("Marcado como enviado ao cliente (envio feito por você, fora do sistema)")];
      }
      let id = draft.id;
      if (id) await contracts.update(id, data);
      else id = (await contracts.create(data)).id;
      setSelId(id);
      setFlt("all");
      setQ("");
      setDraft(null);
      setSub("c");
      flash(markSent ? "Contrato salvo e marcado como enviado. Baixe ou copie o texto para mandar ao cliente." : "Rascunho salvo.");
    } catch {
      setErr("Não foi possível salvar agora. Tente de novo.");
    } finally {
      setSaving(false);
    }
  };

  /* --------------------------------- ações --------------------------------- */
  const patch = async (r: Row, p: Partial<SignaContract>, texto: string) => {
    await contracts.update(r.id, { ...r.data, ...p, eventos: [...(r.data.eventos ?? []), ev(texto)] });
  };
  const markSent = (r: Row, again = false) => {
    patch(r, { status: "w", enviadoEm: now(), concluidoEm: undefined }, again ? "Reaberto e marcado como enviado de novo (envio feito por você)" : "Marcado como enviado ao cliente (envio feito por você, fora do sistema)");
    flash("Marcado como enviado. Lembre de mandar o contrato ao cliente: nada é enviado por e-mail daqui.");
  };
  const confirmAsk = async (r: Row) => {
    if (!ask) return;
    const obs = ask.text.trim();
    if (ask.kind === "ok") {
      await patch(r, { status: "ok", concluidoEm: now() }, `Assinatura registrada manualmente${obs ? `: ${obs}` : ""}`);
      flash("Assinatura registrada.");
    } else if (ask.kind === "x") {
      await patch(r, { status: "x", concluidoEm: now() }, `Recusa registrada${obs ? `: "${obs}"` : ""}`);
      flash("Recusa registrada.");
    } else {
      await contracts.remove(r.id);
      setSelId(null);
      flash("Contrato excluído.");
    }
    setAsk(null);
  };
  const duplicate = async (r: Row) => {
    const c = r.data;
    const rec = await contracts.create({
      titulo: c.titulo, cliente: c.cliente, signatario: c.signatario, email: c.email, valor: c.valor, duracao: c.duracao,
      status: "d", corpo: c.corpo, dealId: c.dealId, servico: c.servico, modelo: c.modelo,
      eventos: [ev(`Rascunho criado como cópia de "${c.titulo}"`)],
    });
    setSelId(rec.id);
    setFlt("all");
    flash("Cópia criada como rascunho.");
  };
  const saveAsTemplate = async (r: Row) => {
    await tplRec.create({ nome: r.data.titulo, descricao: `Salvo a partir do contrato de ${r.data.cliente}`, corpo: r.data.corpo });
    flash("Salvo em Modelos.");
  };
  const doCopy = async (r: Row) => {
    flash((await copyText(contractText(r.data, cfg))) ? "Texto do contrato copiado." : "Não foi possível copiar. Use Baixar.");
  };
  const doPrint = (r: Row) => {
    if (!printContract(r.data, cfg)) flash("O navegador bloqueou a janela de impressão; o arquivo foi baixado.");
  };
  const doDownload = (r: Row) => downloadFile(`${fileSlug(r.data.titulo)}.html`, contractHtml(r.data, cfg), "text/html;charset=utf-8");
  const doTimeline = (r: Row) => downloadFile(`linha-do-tempo-${fileSlug(r.data.titulo)}.txt`, timelineText(r.data), "text/plain;charset=utf-8");

  /* --------------------------------- listas --------------------------------- */
  const term = q.trim().toLowerCase();
  const searched = useMemo(() => (term ? rows.filter((r) => `${r.data.titulo} ${r.data.cliente} ${r.data.signatario ?? ""} ${r.data.email ?? ""}`.toLowerCase().includes(term)) : rows), [rows, term]);
  const list = flt === "all" ? searched : searched.filter((r) => r.data.status === flt);
  const sel = list.find((r) => r.id === selId) ?? list[0] ?? null;
  const count = (s: "all" | Status) => (s === "all" ? searched.length : searched.filter((r) => r.data.status === s).length);

  const monthKey = new Date().toISOString().slice(0, 7);
  const thisMonth = rows.filter((r) => (r.created_at ?? "").slice(0, 7) === monthKey).length;
  const waiting = rows.filter((r) => r.data.status === "w");
  const stale = waiting.filter((r) => daysSince(r.data.enviadoEm ?? r.created_at) >= 7);
  const doneMonth = rows.filter((r) => r.data.status === "ok" && (r.data.concluidoEm ?? "").slice(0, 7) === monthKey).length;
  const drafts = rows.filter((r) => r.data.status === "d");
  const attention = [...waiting.filter((r) => daysSince(r.data.enviadoEm ?? r.created_at) >= 2), ...drafts].slice(0, 5);

  /* -------------------------------- detalhe -------------------------------- */
  const detail = (r: Row) => {
    const c = r.data;
    const s = c.status;
    const ok = s === "ok";
    const B = (t: string, fn: () => void, cls = "") => <span key={t} className={`csb ${cls}`} onClick={fn} role="button">{t}</span>;
    const common = [B("Copiar texto", () => doCopy(r)), B("Imprimir / salvar PDF", () => doPrint(r)), B("Baixar arquivo", () => doDownload(r))];
    const tail = [B("Salvar como modelo", () => saveAsTemplate(r)), B("Exportar linha do tempo", () => doTimeline(r)), B(s === "d" ? "Excluir rascunho" : "Excluir", () => setAsk({ kind: "del", text: "" }), "d")];
    const acts = {
      d: [B("Continuar edição", () => openEdit(r), "p"), B("Marcar como enviado", () => markSent(r)), ...common, B("Duplicar", () => duplicate(r)), ...tail],
      w: [B("Registrar assinatura manualmente", () => setAsk({ kind: "ok", text: "" }), "p"), B("Registrar recusa", () => setAsk({ kind: "x", text: "" })), ...common,
        B("Marcar como expirado", () => patch(r, { status: "e" }, "Marcado como expirado, sem assinatura")), B("Voltar para rascunho", () => patch(r, { status: "d", enviadoEm: undefined }, "Voltou para rascunho para correção")), B("Duplicar", () => duplicate(r)), ...tail],
      ok: [B("Imprimir / salvar PDF", () => doPrint(r), "p"), B("Baixar arquivo", () => doDownload(r)), B("Copiar texto", () => doCopy(r)), B("Copiar para novo rascunho", () => duplicate(r)), ...tail],
      x: [B("Copiar para novo rascunho", () => duplicate(r), "p"), ...common, ...tail],
      e: [B("Marcar como enviado de novo", () => markSent(r, true), "p"), B("Copiar para novo rascunho", () => duplicate(r)), ...common, ...tail],
    }[s] ?? [];
    const evs = c.eventos ?? [];
    const pend = s === "w" ? "Aguardando a assinatura do cliente" : s === "d" ? "Ainda não enviado ao cliente" : null;
    return (
      <>
        <div className="cshd">
          <div style={{ display: "flex", gap: 10, alignItems: "center", minWidth: 0 }}>
            <span className="csav">{initialsOf(c.cliente)}</span>
            <div style={{ minWidth: 0 }}>
              <b style={{ fontSize: 14.5 }}>{c.cliente}</b>
              <div className="csmu">{[c.servico || c.titulo, c.valor > 0 ? `${moneyShort(c.valor)}/mês` : null, c.duracao].filter(Boolean).join(" · ")}</div>
            </div>
          </div>
          <Pill s={s} />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 14 }}>
          <div className="cswho"><i style={{ background: "#4f46e5" }}>1</i><div style={{ minWidth: 0 }}><b>{c.signatario || c.cliente}</b>
            <span style={{ color: ok ? "#15803d" : s === "x" ? "#be123c" : "#64748b" }}>{ok ? "assinatura registrada" : s === "x" ? "recusou" : s === "d" ? "ainda não enviado" : "não assinou"}</span></div></div>
          <div className="cswho"><i style={{ background: "#0ea5e9" }}>2</i><div style={{ minWidth: 0 }}><b>Você</b><span style={{ color: ok ? "#15803d" : "#64748b" }}>{ok ? "contrato concluído" : cfg.contratada || "contratada"}</span></div></div>
        </div>
        {c.email ? <div className="csmu" style={{ marginTop: 8 }}>E-mail do signatário: {c.email}</div> : null}
        <div style={{ marginTop: 14 }}>
          {evs.map((e, i) => (
            <div className="cstl" key={i}>
              <span><i className="on" />{i < evs.length - 1 || pend ? <u /> : null}</span>
              <div>{e.texto}</div><em>{fmtEvent(e.quando)}</em>
            </div>
          ))}
          {pend ? <div className="cstl"><span><i /></span><div style={{ color: "#94a3b8" }}>{pend}</div><em /></div> : null}
        </div>
        {ok ? (
          <div className="csseal">
            <span className="csic" style={{ background: "#dcfce7", color: "#15803d" }}>✓</span>
            <div><b>Assinatura registrada por você</b><span>Guarde a via assinada com você. O selo digital e o certificado de auditoria chegam com a assinatura eletrônica ({NEXT.toLowerCase()}).</span></div>
          </div>
        ) : null}
        {ask ? (
          <div className="csnote" style={{ marginTop: 12 }}>
            <b>{ask.kind === "ok" ? "Registrar assinatura" : ask.kind === "x" ? "Registrar recusa" : "Excluir este contrato?"}</b>
            {ask.kind === "del" ? <div>O contrato e a linha do tempo são apagados e não dá para desfazer.</div> : (
              <input className="csin" style={{ marginTop: 8 }} autoFocus value={ask.text} onChange={(e) => setAsk({ ...ask, text: e.target.value })}
                placeholder={ask.kind === "ok" ? "Como foi assinado? (ex.: presencial, gov.br) — opcional" : "Motivo da recusa — opcional"}
                onKeyDown={(e) => { if (e.key === "Enter") confirmAsk(r); }} />
            )}
            <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
              <span className={`csb ${ask.kind === "del" ? "d" : "p"}`} onClick={() => confirmAsk(r)}>{ask.kind === "del" ? "Excluir" : "Confirmar"}</span>
              <span className="csb" onClick={() => setAsk(null)}>Cancelar</span>
            </div>
          </div>
        ) : null}
        <div className="csacts">{acts}</div>
        <div className="csmu" style={{ marginTop: 10 }}>
          Envio por e-mail, lembretes e assinatura eletrônica automática: {NEXT.toLowerCase()}. Por enquanto você envia o contrato e registra o resultado aqui.
        </div>
        <div style={{ marginTop: 10 }}>
          <span className="cslink" onClick={() => setShowDoc((v) => !v)}>{showDoc ? "Ocultar o documento" : "Ver o documento"}</span>
        </div>
        {showDoc ? <div className="cspaper" style={{ marginTop: 10, padding: "14px 10px" }}><Paper c={c} cfg={cfg} /></div> : null}
      </>
    );
  };

  /* --------------------------------- lote --------------------------------- */
  const withContract = useMemo(() => new Set(contracts.rows.map((r) => r.data.dealId).filter(Boolean) as string[]), [contracts.rows]);
  const createBulk = async () => {
    const t = templates.find((x) => x.key === bulkTpl) ?? templates[0];
    const chosen = deals.filter((d) => bulkSel.includes(d.id));
    if (!chosen.length) return;
    setSaving(true);
    try {
      for (const d of chosen) {
        const b = fromDeal(d.data);
        await contracts.create({
          titulo: `${t.nome} · ${b.cliente}`, cliente: b.cliente, signatario: b.signatario || undefined, email: b.email || undefined,
          valor: b.valor, duracao: b.duracao, status: "d", corpo: t.corpo, dealId: d.id, servico: b.servico || undefined, modelo: t.nome,
          eventos: [ev("Rascunho criado em lote a partir de um negócio do Pipeline")],
        });
      }
      setBulkSel([]);
      setFlt("d");
      setSub("c");
      flash(`${chosen.length} ${chosen.length === 1 ? "rascunho criado" : "rascunhos criados"}.`);
    } finally {
      setSaving(false);
    }
  };

  /* ------------------------------- modelos ------------------------------- */
  const saveTpl = async () => {
    if (!tplForm || !tplForm.nome.trim() || !tplForm.corpo.trim()) return;
    const data: SignaTemplate = { nome: tplForm.nome.trim(), descricao: tplForm.descricao.trim() || undefined, corpo: tplForm.corpo };
    if (tplForm.id) await tplRec.update(tplForm.id, data);
    else await tplRec.create(data);
    setTplForm(null);
    flash("Modelo salvo.");
  };

  /* ----------------------------- configurações ----------------------------- */
  const cf = cfgForm ?? cfg;
  const saveCfg = async () => {
    const data: SignaConfig = { contratada: cf.contratada.trim(), documento: cf.documento?.trim() || undefined, cidade: cf.cidade?.trim() || undefined };
    if (cfgRec.rows[0]) await cfgRec.update(cfgRec.rows[0].id, data);
    else await cfgRec.create(data);
    setCfgForm(null);
    flash("Configurações salvas.");
  };

  const NAV: [SignaSub, string][] = [["h", "Início"], ["c", "Documentos"], ["m", "Modelos"], ["k", "Envio em massa"], ["v", "Verificar"], ["g", "Configurações"]];
  const loading = contracts.loading;

  return (
    <div className="sgn">
      <div className="g" style={{ marginBottom: 12, padding: "10px 16px", display: "flex", alignItems: "center", gap: 12, fontSize: 12.5, flexWrap: "wrap" }}>
        <span style={{ width: 9, height: 9, borderRadius: 99, background: "#22c55e", boxShadow: "0 0 0 4px rgba(34,197,94,.2)" }} />
        <b style={{ fontWeight: 500 }}>Solução liberada</b>
        <span className="lab">
          Conectado como {cfg.contratada || agencyName || "sua conta"} · {deals.length === 0 ? "nenhum negócio do Pipeline para puxar ainda" : `${deals.length} ${deals.length === 1 ? "negócio do Pipeline disponível" : "negócios do Pipeline disponíveis"} para puxar`}
        </span>
        <span style={{ marginLeft: "auto" }} className="lab">
          Documentos criados neste mês: <b style={{ color: "var(--ink)" }}>{thisMonth} de {QUOTA}</b> · <span title={NEXT}>pacote extra: {NEXT.toLowerCase()}</span>
        </span>
      </div>

      <div className="csn">
        <div className="cst">
          <b className="csname">Signa</b>
          <nav>
            {NAV.map(([k, l]) => <span key={k} className={sub === k ? "on" : ""} onClick={() => go(k)}>{l}</span>)}
          </nav>
          <span className="csq">
            <svg viewBox="0 0 24 24" width="14" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></svg>
            <input value={q} onChange={(e) => { setQ(e.target.value); if (sub !== "c") go("c"); }} placeholder="Buscar documento ou signatário" aria-label="Buscar documento ou signatário" />
          </span>
          <span className="csb p" onClick={() => openNew()} role="button">+ Novo documento</span>
        </div>

        <div className="csm">
          {msg ? <div className="csnote" style={{ marginBottom: 14, background: "#eef2ff", borderColor: "#c7d2fe", color: "#3730a3" }}>{msg}</div> : null}

          {sub === "h" ? (
            <div>
              <div className="csh1">Bom te ver, {cfg.contratada || agencyName || "por aqui"}</div>
              <div className="csh2">Resumo dos seus documentos.</div>
              <div className="cs4">
                <div className="cstile"><span className="csic" style={{ background: "#fff4d6", color: "#b45309" }}>◔</span><b>{waiting.length}</b><span>Aguardando assinatura</span></div>
                <div className="cstile"><span className="csic" style={{ background: "#ffe4e6", color: "#be123c" }}>!</span><b>{stale.length}</b><span>Sem resposta há 7 dias ou mais</span></div>
                <div className="cstile"><span className="csic" style={{ background: "#dcfce7", color: "#15803d" }}>✓</span><b>{doneMonth}</b><span>Concluídos no mês</span></div>
                <div className="cstile"><span className="csic" style={{ background: "#eef2ff", color: "#4338ca" }}>✎</span><b>{drafts.length}</b><span>{drafts.length === 1 ? "Rascunho" : "Rascunhos"}</span></div>
              </div>
              <div className="cs2">
                <div className="cscard">
                  <div className="cshd"><b>Precisam de atenção</b><span className="cslink" onClick={() => go("c")}>ver todos</span></div>
                  {attention.length === 0 ? (
                    <div className="csempty">{rows.length === 0 ? "Nenhum documento ainda. Crie o primeiro contrato ao lado." : "Tudo em dia: nenhum contrato parado."}</div>
                  ) : attention.map((r) => {
                    const d = daysSince(r.data.status === "w" ? r.data.enviadoEm ?? r.created_at : r.created_at);
                    return (
                      <div className="csrow" key={r.id}>
                        <span className="csav">{initialsOf(r.data.cliente)}</span>
                        <div><b>{r.data.cliente}</b>
                          <span>{r.data.status === "w" ? `Enviado há ${d} ${d === 1 ? "dia" : "dias"} e ainda sem assinatura registrada` : d === 0 ? "Rascunho criado hoje" : `Rascunho parado há ${d} ${d === 1 ? "dia" : "dias"}`}</span></div>
                        {r.data.status === "w"
                          ? <span className="csb" onClick={() => { setSelId(r.id); setFlt("all"); go("c"); }}>Abrir</span>
                          : <span className="csb" onClick={() => openEdit(r)}>Continuar</span>}
                      </div>
                    );
                  })}
                </div>
                <div className="cscard" style={{ textAlign: "center", display: "grid", placeItems: "center", borderStyle: "dashed", background: "#fbfcff" }}>
                  <div>
                    <div style={{ fontSize: 15, fontWeight: 600 }}>Comece por um modelo</div>
                    <div className="csmu" style={{ margin: "4px 0 14px" }}>ou puxe os dados de um negócio do Pipeline do GMN Profile</div>
                    <span className="csb p" onClick={() => openNew()}>+ Novo documento</span> <span className="csb" onClick={() => go("m")}>Usar modelo</span>
                    <div className="csmu" style={{ marginTop: 12 }}>Enviar um PDF pronto: {NEXT.toLowerCase()}.</div>
                  </div>
                </div>
              </div>
            </div>
          ) : null}

          {sub === "c" ? (
            <div>
              <div className="cshd" style={{ marginBottom: 14 }}>
                <div><div className="csh1">Documentos</div><div className="csh2">Cada contrato fica aqui com o status e a linha do tempo.</div></div>
              </div>
              <div className="csfil">
                {FILTERS.map((f) => <span key={f.id} className={flt === f.id ? "on" : ""} onClick={() => { setFlt(f.id); setAsk(null); }}>{f.label} <b>{count(f.id)}</b></span>)}
              </div>
              {loading ? (
                <div className="cscard csempty" style={{ marginTop: 14 }}>Carregando…</div>
              ) : rows.length === 0 ? (
                <div className="cscard csempty" style={{ marginTop: 14, padding: "46px 20px" }}>
                  <b>Nenhum contrato ainda</b>
                  Crie o primeiro a partir de um modelo ou de um negócio do Pipeline.
                  <div style={{ marginTop: 14 }}><span className="csb p" onClick={() => openNew()}>+ Novo documento</span> <span className="csb" onClick={() => go("m")}>Ver modelos</span></div>
                </div>
              ) : (
                <div className="cs2 sgn-c">
                  <div className="cscard" style={{ padding: "6px 8px" }}>
                    {list.length === 0 ? <div className="csmu" style={{ padding: 28, textAlign: "center" }}>{term ? "Nenhum documento encontrado na busca." : "Nenhum documento neste filtro."}</div> : list.map((r) => {
                      const c = r.data;
                      const ok = c.status === "ok";
                      return (
                        <div key={r.id} className={`csitem${sel?.id === r.id ? " on" : ""}`} onClick={() => { setSelId(r.id); setAsk(null); setShowDoc(false); }}>
                          <span className="csav">{initialsOf(c.cliente)}</span>
                          <div style={{ minWidth: 0 }}>
                            <b>{c.cliente}</b>
                            <span>{[c.signatario, c.status === "d" ? "rascunho" : c.enviadoEm ? `enviado ${fmtDay(c.enviadoEm)}` : `criado ${fmtDay(r.created_at)}`].filter(Boolean).join(" · ")}</span>
                          </div>
                          <span className="cssigs"><i className={ok ? "ok" : ""} title="Cliente">{ok ? "✓" : "1"}</i><i className={ok ? "ok" : ""} title="Você">{ok ? "✓" : "2"}</i></span>
                          <em>{c.valor > 0 ? moneyShort(c.valor) : "—"}</em>
                          <Pill s={c.status} />
                        </div>
                      );
                    })}
                  </div>
                  <div className="cscard">{sel ? detail(sel) : <div className="csempty">Selecione um documento para ver os detalhes.</div>}</div>
                </div>
              )}
            </div>
          ) : null}

          {sub === "n" && draft ? (
            <SignaEditor key={draft.id ?? "novo"} draft={draft} deals={deals} templates={templates} cfg={cfg} saving={saving} error={err} onCancel={() => go("c")} onSave={saveDraft} />
          ) : null}

          {sub === "m" ? (
            <div>
              <div className="cshd" style={{ marginBottom: 14 }}>
                <div><div className="csh1">Modelos</div><div className="csh2">O texto e os campos ficam salvos. Ao usar, você só informa o cliente (ou puxa de um negócio).</div></div>
                <span className="csb p" onClick={() => setTplForm({ id: null, nome: "", descricao: "", corpo: BUILTIN_TEMPLATES[0].corpo })}>+ Novo modelo</span>
              </div>
              {tplForm ? (
                <div className="cscard" style={{ marginBottom: 16 }}>
                  <b>{tplForm.id ? "Editar modelo" : "Novo modelo"}</b>
                  <div className="cs2" style={{ gap: 10 }}>
                    <div><label className="csfl">Nome *</label><input className="csin" value={tplForm.nome} onChange={(e) => setTplForm({ ...tplForm, nome: e.target.value })} placeholder="Contrato de gestão do perfil" /></div>
                    <div><label className="csfl">Descrição</label><input className="csin" value={tplForm.descricao} onChange={(e) => setTplForm({ ...tplForm, descricao: e.target.value })} placeholder="Para que serve" /></div>
                  </div>
                  <label className="csfl">Texto (use campos como {"{{cliente}}"}, {"{{valor}}"}, {"{{vigencia}}"}, {"{{servico}}"})</label>
                  <textarea className="csin" style={{ minHeight: 280 }} value={tplForm.corpo} onChange={(e) => setTplForm({ ...tplForm, corpo: e.target.value })} />
                  <div style={{ display: "flex", gap: 6, marginTop: 10 }}>
                    <span className={`csb p${tplForm.nome.trim() && tplForm.corpo.trim() ? "" : " off"}`} onClick={saveTpl}>Salvar modelo</span>
                    <span className="csb" onClick={() => setTplForm(null)}>Cancelar</span>
                  </div>
                </div>
              ) : null}
              <div className="cs3">
                {templates.map((t) => {
                  const used = rows.filter((r) => r.data.modelo === t.nome).length;
                  return (
                    <div className="cscard" key={t.key}>
                      <span className="csic" style={{ background: t.cor[0], color: t.cor[1] }}>{t.userId ? "MEU" : "DOC"}</span>
                      <b style={{ display: "block", marginTop: 10 }}>{t.nome}</b>
                      <div className="csmu">{[t.descricao, used === 0 ? "ainda não usado" : `usado ${used} ${used === 1 ? "vez" : "vezes"}`].filter(Boolean).join(" · ")}</div>
                      <div style={{ marginTop: 12, display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                        <span className="csb p" onClick={() => openNew({ tplKey: t.key })}>Usar</span>
                        <span className="csb" onClick={() => { setBulkTpl(t.key); go("k"); }}>Criar para vários</span>
                        {t.userId ? (
                          <>
                            <span className="cslink" onClick={() => setTplForm({ id: t.userId!, nome: t.nome, descricao: t.descricao ?? "", corpo: t.corpo })}>editar</span>
                            <span className="cslink" style={{ color: "#be123c" }} onClick={() => { if (window.confirm(`Excluir o modelo "${t.nome}"?`)) tplRec.remove(t.userId!); }}>excluir</span>
                          </>
                        ) : (
                          <span className="cslink" onClick={() => setTplForm({ id: null, nome: `${t.nome} (cópia)`, descricao: t.descricao ?? "", corpo: t.corpo })}>copiar e editar</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="csmu" style={{ marginTop: 12 }}>Dica: abra qualquer documento e escolha &quot;Salvar como modelo&quot;. Os modelos são textos de referência; revise com o seu jurídico.</div>
            </div>
          ) : null}

          {sub === "k" ? (
            <div>
              <div className="csh1">Envio em massa</div>
              <div className="csh2">Um modelo, vários clientes: cada negócio selecionado vira um rascunho de contrato já preenchido.</div>
              <div className="cs2 sgn-k">
                <div className="cscard">
                  <b>1. Modelo</b>
                  <select className="csin" style={{ margin: "6px 0 14px" }} value={bulkTpl} onChange={(e) => setBulkTpl(e.target.value)}>
                    {templates.map((t) => <option key={t.key} value={t.key}>{t.nome}</option>)}
                  </select>
                  <b>2. Clientes</b>
                  <div className="csmu" style={{ margin: "6px 0 14px" }}>Marque ao lado os negócios do Pipeline do GMN Profile. Importar planilha (CSV): {NEXT.toLowerCase()}.</div>
                  <span className={`csb${deals.length ? "" : " off"}`} style={{ display: "block", textAlign: "center", marginBottom: 8 }}
                    onClick={() => setBulkSel(bulkSel.length === deals.length ? [] : deals.map((d) => d.id))}>
                    {bulkSel.length === deals.length && deals.length > 0 ? "Desmarcar todos" : "Selecionar todos os negócios"}
                  </span>
                  <span className={`csb p${bulkSel.length && !saving ? "" : " off"}`} style={{ display: "block", textAlign: "center" }} onClick={() => { if (bulkSel.length && !saving) createBulk(); }}>
                    {saving ? "Criando…" : `Criar ${bulkSel.length} ${bulkSel.length === 1 ? "rascunho" : "rascunhos"}`}
                  </span>
                  <div className="csmu" style={{ marginTop: 8 }}>Nada é enviado ao cliente: os contratos entram como rascunho para você revisar. Envio automático em lote: {NEXT.toLowerCase()}.</div>
                </div>
                <div className="cscard">
                  <b>Conferência antes de criar</b>
                  {deals.length === 0 ? (
                    <div className="csempty">{dealsRec.loading ? "Carregando…" : <><b>Nenhum negócio no Pipeline</b>Cadastre negócios no Pipeline para criar contratos em lote.</>}</div>
                  ) : (
                    <table className="cstb">
                      <thead><tr><th style={{ width: 28 }} /><th>Contratante</th><th>E-mail</th><th>Valor</th><th>Situação</th></tr></thead>
                      <tbody>
                        {deals.map((d) => {
                          const on = bulkSel.includes(d.id);
                          return (
                            <tr key={d.id} style={{ cursor: "pointer" }} onClick={() => setBulkSel(on ? bulkSel.filter((x) => x !== d.id) : [...bulkSel, d.id])}>
                              <td><input type="checkbox" checked={on} readOnly aria-label={`Selecionar ${d.data.empresa}`} /></td>
                              <td>{d.data.empresa}<div className="csmu">{d.data.contato || "sem contato"}</div></td>
                              <td>{d.data.email || "—"}</td>
                              <td>{moneyShort(Number(d.data.valor) || 0)}</td>
                              <td>{withContract.has(d.id) ? <span className="cspill g">já tem contrato</span> : d.data.email ? <span className="cspill ok">pronto</span> : <span className="cspill bad">falta o e-mail</span>}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            </div>
          ) : null}

          {sub === "v" ? (
            <div>
              <div className="csh1">Verificar documento</div>
              <div className="csh2">Conferir se um PDF assinado é exatamente o original depende do selo digital, que chega com a assinatura eletrônica.</div>
              <div className="cs2" style={{ marginTop: 14 }}>
                <div className="cscard" style={{ textAlign: "center", borderStyle: "dashed", background: "#fbfcff", padding: 34 }}>
                  <div style={{ fontSize: 15, fontWeight: 600 }}>Solte aqui o PDF assinado</div>
                  <div className="csmu" style={{ margin: "4px 0 14px" }}>O arquivo será conferido contra o selo, sem ser guardado.</div>
                  <span className="csb p off" title={NEXT}>Escolher arquivo</span>
                  <div className="csmu" style={{ marginTop: 10 }}>{NEXT}</div>
                </div>
                <div className="cscard">
                  <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                    <span className="csic" style={{ background: "#f1f3f9", color: "#64748b", width: 44, height: 44, fontSize: 18 }}>0</span>
                    <div><b style={{ fontSize: 15 }}>Nenhum documento selado</b><div className="csmu">Os contratos concluídos aqui têm a assinatura registrada por você, sem selo digital.</div></div>
                  </div>
                  <div className="csopt"><div><b>Selo e verificação pública</b><span>Página para o seu cliente conferir o documento</span></div><Soon /></div>
                  <div className="csopt"><div><b>Trilha de auditoria</b><span>Hoje: a linha do tempo de cada contrato pode ser exportada em Documentos</span></div><span className="cslink" onClick={() => go("c")}>abrir documentos</span></div>
                </div>
              </div>
            </div>
          ) : null}

          {sub === "g" ? (
            <div>
              <div className="csh1">Configurações</div>
              <div className="csh2">Padrões usados em todo documento novo.</div>
              <div className="cs2" style={{ marginTop: 14, alignItems: "start" }}>
                <div className="cscard">
                  <b>Dados da contratada</b>
                  <div className="csmu" style={{ margin: "3px 0 6px" }}>Aparecem no cabeçalho, no texto e na assinatura de todos os contratos.</div>
                  <label className="csfl">Nome ou razão social</label>
                  <input className="csin" value={cf.contratada} onChange={(e) => setCfgForm({ ...cf, contratada: e.target.value })} placeholder="Sua agência" />
                  <label className="csfl">CNPJ ou CPF</label>
                  <input className="csin" value={cf.documento ?? ""} onChange={(e) => setCfgForm({ ...cf, documento: e.target.value })} placeholder="00.000.000/0001-00" />
                  <label className="csfl">Cidade do foro</label>
                  <input className="csin" value={cf.cidade ?? ""} onChange={(e) => setCfgForm({ ...cf, cidade: e.target.value })} placeholder="Ex.: Americana/SP" />
                  <div style={{ marginTop: 12 }}><span className={`csb p${cfgForm ? "" : " off"}`} onClick={() => { if (cfgForm) saveCfg(); }}>Salvar</span></div>
                  <div className="csopt" style={{ marginTop: 12 }}><div><b>Logotipo e cor da marca</b><span>Puxados da &quot;Marca da agência&quot; do GMN Profile</span></div><Soon /></div>
                </div>
                <div className="cscard">
                  <b>Padrões de envio</b>
                  <div className="csopt"><div><b>Confirmação de identidade</b><span>Como o signatário prova quem é</span></div><Soon /></div>
                  <div className="csopt"><div><b>Prazo para assinar</b><span>de 3 a 90 dias</span></div><Soon /></div>
                  <div className="csopt"><div><b>Lembretes</b><span>a cada 1, 2, 3 ou 7 dias</span></div><Soon /></div>
                </div>
                <div className="cscard">
                  <b>Equipe</b>
                  <div className="csopt"><div><b>Quem pode criar documentos</b><span>Hoje cada pessoa vê e cria apenas os próprios contratos</span></div><span className="cssel">Só você</span></div>
                  <div className="csopt"><div><b>Ver os documentos dos colegas</b><span>Meus, Minha equipe ou Todos</span></div><Soon /></div>
                </div>
                <div className="cscard">
                  <b>Guarda e privacidade</b>
                  <div className="csopt"><div><b>Tempo de guarda</b><span>Os contratos ficam guardados até você excluir</span></div><span className="cssel">Sem prazo</span></div>
                  <div className="csopt"><div><b>Exportar a linha do tempo</b><span>Disponível em cada contrato, em Documentos</span></div><span className="cslink" onClick={() => go("c")}>abrir</span></div>
                  <div className="csopt"><div><b>Pedido de dados de um signatário</b><span>Exportar ou apagar os dados de uma pessoa</span></div><Soon /></div>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
