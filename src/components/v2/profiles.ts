"use client";

import { useEffect, useState } from "react";
import { type Profile, initActiveProfile } from "@/lib/profileStore";

// Lista de perfis (com foto) carregada uma vez e compartilhada entre os
// componentes do visual novo.
let cache: Profile[] | null = null;
let pending: Promise<Profile[]> | null = null;
const listeners = new Set<(p: Profile[]) => void>();

function load(): Promise<Profile[]> {
  if (cache) return Promise.resolve(cache);
  if (!pending) {
    pending = fetch("/api/profiles")
      .then((r) => (r.ok ? r.json() : { profiles: [] }))
      .then((d: { profiles?: Profile[] }) => {
        cache = d.profiles ?? [];
        if (cache[0]) initActiveProfile(cache[0].location_name);
        listeners.forEach((l) => l(cache!));
        return cache;
      })
      .catch(() => {
        pending = null;
        return [] as Profile[];
      });
  }
  return pending;
}

// Limpa o cache em memória e recarrega a lista do servidor, avisando todos os
// componentes que usam o hook. Chamado após sincronizar perfis, para o visual
// novo refletir na hora quem entrou/saiu (sem precisar recarregar a página).
export function invalidateProfilesV2() {
  cache = null;
  pending = null;
  if (listeners.size > 0) void load();
}

export function useProfilesV2() {
  const [profiles, setProfiles] = useState<Profile[]>(cache ?? []);
  const [loading, setLoading] = useState(!cache);
  useEffect(() => {
    let alive = true;
    const on = (p: Profile[]) => { if (alive) { setProfiles(p); setLoading(false); } };
    listeners.add(on);
    load().then(on);
    return () => { alive = false; listeners.delete(on); };
  }, []);
  return { profiles, loading };
}
