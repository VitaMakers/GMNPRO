/**
 * Extrai os dados do perfil a partir do conteúdo bruto que a extensão envia
 * (texto do painel da empresa no Google Busca/Maps). Fica no servidor para
 * poder melhorar sem reinstalar a extensão.
 */
export interface ExtScrape {
  name?: string;
  text?: string;
  photos?: string[];
  website?: string;
  category?: string;
  title?: string;
  mapsUri?: string;
  isMaps?: boolean;
  lat?: number;
  lng?: number;
  reviewsText?: string;
  mediaText?: string;
  postsText?: string;
  qaText?: string;
  aboutText?: string;
  /** Varredura profunda do Maps (extensão v6+). Ausente em versões antigas. */
  deep?: DeepScan;
  /** Dados lidos no painel da Busca do Google (fluxo Busca → Maps). */
  search?: SearchScan;
  searchText?: string;
}

export interface DeepReview { r: number | null; d: number | null; reply: boolean; replyD: number | null; len: number; guide: boolean; photos: number }
export interface DeepScan {
  v?: number;
  /** Maps em "visualização limitada" (sem login no Google): faltam seções. */
  limited?: boolean;
  /** Conta Google conectada: só então a ausência de uma aba é ausência real. */
  loggedIn?: boolean;
  steps?: string[];
  diag?: { step: string; ok: boolean | null; note?: string }[];
  overview?: {
    name?: string; rating?: number; reviewCount?: number; category?: string; address?: string; phone?: string;
    website?: string; plusCode?: string; claim?: boolean; actions?: string[]; social?: string[]; hours?: string[];
    specialHours?: boolean; popularTimes?: boolean; price?: string; dist?: Record<string, number>;
    productsSections?: string[]; ownerPostsSection?: boolean; tabs?: string[];
    coverPresent?: boolean; coverUrl?: string; coverStreetview?: boolean; coverRes?: { w: number; h: number } | null;
    logoPresent?: boolean; logoUrl?: string; logoRes?: { w: number; h: number } | null;
  };
  reviews?: { sorted?: boolean; loaded?: number; complete?: boolean; items?: DeepReview[]; topics?: { t: string; n: number }[] } | null;
  posts?: { opened?: boolean; count?: number; lastDays?: number | null };
  about?: { groups?: { h: string; items: string[] }[]; description?: string } | null;
  media?: { total?: number; owner?: number; videos?: number; chips?: string[]; has360?: boolean; none?: boolean } | null;
  /** Data (mês/ano) da foto mais nova vista. exact = lida na aba "Mais recentes". */
  photo?: { latest?: { y: number; m: number } | null; owner?: { y: number; m: number } | null; exact?: boolean };
}
export interface SearchScan {
  name?: string; website?: string; category?: string; address?: string; phone?: string;
  social?: string[]; actions?: string[]; claim?: boolean; posts?: number; lastPostDays?: number; qaCount?: number;
}

export interface ParsedProfile {
  name: string;
  rating?: number; reviewCount?: number; category?: string; address?: string;
  phone?: string; website?: string; hasHours?: boolean; verified?: boolean;
  businessStatus?: string; description?: string; photoCount?: number; photoUrl?: string;
  postsCount?: number; qaCount?: number; qaAnswered?: number;
  attributesCount?: number; attributes?: string[]; foundingDate?: string; mapsUri?: string;
  lat?: number; lng?: number;
  secondaryCount?: number; hasSpecialHours?: boolean; videoCount?: number; hasLogo?: boolean; ownerReplies?: number; reviewsSampled?: number;
  photos360?: boolean; lastPost?: string;
  // Sinais de CONFIANÇA: quais seções a extensão realmente conseguiu abrir/ler.
  // Quando uma seção não foi capturada, o servidor marca o item como
  // "não confirmado" em vez de afirmar ausência.
  claimPromptSeen?: boolean; // viu o aviso "Reivindicar/Seja o proprietário"
  reviewsKnown?: boolean; mediaKnown?: boolean; postsKnown?: boolean; qaKnown?: boolean; aboutKnown?: boolean;
  // --- Análise profunda (v6) ---
  deepScan?: boolean; fromSearch?: boolean; steps?: string[]; limitedView?: boolean;
  weekdayDescriptions?: string[];
  ratingDist?: Record<string, number>; negativeShare?: number;
  lastReviewDays?: number; reviews90d?: number; reviewsCoverDays?: number; reviewsSorted?: boolean; reviewsComplete?: boolean;
  negTotal?: number; negReplied?: number; topics?: { t: string; n: number }[];
  avgReviewLen?: number; reviewsWithPhotos?: number; localGuides?: number;
  ownerPhotos?: number; lastPostDays?: number; videosUnsure?: boolean; photos360Unsure?: boolean;
  actions?: string[]; social?: string[]; productsSections?: string[];
  overviewKnown?: boolean; popularTimes?: boolean; priceRange?: string; plusCode?: string;
  hasCover?: boolean; coverW?: number; coverH?: number; coverStreetview?: boolean;
  coverUrl?: string; logoUrl?: string; logoW?: number;
  lastPhotoAt?: string; lastPhotoExact?: boolean; lastOwnerPhotoAt?: string;
  lastReplyDays?: number; pendingReviews?: number;
}

export function parseScrape(x: ExtScrape): ParsedProfile {
  const T = (x.text ?? "").replace(/ /g, " ");
  const lines = T.split("\n").map((l) => l.trim()).filter(Boolean);
  const find = (re: RegExp) => { const m = T.match(re); return m ? m[1] : undefined; };

  // Nota ancorada ao "(N)" das avaliações: "4,6 (289)" — evita pegar estrelas de reviews.
  const anchor = T.match(/([0-5][.,]\d)\s*[\(（]\s*([\d.]{1,9})\s*[\)）]/);
  const rating = (() => {
    const m = anchor
      || T.match(/([0-5][.,]\d)\s*(?:\u2605|★|estrela)/)
      || T.match(/\b([0-5][.,]\d)\b/);
    const v = m ? parseFloat(m[1].replace(",", ".")) : undefined;
    return v != null && v >= 1 && v <= 5 ? v : undefined;
  })();

  // Avaliações: do próprio âncora, ou "289 avaliações/Avaliar"
  const reviewCount = (() => {
    if (anchor) return parseInt(anchor[2].replace(/\./g, ""), 10);
    const m = T.match(/([\d.]{1,9})\s*(?:avaliaç|coment|Avaliar|avaliac|review)/i);
    return m ? parseInt(m[1].replace(/\./g, ""), 10) : undefined;
  })();

  // Categoria: usa a dica do DOM, depois tenta no texto.
  let category: string | undefined = (x.category || "").trim() || undefined;
  const ratingLine = lines.find((l) => anchor && l.includes(anchor[0])) || lines.find((l) => /^[0-5][.,]\d/.test(l)) || "";
  if (!category && ratingLine.includes("·")) category = ratingLine.split("·").pop()?.trim();
  if (category && /coment|avaliaç|Google/i.test(category)) category = undefined;
  if (!category) {
    // Linha de categoria do tipo "Ótica em Campinas, Brasil" (logo após a nota)
    const idx = ratingLine ? lines.indexOf(ratingLine) : -1;
    const cand = (idx >= 0 ? lines.slice(idx + 1, idx + 4) : lines.slice(0, 4))
      .find((l) => / em /.test(l) && l.length < 60 && !/\d{2}/.test(l) && !/avaliaç|coment|Endereço|Horário|Telefone|Opções/i.test(l));
    if (cand) category = cand.split(/ em | - |,/)[0].trim();
  }
  if (category && (/\d/.test(category) || category.length > 40)) category = undefined;

  // Endereço: linha com rua + cidade/CEP
  const address = lines.find((l) => /(^|\b)(R\.|Av\.|Rua|Avenida|Rod\.|Rodovia|Praça|Al\.|Alameda)\s/.test(l) && /\d/.test(l) && l.length < 160)
    || find(/((?:R\.|Av\.|Rua|Avenida)[^\n]{5,120}\d{5}-?\d{3}[^\n]{0,20})/);

  // Telefone BR
  const phone = find(/(\(\d{2}\)\s*\d{4,5}-?\d{4})/);

  // Serviços / Atributos: "Serviços: A, B, C" e seções de comodidades
  const attrSet = new Set<string>();
  for (const re of [/Serviços?:\s*([^\n]{3,300})/i, /Opções de serviço:\s*([^\n]{3,300})/i, /Comodidades?:\s*([^\n]{3,300})/i, /Acessibilidade:\s*([^\n]{3,300})/i, /Formas de pagamento:\s*([^\n]{3,300})/i]) {
    const mm = T.match(re);
    if (mm) mm[1].split(/,|·/).forEach((a) => { const t = a.replace(/\.\.\.$|…$/, "").trim(); if (t && t.length >= 2 && t.length <= 50) attrSet.add(t); });
  }
  for (const sec of T.match(/(Opções de serviço|Acessibilidade|Comodidades|Formas de pagamento|Público|Oferece|Destaques)[\s\S]{0,300}/gi) || []) {
    for (const line of sec.split("\n").slice(1)) {
      const t = line.trim();
      if (t && t.length <= 40 && /^[A-Za-zÀ-ú]/.test(t)) attrSet.add(t);
    }
  }

  // Blocos finos capturados ao abrir cada aba no Maps (vazios = não lidos).
  const RT = x.reviewsText ?? "";
  const MT = x.mediaText ?? "";
  const PT = x.postsText ?? "";
  const QT = x.qaText ?? "";
  const AB = x.aboutText ?? "";

  // Descrição: preferir o texto da aba "Sobre" (confiável); senão, o texto geral.
  let description: string | undefined;
  const descSrc = AB || T;
  const di = descSrc.search(/Do estabelecimento|Sobre este|Descrição/i);
  if (di >= 0) description = descSrc.slice(di, di + 500).replace(/^[^\n]*\n/, "").split("\n").filter(Boolean).slice(0, 3).join(" ").trim();

  // Posts e Q&A só são confiáveis no Maps (na Busca há seções genéricas).
  const postsCount = x.isMaps ? (() => { const src = PT || T; const m = src.match(/(\d+)\s*(?:novidades|postagens|atualizações)/i); return m ? parseInt(m[1], 10) : undefined; })() : undefined;
  // Q&A: contagem total pelo marcador "(N)"/"N perguntas"; respondidas contadas
  // de verdade no texto da aba de Perguntas (não mais "achou 'respondido' => todas").
  const qaSrc = QT || T;
  const qaCount = (() => {
    const m = qaSrc.match(/perguntas?\s*[\(（]\s*(\d+)\s*[\)）]/i)  // "Ver todas as perguntas (1)"
      || qaSrc.match(/(\d+)\s*perguntas?\b/i);
    return m ? parseInt(m[1], 10) : undefined;
  })();
  const qaAnswered = (() => {
    if (!qaCount) return undefined;
    if (!QT) return undefined; // aba de Perguntas não foi aberta → não confirmar
    const ans = (QT.match(/\brespost[ao]s?\b|respondid/gi) || []).length;
    return Math.min(qaCount, ans);
  })();

  const founding = find(/(?:Aberto desde|Inaugurado em|Fundado em|Estabelecido em|Há (\d+) anos)/i);

  const photos = (x.photos ?? []).filter(Boolean);
  const photoCount = photos.length >= 3 ? photos.length : (() => { const m = T.match(/(\d+)\s*fotos?/i); return m ? parseInt(m[1], 10) : undefined; })();

  let name = (x.name ?? "").trim();
  if (!name || /^(Resultados|Pesquisa|Google)/i.test(name)) {
    name = lines.find((l) => l.length >= 3 && !/^[\d.,]|★|avaliaç|Patrocinad|Resultados/i.test(l)) || x.name || "Empresa";
  }

  const hasHours = /\b(Aberto|Fechado|Horário|Fecha|Abre às|Abre)\b/i.test(T);
  // "Os horários podem ser diferentes" é o aviso do Google quando o dono NÃO
  // confirmou o horário do feriado — antes isso contava como "configurado".
  const hasSpecialHours = /podem ser diferentes|may differ/i.test(T) ? false
    : /Horário especial|horário de feriado|Horas especiais|holiday hours/i.test(T) ? true : undefined;
  // Verificação: a página pública não traz um selo de "verificado". O único sinal
  // é o aviso "Reivindicar/Seja o proprietário" (que indica NÃO reivindicado).
  // Visto o aviso => verified=false (confiável). Sem o aviso => undefined (não dá
  // para confirmar só pela ficha pública); o servidor marca "não confirmado".
  const claimPromptSeen = /Reivindicar|Reivindique|É você o propriet|Seja o propriet|É o seu negócio/i.test(T);
  const verified = claimPromptSeen ? false : undefined;
  // "Street View e 360°" junta a vista da rua com fotos 360°: não prova que a
  // empresa tem 360°. Só conta aba própria de 360°/tour virtual.
  const tabs360 = MT.split("\n").filter((c) => /tour virtual|visita virtual|virtual tour|360/i.test(c));
  const photos360 = tabs360.some((c) => !/street ?view|vista d[ae] rua/i.test(c)) ? true : undefined;
  const photos360Unsure = tabs360.length > 0 && !photos360;
  // Coordenadas reais: da extensão (x.lat/x.lng) ou extraídas da URL do Maps que
  // ela já envia (mapsUri). "!3d<lat>!4d<lng>" é a posição exata; "@lat,lng" é o
  // centro do mapa (fallback). Assim funciona até na extensão já instalada.
  const coord = (() => {
    if (typeof x.lat === "number" && typeof x.lng === "number") return { lat: x.lat, lng: x.lng };
    const u = x.mapsUri || "";
    let m = u.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/) || u.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
    if (!m) return { lat: undefined as number | undefined, lng: undefined as number | undefined };
    const lat = parseFloat(m[1]), lng = parseFloat(m[2]);
    return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : { lat: undefined as number | undefined, lng: undefined as number | undefined };
  })();
  const lastPost = (() => { const m = PT.match(/(há|faz)\s+([^\n.,]{1,20})/i); return m ? m[0] : undefined; })();
  const ownerReplies = (RT.match(/Resposta d[oa] propriet[áa]ri|Response from the owner/gi) || []).length;
  const reviewsSampled = (RT.match(/\b(há|faz)\s+\d|\d+\s+(dia|semana|mês|mes|ano)s?\s+atrás|ago\b/gi) || []).length || undefined;
  const videoCount = (() => { const src = MT || T; const m = src.match(/(\d+)\s*vídeos?/i); return m ? parseInt(m[1], 10) : (/\bvídeos?\b/i.test(src) ? 1 : 0); })();
  // Categorias secundárias: "Categorias: A, B" quase nunca aparece na ficha
  // pública. Só confirmamos PRESENÇA; ausência vira "não confirmado" no servidor.
  const secMatch = T.match(/Categorias?:\s*([^\n]{3,200})/i);
  const secondaryCount = secMatch ? Math.max(0, secMatch[1].split(/,|·/).filter((x) => x.trim()).length - 1) : 0;
  const businessStatus = /Fechado permanentemente|Encerrado definitivamente/i.test(T) ? "CLOSED_PERMANENTLY" : "OPERATIONAL";

  const base: ParsedProfile = {
    name, rating, reviewCount, category, address, phone, website: x.website,
    hasHours, businessStatus,
    description, photoCount, photoUrl: photos[0],
    postsCount, qaCount, qaAnswered,
    attributesCount: attrSet.size || undefined, attributes: attrSet.size ? [...attrSet].slice(0, 25) : undefined,
    foundingDate: founding, mapsUri: x.mapsUri, lat: coord.lat, lng: coord.lng,
    secondaryCount, hasSpecialHours, videoCount, verified, hasLogo: false,
    ownerReplies, reviewsSampled, photos360, photos360Unsure, lastPost,
    claimPromptSeen,
    reviewsKnown: !!RT, mediaKnown: !!MT, postsKnown: !!PT, qaKnown: !!QT, aboutKnown: !!AB,
  };
  return applyDeep(base, x);
}

const posInt = (n: unknown) => (typeof n === "number" && isFinite(n) && n >= 0 ? Math.round(n) : undefined);

/** Sobrepõe o que a varredura profunda leu de forma ESTRUTURADA (rótulos do
 *  Google) ao que o parser de texto deduziu. Só preenche o que foi lido. */
function applyDeep(p: ParsedProfile, x: ExtScrape): ParsedProfile {
  const d = x.deep;
  const s = x.search;
  if (!d && !s) return p;
  const out: ParsedProfile = { ...p, deepScan: !!d, fromSearch: !!s, steps: d?.steps, limitedView: !!d?.limited };
  const o = d?.overview;
  if (o) {
    out.overviewKnown = true;
    if (o.name) out.name = o.name;
    if (typeof o.rating === "number" && o.rating >= 1 && o.rating <= 5) out.rating = o.rating;
    if (posInt(o.reviewCount) != null) out.reviewCount = posInt(o.reviewCount);
    if (o.category) out.category = o.category.slice(0, 60);
    if (o.address) out.address = o.address.slice(0, 200);
    if (o.phone) out.phone = o.phone.slice(0, 40);
    if (o.website) out.website = o.website;
    if (o.hours?.length) { out.weekdayDescriptions = o.hours.slice(0, 7); out.hasHours = true; }
    if (typeof o.specialHours === "boolean") out.hasSpecialHours = o.specialHours;
    if (o.claim) { out.claimPromptSeen = true; out.verified = false; }
    out.actions = (o.actions ?? []).slice(0, 15);
    out.social = [...new Set(o.social ?? [])];
    out.productsSections = o.productsSections ?? [];
    out.popularTimes = o.popularTimes;
    out.priceRange = o.price;
    out.plusCode = o.plusCode;
    // Foto de capa (destaque no topo) + qualidade. Só crava quando a extensão leu.
    if (typeof o.coverPresent === "boolean") out.hasCover = o.coverPresent;
    if (o.coverUrl) out.coverUrl = o.coverUrl;
    if (o.coverStreetview === true) out.coverStreetview = true;
    if (o.coverRes && o.coverRes.w) { out.coverW = o.coverRes.w; out.coverH = o.coverRes.h; }
    // Logo (imagem de perfil): só confirma PRESENÇA; ausência nunca é afirmada.
    if (o.logoPresent) { out.hasLogo = true; if (o.logoUrl) out.logoUrl = o.logoUrl; if (o.logoRes && o.logoRes.w) out.logoW = o.logoRes.w; }
    if (o.dist) {
      const dist: Record<string, number> = {};
      for (const k of ["1", "2", "3", "4", "5"]) dist[k] = posInt(o.dist[k]) ?? 0;
      const tot = Object.values(dist).reduce((a, b) => a + b, 0);
      if (tot > 0) { out.ratingDist = dist; out.negativeShare = (dist["1"] + dist["2"]) / tot; }
    }
  }
  const r = d?.reviews;
  if (r?.items?.length) {
    const items = r.items;
    out.reviewsKnown = true;
    out.reviewsSampled = items.length;
    out.ownerReplies = items.filter((i) => i.reply).length;
    const neg = items.filter((i) => i.r != null && i.r <= 3);
    out.negTotal = neg.length;
    out.negReplied = neg.filter((i) => i.reply).length;
    out.reviewsSorted = !!r.sorted;
    out.reviewsComplete = !!r.complete;
    const ages = items.map((i) => i.d).filter((v): v is number => typeof v === "number");
    if (r.sorted && ages.length) {
      out.lastReviewDays = Math.min(...ages);
      out.reviewsCoverDays = Math.max(...ages);
      out.reviews90d = ages.filter((a) => a <= 90).length;
    }
    // Última resposta do dono e quantas avaliações mais novas ficaram sem resposta.
    const replies = items.map((i) => i.replyD).filter((v): v is number => typeof v === "number");
    if (replies.length) {
      const last = Math.min(...replies);
      out.lastReplyDays = last;
      out.pendingReviews = items.filter((i) => !i.reply && typeof i.d === "number" && i.d < last).length;
    }
    const lens = items.map((i) => i.len).filter((v) => v > 0);
    out.avgReviewLen = lens.length ? Math.round(lens.reduce((a, b) => a + b, 0) / lens.length) : 0;
    out.reviewsWithPhotos = items.filter((i) => i.photos > 0).length;
    out.localGuides = items.filter((i) => i.guide).length;
  }
  const full = !!d && !d.limited && d.loggedIn === true;
  const tabs = (o?.tabs ?? []).join("\n");
  // Perfil sem nenhuma avaliação (logado, sem nota, sem total e sem a aba).
  if (full && o && !out.reviewsKnown && o.rating == null && !o.reviewCount && !/avalia|resenha|review/i.test(tabs)) {
    out.reviewsKnown = true;
    out.reviewCount = 0;
  }
  if (r?.topics?.length) out.topics = r.topics.slice(0, 10);
  if (d?.posts?.opened) {
    out.postsKnown = true;
    out.postsCount = posInt(d.posts.count) ?? 0;
    if (typeof d.posts.lastDays === "number") out.lastPostDays = d.posts.lastDays;
  }
  // Logado e sem aba de Atualizações nem seção do proprietário: não há postagens.
  else if (full && d?.posts?.opened === false && o && !o.ownerPostsSection && !/atualiza|novidade|postage|updates|posts/i.test(tabs)) {
    out.postsKnown = true;
    out.postsCount = 0;
  }
  const ab = d?.about;
  if (ab) {
    // Na visualização limitada a aba Sobre vem incompleta: usamos o que aparece,
    // mas sem afirmar ausência (atributos/descrição ficam só por presença).
    out.aboutKnown = !d?.limited;
    const all = (ab.groups ?? []).flatMap((g) => g.items);
    const positive = all.filter((t) => !/^(não|nao|no )\b/i.test(t));
    out.attributesCount = positive.length;
    out.attributes = positive.slice(0, 30);
    if (ab.description && ab.description.length > (out.description?.length ?? 0)) out.description = ab.description.slice(0, 1000);
  }
  const ym = (v?: { y: number; m: number } | null) => {
    const now = new Date();
    if (!v || !Number.isInteger(v.y) || !Number.isInteger(v.m) || v.m < 1 || v.m > 12 || v.y < 2005) return undefined;
    // +1 mês de folga: o servidor roda em UTC.
    return v.y * 12 + v.m > now.getUTCFullYear() * 12 + now.getUTCMonth() + 2 ? undefined : `${v.y}-${String(v.m).padStart(2, "0")}`;
  };
  out.lastPhotoAt = ym(d?.photo?.latest);
  out.lastOwnerPhotoAt = ym(d?.photo?.owner);
  out.lastPhotoExact = !!out.lastPhotoAt && d?.photo?.exact === true;
  const m = d?.media;
  if (m?.none) {
    // Sem galeria: só afirma "sem fotos" se logado e sem foto de destaque.
    if (full && !o?.coverPresent && !(out.photoCount ?? 0)) { out.mediaKnown = true; out.videoCount = 0; }
  } else if (m) {
    out.mediaKnown = true;
    const total = posInt(m.total) ?? 0;
    const allLoaded = total > 0 && total >= (out.photoCount ?? 0) * 0.9;
    if (posInt(m.total) && (posInt(m.total) ?? 0) > (out.photoCount ?? 0)) out.photoCount = posInt(m.total);
    // Mesma contagem do total = o filtro da galeria não chegou a trocar. E, com a
    // galeria carregada pela metade, uma contagem baixa não prova que há poucas.
    const owner = posInt(m.owner), videos = posInt(m.videos);
    if (owner != null && owner !== total && (allLoaded || owner >= 10)) out.ownerPhotos = owner;
    if (videos != null && videos === total) { out.videoCount = 0; out.videosUnsure = true; }
    else if (videos != null) out.videoCount = videos;
  }
  if (s) {
    if (!out.website && s.website) out.website = s.website;
    if (!out.phone && s.phone) out.phone = s.phone;
    if (!out.address && s.address) out.address = s.address;
    if (s.claim) { out.claimPromptSeen = true; out.verified = false; }
    out.social = [...new Set([...(out.social ?? []), ...(s.social ?? [])])];
    out.actions = [...new Set([...(out.actions ?? []), ...(s.actions ?? [])])].slice(0, 15);
    // Posts vistos na Busca valem quando o Maps não tinha a aba de Atualizações.
    if (!out.postsCount && s.posts) {
      out.postsCount = s.posts; out.postsKnown = true;
      if (typeof s.lastPostDays === "number") out.lastPostDays = s.lastPostDays;
    }
    if (out.qaCount == null && s.qaCount != null) out.qaCount = s.qaCount;
  }
  return out;
}
