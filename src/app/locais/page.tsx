import { redirect } from "next/navigation";
import AppHeader from "@/components/AppHeader";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/access";
import LocaisTool, { type LocalExtra } from "@/components/LocaisTool";
import ShellV2 from "@/components/v2/ShellV2";
import { isUiV2, shellProps } from "@/lib/uiV2";

export const metadata = { title: "Gestão de Locais — GMN Profile" };

export default async function LocaisPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/entrar");
  // Acesso e dados dos locais são independentes → tudo em paralelo (os dados
  // são descartados caso o acesso leve a um redirect).
  const [access, locsRes, { data: snaps }, { data: branding }] = await Promise.all([
    getAccess(supabase, user.id, user.email, { meta: user.user_metadata }),
    supabase.from("gmb_locations").select("location_name, title, photo_url, credit_cap").order("title", { ascending: true }),
    supabase.from("audit_snapshots").select("location_name, score, fraco, razoavel, bom, analyzed_at"),
    supabase.from("agency_branding").select("name, logo_url, color, phone, site").maybeSingle(),
  ]);
  if (!access.allowed) redirect("/assinar");
  if (!access.entitlements.isAgency) redirect("/desempenho");
  // Coluna credit_cap pode não existir (migração 0022 não rodou): cai no básico.
  let locs = locsRes.data;
  if (locsRes.error) {
    const base = await supabase.from("gmb_locations").select("location_name, title, photo_url").order("title", { ascending: true });
    locs = (base.data as typeof locs) ?? [];
  }
  const byLoc = new Map((snaps ?? []).map((s) => [s.location_name, s]));
  const rows = (locs ?? []).map((l) => ({
    location_name: l.location_name,
    title: l.title,
    photoUrl: l.photo_url || null,
    creditCap: (l as { credit_cap?: number | null }).credit_cap ?? null,
    snap: byLoc.get(l.location_name) ?? null,
  }));

  if (isUiV2(access)) {
    // Dados extras do painel novo. Cada fonte é opcional: se a tabela/coluna não existir, a coluna fica vazia.
    const monthStart = new Date();
    monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
    const [subs, shares, prot, hist, runs] = await Promise.all([
      supabase.from("report_subscriptions").select("location_name, email, frequency, last_sent_at"),
      supabase.from("shared_reports").select("location_name, created_at").order("created_at", { ascending: false }).limit(1000),
      supabase.from("profile_protection").select("location_name, enabled"),
      supabase.from("score_history").select("location_name, score, analyzed_at").order("analyzed_at", { ascending: false }).limit(2000),
      supabase.from("ranking_runs").select("location_name, credits_used").gte("created_at", monthStart.toISOString()),
    ]);
    const extras: Record<string, LocalExtra> = {};
    const at = (loc: string) => (extras[loc] ??= {});
    for (const r of rows) at(r.location_name).protection = prot.error ? null : false;
    for (const s of (subs.data ?? []) as { location_name: string; email: string | null; frequency: string | null; last_sent_at: string | null }[]) {
      const e = at(s.location_name);
      e.email = s.email; e.frequency = s.frequency ?? "monthly"; e.lastSentAt = s.last_sent_at;
    }
    for (const s of (shares.data ?? []) as { location_name: string; created_at: string }[]) {
      const e = at(s.location_name);
      if (!e.lastLinkAt) e.lastLinkAt = s.created_at; // já vem do mais recente para o mais antigo
    }
    for (const p of (prot.data ?? []) as { location_name: string; enabled: boolean | null }[]) at(p.location_name).protection = !!p.enabled;
    // Nota anterior: a 2ª linha mais recente do histórico de cada perfil.
    const seen = new Map<string, number>();
    for (const h of (hist.data ?? []) as { location_name: string; score: number }[]) {
      const n = (seen.get(h.location_name) ?? 0) + 1;
      seen.set(h.location_name, n);
      if (n === 2) at(h.location_name).prevScore = h.score;
    }
    for (const r of (runs.data ?? []) as { location_name: string; credits_used: number | null }[]) {
      const e = at(r.location_name);
      e.creditsUsed = (e.creditsUsed ?? 0) + (r.credits_used ?? 0);
    }
    return (
      <ShellV2 {...shellProps(access, user)}>
        <LocaisTool rows={rows} branding={branding ?? null} v2 extras={extras} />
      </ShellV2>
    );
  }

  return (
    <div className="min-h-screen">
      <AppHeader isAgency={access.entitlements.isAgency} isAdmin={access.status === "admin"} trial={access.trial ? { daysLeft: access.daysLeft } : null} />
      <main className="page-enter mx-auto max-w-6xl px-4 py-8">
        <div className="mb-6">
          <h1 className="font-display text-2xl font-bold tracking-tight">Gestão de Locais</h1>
          <p className="mt-1 text-sm text-muted">Todos os perfis dos seus clientes num só painel: nota, pendências, relatório e link para o cliente.</p>
        </div>
        <LocaisTool rows={rows} branding={branding ?? null} />
      </main>
    </div>
  );
}
