"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Modal, Seg, brl, initialsOf } from "@/components/v2/ui";
import type { Lead } from "@/lib/v2types";
import type { V2Record } from "@/lib/v2store";
import { DelBtn, ModalFoot, ORIGENS, Pills, grid2, grid3, inStyle, origemCor, parseNota, parseValor, temNota } from "./shared";

type Status = Lead["status"];
type Filtro = "all" | Status;
const ST: Record<Status, [string, string]> = { n: ["Novo", "w"], c: ["Contatado", ""], q: ["Qualificado", ""], d: ["Desqualificado", "b"], v: ["Convertido", ""] };
const COLS = "36px 1.5fr 1.2fr 1fr 1.3fr 104px 90px 90px 150px";
const big = { fontSize: 40, fontWeight: 300, lineHeight: 1.15 } as const;

export const leadsQuentes = (rows: V2Record<Lead>[]) => rows.filter((r) => r.data.status !== "v" && r.data.status !== "d" && temNota(r.data.nota) && r.data.nota >= 75).length;

function entrou(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const h = new Date();
  if (d.toDateString() === h.toDateString()) return "hoje";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}`;
}

interface Props {
  all: V2Record<Lead>[];        // todos os leads (para os números)
  rows: V2Record<Lead>[];       // já filtrados pela busca/responsável
  loading: boolean;
  filtrando: boolean;
  onNew: () => void;
  onEdit: (r: V2Record<Lead>) => void;
  onStatus: (r: V2Record<Lead>, s: Status) => void;
  onConvert: (r: V2Record<Lead>) => void;
  onOpenDeal: (dealId: string) => void;
  busyId: string | null;
}

export default function LeadsTab({ all, rows, loading, filtrando, onNew, onEdit, onStatus, onConvert, onOpenDeal, busyId }: Props) {
  const [f, setF] = useState<Filtro>("all");

  const k = useMemo(() => {
    const ativos = all.filter((r) => r.data.status !== "v" && r.data.status !== "d");
    const notas = ativos.map((r) => r.data.nota).filter(temNota);
    const agora = new Date();
    return {
      quentes: leadsQuentes(all),
      media: notas.length ? Math.round(notas.reduce((a, b) => a + b, 0) / notas.length) : null,
      novos: all.filter((r) => r.data.status === "n").length,
      viraram: all.filter((r) => { if (r.data.status !== "v") return false; const d = new Date(r.updated_at || r.created_at); return d.getMonth() === agora.getMonth() && d.getFullYear() === agora.getFullYear(); }).length,
    };
  }, [all]);

  const conta = (s: Filtro) => (s === "all" ? rows.length : rows.filter((r) => r.data.status === s).length);
  const lista = useMemo(() => {
    const a = rows.filter((r) => f === "all" || r.data.status === f);
    return [...a].sort((x, y) => (y.data.nota ?? -1) - (x.data.nota ?? -1) || y.created_at.localeCompare(x.created_at));
  }, [rows, f]);

  const filtros: [Filtro, string][] = [["all", "Todos"], ["n", "Novos"], ["c", "Contatados"], ["q", "Qualificados"], ["d", "Desqualificados"], ["v", "Convertidos"]];
  const sm = { padding: "6px 12px", fontSize: 11, cursor: "pointer", border: 0, fontFamily: "inherit" } as const;

  return (
    <div>
      <div className="row c4">
        <div className="g ac"><span className="lab">Leads quentes (nota 75+)</span><div style={big}>{k.quentes}</div></div>
        <div className="g"><span className="lab">Nota média dos leads</span><div style={big}>{k.media ?? "—"}</div></div>
        <div className="g"><span className="lab">Aguardando primeiro contato</span><div style={big}>{k.novos}</div></div>
        <div className="g"><span className="lab">Viraram negócio no mês</span><div style={big}>{k.viraram}</div></div>
      </div>

      <div className="hd" style={{ marginBottom: 10, gap: 10, flexWrap: "wrap" }}>
        <Seg value={f} onChange={setF} options={filtros.map(([v, t]) => ({ value: v, label: `${t} · ${conta(v)}` }))} style={{ flexWrap: "wrap" }} />
        <div style={{ display: "flex", gap: 6 }}>
          <Link href="/prospeccao" className="btn l">Buscar leads na Prospecção</Link>
          <button type="button" className="bd" onClick={onNew}>+ Adicionar lead</button>
        </div>
      </div>

      <div className="g" style={{ overflowX: "auto" }}>
        {loading ? (
          <div className="lab" style={{ padding: "22px 0", textAlign: "center", fontSize: 12.5 }}>Carregando leads…</div>
        ) : all.length === 0 ? (
          <div style={{ padding: "34px 12px", textAlign: "center" }}>
            <div style={{ fontSize: 15, fontWeight: 500 }}>Nenhum lead por aqui ainda</div>
            <p className="lab" style={{ fontSize: 12.5, maxWidth: 440, margin: "6px auto 14px" }}>Leads são contatos que ainda não viraram negócio. Encontre empresas na Prospecção ou cadastre um contato que chegou por indicação, Instagram ou site.</p>
            <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap" }}>
              <Link href="/prospeccao" className="btn l">Buscar leads na Prospecção</Link>
              <button type="button" className="bd" onClick={onNew}>+ Adicionar lead</button>
            </div>
          </div>
        ) : (
          <div style={{ minWidth: 880 }}>
            <div className="lcr lab" style={{ gridTemplateColumns: COLS, fontSize: 10.5, border: 0, paddingBottom: 2 }}>
              <span /><span>Lead</span><span>Empresa</span><span>Origem</span><span>Nota</span><span>Status</span><span>Valor/mês</span><span>Entrou</span><span />
            </div>
            {lista.length === 0 ? (
              <div className="lab" style={{ padding: "22px 0", textAlign: "center", fontSize: 12.5 }}>{filtrando && f === "all" ? "Nenhum lead encontrado nessa busca." : "Nenhum lead neste filtro."}</div>
            ) : lista.map((r) => {
              const l = r.data;
              const ok = temNota(l.nota);
              const st = ST[l.status] ?? ST.n;
              const busy = busyId === r.id;
              return (
                <div key={r.id} className="lcr" style={{ gridTemplateColumns: COLS, cursor: "pointer", opacity: l.status === "d" ? 0.7 : 1 }} onClick={() => onEdit(r)} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter" && e.target === e.currentTarget) onEdit(r); }} title="Clique para editar o lead">
                  <span className="lgo" style={{ width: 34, height: 34, borderRadius: 11, background: "var(--sub)" }}>{initialsOf(l.nome || l.empresa)}</span>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{l.nome || l.empresa}</div>
                    <div className="lab" style={{ fontSize: 10.5, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{l.email || l.telefone || "sem contato"}</div>
                  </div>
                  <span style={{ fontSize: 12.5, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{l.empresa}</span>
                  <span style={{ fontSize: 12, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}><i className="lgd" style={{ background: origemCor(l.origem), borderRadius: 9 }} />{l.origem}</span>
                  <span style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <span className="br" style={{ height: 6, flex: 1 }}>
                      {ok ? <i style={{ width: `${l.nota}%`, background: l.nota! >= 75 ? "linear-gradient(90deg,#0b5d57,#14a394)" : l.nota! >= 50 ? "#d97706" : "#94a3b8" }} /> : null}
                      <i className="ht" style={{ flex: 1 }} />
                    </span>
                    {ok ? <b style={{ fontSize: 12.5, fontWeight: 600, minWidth: 20 }}>{l.nota}</b> : <span className="lab" style={{ fontSize: 10 }}>sem nota</span>}
                  </span>
                  <span className={`cp ${st[1]}`} style={{ justifySelf: "start", ...(l.status === "c" ? { background: "var(--track)", color: "var(--mut)" } : {}) }}>{st[0]}</span>
                  <b style={{ fontSize: 12.5, fontWeight: 500 }}>{l.valor ? brl(l.valor) : "—"}</b>
                  <span style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 11 }}>
                    {l.responsavel ? <span className="lgo" title={l.responsavel} style={{ width: 20, height: 20, fontSize: 8, background: "var(--dark)", color: "#fff", border: 0 }}>{initialsOf(l.responsavel)}</span> : null}
                    {entrou(r.created_at)}
                  </span>
                  <span style={{ justifySelf: "end" }} onClick={(e) => e.stopPropagation()}>
                    {l.status === "q" ? <button type="button" className="btn" style={sm} disabled={busy} onClick={() => onConvert(r)}>{busy ? "Criando…" : "Virar negócio"}</button>
                      : l.status === "n" ? <button type="button" className="btn l" style={sm} onClick={() => onStatus(r, "c")}>Marcar contatado</button>
                      : l.status === "c" ? <button type="button" className="btn l" style={sm} onClick={() => onStatus(r, "q")}>Qualificar</button>
                      : l.status === "d" ? <button type="button" className="btn l" style={sm} onClick={() => onStatus(r, "n")}>Reabrir</button>
                      : l.dealId ? <button type="button" className="btn l" style={sm} onClick={() => onOpenDeal(l.dealId!)}>Ver negócio</button>
                      : null}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- modal de lead ---------- */
export interface LeadModalState { id: string | null; base: Partial<Lead> }

export function LeadModal({ state, onClose, onSave, onDelete }: { state: LeadModalState | null; onClose: () => void; onSave: (id: string | null, data: Lead) => Promise<void>; onDelete: (id: string) => Promise<void> }) {
  const [nome, setNome] = useState("");
  const [empresa, setEmpresa] = useState("");
  const [email, setEmail] = useState("");
  const [telefone, setTelefone] = useState("");
  const [origem, setOrigem] = useState("Indicação");
  const [valor, setValor] = useState("");
  const [responsavel, setResponsavel] = useState("");
  const [nota, setNota] = useState("");
  const [status, setStatus] = useState<Status>("n");
  const [erro, setErro] = useState("");
  const [busy, setBusy] = useState(false);
  const [sure, setSure] = useState(false);

  useEffect(() => {
    if (!state) return;
    const b = state.base;
    setNome(b.nome ?? ""); setEmpresa(b.empresa ?? ""); setEmail(b.email ?? ""); setTelefone(b.telefone ?? "");
    setOrigem(b.origem ?? "Indicação"); setValor(b.valor ? String(b.valor).replace(".", ",") : ""); setResponsavel(b.responsavel ?? "");
    setNota(temNota(b.nota) ? String(b.nota) : ""); setStatus(b.status ?? "n");
    setErro(""); setBusy(false); setSure(false);
  }, [state]);

  if (!state) return null;
  const novo = state.id === null;
  const convertido = state.base.status === "v";
  const salvar = async () => {
    if (!nome.trim() && !empresa.trim()) { setErro("Informe o nome do contato ou da empresa."); return; }
    setBusy(true);
    const data: Lead = {
      ...(state.base as Lead),
      nome: nome.trim() || empresa.trim(),
      empresa: empresa.trim() || nome.trim(),
      email: email.trim() || undefined,
      telefone: telefone.trim() || undefined,
      origem: origem.trim() || "Outro",
      valor: parseValor(valor),
      responsavel: responsavel.trim() || undefined,
      nota: parseNota(nota),
      status,
    };
    try { await onSave(state.id, data); } catch { setErro("Não foi possível salvar agora. Tente de novo."); setBusy(false); }
  };
  const opts: { value: Status; label: string }[] = convertido
    ? [{ value: "v", label: "Convertido" }]
    : [{ value: "n", label: "Novo" }, { value: "c", label: "Contatado" }, { value: "q", label: "Qualificado" }, { value: "d", label: "Desqualificado" }];

  return (
    <Modal open onClose={onClose} title={novo ? "Adicionar lead" : "Dados do lead"} sub={novo ? "Um contato que ainda não virou negócio. Quando qualificar, ele vira um cartão no Pipeline." : convertido ? "Este lead já virou negócio no Pipeline." : "Ajuste o que precisar e salve."}>
      <div style={grid2}>
        <label><span className="fd">Nome do contato</span><input className="in" style={inStyle} value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Quem decide" autoFocus={novo} /></label>
        <label><span className="fd">Empresa</span><input className="in" style={inStyle} value={empresa} onChange={(e) => setEmpresa(e.target.value)} placeholder="Nome da empresa" /></label>
      </div>
      <div style={grid2}>
        <label><span className="fd">Telefone / WhatsApp</span><input className="in" style={inStyle} value={telefone} onChange={(e) => setTelefone(e.target.value)} placeholder="(19) 90000-0000" inputMode="tel" /></label>
        <label><span className="fd">E-mail</span><input className="in" style={inStyle} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="contato@empresa.com.br" /></label>
      </div>
      <div style={grid3}>
        <label><span className="fd">Valor potencial (R$/mês)</span><input className="in" style={inStyle} value={valor} onChange={(e) => setValor(e.target.value)} placeholder="0" inputMode="decimal" /></label>
        <label><span className="fd">Origem</span><input className="in" style={inStyle} value={origem} onChange={(e) => setOrigem(e.target.value)} list="pl-origens-lead" /></label>
        <label><span className="fd">Responsável</span><input className="in" style={inStyle} value={responsavel} onChange={(e) => setResponsavel(e.target.value)} placeholder="Quem cuida" /></label>
      </div>
      <datalist id="pl-origens-lead">{ORIGENS.map((s) => <option key={s} value={s} />)}</datalist>
      <span className="fd">Status</span>
      <Pills label="Status" value={status} onChange={setStatus} options={opts} />
      <label><span className="fd">Nota do lead <span className="au m" style={{ fontSize: 9.5 }}>0 a 100 · opcional</span></span>
        <input className="in" style={{ ...inStyle, width: 90 }} value={nota} onChange={(e) => setNota(e.target.value.replace(/[^\d]/g, "").slice(0, 3))} placeholder="sem nota" inputMode="numeric" /></label>
      <div className="lab" style={{ fontSize: 10.5, marginTop: 4 }}>Leads vindos da Prospecção e da Pré-análise já chegam com a nota calculada.</div>
      {erro ? <div role="alert" style={{ marginTop: 10, fontSize: 12, color: "#be123c" }}>{erro}</div> : null}
      <ModalFoot onCancel={onClose} onOk={salvar} busy={busy} okLabel={novo ? "Adicionar lead" : "Salvar"}
        left={state.id ? <DelBtn sure={sure} label="Excluir lead" onClick={() => { if (sure && state.id) void onDelete(state.id); else setSure(true); }} /> : null} />
    </Modal>
  );
}
