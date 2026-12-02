"use client";

import { useEffect, useMemo, useState } from "react";
import type { Task } from "@/lib/v2types";
import type { V2Record } from "@/lib/v2store";
import { Modal } from "../ui";
import { TaskIcon } from "./bits";
import { parseDate, startOfDay, ymd } from "./useHome";

export type TaskTab = "todas" | "atr" | "hoje" | "vir" | "nova";

const TIPOS: { value: Task["tipo"]; label: string }[] = [
  { value: "tarefa", label: "Tarefa" },
  { value: "reuniao", label: "Reunião" },
  { value: "post", label: "Post" },
  { value: "resposta", label: "Resposta a avaliação" },
];
export const tipoLabel = (t: Task["tipo"]) => TIPOS.find((x) => x.value === t)?.label ?? "Tarefa";

/** Em qual grupo a tarefa cai, olhando só o dia. */
export function taskBucket(t: Task, today: Date): "feita" | "atr" | "hoje" | "vir" {
  if (t.feito) return "feita";
  const d = parseDate(t.quando);
  if (!d) return "hoje"; // sem data: fica em "hoje" até ser feita
  const a = startOfDay(d).getTime(), b = startOfDay(today).getTime();
  return a < b ? "atr" : a === b ? "hoje" : "vir";
}

/** Linha de baixo da tarefa: horário/atraso · cliente. */
export function taskSub(t: Task, today: Date): { text: string; late: boolean } {
  const d = parseDate(t.quando);
  const b = taskBucket(t, today);
  const hasTime = !!t.quando && t.quando.length > 10;
  const hora = d && hasTime ? d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }).replace(":00", "h").replace(":", "h") : "";
  let first: string;
  if (t.feito) first = "Feita";
  else if (!d) first = "Sem data";
  else if (b === "atr") {
    const n = Math.round((startOfDay(today).getTime() - startOfDay(d).getTime()) / 86400000);
    first = `${n}d de atraso`;
  } else if (b === "hoje") first = hora || tipoLabel(t.tipo);
  else first = d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) + (hora ? ` · ${hora}` : "");
  return { text: [first, t.cliente].filter(Boolean).join(" · "), late: b === "atr" };
}

export function TaskRow({ rec, today, onToggle, onEdit, onRemove }: { rec: V2Record<Task>; today: Date; onToggle: () => void; onEdit?: () => void; onRemove?: () => void }) {
  const t = rec.data;
  const sub = taskSub(t, today);
  return (
    <div className={`tk${onRemove ? " ini-tk" : ""}`}>
      <span className={`te${sub.late ? " a" : ""}`}><TaskIcon tipo={t.tipo} /></span>
      <span style={{ minWidth: 0, cursor: onEdit ? "pointer" : undefined }} onClick={onEdit} title={onEdit ? "Editar tarefa" : undefined}>
        <span className={t.feito ? "dn-t" : ""}>{t.titulo}</span>
        <small className={sub.late ? "l" : ""}>{sub.text}</small>
      </span>
      {onRemove ? <button className="ini-del" title="Excluir tarefa" aria-label="Excluir tarefa" onClick={onRemove}>×</button> : null}
      <span className={`ck${t.feito ? " dn" : ""}`} role="checkbox" aria-checked={t.feito} tabIndex={0} title={t.feito ? "Reabrir" : "Marcar como feita"} onClick={onToggle} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onToggle(); } }} />
    </div>
  );
}

const blank = (day?: string) => ({ titulo: "", cliente: "", dia: day ?? "", hora: "", tipo: "tarefa" as Task["tipo"] });

export default function TasksModal({
  open, onClose, tab, setTab, tasks, today, defaultDay, clientes, onToggle, onCreate, onUpdate, onRemove,
}: {
  open: boolean;
  onClose: () => void;
  tab: TaskTab;
  setTab: (t: TaskTab) => void;
  tasks: V2Record<Task>[];
  today: Date;
  /** Dia sugerido ao criar (o dia selecionado na faixa da semana). */
  defaultDay: string;
  clientes: string[];
  onToggle: (rec: V2Record<Task>) => void;
  onCreate: (t: Task) => Promise<unknown>;
  onUpdate: (id: string, t: Task) => Promise<unknown>;
  onRemove: (id: string) => Promise<unknown>;
}) {
  const [f, setF] = useState(blank(defaultDay));
  const [editId, setEditId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  // Ao abrir em "criar", começa com o formulário limpo no dia sugerido.
  useEffect(() => {
    if (open && tab === "nova" && !editId) setF(blank(defaultDay || ymd(today)));
    if (!open) { setEditId(null); setErr(""); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, tab]);

  const groups = useMemo(() => {
    const g = { atr: [] as V2Record<Task>[], hoje: [] as V2Record<Task>[], vir: [] as V2Record<Task>[], feita: [] as V2Record<Task>[] };
    for (const r of tasks) g[taskBucket(r.data, today)].push(r);
    const byWhen = (a: V2Record<Task>, b: V2Record<Task>) => (a.data.quando ?? "9").localeCompare(b.data.quando ?? "9");
    g.atr.sort(byWhen); g.hoje.sort(byWhen); g.vir.sort(byWhen);
    g.feita.sort((a, b) => (b.data.feitoEm ?? "").localeCompare(a.data.feitoEm ?? ""));
    return g;
  }, [tasks, today]);

  const list = tab === "atr" ? groups.atr : tab === "hoje" ? groups.hoje : tab === "vir" ? groups.vir : [...groups.atr, ...groups.hoje, ...groups.vir, ...groups.feita.slice(0, 15)];

  function edit(rec: V2Record<Task>) {
    const t = rec.data;
    setEditId(rec.id);
    setF({ titulo: t.titulo, cliente: t.cliente ?? "", dia: t.quando ? t.quando.slice(0, 10) : "", hora: t.quando && t.quando.length > 10 ? (() => { const d = parseDate(t.quando); return d ? `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}` : ""; })() : "", tipo: t.tipo });
    setErr("");
    setTab("nova");
  }

  async function save() {
    const titulo = f.titulo.trim();
    if (!titulo) { setErr("Escreva o que precisa ser feito."); return; }
    if (f.hora && !f.dia) { setErr("Escolha o dia para usar um horário."); return; }
    setBusy(true);
    setErr("");
    const quando = f.dia ? (f.hora ? `${f.dia}T${f.hora}` : f.dia) : undefined;
    try {
      if (editId) {
        const old = tasks.find((r) => r.id === editId)?.data;
        await onUpdate(editId, { ...(old ?? { feito: false }), titulo, cliente: f.cliente.trim() || undefined, quando, tipo: f.tipo });
      } else {
        await onCreate({ titulo, cliente: f.cliente.trim() || undefined, quando, tipo: f.tipo, feito: false });
      }
      setEditId(null);
      setF(blank(defaultDay));
      setTab("todas");
    } catch {
      setErr("Não foi possível salvar. Tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  const tabs: { id: TaskTab; label: string }[] = [
    { id: "todas", label: "Todas" },
    { id: "atr", label: `Atrasadas · ${groups.atr.length}` },
    { id: "hoje", label: `Hoje · ${groups.hoje.length}` },
    { id: "vir", label: `Por vir · ${groups.vir.length}` },
    { id: "nova", label: editId ? "Editar tarefa" : "+ Criar tarefa" },
  ];

  return (
    <Modal open={open} onClose={onClose} title="Tarefas" sub="Tudo o que você e a equipe precisam fazer, no mesmo lugar.">
      <div className="sg" style={{ flexWrap: "wrap" }}>
        {tabs.map((t) => (
          <span key={t.id} className={tab === t.id ? "on" : ""} role="button" tabIndex={0} onClick={() => { if (t.id !== "nova") setEditId(null); else if (!editId) setF(blank(defaultDay || ymd(today))); setTab(t.id); }}>{t.label}</span>
        ))}
      </div>

      {tab !== "nova" ? (
        <div style={{ marginTop: 10 }}>
          {list.length === 0 ? (
            <div className="ini-empty" style={{ marginTop: 4 }}>
              <b>{tab === "todas" ? "Nenhuma tarefa criada ainda" : tab === "atr" ? "Nada atrasado" : tab === "hoje" ? "Nada para hoje" : "Nada marcado para os próximos dias"}</b>
              <span className="ini-link" onClick={() => { setEditId(null); setF(blank(defaultDay || ymd(today))); setTab("nova"); }}>+ Criar tarefa</span>
            </div>
          ) : (
            list.map((r) => <TaskRow key={r.id} rec={r} today={today} onToggle={() => onToggle(r)} onEdit={() => edit(r)} onRemove={() => { void onRemove(r.id); }} />)
          )}
        </div>
      ) : (
        <div>
          <label className="fd" htmlFor="tk-titulo">O que precisa ser feito</label>
          <input id="tk-titulo" className="in" value={f.titulo} maxLength={140} autoFocus placeholder="Ex.: Enviar relatório mensal" onChange={(e) => setF({ ...f, titulo: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter") void save(); }} />
          <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr 1fr", gap: 10 }}>
            <div>
              <label className="fd" htmlFor="tk-cli">Cliente (opcional)</label>
              <input id="tk-cli" className="in" list="tk-clientes" value={f.cliente} maxLength={80} placeholder="Nome do cliente" onChange={(e) => setF({ ...f, cliente: e.target.value })} />
              <datalist id="tk-clientes">{clientes.map((c) => <option key={c} value={c} />)}</datalist>
            </div>
            <div>
              <label className="fd" htmlFor="tk-dia">Dia</label>
              <input id="tk-dia" className="in" type="date" value={f.dia} onChange={(e) => setF({ ...f, dia: e.target.value })} />
            </div>
            <div>
              <label className="fd" htmlFor="tk-hora">Horário</label>
              <input id="tk-hora" className="in" type="time" value={f.hora} onChange={(e) => setF({ ...f, hora: e.target.value })} />
            </div>
          </div>
          <label className="fd" htmlFor="tk-tipo">Tipo</label>
          <select id="tk-tipo" className="in" value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value as Task["tipo"] })}>
            {TIPOS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
          <p className="ini-msg" style={{ margin: "10px 0 0" }}>Tarefas atrasadas aparecem no sino de notificações.</p>
          {err ? <p className="ini-msg" style={{ color: "#e11d48", margin: "6px 0 0" }}>{err}</p> : null}
          <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
            <button className="bd" style={{ background: "var(--acc)" }} disabled={busy} onClick={() => void save()}>{busy ? "Salvando…" : editId ? "Salvar tarefa" : "Criar tarefa"}</button>
            {editId ? <button className="bd" style={{ background: "var(--sub)", color: "var(--ink)" }} onClick={() => { setEditId(null); setTab("todas"); }}>Cancelar</button> : null}
          </div>
        </div>
      )}
    </Modal>
  );
}
