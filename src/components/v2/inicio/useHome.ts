"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useV2Records, type V2Record } from "@/lib/v2store";
import type { Deal, FinReceber } from "@/lib/v2types";
import { EMPTY_HOME, type HomeData } from "./types";

// /api/v2/home é carregado uma vez e compartilhado entre o Início e o sino.
let cache: HomeData | null = null;
let pending: Promise<HomeData> | null = null;
const listeners = new Set<(d: HomeData) => void>();

function normalize(d: Partial<HomeData> | null | undefined): HomeData {
  return {
    health: Array.isArray(d?.health) ? d!.health! : [],
    posts: Array.isArray(d?.posts) ? d!.posts! : [],
    activity: Array.isArray(d?.activity) ? d!.activity! : [],
    google: d?.google ?? EMPTY_HOME.google,
  };
}

function load(force = false): Promise<HomeData> {
  if (cache && !force) return Promise.resolve(cache);
  if (!pending || force) {
    pending = fetch("/api/v2/home")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: Partial<HomeData> | null) => {
        cache = normalize(d);
        pending = null;
        listeners.forEach((l) => l(cache!));
        return cache;
      })
      .catch(() => {
        pending = null;
        return EMPTY_HOME;
      });
  }
  return pending;
}

export function useHome() {
  const [data, setData] = useState<HomeData>(cache ?? EMPTY_HOME);
  const [loading, setLoading] = useState(!cache);
  useEffect(() => {
    let alive = true;
    const on = (d: HomeData) => { if (alive) { setData(d); setLoading(false); } };
    listeners.add(on);
    load().then(on);
    return () => { alive = false; listeners.delete(on); };
  }, []);
  return { data, loading, reload: () => load(true) };
}

/**
 * Preferência guardada em `v2_records` (kind "pref"), um registro por `key`.
 * Enquanto carrega devolve o padrão; `set` cria ou atualiza o registro.
 */
export function usePref<T extends object>(key: string, def: T) {
  const { rows, loading, create, update } = useV2Records<{ key: string } & Partial<T>>("pref");
  const row = rows.find((r) => r.data?.key === key);
  const value = useMemo(() => ({ ...def, ...(row?.data ?? {}) }) as T, [def, row]);
  const set = useCallback(
    async (patch: Partial<T>) => {
      const next = { ...def, ...(row?.data ?? {}), ...patch, key } as { key: string } & Partial<T>;
      if (row) await update(row.id, next);
      else await create(next);
    },
    [def, row, key, create, update],
  );
  return { value, set, loading };
}

/** Preferências do sino: quais tipos de aviso aparecem. */
export interface NotifPrefs { post_ok: boolean; post_err: boolean; protecao: boolean; ranking: boolean; nota: boolean; tarefas: boolean }
export const NOTIF_DEF: NotifPrefs = { post_ok: true, post_err: true, protecao: true, ranking: true, nota: true, tarefas: true };

/** Preferências do cartão de faturamento do Início. */
export interface FatPrefs { valores: boolean; periodo: "30d" | "mes" | "tri"; previsao: boolean; conversao: boolean }
export const FAT_DEF: FatPrefs = { valores: true, periodo: "mes", previsao: true, conversao: true };

export function timeAgo(isoStr: string, now = Date.now()): string {
  const t = new Date(isoStr).getTime();
  if (!Number.isFinite(t)) return "";
  const m = Math.round((now - t) / 60000);
  if (m < 2) return "agora há pouco";
  if (m < 60) return `há ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `há ${h} hora${h > 1 ? "s" : ""}`;
  const d = Math.round(h / 24);
  if (d === 1) return "ontem";
  if (d < 30) return `há ${d} dias`;
  return new Date(t).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

/** Data local a partir de "YYYY-MM-DD", "YYYY-MM-DDTHH:mm" ou ISO completo. */
export function parseDate(s: string | undefined | null): Date | null {
  if (!s) return null;
  const d = new Date(s.length === 10 ? `${s}T00:00` : s);
  return Number.isFinite(d.getTime()) ? d : null;
}
export const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

export const INTRO_KEY = "gmnpro.v2.intro";
export const EV_INTRO = "gmnpro:v2-intro";
export const EV_NEW_TASK = "gmnpro:v2-new-task";

/** Data em que o negócio foi fechado (ganho/perdido): a informada ou a última alteração. */
export const closeDate = (r: V2Record<Deal>) => parseDate(r.data.fechamento) ?? parseDate(r.updated_at) ?? new Date(r.created_at);
/** Data que conta para a receita: quando foi pago (ou o vencimento, se não houver). */
export const paidDate = (f: FinReceber) => parseDate(f.pagoEm) ?? parseDate(f.vencimento);
