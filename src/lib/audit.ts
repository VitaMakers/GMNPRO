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
  // Quando a empresa é um cliente CONECTADO, enriquecemos com dados REAIS do
  // Google Business Profile (a Places API não diz qual foto é capa/logo).
  // undefined = fonte não sabe (não cravar "sem capa"); true/false = certeza.
  hasCover?: boolean;
  realData?: boolean; // dados reais do Business Profile (cliente conectado)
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
  confirmed?: boolean; // dados confirmados na fonte oficial do Google (Places)
  competitors?: {
    keyword?: string; segmentAvg: number | null; myRank: number | null; total: number;
    list: { rank: number; name: string; rating: number; reviewCount: number; isPaid?: boolean; image?: string | null; category?: string | null; openNow?: boolean | null; website?: string | null; snippet?: string | null; lat: number; lng: number; isMe?: boolean }[];
  };
}

function check(
  key: string,
  label: string,
  status: CheckStatus,
  points: number,
  maxPoints: number,
  detail: string,
  tip: string,
): CheckResult {
  return { key, label, status, points, maxPoints, detail, tip };
}

export function auditPlace(place: PlaceData): AuditReport {
  const checks: CheckResult[] = [];

  // Operacional
  const operational = place.businessStatus === "OPERATIONAL" || !place.businessStatus;
  checks.push(
    check(
      "status",
      "Status do perfil",
      operational ? "ok" : "fail",
      operational ? 5 : 0,
      5,
      operational ? "Perfil ativo e operacional." : "Perfil marcado como fechado.",
      "Mantenha o perfil marcado como aberto e com os horários corretos.",
    ),
  );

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
      hasPhone ? 10 : 0,
      10,
      hasPhone ? `Telefone: ${place.phone}.` : "Nenhum telefone cadastrado.",
      "Adicione um telefone para facilitar o contato direto do cliente.",
    ),
  );

  // Site
  const hasSite = !!place.website;
  checks.push(
    check(
      "website",
      "Site cadastrado",
      hasSite ? "ok" : "warn",
      hasSite ? 13 : 0,
      13,
      hasSite ? `Site: ${place.website}.` : "Nenhum site cadastrado.",
      "Adicione um site (pode ser uma landing page) para ganhar autoridade e cliques.",
    ),
  );

  // Horários
  const hasHours = !!place.hasHours;
  checks.push(
    check(
      "hours",
      "Horário de funcionamento",
      hasHours ? "ok" : "fail",
      hasHours ? 12 : 0,
      12,
      hasHours ? "Horários preenchidos." : "Sem horário de funcionamento.",
      "Preencha os horários — inclusive feriados — para aparecer melhor nas buscas.",
    ),
  );

  // Descrição
  const hasDesc = !!(place.description && place.description.trim().length > 20);
  checks.push(
    check(
      "description",
      "Descrição da empresa",
      hasDesc ? "ok" : "warn",
      hasDesc ? 8 : 0,
      8,
      hasDesc ? "Descrição preenchida." : "Descrição curta ou ausente.",
      "Escreva uma descrição com as palavras-chave que os clientes buscam.",
    ),
  );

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
      "Peça avaliações a clientes satisfeitos; mire em manter acima de 4,5.",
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
      reviews > 0 ? `${reviews} avaliações.` : "Nenhuma avaliação.",
      "Crie uma rotina de pedir avaliações (link e QR code) para acumular volume.",
    ),
  );

  // Fotos
  const photos = place.photoCount ?? 0;
  let photoStatus: CheckStatus = "fail";
  let photoPts = 0;
  if (photos >= 10) { photoStatus = "ok"; photoPts = 15; }
  else if (photos >= 3) { photoStatus = "warn"; photoPts = 9; }
  else if (photos > 0) { photoStatus = "warn"; photoPts = 4; }
  checks.push(
    check(
      "photos",
      "Fotos do perfil",
      photoStatus,
      photoPts,
      15,
      photos > 0 ? `${photos}+ fotos encontradas.` : "Poucas ou nenhuma foto.",
      "Suba fotos novas com frequência — use a ferramenta de Geotag para otimizá-las.",
    ),
  );

  // Pré-análise profunda (extensão): checklist completo de ~20 itens, como o GBP.
  if (place.source === "extension") {
    const nameOk = !!place.name && place.name.length >= 2;
    checks.push(check("nome", "Nome do negócio", nameOk ? "ok" : "fail", nameOk ? 4 : 0, 4,
      nameOk ? place.name : "Nome não identificado.", "O nome deve ser o real da fachada, sem palavras-chave extras."));

    const sec = place.secondaryCount ?? 0;
    checks.push(check("cat2", "Categorias secundárias", sec >= 1 ? "ok" : "warn", sec >= 1 ? 5 : 0, 5,
      sec > 0 ? `${sec} categoria(s) secundária(s).` : "Sem categorias secundárias.",
      "Adicione todas as categorias que descrevem seus serviços."));

    checks.push(check("hesp", "Horário especial (feriados)", place.hasSpecialHours ? "ok" : "warn", place.hasSpecialHours ? 3 : 0, 3,
      place.hasSpecialHours ? "Horário especial configurado." : "Sem horário especial/feriados.",
      "Configure horários de feriados para não frustrar o cliente."));

    const attrs = place.attributesCount ?? 0;
    checks.push(check("attrs", "Atributos / opções de serviço", attrs >= 3 ? "ok" : attrs >= 1 ? "warn" : "fail", attrs >= 3 ? 5 : attrs >= 1 ? 2 : 0, 5,
      attrs > 0 ? `${attrs} atributo(s).` : "Poucos atributos.",
      "Preencha atributos (wi-fi, acessibilidade, formas de pagamento, etc.)."));

    checks.push(check("verif", "Perfil verificado", place.verified ? "ok" : "fail", place.verified ? 6 : 0, 6,
      place.verified ? "Perfil verificado." : "Perfil aparenta não verificado.",
      "Verifique o perfil pelo painel do Google para liberar todos os recursos."));

    const photos = place.photoCount ?? 0;
    const real = place.realData === true;
    // Capa: só a API do Business Profile (cliente conectado) sabe qual foto é a
    // capa. Com dados reais, cravamos com certeza; na análise externa (Places)
    // NÃO afirmamos "sem capa" — só sinalizamos que não dá para confirmar.
    if (place.hasCover === true) {
      checks.push(check("capa", "Foto de capa", "ok", 4, 4, "Foto de capa definida (confirmado no Google).", "Defina uma foto de capa de alta qualidade."));
    } else if (place.hasCover === false) {
      checks.push(check("capa", "Foto de capa", "fail", 0, 4, "Sem foto de capa (confirmado no Google).", "Defina uma foto de capa de alta qualidade."));
    } else {
      checks.push(check("capa", "Foto de capa", photos >= 1 ? "ok" : "warn", photos >= 1 ? 4 : 0, 4,
        photos >= 1 ? "Perfil tem fotos (capa não confirmada — análise externa)." : "Capa não confirmada (análise externa).",
        "Defina uma foto de capa de alta qualidade."));
    }
    checks.push(check("logo", "Logo", place.hasLogo ? "ok" : "warn", place.hasLogo ? 3 : 0, 3,
      place.hasLogo
        ? (real ? "Logo definido (confirmado no Google)." : "Logo definido.")
        : (real ? "Logo não definido (confirmado no Google)." : "Logo não identificado (análise externa)."),
      "Adicione o logo da marca ao perfil."));
    checks.push(check("fvar", "Variedade de fotos", photos >= 8 ? "ok" : photos >= 3 ? "warn" : "fail", photos >= 8 ? 5 : photos >= 3 ? 3 : 0, 5,
      `${photos} foto(s).`, "Suba fotos de fachada, interior, produtos e equipe."));

    const videos = place.videoCount ?? 0;
    checks.push(check("vids", "Vídeos", videos >= 1 ? "ok" : "warn", videos >= 1 ? 3 : 0, 3,
      videos > 0 ? `${videos} vídeo(s).` : "Sem vídeos.", "Adicione vídeos curtos para diferenciar o perfil."));

    const posts = place.postsCount ?? 0;
    checks.push(check("posts", "Postagens recentes", posts >= 1 ? "ok" : "warn", posts >= 1 ? 6 : 0, 6,
      posts > 0 ? `${posts} postagem(ns)${place.lastPost ? ` · última ${place.lastPost}` : ""}.` : "Sem postagens recentes.",
      "Poste novidades/ofertas toda semana para manter o perfil ativo."));
    checks.push(check("fotos360", "Fotos 360°", place.photos360 ? "ok" : "warn", place.photos360 ? 2 : 0, 2,
      place.photos360 ? "Tem foto(s) 360°." : "Sem fotos 360°.",
      "Fotos 360° (tour virtual) aumentam a confiança e o tempo de atenção."));

    const qa = place.qaCount ?? 0;
    const qaOk = qa > 0 && (place.qaAnswered ?? 0) > 0;
    checks.push(check("qa", "Perguntas e respostas", qaOk ? "ok" : "warn", qaOk ? 4 : 0, 4,
      qa > 0 ? `${place.qaAnswered ?? 0}/${qa} respondidas.` : "Sem perguntas e respostas.",
      "Crie e responda perguntas frequentes no perfil."));

    if (place.reviewsSampled && place.reviewsSampled > 0) {
      const rep = place.reviewReplies ?? 0;
      const rate = rep / place.reviewsSampled;
      checks.push(check("resp", "Respostas às avaliações", rate >= 0.7 ? "ok" : rate > 0 ? "warn" : "fail", rate >= 0.7 ? 5 : rate > 0 ? 2 : 0, 5,
        `${rep} de ${place.reviewsSampled} avaliações recentes respondidas pelo proprietário.`,
        "Responda as avaliações (boas e ruins) — mostra cuidado e melhora a reputação."));
    }
  }

  const maxTotal = checks.reduce((s, c) => s + c.maxPoints, 0);
  const rawScore = checks.reduce((s, c) => s + c.points, 0);
  const score = Math.round((rawScore / maxTotal) * 100);

  const strengths = checks.filter((c) => c.status === "ok").map((c) => c.label);
  const priorities = checks
    .filter((c) => c.status !== "ok")
    .sort((a, b) => (b.maxPoints - b.points) - (a.maxPoints - a.points))
    .map((c) => c.tip);

  return { place, score, checks, strengths, priorities };
}
