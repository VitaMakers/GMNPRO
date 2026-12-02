/**
 * Tipos compartilhados dos módulos novos do visual v2.
 * Todos ficam em `v2_records` (ver src/lib/v2store.ts), um `kind` por tipo.
 * O NEGÓCIO (deal) é a fonte única: preenchido uma vez no Pipeline, alimenta
 * Início (previsão/funil), Propostas, Contratos (Signa) e Financeiro (a receber).
 */

/** kind: "pipeline_stages" — um único registro com a lista de etapas. */
export interface PipelineStage {
  id: string;          // estável (ex.: "novo", "ganho")
  nome: string;
  prob: number;        // % de probabilidade (0–100) usada na previsão ponderada
  cor: string;         // hex
  tipo?: "ganho" | "perdido"; // etapas finais (não podem ser excluídas)
}
export interface PipelineStagesData { stages: PipelineStage[] }
export const DEFAULT_STAGES: PipelineStage[] = [
  { id: "novo", nome: "Novo lead", prob: 10, cor: "#8fd9cf" },
  { id: "qualificado", nome: "Qualificado", prob: 25, cor: "#4fc4b6" },
  { id: "proposta", nome: "Proposta", prob: 50, cor: "#14a394" },
  { id: "negociacao", nome: "Negociação", prob: 75, cor: "#0b5d57" },
  { id: "ganho", nome: "Ganho", prob: 100, cor: "#16a34a", tipo: "ganho" },
  { id: "perdido", nome: "Perdido", prob: 0, cor: "#be123c", tipo: "perdido" },
];

/** kind: "deal" — negócio do Pipeline. */
export interface Deal {
  empresa: string;
  contato?: string;        // nome da pessoa
  telefone?: string;
  email?: string;
  servico: string;         // ex.: "Gestão do perfil"
  valor: number;           // R$ por mês
  etapa: string;           // PipelineStage.id
  responsavel?: string;    // nome ou iniciais
  fechamento?: string;     // data prevista/real (YYYY-MM-DD)
  duracao: string;         // "3 meses" | "6 meses" | "12 meses" | "24 meses" | "Sem prazo"
  origem: string;          // "Prospecção" | "Pré-análise" | "Indicação" | "Instagram" | "Site" | "Eventos" | "Outro"
  obs?: string;
  nota?: number | null;    // nota do lead (0–100); ver leadScore()
  notaFonte?: string;      // de onde veio a nota (ex.: "Pré-análise")
  placeId?: string;        // Google place id, quando veio da Prospecção/Pré-análise
  locationName?: string;   // perfil GMB ligado, quando virou cliente
  ordem?: number;          // posição dentro da etapa
}

/** kind: "lead" — contato ainda não transformado em negócio. */
export interface Lead {
  nome: string;
  email?: string;
  telefone?: string;
  empresa: string;
  origem: string;
  nota?: number | null;
  status: "n" | "c" | "q" | "d" | "v"; // novo, contatado, qualificado, desqualificado, convertido
  valor: number;           // R$ por mês de valor potencial
  responsavel?: string;
  placeId?: string;
  dealId?: string;         // preenchido quando convertido
}

/** kind: "fin_receber" — conta a receber (mensalidade ou avulso). */
export interface FinReceber {
  cliente: string;
  descricao: string;       // "Mensalidade" | serviço avulso
  categoria: string;       // "Receita recorrente" | "Serviço avulso" | ...
  valor: number;
  vencimento: string;      // YYYY-MM-DD
  recorrente: boolean;     // mensalidade (repete todo mês)
  status: "pago" | "em aberto"; // "atrasado" é derivado (em aberto + vencido)
  pagoEm?: string;
  dealId?: string;         // negócio ganho que originou
}

/** kind: "fin_pagar" — conta a pagar (despesa). */
export interface FinPagar {
  descricao: string;
  fornecedor?: string;
  categoria: string;       // "Pessoal" | "Software" | "Serviços" | "Impostos" | "Marketing" | "Outros"
  valor: number;
  vencimento: string;      // YYYY-MM-DD
  tipo: "fixa" | "variavel";
  recorrente: boolean;
  status: "pago" | "em aberto";
  pagoEm?: string;
}

/** kind: "fin_config" — um único registro. */
export interface FinConfig { metaMensal: number; impostoPct: number }

/** kind: "contract" — contrato (solução Signa). */
export interface Contract {
  titulo: string;
  cliente: string;         // empresa
  signatario?: string;
  email?: string;
  valor: number;           // R$ por mês
  duracao: string;
  status: "d" | "w" | "ok" | "x" | "e"; // rascunho, aguardando, concluído, recusado, expirado
  corpo: string;           // texto do contrato
  dealId?: string;
  eventos: { quando: string; texto: string }[]; // linha do tempo
}

/** kind: "task" — tarefa. */
export interface Task {
  titulo: string;
  quando?: string;         // ISO (data e hora)
  tipo: "tarefa" | "reuniao" | "post" | "resposta";
  cliente?: string;
  feito: boolean;
  feitoEm?: string;
}

/**
 * Nota do lead (0–100) a partir da Pré-análise de um perfil: quanto mais fraco
 * o perfil (nota baixa, sem site, poucas avaliações), MAIOR a oportunidade.
 */
export function leadScore(input: { score?: number | null; hasWebsite?: boolean | null; reviews?: number | null; rating?: number | null }): number {
  const profile = typeof input.score === "number" ? Math.max(0, Math.min(100, input.score)) : 60;
  let s = 100 - profile * 0.6;            // perfil nota 100 → 40; nota 0 → 100
  if (input.hasWebsite === false) s += 8;
  const rv = input.reviews ?? null;
  if (rv !== null) s += rv < 20 ? 8 : rv < 80 ? 3 : -4;
  const rt = input.rating ?? null;
  if (rt !== null && rt < 4.2) s += 4;
  return Math.max(1, Math.min(99, Math.round(s)));
}
export const leadColor = (n: number) => (n >= 80 ? "var(--acc)" : n >= 60 ? "#d97706" : "#e11d48");

export const iso = (d: Date) => d.toISOString().slice(0, 10);
