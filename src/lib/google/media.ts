/** Foto de perfil/logo do local (Google My Business API v4 - media). */

const LEGACY_V4 = "https://mybusiness.googleapis.com/v4";

interface RawMedia {
  mediaFormat?: string;
  googleUrl?: string;
  thumbnailUrl?: string;
  locationAssociation?: { category?: string };
}

/** Busca todas as mídias (paginando), para não perder a CAPA/LOGO antiga em
 *  perfis com muitas fotos. */
async function listAllMedia(accessToken: string, accountLocation: string): Promise<RawMedia[]> {
  const out: RawMedia[] = [];
  let pageToken: string | undefined;
  let pages = 0;
  do {
    let url = `${LEGACY_V4}/${accountLocation}/media?pageSize=100`;
    if (pageToken) url += `&pageToken=${encodeURIComponent(pageToken)}`;
    const res = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
    if (!res.ok) break;
    const data = (await res.json()) as { mediaItems?: RawMedia[]; nextPageToken?: string };
    for (const m of data.mediaItems ?? []) out.push(m);
    pageToken = data.nextPageToken;
  } while (pageToken && ++pages < 10);
  return out;
}

/** Resumo REAL de capa/logo/fotos (categorias do Business Profile), paginando
 *  todas as mídias. Usado para dar certeza na pré-análise de cliente conectado. */
export async function fetchMediaSummary(
  accessToken: string,
  accountLocation: string,
): Promise<{ hasCover: boolean; hasLogo: boolean; photoCount: number }> {
  const all = await listAllMedia(accessToken, accountLocation);
  const has = (c: string) => all.some((m) => m.locationAssociation?.category === c);
  return {
    hasCover: has("COVER"),
    hasLogo: has("PROFILE") || has("LOGO"),
    photoCount: all.filter((m) => m.mediaFormat === "PHOTO").length,
  };
}

/**
 * Tenta descobrir a melhor imagem para representar o local:
 * prioriza PROFILE (logo), depois COVER, depois qualquer foto.
 * Retorna a URL, ou "" quando não há nenhuma (para cachear "sem foto").
 */
export async function fetchProfilePhoto(
  accessToken: string,
  accountLocation: string,
): Promise<string> {
  const all = await listAllMedia(accessToken, accountLocation);
  const items = all.filter((m) => m.mediaFormat === "PHOTO");
  if (items.length === 0) return "";

  const byCat = (cat: string) =>
    items.find((m) => m.locationAssociation?.category === cat);

  const pick = byCat("PROFILE") ?? byCat("COVER") ?? byCat("LOGO") ?? items[0];
  return pick?.thumbnailUrl ?? pick?.googleUrl ?? "";
}
