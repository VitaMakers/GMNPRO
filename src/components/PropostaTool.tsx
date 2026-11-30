"use client";

import { useState } from "react";

type Branding = { name: string | null; logo_url: string | null; color: string | null; phone: string | null; site: string | null };

const SERVICOS = [
  "Otimização do perfil",
  "Postagens (8 por mês)",
  "Respostas de avaliações com IA",
  "Relatório mensal com sua marca",
  "Proteção do perfil 24h",
  "Análise de ranking no mapa",
  "Geotag de fotos",
];

export default function PropostaTool({ branding }: { branding: Branding }) {
  const [cliente, setCliente] = useState("");
  const [valor, setValor] = useState("790");
  const [validade, setValidade] = useState("7");
  const [obs, setObs] = useState("");
  const [sel, setSel] = useState<string[]>(SERVICOS.slice(0, 4));
  const color = branding.color || "#0a2149";
  const agencia = branding.name || "Sua Agência";

  function toggle(s: string) {
    setSel((cur) => (cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s]));
  }

  const valorFmt = valor ? `R$ ${Number(valor).toLocaleString("pt-BR")}` : "R$ —";

  return (
    <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
      {/* Form */}
      <div className="space-y-4 rounded-3xl border border-border bg-white p-6 card-soft">
        <label className="block"><span className="mb-1 block text-xs text-muted">Cliente</span>
          <input value={cliente} onChange={(e) => setCliente(e.target.value)} placeholder="Ex.: Pizzaria do João" className="w-full rounded-xl border border-border bg-surface-2 px-3 py-2.5 text-sm" /></label>
        <div>
          <span className="mb-2 block text-xs text-muted">Serviços inclusos</span>
          <div className="space-y-1.5">
            {SERVICOS.map((s) => (
              <label key={s} className="flex items-center gap-2.5 rounded-lg border border-border px-3 py-2 text-sm">
                <input type="checkbox" checked={sel.includes(s)} onChange={() => toggle(s)} className="accent-brand" />
                {s}
              </label>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="block"><span className="mb-1 block text-xs text-muted">Valor mensal (R$)</span>
            <input value={valor} onChange={(e) => setValor(e.target.value.replace(/\D/g, ""))} inputMode="numeric" className="w-full rounded-xl border border-border bg-surface-2 px-3 py-2.5 text-sm" /></label>
          <label className="block"><span className="mb-1 block text-xs text-muted">Validade (dias)</span>
            <input value={validade} onChange={(e) => setValidade(e.target.value.replace(/\D/g, ""))} inputMode="numeric" className="w-full rounded-xl border border-border bg-surface-2 px-3 py-2.5 text-sm" /></label>
        </div>
        <label className="block"><span className="mb-1 block text-xs text-muted">Observação (opcional)</span>
          <textarea value={obs} onChange={(e) => setObs(e.target.value)} rows={2} className="w-full rounded-xl border border-border bg-surface-2 px-3 py-2.5 text-sm" /></label>
        <button onClick={() => window.print()} className="w-full rounded-xl bg-brand px-6 py-3 text-sm font-semibold text-white transition hover:opacity-90">Baixar proposta (PDF)</button>
        <p className="text-center text-[11px] text-muted">Use &ldquo;Salvar como PDF&rdquo; na janela de impressão.</p>
      </div>

      {/* Preview (imprimível) */}
      <div className="print-doc">
        <div className="overflow-hidden rounded-3xl border border-border bg-white shadow-sm">
          <div className="flex items-center justify-between px-8 py-6 text-white" style={{ background: color }}>
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {branding.logo_url ? <img src={branding.logo_url} alt="" className="h-9 w-auto" /> : <span className="font-display text-lg font-extrabold">{agencia}</span>}
              {branding.logo_url && <span className="font-display text-lg font-extrabold">{agencia}</span>}
            </div>
            <span className="text-xs uppercase tracking-[0.18em] opacity-80">Proposta comercial</span>
          </div>
          <div className="px-8 py-7">
            <p className="text-sm text-muted">Para</p>
            <p className="font-display text-xl font-extrabold">{cliente || "Nome do cliente"}</p>
            <p className="mt-6 text-sm font-semibold">Gestão do Perfil no Google Meu Negócio</p>
            <div className="mt-3 divide-y divide-border rounded-2xl border border-border">
              {sel.length === 0 ? <p className="px-4 py-3 text-sm text-muted">Selecione os serviços ao lado.</p> : sel.map((s) => (
                <div key={s} className="flex items-center justify-between px-4 py-3 text-sm">
                  <span>{s}</span>
                  <span className="text-xs font-semibold" style={{ color }}>incluso</span>
                </div>
              ))}
            </div>
            <div className="mt-5 flex items-center justify-between rounded-2xl px-5 py-4 text-white" style={{ background: color }}>
              <span className="text-sm">Investimento mensal</span>
              <span className="font-display text-2xl font-extrabold">{valorFmt}</span>
            </div>
            {obs && <p className="mt-5 text-sm text-muted">{obs}</p>}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4 text-xs text-muted">
              <span>Proposta válida por {validade || "7"} dias.</span>
              <span>{[agencia, branding.phone, branding.site].filter(Boolean).join(" · ")}</span>
            </div>
          </div>
        </div>
      </div>

      <style>{`@media print { body * { visibility: hidden } .print-doc, .print-doc * { visibility: visible } .print-doc { position: absolute; left: 0; top: 0; width: 100%; } .print-doc .rounded-3xl { border: none; box-shadow: none; border-radius: 0 } }`}</style>
    </div>
  );
}
