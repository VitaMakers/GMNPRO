import type { Contract, Deal } from "@/lib/v2types";

/**
 * Signa (contratos) — tipos, modelos e utilidades.
 * O contrato fica em `v2_records` (kind "contract"). Além dos campos de
 * `Contract`, a Signa grava alguns campos opcionais (ver SignaContract).
 * O `corpo` guarda o texto COM os campos de mesclagem ({{cliente}}, {{valor}}...);
 * use `renderBody()` para obter o texto final.
 */
export type SignaContract = Contract & {
  servico?: string;      // serviço contratado (vem do negócio)
  modelo?: string;       // nome do modelo usado
  enviadoEm?: string;    // ISO — quando foi marcado como enviado
  concluidoEm?: string;  // ISO — quando a assinatura (ou recusa) foi registrada
};

/** kind: "contract_template" — modelo salvo pela pessoa. */
export interface SignaTemplate {
  nome: string;
  descricao?: string;
  corpo: string;
}

/** kind: "signa_config" — um único registro com os dados da contratada. */
export interface SignaConfig {
  contratada: string;
  documento?: string; // CNPJ/CPF
  cidade?: string;    // foro
}

export const KIND_CONTRACT = "contract";
export const KIND_TEMPLATE = "contract_template";
export const KIND_CONFIG = "signa_config";

export type Status = Contract["status"];
export const STATUS: Record<Status, { label: string; fg: string; bg: string }> = {
  w: { label: "Aguardando", fg: "#b45309", bg: "#fff4d6" },
  ok: { label: "Concluído", fg: "#15803d", bg: "#dcfce7" },
  x: { label: "Recusado", fg: "#be123c", bg: "#ffe4e6" },
  d: { label: "Rascunho", fg: "#475569", bg: "#eef1f6" },
  e: { label: "Expirado", fg: "#9a3412", bg: "#ffedd5" },
};
export const FILTERS: { id: "all" | Status; label: string }[] = [
  { id: "all", label: "Todos" },
  { id: "d", label: "Rascunhos" },
  { id: "w", label: "Aguardando" },
  { id: "ok", label: "Concluídos" },
  { id: "x", label: "Recusados" },
  { id: "e", label: "Expirados" },
];

export const DURACOES = ["3 meses", "6 meses", "12 meses", "24 meses", "Sem prazo"];

export const MERGE_FIELDS: { key: string; label: string }[] = [
  { key: "cliente", label: "Cliente" },
  { key: "signatario", label: "Signatário" },
  { key: "email", label: "E-mail" },
  { key: "servico", label: "Serviço" },
  { key: "valor", label: "Valor mensal" },
  { key: "duracao", label: "Duração" },
  { key: "vigencia", label: "Vigência (frase)" },
  { key: "contratada", label: "Contratada" },
  { key: "contratada_documento", label: "CNPJ/CPF da contratada" },
  { key: "cidade", label: "Cidade do foro" },
  { key: "data", label: "Data" },
];

export interface BuiltinTemplate extends SignaTemplate { id: string; cor: [string, string] }

const CORPO_GESTAO = `CONTRATANTE: {{cliente}}, neste ato representada por {{signatario}}.
CONTRATADA: {{contratada}}, inscrita sob o nº {{contratada_documento}}.

As partes acima identificadas firmam o presente contrato de prestação de serviços, que se rege pelas cláusulas a seguir.

CLÁUSULA 1 — OBJETO
A CONTRATADA prestará à CONTRATANTE o serviço de {{servico}}, que compreende a gestão e a otimização do Perfil da Empresa no Google da CONTRATANTE: atualização das informações, publicação de postagens, resposta a avaliações e acompanhamento dos resultados.

CLÁUSULA 2 — OBRIGAÇÕES DA CONTRATADA
A CONTRATADA se compromete a executar o serviço com zelo e boa técnica, a manter a CONTRATANTE informada sobre o andamento do trabalho e a entregar um relatório mensal de resultados.

CLÁUSULA 3 — OBRIGAÇÕES DA CONTRATANTE
A CONTRATANTE se compromete a conceder à CONTRATADA o acesso de gerente ao seu perfil no Google, a fornecer as informações, fotos e aprovações necessárias e a efetuar os pagamentos nas datas combinadas.

CLÁUSULA 4 — VALOR E PAGAMENTO
Pelo serviço, a CONTRATANTE pagará à CONTRATADA o valor mensal de {{valor}}, até a data de vencimento combinada entre as partes. O atraso no pagamento autoriza a suspensão do serviço até a regularização.

CLÁUSULA 5 — VIGÊNCIA
Este contrato vigora {{vigencia}}. Ao final do prazo, é renovado automaticamente por períodos iguais, salvo aviso em contrário de qualquer das partes com 30 dias de antecedência.

CLÁUSULA 6 — RESCISÃO
Qualquer das partes pode rescindir este contrato mediante aviso por escrito com 30 dias de antecedência, permanecendo devidos os valores referentes ao período de aviso.

CLÁUSULA 7 — RESULTADOS
A CONTRATADA emprega as melhores práticas, mas não garante posições específicas nos resultados de busca, que dependem de critérios exclusivos do Google.

CLÁUSULA 8 — CONFIDENCIALIDADE E DADOS
As partes manterão em sigilo as informações a que tiverem acesso em razão deste contrato e tratarão dados pessoais de acordo com a Lei nº 13.709/2018 (LGPD).

CLÁUSULA 9 — FORO
Fica eleito o foro da comarca de {{cidade}} para resolver qualquer questão decorrente deste contrato.

{{cidade}}, {{data}}.`;

const CORPO_ACESSO = `AUTORIZANTE: {{cliente}}, neste ato representada por {{signatario}}.
AUTORIZADA: {{contratada}}, inscrita sob o nº {{contratada_documento}}.

1. A AUTORIZANTE autoriza a AUTORIZADA a gerenciar o seu Perfil da Empresa no Google, com o nível de acesso de gerente, para a execução do serviço de {{servico}}.

2. A autorização abrange: editar as informações do perfil, publicar postagens e fotos, responder a avaliações e consultar as estatísticas de desempenho.

3. A propriedade do perfil permanece com a AUTORIZANTE, que pode retirar o acesso da AUTORIZADA a qualquer momento.

4. A AUTORIZADA se compromete a usar o acesso apenas para a finalidade descrita e a tratar os dados de acordo com a Lei nº 13.709/2018 (LGPD).

5. Esta autorização vale {{vigencia}} ou até ser revogada por escrito.

{{cidade}}, {{data}}.`;

const CORPO_REAJUSTE = `CONTRATANTE: {{cliente}}, neste ato representada por {{signatario}}.
CONTRATADA: {{contratada}}, inscrita sob o nº {{contratada_documento}}.

As partes resolvem aditar o contrato de prestação do serviço de {{servico}} firmado entre elas, nos termos a seguir.

CLÁUSULA 1 — REAJUSTE
A partir do próximo vencimento, o valor mensal do serviço passa a ser de {{valor}}.

CLÁUSULA 2 — VIGÊNCIA
O contrato segue em vigor {{vigencia}}, contados da assinatura deste aditivo.

CLÁUSULA 3 — DEMAIS CONDIÇÕES
Permanecem inalteradas todas as demais cláusulas do contrato original.

{{cidade}}, {{data}}.`;

/** Modelos que já vêm com a Signa (texto de referência, editável em cada contrato). */
export const BUILTIN_TEMPLATES: BuiltinTemplate[] = [
  { id: "gestao", nome: "Contrato de gestão do perfil", descricao: "Prestação de serviço mensal · papéis: Contratante, Contratada", corpo: CORPO_GESTAO, cor: ["#eef2ff", "#4338ca"] },
  { id: "acesso", nome: "Termo de autorização de acesso", descricao: "Autoriza a agência a gerenciar o perfil · papel: Cliente", corpo: CORPO_ACESSO, cor: ["#dcfce7", "#15803d"] },
  { id: "reajuste", nome: "Aditivo de reajuste anual", descricao: "Reajuste do valor · papéis: Contratante, Contratada", corpo: CORPO_REAJUSTE, cor: ["#fff4d6", "#b45309"] },
];

const BLANK = "__________";
export const money = (n: number) =>
  "R$ " + (Number.isFinite(n) ? n : 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const moneyShort = (n: number) => "R$ " + (Number.isFinite(n) ? n : 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 });

export function longDate(d: Date) {
  return d.toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" });
}
/** "28/11 · 10:14" a partir de um ISO; devolve o texto original se não for data. */
export function fmtEvent(quando: string) {
  const d = new Date(quando);
  if (!quando || Number.isNaN(d.getTime())) return quando ?? "";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getDate())}/${p(d.getMonth() + 1)} · ${p(d.getHours())}:${p(d.getMinutes())}`;
}
export function fmtDay(quando?: string) {
  if (!quando) return "";
  const d = new Date(quando);
  if (Number.isNaN(d.getTime())) return quando;
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}`;
}
export function daysSince(quando?: string) {
  if (!quando) return 0;
  const d = new Date(quando);
  if (Number.isNaN(d.getTime())) return 0;
  return Math.max(0, Math.floor((Date.now() - d.getTime()) / 86400000));
}

export type MergeInput = Pick<SignaContract, "cliente" | "signatario" | "email" | "valor" | "duracao" | "servico" | "enviadoEm">;

export function mergeValues(c: MergeInput, cfg: SignaConfig): Record<string, string> {
  const dur = (c.duracao ?? "").trim();
  const semPrazo = !dur || /sem prazo/i.test(dur);
  return {
    cliente: c.cliente?.trim() || BLANK,
    signatario: c.signatario?.trim() || BLANK,
    email: c.email?.trim() || BLANK,
    servico: c.servico?.trim() || BLANK,
    valor: c.valor > 0 ? money(c.valor) : BLANK,
    duracao: dur || BLANK,
    vigencia: semPrazo ? "por prazo indeterminado, a partir da assinatura" : `pelo prazo de ${dur}, contados da assinatura`,
    contratada: cfg.contratada?.trim() || BLANK,
    contratada_documento: cfg.documento?.trim() || BLANK,
    cidade: cfg.cidade?.trim() || BLANK,
    data: longDate(c.enviadoEm ? new Date(c.enviadoEm) : new Date()),
  };
}

/** Texto final do contrato: troca os {{campos}} pelos dados. */
export function renderBody(corpo: string, c: MergeInput, cfg: SignaConfig): string {
  const v = mergeValues(c, cfg);
  return (corpo ?? "").replace(/\{\{\s*([a-z_]+)\s*\}\}/gi, (m, k: string) => v[k.toLowerCase()] ?? m);
}
/** Campos que ainda estão em branco no texto final. */
export function missingFields(corpo: string, c: MergeInput, cfg: SignaConfig): string[] {
  const v = mergeValues(c, cfg);
  const out: string[] = [];
  (corpo ?? "").replace(/\{\{\s*([a-z_]+)\s*\}\}/gi, (m, k: string) => {
    const key = k.toLowerCase();
    if (v[key] === BLANK && !out.includes(key)) out.push(key);
    return m;
  });
  return out.map((k) => MERGE_FIELDS.find((f) => f.key === k)?.label ?? k);
}

export const isHeading = (line: string) => /^CLÁUSULA\b/i.test(line.trim()) || (/^[^a-zà-ú]{4,}$/.test(line.trim()) && /[A-ZÀ-Ú]/.test(line));

/** Texto puro para copiar e colar (e-mail, WhatsApp, editor de texto). */
export function contractText(c: SignaContract, cfg: SignaConfig): string {
  const sig = c.signatario?.trim() || c.cliente;
  return [
    c.titulo.toUpperCase(),
    "",
    renderBody(c.corpo, c, cfg),
    "",
    "",
    "______________________________",
    `${sig} · Contratante`,
    "",
    "______________________________",
    `${cfg.contratada?.trim() || BLANK} · Contratada`,
  ].join("\n");
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Página HTML pronta para imprimir / salvar em PDF. */
export function contractHtml(c: SignaContract, cfg: SignaConfig, autoPrint = false): string {
  const sig = c.signatario?.trim() || c.cliente;
  const body = renderBody(c.corpo, c, cfg)
    .split(/\n/)
    .map((l) => (l.trim() ? `<p${isHeading(l) ? ' class="h"' : ""}>${esc(l)}</p>` : '<p class="sp"></p>'))
    .join("\n");
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(c.titulo)}</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
@page{size:A4;margin:22mm 20mm}
*{box-sizing:border-box}
body{font-family:Georgia,'Times New Roman',serif;color:#0f172a;font-size:12pt;line-height:1.55;max-width:720px;margin:32px auto;padding:0 24px}
header{display:flex;justify-content:space-between;align-items:baseline;border-bottom:2px solid #0f172a;padding-bottom:8px;margin-bottom:22px;font-family:Arial,Helvetica,sans-serif}
header b{font-size:13pt}header span{font-size:8pt;letter-spacing:.18em;color:#475569}
h1{font-family:Arial,Helvetica,sans-serif;font-size:15pt;text-align:center;margin:0 0 20px}
p{margin:0 0 9px;text-align:justify;white-space:pre-wrap}p.h{font-weight:700;margin-top:14px;text-align:left}p.sp{height:6px;margin:0}
.sigs{display:grid;grid-template-columns:1fr 1fr;gap:40px;margin-top:64px;page-break-inside:avoid;font-family:Arial,Helvetica,sans-serif;font-size:10pt}
.sigs div{border-top:1px solid #0f172a;padding-top:6px;text-align:center}.sigs small{display:block;color:#475569}
@media print{body{margin:0;padding:0;max-width:none}}
</style></head><body>
<header><b>${esc(cfg.contratada?.trim() || "")}</b><span>CONTRATO</span></header>
<h1>${esc(c.titulo)}</h1>
${body}
<div class="sigs"><div>${esc(sig)}<small>Contratante${c.cliente && sig !== c.cliente ? " · " + esc(c.cliente) : ""}</small></div><div>${esc(cfg.contratada?.trim() || BLANK)}<small>Contratada</small></div></div>
${autoPrint ? "<script>window.onload=function(){setTimeout(function(){window.print()},250)}</script>" : ""}
</body></html>`;
}

export function fileSlug(s: string) {
  return (s || "contrato").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-+|-+$/g, "").toLowerCase().slice(0, 60) || "contrato";
}

export function downloadFile(name: string, content: string, mime: string) {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** Abre a janela de impressão (salvar em PDF). Devolve false se o navegador bloqueou e o arquivo foi baixado. */
export function printContract(c: SignaContract, cfg: SignaConfig): boolean {
  const w = window.open("", "_blank");
  if (!w) {
    downloadFile(`${fileSlug(c.titulo)}.html`, contractHtml(c, cfg), "text/html;charset=utf-8");
    return false;
  }
  w.document.open();
  w.document.write(contractHtml(c, cfg, true));
  w.document.close();
  return true;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const t = document.createElement("textarea");
      t.value = text;
      t.style.position = "fixed";
      t.style.opacity = "0";
      document.body.appendChild(t);
      t.select();
      const ok = document.execCommand("copy");
      t.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

export function timelineText(c: SignaContract): string {
  return [
    `${c.titulo} — ${c.cliente}`,
    `Situação: ${STATUS[c.status]?.label ?? c.status}`,
    "",
    ...(c.eventos ?? []).map((e) => `${fmtEvent(e.quando)}  ${e.texto}`),
  ].join("\n");
}

export const now = () => new Date().toISOString();
export const ev = (texto: string) => ({ quando: now(), texto });

/** Dados de um contrato novo a partir de um negócio do Pipeline. */
export function fromDeal(d: Deal) {
  return {
    cliente: d.empresa ?? "",
    signatario: d.contato ?? "",
    email: d.email ?? "",
    servico: d.servico ?? "",
    valor: Number(d.valor) || 0,
    duracao: d.duracao || "12 meses",
  };
}
export const defaultTitle = (servico: string, cliente: string) =>
  `Contrato de ${servico?.trim() ? servico.trim().toLowerCase() : "prestação de serviços"}${cliente?.trim() ? " · " + cliente.trim() : ""}`;
