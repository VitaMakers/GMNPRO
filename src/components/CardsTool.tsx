"use client";

import { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import { useActiveProfile, setActiveProfile } from "@/lib/profileStore";
import { num } from "@/components/v2/ui";
import "@/components/v2/avag.css";

type Loc = { location_name: string; title: string | null };

export default function CardsTool({ locations, v2 }: { locations: Loc[]; v2?: boolean }) {
  const [selState, setSel] = useState(locations[0]?.location_name ?? "");
  // No visual novo o cartão acompanha o perfil escolhido no topo.
  const active = useActiveProfile();
  const sel = v2 && active && locations.some((l) => l.location_name === active) ? active : selState;
  const [copied, setCopied] = useState(false);
  const [dist, setDist] = useState<{ total: number; average: number } | null>(null);
  useEffect(() => {
    if (!v2 || !sel) return;
    let cancelled = false;
    setDist(null);
    fetch(`/api/google/review-breakdown?location=${encodeURIComponent(sel)}`)
      .then((r) => r.json())
      .then((d) => { if (!cancelled && d && d.ok && typeof d.total === "number") setDist({ total: d.total, average: Number(d.average) || 0 }); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [v2, sel]);
  const [link, setLink] = useState<string | null>(null);
  const [qr, setQr] = useState("");
  const [loading, setLoading] = useState(false);
  const title = useMemo(() => locations.find((l) => l.location_name === sel)?.title ?? "Seu Negócio", [sel, locations]);

  useEffect(() => {
    if (!sel) return;
    setLoading(true); setLink(null); setQr("");
    fetch(`/api/review-link?location=${encodeURIComponent(sel)}`)
      .then((r) => r.json())
      .then((d) => setLink(d.link ?? null))
      .catch(() => setLink(null))
      .finally(() => setLoading(false));
  }, [sel]);

  useEffect(() => {
    if (!link) { setQr(""); return; }
    QRCode.toDataURL(link, { width: 480, margin: 1, color: { dark: "#0a2149", light: "#ffffff" } }).then(setQr).catch(() => setQr(""));
  }, [link]);

  const waText = encodeURIComponent(`Olá! Se puder, deixe sua avaliação da ${title} no Google — leva 10 segundos: ${link ?? ""}`);

  if (v2) {
    if (locations.length === 0) {
      return <div className="g" style={{ fontSize: 13, textAlign: "center", color: "var(--mut)", padding: 28 }}>Conecte um perfil do Google para gerar o cartão.</div>;
    }
    // Quantas avaliações 5 estrelas faltam para a nota exibida subir um décimo.
    const shown = dist ? Math.round(dist.average * 10) / 10 : 0;
    const target = Math.round((shown + 0.1) * 10) / 10;
    const need = dist && dist.total > 0 && target <= 4.9
      ? Math.max(1, Math.ceil((dist.total * (target - 0.05 - dist.average)) / (5 - (target - 0.05))))
      : null;
    const fmt1 = (n: number) => n.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    return (
      <div>
        <div className="g" style={{ marginBottom: 14, fontSize: 12.5, lineHeight: 1.5 }}>
          Cartão com QR e link direto para o cliente avaliar o perfil em segundos. Imprima para deixar no balcão ou envie pelo WhatsApp no pós-venda.
        </div>
        <div className="row c21">
          <div className="g">
            <h3>Seu cartão</h3>
            <label>
              <span className="fl">Perfil</span>
              <select className="inp xinp" value={sel} onChange={(e) => { setSel(e.target.value); setActiveProfile(e.target.value); }}>
                {locations.map((l) => <option key={l.location_name} value={l.location_name}>{l.title ?? l.location_name}</option>)}
              </select>
            </label>
            <span className="fl">Link de avaliação</span>
            <div className="inp" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", ...(link ? { color: "var(--ink)" } : {}) }}>
              {loading ? "Buscando o link no Google…" : link ?? "Link não encontrado"}
            </div>
            {!loading && !link ? (
              <div className="xnote w" style={{ margin: "14px 0" }}>Não encontramos o link de avaliação deste perfil. Verifique a conexão com o Google.</div>
            ) : (
              <p className="lab" style={{ margin: "14px 0" }}>
                {loading ? "Gerando o cartão…" : "Cartão pronto. Imprima para deixar no balcão ou envie no WhatsApp no pós-venda."}
              </p>
            )}
            {link && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                <a href={`https://wa.me/?text=${waText}`} target="_blank" rel="noopener noreferrer" className="btn w xbtn">Enviar no WhatsApp</a>
                <button type="button" className="btn l xbtn" onClick={() => window.print()}>Imprimir cartão</button>
                <button
                  type="button"
                  className="btn l xbtn"
                  onClick={() => { navigator.clipboard?.writeText(link); setCopied(true); window.setTimeout(() => setCopied(false), 1800); }}
                >
                  {copied ? "Link copiado" : "Copiar link"}
                </button>
                {qr && <a href={qr} download="qr-avaliacao.png" className="btn l xbtn">Baixar QR</a>}
              </div>
            )}
            {dist && dist.total > 0 && (
              <div className="sub3" style={{ marginTop: 18 }}>
                <div className="s"><span>Avaliações no Google</span><b>{num(dist.total)}</b></div>
                <div className="s"><span>Nota atual</span><b>{fmt1(dist.average)}</b></div>
                <div className="s">
                  <span>{need ? `Para chegar a ${fmt1(target)}` : "Nota no topo"}</span>
                  <b>{need ? num(need) : "✓"}</b>
                  <small>{need ? "avaliações 5 estrelas" : "continue pedindo avaliações"}</small>
                </div>
              </div>
            )}
          </div>

          <div className="print-card" style={{ width: "100%", maxWidth: 330, margin: "0 auto" }}>
            <div className="doc" style={{ textAlign: "center" }}>
              <div className="dh" style={{ display: "block" }}>
                <div style={{ fontSize: 10, letterSpacing: ".18em", opacity: 0.7 }}>AVALIE NO GOOGLE</div>
                <b style={{ fontSize: 18 }}>{title}</b>
              </div>
              <div className="db" style={{ color: "#141b26" }}>
                {qr ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={qr} alt="QR para avaliar" style={{ width: 170, height: 170, margin: "6px auto", display: "block" }} />
                ) : (
                  <div style={{ width: 170, height: 170, margin: "6px auto", borderRadius: 10, background: "#eef1f4", display: "grid", placeItems: "center", fontSize: 11, color: "#6b7785" }}>
                    {loading ? "Gerando…" : "Sem link"}
                  </div>
                )}
                <b style={{ display: "block", marginTop: 14 }}>Aponte a câmera do celular</b>
                <span style={{ fontSize: 11, color: "#6b7785" }}>e deixe sua avaliação em segundos.</span>
                <div className="stars" style={{ fontSize: 18, marginTop: 10 }}>★★★★★</div>
              </div>
            </div>
          </div>
        </div>
        <style>{`@media print { body * { visibility: hidden } .print-card, .print-card * { visibility: visible } .print-card { position: fixed; inset: 0; margin: auto; } }`}</style>
      </div>
    );
  }

  if (locations.length === 0) {
    return <div className="rounded-2xl border border-dashed border-border bg-surface-2 p-8 text-center text-sm text-muted">Conecte um perfil do Google para gerar o cartão.</div>;
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
      {/* Controles */}
      <div className="rounded-3xl border border-border bg-white p-6 card-soft">
        <label className="block">
          <span className="mb-1 block text-xs text-muted">Perfil</span>
          <select value={sel} onChange={(e) => setSel(e.target.value)} className="w-full rounded-xl border border-border bg-surface-2 px-3 py-2.5 text-sm">
            {locations.map((l) => <option key={l.location_name} value={l.location_name}>{l.title ?? l.location_name}</option>)}
          </select>
        </label>
        <p className="mt-4 text-sm text-muted">
          {loading ? "Gerando o cartão…" : link ? "Cartão pronto. Imprima para deixar no balcão ou envie no WhatsApp no pós-venda." : "Não encontramos o link de avaliação deste perfil. Verifique a conexão com o Google."}
        </p>
        {link && (
          <div className="mt-4 flex flex-wrap gap-2">
            <a href={`https://wa.me/?text=${waText}`} target="_blank" rel="noopener noreferrer" className="rounded-lg bg-[#25D366] px-4 py-2 text-sm font-semibold text-white">Enviar no WhatsApp</a>
            <button onClick={() => window.print()} className="rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-surface-2">Imprimir cartão</button>
            <button onClick={() => navigator.clipboard?.writeText(link)} className="rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-surface-2">Copiar link</button>
            {qr && <a href={qr} download={`qr-avaliacao.png`} className="rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-surface-2">Baixar QR</a>}
          </div>
        )}
      </div>

      {/* Cartão (área imprimível) */}
      <div className="print-card mx-auto w-full max-w-[380px]">
        <div className="overflow-hidden rounded-3xl border border-border bg-white text-center shadow-xl">
          <div className="bg-navy px-6 py-5 text-white">
            <p className="text-xs uppercase tracking-[0.18em] text-white/70">Avalie no Google</p>
            <p className="mt-1 font-display text-xl font-extrabold">{title}</p>
          </div>
          <div className="px-6 py-7">
            {qr ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={qr} alt="QR para avaliar" className="mx-auto h-48 w-48" />
            ) : (
              <div className="mx-auto grid h-48 w-48 place-items-center rounded-xl bg-surface-2 text-xs text-muted">{loading ? "Gerando…" : "Sem link"}</div>
            )}
            <p className="mt-5 text-sm font-semibold">Aponte a câmera do celular</p>
            <p className="mt-1 text-sm text-muted">e deixe sua avaliação em segundos.</p>
            <div className="mt-4 flex items-center justify-center gap-1 text-lg text-[#fbbc05]">★★★★★</div>
          </div>
        </div>
      </div>

      <style>{`@media print { body * { visibility: hidden } .print-card, .print-card * { visibility: visible } .print-card { position: fixed; inset: 0; margin: auto; } }`}</style>
    </div>
  );
}
