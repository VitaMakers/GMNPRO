import { NextResponse } from "next/server";
import { friendlyGoogleError } from "@/lib/google/friendlyError";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/access";
import { getValidAccessToken } from "@/lib/google/token";
import { snapshotProfile, diffProfile, revertProfile } from "@/lib/google/protection";
import { checkProtection, type ProtectionRow } from "@/lib/protectionRun";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function authed() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: NextResponse.json({ error: "nao_autenticado" }, { status: 401 }) };
  const access = await getAccess(supabase, user.id, user.email, { meta: user.user_metadata });
  if (!access.allowed) return { error: NextResponse.json({ error: "sem_acesso" }, { status: 403 }) };
  return { supabase, userId: user.id };
}

/** Status da proteção de todos os perfis do usuário. */
export async function GET() {
  const a = await authed();
  if ("error" in a) return a.error;
  const { supabase, userId } = a;

  const { data: locs } = await supabase.from("gmb_locations").select("location_name, title").order("title");
  const { data: rows } = await supabase
    .from("profile_protection")
    .select("location_name, enabled, auto_revert, last_checked, changes, baseline")
    .eq("user_id", userId);

  const byLoc = new Map((rows ?? []).map((r) => [r.location_name, r]));
  const items = (locs ?? []).map((l) => {
    const r = byLoc.get(l.location_name);
    return {
      location_name: l.location_name,
      title: l.title,
      enabled: r?.enabled ?? false,
      auto_revert: r?.auto_revert ?? false,
      last_checked: r?.last_checked ?? null,
      protected: !!r?.baseline,
      changes: Array.isArray(r?.changes) ? r!.changes.slice(0, 10) : [],
    };
  });
  return NextResponse.json({ items });
}

/** Ações: enable | disable | autoRevert | check | revert | accept. */
export async function POST(request: Request) {
  const a = await authed();
  if ("error" in a) return a.error;
  const { supabase, userId } = a;

  const body = (await request.json().catch(() => ({}))) as {
    action?: string;
    location?: string;
    value?: boolean;
  };
  const action = body.action ?? "";
  const location = (body.location ?? "").trim();
  if (!location) return NextResponse.json({ error: "sem_local" }, { status: 400 });

  try {
    if (action === "enable") {
      const token = await getValidAccessToken(supabase, userId);
      const snap = await snapshotProfile(token, location);
      const now = new Date().toISOString();
      await supabase.from("profile_protection").upsert(
        {
          user_id: userId,
          location_name: location,
          enabled: true,
          baseline: snap,
          current: snap,
          last_checked: now,
          updated_at: now,
        },
        { onConflict: "user_id,location_name" },
      );
      return NextResponse.json({ ok: true });
    }

    if (action === "disable") {
      await supabase.from("profile_protection").update({ enabled: false, updated_at: new Date().toISOString() })
        .eq("user_id", userId).eq("location_name", location);
      return NextResponse.json({ ok: true });
    }

    if (action === "autoRevert") {
      await supabase.from("profile_protection").update({ auto_revert: !!body.value, updated_at: new Date().toISOString() })
        .eq("user_id", userId).eq("location_name", location);
      return NextResponse.json({ ok: true });
    }

    // Carrega a linha para as ações que precisam do estado guardado.
    const { data: row } = await supabase
      .from("profile_protection")
      .select("id, user_id, location_name, enabled, auto_revert, baseline, current, changes")
      .eq("user_id", userId).eq("location_name", location).maybeSingle();
    if (!row || !row.baseline) return NextResponse.json({ error: "nao_protegido" }, { status: 400 });

    if (action === "check") {
      const res = await checkProtection(supabase, row as ProtectionRow);
      return NextResponse.json({ ok: true, changes: res.changes, reverted: res.reverted });
    }

    if (action === "accept") {
      // Aceita o estado atual como o novo correto.
      const token = await getValidAccessToken(supabase, userId);
      const snap = await snapshotProfile(token, location);
      await supabase.from("profile_protection").update({ baseline: snap, current: snap, updated_at: new Date().toISOString() })
        .eq("user_id", userId).eq("location_name", location);
      return NextResponse.json({ ok: true });
    }

    if (action === "revert") {
      const token = await getValidAccessToken(supabase, userId);
      const current = await snapshotProfile(token, location);
      const violations = diffProfile(row.baseline as Record<string, unknown>, current);
      if (violations.length === 0) return NextResponse.json({ ok: true, changes: [] });
      await revertProfile(token, location, row.baseline as Record<string, unknown>, violations.map((v) => v.key));
      const now = new Date().toISOString();
      const history = Array.isArray(row.changes) ? row.changes : [];
      history.unshift({ at: now, reverted: true, manual: true, fields: violations.map((v) => ({ key: v.key, label: v.label })) });
      await supabase.from("profile_protection").update({ current: row.baseline, last_checked: now, changes: history.slice(0, 50), updated_at: now })
        .eq("user_id", userId).eq("location_name", location);
      return NextResponse.json({ ok: true, changes: violations });
    }

    return NextResponse.json({ error: "acao_invalida" }, { status: 400 });
  } catch (e) {
    console.error("[protecao] falha:", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "falhou", detail: friendlyGoogleError(e) }, { status: 502 });
  }
}
