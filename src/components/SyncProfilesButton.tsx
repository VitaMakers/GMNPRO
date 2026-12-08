"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { invalidateProfilesV2 } from "@/components/v2/profiles";

// Sincroniza a lista de perfis do Google (gmb_locations) a partir da conta
// conectada. Dois modos:
//  - Botão manual: o cliente força a atualização na hora.
//  - Automático (garantia): ao acessar a página, dispara sozinho em segundo
//    plano SE já faz mais de 12h desde a última vez (evita bater na API do
//    Google a cada visita e deixar a página lenta). O controle é por navegador
//    (localStorage); se o cliente nunca sincronizou neste navegador, roda já.
const THROTTLE_MS = 12 * 60 * 60 * 1000; // 12h
const KEY = "gmnpro_last_loc_sync";

type Variant = "v2" | "legacy";

export default function SyncProfilesButton({
  variant = "legacy",
  auto = true,
}: {
  variant?: Variant;
  auto?: boolean;
}) {
  const router = useRouter();
  const [syncing, setSyncing] = useState(false);
  const [flash, setFlash] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const ran = useRef(false);

  const doSync = useCallback(
    async (manual: boolean) => {
      setSyncing(true);
      if (manual) setFlash(null);
      try {
        const res = await fetch("/api/google/sync-locations", { method: "POST" });
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
          count?: number;
          removed?: number;
        };
        if (!res.ok) {
          if (manual) {
            const text =
              data?.error === "escopo_insuficiente"
                ? "Reconecte o Google (em Agendamento) para atualizar os perfis."
                : `Não foi possível sincronizar: ${data?.error ?? res.status}`;
            setFlash({ type: "err", text });
          }
          return;
        }
        try {
          localStorage.setItem(KEY, String(Date.now()));
        } catch {}
        // Reflete em todo o sistema: limpa o cache de perfis do visual novo e
        // re-renderiza os dados do servidor desta página.
        invalidateProfilesV2();
        if (manual) {
          const n = typeof data?.count === "number" ? data.count : null;
          const r = typeof data?.removed === "number" ? data.removed : 0;
          setFlash({
            type: "ok",
            text:
              n === 0
                ? "Nenhum perfil encontrado nesta conta Google."
                : `Perfis atualizados${n != null ? ` (${n})` : ""}${
                    r ? `, ${r} antigo(s) removido(s)` : ""
                  }.`,
          });
        }
        router.refresh();
      } catch {
        if (manual) setFlash({ type: "err", text: "Falha ao sincronizar. Tente de novo." });
      } finally {
        setSyncing(false);
      }
    },
    [router],
  );

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    // Ao abrir a página, mostra a lista mais recente do banco — evita o caso
    // de ter sincronizado em outra página e esta ainda exibir a lista antiga
    // (cache de navegação). Barato: só recarrega dados do servidor, não chama o
    // Google.
    router.refresh();
    invalidateProfilesV2();
    // Garantia extra: sincroniza com o Google em segundo plano se já faz +12h.
    if (auto) {
      let last = 0;
      try {
        last = Number(localStorage.getItem(KEY) || 0);
      } catch {}
      if (Date.now() - last > THROTTLE_MS) void doSync(false);
    }
  }, [auto, doSync, router]);

  const btnClass =
    variant === "v2"
      ? "btn l xbtn"
      : "rounded-lg border border-border px-2.5 py-1 text-xs text-muted transition hover:bg-surface-2 disabled:opacity-50";
  const btnStyle = variant === "v2" ? { padding: "6px 12px", fontSize: 11.5 } : undefined;

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
      <button
        type="button"
        className={btnClass}
        style={btnStyle}
        onClick={() => void doSync(true)}
        disabled={syncing}
      >
        {syncing ? "Sincronizando…" : "Sincronizar perfis"}
      </button>
      {flash && (
        <span style={{ fontSize: 12, color: flash.type === "ok" ? "#16a34a" : "#dc2626" }}>
          {flash.text}
        </span>
      )}
    </div>
  );
}
