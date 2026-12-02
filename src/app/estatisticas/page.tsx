import { redirect } from "next/navigation";
import AppHeader from "@/components/AppHeader";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/access";
import ShellV2 from "@/components/v2/ShellV2";
import { isUiV2, shellProps } from "@/lib/uiV2";
import EstatisticasV2 from "@/components/v2/EstatisticasV2";

export const metadata = { title: "Estatísticas de Uso — GMN Profile" };

export default async function EstatisticasPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/entrar");
  const access = await getAccess(supabase, user.id, user.email, { meta: user.user_metadata });
  if (!access.allowed) redirect("/assinar");

  const [{ data: locs }, { data: snaps }] = await Promise.all([
    supabase.from("gmb_locations").select("location_name, title"),
    supabase.from("audit_snapshots").select("location_name, title, score, analyzed_at"),
  ]);

  const locations = (locs as { location_name: string; title: string | null }[]) ?? [];
  const snapList = (snaps as { location_name: string; title: string | null; score: number | null; analyzed_at: string }[]) ?? [];
  // Último snapshot por local
  const latest = new Map<string, { title: string | null; score: number | null; at: string }>();
  for (const s of snapList) {
    const cur = latest.get(s.location_name);
    if (!cur || new Date(s.analyzed_at) > new Date(cur.at)) latest.set(s.location_name, { title: s.title, score: s.score, at: s.analyzed_at });
  }
  const scored = [...latest.values()].filter((v) => typeof v.score === "number") as { title: string | null; score: number; at: string }[];
  const avg = scored.length ? Math.round(scored.reduce((a, b) => a + b.score, 0) / scored.length) : null;

  const rows = locations.map((l) => ({ title: l.title ?? l.location_name, score: latest.get(l.location_name)?.score ?? null }))
    .sort((a, b) => (b.score ?? -1) - (a.score ?? -1));

  const stats: [string, string][] = [
    ["Perfis gerenciados", String(locations.length)],
    ["Perfis analisados", String(latest.size)],
    ["Saúde média", avg != null ? String(avg) : "—"],
    ["Em boa saúde (80+)", String(scored.filter((s) => s.score >= 80).length)],
  ];

  if (isUiV2(access)) {
    return (
      <ShellV2 {...shellProps(access, user)}>
        <EstatisticasV2 total={locations.length} analyzed={latest.size} avg={avg} scores={scored.map((s) => s.score)} rows={rows} />
      </ShellV2>
    );
  }

  return (
    <div className="min-h-screen">
      <AppHeader isAgency={access.entitlements.isAgency} isAdmin={access.status === "admin"} trial={access.trial ? { daysLeft: access.daysLeft } : null} />
      <main className="page-enter mx-auto max-w-4xl px-4 py-8">
        <div className="mb-6">
          <h1 className="font-display text-2xl font-bold tracking-tight">Estatísticas de Uso</h1>
          <p className="mt-1 text-sm text-muted">Visão agregada do seu portfólio: todos os perfis que você gerencia, numa tela só.</p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {stats.map(([t, v]) => (
            <div key={t} className="rounded-2xl border border-border bg-white p-4 card-soft">
              <p className="font-display text-3xl font-extrabold tabular-nums">{v}</p>
              <p className="mt-1 text-xs text-muted">{t}</p>
            </div>
          ))}
        </div>

        <div className="mt-6 rounded-3xl border border-border bg-white p-5 card-soft">
          <p className="mb-3 text-sm font-semibold">Saúde por perfil</p>
          {rows.length === 0 ? (
            <p className="text-sm text-muted">Conecte perfis e rode a Análise Completa para ver as estatísticas agregadas.</p>
          ) : rows.map((r) => (
            <div key={r.title} className="grid grid-cols-[1fr_120px_40px] items-center gap-3 border-t border-border py-2.5 text-sm first:border-t-0">
              <span className="truncate">{r.title}</span>
              <span className="h-2 overflow-hidden rounded-full bg-surface-2">
                {r.score != null && <span className="block h-full rounded-full bg-brand" style={{ width: `${r.score}%` }} />}
              </span>
              <span className="text-right font-display font-extrabold tabular-nums">{r.score ?? "—"}</span>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
