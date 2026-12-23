import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { auditPlace, isIncomplete, type PlaceData } from "@/lib/audit";
import { parseScrape, type ExtScrape } from "@/lib/extensionParse";
import { enrichWithRealData } from "@/lib/preanaliseEnrich";

export const dynamic = "force-dynamic";

function cors(res: NextResponse, origin: string | null) {
  // Credenciais (cookie de sessão) só são liberadas para a extensão do navegador
  // — nunca "*" com credenciais, que permitiria qualquer site fazer requisições
  // autenticadas em nome do usuário.
  if (origin && (origin.startsWith("chrome-extension://") || origin.startsWith("moz-extension://"))) {
    res.headers.set("Access-Control-Allow-Origin", origin);
    res.headers.set("Access-Control-Allow-Credentials", "true");
    res.headers.set("Vary", "Origin");
  }
  res.headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.headers.set("Access-Control-Allow-Headers", "Content-Type");
  return res;
}
export function OPTIONS(request: Request) { return cors(NextResponse.json({ ok: true }), request.headers.get("origin")); }

/** Pré-análise GRÁTIS e ILIMITADA: usa só os dados lidos pela extensão (como o
 *  GBP). O ranking de concorrentes é um passo separado que gasta 1 crédito. */
export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return cors(NextResponse.json({ error: "nao_autenticado", detail: "Faça login no GMN Profile neste navegador." }, { status: 401 }), origin);

  const body = (await request.json().catch(() => ({}))) as ExtScrape;
  if (!body.name) return cors(NextResponse.json({ error: "sem_dados" }, { status: 400 }), origin);

  const prof = parseScrape(body);
  const place: PlaceData = {
    name: prof.name, address: prof.address, primaryType: prof.category, phone: prof.phone, website: prof.website,
    rating: prof.rating, reviewCount: prof.reviewCount, hasHours: prof.hasHours, photoCount: prof.photoCount,
    description: prof.description, businessStatus: prof.businessStatus, googleMapsUri: prof.mapsUri, photoUrl: prof.photoUrl,
    lat: prof.lat, lng: prof.lng,
    postsCount: prof.postsCount, qaCount: prof.qaCount, qaAnswered: prof.qaAnswered,
    attributesCount: prof.attributesCount, secondaryCount: prof.secondaryCount,
    hasSpecialHours: prof.hasSpecialHours, videoCount: prof.videoCount, verified: prof.verified,
    hasLogo: prof.hasLogo, reviewReplies: prof.ownerReplies, reviewsSampled: prof.reviewsSampled,
    photos360: prof.photos360, lastPost: prof.lastPost, source: "extension",
    claimPromptSeen: prof.claimPromptSeen,
    reviewsKnown: prof.reviewsKnown, mediaKnown: prof.mediaKnown, postsKnown: prof.postsKnown,
    qaKnown: prof.qaKnown, aboutKnown: prof.aboutKnown,
    // Análise profunda (extensão v6): Busca + Maps aba por aba.
    deepScan: prof.deepScan, fromSearch: prof.fromSearch, overviewKnown: prof.overviewKnown,
    weekdayDescriptions: prof.weekdayDescriptions, ratingDist: prof.ratingDist, negativeShare: prof.negativeShare,
    lastReviewDays: prof.lastReviewDays, reviews90d: prof.reviews90d, reviewsCoverDays: prof.reviewsCoverDays,
    reviewsComplete: prof.reviewsComplete, negTotal: prof.negTotal, negReplied: prof.negReplied, topics: prof.topics,
    ownerPhotos: prof.ownerPhotos, lastPostDays: prof.lastPostDays, actions: prof.actions, social: prof.social,
    productsSections: prof.productsSections, attributes: prof.attributes, popularTimes: prof.popularTimes,
    priceRange: prof.priceRange,
    lastPhotoAt: prof.lastPhotoAt, lastPhotoExact: prof.lastPhotoExact, lastOwnerPhotoAt: prof.lastOwnerPhotoAt,
    lastReplyDays: prof.lastReplyDays, pendingReviews: prof.pendingReviews,
    videosUnsure: prof.videosUnsure, photos360Unsure: prof.photos360Unsure,
    hasCover: prof.hasCover, coverW: prof.coverW, coverH: prof.coverH, coverStreetview: prof.coverStreetview, logoW: prof.logoW,
  };
  // Se for um cliente conectado do usuário, usa capa/logo/fotos REAIS do Google.
  await enrichWithRealData(place, user.id);
  const report = auditPlace(place);
  const incomplete = isIncomplete(place);

  const { data: saved } = await supabase
    .from("extension_scans")
    .insert({ user_id: user.id, name: prof.name, report, raw: { parsed: prof, textSnippet: (body.text ?? "").slice(0, 4000), deepSteps: body.deep?.steps ?? null, deepVersion: body.deep?.v ?? null, diag: body.deep?.diag ?? null } })
    .select("id")
    .maybeSingle();

  const base = process.env.APP_BASE_URL || new URL(request.url).origin;
  return cors(NextResponse.json({ ok: true, scanId: saved?.id ?? null, url: `${base}/auditoria?scan=${saved?.id ?? ""}`, incomplete, report: incomplete ? { ...report, score: undefined } : report, parsed: prof }), origin);
}
