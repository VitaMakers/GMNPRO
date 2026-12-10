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
  reviewsText?: string;
  mediaText?: string;
  postsText?: string;
  qaText?: string;
  aboutText?: string;
}

export interface ParsedProfile {
  name: string;
  rating?: number; reviewCount?: number; category?: string; address?: string;
  phone?: string; website?: string; hasHours?: boolean; verified?: boolean;
  businessStatus?: string; description?: string; photoCount?: number; photoUrl?: string;
  postsCount?: number; qaCount?: number; qaAnswered?: number;
  attributesCount?: number; attributes?: string[]; foundingDate?: string; mapsUri?: string;
  secondaryCount?: number; hasSpecialHours?: boolean; videoCount?: number; hasLogo?: boolean; ownerReplies?: number; reviewsSampled?: number;
  photos360?: boolean; lastPost?: string;
  // Sinais de CONFIANÇA: quais seções a extensão realmente conseguiu abrir/ler.
  // Quando uma seção não foi capturada, o servidor marca o item como
  // "não confirmado" em vez de afirmar ausência.
  claimPromptSeen?: boolean; // viu o aviso "Reivindicar/Seja o proprietário"
  reviewsKnown?: boolean; mediaKnown?: boolean; postsKnown?: boolean; qaKnown?: boolean; aboutKnown?: boolean;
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
  const hasSpecialHours = /feriado|Horário especial|horário comercial especial|Horas especiais/i.test(T);
  // Verificação: a página pública não traz um selo de "verificado". O único sinal
  // é o aviso "Reivindicar/Seja o proprietário" (que indica NÃO reivindicado).
  // Visto o aviso => verified=false (confiável). Sem o aviso => undefined (não dá
  // para confirmar só pela ficha pública); o servidor marca "não confirmado".
  const claimPromptSeen = /Reivindicar|Reivindique|É você o propriet|Seja o propriet|É o seu negócio/i.test(T);
  const verified = claimPromptSeen ? false : undefined;
  const photos360 = MT ? /\b360\b|esféric/i.test(MT) : undefined;
  const lastPost = (() => { const m = PT.match(/(há|faz)\s+([^\n.,]{1,20})/i); return m ? m[0] : undefined; })();
  const ownerReplies = (RT.match(/Resposta d[oa] propriet[áa]ri|Response from the owner/gi) || []).length;
  const reviewsSampled = (RT.match(/\b(há|faz)\s+\d|\d+\s+(dia|semana|mês|mes|ano)s?\s+atrás|ago\b/gi) || []).length || undefined;
  const videoCount = (() => { const src = MT || T; const m = src.match(/(\d+)\s*vídeos?/i); return m ? parseInt(m[1], 10) : (/\bvídeos?\b/i.test(src) ? 1 : 0); })();
  // Categorias secundárias: "Categorias: A, B" quase nunca aparece na ficha
  // pública. Só confirmamos PRESENÇA; ausência vira "não confirmado" no servidor.
  const secMatch = T.match(/Categorias?:\s*([^\n]{3,200})/i);
  const secondaryCount = secMatch ? Math.max(0, secMatch[1].split(/,|·/).filter((x) => x.trim()).length - 1) : 0;
  const businessStatus = /Fechado permanentemente|Encerrado definitivamente/i.test(T) ? "CLOSED_PERMANENTLY" : "OPERATIONAL";

  return {
    name, rating, reviewCount, category, address, phone, website: x.website,
    hasHours, businessStatus,
    description, photoCount, photoUrl: photos[0],
    postsCount, qaCount, qaAnswered,
    attributesCount: attrSet.size || undefined, attributes: attrSet.size ? [...attrSet].slice(0, 25) : undefined,
    foundingDate: founding, mapsUri: x.mapsUri,
    secondaryCount, hasSpecialHours, videoCount, verified, hasLogo: false,
    ownerReplies, reviewsSampled, photos360, lastPost,
    claimPromptSeen,
    reviewsKnown: !!RT, mediaKnown: !!MT, postsKnown: !!PT, qaKnown: !!QT, aboutKnown: !!AB,
  };
}
