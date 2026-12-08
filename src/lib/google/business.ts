/**
 * Chamadas à Business Profile API do Google (contas, locais e postagens).
 */

const ACCOUNT_MGMT = "https://mybusinessaccountmanagement.googleapis.com/v1";
const BUSINESS_INFO = "https://mybusinessbusinessinformation.googleapis.com/v1";
const LEGACY_V4 = "https://mybusiness.googleapis.com/v4";
const QANDA = "https://mybusinessqanda.googleapis.com/v1";

export interface GoogleAccount {
  name: string; // accounts/123
  accountName?: string;
  type?: string;
}

export interface GoogleLocation {
  name: string; // locations/456 (ou accounts/123/locations/456 no v4)
  title?: string;
  storefrontAddress?: { addressLines?: string[]; locality?: string; administrativeArea?: string };
}

async function getJson<T>(url: string, accessToken: string): Promise<T> {
  const res = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
  if (!res.ok) throw new Error(`GET ${url} -> ${res.status}: ${await res.text()}`);
  return res.json();
}

export async function listAccounts(accessToken: string): Promise<GoogleAccount[]> {
  // Paginação: a API de contas devolve no máximo 20 por página. Sem seguir o
  // nextPageToken, contas além da 1ª página ficavam de fora (perfis sumiam).
  const out: GoogleAccount[] = [];
  let pageToken: string | undefined;
  let guard = 0;
  do {
    const url = new URL(`${ACCOUNT_MGMT}/accounts`);
    url.searchParams.set("pageSize", "20");
    if (pageToken) url.searchParams.set("pageToken", pageToken);
    const data = await getJson<{ accounts?: GoogleAccount[]; nextPageToken?: string }>(
      url.toString(),
      accessToken,
    );
    if (data.accounts) out.push(...data.accounts);
    pageToken = data.nextPageToken;
  } while (pageToken && ++guard < 50);
  return out;
}

export async function listLocations(
  accessToken: string,
  accountName: string,
): Promise<GoogleLocation[]> {
  // Paginação: até 100 locais por página. Sem seguir o nextPageToken, quem
  // tinha mais de 100 perfis perdia os excedentes (ex.: a ficha nova não vinha).
  const out: GoogleLocation[] = [];
  let pageToken: string | undefined;
  let guard = 0;
  do {
    const url = new URL(`${BUSINESS_INFO}/${accountName}/locations`);
    url.searchParams.set("readMask", "name,title,storefrontAddress");
    url.searchParams.set("pageSize", "100");
    if (pageToken) url.searchParams.set("pageToken", pageToken);
    const data = await getJson<{ locations?: GoogleLocation[]; nextPageToken?: string }>(
      url.toString(),
      accessToken,
    );
    if (data.locations) out.push(...data.locations);
    pageToken = data.nextPageToken;
  } while (pageToken && ++guard < 100);
  return out;
}

export interface LocalPostInput {
  summary: string;
  topicType: "STANDARD" | "EVENT" | "OFFER";
  mediaUrl?: string | null;
  ctaType?: string | null;
  ctaUrl?: string | null;
  eventTitle?: string | null;
  eventStart?: string | null;
  eventEnd?: string | null;
}

/**
 * Envia uma foto para a GALERIA do perfil (aba "Fotos"), associada ao local.
 * A imagem vai por URL pública. `accountLocation` = accounts/{acc}/locations/{loc}.
 */
export async function createMediaItem(
  accessToken: string,
  accountLocation: string,
  sourceUrl: string,
): Promise<{ name: string }> {
  const body = {
    mediaFormat: "PHOTO",
    locationAssociation: { category: "ADDITIONAL" },
    sourceUrl,
  };
  const res = await fetch(`${LEGACY_V4}/${accountLocation}/media`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`createMediaItem ${res.status}: ${await res.text()}`);
  return res.json();
}

/** Link direto de "escrever avaliação" do perfil (para QR code / compartilhar). */
export async function getReviewLink(
  accessToken: string,
  accountLocation: string,
): Promise<string | null> {
  const loc = accountLocation.split("/locations/")[1];
  if (!loc) return null;
  try {
    const data = await getJson<{ metadata?: { newReviewUri?: string } }>(
      `${BUSINESS_INFO}/locations/${loc}?readMask=metadata`,
      accessToken,
    );
    return data.metadata?.newReviewUri ?? null;
  } catch {
    return null;
  }
}

export interface GalleryMedia {
  name: string;
  googleUrl?: string;
  thumbnailUrl?: string;
  createTime?: string;
  mediaFormat?: string; // "PHOTO" | "VIDEO"
  insights?: { viewCount?: string };
}

/** Lista as fotos da galeria do perfil (via v4). Para confirmar o que subiu. */
export async function listMedia(
  accessToken: string,
  accountLocation: string,
): Promise<GalleryMedia[]> {
  const data = await getJson<{ mediaItems?: GalleryMedia[] }>(
    `${LEGACY_V4}/${accountLocation}/media?pageSize=50`,
    accessToken,
  );
  return data.mediaItems ?? [];
}

/** "accounts/1/locations/2" → "locations/2" (recurso da Business Information API). */
function locationResource(accountLocation: string): string {
  const m = accountLocation.match(/locations\/[^/]+$/);
  return m ? m[0] : accountLocation;
}

/** Lê a descrição atual do perfil (campo profile.description). */
export async function getProfileDescription(
  accessToken: string,
  accountLocation: string,
): Promise<string> {
  const loc = locationResource(accountLocation);
  try {
    const data = await getJson<{ profile?: { description?: string } }>(
      `${BUSINESS_INFO}/${loc}?readMask=profile.description`,
      accessToken,
    );
    return data.profile?.description ?? "";
  } catch {
    return "";
  }
}

/** Atualiza (publica) a descrição do perfil no Google. */
export async function updateProfileDescription(
  accessToken: string,
  accountLocation: string,
  description: string,
): Promise<void> {
  const loc = locationResource(accountLocation);
  const url = `${BUSINESS_INFO}/${loc}?updateMask=profile.description`;
  const res = await fetch(url, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ profile: { description } }),
  });
  if (!res.ok) throw new Error(`updateDescription ${res.status}: ${await res.text()}`);
}

/** Coordenadas (lat/lng) de um local do perfil, se disponíveis. */
export async function getLocationLatLng(
  accessToken: string,
  locationOnly: string,
): Promise<{ lat: number; lng: number } | null> {
  try {
    const url = `${BUSINESS_INFO}/${locationOnly}?readMask=latlng`;
    const data = await getJson<{ latlng?: { latitude?: number; longitude?: number } }>(
      url,
      accessToken,
    );
    if (data.latlng?.latitude != null && data.latlng?.longitude != null) {
      return { lat: data.latlng.latitude, lng: data.latlng.longitude };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Cria uma postagem local (localPost) via API legada v4.
 * `accountLocation` deve ser no formato accounts/{acc}/locations/{loc}.
 */
export async function createLocalPost(
  accessToken: string,
  accountLocation: string,
  post: LocalPostInput,
): Promise<{ name: string }> {
  const body: Record<string, unknown> = {
    languageCode: "pt-BR",
    summary: post.summary,
    topicType: post.topicType,
  };

  if (post.mediaUrl) {
    body.media = [{ mediaFormat: "PHOTO", sourceUrl: post.mediaUrl }];
  }

  if (post.ctaType) {
    body.callToAction =
      post.ctaType === "CALL"
        ? { actionType: "CALL" }
        : { actionType: post.ctaType, url: post.ctaUrl ?? undefined };
  }

  if (post.topicType === "EVENT" && post.eventTitle && post.eventStart) {
    const toDate = (iso: string) => {
      const d = new Date(iso);
      return {
        date: { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() },
        time: { hours: d.getUTCHours(), minutes: d.getUTCMinutes() },
      };
    };
    body.event = {
      title: post.eventTitle,
      schedule: {
        startDate: toDate(post.eventStart).date,
        startTime: toDate(post.eventStart).time,
        ...(post.eventEnd
          ? { endDate: toDate(post.eventEnd).date, endTime: toDate(post.eventEnd).time }
          : {}),
      },
    };
  }

  const res = await fetch(`${LEGACY_V4}/${accountLocation}/localPosts`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`createLocalPost ${res.status}: ${await res.text()}`);
  return res.json();
}

export interface LocalPostSummary {
  summary: string;
  createTime: string | null;
  topicType: string | null; // STANDARD | EVENT | OFFER | ALERT
  state: string | null; // LIVE | REJECTED | ...
  searchUrl: string | null;
  thumbnailUrl: string | null;
  ctaType: string | null;
  ctaUrl: string | null;
}

interface RawLocalPost {
  summary?: string;
  createTime?: string;
  topicType?: string;
  state?: string;
  searchUrl?: string;
  media?: { googleUrl?: string; thumbnailUrl?: string }[];
  callToAction?: { actionType?: string; url?: string };
}

/**
 * Lista as postagens (localPosts) já publicadas no perfil, via API v4.
 * `accountLocation` no formato accounts/{acc}/locations/{loc}.
 * Devolve só o que o relatório precisa; nunca lança (retorna []).
 */
export async function listLocalPosts(
  accessToken: string,
  accountLocation: string,
): Promise<LocalPostSummary[]> {
  try {
    const data = await getJson<{ localPosts?: RawLocalPost[] }>(
      `${LEGACY_V4}/${accountLocation}/localPosts?pageSize=50`,
      accessToken,
    );
    return (data.localPosts ?? []).map((p) => ({
      summary: p.summary ?? "",
      createTime: p.createTime ?? null,
      topicType: p.topicType ?? null,
      state: p.state ?? null,
      searchUrl: p.searchUrl ?? null,
      thumbnailUrl: p.media?.[0]?.thumbnailUrl ?? p.media?.[0]?.googleUrl ?? null,
      ctaType: p.callToAction?.actionType ?? null,
      ctaUrl: p.callToAction?.url ?? null,
    }));
  } catch {
    return [];
  }
}

export interface ProfileQuestion {
  text: string;
  authorName: string | null;
  createTime: string | null;
  totalAnswers: number;
  topAnswer: string | null;
}

interface RawQuestion {
  text?: string;
  author?: { displayName?: string };
  createTime?: string;
  totalAnswerCount?: number;
  topAnswers?: { text?: string; author?: { displayName?: string } }[];
}

/**
 * Perguntas e respostas (Q&A) do perfil — seção "Clientes". Via API
 * mybusinessqanda. Nem todo perfil tem Q&A; nunca lança (retorna []).
 */
export async function listQuestions(
  accessToken: string,
  accountLocation: string,
): Promise<ProfileQuestion[]> {
  const loc = locationResource(accountLocation);
  try {
    const data = await getJson<{ questions?: RawQuestion[] }>(
      `${QANDA}/${loc}/questions?pageSize=20&answersPerQuestion=1&orderBy=updateTime%20desc`,
      accessToken,
    );
    return (data.questions ?? []).map((q) => ({
      text: q.text ?? "",
      authorName: q.author?.displayName ?? null,
      createTime: q.createTime ?? null,
      totalAnswers: q.totalAnswerCount ?? (q.topAnswers?.length ?? 0),
      topAnswer: q.topAnswers?.[0]?.text ?? null,
    }));
  } catch {
    return [];
  }
}

interface RawServiceItem {
  freeFormServiceItem?: { label?: { displayName?: string; description?: string } };
  structuredServiceItem?: { description?: string };
  price?: { units?: string; currencyCode?: string };
}

/**
 * Lê a lista de serviços do perfil (serviceItems da Business Information
 * API). Nem todo perfil/segmento expõe serviços; nunca lança (retorna []).
 */
export async function getServiceItems(
  accessToken: string,
  accountLocation: string,
): Promise<string[]> {
  const loc = locationResource(accountLocation);
  try {
    const data = await getJson<{ serviceItems?: RawServiceItem[] }>(
      `${BUSINESS_INFO}/${loc}?readMask=serviceItems`,
      accessToken,
    );
    const names = (data.serviceItems ?? [])
      .map(
        (s) =>
          s.freeFormServiceItem?.label?.displayName ??
          s.freeFormServiceItem?.label?.description ??
          s.structuredServiceItem?.description ??
          "",
      )
      .map((n) => n.trim())
      .filter(Boolean);
    // Remove duplicados preservando ordem.
    return [...new Set(names)];
  } catch {
    return [];
  }
}
