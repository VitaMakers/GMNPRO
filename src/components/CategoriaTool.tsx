"use client";

import { useEffect, useRef, useState } from "react";

type Cat = { name: string; displayName: string };

export default function CategoriaTool() {
  const [q, setQ] = useState("");
  const [cats, setCats] = useState<Cat[]>([]);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");
  const [copied, setCopied] = useState("");
  const t = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (t.current) clearTimeout(t.current);
    if (q.trim().length < 2) { setCats([]); setMsg(""); return; }
    t.current = setTimeout(async () => {
      setLoading(true); setMsg("");
      try {
        const res = await fetch(`/api/categorias?q=${encodeURIComponent(q.trim())}`);
        const data = await res.json();
        if (!res.ok) { setMsg(data.detail ?? "Não foi possível buscar agora."); setCats([]); return; }
        setCats(data.categories ?? []);
        if ((data.categories ?? []).length === 0) setMsg("Nenhuma categoria encontrada para esse termo.");
      } catch {
        setMsg("Falha de conexão.");
      } finally { setLoading(false); }
    }, 400);
    return () => { if (t.current) clearTimeout(t.current); };
  }, [q]);

  return (
    <div className="mx-auto max-w-2xl">
      <div className="flex items-center gap-2 rounded-xl border border-border bg-white px-3.5 py-3 card-soft">
        <svg className="h-4 w-4 text-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4-4" /></svg>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ex.: pizzaria, imobiliária, salão de beleza…" autoFocus className="w-full bg-transparent text-sm outline-none" />
      </div>

      {loading && <p className="mt-3 text-sm text-muted">Buscando…</p>}
      {msg && !loading && <p className="mt-3 text-sm text-muted">{msg}</p>}

      <div className="mt-4 space-y-1.5">
        {cats.map((c) => (
          <button key={c.name} onClick={() => { navigator.clipboard?.writeText(c.displayName); setCopied(c.name); setTimeout(() => setCopied(""), 1500); }}
            className="flex w-full items-center justify-between gap-3 rounded-xl border border-border bg-white px-4 py-3 text-left text-sm transition hover:bg-surface-2">
            <span className="font-medium">{c.displayName}</span>
            <span className="text-xs text-brand-2">{copied === c.name ? "copiado!" : "copiar"}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
