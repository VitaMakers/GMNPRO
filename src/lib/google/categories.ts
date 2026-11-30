/** Busca de categorias oficiais do Google (Business Information API). */
const BUSINESS_INFO = "https://mybusinessbusinessinformation.googleapis.com/v1";

export interface GCategory { name: string; displayName: string }

export async function searchCategories(token: string, query: string, region = "BR", lang = "pt-BR"): Promise<GCategory[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const url = `${BUSINESS_INFO}/categories?regionCode=${region}&languageCode=${lang}&view=BASIC&pageSize=20&filter=${encodeURIComponent(`displayName=${q}`)}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`categories ${res.status}: ${await res.text()}`);
  const data = (await res.json()) as { categories?: { name?: string; displayName?: string }[] };
  return (data.categories ?? [])
    .filter((c) => c.name && c.displayName)
    .map((c) => ({ name: c.name as string, displayName: c.displayName as string }));
}
