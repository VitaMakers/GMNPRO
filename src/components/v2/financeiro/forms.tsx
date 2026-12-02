"use client";

import { useEffect, useId, useState, type ReactNode } from "react";
import { Modal } from "../ui";
import { moneyInput, parseMoney, val, type Cfg, type Pag, type PagRow, type Rec, type RecRow } from "./calc";

export const REC_CATS = ["Receita recorrente", "Serviço avulso", "Outros"];
export const PAG_CATS = ["Pessoal", "Software", "Serviços", "Impostos", "Marketing", "Outros"];

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label style={{ display: "block", minWidth: 0 }}>
      <span className="fd">{label}</span>
      {children}
    </label>
  );
}
function Suggest({ id, options }: { id: string; options: string[] }) {
  return <datalist id={id}>{options.map((o) => <option key={o} value={o} />)}</datalist>;
}
function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <span className={`sw${on ? "" : " off"}`} role="switch" aria-checked={on} aria-label={label} tabIndex={0} onClick={() => onChange(!on)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onChange(!on); } }} />;
}
function Footer({ onCancel, onDelete, saving, label, deleteHint }: { onCancel: () => void; onDelete?: () => void; saving: boolean; label: string; deleteHint?: string }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <div style={{ display: "flex", gap: 6, justifyContent: "flex-end", alignItems: "center", marginTop: 14, flexWrap: "wrap" }}>
      {onDelete ? (
        confirm ? (
          <span style={{ marginRight: "auto", display: "flex", gap: 6, alignItems: "center", fontSize: 12 }}>
            <span style={{ color: "#be123c" }}>{deleteHint ?? "Excluir de vez?"}</span>
            <button type="button" className="bd" style={{ background: "#be123c", fontSize: 12 }} disabled={saving} onClick={onDelete}>Sim, excluir</button>
            <button type="button" className="bd" style={{ background: "var(--track)", color: "var(--ink)", fontSize: 12 }} onClick={() => setConfirm(false)}>Não</button>
          </span>
        ) : (
          <button type="button" className="bd" style={{ marginRight: "auto", background: "transparent", color: "#be123c", fontSize: 12, paddingLeft: 0 }} onClick={() => setConfirm(true)}>Excluir</button>
        )
      ) : null}
      <button type="button" className="bd" style={{ background: "var(--track)", color: "var(--ink)", fontSize: 12 }} onClick={onCancel}>Cancelar</button>
      <button type="submit" className="bd" style={{ background: "var(--acc)", opacity: saving ? 0.6 : 1 }} disabled={saving}>{saving ? "Salvando…" : label}</button>
    </div>
  );
}

/* ───────────── conta a receber ───────────── */
export function RecModal({ open, onClose, row, today, clientes, onSave, onDelete }: {
  open: boolean; onClose: () => void; row: RecRow | null; today: string; clientes: string[];
  onSave: (data: Rec, row: RecRow | null) => Promise<void>; onDelete: (row: RecRow) => Promise<void>;
}) {
  const uid = useId();
  const [cliente, setCliente] = useState("");
  const [descricao, setDescricao] = useState("");
  const [categoria, setCategoria] = useState(REC_CATS[0]);
  const [valor, setValor] = useState("");
  const [venc, setVenc] = useState(today);
  const [rep, setRep] = useState(true);
  const [pago, setPago] = useState(false);
  const [pagoEm, setPagoEm] = useState(today);
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const d = row?.data;
    setCliente(d?.cliente ?? "");
    setDescricao(d?.descricao ?? "Mensalidade");
    setCategoria(d?.categoria ?? REC_CATS[0]);
    setValor(d ? moneyInput(d.valor) : "");
    setVenc(d?.vencimento ?? today);
    setRep(d ? d.recorrente : true);
    setPago(d?.status === "pago");
    setPagoEm(d?.pagoEm ?? today);
    setErr("");
    setSaving(false);
  }, [open, row, today]);

  const cats = REC_CATS.includes(categoria) ? REC_CATS : [...REC_CATS, categoria];
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = parseMoney(valor);
    if (!cliente.trim()) return setErr("Informe o cliente.");
    if (v <= 0) return setErr("Informe um valor maior que zero.");
    if (!venc) return setErr("Informe o vencimento.");
    setSaving(true);
    try {
      await onSave({ ...(row?.data ?? {}), cliente: cliente.trim(), descricao: descricao.trim() || (rep ? "Mensalidade" : "Serviço avulso"), categoria, valor: v, vencimento: venc, recorrente: rep, status: pago ? "pago" : "em aberto", pagoEm: pago ? pagoEm || today : undefined }, row);
      onClose();
    } catch {
      setErr("Não foi possível salvar. Tente de novo.");
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={row ? "Editar conta a receber" : "Nova conta a receber"} sub="Mensalidade de um cliente ou um serviço avulso.">
      <form onSubmit={submit}>
        <Field label="Cliente">
          <input className="in" list={`${uid}c`} value={cliente} onChange={(e) => setCliente(e.target.value)} placeholder="Nome do cliente" autoFocus={!row} />
        </Field>
        <Suggest id={`${uid}c`} options={clientes} />
        <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: 10 }}>
          <Field label="Serviço">
            <input className="in" value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="Ex.: Gestão do perfil no Google" />
          </Field>
          <Field label="Categoria">
            <select className="in" value={categoria} onChange={(e) => setCategoria(e.target.value)}>{cats.map((c) => <option key={c}>{c}</option>)}</select>
          </Field>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
          <Field label={rep ? "Valor mensal (R$)" : "Valor (R$)"}>
            <input className="in" inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="0,00" />
          </Field>
          <Field label="Vencimento">
            <input className="in" type="date" value={venc} onChange={(e) => setVenc(e.target.value)} />
          </Field>
          <Field label="Repetir">
            <select className="in" value={rep ? "s" : "n"} onChange={(e) => { const r = e.target.value === "s"; setRep(r); if (!row) { setCategoria(r ? REC_CATS[0] : REC_CATS[1]); if (descricao === "Mensalidade" && !r) setDescricao(""); } }}>
              <option value="s">Todo mês</option>
              <option value="n">Não repete</option>
            </select>
          </Field>
        </div>
        <div className="tg" style={{ fontSize: 12.5, marginTop: 10 }}>
          <span>Já foi recebida<small>{rep ? "Ao marcar como paga, a mensalidade do mês seguinte é lançada sozinha." : "Entra em Movimentações na data do pagamento."}</small></span>
          <span style={{ display: "flex", gap: 8, alignItems: "center" }}>
            {pago ? <input className="in" type="date" value={pagoEm} max={today} onChange={(e) => setPagoEm(e.target.value)} style={{ margin: 0, width: 150, minHeight: 0, padding: "6px 10px" }} aria-label="Data do pagamento" /> : null}
            <Switch on={pago} onChange={setPago} label="Já foi recebida" />
          </span>
        </div>
        {err ? <div className="err">{err}</div> : null}
        <Footer onCancel={onClose} onDelete={row ? async () => { setSaving(true); await onDelete(row); onClose(); } : undefined} saving={saving} label={row ? "Salvar" : "Salvar conta"} deleteHint={row?.data.recorrente && row.data.status !== "pago" ? "Excluir encerra esta mensalidade." : undefined} />
      </form>
    </Modal>
  );
}

/* ───────────── conta a pagar ───────────── */
export function PagModal({ open, onClose, row, today, fornecedores, clientes, categorias, onSave, onDelete }: {
  open: boolean; onClose: () => void; row: PagRow | null; today: string; fornecedores: string[]; clientes: string[]; categorias: string[];
  onSave: (data: Pag, row: PagRow | null) => Promise<void>; onDelete: (row: PagRow) => Promise<void>;
}) {
  const uid = useId();
  const [descricao, setDescricao] = useState("");
  const [fornecedor, setFornecedor] = useState("");
  const [categoria, setCategoria] = useState(PAG_CATS[0]);
  const [valor, setValor] = useState("");
  const [venc, setVenc] = useState(today);
  const [tipo, setTipo] = useState<"fixa" | "variavel">("fixa");
  const [rep, setRep] = useState(false);
  const [cliente, setCliente] = useState("");
  const [pago, setPago] = useState(false);
  const [pagoEm, setPagoEm] = useState(today);
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const d = row?.data;
    setDescricao(d?.descricao ?? "");
    setFornecedor(d?.fornecedor ?? "");
    setCategoria(d?.categoria ?? PAG_CATS[0]);
    setValor(d ? moneyInput(d.valor) : "");
    setVenc(d?.vencimento ?? today);
    setTipo(d?.tipo ?? "fixa");
    setRep(d ? d.recorrente : false);
    setCliente(d?.cliente ?? "");
    setPago(d?.status === "pago");
    setPagoEm(d?.pagoEm ?? today);
    setErr("");
    setSaving(false);
  }, [open, row, today]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = parseMoney(valor);
    if (!descricao.trim()) return setErr("Descreva a despesa.");
    if (v <= 0) return setErr("Informe um valor maior que zero.");
    if (!venc) return setErr("Informe o vencimento.");
    setSaving(true);
    try {
      await onSave({ ...(row?.data ?? {}), descricao: descricao.trim(), fornecedor: fornecedor.trim() || undefined, categoria: categoria.trim() || "Outros", valor: v, vencimento: venc, tipo, recorrente: rep, cliente: cliente.trim() || undefined, status: pago ? "pago" : "em aberto", pagoEm: pago ? pagoEm || today : undefined }, row);
      onClose();
    } catch {
      setErr("Não foi possível salvar. Tente de novo.");
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={row ? "Editar conta a pagar" : "Nova conta a pagar"} sub="Lance a despesa para ela entrar no fluxo de caixa e no DRE.">
      <form onSubmit={submit}>
        <Field label="Descrição">
          <input className="in" value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="Ex.: Anúncios da agência" autoFocus={!row} />
        </Field>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <Field label="Fornecedor">
            <input className="in" list={`${uid}f`} value={fornecedor} onChange={(e) => setFornecedor(e.target.value)} placeholder="Quem recebe" />
          </Field>
          <Field label="Categoria">
            <input className="in" list={`${uid}k`} value={categoria} onChange={(e) => setCategoria(e.target.value)} placeholder="Ex.: Marketing" />
          </Field>
        </div>
        <Suggest id={`${uid}f`} options={fornecedores} />
        <Suggest id={`${uid}k`} options={[...new Set([...PAG_CATS, ...categorias])]} />
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
          <Field label="Valor (R$)">
            <input className="in" inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="0,00" />
          </Field>
          <Field label="Vencimento">
            <input className="in" type="date" value={venc} onChange={(e) => setVenc(e.target.value)} />
          </Field>
          <Field label="Tipo">
            <select className="in" value={tipo} onChange={(e) => setTipo(e.target.value === "variavel" ? "variavel" : "fixa")}>
              <option value="fixa">Fixa</option>
              <option value="variavel">Variável</option>
            </select>
          </Field>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <Field label="Repetir">
            <select className="in" value={rep ? "s" : "n"} onChange={(e) => setRep(e.target.value === "s")}>
              <option value="n">Não repete</option>
              <option value="s">Todo mês</option>
            </select>
          </Field>
          <Field label="Vincular a um cliente (opcional)">
            <input className="in" list={`${uid}c`} value={cliente} onChange={(e) => setCliente(e.target.value)} placeholder="Entra no lucro por cliente" />
          </Field>
        </div>
        <Suggest id={`${uid}c`} options={clientes} />
        <div className="tg" style={{ fontSize: 12.5, marginTop: 10 }}>
          <span>Já foi paga{rep ? <small>Ao marcar como paga, a do mês seguinte é lançada sozinha.</small> : null}</span>
          <span style={{ display: "flex", gap: 8, alignItems: "center" }}>
            {pago ? <input className="in" type="date" value={pagoEm} max={today} onChange={(e) => setPagoEm(e.target.value)} style={{ margin: 0, width: 150, minHeight: 0, padding: "6px 10px" }} aria-label="Data do pagamento" /> : null}
            <Switch on={pago} onChange={setPago} label="Já foi paga" />
          </span>
        </div>
        {err ? <div className="err">{err}</div> : null}
        <Footer onCancel={onClose} onDelete={row ? async () => { setSaving(true); await onDelete(row); onClose(); } : undefined} saving={saving} label="Salvar" deleteHint={row?.data.recorrente && row.data.status !== "pago" ? "Excluir encerra esta despesa recorrente." : undefined} />
      </form>
    </Modal>
  );
}

/* ───────────── meta, impostos e saldo inicial ───────────── */
export interface CfgDraft { meta: string; imposto: string; saldo: string }
export const draftOf = (c: Cfg): CfgDraft => ({ meta: moneyInput(val(c.metaMensal)), imposto: val(c.impostoPct) ? String(val(c.impostoPct)).replace(".", ",") : "", saldo: moneyInput(val(c.saldoInicial)) });
export const cfgOf = (d: CfgDraft, base: Cfg): Cfg => ({ ...base, metaMensal: Math.max(0, parseMoney(d.meta)), impostoPct: Math.max(0, Math.min(100, parseMoney(d.imposto))), saldoInicial: parseMoney(d.saldo) });

export function CfgModal({ open, onClose, cfg, onSave }: { open: boolean; onClose: () => void; cfg: Cfg; onSave: (c: Cfg) => Promise<void> }) {
  const [d, setD] = useState<CfgDraft>(draftOf(cfg));
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (open) { setD(draftOf(cfg)); setSaving(false); } }, [open, cfg]);
  const inp = { margin: 0, width: 140, textAlign: "right" as const };
  return (
    <Modal open={open} onClose={onClose} title="Meta e impostos" sub="Estes números alimentam a Visão geral, o DRE e o cartão de faturamento do Início.">
      <form onSubmit={async (e) => { e.preventDefault(); setSaving(true); try { await onSave(cfgOf(d, cfg)); onClose(); } catch { setSaving(false); } }}>
        <div className="tg"><span>Meta mensal de faturamento<small>Quanto você quer faturar por mês, em reais</small></span><input className="in" style={inp} inputMode="decimal" value={d.meta} onChange={(e) => setD({ ...d, meta: e.target.value })} placeholder="0" aria-label="Meta mensal" /></div>
        <div className="tg"><span>Impostos sobre a receita (%)<small>Ex.: 6 para Simples Nacional. Entra no DRE</small></span><input className="in" style={inp} inputMode="decimal" value={d.imposto} onChange={(e) => setD({ ...d, imposto: e.target.value })} placeholder="0" aria-label="Percentual de impostos" /></div>
        <div className="tg"><span>Saldo inicial do caixa<small>Quanto havia em conta antes do primeiro lançamento</small></span><input className="in" style={inp} inputMode="decimal" value={d.saldo} onChange={(e) => setD({ ...d, saldo: e.target.value })} placeholder="0" aria-label="Saldo inicial" /></div>
        <Footer onCancel={onClose} saving={saving} label="Salvar" />
      </form>
    </Modal>
  );
}
