/** Motor da Proteção do Perfil — usado pela rota e pelo cron. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { getValidAccessToken } from "./google/token";
import { snapshotProfile, diffProfile, revertProfile, type FieldChange } from "./google/protection";

export interface ProtectionRow {
  id: string;
  user_id: string;
  location_name: string;
  enabled: boolean;
  auto_revert: boolean;
  baseline: Record<string, unknown> | null;
  current: Record<string, unknown> | null;
  changes: HistoryEntry[] | null;
}

export interface HistoryEntry {
  at: string;
  reverted: boolean;
  manual?: boolean;
  fields: { key: string; label: string }[];
}

export interface CheckResult {
  changes: FieldChange[];
  reverted: boolean;
}

/**
 * Checa um perfil protegido: lê o estado atual, compara com o último lido e
 * registra apenas mudanças NOVAS (para não alertar o mesmo desvio todo dia).
 * Com reversão automática ligada, reaplica o estado correto no Google.
 */
export async function checkProtection(admin: SupabaseClient, row: ProtectionRow): Promise<CheckResult> {
  const token = await getValidAccessToken(admin, row.user_id);
  const current = await snapshotProfile(token, row.location_name);

  // Mudança NOVA = diferença em relação ao último snapshot (ou baseline, se 1ª vez).
  const sinceLast = diffProfile(row.current ?? row.baseline, current);
  // Desvio em relação ao estado protegido (correto).
  const violations = diffProfile(row.baseline, current);

  let reverted = false;
  let stored: Record<string, unknown> = current;
  if (violations.length > 0 && row.auto_revert && row.baseline) {
    await revertProfile(token, row.location_name, row.baseline, violations.map((v) => v.key));
    reverted = true;
    stored = row.baseline; // voltou ao correto
  }

  const now = new Date().toISOString();
  const history: HistoryEntry[] = Array.isArray(row.changes) ? row.changes : [];
  if (sinceLast.length > 0) {
    history.unshift({ at: now, reverted, fields: sinceLast.map((c) => ({ key: c.key, label: c.label })) });
  }

  await admin
    .from("profile_protection")
    .update({ current: stored, last_checked: now, changes: history.slice(0, 50), updated_at: now })
    .eq("id", row.id);

  return { changes: violations, reverted };
}
