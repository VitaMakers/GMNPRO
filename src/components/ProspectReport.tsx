import type { ReactNode } from "react";
import { checkOrigin } from "@/lib/audit";
import type { ProspectSnapshot, ProspectSection } from "@/lib/prospectReport";
import "./prospect-report.css";

export interface ProspectBranding { name?: string | null; logo_url?: string | null; color?: string | null; phone?: string | null; site?: string | null }

const n = (v: number) => v.toLocaleString("pt-BR");
const TONE = { ok: "#047857", warn: "#b45309", fail: "#be123c" } as const;
const WORD = { ok: "Bom", warn: "Pode melhorar", fail: "Precisa de atenção" } as const;

export default function ProspectReport({ snapshot: s, branding: b, createdAt }: { snapshot: ProspectSnapshot; branding: ProspectBranding | null; createdAt: string }) {
  const has = (k: ProspectSection) => s.sections.includes(k);
  const known = s.checks.filter((c) => !c.unknown);
  const todo = known.filter((c) => c.status !== "ok");
  const good = known.filter((c) => c.status === "ok");
  const unknown = s.checks.filter((c) => c.unknown);
  const accent = b?.color && /^#[0-9a-f]{3,8}$/i.test(b.color) ? b.color : "#047857";
  const p = s.place, r = s.reviews, c = s.competitors;
  const score = s.score;
  const tone = score == null ? "ok" : score >= 75 ? "ok" : score >= 50 ? "warn" : "fail";
  const facts: [string, ReactNode][] = ([
    ["Categoria", p.primaryType], ["Endereço", p.address], ["Telefone", p.phone], ["Site", p.website],
    ["Nota no Google", p.rating ? `${p.rating.toFixed(1).replace(".", ",")} de 5` : undefined],
    ["Avaliações", p.reviewCount != null ? n(p.reviewCount) : undefined],
    ["Fotos encontradas", p.photoCount ? n(p.photoCount) : undefined],
    ["Horário", p.weekdayDescriptions?.length ? p.weekdayDescriptions.map((d) => <span key={d} className="pr-line">{d}</span>) : undefined],
  ] as [string, ReactNode][]).filter(([, v]) => v);
  const reviewFacts = r ? [
    r.reviewsSampled ? `${n(r.reviewReplies ?? 0)} de ${n(r.reviewsSampled)} avaliações lidas têm resposta do proprietário.` : null,
    r.negTotal ? `${n(r.negReplied ?? 0)} de ${n(r.negTotal)} avaliações de 1 a 3 estrelas lidas têm resposta.` : null,
    r.lastReviewDays != null ? (r.lastReviewDays <= 1 ? "A avaliação mais recente é de hoje ou ontem." : `A avaliação mais recente é de cerca de ${n(r.lastReviewDays)} dias atrás.`) : null,
    r.topics?.length ? `Temas mais citados: ${r.topics.map((t) => t.t).join(", ")}.` : null,
  ].filter(Boolean) : [];

  return (
    <article className="pr" style={{ ["--pr-accent" as string]: accent }}>
      <header className="pr-top">
        <div className="pr-agency">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {b?.logo_url && <img src={b.logo_url} alt="" />}
          {b?.name && <strong>{b.name}</strong>}
        </div>
        <span>{new Date(createdAt).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}</span>
      </header>
      <div className="pr-title">
        <div>
          <p>Relatório do perfil no Google</p>
          <h1>{s.title}</h1>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {s.photoUrl && <img src={s.photoUrl} alt="" />}
      </div>

      {has("nota") && score != null && (
        <section className="pr-score">
          <b style={{ color: TONE[tone] }}>{score}<small>/100</small></b>
          <div>
            <h2>{score >= 75 ? "Perfil bom" : score >= 50 ? "Perfil razoável" : "Perfil fraco"}</h2>
            <p>{s.partial ? "Nota parcial: nem todas as seções da ficha foram lidas, e o que não foi lido não entra na conta." : "Calculada com os itens que foi possível ler na ficha pública."} É um critério próprio desta análise, não uma nota do Google.</p>
            {!!s.fill?.total && <p><strong>Preenchimento:</strong> {s.fill.done} de {s.fill.total} itens que o Google pede e que foi possível ler.</p>}
            {!!s.capReasons?.length && <p><strong>Nota limitada por:</strong> {s.capReasons.join(", ")}.</p>}
          </div>
        </section>
      )}

      {has("perfil") && facts.length > 0 && (
        <section><h2>Dados do perfil</h2><dl>{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></section>
      )}

      {has("prioridades") && todo.length > 0 && (
        <section><h2>O que melhorar primeiro</h2>
          <ol className="pr-todo">{todo.slice(0, 5).map((x) => <li key={x.key}><strong>{x.label}</strong><p>{x.detail}</p><p className="pr-tip">{x.tip}</p></li>)}</ol>
        </section>
      )}

      {has("fortes") && good.length > 0 && (
        <section><h2>Pontos fortes</h2><ul className="pr-good">{good.map((x) => <li key={x.key}><strong>{x.label}</strong> <span>{x.detail}</span></li>)}</ul></section>
      )}

      {has("avaliacoes") && (
        <section><h2>Avaliações</h2>
          {reviewFacts.length ? <ul className="pr-good">{reviewFacts.map((t) => <li key={t}>{t}</li>)}</ul> : <p>As avaliações não foram lidas nesta análise.</p>}
        </section>
      )}

      {has("concorrentes") && c && (
        <section><h2>Concorrentes no Google Maps</h2>
          <p>{c.myRank ? <>Na busca por &ldquo;{c.keyword}&rdquo;, a empresa aparece em <strong>{c.myRank}º lugar</strong>.</> : <>Na busca por &ldquo;{c.keyword}&rdquo;, a empresa <strong>não apareceu entre os {c.total} primeiros</strong>.</>} A posição varia conforme o local de quem pesquisa.</p>
          <table><thead><tr><th>Empresa</th><th>Nota</th><th>Avaliações</th></tr></thead>
            <tbody>{c.list.map((x, i) => <tr key={i} className={x.isMe ? "pr-me" : undefined}><td>{x.name}{x.isPaid ? " (anúncio)" : ""}</td><td>{x.rating ? x.rating.toFixed(1).replace(".", ",") : "sem nota"}</td><td>{n(x.reviewCount)}</td></tr>)}</tbody></table>
        </section>
      )}

      {has("checklist") && known.length > 0 && (
        <section><h2>Checklist completo</h2>
          <table><thead><tr><th>Item</th><th>Situação</th><th>O que vimos</th></tr></thead>
            <tbody>{known.map((x) => <tr key={x.key}><td>{x.label}<small className="pr-org">{checkOrigin(x.key)}</small></td><td style={{ color: TONE[x.status], fontWeight: 600 }}>{WORD[x.status]}</td><td>{x.detail}</td></tr>)}</tbody></table>
          <p className="pr-org">Origem dos itens: Central de Ajuda do Perfil da Empresa no Google. O Google não divulga pesos nem fórmula de nota: os pontos e as faixas são critério desta análise.</p>
        </section>
      )}

      {has("naoConfirmados") && unknown.length > 0 && (
        <section><h2>Itens não confirmados</h2><p>Não foi possível verificar estes itens pela ficha pública. Isso não significa que estejam faltando: {unknown.map((x) => x.label).join(", ")}.</p></section>
      )}

      <footer>
        <p>Baseado em dados públicos do Google Maps na data acima.</p>
        {(b?.phone || b?.site) && <p><strong>{[b.phone, b.site].filter(Boolean).join(" · ")}</strong></p>}
      </footer>
    </article>
  );
}
