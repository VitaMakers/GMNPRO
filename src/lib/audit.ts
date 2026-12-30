/**
 * Motor de auditoria do perfil do Google Meu Negócio.
 *
 * A partir dos dados públicos de um lugar (Google Places API), calcula uma
 * nota de 0 a 100 e uma lista de verificações com status e recomendação.
 */

export type CheckStatus = "ok" | "warn" | "fail";

export interface CheckResult {
  key: string;
  label: string;
  status: CheckStatus;
  points: number;
  maxPoints: number;
  detail: string;
  tip: string;
  // Item que a análise externa NÃO consegue confirmar (ex.: capa, verificação,
  // categorias secundárias quando a ficha pública não mostra). É exibido como
  // "não confirmado" e NÃO entra na nota (nem soma nem penaliza).
  unknown?: boolean;
}

/** Dados normalizados que a auditoria consome (vindos da Places API). */
export interface PlaceData {
  placeId?: string;
  name: string;
  address?: string;
  primaryType?: string;
  types?: string[];
  phone?: string;
  website?: string;
  rating?: number;
  reviewCount?: number;
  hasHours?: boolean;
  weekdayDescriptions?: string[];
  openNow?: boolean;
  photoCount?: number;
  photoName?: string;
  photoUrl?: string;
  // Campos extras vindos da extensão (não existem na Places API)
  postsCount?: number;
  qaCount?: number;
  qaAnswered?: number;
  attributesCount?: number;
  secondaryCount?: number;
  reviewReplies?: number;
  reviewsSampled?: number;
  photos360?: boolean;
  lastPost?: string;
  hasSpecialHours?: boolean;
  videoCount?: number;
  verified?: boolean;
  hasLogo?: boolean;
  // Sinais de confiança da extensão: quais seções foram realmente lidas e se o
  // aviso de "reivindicar" apareceu. Guiam o que marcamos como "não confirmado".
  claimPromptSeen?: boolean;
  reviewsKnown?: boolean;
  mediaKnown?: boolean;
  postsKnown?: boolean;
  qaKnown?: boolean;
  aboutKnown?: boolean;
  // Quando a empresa é um cliente CONECTADO, enriquecemos com dados REAIS do
  // Google Business Profile (a Places API não diz qual foto é capa/logo).
  // undefined = fonte não sabe (não cravar "sem capa"); true/false = certeza.
  hasCover?: boolean;
  realData?: boolean; // dados reais do Business Profile (cliente conectado)
  // --- Análise profunda da extensão (v6): Busca + Maps, aba por aba ---
  deepScan?: boolean;
  fromSearch?: boolean;
  overviewKnown?: boolean;
  ratingDist?: Record<string, number>;
  negativeShare?: number;
  lastReviewDays?: number;
  reviews90d?: number;
  reviewsCoverDays?: number;
  reviewsComplete?: boolean;
  negTotal?: number;
  negReplied?: number;
  topics?: { t: string; n: number }[];
  ownerPhotos?: number;
  lastPostDays?: number;
  // A galeria foi lida, mas estes itens não puderam ser distinguidos com segurança.
  videosUnsure?: boolean;
  photos360Unsure?: boolean;
  /** "AAAA-MM" da foto mais nova vista; exact = lida na aba "Mais recentes". */
  lastPhotoAt?: string;
  lastPhotoExact?: boolean;
  lastOwnerPhotoAt?: string;
  lastReplyDays?: number;
  /** Avaliações sem resposta mais novas que a última resposta do proprietário. */
  pendingReviews?: number;
  coverW?: number;
  coverH?: number;
  coverStreetview?: boolean;
  logoW?: number;
  actions?: string[];
  social?: string[];
  productsSections?: string[];
  attributes?: string[];
  popularTimes?: boolean;
  priceRange?: string;
  source?: "places" | "extension";
  businessStatus?: string;
  description?: string;
  googleMapsUri?: string;
  searchUri?: string;
  priceLevel?: string;
  lat?: number;
  lng?: number;
}

export interface AuditReport {
  place: PlaceData;
  score: number;
  checks: CheckResult[];
  strengths: string[];
  priorities: string[];
  // Problemas graves que limitam a nota (critério GMN): o perfil não passa de `max`.
  cap?: { max: number; reasons: string[] };
  /** Itens de preenchimento pedidos pelo Google: prontos e lidos. */
  fill?: { done: number; total: number; missing: string[] };
  confirmed?: boolean; // dados confirmados na fonte oficial do Google (Places)
  competitors?: {
    keyword?: string; segmentAvg: number | null; myRank: number | null; total: number;
    list: { rank: number; name: string; rating: number; reviewCount: number; isPaid?: boolean; image?: string | null; category?: string | null; openNow?: boolean | null; website?: string | null; snippet?: string | null; lat: number; lng: number; isMe?: boolean }[];
  };
}

/** Leitura da extensão sem as seções essenciais: a nota não é confiável e não
 *  deve ser exibida (o que não foi lido ficaria fora da conta e a inflaria).
 *  Usa só os dados do perfil, então vale também para análises já salvas. */
export function isIncomplete(place: PlaceData): boolean {
  if (place.source !== "extension") return false;
  return !(place.deepScan && place.overviewKnown && place.reviewsKnown && place.mediaKnown && place.aboutKnown);
}

/** Por que a leitura ficou incompleta. Extensões antigas (antes da 5.0) não
 *  abrem as abas da ficha, então nunca geram nota: a saída é atualizar. */
export function incompleteReason(place: PlaceData): { outdated: boolean; missing: string[] } {
  if (!isIncomplete(place)) return { outdated: false, missing: [] };
  if (!place.deepScan) return { outdated: true, missing: [] };
  const missing = [
    !place.overviewKnown && "Visão geral", !place.reviewsKnown && "Avaliações",
    !place.aboutKnown && "Sobre", !place.mediaKnown && "Fotos",
  ].filter((x): x is string => !!x);
  return { outdated: false, missing };
}

/**
 * De onde vem cada item, conferido na Central de Ajuda do Perfil da Empresa
 * (dez/2026). O Google NÃO publica pesos, limites nem fórmula de nota: os pontos
 * e as faixas usadas aqui são sempre critério GMN.
 *  - posicao: o Google liga o item à classificação/visibilidade local.
 *  - recomenda: o Google orienta fazer, sem dizer que muda a posição.
 */
const help = (id: number) => `https://support.google.com/business/answer/${id}?hl=pt-BR`;
const SOURCES: Record<string, ["posicao" | "recomenda", number]> = {
  category: ["posicao", 7249669], endereco: ["posicao", 7091], hours: ["posicao", 7091], hesp: ["posicao", 7091],
  attrs: ["posicao", 9049526], verif: ["posicao", 7091], reviews: ["posicao", 7091], rating: ["posicao", 7091],
  resp: ["posicao", 7091], photos: ["posicao", 7091], fotorec: ["posicao", 10515606],
  negresp: ["recomenda", 3474122], resprec: ["recomenda", 3474122], phone: ["recomenda", 3038177], website: ["recomenda", 3038177],
  nome: ["recomenda", 3038177], description: ["recomenda", 3038177], cat2: ["recomenda", 7249669], capa: ["recomenda", 6103862],
  capaq: ["recomenda", 6103862], logo: ["recomenda", 6103862], vids: ["recomenda", 6103862], fotosprop: ["recomenda", 10515606],
  posts: ["recomenda", 7342169], social: ["recomenda", 13580646], prodserv: ["recomenda", 10515606], acoes: ["recomenda", 6218037],
  fotos360: ["recomenda", 160464], status: ["recomenda", 15300196],
};
export const checkOrigin = (key: string) =>
  !SOURCES[key] ? "Critério GMN" : SOURCES[key][0] === "posicao" ? "Google: ajuda na posição" : "Recomendado pelo Google";
export const checkSource = (key: string): string | undefined => (SOURCES[key] ? help(SOURCES[key][1]) : undefined);

/** Regras de nome do Google que dá para conferir só pelo texto. Conservador:
 *  siglas e traços são comuns em nomes reais e não são acusados. */
function nameIssues(name: string): string[] {
  const out: string[] = [];
  if (/https?:|www\.|\.com\b/i.test(name)) out.push("endereço de site");
  if (/\(?\d{2}\)?\s?9?\d{4}[-\s]?\d{4}/.test(name)) out.push("telefone");
  if (/[®™©]/.test(name)) out.push("símbolo de marca registrada");
  if (/\b(ltda|eireli|s\/a)\b\.?/i.test(name)) out.push("termo jurídico (LTDA, EIRELI)");
  if (/\b24\s?(h|hs|hrs|horas)\b/i.test(name)) out.push("horário de funcionamento");
  const words = name.match(/\p{L}{5,}/gu) ?? [];
  if (words.length >= 2 && words.every((w) => w === w.toUpperCase())) out.push("nome todo em maiúsculas");
  return out;
}
const SOCIAL_SITE = /^https?:\/\/(?:[\w-]+\.)*(instagram\.com|facebook\.com|fb\.com|fb\.me|tiktok\.com|wa\.me|whatsapp\.com|linktr\.ee|bit\.ly|t\.me)(\/|$)/i;

function check(
  key: string,
  label: string,
  status: CheckStatus,
  points: number,
  maxPoints: number,
  detail: string,
  tip: string,
  unknown = false,
): CheckResult {
  return { key, label, status, points, maxPoints, detail, tip, unknown };
}

/** Meses completos desde "AAAA-MM" (o Google não mostra o dia). */
function photoAge(at?: string): number | null {
  const m = at?.match(/^(\d{4})-(\d{2})$/);
  if (!m) return null;
  const now = new Date();
  return Math.max(0, now.getUTCFullYear() * 12 + now.getUTCMonth() + 1 - (+m[1] * 12 + +m[2]));
}
const monthLabel = (at: string) => `${at.slice(5)}/${at.slice(0, 4)}`;

/** Item "não confirmado": a análise externa não consegue verificar. Fica neutro
 *  (status de aviso) e é EXCLUÍDO da nota — nem soma nem penaliza. */
function unknownCheck(key: string, label: string, detail: string, tip: string): CheckResult {
  return check(key, label, "warn", 0, 0, detail, tip, true);
}

export function auditPlace(place: PlaceData): AuditReport {
  const checks: CheckResult[] = [];

  // Operacional
  if (place.businessStatus === "OPERATIONAL") {
    checks.push(check("status", "Status do perfil", "ok", 5, 5, "Perfil ativo e operacional.",
      "Mantenha o perfil marcado como aberto e com os horários corretos."));
  } else if (place.businessStatus) {
    checks.push(check("status", "Status do perfil", "fail", 0, 5, "Perfil marcado como fechado.",
      "Mantenha o perfil marcado como aberto e com os horários corretos."));
  } else {
    checks.push(unknownCheck("status", "Status do perfil", "Status não confirmado pela análise externa.",
      "Mantenha o perfil marcado como aberto e com os horários corretos."));
  }

  // Categoria
  const hasType = !!(place.primaryType || (place.types && place.types.length));
  checks.push(
    check(
      "category",
      "Categoria definida",
      hasType ? "ok" : "fail",
      hasType ? 12 : 0,
      12,
      hasType ? `Categoria: ${place.primaryType ?? place.types?.[0]}.` : "Sem categoria principal.",
      "Escolha a categoria principal mais específica e adicione categorias secundárias.",
    ),
  );

  // Telefone
  const hasPhone = !!place.phone;
  checks.push(
    check(
      "phone",
      "Telefone de contato",
      hasPhone ? "ok" : "fail",
      hasPhone ? 8 : 0,
      8,
      hasPhone ? `Telefone: ${place.phone}.` : "Nenhum telefone cadastrado.",
      "Adicione um telefone para facilitar o contato direto do cliente.",
    ),
  );

  // Site
  const hasSite = !!place.website;
  const socialSite = hasSite && SOCIAL_SITE.test(place.website!);
  checks.push(
    check(
      "website",
      "Site cadastrado",
      hasSite && !socialSite ? "ok" : "warn",
      !hasSite ? 0 : socialSite ? 3 : 8,
      8,
      socialSite ? `O link cadastrado como site leva a uma rede social ou a outro serviço: ${place.website}.` : hasSite ? `Site: ${place.website}.` : "Nenhum site cadastrado.",
      socialSite ? "O Google pede o site próprio da empresa, não página de rede social. Coloque as redes no campo Perfis sociais." : "Cadastre o site da própria empresa (pode ser uma página simples).",
    ),
  );

  // Endereço. Quem atende em domicílio deve ocultá-lo (regra do Google), então a
  // falta dele nunca é tratada como erro.
  if (place.address) {
    checks.push(check("endereco", "Endereço", "ok", 6, 6, `Endereço: ${place.address}.`, "Mantenha o endereço exato e completo."));
  } else {
    checks.push(unknownCheck("endereco", "Endereço ou área de atendimento",
      "Endereço não visível. Quem atende no local do cliente deve mesmo ocultá-lo.",
      "Informe o endereço exato ou, se atende em domicílio, a área de atendimento."));
  }

  // Horários
  const hasHours = !!place.hasHours;
  checks.push(
    check(
      "hours",
      "Horário de funcionamento",
      hasHours ? "ok" : "fail",
      hasHours ? 10 : 0,
      10,
      hasHours ? "Horários preenchidos." : "Sem horário de funcionamento.",
      "Preencha os horários — inclusive feriados — para aparecer melhor nas buscas.",
    ),
  );

  // Descrição. A Places API não expõe a descrição que o dono escreveu (só um
  // resumo editorial raro); por isso, sem descrição e sem o "Sobre" lido pela
  // extensão, marcamos "não confirmado" em vez de cravar "ausente".
  const hasDesc = !!(place.description && place.description.trim().length > 20);
  const descReadable = place.source === "extension" && place.aboutKnown === true;
  const descLen = place.description?.trim().length ?? 0;
  const descBad = hasDesc && /https?:|www\.|\d+\s?%\s?(off|de desconto)|R\$\s?\d/i.test(place.description!);
  if (descBad && place.source === "extension") {
    checks.push(check("description", "Descrição da empresa", "warn", 2, 6, "A descrição parece ter link, preço ou promoção, o que o Google não permite nesse campo.",
      "Retire links, preços e promoções da descrição; use postagens de oferta para isso."));
  } else if (hasDesc && descLen >= 250) {
    checks.push(check("description", "Descrição da empresa", "ok", 6, 6, `Descrição preenchida (${descLen} caracteres).`,
      "Conte o que a empresa oferece, o que a diferencia e sua história. Sem links, preços ou promoções."));
  } else if (hasDesc) {
    checks.push(check("description", "Descrição da empresa", "warn", 4, 6, `Descrição curta (${descLen} caracteres).`,
      "Use mais da descrição (até 750 caracteres): o que oferece, diferenciais e história da empresa."));
  } else if (descReadable) {
    checks.push(check("description", "Descrição da empresa", "warn", 0, 6, "Descrição curta ou ausente.",
      "Conte o que a empresa oferece, o que a diferencia e sua história. Sem links, preços ou promoções."));
  } else {
    checks.push(unknownCheck("description", "Descrição da empresa",
      "Descrição não confirmada pela análise externa (conecte o perfil para confirmar).",
      "Conte o que a empresa oferece, o que a diferencia e sua história. Sem links, preços ou promoções."));
  }

  // Nota média
  const rating = place.rating ?? 0;
  let ratingStatus: CheckStatus = "fail";
  let ratingPts = 0;
  if (rating >= 4.5) { ratingStatus = "ok"; ratingPts = 10; }
  else if (rating >= 4.0) { ratingStatus = "warn"; ratingPts = 7; }
  else if (rating > 0) { ratingStatus = "warn"; ratingPts = 3; }
  checks.push(
    check(
      "rating",
      "Nota média",
      ratingStatus,
      ratingPts,
      10,
      rating > 0 ? `Nota ${rating.toFixed(1)} de 5.` : "Sem avaliações.",
      "Resolva as causas das reclamações e peça avaliação a todos os clientes. O Google proíbe pedir só aos satisfeitos ou oferecer brindes em troca.",
    ),
  );

  // Número de avaliações
  const reviews = place.reviewCount ?? 0;
  let revStatus: CheckStatus = "fail";
  let revPts = 0;
  if (reviews >= 50) { revStatus = "ok"; revPts = 15; }
  else if (reviews >= 10) { revStatus = "warn"; revPts = 10; }
  else if (reviews > 0) { revStatus = "warn"; revPts = 5; }
  checks.push(
    check(
      "reviews",
      "Volume de avaliações",
      revStatus,
      revPts,
      15,
      (reviews > 0 ? `${reviews} avaliações.` : "Nenhuma avaliação.") +
        (place.topics?.length ? ` Temas mais citados: ${place.topics.slice(0, 5).map((t) => `${t.t} (${t.n})`).join(", ")}.` : ""),
      "Peça avaliação a todos os clientes por link ou QR code, sem oferecer nada em troca (regra do Google).",
    ),
  );

  // Fotos
  const photos = place.photoCount ?? 0;
  let photoStatus: CheckStatus = "fail";
  let photoPts = 0;
  if (photos >= 12) { photoStatus = "ok"; photoPts = 10; }
  else if (photos >= 3) { photoStatus = "warn"; photoPts = 6; }
  else if (photos > 0) { photoStatus = "warn"; photoPts = 3; }
  checks.push(
    check(
      "photos",
      "Fotos do perfil",
      photoStatus,
      photoPts,
      10,
      photos > 0 ? `${photos}+ fotos encontradas.` : "Poucas ou nenhuma foto.",
      "O Google pede pelo menos 3 fotos de cada tipo: fachada, interior, produtos e equipe ou serviço. Use fotos reais e nítidas.",
    ),
  );

  // Pré-análise profunda (extensão): checklist completo de ~20 itens, como o GBP.
  if (place.source === "extension") {
    const nameOk = !!place.name && place.name.length >= 2;
    const issues = nameOk ? nameIssues(place.name) : [];
    checks.push(check("nome", "Nome do negócio", !nameOk ? "fail" : issues.length ? "warn" : "ok", nameOk && !issues.length ? 4 : 0, 4,
      !nameOk ? "Nome não identificado." : issues.length ? `"${place.name}": confira ${issues.join(", ")}. O Google não aceita isso no nome; símbolos e termos jurídicos, só com prova na fachada.` : place.name,
      "Use o nome real da fachada, sem extras. Informação indevida no nome pode levar à suspensão do perfil."));

    // Categorias secundárias: a ficha pública quase nunca mostra. Só confirmamos
    // PRESENÇA; ausência vira "não confirmado" (não cravamos "sem categorias").
    const sec = place.secondaryCount ?? 0;
    if (sec >= 1) {
      checks.push(check("cat2", "Categorias secundárias", "ok", 2, 2, `${sec} categoria(s) secundária(s).`,
        "Use o menor número de categorias que descreva o negócio, e as mais específicas (orientação do Google)."));
    } else {
      checks.push(unknownCheck("cat2", "Categorias secundárias",
        "Não aparecem na ficha pública — não confirmado pela análise externa.",
        "Use o menor número de categorias que descreva o negócio, e as mais específicas (orientação do Google)."));
    }

    if (place.hasSpecialHours === true) {
      checks.push(check("hesp", "Horário especial (feriados)", "ok", 4, 4, "Horário especial configurado.",
        "Configure horários de feriados para não frustrar o cliente."));
    } else if (place.hasSpecialHours === false) {
      checks.push(check("hesp", "Horário especial (feriados)", "warn", 0, 4,
        "O Google avisa que \"os horários podem ser diferentes\": o horário de feriado não foi confirmado pelo proprietário.",
        "Confirme os horários de feriados no perfil para o Google parar de exibir o aviso de incerteza."));
    } else {
      checks.push(unknownCheck("hesp", "Horário especial (feriados)",
        "Não confirmado pela análise externa.",
        "Configure horários de feriados para não frustrar o cliente."));
    }

    const attrs = place.attributesCount ?? 0;
    const attrTip = "Preencha atributos (wi-fi, acessibilidade, formas de pagamento, etc.).";
    // Zero atributos pode ser falha de leitura: só pontua quando leu algum.
    if (place.deepScan && place.aboutKnown && attrs >= 1) {
      const st: CheckStatus = attrs >= 8 ? "ok" : attrs >= 1 ? "warn" : "fail";
      checks.push(check("attrs", "Atributos / opções de serviço", st, attrs >= 8 ? 6 : attrs >= 3 ? 4 : 2, 6,
        attrs ? `${attrs} atributo(s) na aba Sobre.` : "Nenhum atributo preenchido na aba Sobre.", attrTip));
    } else if (attrs >= 1) {
      checks.push(check("attrs", "Atributos / opções de serviço", attrs >= 3 ? "ok" : "warn", attrs >= 3 ? 6 : 2, 6,
        `${attrs} atributo(s).`, attrTip));
    } else {
      checks.push(unknownCheck("attrs", "Atributos / opções de serviço",
        "Não confirmado pela análise externa.",
        "Preencha atributos (wi-fi, acessibilidade, formas de pagamento, etc.)."));
    }

    // Verificado: a ficha pública não tem selo de "verificado". O único sinal é o
    // aviso "Reivindicar" (= NÃO verificado). Sem ele, não dá para confirmar.
    if (place.verified === false) {
      checks.push(check("verif", "Perfil verificado", "fail", 0, 10,
        "Aviso de 'reivindicar' visível: perfil não reivindicado.",
        "Verifique o perfil pelo painel do Google para liberar todos os recursos."));
    } else if (place.verified === true) {
      checks.push(check("verif", "Perfil verificado", "ok", 10, 10, "Perfil verificado.",
        "Verifique o perfil pelo painel do Google para liberar todos os recursos."));
    } else {
      checks.push(unknownCheck("verif", "Perfil verificado",
        "Não confirmado pela análise externa (conecte o perfil para confirmar).",
        "Verifique o perfil pelo painel do Google para liberar todos os recursos."));
    }

    const photos = place.photoCount ?? 0;
    const real = place.realData === true;
    // Capa/logo: só a API do Business Profile (cliente conectado) sabe qual foto é
    // capa/logo. Com dados reais, cravamos; senão, "não confirmado".
    // Capa: com dados reais (cliente conectado) sabemos a capa oficial; pela ficha
    // pública, a extensão detecta a foto de destaque do topo (o que o cliente vê).
    const coverSrc = real ? "confirmado no Google" : "foto de destaque no topo da ficha";
    if (place.hasCover === true) {
      checks.push(check("capa", "Foto de capa", "ok", 4, 4, `Foto de capa/destaque definida (${coverSrc}).`, "Defina uma foto de capa de alta qualidade e representativa."));
    } else if (place.hasCover === false) {
      checks.push(check("capa", "Foto de capa", "fail", 0, 4, real ? "Sem foto de capa (confirmado no Google)." : "Sem foto de destaque no topo da ficha.", "Defina uma foto de capa de alta qualidade e representativa."));
    } else {
      checks.push(unknownCheck("capa", "Foto de capa",
        "Não foi possível confirmar a foto de capa na análise externa.",
        "Defina uma foto de capa de alta qualidade e representativa."));
    }
    // Qualidade da foto de capa: o Google recomenda no mínimo 720×720. Mede a
    // resolução real da imagem; só avalia quando conseguimos carregá-la.
    if (place.hasCover !== false && place.coverW) {
      const w = place.coverW, h = place.coverH ?? 0, min = Math.min(w, h || w);
      if (place.coverStreetview) {
        checks.push(check("capaq", "Qualidade da foto de capa", "warn", 0, 3,
          "A foto de destaque é uma imagem do Street View (vista da rua), não uma foto enviada pela empresa.",
          "Suba uma foto própria de alta qualidade para virar o destaque, no lugar da imagem da rua."));
      } else {
        const st: CheckStatus = min >= 720 ? "ok" : min >= 480 ? "warn" : "fail";
        checks.push(check("capaq", "Qualidade da foto de capa", st, min >= 720 ? 3 : min >= 480 ? 1 : 0, 3,
          `Resolução da foto de destaque: ${w}×${h || "?"} px${min < 720 ? " (abaixo do recomendado de 720×720)" : ""}.`,
          "Use fotos nítidas de pelo menos 720×720 px (idealmente 1080 px ou mais)."));
      }
    }
    if (place.hasLogo === true) {
      const lq = place.logoW && place.logoW < 250 ? ` (imagem pequena: ${place.logoW}px — o Google recomenda 250px ou mais)` : "";
      checks.push(check("logo", "Logo / imagem de perfil", "ok", 3, 3,
        (real ? "Logo definido (confirmado no Google)" : "Logo / imagem de perfil identificado na ficha") + lq + ".",
        place.logoW && place.logoW < 250 ? "Suba um logo quadrado de pelo menos 250×250 px." : "Adicione o logo da marca ao perfil."));
    } else if (real) {
      checks.push(check("logo", "Logo", "fail", 0, 3, "Logo não definido (confirmado no Google).",
        "Adicione o logo da marca ao perfil."));
    } else {
      checks.push(unknownCheck("logo", "Logo", "Não confirmado pela análise externa.",
        "Adicione o logo da marca ao perfil."));
    }
    // Vídeos / 360°: confiáveis só se a aba de Mídia foi lida.
    const videos = place.videoCount ?? 0;
    if (videos >= 1) {
      checks.push(check("vids", "Vídeos", "ok", 3, 3, `${videos} vídeo(s).`, "Adicione vídeos curtos para diferenciar o perfil."));
    } else if (place.mediaKnown && !place.videosUnsure) {
      checks.push(check("vids", "Vídeos", "warn", 0, 3, "Sem vídeos.", "Adicione vídeos curtos para diferenciar o perfil."));
    } else {
      checks.push(unknownCheck("vids", "Vídeos", "Não confirmado pela análise externa.", "Adicione vídeos curtos para diferenciar o perfil."));
    }

    const posts = place.postsCount ?? 0;
    const lp = place.lastPostDays;
    const postTip = "Publique novidades, ofertas e eventos com regularidade. O Google arquiva postagens com mais de 6 meses.";
    if (posts >= 1 && typeof lp === "number") {
      // O Google não define frequência; só diz que arquiva postagens após 6 meses.
      const st: CheckStatus = lp <= 30 ? "ok" : lp <= 180 ? "warn" : "fail";
      checks.push(check("posts", "Postagens recentes", st, lp <= 30 ? 6 : lp <= 90 ? 4 : lp <= 180 ? 2 : 0, 6,
        `${posts} postagem(ns) · a última há ${lp === 0 ? "menos de 1 dia" : `${lp} dia(s)`}${lp > 30 ? " (sem novidades no último mês)" : ""}.`, postTip));
    } else if (posts >= 1) {
      // Existe postagem, mas sem data não dá para dizer que é recente.
      checks.push(unknownCheck("posts", "Postagens recentes", `${posts} postagem(ns), mas a data não pôde ser confirmada.`, postTip));
    } else if (place.postsKnown) {
      checks.push(check("posts", "Postagens recentes", "fail", 0, 6, "Nenhuma postagem visível na ficha do Google Maps.", postTip));
    } else {
      checks.push(unknownCheck("posts", "Postagens recentes", "Não confirmado pela análise externa.", postTip));
    }

    // Última imagem. O Google só informa mês e ano. Data antiga só vira problema
    // se veio da aba "Mais recentes"; senão pode existir foto mais nova.
    const age = photoAge(place.lastPhotoAt);
    const photoTip = "O Google recomenda adicionar fotos e vídeos regularmente para melhorar a posição na busca. Publique fotos novas todo mês.";
    if (age != null && (place.lastPhotoExact || age <= 1)) {
      const st: CheckStatus = age <= 1 ? "ok" : age <= 3 ? "warn" : "fail";
      const own = place.lastOwnerPhotoAt && place.lastOwnerPhotoAt !== place.lastPhotoAt ? ` Entre as fotos da empresa que abrimos, a mais nova é de ${monthLabel(place.lastOwnerPhotoAt)}.` : "";
      checks.push(check("fotorec", "Última foto publicada", st, age <= 1 ? 10 : age <= 3 ? 5 : 0, 10,
        `A foto mais nova que vimos (da empresa ou de clientes) é de ${monthLabel(place.lastPhotoAt!)}.${own}`, photoTip));
    } else {
      checks.push(unknownCheck("fotorec", "Última foto publicada", age != null
        ? `Vimos foto de ${monthLabel(place.lastPhotoAt!)}, mas pode haver mais nova: data da última não confirmada.`
        : "A data da última foto não pôde ser confirmada.", photoTip));
    }

    if (place.photos360 === true) {
      checks.push(check("fotos360", "Fotos 360°", "ok", 2, 2, "Tem foto(s) 360°.",
        "Fotos 360° (tour virtual) aumentam a confiança e o tempo de atenção."));
    } else {
      checks.push(unknownCheck("fotos360", "Fotos 360°", "Opcional: não confirmado e não conta na nota.",
        "Fotos 360° (tour virtual) aumentam a confiança e o tempo de atenção."));
    }

    // Perguntas e respostas: o Google só oferece em algumas categorias e regiões e
    // desligou a API em nov/2025. Mostramos se existir; a falta não é problema.
    if ((place.qaCount ?? 0) > 0) {
      checks.push(unknownCheck("qa", "Perguntas e respostas", `${place.qaCount} pergunta(s) na ficha. Não conta na nota.`,
        "Responda as perguntas dos clientes."));
    }

    if (place.reviewsSampled && place.reviewsSampled > 0) {
      const rep = place.reviewReplies ?? 0;
      const rate = rep / place.reviewsSampled;
      checks.push(check("resp", "Respostas às avaliações", rate >= 0.7 ? "ok" : rate > 0 ? "warn" : "fail", rate >= 0.7 ? 6 : rate > 0 ? 3 : 0, 6,
        `${rep} de ${place.reviewsSampled} avaliações lidas têm resposta do proprietário.`,
        "Responda as avaliações (boas e ruins) — mostra cuidado e melhora a reputação."));
    }
  }

  // ---------- Itens da análise profunda (extensão v6) ----------
  if (place.source === "extension" && place.deepScan) {
    // Respostas às avaliações negativas (1 a 3 estrelas) da amostra lida.
    const negT = place.negTotal ?? 0;
    if (place.reviewsKnown && negT > 0) {
      const negR = place.negReplied ?? 0;
      const st: CheckStatus = negR === negT ? "ok" : negR > 0 ? "warn" : "fail";
      checks.push(check("negresp", "Respostas às avaliações negativas", st, negR === negT ? 4 : negR > 0 ? 2 : 0, 4,
        `${negR} de ${negT} avaliações de 1 a 3 estrelas lidas têm resposta do proprietário.`,
        "Responda TODAS as avaliações negativas com educação e solução — quem lê decide por elas."));
    }

    // Última resposta do proprietário. Resposta antiga só é problema se há
    // avaliação mais nova esperando resposta.
    const replyTip = "Responda cada nova avaliação em poucos dias.";
    const noReply = place.reviewsKnown && (place.reviewsSampled ?? 0) > 0 && (place.reviewReplies ?? 0) === 0;
    if (noReply) {
      checks.push(check("resprec", "Última resposta a avaliações", "fail", 0, 5,
        `Nenhuma resposta do proprietário nas ${place.reviewsSampled} avaliações lidas.`, replyTip));
    } else if (typeof place.lastReplyDays === "number") {
      const d = place.lastReplyDays, wait = place.pendingReviews ?? 0;
      const st: CheckStatus = d <= 30 || !wait ? "ok" : d <= 90 ? "warn" : "fail";
      checks.push(check("resprec", "Última resposta a avaliações", st, st === "ok" ? 5 : st === "warn" ? 2 : 0, 5,
        `Última resposta do proprietário há ${d <= 1 ? "no máximo 1 dia" : `cerca de ${d} dias`}` +
        (wait ? `; ${wait} avaliação(ões) mais nova(s) sem resposta.` : "; nenhuma avaliação mais nova esperando resposta."), replyTip));
    }

    // Frescor: quando foi a avaliação mais recente.
    if (typeof place.lastReviewDays === "number") {
      const d = place.lastReviewDays;
      const st: CheckStatus = d <= 30 ? "ok" : d <= 90 ? "warn" : "fail";
      checks.push(check("recentes", "Avaliações recentes", st, d <= 30 ? 5 : d <= 90 ? 2 : 0, 5,
        d <= 1 ? "A avaliação mais recente é de hoje ou ontem." : `A avaliação mais recente é de ${d} dias atrás.`,
        "Avaliações novas mostram que o negócio está ativo: peça avaliação a cada atendimento."));
    }

    // Ritmo: avaliações nos últimos 90 dias (só crava se a amostra cobre 90 dias).
    if (typeof place.reviews90d === "number") {
      const n = place.reviews90d;
      const covers = (place.reviewsCoverDays ?? 0) >= 90 || place.reviewsComplete === true;
      if (n >= 6 || covers) {
        const st: CheckStatus = n >= 6 ? "ok" : n >= 1 ? "warn" : "fail";
        checks.push(check("ritmo", "Ritmo de novas avaliações", st, n >= 6 ? 3 : n >= 1 ? 1 : 0, 3,
          `${n}${covers ? "" : "+"} avaliação(ões) nos últimos 90 dias.`,
          "Mantenha um fluxo constante (2 ou mais por mês) com link/QR code de avaliação."));
      }
    }

    // Distribuição das notas: peso das avaliações de 1 e 2 estrelas.
    if (typeof place.negativeShare === "number") {
      const pct = Math.round(place.negativeShare * 100);
      const st: CheckStatus = pct <= 5 ? "ok" : pct <= 12 ? "warn" : "fail";
      checks.push(check("dist", "Avaliações de 1 e 2 estrelas", st, pct <= 5 ? 4 : pct <= 12 ? 2 : 0, 4,
        `${pct}% das avaliações são de 1 ou 2 estrelas.`,
        "Trate as causas das reclamações, responda com solução e peça avaliação a todos os clientes, sem escolher só os satisfeitos (regra do Google)."));
    }

    if (place.overviewKnown) {
      const acts = place.actions ?? [];
      const actTip = "Se a sua categoria permitir, ative os links de agendamento, reserva, cardápio ou pedido.";
      checks.push(acts.length
        ? check("acoes", "Botões de ação (agendar, reservar, cardápio, pedido)", "ok", 3, 3, `Disponível: ${acts.slice(0, 4).join(", ")}.`, actTip)
        : unknownCheck("acoes", "Botões de ação (agendar, reservar, cardápio, pedido)", "Nenhum na ficha. O Google só libera para algumas categorias, então não conta na nota.", actTip));

      const soc = place.social ?? [];
      checks.push(check("social", "Redes sociais vinculadas", soc.length ? "ok" : "warn", soc.length ? 2 : 0, 2,
        soc.length ? `Vinculadas: ${soc.join(", ")}.` : "Nenhuma rede social vinculada ao perfil.",
        "Adicione Instagram, Facebook e outras redes no perfil (campo Perfis sociais)."));

      if (place.productsSections?.length) {
        checks.push(check("prodserv", "Produtos / serviços cadastrados", "ok", 4, 4,
          `Seções na ficha: ${place.productsSections.join(", ")}.`,
          "Cadastre produtos e serviços com foto, preço e descrição."));
      } else {
        checks.push(unknownCheck("prodserv", "Produtos / serviços cadastrados",
          "Não aparecem na ficha pública — não confirmado pela análise externa.",
          "Cadastre produtos e serviços com foto, preço e descrição."));
      }
    }

    if (typeof place.ownerPhotos === "number") {
      const n = place.ownerPhotos;
      checks.push(check("fotosprop", "Fotos enviadas pelo proprietário", n >= 10 ? "ok" : "warn", n >= 10 ? 4 : n >= 1 ? 2 : 0, 4,
        `${n} foto(s) publicadas pelo proprietário.`,
        "Publique fotos próprias toda semana (fachada, equipe, produtos) — não dependa das fotos de clientes."));
    }

    if (place.website) {
      const https = /^https:\/\//i.test(place.website);
      checks.push(check("https", "Site seguro (https)", https ? "ok" : "warn", https ? 2 : 0, 2,
        https ? "O site abre com https." : "O site está sem https (aparece como \"não seguro\").",
        "Ative o certificado SSL (https) do site — o Google e os clientes desconfiam de site não seguro."));
    }
  }

  // Itens "não confirmado" ficam FORA da nota (não somam nem penalizam).
  const scored = checks.filter((c) => !c.unknown);
  const maxTotal = scored.reduce((s, c) => s + c.maxPoints, 0);
  const rawScore = scored.reduce((s, c) => s + c.points, 0);
  const base = maxTotal ? Math.round((rawScore / maxTotal) * 100) : 0;

  // Problema grave limita a nota: muitos itens fáceis (telefone, horário…) não
  // podem compensar a falta do essencial. Limites são critério GMN.
  // Sinais de perfil parado: só entram os que foram realmente lidos.
  const pAge = photoAge(place.lastPhotoAt);
  const stale = (place.deepScan ? [
    [(place.lastReviewDays ?? 0) > 90, "sem avaliação nova há mais de 90 dias"],
    [place.postsKnown === true && (!place.postsCount || (place.lastPostDays ?? 0) > 180), "sem postagem ativa"],
    [place.lastPhotoExact === true && pAge != null && pAge > 3, "sem foto nova há mais de 3 meses"],
    [((place.reviewsSampled ?? 0) >= 5 && (place.reviewReplies ?? 0) === 0) || ((place.lastReplyDays ?? 0) > 90 && (place.pendingReviews ?? 0) > 0), "avaliações sem resposta"],
  ] as [boolean, string][] : []).filter(([on]) => on).map(([, why]) => why);
  const caps: [boolean, number, string][] = [
    [stale.length >= 3, 49, `perfil parado (${stale.join(", ")})`],
    [stale.length === 2, 69, `pouca atividade (${stale.join(" e ")})`],
    [place.businessStatus === "CLOSED_PERMANENTLY", 40, "perfil marcado como fechado"],
    [place.verified === false, 49, "perfil não reivindicado"],
    [rating > 0 && rating < 3.5, 49, "nota média abaixo de 3,5"],
    [rating >= 3.5 && rating < 4, 74, "nota média abaixo de 4,0"],
    [(place.reviewsSampled ?? 0) >= 5 && (place.reviewReplies ?? 0) === 0, 74, "nenhuma avaliação respondida"],
    [reviews === 0, 49, "sem avaliações"],
  ];
  const hit = caps.filter(([on]) => on);
  const max = hit.length ? Math.min(...hit.map(([, m]) => m)) : 100;
  const score = Math.min(base, max);
  const cap = base > max ? { max, reasons: hit.filter(([, m]) => m === max).map(([, , why]) => why) } : undefined;

  // Preenchimento: o que o Google pede para completar o perfil, só com o que deu
  // para ler. É a contagem mais próxima da "Força do perfil", que só o dono vê e
  // cuja porcentagem o Google não explica. Não mede qualidade nem posição.
  const asked = ["category", "endereco", "hours", "hesp", "phone", "website", "description", "attrs", "capa", "logo", "photos", "vids", "posts"];
  const read = checks.filter((c) => asked.includes(c.key) && !c.unknown);
  const fill = { done: read.filter((c) => c.points > 0).length, total: read.length, missing: read.filter((c) => c.points === 0).map((c) => c.label) };

  const strengths = checks.filter((c) => c.status === "ok" && !c.unknown).map((c) => c.label);
  const priorities = checks
    .filter((c) => c.status !== "ok" && !c.unknown)
    .sort((a, b) => (b.maxPoints - b.points) - (a.maxPoints - a.points))
    .map((c) => c.tip);

  return { place, score, cap, fill, checks, strengths, priorities };
}
