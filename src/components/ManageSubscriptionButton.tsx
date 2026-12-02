"use client";

import { useState } from "react";

export default function ManageSubscriptionButton({ v2 = false }: { v2?: boolean } = {}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function go() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/stripe/portal", { method: "POST" });
      const data = await res.json();
      if (!res.ok || !data.url) {
        throw new Error(
          data.error === "sem_assinatura"
            ? "Você ainda não tem uma assinatura para gerenciar."
            : (data.error ?? "Não foi possível abrir o portal."),
        );
      }
      window.location.href = data.url;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao abrir o portal.");
      setLoading(false);
    }
  }

  if (v2) {
    return (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 4 }}>
        <button type="button" onClick={go} disabled={loading} className="btn l" style={{ cursor: "pointer", opacity: loading ? 0.6 : 1 }} title="Trocar cartão, ver faturas ou cancelar">
          {loading ? "Abrindo…" : "Gerenciar assinatura"}
        </button>
        {error && <span role="alert" style={{ fontSize: 11, color: "var(--red)", maxWidth: 260, textAlign: "right" }}>{error}</span>}
      </div>
    );
  }

  return (
    <div className="mt-6 text-center">
      <button
        onClick={go}
        disabled={loading}
        className="text-sm text-brand-2 transition hover:underline disabled:opacity-60"
      >
        {loading ? "Abrindo…" : "Gerenciar assinatura (trocar cartão, faturas, cancelar)"}
      </button>
      {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
    </div>
  );
}
