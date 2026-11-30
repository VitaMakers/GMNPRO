"use client";

import { useCallback, useEffect, useState } from "react";

type Change = { at: string; reverted: boolean; manual?: boolean; fields: { key: string; label: string }[] };
type Item = {
  location_name: string;
  title: string | null;
  enabled: boolean;
  auto_revert: boolean;
  last_checked: string | null;
  protected: boolean;
  changes: Change[];
};

function Toggle({ on, busy, onClick }: { on: boolean; busy?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition disabled:opacity-50 ${on ? "bg-brand" : "bg-surface-2 border border-border"}`}
      aria-pressed={on}
    >
      <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${on ? "translate-x-5" : "translate-x-0.5"}`} />
    </button>
  );
}

export default function ProtectionTool() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [busy, setBusy] = useState<string>("");
  const [msg, setMsg] = useState<string>("");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/protecao");
      const data = await res.json();
      setItems((data.items ?? []) as Item[]);
    } catch {
      setItems([]);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function act(location: string, action: string, value?: boolean) {
    setBusy(`${location}:${action}`);
    setMsg("");
    try {
      const res = await fetch("/api/protecao", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, location, value }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setMsg(data.detail ?? data.error ?? "Não foi possível concluir."); return; }
      if (action === "check") {
        setMsg(data.changes?.length ? `${data.changes.length} alteração(ões) ${data.reverted ? "revertida(s)" : "detectada(s)"}.` : "Nenhuma alteração detectada.");
      }
      if (action === "revert") setMsg(data.changes?.length ? "Perfil revertido ao estado protegido." : "Nada para reverter.");
      await load();
    } finally {
      setBusy("");
    }
  }

  if (items === null) return <p className="text-sm text-muted">Carregando…</p>;
  if (items.length === 0)
    return (
      <div className="rounded-2xl border border-dashed border-border bg-surface-2 p-8 text-center text-sm text-muted">
        Conecte um perfil do Google para ativar a proteção.
      </div>
    );

  return (
    <div className="space-y-4">
      {msg && <p className="rounded-lg border border-brand-2/30 bg-brand/5 p-3 text-sm text-brand-2">{msg}</p>}
      {items.map((it) => {
        const b = (s: string) => busy === `${it.location_name}:${s}`;
        const lastChange = it.changes[0];
        return (
          <div key={it.location_name} className="rounded-2xl border border-border bg-white p-5 card-soft">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate font-semibold">{it.title ?? "Perfil"}</p>
                <p className="text-xs text-muted">
                  {it.enabled
                    ? it.last_checked
                      ? `Última verificação: ${new Date(it.last_checked).toLocaleString("pt-BR")}`
                      : "Proteção ativa"
                    : "Proteção desligada"}
                </p>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <span className="text-muted">Ativar Proteção</span>
                <Toggle
                  on={it.enabled}
                  busy={b("enable") || b("disable")}
                  onClick={() => act(it.location_name, it.enabled ? "disable" : "enable")}
                />
              </div>
            </div>

            {it.enabled && (
              <>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface-2/50 px-4 py-3">
                  <div>
                    <p className="text-sm font-medium">Reverter automaticamente</p>
                    <p className="text-xs text-muted">Quando algo mudar, voltamos ao estado correto sozinhos.</p>
                  </div>
                  <Toggle on={it.auto_revert} busy={b("autoRevert")} onClick={() => act(it.location_name, "autoRevert", !it.auto_revert)} />
                </div>

                <div className={`mt-3 flex items-start gap-2 rounded-xl border px-4 py-3 text-sm ${lastChange ? "border-accent/30 bg-accent/5" : "border-brand/20 bg-brand/5"}`}>
                  <svg className={`mt-0.5 h-4 w-4 shrink-0 ${lastChange ? "text-accent" : "text-brand-2"}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    {lastChange ? <path d="M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" /> : <path d="M20 6 9 17l-5-5" />}
                  </svg>
                  <div>
                    {lastChange ? (
                      <>
                        <p className="font-medium text-foreground">
                          {lastChange.reverted ? "Alteração revertida" : "Alteração detectada"} · {new Date(lastChange.at).toLocaleString("pt-BR")}
                        </p>
                        <p className="text-muted">Campos: {lastChange.fields.map((f) => f.label).join(", ")}</p>
                      </>
                    ) : (
                      <p className="text-foreground">Nenhuma alteração não autorizada detectada.</p>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <button onClick={() => act(it.location_name, "check")} disabled={b("check")} className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-surface-2 disabled:opacity-60">
                    {b("check") ? "Verificando…" : "Verificar agora"}
                  </button>
                  <button onClick={() => act(it.location_name, "revert")} disabled={b("revert")} className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-surface-2 disabled:opacity-60">
                    {b("revert") ? "Revertendo…" : "Reverter agora"}
                  </button>
                  <button onClick={() => act(it.location_name, "accept")} disabled={b("accept")} className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-surface-2 disabled:opacity-60">
                    Aceitar estado atual
                  </button>
                </div>

                {it.changes.length > 1 && (
                  <details className="mt-3 [&_summary::-webkit-details-marker]:hidden">
                    <summary className="cursor-pointer text-xs font-medium text-brand-2">Histórico de proteção</summary>
                    <ul className="mt-2 space-y-1 text-xs text-muted">
                      {it.changes.map((c, i) => (
                        <li key={i}>
                          {new Date(c.at).toLocaleString("pt-BR")} · {c.reverted ? "revertido" : "detectado"} · {c.fields.map((f) => f.label).join(", ")}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
