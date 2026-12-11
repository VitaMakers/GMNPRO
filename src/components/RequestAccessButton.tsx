"use client";

import { useState } from "react";

/**
 * Botão "Solicitar acesso de administrador" de uma empresa.
 *
 * - Com Google conectado: busca o link OFICIAL do Google (requestAdminRightsUrl)
 *   para pedir acesso daquela ficha específica em 1 clique. O dono atual recebe
 *   o pedido do Google e aprova por lá (até 3 dias).
 * - Sem conexão (ou sem correspondência): mostra o passo a passo guiado e abre a
 *   ficha certa no Google para reivindicar/solicitar manualmente.
 *
 * Componente aditivo e isolado: não altera nenhum fluxo existente.
 */
type Result = { connected: boolean; url: string | null; claimed?: boolean; matched: { title: string; address: string } | null };

export default function RequestAccessButton({
  name,
  address,
  placeId,
  mapsUri,
}: {
  name: string;
  address?: string | null;
  placeId?: string | null;
  mapsUri?: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<Result | null>(null);

  // Link da ficha no Google (modo guiado / reivindicar), com placeId quando houver.
  const listingUrl =
    mapsUri ||
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(name)}${placeId ? `&query_place_id=${encodeURIComponent(placeId)}` : ""}`;

  async function toggle() {
    const next = !open;
    setOpen(next);
    if (next && !res && !busy) {
      setBusy(true);
      try {
        const r = await fetch("/api/google/request-access", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query: [name, address].filter(Boolean).join(" ") }),
        });
        const data = (await r.json().catch(() => null)) as Result | null;
        setRes(data ?? { connected: false, url: null, matched: null });
      } catch {
        setRes({ connected: false, url: null, matched: null });
      } finally {
        setBusy(false);
      }
    }
  }

  return (
    <div style={{ marginTop: 10, borderTop: "1px solid rgba(0,0,0,.08)", paddingTop: 10 }}>
      <button
        type="button"
        onClick={toggle}
        style={{
          display: "inline-flex", alignItems: "center", gap: 6, cursor: "pointer",
          fontSize: 12.5, fontWeight: 600, color: "#047857",
          background: "rgba(5,150,105,.08)", border: "1px solid rgba(5,150,105,.25)",
          borderRadius: 10, padding: "7px 12px",
        }}
        aria-expanded={open}
      >
        🔑 Solicitar acesso de administrador
        <span style={{ fontSize: 11, opacity: 0.7 }}>{open ? "▲" : "▼"}</span>
      </button>

      {open && (
        <div style={{ marginTop: 8, fontSize: 12, lineHeight: 1.55, color: "#374151" }}>
          {busy && <p style={{ margin: 0 }}>Verificando no Google…</p>}

          {!busy && res && res.connected && res.url && (
            <>
              <p style={{ margin: "0 0 8px" }}>
                Essa ficha já tem dono{res.matched?.title ? ` (${res.matched.title})` : ""}. Clique abaixo para abrir o{" "}
                <b>pedido oficial do Google</b>. O dono recebe a solicitação e tem{" "}
                <b>até 3 dias para aprovar</b>.
              </p>
              <a
                href={res.url}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: "inline-block", background: "#059669", color: "#fff", fontWeight: 600,
                  fontSize: 12.5, borderRadius: 10, padding: "8px 14px", textDecoration: "none",
                }}
              >
                Abrir pedido oficial no Google →
              </a>
              <p style={{ margin: "8px 0 0", fontSize: 11, color: "#6b7280" }}>
                Depois que o dono aprovar, clique em <b>Sincronizar perfis</b> e o perfil aparece em “Meus perfis”.
              </p>
            </>
          )}

          {!busy && res && res.connected && !res.url && (
            <>
              <p style={{ margin: "0 0 8px" }}>
                Não encontramos um dono para reivindicar automaticamente (a ficha pode estar{" "}
                <b>sem dono</b> ou o nome não casou exato). Você pode reivindicá-la direto no Google:
              </p>
              <a
                href={listingUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: "inline-block", background: "#059669", color: "#fff", fontWeight: 600,
                  fontSize: 12.5, borderRadius: 10, padding: "8px 14px", textDecoration: "none",
                }}
              >
                Abrir a ficha no Google →
              </a>
              <Steps />
            </>
          )}

          {!busy && res && !res.connected && (
            <>
              <p style={{ margin: "0 0 8px" }}>
                Para pedir o acesso <b>em 1 clique</b>, conecte o Google em <b>Agendamentos</b>. Por enquanto, faça
                pela própria ficha no Google:
              </p>
              <a
                href={listingUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: "inline-block", background: "#059669", color: "#fff", fontWeight: 600,
                  fontSize: 12.5, borderRadius: 10, padding: "8px 14px", textDecoration: "none",
                }}
              >
                Abrir a ficha no Google →
              </a>
              <Steps />
            </>
          )}
        </div>
      )}
    </div>
  );
}

function Steps() {
  return (
    <ol style={{ margin: "8px 0 0", paddingLeft: 18, fontSize: 11.5, color: "#6b7280", lineHeight: 1.6 }}>
      <li>Na ficha, clique em <b>“É o proprietário?” / “Reivindicar”</b>.</li>
      <li>Se já tiver dono, clique em <b>“Solicitar acesso”</b> e preencha.</li>
      <li>O <b>dono atual</b> recebe o pedido do Google e aprova (até 3 dias).</li>
      <li>Aprovado, clique em <b>Sincronizar perfis</b> aqui na GMN.</li>
    </ol>
  );
}
