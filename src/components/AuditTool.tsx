"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { checkOrigin, checkSource, incompleteReason, isIncomplete, type AuditReport, type CheckResult, type PlaceData } from "@/lib/audit";
import { extensionUrl } from "@/lib/extensionUrl";
import Link from "next/link";
import { PageHead, initialsOf } from "@/components/v2/ui";
import { leadScore } from "@/lib/v2types";
import "@/components/v2/tools3.css";

const LocationsMap = dynamic(() => import("@/components/LocationsMap"), { ssr: false });
const ProspectReportModal = dynamic(() => import("@/components/ProspectReportModal"), { ssr: false });
const AddToPipelineModal = dynamic(() => import("@/components/v2/AddToPipelineModal"), { ssr: false });

interface Candidate {
  placeId: string;
  name: string;
  address: string;
}

export default function AuditTool({ v2 }: { v2?: boolean } = {}) {
  const [query, setQuery] = useState("");
  const [pipeOpen, setPipeOpen] = useState(false); // janela "Adicionar ao Pipeline" (só no visual v2)
  const [reportOpen, setReportOpen] = useState(false); // janela "Gerar relatório"
  const closeReport = useCallback(() => setReportOpen(false), []);
  const [competitors, setCompetitors] = useState<NonNullable<AuditReport["competitors"]> | null>(null);
  const [loading, setLoading] = useState(false);
  const [notConfigured, setNotConfigured] = useState(false);
  const [error, setError] = useState("");
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  // Sugestões automáticas indisponíveis: orienta a usar o botão Buscar.
  const [manualSearch, setManualSearch] = useState(false);
  const [report, setReport] = useState<AuditReport | null>(null);
  const [fromExtension, setFromExtension] = useState(false);
  const [scanId, setScanId] = useState<string | null>(null);
  const [geo, setGeo] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  // "Ver todas": lista completa. Continuação por página (texto) ou por raio (perto).
  type Cont = { type: "text"; token: string } | { type: "nearby"; clat: number; clng: number; radius: number };
  const [fullMode, setFullMode] = useState(false);
  const [fullResults, setFullResults] = useState<Candidate[]>([]);
  const [cont, setCont] = useState<Cont | null>(null);
  const [loadingAll, setLoadingAll] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  // Resultado vindo da extensão do Chrome (?scan=<id>).
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("scan");
    if (!id) return;
    setScanId(id);
    fetch(`/api/extension/scan?id=${encodeURIComponent(id)}`)
      .then((r) => r.json())
      .then((d) => { if (d.report) { setReport(d.report as AuditReport); setFromExtension(true); } })
      .catch(() => undefined);
    window.history.replaceState({}, "", "/auditoria");
  }, []);

  // Outra empresa analisada: descarta os concorrentes da anterior.
  useEffect(() => { setCompetitors(null); setReportOpen(false); }, [report]);

  // Sugestões em TEMPO REAL enquanto digita (igual ao GBP Check): busca
  // estabelecimentos por nome OU rua/bairro, priorizando o que está perto.
  useEffect(() => {
    if (report) return; // com análise aberta não sugere
    const term = query.trim();
    if (term.length < 3) {
      setCandidates([]);
      setSuggesting(false);
      return;
    }
    const ctrl = new AbortController();
    setSuggesting(true);
    const t = setTimeout(async () => {
      try {
        let url = `/api/places/suggest?q=${encodeURIComponent(term)}`;
        if (geo) url += `&lat=${geo.lat}&lng=${geo.lng}`;
        const res = await fetch(url, { signal: ctrl.signal });
        const d = await res.json();
        if (Array.isArray(d.results)) setCandidates(d.results);
        setManualSearch(!!d.manual);
      } catch {
        /* abortado ou falha de rede: ignora */
      } finally {
        setSuggesting(false);
      }
    }, 300);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [query, geo, report]);

  // Atalho vindo da Prospecção (/auditoria?placeId=...): já abre a análise
  // dessa empresa, sem precisar buscar de novo.
  useEffect(() => {
    const pid = new URLSearchParams(window.location.search).get("placeId");
    if (pid) runAudit(pid);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function useMyLocation() {
    if (!navigator.geolocation) {
      setError("Seu navegador não permite usar a localização. Você pode digitar a cidade ou rua na busca.");
      return;
    }
    if (!window.isSecureContext) {
      setError("A localização só funciona em conexão segura (https). Abra o sistema pelo endereço https:// ou digite a cidade/rua na busca.");
      return;
    }
    setLocating(true);
    setError("");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeo({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocating(false);
      },
      (err) => {
        // 1 = permissão negada, 2 = posição indisponível, 3 = tempo esgotado.
        if (err.code === err.PERMISSION_DENIED) {
          setError("A localização está bloqueada para este site. Clique no cadeado ao lado do endereço, permita a localização e tente de novo — ou digite a cidade/rua junto com o nome.");
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          setError("Não foi possível obter sua localização agora (GPS/sinal indisponível). Tente de novo em instantes ou digite a cidade/rua junto com o nome.");
        } else {
          setError("A localização demorou para responder. Tente de novo ou digite a cidade/rua junto com o nome.");
        }
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 300000 },
    );
  }

  async function handleSearch() {
    setError("");
    setNotConfigured(false);
    setReport(null);
    setCandidates([]);
    if (!query.trim()) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/audit?q=${encodeURIComponent(query)}${geo ? `&lat=${geo.lat}&lng=${geo.lng}` : ""}`);
      if (res.status === 503) {
        setNotConfigured(true);
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setError(data.message ?? "Não foi possível buscar agora.");
        return;
      }
      if (!data.results?.length) {
        setError("Nenhuma empresa encontrada. Tente o nome com a cidade.");
        return;
      }
      setCandidates(data.results);
    } catch {
      setError("Falha de conexão. Tente de novo.");
    } finally {
      setLoading(false);
    }
  }

  // "Ver todas" / "Carregar mais": lista completa via Text Search (paginada).
  async function searchAll(more?: Cont | null) {
    const term = query.trim();
    if (!term) return;
    if (more) setLoadingMore(true);
    else setLoadingAll(true);
    setError("");
    try {
      let url = `/api/places/search-all?q=${encodeURIComponent(term)}`;
      if (geo) url += `&lat=${geo.lat}&lng=${geo.lng}`;
      if (more?.type === "text") url += `&pageToken=${encodeURIComponent(more.token)}`;
      if (more?.type === "nearby") url += `&mode=nearby&clat=${more.clat}&clng=${more.clng}&radius=${more.radius}`;
      const res = await fetch(url);
      const d = await res.json();
      const rs: Candidate[] = Array.isArray(d.results) ? d.results : [];
      setFullResults((prev) => {
        const merged = more ? [...prev, ...rs] : rs;
        // Remove repetidos entre páginas (mesmo placeId).
        const seen = new Set<string>();
        return merged.filter((c) => (seen.has(c.placeId) ? false : seen.add(c.placeId)));
      });
      // Próxima leva: por página (texto) ou ampliando o raio (perto).
      let next: Cont | null = null;
      if (d.mode === "text" && d.nextPageToken) next = { type: "text", token: d.nextPageToken };
      else if (d.mode === "nearby" && d.nextRadius && d.center) next = { type: "nearby", clat: d.center.lat, clng: d.center.lng, radius: d.nextRadius };
      setCont(next);
      setFullMode(true);
      if (!more && rs.length === 0)
        setError('Não encontrei empresas para essa busca. Tente o segmento + cidade (ex.: "restaurante Sorocaba").');
    } catch {
      setError("Falha de conexão. Tente de novo.");
    } finally {
      setLoadingAll(false);
      setLoadingMore(false);
    }
  }

  async function runAudit(placeId: string) {
    setError("");
    setLoading(true);
    setCandidates([]);
    setFullResults([]);
    setFullMode(false);
    setCont(null);
    try {
      const res = await fetch(`/api/audit?placeId=${encodeURIComponent(placeId)}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.message ?? "Não foi possível auditar agora.");
        return;
      }
      setReport(data.report);
    } catch {
      setError("Falha de conexão. Tente de novo.");
    } finally {
      setLoading(false);
    }
  }

  const extUrl = extensionUrl;

  if (v2) {
    const list = fullMode ? fullResults : candidates;
    const pl = report?.place;
    const fracos = report ? report.checks.filter((c) => c.status !== "ok" && !c.unknown).length : 0;
    const motivo = pl ? [
      isIncomplete(pl) ? "análise incompleta" : report!.score >= 75 ? "perfil bom" : report!.score >= 50 ? "perfil razoável" : "perfil fraco",
      pl.website ? null : "sem site",
      typeof pl.reviewCount === "number" ? (pl.reviewCount < 20 ? "poucas avaliações" : `${pl.reviewCount.toLocaleString("pt-BR")} avaliações`) : null,
    ].filter(Boolean).join(", ") : "";
    return (
      <>
        <PageHead
          title="Pré-análise de perfil de terceiros"
          sub="Busque a empresa pelo nome, escolha o local certo e veja o que melhorar na ficha do Google, com nota e lista de prioridades. A análise lê apenas dados públicos do Google Maps."
        >
          {report && pl && (
            <>
              <button className="btn a" onClick={() => setPipeOpen(true)}>+ Adicionar ao Pipeline</button>
              <Link className="btn" href={`/propostas?cliente=${encodeURIComponent(pl.name)}`}>Gerar proposta</Link>
              <button className="btn" onClick={() => setReportOpen(true)}>Gerar relatório</button>
            </>
          )}
        </PageHead>

        <div className="row c2" style={{ alignItems: "stretch" }}>
          <div className="g" style={{ marginBottom: 0 }}>
            <b style={{ fontSize: 13, fontWeight: 500 }}>É o seu próprio perfil? A Análise Completa é mais detalhada.</b>
            <div className="lab" style={{ fontSize: 11.5, lineHeight: 1.5, marginTop: 4 }}>
              Esta pré-análise usa apenas dados públicos do Google Maps: ótima para analisar qualquer empresa, inclusive a de clientes em prospecção. Para um perfil que você conecta, a{" "}
              <Link href="/checklist" style={{ color: "var(--acc)" }}>Análise Completa</Link> lê os dados reais da conta.
            </div>
          </div>
          <div className="g" style={{ marginBottom: 0, display: "flex", gap: 12, alignItems: "center" }}>
            <div style={{ flex: 1 }}>
              <b style={{ fontSize: 13, fontWeight: 500 }}>Quer dados ainda mais profundos?</b>
              <div className="lab" style={{ fontSize: 11.5, lineHeight: 1.5, marginTop: 4 }}>
                Instale a extensão do Chrome (opcional) para a Pré-análise ler também datas de fotos, respostas a avaliações, postagens e atributos direto da página do Google.
              </div>
            </div>
            <a className="btn l" href={extUrl || "/extensao"} target={extUrl ? "_blank" : undefined} rel="noopener noreferrer">Instalar extensão</a>
          </div>
        </div>

        {!report && (
          <div className="g" style={{ marginBottom: 14 }}>
            <b style={{ fontSize: 13, fontWeight: 500 }}>Buscar empresa, rua ou bairro</b>
            <div style={{ display: "flex", gap: 8, marginTop: 8, alignItems: "center", flexWrap: "wrap" }}>
              <div style={{ flex: 1, minWidth: 220, position: "relative" }}>
                <input
                  className="in"
                  style={{ margin: 0 }}
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setFullMode(false);
                    setFullResults([]);
                    setCont(null);
                  }}
                  onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                  placeholder="Ex.: Buffet na Av. São Paulo, Sorocaba"
                />
                {suggesting && <span className="lab" style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", fontSize: 11 }}>buscando…</span>}
              </div>
              <button className="btn l" onClick={useMyLocation} disabled={locating} title="Priorizar empresas perto de você" style={geo ? { borderColor: "var(--acc2)", color: "var(--acc)" } : undefined}>
                <svg viewBox="0 0 24 24" width={14} height={14} fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 21s-7-5.5-7-11a7 7 0 0114 0c0 5.5-7 11-7 11z" /><circle cx="12" cy="10" r="2.5" /></svg>
                {locating ? "Localizando…" : geo ? "Perto de você" : "Perto de mim"}
              </button>
              <button className="btn" onClick={handleSearch} disabled={loading || !query.trim()}>{loading ? "Buscando…" : "Buscar"}</button>
            </div>
            {manualSearch && (
              <div style={{ fontSize: 11.5, marginTop: 6, color: "#b45309" }}>
                As sugestões automáticas estão indisponíveis agora. Digite o nome com a cidade e clique em Buscar.
              </div>
            )}
            <div className="lab" style={{ fontSize: 11, marginTop: 6 }}>
              Os resultados aparecem <b style={{ color: "var(--ink)", fontWeight: 500 }}>na hora</b> enquanto você digita. Toque em{" "}
              <b style={{ color: "var(--ink)", fontWeight: 500 }}>Perto de mim</b> para priorizar as empresas da sua região, ou digite a cidade/rua junto.
            </div>

            {list.length > 0 && (
              <>
                <div className="lab" style={{ fontSize: 12, marginTop: 12 }}>
                  {fullMode
                    ? `Todas as empresas encontradas (${fullResults.length})${geo ? " · perto de você" : ""}. Toque para analisar:`
                    : `Toque na empresa para começar a análise${geo ? " · priorizando perto de você" : ""}:`}
                </div>
                {list.map((c) => (
                  <button key={c.placeId} className="s t3cand" onClick={() => runAudit(c.placeId)}>
                    <b>{c.name}</b>
                    <span>{c.address}</span>
                  </button>
                ))}
                {!fullMode && (
                  <button onClick={() => searchAll()} disabled={loadingAll} style={{ fontSize: 12, color: "var(--acc)", marginTop: 10, cursor: "pointer", background: "none", border: 0, padding: 0, fontFamily: "inherit" }}>
                    {loadingAll ? "Carregando…" : "Ver todas as empresas desta busca →"}
                  </button>
                )}
                {fullMode && cont && (
                  <div style={{ textAlign: "center", marginTop: 10 }}>
                    <button className="btn l" onClick={() => searchAll(cont)} disabled={loadingMore}>{loadingMore ? "Carregando…" : "Carregar mais empresas"}</button>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {notConfigured && (
          <div className="g" style={{ marginBottom: 14 }}>
            <b style={{ fontSize: 13, fontWeight: 500, color: "#b45309" }}>Chave da Google Places API não configurada.</b>
            <div className="lab" style={{ fontSize: 11.5, marginTop: 4 }}>
              Adicione a variável <code>GOOGLE_PLACES_API_KEY</code> no ambiente para ativar a auditoria com dados reais.
            </div>
          </div>
        )}

        {error && <p className="t3err" style={{ marginBottom: 14 }}>{error}</p>}
        {loading && !report && <p className="lab" style={{ fontSize: 12, marginBottom: 14 }}>Analisando…</p>}

        {report && fromExtension && (
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 14 }}>
            <span className="cp" style={{ whiteSpace: "normal" }}>Pré-análise profunda via extensão do Chrome: inclui avaliações, fotos, postagens e atributos</span>
            {report.confirmed ? (
              <span className="cp" style={{ whiteSpace: "normal" }}>Dados confirmados pela API oficial do Google (Maps)</span>
            ) : (
              <span className="cp w" style={{ whiteSpace: "normal" }}>Dados lidos do painel. Para confirmação total, abra a empresa no Google Maps e analise por lá.</span>
            )}
          </div>
        )}

        {report && <Report v2 report={report} scanId={scanId} onCompetitors={setCompetitors} onReset={() => { setReport(null); setQuery(""); setFromExtension(false); }} />}

        {report && reportOpen && <ProspectReportModal report={report} competitors={competitors} onClose={closeReport} />}

        {report && pl && pipeOpen && (
          <AddToPipelineModal
            key={pl.placeId ?? pl.name}
            open
            onClose={() => setPipeOpen(false)}
            seed={{
              empresa: pl.name,
              telefone: pl.phone,
              placeId: pl.placeId,
              nota: leadScore({ score: isIncomplete(pl) ? null : report.score, hasWebsite: !!pl.website, reviews: typeof pl.reviewCount === "number" ? pl.reviewCount : null, rating: typeof pl.rating === "number" && pl.rating > 0 ? pl.rating : null }),
              notaMotivo: motivo,
              obs: [
                isIncomplete(pl) ? `Pré-análise incompleta, sem nota (${fracos} ponto(s) a melhorar já identificados).` : `Pré-análise: nota do perfil ${report.score}/100 (${fracos} ponto(s) a melhorar).`,
                report.priorities.length ? `O que melhorar: ${report.priorities.slice(0, 5).join(" | ")}` : "",
                pl.placeId ? `Link da pré-análise: /auditoria?placeId=${pl.placeId}` : "",
              ].filter(Boolean).join("\n"),
            }}
          />
        )}
      </>
    );
  }

  return (
    <div className="space-y-6">
      {/* Extensão opcional para dados ainda mais profundos */}
      <div className="flex flex-col gap-3 rounded-2xl border border-brand/30 bg-brand/5 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand/10 text-brand-2">🧩</span>
          <div>
            <p className="text-sm font-semibold">Quer dados ainda mais profundos?</p>
            <p className="text-xs text-muted">
              Instale a extensão do Chrome (opcional) para a Pré-análise ler também posts, perguntas e
              respostas e atributos direto da página do Google — o máximo de precisão.
            </p>
          </div>
        </div>
        <a href={extUrl || "/extensao"} target={extUrl ? "_blank" : undefined} rel="noopener noreferrer"
          className="shrink-0 rounded-xl bg-brand px-4 py-2 text-center text-sm font-semibold text-white transition hover:opacity-90">
          Instalar extensão
        </a>
      </div>

      {!report && (
        <div className="rounded-3xl border border-border bg-white card-soft p-5">
          <label className="mb-2 block text-sm font-medium">Buscar empresa, rua ou bairro</label>
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <input
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  // Voltou a digitar: sai do modo "ver todas" e volta ao ao vivo.
                  setFullMode(false);
                  setFullResults([]);
                  setCont(null);
                }}
                onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                placeholder="Ex.: Buffet na Av. São Paulo, Sorocaba"
                className="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 pr-9 text-sm outline-none focus:border-brand"
              />
              {suggesting && (
                <span className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin rounded-full border-2 border-brand/30 border-t-brand" />
              )}
            </div>
            <button
              onClick={useMyLocation}
              disabled={locating}
              title="Priorizar empresas perto de você"
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium transition disabled:opacity-60 ${
                geo ? "border-brand bg-brand/10 text-brand-2" : "border-border text-muted hover:bg-surface-2"
              }`}
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 21s-7-5.5-7-11a7 7 0 0114 0c0 5.5-7 11-7 11z" />
                <circle cx="12" cy="10" r="2.5" />
              </svg>
              {locating ? "Localizando…" : geo ? "Perto de você ✓" : "Perto de mim"}
            </button>
          </div>
          {manualSearch && (
            <p className="mt-2 text-xs font-medium text-accent">
              As sugestões automáticas estão indisponíveis agora. Digite o nome com a cidade e clique em Buscar.
            </p>
          )}
          <p className="mt-2 text-xs text-muted">
            Os resultados aparecem <strong>na hora</strong> enquanto você digita. Toque em{" "}
            <strong>Perto de mim</strong> para priorizar as empresas da sua região — ou digite a cidade/rua junto.
          </p>
        </div>
      )}

      {notConfigured && (
        <div className="rounded-xl border border-accent/40 bg-accent/10 p-4 text-sm">
          <p className="font-medium text-accent">Chave da Google Places API não configurada.</p>
          <p className="mt-1 text-muted">
            Adicione a variável <code className="rounded bg-surface-2 px-1">GOOGLE_PLACES_API_KEY</code> no
            ambiente para ativar a auditoria com dados reais.
          </p>
        </div>
      )}

      {error && <p className="text-sm text-red-400">{error}</p>}

      {!report && (fullMode ? fullResults.length > 0 : candidates.length > 0) && (
        <div className="space-y-2">
          <p className="text-sm text-muted">
            {fullMode
              ? `Todas as empresas encontradas (${fullResults.length})${geo ? " · perto de você" : ""} — toque para analisar:`
              : `Toque na empresa para começar a análise${geo ? " · priorizando perto de você" : ""}:`}
          </p>
          {(fullMode ? fullResults : candidates).map((c) => (
            <button
              key={c.placeId}
              onClick={() => runAudit(c.placeId)}
              className="block w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-left text-sm transition hover:border-brand/50"
            >
              <span className="block font-medium">{c.name}</span>
              <span className="text-xs text-muted">{c.address}</span>
            </button>
          ))}

          {/* Autocomplete traz só ~5: botão para ver TODAS (rua/avenida/segmento). */}
          {!fullMode && (
            <button
              onClick={() => searchAll()}
              disabled={loadingAll}
              className="mt-1 flex w-full items-center justify-center gap-1.5 rounded-lg border border-brand/40 bg-brand/5 px-3 py-2.5 text-sm font-semibold text-brand-2 transition hover:bg-brand/10 disabled:opacity-60"
            >
              {loadingAll ? "Carregando…" : "Ver todas as empresas desta busca →"}
            </button>
          )}

          {/* Continuação: próxima página (texto) ou raio maior (perto). */}
          {fullMode && cont && (
            <button
              onClick={() => searchAll(cont)}
              disabled={loadingMore}
              className="mt-1 flex w-full items-center justify-center gap-1.5 rounded-lg border border-border bg-white px-3 py-2.5 text-sm font-semibold text-foreground transition hover:bg-surface-2 disabled:opacity-60"
            >
              {loadingMore ? "Carregando…" : "Carregar mais empresas"}
            </button>
          )}
        </div>
      )}

      {report && fromExtension && (
        <div className="space-y-2">
          <div className="rounded-xl border border-brand/30 bg-brand/5 p-3 text-xs text-brand-2">
            🧩 Pré-análise profunda via extensão do Chrome — inclui avaliações, fotos, postagens e atributos.
          </div>
          {report.confirmed ? (
            <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">
              <span>✓</span> Dados confirmados pela API oficial do Google (Maps) — garantia de assertividade.
            </div>
          ) : (
            <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              ⚠️ Dados lidos do painel. Para confirmação total, abra a empresa no <strong>Google Maps</strong> e analise por lá.
            </div>
          )}
        </div>
      )}
      {report && <Report report={report} scanId={scanId} onReset={() => { setReport(null); setQuery(""); setFromExtension(false); }} />}
    </div>
  );
}

// Monta o nicho padrão para o Ranking de concorrentes: categoria do negócio
// + cidade (extraída do endereço). Assim o campo reflete a busca local
// ("Restaurante em Sorocaba") em vez de só a categoria solta.
function defaultNiche(place: AuditReport["place"]): string {
  const base = (place.primaryType && !/aliment|servi|estabele|empresa/i.test(place.primaryType)
    ? place.primaryType
    : (place.name || "").split(/[\s|–-]/)[0]) || "";
  // Endereço BR: "..., Centro, Sorocaba - SP, 18000-000" → pega "Sorocaba".
  const city = place.address
    ? (place.address.match(/,\s*([^,]+?)\s*-\s*[A-Z]{2}\b/)?.[1] || "").trim()
    : "";
  const kw = base.trim();
  return kw && city ? `${kw} em ${city}` : kw;
}

function Report({ report, onReset, scanId, v2, onCompetitors }: { report: AuditReport; onReset: () => void; scanId: string | null; v2?: boolean; onCompetitors?: (c: NonNullable<AuditReport["competitors"]>) => void }) {
  const color = isIncomplete(report.place) ? "text-muted" :
    report.score >= 75 ? "text-brand-2" : report.score >= 50 ? "text-accent" : "text-red-400";
  const ring = isIncomplete(report.place) ? "#6b7280" :
    report.score >= 75 ? "#34a853" : report.score >= 50 ? "#fbbc05" : "#f87171";

  const p = report.place;
  const hasCoords = typeof p.lat === "number" && typeof p.lng === "number";
  const incomplete = isIncomplete(p);
  const label = incomplete ? "Incompleta" : report.score >= 75 ? "Bom" : report.score >= 50 ? "Razoável" : "Fraco";

  if (v2) {
    const tone = incomplete ? "#6b7280" : report.score >= 75 ? "#059669" : report.score >= 50 ? "#d97706" : "#e11d48";
    const chip = incomplete ? "cp w" : report.score >= 75 ? "cp" : report.score >= 50 ? "cp w" : "cp b";
    const kw = defaultNiche(p);
    return (
      <>
        {incomplete && <IncompleteNote place={p} />}
        <div className="row t3grid" style={{ gridTemplateColumns: "1.1fr 1fr", alignItems: "start" }}>
          <div>
            <div className="g" style={{ marginBottom: 14, padding: 12 }}>
              <div className="hd" style={{ padding: "2px 4px 8px" }}>
                <b style={{ fontSize: 13, fontWeight: 500 }}>Localização</b>
                <span className="lab" style={{ fontSize: 11 }}>Pré-análise · dados públicos do Google</span>
              </div>
              {hasCoords ? (
                <div style={{ borderRadius: 16, overflow: "hidden" }}>
                  <LocationsMap height={250} points={[{ title: p.name, lat: p.lat!, lng: p.lng!, active: true, detail: "Empresa analisada" }]} />
                </div>
              ) : (
                <div className="s" style={{ height: 250, display: "grid", placeItems: "center", fontSize: 12, color: "var(--mut)" }}>Sem coordenadas públicas para este local.</div>
              )}
            </div>
            <div className="row c2" style={{ marginBottom: 0 }}>
              <div className="g" style={{ textAlign: "center" }}>
                <h3 style={{ textAlign: "left" }}>Pontuação Geral</h3>
                <div className="lab" style={{ fontSize: 10.5, textAlign: "left" }}>Desempenho do perfil</div>
                <svg viewBox="0 0 220 122" style={{ width: "80%", display: "block", margin: "10px auto 0" }}>
                  <path d="M22 112 A88 88 0 0 1 198 112" fill="none" stroke="var(--track)" strokeWidth="24" />
                  <path d="M22 112 A88 88 0 0 1 198 112" fill="none" stroke={tone} strokeWidth="24" strokeDasharray="277" strokeDashoffset={277 - (277 * (incomplete ? 0 : Math.max(0, Math.min(100, report.score)))) / 100} />
                </svg>
                <div style={{ marginTop: -36, fontSize: 30, color: tone }}>{incomplete ? "Sem nota" : report.score}</div>
                <span className={chip}>{label.toUpperCase()}</span>
                {!incomplete && report.cap && <div className="lab" style={{ fontSize: 11.5, lineHeight: 1.45, marginTop: 8 }}>Nota limitada a {report.cap.max}: {report.cap.reasons.join(", ")}.</div>}
                {!incomplete && !!report.fill?.total && <div style={{ fontSize: 12, marginTop: 8 }} title={report.fill.missing.length ? `Falta: ${report.fill.missing.join(", ")}` : undefined}><b style={{ fontWeight: 500 }}>Preenchimento: {report.fill.done} de {report.fill.total}</b> itens que o Google pede</div>}
                {!incomplete && <div className="lab" style={{ fontSize: 10.5, lineHeight: 1.45, marginTop: 6 }}>Critério GMN. Não é a &ldquo;Força do perfil&rdquo; do Google, que mede só o preenchimento e aparece apenas para o dono.</div>}
              </div>
              <div className="g">
                <h3>Pontuação Detalhada</h3>
                {[
                  { n: report.checks.filter((c) => c.status === "fail" && !c.unknown).length, label: "Fraco", sub: "Métricas que precisam de atenção", c: "#dc2626" },
                  { n: report.checks.filter((c) => c.status === "warn" && !c.unknown).length, label: "Razoável", sub: "Métricas com potencial de melhoria", c: "#d97706" },
                  { n: report.checks.filter((c) => c.status === "ok" && !c.unknown).length, label: "Bom", sub: "Métricas em excelente estado", c: "#059669" },
                ].map((r, i) => (
                  <div key={r.label} className="s" style={{ display: "grid", gridTemplateColumns: "38px 1fr", gap: 10, alignItems: "center", marginTop: i === 0 ? 10 : 8 }}>
                    <b style={{ display: "grid", placeItems: "center", width: 38, height: 38, borderRadius: 99, background: r.c, color: "#fff", fontSize: 15 }}>{r.n}</b>
                    <div><div style={{ fontSize: 13, fontWeight: 500, color: "var(--ink)" }}>{r.label}</div><span>{r.sub}</span></div>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <PlaceCardV2 place={p} score={incomplete ? null : report.score} label={label} chip={chip} />
        </div>

        {scanId && <Competitors v2 onLoaded={onCompetitors} scanId={scanId} defaultKeyword={kw} />}

        <div className="row t3grid" style={{ gridTemplateColumns: report.priorities.length > 0 ? "1fr 1.3fr" : "1fr", alignItems: "start" }}>
          {report.priorities.length > 0 && (
            <div className="g">
              <h3>O que melhorar primeiro</h3>
              <div style={{ marginTop: 4 }}>
                {report.priorities.slice(0, 5).map((tip, i) => {
                  const c = report.checks.find((x) => x.tip === tip);
                  return (
                    <div key={i} className="cli" style={{ gridTemplateColumns: "20px 1fr", padding: "9px 0", alignItems: "start" }}>
                      <b style={{ color: "var(--acc)", fontWeight: 600 }}>{i + 1}.</b>
                      <span>{tip}{c ? <small>{c.label} · {c.detail}</small> : null}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          <div className="g">
            <h3>Checklist completo</h3>
            <div style={{ marginTop: 6 }}>
              {report.checks.map((c) => <CheckRowV2 key={c.key} c={c} />)}
            </div>
          </div>
        </div>

        <button className="btn l" onClick={onReset}>← Analisar outra empresa</button>
      </>
    );
  }

  return (
    <div className="space-y-6">
      {incomplete && <IncompleteNote place={p} />}
      {/* Mapa + card detalhado do perfil (pré-análise) */}
      <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
        <div className="overflow-hidden rounded-3xl border border-border bg-white card-soft">
          <div className="flex items-center justify-between border-b border-border/60 px-5 py-3">
            <p className="text-sm font-semibold">Localização</p>
            <span className="text-xs text-muted">Pré-análise · dados públicos do Google</span>
          </div>
          <div className="p-3">
            {hasCoords ? (
              <LocationsMap points={[{ title: p.name, lat: p.lat!, lng: p.lng!, active: true, detail: "Empresa analisada" }]} />
            ) : (
              <div className="grid h-full min-h-[280px] place-items-center rounded-2xl border border-dashed border-border bg-surface-2 text-sm text-muted">
                Sem coordenadas públicas para este local.
              </div>
            )}
          </div>
        </div>

        <PlaceCard place={p} score={report.score} scoreColor={color} ring={ring} label={label} />
      </div>

      {/* Termômetro + pontuação detalhada */}
      <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
        <div className="flex flex-col items-center rounded-3xl border border-border bg-white p-6 card-soft">
          <p className="font-display text-lg font-bold">Pontuação Geral</p>
          <p className="text-xs text-muted">Desempenho do perfil</p>
          <Gauge value={incomplete ? 0 : report.score} />
          <p className="-mt-2 text-4xl font-bold" style={{ color: ring }}>{incomplete ? "Sem nota" : report.score}</p>
          <span className="mt-2 rounded-full border px-4 py-1 text-xs font-bold uppercase tracking-wide" style={{ borderColor: `${ring}66`, background: `${ring}14`, color: ring }}>{label}</span>
        </div>
        <div className="rounded-3xl border border-border bg-white p-6 card-soft">
          <p className="mb-4 text-center font-display text-lg font-bold">Pontuação Detalhada</p>
          <ul className="space-y-3">
            {[
              { n: report.checks.filter((c) => c.status === "fail" && !c.unknown).length, label: "Fraco", sub: "Métricas que precisam de atenção", c: "#dc2626" },
              { n: report.checks.filter((c) => c.status === "warn" && !c.unknown).length, label: "Razoável", sub: "Métricas com potencial de melhoria", c: "#d97706" },
              { n: report.checks.filter((c) => c.status === "ok" && !c.unknown).length, label: "Bom", sub: "Métricas em excelente estado", c: "#059669" },
            ].map((r) => (
              <li key={r.label} className="flex items-center gap-3 rounded-2xl border border-border/70 p-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-base font-bold text-white shadow" style={{ background: r.c }}>{r.n}</span>
                <span><span className="block text-sm font-semibold">{r.label}</span><span className="block text-xs text-muted">{r.sub}</span></span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Concorrentes e segmento (raio de 3 km) — como o GBP */}
      {scanId && (
        <Competitors scanId={scanId} defaultKeyword={defaultNiche(report.place)} />
      )}

      {report.priorities.length > 0 && (
        <div className="rounded-3xl border border-border bg-white card-soft p-5">
          <h3 className="mb-3 font-semibold">O que melhorar primeiro</h3>
          <ol className="space-y-2">
            {report.priorities.slice(0, 5).map((p, i) => (
              <li key={i} className="flex gap-2 text-sm text-muted">
                <span className="font-semibold text-brand">{i + 1}.</span>
                {p}
              </li>
            ))}
          </ol>
        </div>
      )}

      <div className="rounded-3xl border border-border bg-white card-soft p-5">
        <h3 className="mb-3 font-semibold">Checklist completo</h3>
        <div className="space-y-2">
          {report.checks.map((c) => (
            <CheckRow key={c.key} c={c} />
          ))}
        </div>
      </div>

      <button
        onClick={onReset}
        className="rounded-lg border border-border px-4 py-2 text-sm text-muted transition hover:bg-surface"
      >
        ← Analisar outra empresa
      </button>
    </div>
  );
}

function IncompleteNote({ place }: { place: PlaceData }) {
  const { outdated, missing } = incompleteReason(place);
  return (
    <div role="status" style={{ background: "#fffbeb", border: "1px solid #fcd34d", color: "#78350f", borderRadius: 14, padding: "12px 16px", marginBottom: 14, fontSize: 13, lineHeight: 1.5 }}>
      {outdated ? (
        <>
          <b>Sem nota: a extensão deste navegador está desatualizada.</b> Esta versão não lê todas as seções da ficha, e a nota sairia alta demais. Atualize a extensão, recarregue o Google Maps e analise de novo. <a href="/extensao" style={{ textDecoration: "underline", fontWeight: 600 }}>Ver como atualizar</a>
        </>
      ) : (
        <>
          <b>Análise incompleta: sem nota.</b> Não foi possível ler: <b>{missing.join(", ")}</b>. Sem isso a nota sairia alta demais. Confira se você entrou na sua conta Google, recarregue a ficha no Google Maps, analise de novo e não mexa na aba até terminar.
        </>
      )}
    </div>
  );
}

function Competitors({ scanId, defaultKeyword, v2, onLoaded }: { scanId: string; defaultKeyword: string; v2?: boolean; onLoaded?: (c: NonNullable<AuditReport["competitors"]>) => void }) {
  const [c, setC] = useState<NonNullable<AuditReport["competitors"]> | null>(null);
  const [kw, setKw] = useState(defaultKeyword);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [credits, setCredits] = useState<number | null>(null);
  const [expanded, setExpanded] = useState(false);

  async function run() {
    if (!kw.trim()) return;
    setBusy(true); setErr("");
    try {
      const res = await fetch("/api/extension/competitors", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ scanId, keyword: kw.trim() }) });
      const d = await res.json();
      if (!res.ok) { setErr(d.detail ?? d.error ?? "Não foi possível."); if (typeof d.credits === "number") setCredits(d.credits); return; }
      setC(d.competitors); onLoaded?.(d.competitors); if (typeof d.credits === "number") setCredits(d.credits);
    } finally { setBusy(false); }
  }

  const points = c ? c.list.filter((x) => x.lat).map((x) => ({ title: x.name, lat: x.lat, lng: x.lng, active: !!x.isMe, detail: `#${x.rank} no Maps` })) : [];

  if (v2) {
    const paid = c ? c.list.filter((x) => x.isPaid) : [];
    const organicAll = c ? c.list.filter((x) => !x.isPaid) : [];
    const organic = expanded ? organicAll : organicAll.slice(0, 5);
    return (
      <div className="g" style={{ marginBottom: 14 }}>
        <h3>Ranking de concorrentes no Google Maps</h3>
        <div className="lab" style={{ fontSize: 11.5, marginTop: 3 }}>Veja quem o Google mostra primeiro no nicho e quem paga anúncio. Cada consulta usa <b style={{ color: "var(--ink)", fontWeight: 500 }}>1 crédito</b>.</div>
        <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 10, flexWrap: "wrap" }}>
          <span className="lab" style={{ fontSize: 11.5 }}>Nicho / busca:</span>
          <input className="in" style={{ flex: 1, margin: 0, minWidth: 220, width: "auto" }} value={kw} onChange={(e) => setKw(e.target.value)} onKeyDown={(e) => e.key === "Enter" && run()} placeholder="ex.: buffet para casamentos em Sorocaba" />
          <button className="btn" onClick={run} disabled={busy || !kw.trim()}>{busy ? "Buscando…" : c ? "Atualizar (1 crédito)" : "Ver concorrentes (1 crédito)"}</button>
        </div>
        {credits != null && <div className="lab" style={{ fontSize: 11, marginTop: 5 }}>Créditos restantes: <b style={{ color: "var(--ink)" }}>{credits}</b></div>}
        {err && <p className="t3err" style={{ marginTop: 6 }}>{err}</p>}

        {c && (
          <>
            <p style={{ fontSize: 13, marginTop: 12 }}>
              {c.myRank
                ? <>A empresa aparece em <b style={{ fontWeight: 600, color: c.myRank <= 3 ? "#059669" : c.myRank <= 10 ? "#d97706" : "#e11d48" }}>{c.myRank}º lugar</b> no Google Maps para &ldquo;{c.keyword}&rdquo;.</>
                : <>A empresa <b style={{ fontWeight: 600, color: "#e11d48" }}>não aparece no top {c.total}</b> do Google Maps para &ldquo;{c.keyword}&rdquo;.</>}
              {c.segmentAvg != null && <> Nota média dos primeiros colocados: <b style={{ fontWeight: 600 }}>{c.segmentAvg}★</b>.</>}
            </p>
            <div className="row c2" style={{ margin: "12px 0 0", alignItems: "start" }}>
              <div>
                {paid.length > 0 && (
                  <>
                    <b style={{ fontSize: 12.5, fontWeight: 500 }}>Patrocinados (Google Ads)</b>
                    {paid.map((x) => <CompRowV2 key={"p" + x.rank + x.name} x={x} />)}
                  </>
                )}
                <b style={{ fontSize: 12.5, fontWeight: 500, display: "block", marginTop: paid.length > 0 ? 14 : 0 }}>Resultados orgânicos (top {expanded ? organicAll.length : Math.min(5, organicAll.length)})</b>
                {organic.map((x, i) => <CompRowV2 key={"o" + x.rank + x.name} x={x} pos={i + 1} />)}
                {organicAll.length > 5 && (
                  <div style={{ textAlign: "center", marginTop: 10 }}>
                    <button className="btn l" style={{ padding: "6px 14px", fontSize: 11.5 }} onClick={() => setExpanded((v) => !v)}>
                      {expanded ? "Ver menos" : `Ver mais ${organicAll.length - 5} empresas`}
                      <svg className="chv" viewBox="0 0 12 12" style={expanded ? { transform: "rotate(180deg)" } : undefined}><path d="M2.5 4.5L6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    </button>
                  </div>
                )}
              </div>
              <div>
                {points.length > 0 && (
                  <>
                    <b style={{ fontSize: 12.5, fontWeight: 500 }}>Mapa dos primeiros colocados (verde = a empresa)</b>
                    <div style={{ borderRadius: 16, overflow: "hidden", marginTop: 8 }}><LocationsMap points={points} height={260} /></div>
                  </>
                )}
                <div className="s" style={{ marginTop: points.length > 0 ? 10 : 0, fontSize: 11.5, lineHeight: 1.5 }}>
                  <b style={{ fontSize: 12 }}>Por que esses aparecem primeiro?</b>
                  O Google ranqueia por relevância, distância e proeminência (nota, avaliações, atividade). Quem está marcado como ANÚNCIO pagou para aparecer no topo.
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-3xl border border-border bg-white p-6 card-soft">
        <h3 className="font-display text-lg font-bold">Ranking de concorrentes no Google Maps</h3>
        <p className="mt-1 text-sm text-muted">Veja quem o Google mostra primeiro no nicho e quem paga anúncio. Cada consulta usa <strong>1 crédito</strong>.</p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted">Nicho / busca:</span>
          <input value={kw} onChange={(e) => setKw(e.target.value)} onKeyDown={(e) => e.key === "Enter" && run()}
            placeholder="ex.: buffet para casamentos em Sorocaba"
            className="min-w-[240px] flex-1 rounded-xl border border-border bg-surface-2 px-3 py-2 text-sm outline-none focus:border-brand" />
          <button onClick={run} disabled={busy || !kw.trim()} className="rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
            {busy ? "Buscando…" : c ? "Atualizar (1 crédito)" : "Ver concorrentes (1 crédito)"}
          </button>
        </div>
        {credits != null && <p className="mt-1 text-[11px] text-muted">Créditos restantes: <strong>{credits}</strong></p>}
        {err && <p className="mt-2 text-xs text-red-500">{err}</p>}

        {c && (
          <>
            <p className="mt-4 text-sm">
              {c.myRank
                ? <>A empresa aparece em <strong className={c.myRank <= 3 ? "text-emerald-600" : c.myRank <= 10 ? "text-amber-600" : "text-red-500"}>{c.myRank}º lugar</strong> no Google Maps para &ldquo;{c.keyword}&rdquo;.</>
                : <>A empresa <strong className="text-red-500">não aparece no top {c.total}</strong> do Google Maps para &ldquo;{c.keyword}&rdquo;.</>}
              {c.segmentAvg != null && <> Nota média dos primeiros colocados: <strong>{c.segmentAvg}★</strong>.</>}
            </p>
            {(() => {
              const paid = c.list.filter((x) => x.isPaid);
              const organicAll = c.list.filter((x) => !x.isPaid);
              const organic = expanded ? organicAll : organicAll.slice(0, 5);
              return (
                <>
                  {paid.length > 0 && (
                    <>
                      <p className="mb-2 mt-5 text-sm font-semibold">💳 Patrocinados (Google Ads)</p>
                      <ul className="space-y-2">{paid.map((x) => <CompRow key={"p" + x.rank + x.name} x={x} showRank={false} />)}</ul>
                    </>
                  )}
                  <p className="mb-2 mt-5 text-sm font-semibold">🌱 Resultados orgânicos (top {expanded ? organicAll.length : Math.min(5, organicAll.length)})</p>
                  <ul className="space-y-2">{organic.map((x, i) => <CompRow key={"o" + x.rank + x.name} x={x} pos={i + 1} showRank />)}</ul>
                  {organicAll.length > 5 && (
                    <button onClick={() => setExpanded((v) => !v)} className="mx-auto mt-3 flex items-center gap-1.5 rounded-full border border-border bg-white px-4 py-2 text-xs font-semibold text-brand-2 transition hover:bg-surface-2">
                      {expanded ? "Ver menos" : `Ver mais ${organicAll.length - 5} empresas`}
                      <svg viewBox="0 0 24 24" className={`h-4 w-4 transition-transform ${expanded ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M6 9l6 6 6-6" /></svg>
                    </button>
                  )}
                </>
              );
            })()}
            <div className="mt-4 rounded-xl border border-border/60 bg-surface-2 p-3 text-xs text-muted">
              <strong className="text-foreground">Por que esses aparecem primeiro?</strong> O Google ranqueia por <strong>relevância</strong>, <strong>distância</strong> e <strong>proeminência</strong> (nota, avaliações, atividade). Quem está marcado como <strong>ANÚNCIO</strong> pagou para aparecer no topo.
            </div>
          </>
        )}
      </div>

      {c && points.length > 0 && (
        <div className="overflow-hidden rounded-3xl border border-border bg-white card-soft">
          <div className="border-b border-border/60 px-5 py-3"><p className="text-sm font-semibold">Mapa dos primeiros colocados (verde = a empresa)</p></div>
          <div className="p-3"><LocationsMap points={points} height={320} /></div>
        </div>
      )}
    </div>
  );
}

type CompItem = NonNullable<AuditReport["competitors"]>["list"][number];


function CompRow({ x, pos, showRank }: { x: CompItem; pos?: number; showRank?: boolean }) {
  return (
    <li className={`flex items-center gap-3 rounded-2xl border p-3 ${x.isMe ? "border-emerald-400 bg-emerald-50 ring-1 ring-emerald-200" : "border-border/70 bg-white"}`}>
      {showRank && <span className="w-6 shrink-0 text-center text-lg font-bold text-foreground">{pos ?? x.rank}</span>}
      <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-surface-2">
        {x.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={x.image} alt="" className="h-full w-full object-cover" />
        ) : (
          <span className="text-sm font-bold text-muted">{(x.name || "?").slice(0, 1).toUpperCase()}</span>
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className={`truncate text-sm font-semibold ${x.isMe ? "text-emerald-700" : ""}`}>{x.isMe ? "⭐ " : ""}{x.name}</span>
          {x.isPaid && <span className="shrink-0 rounded-full bg-blue-600 px-2 py-0.5 text-[10px] font-bold text-white">ANÚNCIO</span>}
          {x.isMe && <span className="shrink-0 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">VOCÊ</span>}
        </span>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted">
          {x.rating ? <span className="font-semibold text-amber-600">{x.rating}★</span> : null}
          {x.reviewCount ? <span>{x.reviewCount.toLocaleString("pt-BR")} avaliações</span> : null}
          {x.category ? <span>· {x.category}</span> : null}
          {x.openNow != null && <span className={x.openNow ? "text-emerald-600" : "text-red-500"}>· {x.openNow ? "Aberto" : "Fechado"}</span>}
        </span>
        {x.snippet && <span className="mt-0.5 line-clamp-2 block text-[11px] italic text-muted">&ldquo;{x.snippet}&rdquo;</span>}
      </span>
    </li>
  );
}

function Gauge({ value }: { value: number }) {
  const v = Math.max(0, Math.min(100, value));
  const angle = -90 + (v / 100) * 180;
  const arc = (from: number, to: number, color: string) => {
    const r = 70, cx = 100, cy = 100;
    const a0 = (Math.PI * (180 + from * 1.8)) / 180;
    const a1 = (Math.PI * (180 + to * 1.8)) / 180;
    const x0 = cx + r * Math.cos(a0), y0 = cy + r * Math.sin(a0);
    const x1 = cx + r * Math.cos(a1), y1 = cy + r * Math.sin(a1);
    return <path d={`M ${x0} ${y0} A ${r} ${r} 0 0 1 ${x1} ${y1}`} stroke={color} strokeWidth="22" fill="none" />;
  };
  return (
    <svg viewBox="0 0 200 115" className="mt-3 w-full max-w-[260px]">
      {arc(0, 50, "#dc2626")}{arc(50, 75, "#f59e0b")}{arc(75, 100, "#059669")}
      <g transform={`rotate(${angle} 100 100)`}><path d="M 100 100 L 96 100 L 100 38 L 104 100 Z" fill="#1f2937" /></g>
      <circle cx="100" cy="100" r="8" fill="#1f2937" /><circle cx="100" cy="100" r="3.5" fill="#fff" />
    </svg>
  );
}

function PlaceCard({
  place,
  score,
  scoreColor,
  ring,
  label,
}: {
  place: PlaceData;
  score: number;
  scoreColor: string;
  ring: string;
  label: string;
}) {
  const operational = place.businessStatus === "OPERATIONAL" || !place.businessStatus;
  const photoSrc = place.photoUrl
    ? place.photoUrl
    : place.photoName
      ? `/api/audit/photo?name=${encodeURIComponent(place.photoName)}`
      : null;
  return (
    <div className="overflow-hidden rounded-3xl border border-border bg-white card-soft">
      <div className="h-24 w-full overflow-hidden bg-gradient-to-r from-brand/15 to-brand-2/15">
        {photoSrc && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photoSrc} alt="" className="h-full w-full object-cover" />
        )}
      </div>
      <div className="relative px-5 pb-5">
        <span className="absolute -top-7 left-5 grid h-14 w-14 place-items-center overflow-hidden rounded-full border-4 border-white bg-surface-2 shadow">
          {photoSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photoSrc} alt="" className="h-full w-full object-cover" />
          ) : (
            <GoogleG className="h-6 w-6" />
          )}
        </span>
        {/* Nota */}
        <div className="flex justify-end pt-3">
          <span className="rounded-full px-3 py-1 text-xs font-semibold" style={{ background: `${ring}1a`, color: ring }}>
            {isIncomplete(place) ? "Análise incompleta" : `Nota ${score} · ${label}`}
          </span>
        </div>

        <p className="mt-1 font-display text-lg font-bold leading-tight tracking-tight">{place.name}</p>

        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm">
          {typeof place.rating === "number" && place.rating > 0 && (
            <>
              <span className="font-semibold">{place.rating.toFixed(1)}</span>
              <Stars rating={place.rating} />
              {place.reviewCount ? <span className="text-muted">({place.reviewCount} avaliações)</span> : null}
            </>
          )}
          {place.priceLevel && <span className="text-muted">· {place.priceLevel}</span>}
        </div>

        {place.primaryType && (
          <p className="mt-1.5 inline-flex items-center gap-1.5 text-sm text-muted"><IconTag /> {place.primaryType}</p>
        )}

        <div className="mt-3 flex flex-wrap gap-2">
          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium ${operational ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>
            {operational ? "Ativo" : "Fechado permanentemente"}
          </span>
          {place.openNow != null && (
            <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium ${place.openNow ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
              {place.openNow ? "Aberto agora" : "Fechado agora"}
            </span>
          )}
        </div>

        {/* Botões */}
        <div className="mt-3 flex flex-wrap gap-2">
          {place.searchUri && (
            <a href={place.searchUri} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3 py-2 text-xs font-medium transition hover:bg-surface-2">
              <GoogleG className="h-4 w-4" /> Ver na Pesquisa
            </a>
          )}
          {place.googleMapsUri && (
            <a href={place.googleMapsUri} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3 py-2 text-xs font-medium transition hover:bg-surface-2">
              <span className="text-brand-2"><IconPin /></span> Ver no Maps
            </a>
          )}
        </div>

        {/* Dados */}
        <div className="mt-3 space-y-1.5 text-sm">
          {place.address && <InfoRow icon={<IconPin />} text={place.address} />}
          {place.phone && <InfoRow icon={<IconPhone />} text={place.phone} />}
          {place.website && (
            <InfoRow icon={<IconGlobe />} text={<a href={place.website} target="_blank" rel="noopener noreferrer" className="truncate text-brand-2 hover:underline">{place.website.replace(/^https?:\/\//, "")}</a>} />
          )}
        </div>

        {/* Horários */}
        {place.weekdayDescriptions && place.weekdayDescriptions.length > 0 && (
          <details className="mt-3 rounded-xl border border-border/60 bg-surface-2 p-3">
            <summary className="cursor-pointer text-xs font-medium">Horário de funcionamento</summary>
            <ul className="mt-2 space-y-0.5 text-xs text-muted">
              {place.weekdayDescriptions.map((d, i) => <li key={i}>{d}</li>)}
            </ul>
          </details>
        )}

        {/* Mini-stats */}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <MiniStat label="Fotos públicas" value={place.photoCount ?? 0} />
          <MiniStat label="Avaliações" value={place.reviewCount ?? 0} />
        </div>

        {place.description && (
          <div className="mt-3 rounded-xl border border-border/60 bg-surface-2 p-3">
            <p className="text-[11px] font-medium uppercase tracking-wide text-muted">Resumo do Google</p>
            <p className="mt-1 text-xs text-foreground/80">{place.description}</p>
          </div>
        )}
      </div>
    </div>
  );
}

function Stars({ rating }: { rating: number }) {
  const full = Math.floor(rating);
  const half = rating - full >= 0.5;
  return (
    <span className="inline-flex items-center">
      {[0, 1, 2, 3, 4].map((i) => (
        <svg key={i} viewBox="0 0 20 20" className="h-4 w-4" fill={i < full ? "#fbbc05" : i === full && half ? "url(#half2)" : "#dadce0"}>
          <defs><linearGradient id="half2"><stop offset="50%" stopColor="#fbbc05" /><stop offset="50%" stopColor="#dadce0" /></linearGradient></defs>
          <path d="M10 1.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L10 15l-5.2 2.6 1-5.8L1.5 7.7l5.9-.9L10 1.5z" />
        </svg>
      ))}
    </span>
  );
}

function InfoRow({ icon, text }: { icon: ReactNode; text: ReactNode }) {
  return (
    <div className="flex items-start gap-2 text-muted">
      <span className="mt-0.5 shrink-0 text-brand-2">{icon}</span>
      <span className="min-w-0 break-words">{text}</span>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-border/60 bg-surface-2 px-3 py-2 text-center">
      <p className="text-lg font-bold leading-none">{value}</p>
      <p className="mt-1 text-[11px] text-muted">{label}</p>
    </div>
  );
}

function GoogleG({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className}>
      <path fill="#4285F4" d="M45 24c0-1.6-.1-3.1-.4-4.5H24v9h11.8c-.5 2.7-2 5-4.4 6.6v5.5h7.1C42.7 36.9 45 31 45 24z" />
      <path fill="#34A853" d="M24 46c6 0 11-2 14.5-5.4l-7.1-5.5c-2 1.3-4.5 2.1-7.4 2.1-5.7 0-10.5-3.8-12.2-9H4.5v5.7C8 40.9 15.4 46 24 46z" />
      <path fill="#FBBC05" d="M11.8 28.2c-.4-1.3-.7-2.7-.7-4.2s.3-2.9.7-4.2v-5.7H4.5C3 17.1 2 20.4 2 24s1 6.9 2.5 9.9l7.3-5.7z" />
      <path fill="#EA4335" d="M24 10.8c3.2 0 6.1 1.1 8.4 3.3l6.3-6.3C35 4.1 30 2 24 2 15.4 2 8 7.1 4.5 14.1l7.3 5.7c1.7-5.2 6.5-9 12.2-9z" />
    </svg>
  );
}

const ico2 = "h-4 w-4";
function IconPin() { return <svg viewBox="0 0 24 24" className={ico2} fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 21s-7-5.5-7-11a7 7 0 1114 0c0 5.5-7 11-7 11z" /><circle cx="12" cy="10" r="2.5" /></svg>; }
function IconPhone() { return <svg viewBox="0 0 24 24" className={ico2} fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 16.9v3a2 2 0 01-2.2 2 19.8 19.8 0 01-8.6-3 19.5 19.5 0 01-6-6 19.8 19.8 0 01-3-8.7A2 2 0 014.1 2h3a2 2 0 012 1.7c.1 1 .4 1.9.7 2.8a2 2 0 01-.5 2.1L8.1 9.9a16 16 0 006 6l1.3-1.3a2 2 0 012.1-.4c.9.3 1.8.6 2.8.7a2 2 0 011.7 2z" /></svg>; }
function IconGlobe() { return <svg viewBox="0 0 24 24" className={ico2} fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a15 15 0 010 18M12 3a15 15 0 000 18" /></svg>; }
function IconTag() { return <svg viewBox="0 0 24 24" className={ico2} fill="none" stroke="currentColor" strokeWidth="2"><path d="M20.6 13.4l-7.2 7.2a2 2 0 01-2.8 0l-7-7A2 2 0 013 12.2V5a2 2 0 012-2h7.2a2 2 0 011.4.6l7 7a2 2 0 010 2.8z" /><circle cx="7.5" cy="7.5" r="1.5" fill="currentColor" /></svg>; }

function Thermometer({ status }: { status: "ok" | "warn" | "fail" }) {
  // Marcador na faixa Fraco/Razoável/Bom conforme o status (igual ao GBP).
  const pos = status === "fail" ? 16 : status === "warn" ? 50 : 84; // % da barra
  return (
    <div className="relative mt-2 w-full max-w-[280px]">
      <div className="absolute -top-2 -translate-x-1/2 text-[10px]" style={{ left: `${pos}%` }}>▼</div>
      <div className="flex h-2.5 overflow-hidden rounded-full">
        <span className="h-full" style={{ width: "40%", background: "#dc2626" }} />
        <span className="h-full" style={{ width: "30%", background: "#f59e0b" }} />
        <span className="h-full" style={{ width: "30%", background: "#059669" }} />
      </div>
      <div className="mt-0.5 flex justify-between text-[9px] text-muted"><span>Fraco</span><span>Razoável</span><span>Bom</span></div>
    </div>
  );
}

function CheckRow({ c }: { c: CheckResult }) {
  const icon = c.unknown ? "?" : c.status === "ok" ? "✓" : c.status === "warn" ? "!" : "✕";
  const cls = c.unknown
    ? "bg-neutral-300 text-neutral-700"
    : c.status === "ok" ? "bg-brand-2 text-white" : c.status === "warn" ? "bg-accent text-black" : "bg-red-400 text-white";
  return (
    <div className="flex items-start gap-3 rounded-lg border border-border bg-surface-2 p-3">
      <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full text-xs font-bold ${cls}`}>
        {icon}
      </span>
      <div className="flex-1">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">{c.label}</span>
          {c.unknown
            ? <span className="text-[10px] uppercase tracking-wide text-muted">não confirmado</span>
            : <span className="text-xs text-muted">{c.points}/{c.maxPoints}</span>}
        </div>
        <p className="text-xs text-muted">{c.detail}</p>
        {!c.unknown && <Thermometer status={c.status} />}
        {!c.unknown && c.status !== "ok" && <p className="mt-1.5 text-xs text-brand">{c.tip}</p>}
      </div>
    </div>
  );
}

/* ---------- Visual v2 (só renderização; a lógica é a mesma acima) ---------- */

function CompRowV2({ x, pos }: { x: CompItem; pos?: number }) {
  return (
    <div className="s auk" style={x.isMe ? { outline: "2px solid #16a34a" } : undefined}>
      {pos != null && <b className="aun">{pos}</b>}
      <span className="lgo" style={{ borderRadius: 10, width: 40, height: 40, flex: "none", ...(x.image ? { backgroundImage: `url(${x.image})`, backgroundSize: "cover", backgroundPosition: "center" } : {}) }}>
        {x.image ? null : (x.name || "?").slice(0, 1).toUpperCase()}
      </span>
      <div style={{ minWidth: 0 }}>
        <b style={{ fontSize: 13, ...(x.isMe ? { color: "#15803d" } : {}) }}>
          {x.name}
          {x.isPaid && <i className="aub" style={{ background: "#2563eb" }}>ANÚNCIO</i>}
          {x.isMe && <i className="aub" style={{ background: "#16a34a" }}>VOCÊ</i>}
        </b>
        <span>
          {x.rating ? <><em>{String(x.rating).replace(".", ",")}★</em>{" "}</> : null}
          {[
            x.reviewCount ? `${x.reviewCount.toLocaleString("pt-BR")} avaliações` : null,
            x.category || null,
          ].filter(Boolean).join(" · ")}
          {x.openNow != null && <> · <u style={x.openNow ? undefined : { color: "#be123c" }}>{x.openNow ? "Aberto" : "Fechado"}</u></>}
        </span>
        {x.snippet && <span style={{ display: "block", fontStyle: "italic", marginTop: 2 }}>&ldquo;{x.snippet}&rdquo;</span>}
      </div>
    </div>
  );
}

function PlaceCardV2({ place, score, label, chip }: { place: PlaceData; score: number | null; label: string; chip: string }) {
  const operational = place.businessStatus === "OPERATIONAL" || !place.businessStatus;
  const photoSrc = place.photoUrl
    ? place.photoUrl
    : place.photoName
      ? `/api/audit/photo?name=${encodeURIComponent(place.photoName)}`
      : null;
  const tk = { gridTemplateColumns: "22px 1fr", padding: "7px 0", fontSize: 12 } as const;
  return (
    <div className="g" style={{ padding: 0, overflow: "hidden" }}>
      <div style={{ height: 96, background: photoSrc ? `center / cover no-repeat url(${photoSrc})` : "linear-gradient(135deg,var(--accl,#8fd9cf),var(--acc))" }} />
      <div style={{ padding: "0 16px 16px", position: "relative" }}>
        <span className="lgo" style={{ width: 54, height: 54, borderWidth: 3, position: "absolute", top: -28, left: 16, ...(photoSrc ? { backgroundImage: `url(${photoSrc})` } : {}) }}>
          {photoSrc ? null : initialsOf(place.name)}
        </span>
        <div style={{ display: "flex", justifyContent: "flex-end", paddingTop: 10 }}><span className={chip}>{score == null ? "Análise incompleta" : `Nota ${score} · ${label}`}</span></div>
        <div style={{ fontSize: 18, fontWeight: 500, marginTop: 4 }}>{place.name}</div>
        {typeof place.rating === "number" && place.rating > 0 && (
          <div style={{ fontSize: 12.5 }}>
            <b style={{ fontWeight: 500 }}>{place.rating.toFixed(1).replace(".", ",")}</b>{" "}
            <span className="stars">{[0, 1, 2, 3, 4].map((i) => <span key={i} style={i < Math.round(place.rating!) ? undefined : { opacity: 0.3 }}>★</span>)}</span>{" "}
            {place.reviewCount ? <span className="lab">({place.reviewCount.toLocaleString("pt-BR")} avaliações)</span> : null}
            {place.priceLevel && <span className="lab"> · {place.priceLevel}</span>}
          </div>
        )}
        {place.primaryType && <div className="lab" style={{ fontSize: 11.5, marginTop: 3 }}>{place.primaryType}</div>}
        <div style={{ marginTop: 8, display: "flex", gap: 5, flexWrap: "wrap" }}>
          <span className={operational ? "cp" : "cp b"}>{operational ? "Ativo" : "Fechado permanentemente"}</span>
          {place.openNow != null && <span className={place.openNow ? "cp" : "cp w"}>{place.openNow ? "Aberto agora" : "Fechado agora"}</span>}
        </div>
        {(place.searchUri || place.googleMapsUri) && (
          <div style={{ display: "flex", gap: 6, margin: "12px 0" }}>
            {place.searchUri && <a className="btn l" href={place.searchUri} target="_blank" rel="noopener noreferrer" style={{ flex: 1, justifyContent: "center" }}>Ver na Pesquisa</a>}
            {place.googleMapsUri && <a className="btn l" href={place.googleMapsUri} target="_blank" rel="noopener noreferrer" style={{ flex: 1, justifyContent: "center" }}>Ver no Maps</a>}
          </div>
        )}
        {place.address && <div className="tk" style={tk}><span style={{ color: "var(--acc)" }}><IconPin /></span><span>{place.address}</span></div>}
        {place.phone && <div className="tk" style={tk}><span style={{ color: "var(--acc)" }}><IconPhone /></span><span>{place.phone}</span></div>}
        {place.website && (
          <div className="tk" style={tk}>
            <span style={{ color: "var(--acc)" }}><IconGlobe /></span>
            <a href={place.website} target="_blank" rel="noopener noreferrer" style={{ color: "var(--acc)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{place.website.replace(/^https?:\/\//, "")}</a>
          </div>
        )}
        {place.weekdayDescriptions && place.weekdayDescriptions.length > 0 && (
          <details className="s" style={{ marginTop: 8, fontSize: 12 }}>
            <summary style={{ cursor: "pointer", fontSize: 12, fontWeight: 500, color: "var(--ink)" }}>Horário de funcionamento</summary>
            <div style={{ marginTop: 6 }}>
              {place.weekdayDescriptions.map((d, i) => <span key={i} style={{ display: "block", fontSize: 11.5, lineHeight: 1.6 }}>{d}</span>)}
            </div>
          </details>
        )}
        <div className="s3" style={{ gridTemplateColumns: "1fr 1fr", marginTop: 8 }}>
          <div className="s" style={{ display: "block" }}><span>Fotos públicas</span><b>{place.photoCount ?? 0}</b></div>
          <div className="s" style={{ display: "block" }}><span>Avaliações</span><b>{(place.reviewCount ?? 0).toLocaleString("pt-BR")}</b></div>
        </div>
        {place.description && (
          <>
            <div className="lab" style={{ fontSize: 10.5, marginTop: 12 }}>Resumo do Google</div>
            <p style={{ fontSize: 12, lineHeight: 1.5, marginTop: 3 }}>{place.description}</p>
          </>
        )}
      </div>
    </div>
  );
}

function CheckRowV2({ c }: { c: CheckResult }) {
  const pos = c.status === "fail" ? 16 : c.status === "warn" ? 50 : 84;
  const dot = c.unknown ? "dot u" : c.status === "ok" ? "dot" : c.status === "warn" ? "dot w" : "dot b";
  return (
    <div className="s" style={{ display: "grid", gridTemplateColumns: "20px 1fr", gap: 10, marginTop: 8, padding: "10px 12px" }}>
      <span className={dot} style={c.unknown ? { background: "var(--line)", color: "var(--mut)" } : undefined}>{c.unknown ? "?" : c.status === "ok" ? "✓" : c.status === "warn" ? "!" : "×"}</span>
      <div>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
          <b style={{ fontSize: 13 }}>{c.label} {checkSource(c.key)
            ? <a className="lab" href={checkSource(c.key)} target="_blank" rel="noopener noreferrer" title="Ver na Central de Ajuda do Google" style={{ fontSize: 10.5, fontWeight: 400, textDecoration: "underline" }}>{checkOrigin(c.key)}</a>
            : <small className="lab" style={{ fontSize: 10.5, fontWeight: 400 }}>{checkOrigin(c.key)}</small>}</b>
          {c.unknown
            ? <span style={{ fontSize: 10, textTransform: "uppercase", letterSpacing: 0.4, color: "var(--mut)" }}>não confirmado</span>
            : <span>{c.points}/{c.maxPoints}</span>}
        </div>
        <span style={{ fontSize: 11.5 }}>{c.detail}</span>
        {!c.unknown && (
          <div style={{ position: "relative", maxWidth: 260, marginTop: 12 }}>
            <i style={{ position: "absolute", top: -10, left: `${pos}%`, transform: "translateX(-50%)", fontSize: 9, fontStyle: "normal", color: "var(--ink)" }}>▼</i>
            <div style={{ display: "flex", height: 8, borderRadius: 9, overflow: "hidden" }}>
              <i style={{ width: "40%", background: "#dc2626" }} /><i style={{ width: "30%", background: "#f59e0b" }} /><i style={{ width: "30%", background: "#059669" }} />
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: 2 }}>
              <span style={{ fontSize: 9 }}>Fraco</span><span style={{ fontSize: 9 }}>Razoável</span><span style={{ fontSize: 9 }}>Bom</span>
            </div>
          </div>
        )}
        {!c.unknown && c.status !== "ok" && <div style={{ fontSize: 11.5, color: "var(--acc)", marginTop: 6 }}>{c.tip}</div>}
      </div>
    </div>
  );
}
