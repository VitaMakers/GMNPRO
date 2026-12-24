/** Dados reais do perfil que alimentam a IA de postagens. Só leitura. */

const BUSINESS_INFO = "https://mybusinessbusinessinformation.googleapis.com/v1";
const LEGACY_V4 = "https://mybusiness.googleapis.com/v4";

interface RawProfile {
  title?: string;
  profile?: { description?: string };
  categories?: { primaryCategory?: { displayName?: string } };
  websiteUri?: string;
  storefrontAddress?: { locality?: string };
}

export interface ProfileBasics {
  title: string;
  description: string;
  category: string;
  website: string;
  city: string;
}

export async function fetchProfileBasics(token: string, accountLocation: string): Promise<ProfileBasics> {
  const loc = accountLocation.match(/locations\/[^/]+$/)?.[0] ?? accountLocation;
  const mask = "title,profile,categories,websiteUri,storefrontAddress";
  const res = await fetch(`${BUSINESS_INFO}/${loc}?readMask=${mask}`, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`profileBasics ${res.status}: ${await res.text()}`);
  const d = (await res.json()) as RawProfile;
  return {
    title: d.title ?? "",
    description: d.profile?.description ?? "",
    category: d.categories?.primaryCategory?.displayName ?? "",
    website: d.websiteUri ?? "",
    city: d.storefrontAddress?.locality ?? "",
  };
}

interface RawPhoto {
  name?: string;
  mediaFormat?: string;
  googleUrl?: string;
  createTime?: string;
  dimensions?: { widthPixels?: number; heightPixels?: number };
  locationAssociation?: { category?: string };
}

export interface GalleryPhoto { id: string; url: string }

/** Fotos da empresa que servem para post: sem logo/capa e com tamanho mínimo; mais novas primeiro. */
export async function fetchPostPhotos(token: string, accountLocation: string): Promise<GalleryPhoto[]> {
  try {
    const res = await fetch(`${LEGACY_V4}/${accountLocation}/media?pageSize=100`, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) return [];
    const d = (await res.json()) as { mediaItems?: RawPhoto[] };
    return (d.mediaItems ?? [])
      .filter((m) =>
        m.mediaFormat === "PHOTO" && m.name && isGooglePhoto(m.googleUrl) &&
        !["PROFILE", "LOGO", "COVER"].includes(m.locationAssociation?.category ?? "") &&
        (m.dimensions?.widthPixels ?? 999) >= 400 && (m.dimensions?.heightPixels ?? 999) >= 300)
      .sort((a, b) => (b.createTime ?? "").localeCompare(a.createTime ?? ""))
      .map((m) => ({ id: m.name!.split("/").pop()!.replace(/[^a-zA-Z0-9_-]/g, "").slice(-60), url: m.googleUrl! }));
  } catch {
    return [];
  }
}

/** Só baixa imagem hospedada pelo próprio Google. */
export function isGooglePhoto(url?: string): boolean {
  try {
    const u = new URL(url ?? "");
    return u.protocol === "https:" && /(^|\.)(googleusercontent\.com|ggpht\.com)$/.test(u.hostname);
  } catch {
    return false;
  }
}
