"use client";

import { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";

type Loc = { location_name: string; title: string | null };

export default function CardsTool({ locations }: { locations: Loc[] }) {
  const [sel, setSel] = useState(locations[0]?.location_name ?? "");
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
