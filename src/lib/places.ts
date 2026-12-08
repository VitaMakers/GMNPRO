/**
 * Consulta estruturada na Places API (New) para enriquecer a pré-análise da
 * extensão — garante os mesmos dados (nota, avaliações, categoria, endereço,
 * telefone, site, fotos, coordenadas) venha de onde vier a raspagem.
 */
const BASE = "https://places.googleapis.com/v1";

export interface PlacesInfo {
  name?: string; // nome oficial no Google (para conferir se bate com o buscado)
  rating?: number; reviewCount?: number; category?: string; address?: string;
  phone?: string; website?: string; hasHours?: boolean; photoCount?: number;
  photoName?: string; businessStatus?: string; description?: string;
  lat?: number; lng?: number; mapsUri?: string; primaryType?: string;
}

export interface Competitor { name: string; rating: number; reviewCount: number; lat: number; lng: number; }

export function placesConfigured(): boolean {
  return !!process.env.GOOGLE_PLACES_API_KEY;
}

export async function lookupPlace(query: string): Promise<PlacesInfo | null> {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key || !query.trim()) return null;
  try {
    const sr = await fetch(`${BASE}/places:searchText`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key, "X-Goog-FieldMask": "places.id,places.displayName" },
      body: JSON.stringify({ textQuery: query, languageCode: "pt-BR", regionCode: "BR", maxResultCount: 1 }),
    });
    if (!sr.ok) return null;
    const sd = (await sr.json()) as { places?: { id: string }[] };
    const id = sd.places?.[0]?.id;
    if (!id) return null;

    const fields = ["displayName", "formattedAddress", "primaryTypeDisplayName", "primaryType",
      "nationalPhoneNumber", "internationalPhoneNumber", "websiteUri", "rating", "userRatingCount",
      "regularOpeningHours", "photos", "businessStatus", "editorialSummary", "googleMapsUri", "location", "primaryType"].join(",");
    const dr = await fetch(`${BASE}/places/${id}?languageCode=pt-BR`, { headers: { "X-Goog-Api-Key": key, "X-Goog-FieldMask": fields } });
    if (!dr.ok) return null;
    const d = (await dr.json()) as {
      displayName?: { text?: string };
      formattedAddress?: string; primaryTypeDisplayName?: { text: string }; primaryType?: string;
      nationalPhoneNumber?: string; internationalPhoneNumber?: string; websiteUri?: string;
      rating?: number; userRatingCount?: number; regularOpeningHours?: { weekdayDescriptions?: string[] };
      photos?: { name?: string }[]; businessStatus?: string; editorialSummary?: { text: string };
      googleMapsUri?: string; location?: { latitude?: number; longitude?: number };
    };
    return {
      name: d.displayName?.text,
      rating: d.rating, reviewCount: d.userRatingCount,
      category: d.primaryTypeDisplayName?.text ?? d.primaryType,
      address: d.formattedAddress, phone: d.nationalPhoneNumber ?? d.internationalPhoneNumber,
      website: d.websiteUri, hasHours: !!d.regularOpeningHours?.weekdayDescriptions?.length,
      photoCount: Array.isArray(d.photos) ? d.photos.length : undefined,
      photoName: d.photos?.[0]?.name, businessStatus: d.businessStatus,
      description: d.editorialSummary?.text, lat: d.location?.latitude, lng: d.location?.longitude,
      mapsUri: d.googleMapsUri, primaryType: d.primaryType,
    };
  } catch {
    return null;
  }
}

// ────────────────────────────────────────────────────────────────────────
// Prospecção via Google Places (alternativa ao DataForSEO): lista empresas
// de um segmento numa cidade, com nome, endereço, telefone, site, nota e
// avaliações — todos inline no Text Search (New), sem chamada por empresa.
// ────────────────────────────────────────────────────────────────────────

import type { Prospect, MapsTopItem } from "./dataforseo";

function normName(s: string): string {
  return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
}

const PROSPECT_MASK = [
  "places.id", "places.displayName", "places.formattedAddress",
  "places.rating", "places.userRatingCount", "places.nationalPhoneNumber",
  "places.internationalPhoneNumber", "places.websiteUri",
  "places.primaryTypeDisplayName", "places.primaryType", "places.types",
  "places.location", "places.googleMapsUri", "places.businessStatus",
  "nextPageToken",
].join(",");

// Tipos que não são empresa (rua, bairro, cidade, CEP…): nunca entram na lista.
const NON_BIZ_TYPES = new Set([
  "route", "street_address", "premise", "subpremise", "locality", "sublocality",
  "sublocality_level_1", "neighborhood", "postal_code", "postal_code_prefix",
  "administrative_area_level_1", "administrative_area_level_2", "administrative_area_level_3",
  "country", "political", "plus_code", "geocode", "intersection",
]);

interface RawProspectPlace {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  rating?: number;
  userRatingCount?: number;
  nationalPhoneNumber?: string;
  internationalPhoneNumber?: string;
  websiteUri?: string;
  primaryTypeDisplayName?: { text?: string };
  primaryType?: string;
  types?: string[];
  location?: { latitude?: number; longitude?: number };
  googleMapsUri?: string;
  businessStatus?: string;
}

function isBusinessPlace(p: RawProspectPlace): boolean {
  if (p.primaryType) return !NON_BIZ_TYPES.has(p.primaryType);
  const t = p.types ?? [];
  return t.length > 0 && t.some((x) => !NON_BIZ_TYPES.has(x));
}

/**
 * Lista empresas de "termo em cidade" (ex.: "imobiliária em Taubaté") pelo
 * Google Places. Devolve o MESMO formato Prospect do DataForSEO, então a tela
 * de Prospecção não muda. Pagina até maxPages (20 por página; o Google limita
 * em ~60 resultados no total).
 */
export async function placesProspects(
  term: string,
  city: string,
  point?: { lat: number; lng: number },
  maxPages = 3,
): Promise<Prospect[]> {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) return [];
  const textQuery = `${term} em ${city}`.trim();
  const out: Prospect[] = [];
  const seen = new Set<string>();
  let pageToken: string | undefined;

  for (let page = 0; page < maxPages; page++) {
    const body: Record<string, unknown> = { textQuery, languageCode: "pt-BR", regionCode: "BR", maxResultCount: 20 };
    if (point) body.locationBias = { circle: { center: { latitude: point.lat, longitude: point.lng }, radius: 30000 } };
    if (pageToken) body.pageToken = pageToken;

    const res = await fetch(`${BASE}/places:searchText`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key, "X-Goog-FieldMask": PROSPECT_MASK },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      // Falha na 1ª página é erro de verdade (credencial/cota): propaga para a
      // rota mostrar aviso amigável. Nas páginas seguintes, só para de paginar.
      if (page === 0) throw new Error(`Places ${res.status}: ${await res.text()}`);
      break;
    }
    const d = (await res.json()) as { places?: RawProspectPlace[]; nextPageToken?: string };
    for (const p of d.places ?? []) {
      if (!p.id || !p.displayName?.text) continue;
      if (!isBusinessPlace(p)) continue;
      if (seen.has(p.id)) continue;
      seen.add(p.id);
      out.push({
        rank: out.length + 1,
        name: p.displayName.text,
        category: p.primaryTypeDisplayName?.text ?? p.primaryType ?? null,
        address: p.formattedAddress ?? null,
        phone: p.nationalPhoneNumber ?? p.internationalPhoneNumber ?? null,
        website: p.websiteUri ?? null,
        rating: typeof p.rating === "number" ? p.rating : null,
        reviews: typeof p.userRatingCount === "number" ? p.userRatingCount : null,
        claimed: null, // o Places não informa se o perfil é reivindicado
        placeId: p.id,
        mapsUrl: p.googleMapsUri ?? `https://www.google.com/maps/place/?q=place_id:${p.id}`,
        lat: p.location?.latitude ?? null,
        lng: p.location?.longitude ?? null,
      });
    }
    pageToken = d.nextPageToken;
    if (!pageToken) break;
    // O Text Search (New) precisa de um instante para validar o próximo token.
    await new Promise((r) => setTimeout(r, 1200));
  }
  return out;
}

const TOP_MASK = [
  "places.id", "places.displayName", "places.rating", "places.userRatingCount",
  "places.location", "places.primaryTypeDisplayName", "places.primaryType",
  "places.websiteUri", "places.businessStatus",
].join(",");

/**
 * Ranking de concorrentes para "keyword" a partir de (lat,lng), pelo Google
 * Places. Devolve o MESMO formato MapsTopItem do DataForSEO, então a tela de
 * concorrentes não muda. A ordem é a relevância/popularidade do Google (não a
 * posição exata do SERP de Maps como no DataForSEO), mas reflete bem quem o
 * Google mostra primeiro no nicho. Uma única chamada (barata).
 */
export async function placesTop(
  keyword: string,
  lat: number,
  lng: number,
  targetTitle: string | null,
  radiusM = 5000,
): Promise<{ items: MapsTopItem[]; myRank: number | null }> {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) return { items: [], myRank: null };
  const res = await fetch(`${BASE}/places:searchText`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key, "X-Goog-FieldMask": TOP_MASK },
    body: JSON.stringify({
      textQuery: keyword,
      languageCode: "pt-BR",
      regionCode: "BR",
      maxResultCount: 20,
      locationBias: { circle: { center: { latitude: lat, longitude: lng }, radius: radiusM } },
    }),
  });
  if (!res.ok) throw new Error(`Places ${res.status}: ${await res.text()}`);
  const d = (await res.json()) as {
    places?: {
      displayName?: { text?: string }; rating?: number; userRatingCount?: number;
      location?: { latitude?: number; longitude?: number };
      primaryTypeDisplayName?: { text?: string }; primaryType?: string;
      websiteUri?: string;
    }[];
  };
  const target = targetTitle ? normName(targetTitle) : "";
  const items: MapsTopItem[] = (d.places ?? []).map((p, idx) => {
    const title = p.displayName?.text ?? "";
    const n = normName(title);
    const me = !!target && (n === target || n.startsWith(target) || target.startsWith(n) || n.includes(target));
    return {
      rank: idx + 1, title,
      rating: typeof p.rating === "number" ? p.rating : null,
      reviews: typeof p.userRatingCount === "number" ? p.userRatingCount : null,
      isPaid: false,
      lat: p.location?.latitude ?? null,
      lng: p.location?.longitude ?? null,
      image: null,
      category: p.primaryTypeDisplayName?.text ?? p.primaryType ?? null,
      openNow: null,
      website: p.websiteUri ?? null,
      snippet: null,
      me,
    };
  });
  const hit = items.find((i) => i.me);
  return { items, myRank: hit?.rank ?? null };
}

/** Concorrentes do mesmo segmento num raio (metros). Usa busca por categoria
 *  (mais robusta) com viés de localização e, se falhar, searchNearby por tipo. */
export async function nearbyCompetitors(lat: number, lng: number, type: string | undefined, radiusM = 3000, categoryText?: string): Promise<Competitor[]> {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) return [];
  const mask = "places.displayName,places.rating,places.userRatingCount,places.location";
  const parse = (arr: { displayName?: { text: string }; rating?: number; userRatingCount?: number; location?: { latitude?: number; longitude?: number } }[]) =>
    (arr ?? []).filter((p) => p.location?.latitude != null)
      .map((p) => ({ name: p.displayName?.text ?? "", rating: p.rating ?? 0, reviewCount: p.userRatingCount ?? 0, lat: p.location!.latitude!, lng: p.location!.longitude! }));

  // 1) Busca por categoria com viés de localização.
  const q = (categoryText ?? "").trim();
  if (q) {
    try {
      const res = await fetch(`${BASE}/places:searchText`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key, "X-Goog-FieldMask": mask },
        body: JSON.stringify({ textQuery: q, languageCode: "pt-BR", regionCode: "BR", maxResultCount: 20,
          locationBias: { circle: { center: { latitude: lat, longitude: lng }, radius: radiusM } } }),
      });
      if (res.ok) {
        const d = (await res.json()) as { places?: Parameters<typeof parse>[0] };
        const list = parse(d.places ?? []);
        if (list.length >= 3) return list;
      }
    } catch { /* tenta nearby */ }
  }

  // 2) Fallback: searchNearby por tipo (ou sem tipo).
  try {
    const body: Record<string, unknown> = { maxResultCount: 20, languageCode: "pt-BR",
      locationRestriction: { circle: { center: { latitude: lat, longitude: lng }, radius: radiusM } } };
    if (type) body.includedTypes = [type];
    const res = await fetch(`${BASE}/places:searchNearby`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key, "X-Goog-FieldMask": mask },
      body: JSON.stringify(body),
    });
    if (res.ok) { const d = (await res.json()) as { places?: Parameters<typeof parse>[0] }; return parse(d.places ?? []); }
  } catch { /* ignora */ }
  return [];
}
