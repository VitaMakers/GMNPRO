"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

/**
 * Armazenamento dos módulos novos do visual v2 (negócios do pipeline, leads,
 * lançamentos financeiros, contratos, tarefas...).
 *
 * Grava na tabela `v2_records` (migração 0037), protegida por RLS: cada pessoa
 * só vê os próprios registros. Se a tabela ainda não existir, cai para o
 * navegador (localStorage) para a tela continuar funcionando — `persisted`
 * fica false e a tela pode avisar.
 */
export type V2Kind = "deal" | "lead" | "fin_receber" | "fin_pagar" | "fin_config" | "contract" | "task" | "pref" | (string & {});

export interface V2Record<T> {
  id: string;
  kind: string;
  data: T;
  created_at: string;
  updated_at: string;
}

const LS = (kind: string) => `gmnpro.v2.${kind}`;
const subs = new Map<string, Set<() => void>>();
function notify(kind: string) {
  subs.get(kind)?.forEach((f) => f());
}

function lsRead<T>(kind: string): V2Record<T>[] {
  try {
    return JSON.parse(localStorage.getItem(LS(kind)) ?? "[]") as V2Record<T>[];
  } catch {
    return [];
  }
}
function lsWrite<T>(kind: string, rows: V2Record<T>[]) {
  try {
    localStorage.setItem(LS(kind), JSON.stringify(rows));
  } catch {
    /* ignora */
  }
}
function uid() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

let remoteOk: boolean | null = null; // null = ainda não testado

export async function v2List<T>(kind: V2Kind): Promise<{ rows: V2Record<T>[]; persisted: boolean }> {
  if (remoteOk !== false) {
    try {
      const sb = createClient();
      const { data, error } = await sb
        .from("v2_records")
        .select("id, kind, data, created_at, updated_at")
        .eq("kind", kind)
        .order("created_at", { ascending: true });
      if (!error) {
        remoteOk = true;
        return { rows: (data ?? []) as V2Record<T>[], persisted: true };
      }
      remoteOk = false;
    } catch {
      remoteOk = false;
    }
  }
  return { rows: lsRead<T>(kind), persisted: false };
}

export async function v2Create<T>(kind: V2Kind, data: T): Promise<V2Record<T>> {
  const now = new Date().toISOString();
  if (remoteOk !== false) {
    try {
      const sb = createClient();
      const { data: row, error } = await sb
        .from("v2_records")
        .insert({ kind, data })
        .select("id, kind, data, created_at, updated_at")
        .single();
      if (!error && row) {
        remoteOk = true;
        notify(kind);
        return row as V2Record<T>;
      }
      remoteOk = false;
    } catch {
      remoteOk = false;
    }
  }
  const rec: V2Record<T> = { id: uid(), kind, data, created_at: now, updated_at: now };
  lsWrite(kind, [...lsRead<T>(kind), rec]);
  notify(kind);
  return rec;
}

export async function v2Update<T>(kind: V2Kind, id: string, data: T): Promise<void> {
  const now = new Date().toISOString();
  if (remoteOk) {
    const sb = createClient();
    await sb.from("v2_records").update({ data, updated_at: now }).eq("id", id);
  } else {
    lsWrite(kind, lsRead<T>(kind).map((r) => (r.id === id ? { ...r, data, updated_at: now } : r)));
  }
  notify(kind);
}

export async function v2Remove(kind: V2Kind, id: string): Promise<void> {
  if (remoteOk) {
    const sb = createClient();
    await sb.from("v2_records").delete().eq("id", id);
  } else {
    lsWrite(kind, lsRead(kind).filter((r) => r.id !== id));
  }
  notify(kind);
}

/**
 * Hook: lista viva de um tipo de registro. Qualquer tela que use o mesmo
 * `kind` é atualizada junto (é assim que o negócio do Pipeline alimenta
 * Início, Financeiro, Propostas e Contratos).
 */
export function useV2Records<T>(kind: V2Kind) {
  const [rows, setRows] = useState<V2Record<T>[]>([]);
  const [loading, setLoading] = useState(true);
  const [persisted, setPersisted] = useState(true);

  const reload = useCallback(async () => {
    const r = await v2List<T>(kind);
    setRows(r.rows);
    setPersisted(r.persisted);
    setLoading(false);
  }, [kind]);

  useEffect(() => {
    reload();
    let set = subs.get(kind);
    if (!set) subs.set(kind, (set = new Set()));
    set.add(reload);
    return () => {
      set!.delete(reload);
    };
  }, [kind, reload]);

  return {
    rows,
    loading,
    persisted,
    reload,
    create: (data: T) => v2Create<T>(kind, data),
    update: (id: string, data: T) => v2Update<T>(kind, id, data),
    remove: (id: string) => v2Remove(kind, id),
  };
}
