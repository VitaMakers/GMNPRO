import { isIncomplete, type AuditReport, type CheckResult, type PlaceData } from "@/lib/audit";

/** Relatório geral da Pré-análise (empresa de terceiros, não conectada). */
export const PROSPECT_SECTIONS = [
  { key: "nota", label: "Nota geral" },
  { key: "perfil", label: "Dados do perfil" },
  { key: "prioridades", label: "O que melhorar primeiro" },
  { key: "fortes", label: "Pontos fortes" },
  { key: "avaliacoes", label: "Avaliações" },
  { key: "checklist", label: "Checklist completo" },
  { key: "naoConfirmados", label: "Itens não confirmados" },
  { key: "concorrentes", label: "Concorrentes no Google Maps" },
] as const;
export type ProspectSection = (typeof PROSPECT_SECTIONS)[number]["key"];

type Competitors = NonNullable<AuditReport["competitors"]>;
export interface ProspectSnapshot {
  kind: "prospect";
  title: string;
  sections: ProspectSection[];
  partial: boolean;
  score?: number;
  capReasons?: string[];
  fill?: { done: number; total: number };
  photoUrl?: string;
  place: Pick<PlaceData, "name" | "address" | "primaryType" | "phone" | "website" | "rating" | "reviewCount" | "photoCount" | "weekdayDescriptions">;
  reviews?: Pick<PlaceData, "reviewsSampled" | "reviewReplies" | "negTotal" | "negReplied" | "lastReviewDays" | "topics">;
  checks: Pick<CheckResult, "key" | "label" | "status" | "detail" | "tip" | "unknown">[];
  competitors?: { keyword?: string; myRank: number | null; total: number; list: { name: string; rating: number; reviewCount: number; isPaid: boolean; isMe: boolean }[] };
}

/** Itens cuja leitura ainda não é confiável: ficam fora do que vai ao cliente. */
const UNRELIABLE = new Set(["fotos360", "vids"]);

/** Busca pelo nome (sem extensão): só dados básicos, a nota é parcial. */
export const isPartial = (report: AuditReport) => report.place.source !== "extension";

const str = (v: unknown, max = 300) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
const url = (v: unknown) => { const s = str(v, 1000); return s && /^https?:\/\//i.test(s) ? s : undefined; };

/** Monta o que será exibido/salvo. Só inclui as seções escolhidas: o que foi
 *  desmarcado não vai nem escondido no link público. */
export function buildProspectSnapshot(report: AuditReport, competitors: Competitors | null | undefined, wanted: readonly string[]): ProspectSnapshot {
  const p = report.place;
  // Leitura incompleta nunca leva nota ao cliente, nem se pedirem.
  const has = (k: ProspectSection) => wanted.includes(k) && !(k === "nota" && isIncomplete(p));
  const comp = has("concorrentes") && competitors && Array.isArray(competitors.list) && competitors.list.length ? competitors : null;
  const sections = PROSPECT_SECTIONS.map((s) => s.key).filter((k) => has(k) && (k !== "concorrentes" || comp));
  const checks = (Array.isArray(report.checks) ? report.checks : [])
    .filter((c) => c && !(p.source === "extension" && UNRELIABLE.has(c.key)))
    .filter((c) => (c.unknown
      ? has("naoConfirmados")
      : has("checklist") || (c.status === "ok" ? has("fortes") : has("prioridades"))))
    // Maior perda de pontos primeiro: é a ordem de prioridade do relatório.
    .sort((a, b) => (b.maxPoints - b.points) - (a.maxPoints - a.points))
    .slice(0, 60)
    .map((c) => ({
      key: String(c.key).slice(0, 40), label: str(c.label, 120) ?? "", detail: str(c.detail, 500) ?? "", tip: str(c.tip, 500) ?? "",
      status: c.status === "ok" || c.status === "fail" ? c.status : "warn" as const, unknown: !!c.unknown,
    }));
  const name = str(p.name, 160) ?? "Empresa";
  return {
    kind: "prospect", title: name, sections, checks, partial: isPartial(report),
    score: has("nota") ? num(report.score) : undefined,
    capReasons: has("nota") && Array.isArray(report.cap?.reasons) ? report.cap.reasons.slice(0, 7).map((r) => String(r).slice(0, 200)) : undefined,
    fill: has("nota") && report.fill ? { done: num(report.fill.done) ?? 0, total: num(report.fill.total) ?? 0 } : undefined,
    photoUrl: url(p.photoUrl),
    place: has("perfil")
      ? {
          name, address: str(p.address), primaryType: str(p.primaryType, 80), phone: str(p.phone, 40), website: url(p.website),
          rating: num(p.rating), reviewCount: num(p.reviewCount), photoCount: num(p.photoCount),
          weekdayDescriptions: Array.isArray(p.weekdayDescriptions) ? p.weekdayDescriptions.slice(0, 7).map((d) => String(d).slice(0, 80)) : undefined,
        }
      : { name },
    reviews: has("avaliacoes")
      ? {
          reviewsSampled: num(p.reviewsSampled), reviewReplies: num(p.reviewReplies), negTotal: num(p.negTotal), negReplied: num(p.negReplied), lastReviewDays: num(p.lastReviewDays),
          topics: Array.isArray(p.topics) ? p.topics.slice(0, 8).map((t) => ({ t: String(t.t).slice(0, 60), n: num(t.n) ?? 0 })) : undefined,
        }
      : undefined,
    competitors: comp
      ? {
          keyword: str(comp.keyword, 120), myRank: num(comp.myRank) ?? null, total: num(comp.total) ?? comp.list.length,
          list: comp.list.slice(0, 10).map((x) => ({ name: str(x.name, 160) ?? "", rating: num(x.rating) ?? 0, reviewCount: num(x.reviewCount) ?? 0, isPaid: !!x.isPaid, isMe: !!x.isMe })),
        }
      : undefined,
  };
}
