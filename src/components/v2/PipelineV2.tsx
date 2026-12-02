"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import Link from "next/link";
import { PageHead, Seg, brl, initialsOf } from "@/components/v2/ui";
import { useV2Records, v2Create, v2List, type V2Record } from "@/lib/v2store";
import { DEFAULT_STAGES, type Deal, type FinReceber, type Lead, type PipelineStage, type PipelineStagesData } from "@/lib/v2types";
import DealModal, { type DealModalState } from "./pipeline/DealModal";
import StageModal from "./pipeline/StageModal";
import LeadsTab, { LeadModal, leadsQuentes, type LeadModalState } from "./pipeline/LeadsTab";
import { NotaLinha, STAGE_COLORS, diaMes, hojeIso } from "./pipeline/shared";

type Tab = "k" | "l";
const VISIVEIS = 8; // cartões por coluna antes do "+ N negócios"

export interface PipelineV2Props {
  /** `/pipeline?novo=1` → abre o modal de negócio novo (com os campos já preenchidos, se vierem). */
  initialNew?: boolean;
  /** `/pipeline?deal=<id>` → abre esse negócio. */
  initialDealId?: string;
  initialTab?: Tab;
  prefill?: Partial<Deal>;
}

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export default function PipelineV2({ initialNew, initialDealId, initialTab, prefill }: PipelineV2Props) {
  const dealsQ = useV2Records<Deal>("deal");
  const leadsQ = useV2Records<Lead>("lead");
  const stagesQ = useV2Records<PipelineStagesData>("pipeline_stages");

  const [tab, setTab] = useState<Tab>(initialTab ?? "k");
  const [busca, setBusca] = useState("");
  const [resp, setResp] = useState("");
  const [dealModal, setDealModal] = useState<DealModalState | null>(null);
  const [leadModal, setLeadModal] = useState<LeadModalState | null>(null);
  const [stageModal, setStageModal] = useState<{ stage: PipelineStage; novo: boolean } | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [sureDeal, setSureDeal] = useState<string | null>(null);
  const [stageMsg, setStageMsg] = useState<string | null>(null);
  const [abertas, setAbertas] = useState<Record<string, boolean>>({});
  const [flash, setFlash] = useState<{ texto: string; href?: string; link?: string } | null>(null);
  const [destaque, setDestaque] = useState<string | null>(null);
  const [convBusy, setConvBusy] = useState<string | null>(null);
  /** alterações ainda não confirmadas pelo banco (deixa o arrastar instantâneo) */
  const [local, setLocal] = useState<Record<string, Deal>>({});
  const [localStages, setLocalStages] = useState<PipelineStage[] | null>(null);
  const lancando = useRef(new Set<string>());

  useEffect(() => { setLocal({}); }, [dealsQ.rows]);
  useEffect(() => { setLocalStages(null); }, [stagesQ.rows]);
  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 9000);
    return () => clearTimeout(t);
  }, [flash]);
  useEffect(() => {
    if (!destaque) return;
    const el = document.querySelector(`[data-deal="${destaque}"]`);
    if (el && "scrollIntoView" in el) el.scrollIntoView({ block: "center", inline: "center", behavior: "smooth" });
    const t = setTimeout(() => setDestaque(null), 4000);
    return () => clearTimeout(t);
  }, [destaque]);

  /* ---------- etapas ---------- */
  const stagesRec = stagesQ.rows[0];
  const stages = useMemo<PipelineStage[]>(() => {
    if (localStages) return localStages;
    const s = stagesRec?.data?.stages;
    return Array.isArray(s) && s.length ? s : DEFAULT_STAGES;
  }, [stagesRec, localStages]);
  const saveStages = useCallback(async (next: PipelineStage[]) => {
    setLocalStages(next);
    if (stagesRec) await stagesQ.update(stagesRec.id, { stages: next });
    else await stagesQ.create({ stages: next });
  }, [stagesRec, stagesQ]);

  const stageOf = useCallback((id: string) => stages.find((s) => s.id === id) ?? stages[0], [stages]);
  const primeiraAberta = stages.find((s) => !s.tipo) ?? stages[0];

  /* ---------- negócios ---------- */
  const deals = useMemo<V2Record<Deal>[]>(() => dealsQ.rows.map((r) => (local[r.id] ? { ...r, data: local[r.id] } : r)), [dealsQ.rows, local]);
  const porEtapa = useCallback((list: V2Record<Deal>[], stageId: string) =>
    list.filter((r) => stageOf(r.data.etapa).id === stageId)
      .sort((a, b) => (a.data.ordem ?? 0) - (b.data.ordem ?? 0) || b.created_at.localeCompare(a.created_at)), [stageOf]);
  const topo = useCallback((stageId: string, semId?: string) => {
    const o = deals.filter((r) => r.id !== semId && stageOf(r.data.etapa).id === stageId).map((r) => r.data.ordem ?? 0);
    return (o.length ? Math.min(...o) : 0) - 1;
  }, [deals, stageOf]);

  const responsaveis = useMemo(() => {
    const s = new Set<string>();
    deals.forEach((r) => { if (r.data.responsavel) s.add(r.data.responsavel); });
    leadsQ.rows.forEach((r) => { if (r.data.responsavel) s.add(r.data.responsavel); });
    return [...s].sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [deals, leadsQ.rows]);
  useEffect(() => { if (resp && !responsaveis.includes(resp)) setResp(""); }, [resp, responsaveis]);

  const q = norm(busca.trim());
  const filtrando = !!q || !!resp;
  const dealsVis = useMemo(() => deals.filter((r) => {
    const d = r.data;
    if (resp && d.responsavel !== resp) return false;
    return !q || norm(`${d.empresa} ${d.contato ?? ""} ${d.servico} ${d.email ?? ""} ${d.telefone ?? ""}`).includes(q);
  }), [deals, q, resp]);
  const leadsVis = useMemo(() => leadsQ.rows.filter((r) => {
    const l = r.data;
    if (resp && l.responsavel !== resp) return false;
    return !q || norm(`${l.nome} ${l.empresa} ${l.email ?? ""} ${l.telefone ?? ""} ${l.origem}`).includes(q);
  }), [leadsQ.rows, q, resp]);

  /* totais do cabeçalho: sempre sobre tudo, sem filtro */
  const tot = useMemo(() => {
    let n = 0, jogo = 0, prev = 0;
    deals.forEach((r) => {
      const s = stageOf(r.data.etapa);
      if (s.tipo) return;
      n += 1; jogo += r.data.valor || 0; prev += ((r.data.valor || 0) * s.prob) / 100;
    });
    return { n, jogo, prev: Math.round(prev) };
  }, [deals, stageOf]);
  const leadsAtivos = leadsQ.rows.filter((r) => r.data.status !== "v" && r.data.status !== "d");

  /** Regra de ligação: negócio que ENTRA em "Ganho" gera a mensalidade em A receber (uma vez só). */
  const lancarReceber = useCallback(async (dealId: string, d: Deal) => {
    if (lancando.current.has(dealId)) return;
    lancando.current.add(dealId);
    try {
      const { rows } = await v2List<FinReceber>("fin_receber");
      if (rows.some((r) => r.data.dealId === dealId)) {
        setFlash({ texto: `${d.empresa} está em Ganho. A mensalidade deste negócio já estava em A receber.`, href: "/financeiro", link: "Ver no Financeiro" });
        return;
      }
      await v2Create<FinReceber>("fin_receber", {
        cliente: d.empresa,
        descricao: "Mensalidade",
        categoria: "Receita recorrente",
        valor: d.valor || 0,
        vencimento: d.fechamento || hojeIso(),
        recorrente: true,
        status: "em aberto",
        dealId,
      });
      setFlash({ texto: `Negócio ganho! A mensalidade de ${brl(d.valor || 0)} de ${d.empresa} foi lançada em A receber.`, href: "/financeiro", link: "Ver no Financeiro" });
    } catch {
      setFlash({ texto: `${d.empresa} foi para Ganho, mas não consegui lançar a mensalidade no Financeiro. Lance por lá.`, href: "/financeiro", link: "Abrir Financeiro" });
    } finally {
      lancando.current.delete(dealId);
    }
  }, []);

  const moveDeal = useCallback(async (id: string, to: string) => {
    const r = deals.find((x) => x.id === id);
    if (!r) return;
    const de = stageOf(r.data.etapa);
    const para = stageOf(to);
    if (de.id === para.id) return;
    const data: Deal = { ...r.data, etapa: para.id, ordem: topo(para.id, id) };
    if (para.tipo && !data.fechamento) data.fechamento = hojeIso();
    setLocal((m) => ({ ...m, [id]: data }));
    await dealsQ.update(id, data);
    if (para.tipo === "ganho") await lancarReceber(id, data);
  }, [deals, stageOf, topo, dealsQ, lancarReceber]);

  const saveDeal = useCallback(async (id: string | null, d: Deal) => {
    const para = stageOf(d.etapa);
    if (id === null) {
      const data: Deal = { ...d, etapa: para.id, ordem: topo(para.id) };
      if (para.tipo && !data.fechamento) data.fechamento = hojeIso();
      const rec = await dealsQ.create(data);
      setDealModal(null);
      setTab("k");
      setDestaque(rec.id);
      if (para.tipo === "ganho") await lancarReceber(rec.id, data);
      return;
    }
    const antes = deals.find((x) => x.id === id);
    const mudou = !antes || stageOf(antes.data.etapa).id !== para.id;
    const data: Deal = { ...d, etapa: para.id, ordem: mudou ? topo(para.id, id) : d.ordem };
    if (mudou && para.tipo && !data.fechamento) data.fechamento = hojeIso();
    setLocal((m) => ({ ...m, [id]: data }));
    await dealsQ.update(id, data);
    setDealModal(null);
    if (mudou && para.tipo === "ganho") await lancarReceber(id, data);
  }, [stageOf, topo, dealsQ, deals, lancarReceber]);

  const deleteDeal = useCallback(async (id: string) => {
    await dealsQ.remove(id);
    setSureDeal(null);
    setDealModal(null);
  }, [dealsQ]);

  const openDeal = useCallback((id: string) => {
    const r = deals.find((x) => x.id === id);
    if (r) setDealModal({ id: r.id, base: r.data });
    else setFlash({ texto: "Este negócio não existe mais no Pipeline." });
  }, [deals]);
  const novoDeal = useCallback((base?: Partial<Deal>) => setDealModal({ id: null, base: { etapa: primeiraAberta.id, ...base } }), [primeiraAberta]);

  /* ---------- ?novo=1 e ?deal=<id> ---------- */
  const feito = useRef(false);
  useEffect(() => {
    if (feito.current || dealsQ.loading || stagesQ.loading) return;
    feito.current = true;
    if (initialDealId) openDeal(initialDealId);
    else if (initialNew) novoDeal(prefill);
    if ((initialDealId || initialNew) && typeof window !== "undefined") window.history.replaceState(null, "", window.location.pathname);
  }, [dealsQ.loading, stagesQ.loading, initialDealId, initialNew, prefill, openDeal, novoDeal]);

  /* ---------- etapas: criar, renomear, excluir ---------- */
  const novaEtapa = () => {
    const abertasS = stages.filter((s) => !s.tipo);
    const ult = abertasS[abertasS.length - 1];
    const prob = ult ? Math.min(95, Math.round((ult.prob + (100 - ult.prob) / 2) / 5) * 5) : 50;
    const cor = STAGE_COLORS.find((c) => !stages.some((s) => s.cor.toLowerCase() === c)) ?? "#2563eb";
    setStageModal({ novo: true, stage: { id: `e-${Date.now().toString(36)}`, nome: "", prob, cor } });
  };
  const saveStage = async (st: PipelineStage, novo: boolean) => {
    if (novo) {
      const at = stages.findIndex((s) => s.tipo);
      const next = [...stages];
      next.splice(at < 0 ? next.length : at, 0, st);
      await saveStages(next);
    } else {
      await saveStages(stages.map((s) => (s.id === st.id ? { ...s, nome: st.nome, prob: st.prob, cor: st.cor } : s)));
    }
    setStageModal(null);
  };
  const renameStage = (id: string, nome: string) => {
    const s = stages.find((x) => x.id === id);
    if (!s || !nome || nome === s.nome) return;
    void saveStages(stages.map((x) => (x.id === id ? { ...x, nome } : x)));
  };
  const deleteStage = async (id: string) => {
    const s = stages.find((x) => x.id === id);
    if (!s || s.tipo) return;
    if (deals.some((r) => stageOf(r.data.etapa).id === id)) { setStageMsg(id); return; }
    if (stages.filter((x) => !x.tipo).length <= 1) { setStageMsg(id); return; }
    await saveStages(stages.filter((x) => x.id !== id));
    setStageModal(null);
  };

  /* ---------- leads ---------- */
  const saveLead = async (id: string | null, data: Lead) => {
    if (id === null) await leadsQ.create(data);
    else await leadsQ.update(id, data);
    setLeadModal(null);
  };
  const deleteLead = async (id: string) => { await leadsQ.remove(id); setLeadModal(null); };
  const convertLead = async (r: V2Record<Lead>) => {
    if (convBusy) return;
    setConvBusy(r.id);
    try {
      const l = r.data;
      const alvo = stages.find((s) => s.id === "qualificado" && !s.tipo) ?? primeiraAberta;
      const deal: Deal = {
        empresa: l.empresa || l.nome,
        contato: l.nome && l.nome !== l.empresa ? l.nome : undefined,
        telefone: l.telefone,
        email: l.email,
        servico: "Gestão do perfil",
        valor: l.valor || 0,
        etapa: alvo.id,
        responsavel: l.responsavel,
        duracao: "12 meses",
        origem: l.origem || "Outro",
        nota: l.nota ?? null,
        notaFonte: l.nota != null ? (l.origem === "Prospecção" || l.origem === "Pré-análise" ? l.origem : "Lead") : undefined,
        placeId: l.placeId,
        ordem: topo(alvo.id),
      };
      const rec = await dealsQ.create(deal);
      await leadsQ.update(r.id, { ...l, status: "v", dealId: rec.id });
      setFlash({ texto: `${deal.empresa} virou negócio na etapa ${alvo.nome}.` });
      setTab("k");
      setDestaque(rec.id);
    } catch {
      setFlash({ texto: "Não foi possível criar o negócio agora. Tente de novo." });
    } finally {
      setConvBusy(null);
    }
  };

  /* ---------- quadro ---------- */
  const abertasStages = stages.filter((s) => !s.tipo);
  const soma = (id: string) => porEtapa(dealsVis, id).reduce((a, r) => a + (r.data.valor || 0), 0);
  const totalAberto = abertasStages.reduce((a, s) => a + soma(s.id), 0);
  const loading = dealsQ.loading || stagesQ.loading;
  const persisted = dealsQ.persisted && leadsQ.persisted && stagesQ.persisted;
  const vazio = !loading && deals.length === 0;

  const onDrop = (e: DragEvent, stageId: string) => {
    e.preventDefault();
    const id = dragId || e.dataTransfer.getData("text/plain");
    setOver(null);
    setDragId(null);
    if (id) void moveDeal(id, stageId);
  };

  const sub = tab === "k"
    ? (loading ? "Carregando…" : `${tot.n} ${tot.n === 1 ? "negócio aberto" : "negócios abertos"} · ${brl(tot.jogo)} por mês em jogo · ${brl(tot.prev)} de previsão ponderada`)
    : (leadsQ.loading ? "Carregando…" : `${leadsAtivos.length} ${leadsAtivos.length === 1 ? "lead" : "leads"} · ${leadsQuentes(leadsQ.rows)} ${leadsQuentes(leadsQ.rows) === 1 ? "quente" : "quentes"} · ${brl(leadsAtivos.reduce((a, r) => a + (r.data.valor || 0), 0))} por mês de valor potencial`);

  return (
    <div>
      <PageHead title="Pipeline" sub={sub}>
        <label className="search" style={{ width: 190, padding: "9px 14px" }}>
          <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar negócio ou lead" aria-label="Buscar negócio ou lead" style={{ border: 0, background: "transparent", outline: 0, font: "inherit", color: "var(--ink)", width: "100%", minWidth: 0 }} />
        </label>
        {responsaveis.length > 0 ? (
          <select className="dd" value={resp} onChange={(e) => setResp(e.target.value)} aria-label="Filtrar por responsável" style={{ padding: "9px 14px", border: 0, font: "inherit", fontSize: 12, color: "var(--ink)", outline: 0, maxWidth: 170 }}>
            <option value="">Toda a equipe</option>
            {responsaveis.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        ) : null}
        <button type="button" className="bd" onClick={() => (tab === "k" ? novoDeal() : setLeadModal({ id: null, base: {} }))}>{tab === "k" ? "+ Novo negócio" : "+ Adicionar lead"}</button>
      </PageHead>

      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginBottom: 14 }}>
        <Seg<Tab> value={tab} onChange={setTab} options={[{ value: "k", label: "Negócios" }, { value: "l", label: leadsQ.loading ? "Leads" : `Leads · ${leadsAtivos.length}` }]} />
        {!persisted && !loading ? (
          <span className="lab" style={{ fontSize: 11 }} title="Assim que a atualização do banco de dados for aplicada, o Pipeline passa a gravar na sua conta.">
            <i className="lgd" style={{ background: "#d97706", borderRadius: 9 }} />Por enquanto estes dados ficam só neste navegador, até a atualização do banco ser aplicada.
          </span>
        ) : null}
      </div>

      {flash ? (
        <div className="s" role="status" style={{ marginBottom: 14, display: "flex", gap: 10, alignItems: "center", fontSize: 12.5, color: "var(--ink)" }}>
          <i className="lgd" style={{ background: "var(--acc)", borderRadius: 9, flex: "none" }} />
          <div style={{ flex: 1 }}>{flash.texto}</div>
          {flash.href ? <Link href={flash.href} className="btn l" style={{ padding: "6px 12px", fontSize: 11 }}>{flash.link}</Link> : null}
          <span className="pla" role="button" aria-label="Fechar aviso" onClick={() => setFlash(null)}>×</span>
        </div>
      ) : null}

      {tab === "k" ? (
        <div>
          <div className="g" style={{ marginBottom: 14 }}>
            <div className="hd" style={{ gap: 10, flexWrap: "wrap" }}>
              <b style={{ fontSize: 13.5, fontWeight: 500 }}>Pipeline aberto por etapa</b>
              <span style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                <span className="lab" style={{ fontSize: 10.5 }}>Arraste os cartões entre as colunas · clique no cartão para abrir · clique no nome da etapa para renomear</span>
                <button type="button" className="btn l" onClick={novaEtapa} style={{ padding: "6px 12px", fontSize: 11.5, cursor: "pointer", fontFamily: "inherit" }}>+ Nova etapa</button>
              </span>
            </div>
            {vazio ? (
              <div style={{ display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap", marginTop: 14 }}>
                <div style={{ flex: "1 1 320px" }}>
                  <div style={{ fontSize: 15, fontWeight: 500 }}>Seu pipeline está vazio</div>
                  <p className="lab" style={{ fontSize: 12.5, marginTop: 4, maxWidth: 560 }}>Cadastre o primeiro negócio e arraste o cartão pelas etapas até fechar. O que você preencher aqui alimenta propostas, contratos, a previsão de receita e o financeiro — sem digitar de novo.</p>
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <Link href="/prospeccao" className="btn l">Buscar empresas na Prospecção</Link>
                  <button type="button" className="bd" onClick={() => novoDeal()}>+ Criar primeiro negócio</button>
                </div>
              </div>
            ) : (
              <>
                <div style={{ display: "flex", height: 22, borderRadius: 99, overflow: "hidden", margin: "12px 0 8px", fontSize: 10.5, color: "#fff", fontWeight: 600, background: "var(--track)" }}>
                  {totalAberto > 0 ? abertasStages.map((s) => {
                    const p = (soma(s.id) / totalAberto) * 100;
                    return p > 0 ? <i key={s.id} title={`${s.nome}: ${brl(soma(s.id))}`} style={{ width: `${p}%`, background: s.cor, fontStyle: "normal", display: "grid", placeItems: "center", transition: "width .3s", overflow: "hidden" }}>{p >= 7 ? `${Math.round(p)}%` : ""}</i> : null;
                  }) : null}
                </div>
                <div className="lab" style={{ fontSize: 11, display: "flex", gap: 18, flexWrap: "wrap" }}>
                  {abertasStages.map((s) => <span key={s.id}><i className="lgd" style={{ background: s.cor }} />{s.nome} <b style={{ color: "var(--ink)" }}>{brl(soma(s.id))}</b></span>)}
                  {filtrando ? <span>· mostrando só o que bate com o filtro</span> : null}
                </div>
              </>
            )}
          </div>

          <div style={{ display: "flex", gap: 10, alignItems: "flex-start", overflowX: "auto", padding: "2px 2px 8px" }}>
            {stages.map((s) => {
              const won = s.tipo === "ganho", lost = s.tipo === "perdido";
              const cards = porEtapa(dealsVis, s.id);
              const aberta = abertas[s.id] || cards.length <= VISIVEIS;
              const mostrar = aberta ? cards : cards.slice(0, VISIVEIS);
              return (
                <div
                  key={s.id}
                  className={`g plcol${over === s.id ? " ov" : ""}`}
                  onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = "move"; if (over !== s.id) setOver(s.id); }}
                  onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver((o) => (o === s.id ? null : o)); }}
                  onDrop={(e) => onDrop(e, s.id)}
                  style={{ margin: 0, padding: "10px 9px", flex: "1 0 190px", minWidth: 190, ...(won ? { borderColor: "rgba(22,163,74,.55)" } : lost ? { borderColor: "rgba(190,18,60,.35)" } : {}) }}
                >
                  <div className="hd" style={{ padding: "0 3px", gap: 6 }}>
                    <span style={{ fontSize: 12.5, fontWeight: 500, display: "flex", alignItems: "center", minWidth: 0 }}>
                      <i className="lgd" style={{ background: s.cor, borderRadius: 9, flex: "none" }} />
                      {s.tipo ? (
                        <span style={{ padding: "1px 4px", whiteSpace: "nowrap" }} title="Etapa fixa">{s.nome}</span>
                      ) : (
                        <span
                          key={s.nome}
                          className="plnm"
                          contentEditable
                          suppressContentEditableWarning
                          spellCheck={false}
                          role="textbox"
                          aria-label={`Nome da etapa ${s.nome}`}
                          title="Clique para renomear"
                          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } if (e.key === "Escape") { e.currentTarget.textContent = s.nome; e.currentTarget.blur(); } }}
                          onBlur={(e) => { const t = (e.currentTarget.textContent ?? "").trim().slice(0, 40); if (!t) e.currentTarget.textContent = s.nome; else renameStage(s.id, t); }}
                        >{s.nome}</span>
                      )}
                      <span className="au m" style={{ marginLeft: 5, flex: "none" }}>{cards.length}</span>
                    </span>
                    <span className="lab" style={{ fontSize: 11, whiteSpace: "nowrap", display: "flex", alignItems: "center" }}>
                      {stageMsg === s.id ? <span style={{ color: "#be123c", fontSize: 10 }} onClick={() => setStageMsg(null)}>mova os negócios antes</span> : brl(soma(s.id))}
                      {s.tipo ? null : (
                        <>
                          <span className="pldel" role="button" tabIndex={0} title={`Editar etapa (${s.prob}% de chance, cor)`} aria-label={`Editar etapa ${s.nome}`} onClick={() => setStageModal({ stage: s, novo: false })} onKeyDown={(e) => { if (e.key === "Enter") setStageModal({ stage: s, novo: false }); }} style={{ fontSize: 13, lineHeight: 1 }}>⋯</span>
                          <span className="pldel" role="button" tabIndex={0} title="Excluir etapa" aria-label={`Excluir etapa ${s.nome}`} onClick={() => void deleteStage(s.id)} onKeyDown={(e) => { if (e.key === "Enter") void deleteStage(s.id); }}>×</span>
                        </>
                      )}
                    </span>
                  </div>

                  {mostrar.map((r) => {
                    const c = r.data;
                    const sure = sureDeal === r.id;
                    return (
                      <div
                        key={r.id}
                        data-deal={r.id}
                        className="s plc"
                        draggable
                        role="button"
                        tabIndex={0}
                        aria-label={`Abrir negócio ${c.empresa}`}
                        onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", r.id); const id = r.id; setTimeout(() => setDragId(id), 0); }}
                        onDragEnd={() => { setDragId(null); setOver(null); }}
                        onClick={() => setDealModal({ id: r.id, base: c })}
                        onKeyDown={(e) => { if (e.key === "Enter" && e.target === e.currentTarget) setDealModal({ id: r.id, base: c }); }}
                        onMouseLeave={() => { if (sure) setSureDeal(null); }}
                        style={{ marginTop: 8, padding: 10, cursor: "grab", opacity: dragId === r.id ? 0.35 : lost ? 0.75 : 1, ...(destaque === r.id ? { outline: "2px solid var(--acc2)" } : {}) }}
                      >
                        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                          <span className="lgo" style={{ width: 26, height: 26, fontSize: 9, flex: "none" }}>{initialsOf(c.empresa)}</span>
                          <div style={{ minWidth: 0 }}>
                            <b style={{ fontSize: 12, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", display: "block" }}>{c.empresa}</b>
                            <span style={{ fontSize: 10, display: "block", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{c.servico}</span>
                          </div>
                        </div>
                        <div className="hd" style={{ marginTop: 8 }}>
                          <b style={{ fontSize: 15, fontWeight: 500, color: "var(--ink)" }}>{brl(c.valor || 0)}</b>
                          <span className={`cp ${won ? "" : lost ? "b" : s.prob >= 50 ? "" : "w"}`} style={{ fontSize: 9.5, padding: "2px 7px" }}>{won ? "ganho" : lost ? "perdido" : `${s.prob}% provável`}</span>
                        </div>
                        <div className="hd" style={{ marginTop: 8 }}>
                          <span style={{ display: "flex", gap: 6, alignItems: "center" }}>
                            {c.responsavel ? <span className="lgo" title={c.responsavel} style={{ width: 20, height: 20, fontSize: 8, background: "var(--dark)", color: "#fff", border: 0 }}>{initialsOf(c.responsavel)}</span> : null}
                            {c.fechamento ? <span style={{ fontSize: 10 }}>{won || lost ? "fechou" : "fecha"} {diaMes(c.fechamento)}</span> : <span style={{ fontSize: 10 }}>sem data</span>}
                            <span className="au m" style={{ fontSize: 9.5 }} title="Tempo de contrato">{c.duracao || "Sem prazo"}</span>
                          </span>
                        </div>
                        <NotaLinha nota={c.nota} />
                        <span
                          className="pla pldc"
                          role="button"
                          tabIndex={0}
                          data-sure={sure ? "1" : undefined}
                          title="Excluir negócio"
                          aria-label={sure ? `Confirmar exclusão de ${c.empresa}` : `Excluir negócio ${c.empresa}`}
                          onClick={(e) => { e.stopPropagation(); if (sure) void deleteDeal(r.id); else setSureDeal(r.id); }}
                          onKeyDown={(e) => { if (e.key === "Enter") { e.stopPropagation(); if (sure) void deleteDeal(r.id); else setSureDeal(r.id); } }}
                          style={sure ? { width: "auto", padding: "0 8px", color: "#be123c", borderColor: "#be123c" } : undefined}
                        >{sure ? "excluir?" : "×"}</span>
                      </div>
                    );
                  })}

                  {!aberta ? (
                    <div className="lab" role="button" tabIndex={0} onClick={() => setAbertas((m) => ({ ...m, [s.id]: true }))} onKeyDown={(e) => { if (e.key === "Enter") setAbertas((m) => ({ ...m, [s.id]: true })); }} style={{ textAlign: "center", fontSize: 11, marginTop: 9, cursor: "pointer" }}>+ {cards.length - VISIVEIS} negócios</div>
                  ) : null}
                  {cards.length === 0 ? (
                    <div className="lab" style={{ textAlign: "center", fontSize: 11, margin: "14px 0 8px" }}>
                      {loading ? "Carregando…" : filtrando ? "Nada neste filtro" : won ? "Os negócios fechados aparecem aqui" : lost ? "Nenhum negócio perdido" : "Nenhum negócio nesta etapa"}
                    </div>
                  ) : null}
                  <div className="pldrop">Solte aqui</div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <LeadsTab
          all={leadsQ.rows}
          rows={leadsVis}
          loading={leadsQ.loading}
          filtrando={filtrando}
          busyId={convBusy}
          onNew={() => setLeadModal({ id: null, base: {} })}
          onEdit={(r) => setLeadModal({ id: r.id, base: r.data })}
          onStatus={(r, st) => void leadsQ.update(r.id, { ...r.data, status: st })}
          onConvert={(r) => void convertLead(r)}
          onOpenDeal={(id) => { setTab("k"); openDeal(id); }}
        />
      )}

      <DealModal state={dealModal} stages={stages} onClose={() => setDealModal(null)} onSave={saveDeal} onDelete={deleteDeal} />
      <LeadModal state={leadModal} onClose={() => setLeadModal(null)} onSave={saveLead} onDelete={deleteLead} />
      <StageModal
        state={stageModal}
        dealsNaEtapa={stageModal ? deals.filter((r) => stageOf(r.data.etapa).id === stageModal.stage.id).length : 0}
        onClose={() => setStageModal(null)}
        onSave={saveStage}
        onDelete={deleteStage}
      />
    </div>
  );
}
