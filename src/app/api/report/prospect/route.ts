import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/access";
import { reportPath } from "@/lib/reportLink";
import { buildProspectSnapshot } from "@/lib/prospectReport";
import type { AuditReport } from "@/lib/audit";

export const dynamic = "force-dynamic";

/** Cria o link público do relatório da Pré-análise (cópia fixa do momento). */
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "nao_autenticado" }, { status: 401 });
  const access = await getAccess(supabase, user.id, user.email, { meta: user.user_metadata });
  if (!access.allowed) return NextResponse.json({ error: "sem_acesso" }, { status: 403 });

  const raw = await request.text();
  if (raw.length > 400_000) return NextResponse.json({ error: "muito_grande" }, { status: 413 });
  let body: { report?: AuditReport; competitors?: AuditReport["competitors"] | null; sections?: unknown; accessCode?: unknown };
  try { body = JSON.parse(raw); } catch { return NextResponse.json({ error: "dados" }, { status: 400 }); }
  if (!body?.report?.place?.name || !Array.isArray(body.sections)) return NextResponse.json({ error: "dados" }, { status: 400 });

  let snapshot;
  try { snapshot = buildProspectSnapshot(body.report, body.competitors, body.sections.map(String)); }
  catch { return NextResponse.json({ error: "dados" }, { status: 400 }); }
  if (!snapshot.sections.length) return NextResponse.json({ error: "sem_secoes" }, { status: 400 });

  const { data: branding } = await supabase.from("agency_branding").select("name, logo_url, color, phone, site").eq("user_id", user.id).maybeSingle();
  const token = randomBytes(9).toString("base64url");
  const accessCode = typeof body.accessCode === "string" ? body.accessCode.trim().slice(0, 40) || null : null;
  const { error } = await supabase.from("shared_reports").insert({
    token, user_id: user.id, location_name: `prospect:${snapshot.title}`, snapshot, branding: branding ?? null, access_code: accessCode,
  });
  if (error) {
    console.error("[report/prospect]", error.message);
    return NextResponse.json({ error: "falha" }, { status: 500 });
  }
  const base = process.env.APP_BASE_URL ?? new URL(request.url).origin;
  return NextResponse.json({ ok: true, url: `${base}${reportPath(token, snapshot.title)}` });
}
