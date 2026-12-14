"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useActiveProfile, initActiveProfile, setActiveProfile } from "@/lib/profileStore";
import { GRID_SIZES, gridCredits, buildGrid } from "@/lib/geogrid";
import { rankingMetrics, RANKING_GLOSSARY, competitorTable, overallPosition } from "@/lib/rankingMetrics";
import { rankColor } from "@/components/GridMap";
import RequestAccessButton from "@/components/RequestAccessButton";
import { ProfileChip } from "@/components/v2/ShellV2";
import { PageHead, Seg } from "@/components/v2/ui";
import "@/components/v2/agency.css";

const GridMap = dynamic(() => import("@/components/GridMap"), { ssr: false });

type LocationOption = { location_name: string; title: string | null };

type Run = {
  id: string | null;
  created_at: string;
  keyword: string;
  grid_size: number;
  spacing_km: number;
  center_lat: number;
  center_lng: number;
  points: { lat: number; lng: number; rank: number | null; row?: number; col?: number;
    top?: { title: string; rank: number; rating: number | null; reviews: number | null; me: boolean; placeId?: string | null }[] }[];
  avg_rank: number | null;
  top3_pct: number | null;
  top10_pct: number | null;
  credits_used: number;
};

const SPACINGS = [
  { km: 0.5, label: "500 m" },
  { km: 1, label: "1 km" },
  { km: 2, label: "2 km" },
  { km: 5, label: "5 km" },
];

export default function RankingTool({
  locations,
  trial,
  credits: initialCredits,
  v2,
}: {
  locations: LocationOption[];
  trial: boolean;
  credits: number;
  /** Visual novo (v2): mesma lógica, outra marcação. */
  v2?: boolean;
}) {
  const active = useActiveProfile();
  // Empresa de terceiros (sem ser administrador): escolhida pela busca por nome.
  const [other, setOther] = useState<{ placeId: string; title: string; address: string; lat?: number | null; lng?: number | null } | null>(null);
  const [otherMode, setOtherMode] = useState(false);
  const [otherQuery, setOtherQuery] = useState("");
  const [otherResults, setOtherResults] = useState<{ placeId: string; name: string; address: string; lat?: number | null; lng?: number | null }[]>([]);
  const [otherBusy, setOtherBusy] = useState(false);
  const [otherMsg, setOtherMsg] = useState("");
  // Filtro (lupa) da lista de perfis próprios.
  const [mineFilter, setMineFilter] = useState("");
  const ownSelected = active ?? locations[0]?.location_name ?? "";
  const selected = otherMode ? (other ? `place:${other.placeId}` : "") : ownSelected;
  const selectedTitle = otherMode
    ? other?.title ?? "Escolha uma empresa"
    : locations.find((l) => l.location_name === ownSelected)?.title ?? "perfil";
  const [keyword, setKeyword] = useState("");
  const [grid, setGrid] = useState<number>(7);
  const [spacing, setSpacing] = useState(1);
  const [credits, setCredits] = useState(initialCredits);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const [run, setRun] = useState<Run | null>(null);
  const [history, setHistory] = useState<Run[]>([]);
  const [schedFreq, setSchedFreq] = useState<string | null>(null);
  const [schedBusy, setSchedBusy] = useState(false);
  const [mapMode, setMapMode] = useState<"pins" | "heat">("pins");
  // Pré-visualização da grade (pontos pretos) antes de analisar — sem gastar crédito.
  const [previewCenter, setPreviewCenter] = useState<{ lat: number; lng: number } | null>(null);
  const [previewBusy, setPreviewBusy] = useState(false);
  const [howOpen, setHowOpen] = useState(false); // só no v2

  useEffect(() => {
    if (locations[0]) initActiveProfile(locations[0].location_name);
  }, [locations]);

  // Atalho vindo da Prospecção: /ranking?placeId=...&nome=...
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const pid = q.get("placeId");
    if (pid) {
      setOther({ placeId: pid, title: q.get("nome") ?? "Empresa", address: "" });
      setOtherMode(true);
    }
  }, []);

  // "perto de mim", "próximo", "em <cidade>" sozinhos indicam uma busca, não um nome de empresa.
  const looksLikeKeyword = /\b(perto de mim|pr[oó]ximo a mim|pr[oó]ximo de mim|perto daqui|aberto agora|melhor(es)? )/i.test(otherQuery);

  // Sugestões em TEMPO REAL enquanto digita (igual à Pré-análise / GBP Check):
  // lista as empresas com o endereço para a pessoa confirmar qual é.
  useEffect(() => {
    if (!otherMode || other) return;
    const term = otherQuery.trim();
    if (term.length < 3) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/places/suggest?q=${encodeURIComponent(term)}`, { signal: ctrl.signal });
        const d = await res.json();
        if (Array.isArray(d.results) && d.results.length) { setOtherResults(d.results); setOtherMsg(""); }
      } catch { /* abortado ou falha de rede: o botão Buscar continua valendo */ }
    }, 350);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [otherQuery, otherMode, other]);

  async function searchOther() {
    const term = otherQuery.trim();
    if (term.length < 3) return;
    setOtherBusy(true);
    setOtherMsg("");
    setOtherResults([]);
    try {
      const res = await fetch(`/api/audit?q=${encodeURIComponent(term)}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setOtherMsg(data.message ?? "Não foi possível buscar agora."); return; }
      const list = (data.results ?? []) as { placeId: string; name: string; address: string; lat?: number | null; lng?: number | null }[];
      if (list.length === 0) setOtherMsg("Nenhuma empresa encontrada com esse nome. Tente só as primeiras palavras do nome + a cidade (ex.: \"ACM Midia Cuiabá\") — o nome no Google pode ser diferente do nome fantasia.");
      setOtherResults(list);
    } catch {
      setOtherMsg("Falha de conexão. Tente de novo.");
    } finally {
      setOtherBusy(false);
    }
  }

  const loadHistory = useCallback(async () => {
    if (!selected) { setHistory([]); return; }
    try {
      const res = await fetch(`/api/ranking?location=${encodeURIComponent(selected)}`);
      const data = await res.json();
      setHistory((data.runs ?? []) as Run[]);
    } catch {
      setHistory([]);
    }
  }, [selected]);

  // Busca o centro da empresa para a pré-visualização da grade (não cobra crédito).
  useEffect(() => {
    setPreviewCenter(null);
    if (!selected) return;
    // Empresa de terceiros já veio com coordenada na busca por nome: usa direto, sem custo.
    if (otherMode && other && typeof other.lat === "number" && typeof other.lng === "number") {
      setPreviewCenter({ lat: other.lat, lng: other.lng });
      return;
    }
    let cancel = false;
    setPreviewBusy(true);
    fetch(`/api/ranking/center?location=${encodeURIComponent(selected)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (!cancel && d && typeof d.lat === "number" && typeof d.lng === "number") setPreviewCenter({ lat: d.lat, lng: d.lng }); })
      .catch(() => undefined)
      .finally(() => { if (!cancel) setPreviewBusy(false); });
    return () => { cancel = true; };
  }, [selected, otherMode, other]);

  // Pontos da pré-visualização, recalculados ao mudar grade/distância.
  const previewPoints = useMemo(
    () => (previewCenter ? buildGrid(previewCenter.lat, previewCenter.lng, grid, spacing).map((p) => ({ lat: p.lat, lng: p.lng, rank: null })) : []),
    [previewCenter, grid, spacing],
  );

  useEffect(() => {
    setRun(null);
    setError("");
    loadHistory();
    if (!selected) { setSchedFreq(null); return; }
    fetch(`/api/ranking/schedule?location=${encodeURIComponent(selected)}`)
      .then((r) => r.json())
      .then((d) => {
        const s = (d.schedules ?? []).find((x: { enabled: boolean; frequency: string }) => x.enabled);
        setSchedFreq(s ? s.frequency : null);
      })
      .catch(() => undefined);
  }, [selected, loadHistory]);

  async function schedule(frequency: string | null) {
    if (!run) return;
    // Acompanhamento usa no máximo grade 7x7 para proteger o saldo.
    const schedGrid = Math.min(run.grid_size, 7);
    if (frequency) {
      const perRun = schedGrid * schedGrid;
      const perMonth = frequency === "weekly" ? perRun * 4 : perRun;
      const ok = window.confirm(
        `Acompanhamento ${frequency === "weekly" ? "semanal" : "mensal"} em grade ${schedGrid}×${schedGrid}.\n` +
        `Cada rodada usa ${perRun} créditos (~${perMonth}/mês).\n` +
        `Só roda em plano pago e com saldo; para sozinho quando acaba. Confirmar?`,
      );
      if (!ok) return;
    }
    setSchedBusy(true);
    try {
      await fetch("/api/ranking/schedule", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          location: selected, keyword: run.keyword, grid: schedGrid, spacingKm: run.spacing_km,
          frequency: frequency ?? "weekly", enabled: frequency !== null,
        }),
      });
      setSchedFreq(frequency);
    } finally {
      setSchedBusy(false);
    }
  }

  const need = gridCredits(grid);
  const canRun = !running && credits >= need && keyword.trim().length > 0 && !!selected;

  async function analyze() {
    if (!canRun) return;
    setRunning(true);
    setError("");
    try {
      const res = await fetch("/api/ranking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ location: selected, keyword: keyword.trim(), grid, spacingKm: spacing }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.detail ?? data.error ?? "Não foi possível analisar.");
        if (typeof data.credits === "number") setCredits(data.credits);
        return;
      }
      setRun(data.run as Run);
      setCredits(data.credits ?? credits - need);
      loadHistory();
    } catch {
      setError("Falha de conexão. Tente de novo.");
    } finally {
      setRunning(false);
    }
  }

  const center = useMemo(() => (run ? { lat: run.center_lat, lng: run.center_lng } : null), [run]);

  if (v2) {
    const mine = locations.filter((l) => (l.title ?? "").toLowerCase().includes(mineFilter.trim().toLowerCase()));
    const hint = !selected
      ? "Escolha a empresa no passo 1."
      : keyword.trim().length === 0
        ? "Digite uma palavra-chave."
        : credits < need
          ? `Esta grade usa ${need} créditos; você tem ${credits}.`
          : "";
    const evoRuns = run ? history.filter((h) => h.keyword === run.keyword && h.avg_rank != null) : [];
    const hasEvo = evoRuns.length >= 2;
    return (
      <div className="agx">
        <PageHead
          title="Análise de Ranking"
          titleExtra={!otherMode ? <ProfileChip /> : null}
          sub="Veja onde o perfil aparece no Google Maps em vários pontos da cidade e descubra onde você domina e onde some."
        >
          <span className="dd" style={{ padding: "9px 14px", cursor: "default" }}>Créditos: <b style={{ fontWeight: 600 }}>{credits.toLocaleString("pt-BR")}</b></span>
        </PageHead>

        <div className="g" style={{ marginBottom: 14, padding: "12px 16px" }}>
          <div className="hd" style={{ cursor: "pointer" }} onClick={() => setHowOpen((o) => !o)} role="button" aria-expanded={howOpen}>
            <b style={{ fontSize: 13, fontWeight: 500 }}>Como funciona o Mapa de Ranqueamento?</b>
            <span className="rb">{howOpen ? "−" : "+"}</span>
          </div>
          {howOpen && (
            <div style={{ fontSize: 12.5, lineHeight: 1.6, color: "var(--mut)", marginTop: 8 }}>
              Dividimos a região ao redor da empresa numa grade de pontos. Em cada ponto, consultamos o Google Maps como se alguém estivesse buscando ali e anotamos a posição da empresa para a palavra-chave.{" "}
              <b style={{ color: rankColor(1), fontWeight: 600 }}>Verde (1 a 3)</b> aparece no topo, <b style={{ color: rankColor(5), fontWeight: 600 }}>amarelo (4 a 10)</b>, <b style={{ color: rankColor(15), fontWeight: 600 }}>vermelho (11 a 20)</b> e <b style={{ color: rankColor(null), fontWeight: 600 }}>cinza (20+)</b> quando não aparece no top 20 ali.{" "}
              Posição média, Top 3 e Top 10 resumem o desempenho na região; &ldquo;Você x concorrentes&rdquo; mostra quem domina mais pontos. Os dados são reais do Google Maps, posição por posição. Cada ponto usa 1 crédito.
            </div>
          )}
        </div>

        {trial && (
          <div className="g" style={{ marginBottom: 14, padding: "12px 16px", fontSize: 12.5, lineHeight: 1.5, color: "var(--mut)" }}>
            Este recurso faz parte do seu plano. Você pode <b style={{ color: "var(--ink)", fontWeight: 500 }}>ver tudo agora no teste</b>; os créditos para rodar as análises são liberados quando você assinar.
          </div>
        )}

        <div className="row" style={{ gridTemplateColumns: "1fr 1.6fr", alignItems: "start" }}>
          <div style={{ minWidth: 0 }}>
            <div className="g" style={{ marginBottom: 14 }}>
              <b style={{ fontSize: 13.5, fontWeight: 500 }}>1. Qual empresa você quer analisar?</b>
              <div className="row c2" style={{ margin: "10px 0 0", gap: 8 }}>
                <button type="button" className={`s opt${!otherMode ? " on" : ""}`} style={{ textAlign: "left" }} onClick={() => setOtherMode(false)}>
                  <b>Meus perfis</b><span>Perfis que você administra</span>
                </button>
                <button type="button" className={`s opt${otherMode ? " on" : ""}`} style={{ textAlign: "left" }} onClick={() => setOtherMode(true)}>
                  <b>Não sou administrador</b><span>Qualquer empresa do Google Maps</span>
                </button>
              </div>

              {!otherMode && (
                locations.length === 0 ? (
                  <div className="lab" style={{ fontSize: 12, marginTop: 10, lineHeight: 1.5 }}>Você ainda não tem perfis conectados. Use a aba &ldquo;Não sou administrador&rdquo; ou conecte o Google em Agendamentos.</div>
                ) : (
                  <>
                    <input className="in" style={{ marginTop: 10 }} value={mineFilter} onChange={(e) => setMineFilter(e.target.value)} placeholder={`Buscar entre os seus ${locations.length} perfis pelo nome`} />
                    <div className="scr" style={{ maxHeight: 170, marginTop: 6 }}>
                      {mine.map((l) => {
                        const on = l.location_name === ownSelected;
                        return (
                          <button type="button" key={l.location_name} className={`lrow${on ? " on" : ""}`} onClick={() => setActiveProfile(l.location_name)}>
                            <span className="ell">{l.title ?? "Perfil sem nome"}</span>
                            {on && <span style={{ fontSize: 11, flex: "none" }}>selecionado</span>}
                          </button>
                        );
                      })}
                      {mine.length === 0 && <div className="lab" style={{ fontSize: 12, padding: "8px 4px" }}>Nenhum perfil com esse nome.</div>}
                    </div>
                  </>
                )
              )}

              {otherMode && (
                other ? (
                  <div className="s" style={{ marginTop: 10, outline: "2px solid var(--acc2)" }}>
                    <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <b className="ell" style={{ fontSize: 13 }}>{other.title}</b>
                        {other.address && <span className="ell" style={{ display: "block" }}>{other.address}</span>}
                      </div>
                      <button type="button" className="btn l sm" onClick={() => { setOther(null); setOtherResults([]); }}>Trocar empresa</button>
                    </div>
                    <RequestAccessButton name={other.title} address={other.address} placeId={other.placeId} />
                  </div>
                ) : (
                  <>
                    <div style={{ display: "flex", gap: 6, marginTop: 10, flexWrap: "wrap" }}>
                      <input className="in" style={{ flex: 1, margin: 0, minWidth: 180, width: "auto" }} value={otherQuery} onChange={(e) => setOtherQuery(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") searchOther(); }} placeholder="Nome da empresa + cidade (ex.: Restaurante do Zé Taubaté)" />
                      <button type="button" className="btn" onClick={searchOther} disabled={otherBusy || otherQuery.trim().length < 3}>{otherBusy ? "Buscando…" : "Buscar empresa"}</button>
                    </div>
                    <div className="lab" style={{ fontSize: 11, marginTop: 6, lineHeight: 1.45 }}>
                      Aqui vai o <b style={{ color: "var(--ink)", fontWeight: 500 }}>nome da empresa</b>. A busca que você quer medir (ex.: &ldquo;restaurante perto de mim&rdquo;) vai no passo 2, em Palavra-chave.
                    </div>
                    {looksLikeKeyword && (
                      <div className="warn" style={{ marginTop: 6 }}>
                        Isso parece uma palavra-chave, não o nome de uma empresa. Digite o nome da empresa aqui e use &ldquo;{otherQuery.trim()}&rdquo; no campo Palavra-chave.
                      </div>
                    )}
                    {otherMsg && <div className="err" style={{ marginTop: 6 }}>{otherMsg}</div>}
                    {otherResults.length > 0 && (
                      <>
                        <div style={{ fontSize: 11.5, fontWeight: 500, marginTop: 10 }}>Clique na empresa que você quer analisar:</div>
                        <div className="scr" style={{ maxHeight: 220, marginTop: 4 }}>
                          {otherResults.map((c) => (
                            <button type="button" key={c.placeId} className="lrow" onClick={() => { setOther({ placeId: c.placeId, title: c.name, address: c.address, lat: c.lat, lng: c.lng }); setOtherResults([]); }}>
                              <span style={{ minWidth: 0 }}><span className="ell" style={{ display: "block" }}>{c.name}</span><small className="ell">{c.address}</small></span>
                              <span className="btn sm" style={{ flex: "none" }}>Selecionar</span>
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                  </>
                )
              )}
            </div>

            <div className="g">
              <b style={{ fontSize: 13.5, fontWeight: 500 }}>2. Qual busca medir?</b>
              <div className="lab" style={{ fontSize: 11, marginTop: 3, lineHeight: 1.45 }}>A palavra-chave é o que o cliente digita no Google. Depois escolha o tamanho da grade e a distância entre os pontos.</div>
              <label>
                <span className="fd">Palavra-chave</span>
                <input className="in" value={keyword} onChange={(e) => setKeyword(e.target.value)} placeholder="Ex.: restaurante perto de mim" />
              </label>
              <span className="fd">Tamanho da grade (1 crédito por ponto)</span>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 6, marginTop: 5 }}>
                {GRID_SIZES.map((g) => (
                  <button type="button" key={g} className={`s opt${grid === g ? " on" : ""}`} onClick={() => setGrid(g)}>
                    <b>{g}×{g}</b><span>{gridCredits(g)} créditos</span>
                  </button>
                ))}
              </div>
              <span className="fd">Distância entre pontos</span>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 6, marginTop: 5 }}>
                {SPACINGS.map((s) => (
                  <button type="button" key={s.km} className={`s opt${spacing === s.km ? " on" : ""}`} onClick={() => setSpacing(s.km)}>
                    <b>{s.label}</b>
                  </button>
                ))}
              </div>
              <div className="lab" style={{ fontSize: 11, marginTop: 6 }}>Cobre ~{((grid - 1) * spacing).toLocaleString("pt-BR")} km de lado ao redor da empresa.</div>
              <div style={{ display: "flex", gap: 6, marginTop: 12, flexWrap: "wrap" }}>
                <button type="button" className="btn l" style={{ justifyContent: "center" }} onClick={() => setRun(null)} disabled={!run || !previewCenter} title={run ? "Volta para a prévia da grade (não gasta créditos)" : "A prévia já aparece no mapa ao lado"}>Ver prévia da grade</button>
                <button type="button" className="btn a" style={{ flex: 1, justifyContent: "center" }} onClick={analyze} disabled={!canRun}>
                  {running ? `Analisando ${need} pontos…` : `Analisar (${need} créditos)`}
                </button>
              </div>
              {!canRun && !running && hint && <div className="lab" style={{ fontSize: 11, textAlign: "center", marginTop: 8 }}>{hint}</div>}
              {error && <div className="err" style={{ textAlign: "center", marginTop: 8 }}>{error}</div>}
              {running && <div className="lab" style={{ fontSize: 11, textAlign: "center", marginTop: 8 }}>Pode levar até 1 a 3 minutos em grades grandes.</div>}
            </div>
          </div>

          <div className="g" style={{ minWidth: 0 }}>
            <div className="hd" style={{ flexWrap: "wrap", gap: 8 }}>
              <b style={{ fontSize: 13.5, fontWeight: 500 }}>
                {run ? `Mapa de ranqueamento · "${run.keyword}"` : previewCenter ? "Pré-visualização da grade" : "Mapa de ranqueamento"}
              </b>
              <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                {!run && previewCenter && <span className="lab" style={{ fontSize: 10.5 }}>Ajuste grade e distância antes de analisar</span>}
                {run && (mapMode === "pins" ? (
                  <span className="lab" style={{ fontSize: 10.5 }}>
                    <i className="lgd" style={{ background: rankColor(1), borderRadius: 9 }} />1–3{" "}
                    <i className="lgd" style={{ background: rankColor(5), borderRadius: 9, marginLeft: 6 }} />4–10{" "}
                    <i className="lgd" style={{ background: rankColor(15), borderRadius: 9, marginLeft: 6 }} />11–20{" "}
                    <i className="lgd" style={{ background: rankColor(null), borderRadius: 9, marginLeft: 6 }} />20+
                  </span>
                ) : (
                  <span className="lab" style={{ fontSize: 10.5 }}>
                    <i style={{ display: "inline-block", width: 34, height: 8, borderRadius: 9, background: "linear-gradient(90deg,#dc2626,#f59e0b,#059669)", verticalAlign: -1, marginRight: 5 }} />pior → melhor
                  </span>
                ))}
                {run && <Seg value={mapMode} onChange={setMapMode} options={[{ value: "pins", label: "Pinos" }, { value: "heat", label: "Calor" }]} />}
              </div>
            </div>

            {run && center ? (
              <>
                <div className="mapwrap"><GridMap points={run.points} center={center} title={selectedTitle} mode={mapMode} /></div>
                <OverallBanner run={run} title={selectedTitle} v2 />
                <MetricsPanel points={run.points} gridSize={run.grid_size} top10={run.top10_pct ?? 0} v2 />
                <Competitors run={run} myTitle={selectedTitle} v2 />
                <Diagnosis run={run} v2 />
                <div className="s" style={{ marginTop: 10, display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", padding: "10px 12px" }}>
                  <b style={{ fontSize: 12.5 }}>Acompanhar automaticamente:</b>
                  {(["weekly", "monthly"] as const).map((f) => (
                    <button type="button" key={f} className={`btn ${schedFreq === f ? "a" : "l"}`} style={{ padding: "6px 12px", fontSize: 11.5 }} onClick={() => schedule(f)} disabled={schedBusy}>
                      {f === "weekly" ? "Semanal" : "Mensal"}
                    </button>
                  ))}
                  {schedFreq && (
                    <button type="button" className="btn l" style={{ padding: "6px 12px", fontSize: 11.5, color: "#be123c" }} onClick={() => schedule(null)} disabled={schedBusy}>Desligar</button>
                  )}
                  <span>{schedFreq
                    ? `Ativo (${schedFreq === "weekly" ? "toda semana" : "todo mês"}): usa ${Math.min(run.grid_size, 7) ** 2} créditos por análise (grade até 7×7).`
                    : "Acompanhamento usa grade até 7×7 para proteger o saldo. Só roda em plano pago com crédito."}</span>
                </div>
              </>
            ) : previewCenter ? (
              <>
                <div className="mapwrap"><GridMap points={previewPoints} center={previewCenter} mode="pins" preview /></div>
                <div className="s" style={{ marginTop: 10, fontSize: 12, lineHeight: 1.5, color: "var(--mut)" }}>
                  São os <b style={{ display: "inline", fontSize: 12, color: "var(--ink)" }}>{need} pontos</b> que serão medidos, cobrindo{" "}
                  <b style={{ display: "inline", fontSize: 12, color: "var(--ink)" }}>~{((grid - 1) * spacing).toLocaleString("pt-BR")} km</b> de lado ao redor da empresa.
                  Ajuste a grade e a distância até ficar do tamanho que você quer. Isto é só uma prévia e{" "}
                  <b style={{ display: "inline", fontSize: 12, color: "var(--ink)" }}>não gasta créditos</b>. Ao clicar em Analisar, cada ponto usa 1 crédito.
                </div>
              </>
            ) : (
              <div className="s" style={{ marginTop: 10, minHeight: 380, display: "grid", placeItems: "center", textAlign: "center", border: "1.5px dashed var(--line)" }}>
                <div>
                  <b style={{ fontSize: 14 }}>{previewBusy ? "Carregando pré-visualização…" : "Nenhuma análise ainda"}</b>
                  <span style={{ fontSize: 12 }}>{previewBusy ? "Buscando a localização da empresa para desenhar a grade." : "Escolha a empresa e a palavra-chave. A prévia da grade aparece aqui antes de analisar."}</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {(hasEvo || history.length > 0) && (
          <div className="row" style={{ gridTemplateColumns: hasEvo && history.length > 0 ? "1fr 1.2fr" : "1fr", alignItems: "start" }}>
            {run && hasEvo && <Evolution history={history} keyword={run.keyword} v2 />}
            {history.length > 0 && (
              <div className="g" style={{ minWidth: 0 }}>
                <b style={{ fontSize: 13.5, fontWeight: 500 }}>Histórico de análises</b>
                <div className="scr" style={{ maxHeight: 420, marginTop: 6 }}>
                  {history.map((h) => (
                    <div className="tg" key={h.id ?? h.created_at} style={{ fontSize: 12.5, gap: 10 }}>
                      <span style={{ minWidth: 0 }}>
                        <span className="ell" style={{ display: "block" }}>&ldquo;{h.keyword}&rdquo;</span>
                        <small>{new Date(h.created_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })} · {h.grid_size}×{h.grid_size} · {h.spacing_km.toLocaleString("pt-BR")} km</small>
                      </span>
                      <span style={{ display: "flex", gap: 12, alignItems: "center", fontSize: 11.5, flex: "none" }}>
                        <span className="lab">média <b style={{ color: "var(--ink)" }}>{h.avg_rank != null ? h.avg_rank.toLocaleString("pt-BR") : "—"}</b></span>
                        <span className="lab">top3 <b style={{ color: rankColor(1) }}>{h.top3_pct ?? 0}%</b></span>
                        <button type="button" className={`btn sm ${run && (run.id ?? run.created_at) === (h.id ?? h.created_at) ? "a" : "l"}`} onClick={() => setRun(h)}>Ver mapa</button>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <details className="rounded-2xl border border-border bg-white p-4 text-sm card-soft">
        <summary className="cursor-pointer font-semibold">Como funciona o Mapa de Ranqueamento?</summary>
        <div className="mt-3 space-y-2 text-muted">
          <p>Dividimos a região ao redor da empresa numa <strong>grade de pontos</strong>. Em <strong>cada ponto</strong>, consultamos o Google Maps como se alguém estivesse buscando ali e anotamos <strong>em que posição</strong> a empresa aparece para a palavra-chave.</p>
          <p><span className="font-semibold text-emerald-600">Verde (1–3)</span> = aparece no topo · <span className="font-semibold text-amber-600">amarelo (4–10)</span> · <span className="font-semibold text-red-500">vermelho (11–20)</span> · <span className="font-semibold text-gray-500">cinza (20+)</span> = não aparece no top 20 ali.</p>
          <p><strong>Posição média / Top 3 / Top 10</strong> resumem o desempenho na região. <strong>Você × concorrentes</strong> mostra quem domina mais pontos.</p>
          <p>Os dados são <strong>reais do Google Maps</strong> (via DataForSEO), posição por posição. Cada ponto = 1 crédito.</p>
        </div>
      </details>

      {/* De quem é a análise: meus perfis ou qualquer empresa */}
      <div className="rounded-2xl border border-border bg-white p-4 card-soft">
        <p className="mb-3 text-sm font-semibold">1. Qual empresa você quer analisar?</p>
        {/* Duas abas: perfis que a pessoa administra × qualquer outra empresa */}
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => setOtherMode(false)}
            className={`rounded-xl border px-4 py-3 text-left transition ${!otherMode ? "border-brand bg-brand/10" : "border-border hover:bg-surface-2"}`}>
            <span className={`block text-sm font-semibold ${!otherMode ? "text-brand-2" : ""}`}>Meus perfis</span>
            <span className="block text-xs text-muted">Perfis que você administra</span>
          </button>
          <button type="button" onClick={() => setOtherMode(true)}
            className={`rounded-xl border px-4 py-3 text-left transition ${otherMode ? "border-brand bg-brand/10" : "border-border hover:bg-surface-2"}`}>
            <span className={`block text-sm font-semibold ${otherMode ? "text-brand-2" : ""}`}>Não sou administrador</span>
            <span className="block text-xs text-muted">Qualquer empresa do Google Maps</span>
          </button>
        </div>

        {!otherMode && (
          <div className="mt-3">
            {locations.length === 0 ? (
              <p className="text-sm text-muted">Você ainda não tem perfis conectados. Use a aba &ldquo;Não sou administrador&rdquo; ou conecte o Google em Agendamentos.</p>
            ) : (
              <>
                <div className="relative">
                  <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
                  <input
                    value={mineFilter}
                    onChange={(e) => setMineFilter(e.target.value)}
                    placeholder={`Buscar entre os seus ${locations.length} perfis pelo nome`}
                    className="w-full rounded-xl border border-border bg-surface-2 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-brand"
                  />
                </div>
                <ul className="mt-2 max-h-56 divide-y divide-border/60 overflow-y-auto rounded-xl border border-border">
                  {locations
                    .filter((l) => (l.title ?? "").toLowerCase().includes(mineFilter.trim().toLowerCase()))
                    .map((l) => {
                      const on = l.location_name === ownSelected;
                      return (
                        <li key={l.location_name}>
                          <button type="button" onClick={() => setActiveProfile(l.location_name)}
                            className={`flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm transition ${on ? "bg-brand/10 font-semibold text-brand-2" : "hover:bg-surface-2"}`}>
                            <span className="truncate">{l.title ?? "Perfil sem nome"}</span>
                            {on && <span className="shrink-0 text-xs">selecionado</span>}
                          </button>
                        </li>
                      );
                    })}
                  {locations.filter((l) => (l.title ?? "").toLowerCase().includes(mineFilter.trim().toLowerCase())).length === 0 && (
                    <li className="px-3 py-2 text-sm text-muted">Nenhum perfil com esse nome.</li>
                  )}
                </ul>
              </>
            )}
          </div>
        )}

        {otherMode && (
          <div className="mt-3">
            {other ? (
              <div className="rounded-xl border border-brand/30 bg-brand/5 px-3 py-2">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{other.title}</p>
                    {other.address && <p className="truncate text-xs text-muted">{other.address}</p>}
                  </div>
                  <button type="button" onClick={() => { setOther(null); setOtherResults([]); }} className="ml-auto rounded-lg border border-border bg-white px-3 py-1.5 text-xs font-medium hover:bg-surface-2">Trocar empresa</button>
                </div>
                <RequestAccessButton name={other.title} address={other.address} placeId={other.placeId} />
              </div>
            ) : (
              <>
                <div className="flex flex-wrap gap-2">
                  <input
                    value={otherQuery}
                    onChange={(e) => setOtherQuery(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") searchOther(); }}
                    placeholder="Nome da empresa + cidade (ex.: Restaurante do Zé Taubaté)"
                    className="min-w-[240px] flex-1 rounded-xl border border-border bg-surface-2 px-3 py-2.5 text-sm outline-none focus:border-brand"
                  />
                  <button type="button" onClick={searchOther} disabled={otherBusy || otherQuery.trim().length < 3} className="rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50">
                    {otherBusy ? "Buscando…" : "Buscar empresa"}
                  </button>
                </div>
                <p className="mt-2 text-xs text-muted">
                  Aqui vai o <strong>nome da empresa</strong>. A busca que você quer medir (ex.: &ldquo;restaurante perto de mim&rdquo;) vai no passo 2, em Palavra-chave.
                </p>
                {looksLikeKeyword && (
                  <p className="mt-1 rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
                    Isso parece uma palavra-chave, não o nome de uma empresa. Digite o nome da empresa aqui e use &ldquo;{otherQuery.trim()}&rdquo; no campo Palavra-chave.
                  </p>
                )}
                {otherMsg && <p className="mt-2 text-xs text-red-500">{otherMsg}</p>}
                {otherResults.length > 0 && (
                  <>
                    <p className="mt-3 text-xs font-semibold text-foreground">Clique na empresa que você quer analisar:</p>
                    <ul className="mt-1 divide-y divide-border/60 rounded-xl border border-border">
                      {otherResults.map((c) => (
                        <li key={c.placeId}>
                          <button type="button" onClick={() => { setOther({ placeId: c.placeId, title: c.name, address: c.address, lat: c.lat, lng: c.lng }); setOtherResults([]); }} className="flex w-full items-center gap-3 px-3 py-2 text-left transition hover:bg-surface-2">
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-medium">{c.name}</span>
                              <span className="block truncate text-xs text-muted">{c.address}</span>
                            </span>
                            <span className="shrink-0 rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white">Selecionar</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Saldo */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-white p-4 card-soft">
        <span className="inline-flex items-center gap-2 rounded-full border border-brand/30 bg-brand/5 px-3 py-1.5 text-sm font-medium text-brand-2">
          <span className="h-1.5 w-1.5 rounded-full bg-brand" />
          {selectedTitle}
        </span>
        <div className="flex items-center gap-2 text-sm">
          <span className="text-muted">Créditos:</span>
          <span className="rounded-full bg-surface-2 px-3 py-1 font-semibold">{credits.toLocaleString("pt-BR")}</span>
        </div>
      </div>

      {trial && (
        <p className="rounded-2xl border border-accent/40 bg-accent/10 p-3 text-sm text-muted">
          🔓 Este recurso faz parte do seu plano. Você pode <strong>ver tudo agora no teste</strong> — os{" "}
          <strong>créditos para rodar as análises são liberados quando você assinar</strong>.
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-[1fr_1.6fr]">
        {/* Controles */}
        <div className="rounded-3xl border border-border bg-white p-6 card-soft">
          <p className="text-sm font-semibold">2. Qual busca medir?</p>
          <p className="mb-4 text-xs text-muted">A palavra-chave é o que o cliente digita no Google. Depois escolha o tamanho da grade e a distância entre os pontos.</p>

          <label className="block">
            <span className="mb-1 block text-xs text-muted">Palavra-chave</span>
            <input
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Ex.: restaurante perto de mim"
              className="w-full rounded-xl border border-border bg-surface-2 px-3 py-2.5 text-sm outline-none focus:border-brand"
            />
          </label>

          <div className="mt-4">
            <span className="mb-1 block text-xs text-muted">Tamanho da grade (1 crédito por ponto)</span>
            <div className="grid grid-cols-4 gap-2">
              {GRID_SIZES.map((g) => (
                <button
                  key={g}
                  onClick={() => setGrid(g)}
                  className={`rounded-xl border px-2 py-2 text-sm transition ${
                    grid === g ? "border-brand bg-brand/10 text-brand-2" : "border-border hover:bg-surface-2"
                  }`}
                >
                  <span className="block font-semibold">{g}×{g}</span>
                  <span className="block text-[11px] text-muted">{gridCredits(g)}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4">
            <span className="mb-1 block text-xs text-muted">Distância entre pontos</span>
            <div className="grid grid-cols-4 gap-2">
              {SPACINGS.map((s) => (
                <button
                  key={s.km}
                  onClick={() => setSpacing(s.km)}
                  className={`rounded-xl border px-2 py-2 text-sm transition ${
                    spacing === s.km ? "border-brand bg-brand/10 text-brand-2" : "border-border hover:bg-surface-2"
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <p className="mt-1 text-[11px] text-muted">
              Cobre ~{((grid - 1) * spacing).toLocaleString("pt-BR")} km de lado ao redor da empresa.
            </p>
          </div>

          <button
            onClick={analyze}
            disabled={!canRun}
            className="mt-5 w-full rounded-xl bg-brand px-6 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
          >
            {running ? `Analisando ${need} pontos…` : `Analisar (${need} créditos)`}
          </button>
          {!canRun && !running && (
            <p className="mt-2 text-center text-xs text-muted">
              {!selected
                ? "Escolha a empresa no passo 1."
                : keyword.trim().length === 0
                ? "Digite uma palavra-chave."
                : credits < need
                  ? `Esta grade usa ${need} créditos; você tem ${credits}.`
                  : ""}
            </p>
          )}
          {error && <p className="mt-2 text-center text-xs text-red-500">{error}</p>}
          {running && (
            <p className="mt-2 text-center text-xs text-muted">Pode levar até 1–3 minutos em grades grandes.</p>
          )}
        </div>

        {/* Mapa */}
        <div className="rounded-3xl border border-border bg-white p-5 card-soft">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold">
              {run ? `Mapa de ranqueamento · "${run.keyword}"` : previewCenter ? "Pré-visualização da grade" : "Mapa de ranqueamento"}
            </p>
            <div className="flex items-center gap-3 text-[11px] text-muted">
              {!run && previewCenter && <span>Ajuste grade e distância antes de analisar</span>}
              {run && (
                <div className="flex overflow-hidden rounded-lg border border-border">
                  {(["pins", "heat"] as const).map((mo) => (
                    <button
                      key={mo}
                      type="button"
                      onClick={() => setMapMode(mo)}
                      className={`px-2.5 py-1 text-[11px] font-medium transition ${mapMode === mo ? "bg-brand text-white" : "hover:bg-surface-2"}`}
                    >
                      {mo === "pins" ? "Pinos" : "Calor"}
                    </button>
                  ))}
                </div>
              )}
              {run && (mapMode === "pins" ? (
                <>
                  <Legend c={rankColor(1)} t="1–3" />
                  <Legend c={rankColor(5)} t="4–10" />
                  <Legend c={rankColor(15)} t="11–20" />
                  <Legend c={rankColor(null)} t="20+" />
                </>
              ) : (
                <span className="flex items-center gap-1">
                  <span className="h-2.5 w-8 rounded-full" style={{ background: "linear-gradient(90deg,#dc2626,#f59e0b,#059669)" }} />
                  pior → melhor
                </span>
              ))}
            </div>
          </div>

          {run && center ? (
            <>
              <GridMap points={run.points} center={center} title={selectedTitle} mode={mapMode} />
              <OverallBanner run={run} title={selectedTitle} />
              <MetricsPanel points={run.points} gridSize={run.grid_size} top10={run.top10_pct ?? 0} />

              {/* Concorrentes: quem mais aparece no top dos pontos */}
              <Competitors run={run} myTitle={selectedTitle} />

              {/* Diagnóstico e o que fazer */}
              <Diagnosis run={run} />

              {/* Acompanhamento automático */}
              <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-surface-2/50 p-3">
                <span className="text-sm font-medium">Acompanhar automaticamente:</span>
                {(["weekly", "monthly"] as const).map((f) => (
                  <button key={f} onClick={() => schedule(f)} disabled={schedBusy}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition disabled:opacity-60 ${schedFreq === f ? "border-brand bg-brand text-white" : "border-border hover:bg-surface-2"}`}>
                    {f === "weekly" ? "Semanal" : "Mensal"}
                  </button>
                ))}
                {schedFreq && (
                  <button onClick={() => schedule(null)} disabled={schedBusy} className="rounded-lg border border-red-300 px-3 py-1.5 text-xs font-medium text-red-500 hover:bg-red-50 disabled:opacity-60">
                    Desligar
                  </button>
                )}
                <span className="text-[11px] text-muted">{schedFreq ? `Ativo (${schedFreq === "weekly" ? "toda semana" : "todo mês"}) — usa ${Math.min(run.grid_size, 7) ** 2} créditos por rodada (grade até 7×7).` : "Acompanhamento usa grade até 7×7 para proteger o saldo. Só roda em plano pago com crédito."}</span>
              </div>
            </>
          ) : previewCenter ? (
            <>
              <GridMap points={previewPoints} center={previewCenter} mode="pins" preview />
              <p className="mt-3 rounded-xl bg-surface-2 px-3 py-2 text-xs text-muted">
                São os <strong className="text-foreground">{need} pontos</strong> que serão medidos, cobrindo{" "}
                <strong className="text-foreground">~{((grid - 1) * spacing).toLocaleString("pt-BR")} km</strong> de lado ao redor da empresa.
                Ajuste a grade e a distância até ficar do tamanho que você quer — isto é só uma prévia e{" "}
                <strong className="text-foreground">não gasta créditos</strong>. Ao clicar em Analisar, cada ponto usa 1 crédito.
              </p>
            </>
          ) : (
            <div className="grid h-[420px] place-items-center rounded-2xl border border-dashed border-border bg-surface-2 text-center text-sm text-muted">
              <div>
                <p className="font-medium text-foreground">{previewBusy ? "Carregando pré-visualização…" : "Nenhuma análise ainda"}</p>
                <p className="mt-1">{previewBusy ? "Buscando a localização da empresa para desenhar a grade." : "Escolha a empresa e a palavra-chave. A prévia da grade aparece aqui antes de analisar."}</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Evolução da posição no tempo (mesma palavra-chave) */}
      {run && <Evolution history={history} keyword={run.keyword} />}

      {/* Histórico */}
      {history.length > 0 && (
        <div className="rounded-3xl border border-border bg-white p-5 card-soft">
          <p className="mb-3 text-sm font-semibold">Histórico de análises</p>
          <ul className="divide-y divide-border/60">
            {history.map((h) => (
              <li key={h.id ?? h.created_at} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-medium">&ldquo;{h.keyword}&rdquo;</p>
                  <p className="text-xs text-muted">
                    {new Date(h.created_at).toLocaleString("pt-BR")} · {h.grid_size}×{h.grid_size} · {h.spacing_km} km
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-muted">média <strong className="text-foreground">{h.avg_rank ?? "—"}</strong></span>
                  <span className="text-xs text-muted">top3 <strong style={{ color: rankColor(1) }}>{h.top3_pct ?? 0}%</strong></span>
                  <button
                    onClick={() => setRun(h)}
                    className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium transition hover:bg-surface-2"
                  >
                    Ver mapa
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function Competitors({ run, myTitle, v2 }: { run: Run; myTitle: string; v2?: boolean }) {
  // Comparação você × concorrentes com as mesmas métricas (SoLV, ARP,
  // cobertura) calculadas ao longo da grade inteira.
  const rows = competitorTable(run.points);
  const myName = myTitle.toLowerCase();
  // Garante que a linha "você" exista e esteja marcada, mesmo que o
  // match por place_id não tenha pegado o me.
  const me = rows.find((r) => r.isMe || r.title.toLowerCase() === myName);
  const rivals = rows.filter((r) => r !== me).sort((a, b) => a.rank - b.rank).slice(0, 8);
  if (rows.length === 0) return null;
  const ordered = [me, ...rivals].filter(Boolean) as typeof rows;
  const maxSolv = Math.max(...ordered.map((r) => r.solv), 1);
  if (v2) {
    return (
      <>
        <div style={{ fontSize: 13, fontWeight: 500, marginTop: 14 }}>Comparação de localizações: você x concorrentes</div>
        <div className="lab" style={{ fontSize: 10.5 }}>Mesmas métricas para cada negócio ao longo da grade nesta palavra-chave. SoLV = % de pontos no top 3.</div>
        <div className="tw">
          <table style={{ marginTop: 4, minWidth: 480 }}>
            <thead>
              <tr><th>Geral</th><th>Negócio</th><th>SoLV</th><th>ARP</th><th>Cobertura</th><th>Melhor</th><th>Nota</th></tr>
            </thead>
            <tbody>
              {ordered.map((r) => (
                <tr key={r.key} style={r === me ? { fontWeight: 600 } : undefined}>
                  <td>{r.rank}º</td>
                  <td>
                    <span style={{ display: "inline-block", width: 52, height: 8, borderRadius: 9, background: "var(--track)", verticalAlign: "middle", marginRight: 8 }}>
                      <span style={{ display: "block", height: "100%", borderRadius: 9, width: `${(r.solv / maxSolv) * 100}%`, background: r === me ? rankColor(1) : "#9ca3af" }} />
                    </span>
                    <span title={r.title}>{r.title}{r === me ? " (você)" : ""}</span>
                  </td>
                  <td style={r === me ? { color: rankColor(1) } : undefined}>{r.solv}%</td>
                  <td>{r.arp != null ? r.arp.toLocaleString("pt-BR") : "—"}</td>
                  <td>{r.coverage}%</td>
                  <td>{r.best ? `${r.best}º` : "—"}</td>
                  <td>{r.rating != null ? `${r.rating.toLocaleString("pt-BR")}★` : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="lab" style={{ fontSize: 10, marginTop: 6 }}>Baseado no top 10 de cada ponto. Rivais que nunca entram no top 10 não aparecem. Análises antigas podem mostrar menos concorrentes.</div>
      </>
    );
  }
  return (
    <div className="mt-4 rounded-2xl border border-border bg-surface-2/50 p-4">
      <p className="mb-1 text-sm font-semibold">Comparação de localizações — você × concorrentes</p>
      <p className="mb-3 text-[11px] text-muted">
        Mesmas métricas para cada negócio ao longo da grade nesta palavra-chave. SoLV = % de pontos no top 3.
      </p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] text-left text-xs">
          <thead>
            <tr className="text-[10px] uppercase tracking-wide text-muted">
              <th className="pb-1 pr-2 font-medium">Geral</th>
              <th className="pb-1 font-medium">Negócio</th>
              <th className="pb-1 text-center font-medium">SoLV</th>
              <th className="pb-1 text-center font-medium">ARP</th>
              <th className="pb-1 text-center font-medium">Cobertura</th>
              <th className="pb-1 text-center font-medium">Melhor</th>
              <th className="pb-1 text-center font-medium">Nota</th>
            </tr>
          </thead>
          <tbody>
            {ordered.map((r) => (
              <tr key={r.key} className={`border-t border-border/50 ${r.isMe || r === me ? "font-semibold" : ""}`}>
                <td className="py-1.5 pr-2 font-semibold">{r.rank}º</td>
                <td className="py-1.5 pr-2">
                  <div className="flex items-center gap-1.5">
                    <span className="h-6 w-14 shrink-0 overflow-hidden rounded-full bg-surface-2">
                      <span className="block h-full rounded-full" style={{ width: `${(r.solv / maxSolv) * 100}%`, background: r === me ? "#059669" : "#9ca3af" }} />
                    </span>
                    <span className="max-w-[160px] truncate" title={r.title}>{r.title}{r === me ? " (você)" : ""}</span>
                  </div>
                </td>
                <td className="py-1.5 text-center" style={r === me ? { color: "#059669" } : undefined}>{r.solv}%</td>
                <td className="py-1.5 text-center">{r.arp != null ? r.arp.toLocaleString("pt-BR") : "—"}</td>
                <td className="py-1.5 text-center">{r.coverage}%</td>
                <td className="py-1.5 text-center">{r.best || "—"}</td>
                <td className="py-1.5 text-center text-muted">{r.rating != null ? `${r.rating}★` : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-[10px] text-muted">
        Baseado no top 10 de cada ponto. Rivais que nunca entram no top 10 não aparecem. Rodadas antigas (antes desta atualização) podem mostrar menos concorrentes.
      </p>
    </div>
  );
}

function Evolution({ history, keyword, v2 }: { history: Run[]; keyword: string; v2?: boolean }) {
  const runs = history.filter((h) => h.keyword === keyword && h.avg_rank != null).slice(0, 12).reverse();
  if (runs.length < 2) return null;
  const vals = runs.map((r) => r.avg_rank as number);
  const min = Math.min(...vals), max = Math.max(...vals);
  const W = 560, H = 120, pad = 24;
  const x = (i: number) => pad + (i * (W - 2 * pad)) / (runs.length - 1);
  // menor posição = melhor, então invertemos o eixo Y
  const y = (v: number) => { const r = max === min ? 0.5 : (v - min) / (max - min); return pad + r * (H - 2 * pad); };
  const path = runs.map((r, i) => `${i ? "L" : "M"} ${x(i)} ${y(r.avg_rank as number)}`).join(" ");
  const first = vals[0], last = vals[vals.length - 1];
  const improved = last < first; // posição menor = melhor
  if (v2) {
    const fmt = (n: number) => n.toLocaleString("pt-BR");
    return (
      <div className="g" style={{ minWidth: 0 }}>
        <div className="hd" style={{ gap: 8, flexWrap: "wrap" }}>
          <b style={{ fontSize: 13.5, fontWeight: 500 }}>Evolução da posição · &ldquo;{keyword}&rdquo;</b>
          <span className={`cp${improved ? "" : last > first ? " b" : " w"}`}>{improved ? "▲ melhorou" : last > first ? "▼ piorou" : "estável"} ({fmt(first)} → {fmt(last)})</span>
        </div>
        <svg viewBox={`0 0 ${W} ${H + 16}`} style={{ width: "100%", marginTop: 8 }}>
          <g transform="translate(0,12)">
            <path d={path} fill="none" stroke="#0f766e" strokeWidth="2.2" />
            <g fill="#0f766e" stroke="#fff" strokeWidth="1.5">
              {runs.map((r, i) => <circle key={i} cx={x(i)} cy={y(r.avg_rank as number)} r={i === runs.length - 1 ? 4.5 : 4} />)}
            </g>
            <g fontSize="11" fill="currentColor">
              <text x={x(0) - 6} y={y(first) - 9}>{fmt(first)}</text>
              <text x={x(runs.length - 1)} y={y(last) - 9} textAnchor="end">{fmt(last)}</text>
            </g>
          </g>
        </svg>
        <div className="lab" style={{ fontSize: 10.5 }}>Posição média ao longo das análises (mais baixo = melhor). Rode análises periódicas para acompanhar.</div>
      </div>
    );
  }
  return (
    <div className="rounded-3xl border border-border bg-white p-5 card-soft">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-sm font-semibold">Evolução da posição · &ldquo;{keyword}&rdquo;</p>
        <span className={`text-xs font-semibold ${improved ? "text-emerald-600" : last > first ? "text-red-500" : "text-muted"}`}>
          {improved ? "▲ melhorou" : last > first ? "▼ piorou" : "estável"} ({first} → {last})
        </span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
        <path d={path} fill="none" stroke="#059669" strokeWidth="2.5" />
        {runs.map((r, i) => <circle key={i} cx={x(i)} cy={y(r.avg_rank as number)} r="3.5" fill="#059669" />)}
      </svg>
      <p className="text-[11px] text-muted">Posição média ao longo das análises (mais baixo = melhor). Rode análises periódicas para acompanhar.</p>
    </div>
  );
}

function Diagnosis({ run, v2 }: { run: Run; v2?: boolean }) {
  const pts = run.points;
  const n = pts.length || 1;
  const found = pts.filter((p) => p.rank != null);
  const top3 = pts.filter((p) => p.rank != null && (p.rank as number) <= 3).length;
  const beyond = pts.filter((p) => p.rank == null).length;
  const size = run.grid_size;
  const c = (size - 1) / 2;

  // Direção mais fraca (menor % de aparição). row 0 = norte, col 0 = oeste.
  const dir = { norte: [0, 0], sul: [0, 0], leste: [0, 0], oeste: [0, 0] } as Record<string, [number, number]>;
  for (const p of pts) {
    const r = p.row ?? 0, col = p.col ?? 0, ok = p.rank != null ? 1 : 0;
    if (r < c) { dir.norte[0] += ok; dir.norte[1]++; }
    if (r > c) { dir.sul[0] += ok; dir.sul[1]++; }
    if (col > c) { dir.leste[0] += ok; dir.leste[1]++; }
    if (col < c) { dir.oeste[0] += ok; dir.oeste[1]++; }
  }
  const dirPct = Object.entries(dir).map(([k, v]) => ({ k, pct: v[1] ? Math.round((v[0] / v[1]) * 100) : 100 }));
  const weak = dirPct.sort((a, b) => a.pct - b.pct)[0];

  // Concorrentes que mais dominam.
  const agg = new Map<string, number>();
  for (const p of pts) for (const t of (p.top ?? [])) if (!t.me && t.rank <= 3) agg.set(t.title, (agg.get(t.title) ?? 0) + 1);
  const rivals = [...agg.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map((x) => x[0]);

  const recs: string[] = [];
  if (top3 / n < 0.5) recs.push("Aumente a proeminência: peça avaliações toda semana (com link/QR no pós-venda), responda todas e poste novidades semanalmente — é o que mais sobe posição.");
  if (beyond / n > 0.3) recs.push(`Você some (20+) em boa parte da região, principalmente ao ${weak.k}. Como distância pesa, reforce relevância e autoridade: inclua a palavra-chave na descrição e nos serviços, confirme a categoria principal certa e adicione categorias secundárias.`);
  recs.push(`Trabalhe os bairros a ${weak.k} (onde está mais fraco): consiga avaliações de clientes dessas regiões citando o bairro e, se você atende no local do cliente, cadastre a área de atendimento no perfil.`);
  if (rivals.length) recs.push(`Quem domina a região: ${rivals.join(", ")}. Veja o que eles têm a mais (nº de avaliações, fotos, posts) e supere no volume e na constância.`);
  recs.push("Construa menções locais (site, redes, listas e parceiros citando nome + endereço + bairros) — ajuda o Google a entender seu alcance e melhora o ranqueamento nas bordas.");

  if (v2) {
    const bi = { display: "inline", fontSize: 12 } as const;
    return (
      <div className="s" style={{ marginTop: 12, fontSize: 12, lineHeight: 1.55, padding: 12, border: "1.5px solid rgba(20,163,148,.4)", color: "var(--mut)" }}>
        <b style={{ fontSize: 13, color: "var(--ink)" }}>Diagnóstico: como melhorar as regiões fracas</b>
        Você aparece no top 3 em <b style={bi}>{Math.round((top3 / n) * 100)}%</b> da região e some (20+) em <b style={bi}>{Math.round((beyond / n) * 100)}%</b>. Região mais fraca: <b style={bi}>ao {weak.k}</b>.
        {recs.map((r, i) => (
          <div key={i} style={{ display: "grid", gridTemplateColumns: "18px 1fr", gap: 6, marginTop: 8, color: "var(--ink)" }}>
            <b style={{ color: "var(--acc)", fontSize: 12 }}>{i + 1}.</b>
            <span style={{ fontSize: 12, color: "var(--ink)" }}>{r}</span>
          </div>
        ))}
        <div style={{ borderTop: "1px solid var(--line)", marginTop: 10, paddingTop: 8, fontSize: 11 }}>
          Por que você fica 20+ nos pontos distantes: o Google pesa muito a distância de quem busca. Você não muda o endereço, mas melhora relevância (palavra-chave/categorias) e proeminência (avaliações, posts, autoridade). É isso que amplia seu raio.
        </div>
      </div>
    );
  }
  return (
    <div className="mt-4 rounded-2xl border border-brand/30 bg-brand/5 p-4">
      <p className="text-sm font-semibold">🩺 Diagnóstico — como melhorar as regiões fracas</p>
      <p className="mt-1 text-xs text-muted">
        Você aparece no top 3 em <strong>{Math.round((top3 / n) * 100)}%</strong> da região e some (20+) em <strong>{Math.round((beyond / n) * 100)}%</strong>. Região mais fraca: <strong>ao {weak.k}</strong>.
      </p>
      <ol className="mt-3 space-y-2">
        {recs.map((r, i) => (
          <li key={i} className="flex gap-2 text-sm">
            <span className="font-semibold text-brand-2">{i + 1}.</span>
            <span className="text-foreground/90">{r}</span>
          </li>
        ))}
      </ol>
      <p className="mt-3 border-t border-border/50 pt-2 text-[11px] text-muted">
        Por que você fica 20+ nos pontos distantes: o Google pesa muito a <strong>distância</strong> de quem busca. Você não muda o endereço, mas melhora <strong>relevância</strong> (palavra-chave/categorias) e <strong>proeminência</strong> (avaliações, posts, autoridade) — é isso que amplia seu raio.
      </p>
    </div>
  );
}

function Legend({ c, t }: { c: string; t: string }) {
  return (
    <span className="flex items-center gap-1">
      <span className="h-2.5 w-2.5 rounded-full" style={{ background: c }} /> {t}
    </span>
  );
}

/** Destaque: a posição geral da empresa para a palavra-chave (o número que resume a análise). */
function OverallBanner({ run, title, v2 }: { run: Run; title: string; v2?: boolean }) {
  const o = overallPosition(run.points);
  if (!o) return null;
  const col = rankColor(o.position);
  if (v2) {
    const bi = { display: "inline", fontSize: 11.5 } as const;
    return (
      <div className="s" style={{ marginTop: 12, display: "grid", gridTemplateColumns: "70px 1fr", gap: 14, alignItems: "center", padding: 12 }}>
        <b style={{ display: "grid", placeItems: "center", width: 70, height: 70, borderRadius: 99, background: col, color: "#fff", fontSize: 24 }}>{o.position}º</b>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 13.5, fontWeight: 500, color: "var(--ink)" }}>Posição geral: {o.position}º de {o.total} empresas para &ldquo;{run.keyword}&rdquo;</div>
          <span style={{ fontSize: 11.5, lineHeight: 1.5 }}>
            <b style={{ ...bi, color: "var(--ink)" }}>{title}</b>
            {o.centerRank != null ? <> aparece em <b style={bi}>{o.centerRank}º</b> no ponto onde fica a empresa</> : <> não aparece no top 20 no ponto onde fica a empresa</>}
            {o.outside > 0 ? <> e fica fora do top 20 em <b style={bi}>{o.outside} de {o.points}</b> pontos da região.</> : <> e aparece no top 20 em todos os {o.points} pontos.</>}
          </span>
          <div className="lab" style={{ fontSize: 10.5, marginTop: 3 }}>A posição geral compara a posição média na região inteira com a de cada empresa que apareceu nos resultados.{o.approx ? " Esta análise é antiga e guardou menos concorrentes por ponto; rode de novo para a posição exata." : ""}</div>
        </div>
      </div>
    );
  }
  return (
    <div className="mt-4 flex flex-wrap items-center gap-4 rounded-2xl border border-border bg-white p-4">
      <div className="grid h-20 w-20 shrink-0 place-items-center rounded-full text-2xl font-extrabold text-white" style={{ background: col }}>
        {o.position}º
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">
          Posição geral: {o.position}º de {o.total} empresas para &ldquo;{run.keyword}&rdquo;
        </p>
        <p className="mt-0.5 text-xs text-muted">
          <strong className="text-foreground">{title}</strong>
          {o.centerRank != null ? <> aparece em <strong className="text-foreground">{o.centerRank}º</strong> no ponto onde fica a empresa</> : <> não aparece no top 20 no ponto onde fica a empresa</>}
          {o.outside > 0 ? <> e fica fora do top 20 em <strong className="text-foreground">{o.outside} de {o.points}</strong> pontos da região.</> : <> e aparece no top 20 em todos os {o.points} pontos.</>}
        </p>
        <p className="mt-1 text-[11px] text-muted">A posição geral compara a posição média na região inteira com a de cada empresa que apareceu nos resultados.{o.approx ? " Esta análise é antiga e guardou menos concorrentes por ponto — rode de novo para a posição exata." : ""}</p>
      </div>
    </div>
  );
}

function MetricsPanel({ points, gridSize, top10, v2 }: { points: Run["points"]; gridSize: number; top10: number; v2?: boolean }) {
  const [open, setOpen] = useState(false);
  const m = rankingMetrics(points);
  if (v2) {
    return (
      <>
        <div className="row c4" style={{ margin: "10px 0 0", gap: 8 }}>
          <div className="s"><span>ARP · Posição média</span><b>{m.arp != null ? m.arp.toLocaleString("pt-BR") : "—"}</b></div>
          <div className="s"><span>ATRP · Posição total</span><b>{m.atrp != null ? m.atrp.toLocaleString("pt-BR") : "—"}</b></div>
          <div className="s"><span>SoLV · Top 3</span><b style={{ color: rankColor(1) }}>{m.solv}%</b></div>
          <div className="s"><span>Top 10</span><b style={{ color: rankColor(5) }}>{top10}%</b></div>
        </div>
        <div className="lab" style={{ fontSize: 11, textAlign: "center", marginTop: 6 }}>
          Grade {gridSize}×{gridSize} · apareceu em <b style={{ color: "var(--ink)" }}>{m.found}</b> de {m.total} pontos no top 20 ({m.foundPct}%)
        </div>
        <div style={{ fontSize: 11.5, color: "var(--acc)", marginTop: 4, cursor: "pointer", textAlign: "center" }} onClick={() => setOpen((o) => !o)} role="button">
          {open ? "Ocultar explicação das métricas" : "O que significam ARP, ATRP e SoLV?"}
        </div>
        {open && (
          <div className="s" style={{ marginTop: 8, fontSize: 11.5, lineHeight: 1.5, padding: 12, color: "var(--mut)" }}>
            {RANKING_GLOSSARY.map((g, i) => (
              <div key={g.sigla} style={i ? { marginTop: 8 } : undefined}>
                <b style={{ fontSize: 12, color: "var(--ink)" }}>{g.sigla} · {g.nome}</b>{g.desc}
              </div>
            ))}
          </div>
        )}
      </>
    );
  }
  return (
    <>
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="ARP · Posição média" value={m.arp != null ? m.arp.toLocaleString("pt-BR") : "—"} />
        <Stat label="ATRP · Posição total" value={m.atrp != null ? m.atrp.toLocaleString("pt-BR") : "—"} />
        <Stat label="SoLV · Top 3" value={`${m.solv}%`} color={rankColor(1)} />
        <Stat label="Top 10" value={`${top10}%`} color={rankColor(5)} />
      </div>
      <p className="mt-1.5 text-center text-[11px] text-muted">
        Grade {gridSize}×{gridSize} · apareceu em <strong className="text-foreground">{m.found}</strong> de {m.total} pontos no top 20 ({m.foundPct}%)
      </p>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="mx-auto mt-2 block text-[11px] font-medium text-brand hover:underline"
      >
        {open ? "Ocultar explicação das métricas" : "O que significam ARP, ATRP e SoLV?"}
      </button>
      {open && (
        <dl className="mt-2 space-y-2 rounded-2xl border border-border bg-surface-2/50 p-3 text-[11px]">
          {RANKING_GLOSSARY.map((g) => (
            <div key={g.sigla}>
              <dt className="font-semibold text-foreground">{g.sigla} — {g.nome}</dt>
              <dd className="text-muted">{g.desc}</dd>
            </div>
          ))}
        </dl>
      )}
    </>
  );
}

function Stat({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className="rounded-xl border border-border/60 bg-surface-2 px-3 py-2 text-center">
      <p className="text-lg font-bold leading-none" style={color ? { color } : undefined}>{value}</p>
      <p className="mt-1 text-[11px] text-muted">{label}</p>
    </div>
  );
}
