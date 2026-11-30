/**
 * Proteção do Perfil — lê, compara e reverte os campos editáveis do perfil
 * pela API Business Information do Google (mybusinessbusinessinformation v1).
 */
import { locationId } from "./performance";

const BUSINESS_INFO = "https://mybusinessbusinessinformation.googleapis.com/v1";

/** Campos protegidos (e graváveis via API). */
export const PROTECT_FIELDS: { key: string; label: string }[] = [
  { key: "title", label: "Nome" },
  { key: "categories", label: "Categorias" },
  { key: "storefrontAddress", label: "Endereço" },
  { key: "phoneNumbers", label: "Telefone" },
  { key: "websiteUri", label: "Site" },
  { key: "regularHours", label: "Horário de funcionamento" },
  { key: "profile", label: "Descrição" },
];

const READMASK = PROTECT_FIELDS.map((f) => f.key).join(",");

export type ProfileSnapshot = Record<string, unknown>;

/** Lê o estado atual dos campos protegidos do perfil. */
export async function snapshotProfile(token: string, accountLocation: string): Promise<ProfileSnapshot> {
  const loc = locationId(accountLocation);
  const res = await fetch(`${BUSINESS_INFO}/${loc}?readMask=${READMASK}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(`Google leitura ${res.status}: ${await res.text()}`);
  const d = (await res.json()) as Record<string, unknown>;
  const out: ProfileSnapshot = {};
  for (const f of PROTECT_FIELDS) if (d[f.key] !== undefined) out[f.key] = d[f.key];
  return out;
}

export interface FieldChange {
  key: string;
  label: string;
  before: unknown;
  after: unknown;
}

/** Compara dois snapshots e devolve os campos que mudaram. */
export function diffProfile(baseline: ProfileSnapshot | null | undefined, current: ProfileSnapshot | null | undefined): FieldChange[] {
  const b = baseline ?? {};
  const c = current ?? {};
  const changes: FieldChange[] = [];
  for (const f of PROTECT_FIELDS) {
    if (JSON.stringify(b[f.key] ?? null) !== JSON.stringify(c[f.key] ?? null)) {
      changes.push({ key: f.key, label: f.label, before: b[f.key] ?? null, after: c[f.key] ?? null });
    }
  }
  return changes;
}

/** Reaplica no Google os campos protegidos a partir do estado correto (baseline). */
export async function revertProfile(
  token: string,
  accountLocation: string,
  baseline: ProfileSnapshot,
  keys: string[],
): Promise<void> {
  if (keys.length === 0) return;
  const loc = locationId(accountLocation);
  const body: Record<string, unknown> = {};
  for (const k of keys) body[k] = baseline[k] ?? null;
  const res = await fetch(`${BUSINESS_INFO}/${loc}?updateMask=${encodeURIComponent(keys.join(","))}`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Google reversão ${res.status}: ${await res.text()}`);
}

/** Resumo legível de uma mudança de campo (para exibir na tela/e-mail). */
export function describeValue(key: string, value: unknown): string {
  if (value == null) return "—";
  if (key === "title") return String(value);
  if (key === "websiteUri") return String(value);
  if (key === "phoneNumbers") {
    const p = value as { primaryPhone?: string };
    return p.primaryPhone ?? "—";
  }
  if (key === "profile") {
    const p = value as { description?: string };
    return p.description ? `${p.description.slice(0, 80)}${p.description.length > 80 ? "…" : ""}` : "—";
  }
  if (key === "categories") {
    const c = value as { primaryCategory?: { displayName?: string } };
    return c.primaryCategory?.displayName ?? "categorias";
  }
  if (key === "storefrontAddress") {
    const a = value as { addressLines?: string[]; locality?: string };
    return [a.addressLines?.join(", "), a.locality].filter(Boolean).join(" · ") || "endereço";
  }
  if (key === "regularHours") return "horário alterado";
  return "alterado";
}
