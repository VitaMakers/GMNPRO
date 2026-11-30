import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { checkProtection, type ProtectionRow } from "@/lib/protectionRun";
import { emailConfigured, sendEmail } from "@/lib/email";
import { describeValue } from "@/lib/google/protection";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  return request.headers.get("authorization") === `Bearer ${secret}`;
}

const esc = (v: string) => v.replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" }[c] ?? c));

/** Verificação periódica dos perfis com Proteção ativa. */
export async function GET(request: Request) {
  if (!authorized(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const admin = createAdminClient();

  const { data: rows } = await admin
    .from("profile_protection")
    .select("id, user_id, location_name, enabled, auto_revert, baseline, current, changes")
    .eq("enabled", true)
    .not("baseline", "is", null)
    .order("last_checked", { ascending: true, nullsFirst: true })
    .limit(60);

  const canEmail = emailConfigured();
  const emailCache = new Map<string, string | null>();
  async function ownerEmail(uid: string): Promise<string | null> {
    if (emailCache.has(uid)) return emailCache.get(uid)!;
    const { data } = await admin.auth.admin.getUserById(uid);
    const e = data?.user?.email ?? null;
    emailCache.set(uid, e);
    return e;
  }

  let checked = 0;
  let withChanges = 0;
  for (const row of rows ?? []) {
    try {
      const res = await checkProtection(admin, row as ProtectionRow);
      checked++;
      if (res.changes.length > 0) {
        withChanges++;
        if (canEmail) {
          const email = await ownerEmail(row.user_id);
          if (email) {
            const list = res.changes
              .map((c) => `<li><strong>${esc(c.label)}</strong>: ${esc(describeValue(c.key, c.before))} → ${esc(describeValue(c.key, c.after))}</li>`)
              .join("");
            await sendEmail({
              to: email,
              subject: res.reverted ? "Proteção do Perfil: alteração revertida" : "Proteção do Perfil: alteração detectada",
              html: `<p>Detectamos ${res.changes.length} alteração(ões) no seu perfil do Google.</p><ul>${list}</ul><p>${res.reverted ? "A alteração foi revertida automaticamente para o estado protegido." : "Ative a reversão automática ou reverta manualmente no GMN Profile."}</p>`,
            }).catch(() => undefined);
          }
        }
      }
    } catch {
      // perfil sem token válido / sem acesso: ignora nesta rodada
    }
  }

  return NextResponse.json({ checked, withChanges });
}
