/**
 * Checklist de otimização do Google Meu Negócio.
 * Auto-avaliação gratuita (sem API): o usuário marca o que já faz e recebe
 * uma nota de 0 a 100 com as prioridades.
 */

export interface ChecklistItem {
  id: string;
  label: string;
  tip: string;
  weight: number;
}

export interface ChecklistCategory {
  id: string;
  title: string;
  items: ChecklistItem[];
}

export const CHECKLIST: ChecklistCategory[] = [
  {
    id: "info",
    title: "Informações básicas",
    items: [
      { id: "nome", label: "Nome igual ao do negócio real (sem palavras-chave extras)", tip: "Use exatamente o nome da fachada; encher de palavra-chave viola as regras e pode suspender o perfil.", weight: 6 },
      { id: "cat_principal", label: "Categoria principal específica e correta", tip: "Escolha a categoria mais específica possível — o Google confirma que a categoria afeta a classificação local.", weight: 8 },
      { id: "cat_secundarias", label: "Categorias adicionais só quando necessárias", tip: "O Google pede o menor número de categorias que descreva o negócio. Não crie uma para cada produto ou serviço.", weight: 2 },
      { id: "endereco", label: "Endereço ou área de atendimento corretos", tip: "Mantenha o endereço idêntico ao do site e redes (consistência de NAP).", weight: 5 },
      { id: "horarios", label: "Horários preenchidos, incluindo feriados", tip: "Horários atualizados evitam frustração e melhoram a exibição nas buscas.", weight: 6 },
      { id: "telefone", label: "Telefone de contato cadastrado", tip: "Um telefone local aumenta a confiança e facilita o contato.", weight: 4 },
      { id: "site", label: "Site ou link cadastrado", tip: "Use o site próprio da empresa. O Google não aceita página de rede social nesse campo.", weight: 4 },
      { id: "atributos", label: "Atributos preenchidos (wi-fi, acessibilidade, etc.)", tip: "Atributos ajudam o cliente a decidir e o Google a entender o negócio.", weight: 3 },
      { id: "verificado", label: "Perfil verificado pelo Google", tip: "O Google diz que perfis verificados têm mais chance de aparecer na busca. Verifique pelo painel do Google.", weight: 8 },
      { id: "fundacao", label: "Data de fundação preenchida", tip: "Informe desde quando o negócio existe — passa confiança e completa o perfil.", weight: 2 },
    ],
  },
  {
    id: "conteudo",
    title: "Conteúdo e fotos",
    items: [
      { id: "descricao", label: "Descrição completa e sem promoções", tip: "Conte o que oferece, o que diferencia e a história. O Google não permite links nem foco em preços e promoções.", weight: 5 },
      { id: "foto_capa", label: "Foto de capa definida", tip: "A capa é a primeira imagem que o cliente vê no perfil.", weight: 4 },
      { id: "logo", label: "Logo definido", tip: "O logo reforça a marca e aparece ao lado das avaliações e postagens.", weight: 3 },
      { id: "fotos_variadas", label: "Fotos de fachada, interior, produtos e equipe", tip: "O Google pede pelo menos 3 fotos de cada tipo: fachada, interior, produtos e equipe ou serviço.", weight: 6 },
      { id: "fotos_recentes", label: "Fotos novas adicionadas no último mês", tip: "O Google recomenda adicionar fotos e vídeos regularmente para melhorar a posição na busca.", weight: 6 },
      { id: "videos", label: "Vídeos adicionados ao perfil", tip: "Vídeos curtos aumentam o tempo de atenção e diferenciam o perfil.", weight: 2 },
      { id: "fotos_otimizadas", label: "Fotos com boa resolução e sem excesso de filtro", tip: "O Google recomenda 720×720 px (mínimo 250×250), JPG ou PNG de até 5 MB, nítida e fiel à realidade.", weight: 3 },
    ],
  },
  {
    id: "avaliacoes",
    title: "Avaliações",
    items: [
      { id: "pedir", label: "Peço avaliações ativamente aos clientes", tip: "Peça a todos os clientes, por link ou QR code. O Google proíbe oferecer brindes ou pedir só aos satisfeitos.", weight: 7 },
      { id: "responder", label: "Respondo todas as avaliações (boas e ruins)", tip: "Responder mostra cuidado e é visto positivamente pelo Google e clientes.", weight: 6 },
      { id: "nota", label: "Nota média acima de 4,5", tip: "Resolva as causas das reclamações e peça avaliação a todos os clientes, sem escolher só os satisfeitos.", weight: 4 },
      { id: "volume", label: "Volume de avaliações crescente", tip: "Constância vale mais que picos: peça avaliações toda semana.", weight: 4 },
    ],
  },
  {
    id: "postagens",
    title: "Postagens e interação",
    items: [
      { id: "posts", label: "Faço postagens (novidades/ofertas) com frequência", tip: "Postagens aparecem na Busca e no Maps e ajudam o cliente a decidir. O Google arquiva as que têm mais de 6 meses.", weight: 6 },
      { id: "botao", label: "Uso botão de ação nas postagens (ligar, reservar, saiba mais)", tip: "O botão transforma visualização em contato.", weight: 3 },
      { id: "mensagens", label: "WhatsApp ou SMS ligado ao perfil (se disponível)", tip: "O chat do Google acabou em julho de 2024. Onde estiver disponível, dá para ligar WhatsApp ou SMS em Editar perfil > Contato.", weight: 1 },
    ],
  },
];

/**
 * Itens que o sistema consegue detectar sozinho lendo o perfil conectado
 * (Business Profile API). Os demais continuam manuais.
 */
export const AUTO_ITEM_IDS = new Set<string>([
  "nome",
  "cat_principal",
  "cat_secundarias",
  "endereco",
  "horarios",
  "telefone",
  "site",
  "pedir",
  "verificado",
  "fundacao",
  "descricao",
  "foto_capa",
  "logo",
  "fotos_variadas",
  "fotos_recentes",
  "videos",
  "nota",
  "responder",
  "volume",
  "posts",
  "botao",
  "atributos",
]);

export const TOTAL_WEIGHT = CHECKLIST.reduce(
  (sum, cat) => sum + cat.items.reduce((s, i) => s + i.weight, 0),
  0,
);

export function scoreFrom(checked: Record<string, boolean>): number {
  let got = 0;
  for (const cat of CHECKLIST) {
    for (const item of cat.items) {
      if (checked[item.id]) got += item.weight;
    }
  }
  return Math.round((got / TOTAL_WEIGHT) * 100);
}

export type ItemStatus = "bom" | "razoavel" | "fraco";

/**
 * Classifica um item para a Pontuação Detalhada:
 * - "bom": já está feito (verde)
 * - "fraco": falta e tem peso alto / alto impacto (vermelho)
 * - "razoavel": falta, mas é de impacto menor (amarelo)
 */
export function classify(item: ChecklistItem, done: boolean, forced?: ItemStatus): ItemStatus {
  if (forced) return forced;
  if (done) return "bom";
  return item.weight >= 5 ? "fraco" : "razoavel";
}

export function priorities(checked: Record<string, boolean>): ChecklistItem[] {
  const pending: ChecklistItem[] = [];
  for (const cat of CHECKLIST) {
    for (const item of cat.items) {
      if (!checked[item.id]) pending.push(item);
    }
  }
  return pending.sort((a, b) => b.weight - a.weight);
}
