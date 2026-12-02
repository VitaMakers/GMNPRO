"use client";

import { useEffect, useState } from "react";
import { useActiveProfile, initActiveProfile } from "@/lib/profileStore";

type LocationOption = { location_name: string; title: string | null };

export default function DescriptionTool({ locations, v2 = false }: { locations: LocationOption[]; v2?: boolean }) {
  const active = useActiveProfile();
  const selected = active ?? locations[0]?.location_name ?? "";
  const selectedTitle = locations.find((l) => l.location_name === selected)?.title ?? "perfil";

  const [text, setText] = useState("");
  const [extra, setExtra] = useState("");
  const [busy, setBusy] = useState<"" | "new" | "improve" | "save">("");
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  type Kw = { keyword: string; volume: number | null; competition: string | null };
  const [kws, setKws] = useState<Kw[]>([]);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [kwBusy, setKwBusy] = useState(false);
  const [hasVolumes, setHasVolumes] = useState(true);

  async function research() {
    if (!selected) return;
    setKwBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/ai/keywords", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ location: selected, extra: extra.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "falha");
      setKws(data.keywords ?? []);
      setHasVolumes(!!data.volumes);
      // Pré-seleciona as 5 de maior volume.
      setPicked(new Set((data.keywords ?? []).slice(0, 5).map((k: Kw) => k.keyword)));
    } catch (e) {
      setMsg({ type: "err", text: `Não foi possível pesquisar: ${e instanceof Error ? e.message : "erro"}` });
    } finally {
      setKwBusy(false);
    }
  }
  const togglePick = (k: string) =>
    setPicked((p) => { const n = new Set(p); if (n.has(k)) n.delete(k); else n.add(k); return n; });

  useEffect(() => {
    if (locations[0]) initActiveProfile(locations[0].location_name);
  }, [locations]);

  // Ao trocar de perfil, limpa a área.
  useEffect(() => {
    setText("");
    setMsg(null);
    setKws([]);
    setPicked(new Set());
  }, [selected]);

  async function generate(mode: "new" | "improve") {
    if (!selected) return;
    setBusy(mode);
    setMsg(null);
    try {
      const res = await fetch("/api/ai/description", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ location: selected, mode, extra: extra.trim(), keywords: [...picked] }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "falha");
      setText(data.description ?? "");
    } catch (e) {
      setMsg({ type: "err", text: `Não foi possível gerar: ${e instanceof Error ? e.message : "erro"}` });
    } finally {
      setBusy("");
    }
  }

  async function publish() {
    if (!selected || !text.trim()) return;
    setBusy("save");
    setMsg(null);
    try {
      const res = await fetch("/api/google/update-description", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ location: selected, description: text.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "falha");
      setMsg({ type: "ok", text: "Descrição publicada no seu perfil do Google! Pode levar alguns minutos para aparecer." });
    } catch (e) {
      setMsg({ type: "err", text: `Não foi possível publicar: ${e instanceof Error ? e.message : "erro"}` });
    } finally {
      setBusy("");
    }
  }

  if (v2) {
    const comp = (c: string | null) => (c === "LOW" ? "baixa" : c === "MEDIUM" ? "média" : c === "HIGH" ? "alta" : "");
    const dis = busy !== "";
    const field = { width: "100%", display: "block", outline: "none", resize: "vertical", fontFamily: "inherit" } as const;
    return (
      <div className="g" id="descricao-ia" style={{ marginBottom: 14, scrollMarginTop: 16 }}>
        <div className="hd">
          <div>
            <h3>Descrição do perfil com IA</h3>
            <div className="lab" style={{ fontSize: 10.5 }}>
              A IA sugere o que seus clientes pesquisam; o Google mostra quantas buscas por mês. Você revisa e publica direto no perfil.
            </div>
          </div>
          <span className="au">{selectedTitle}</span>
        </div>
        <div className="row c2" style={{ margin: "10px 0 0" }}>
          <div>
            <label className="fd" style={{ marginTop: 0 }} htmlFor="desc-extra">Informações extras do negócio (opcional)</label>
            <textarea
              id="desc-extra"
              className="in"
              value={extra}
              onChange={(e) => setExtra(e.target.value)}
              rows={2}
              placeholder="Diferenciais, serviços, bairros atendidos…"
              style={field}
            />
            <div className="hd" style={{ marginTop: 12, gap: 8 }}>
              <span className="fd" style={{ margin: 0 }}>Palavras-chave com volume de busca</span>
              <button type="button" className="btn l" onClick={research} disabled={kwBusy || dis} style={{ padding: "6px 12px", fontSize: 11, cursor: "pointer", opacity: kwBusy || dis ? 0.6 : 1 }}>
                {kwBusy ? "Pesquisando…" : kws.length ? "Pesquisar de novo" : "Pesquisar palavras-chave"}
              </button>
            </div>
            {kws.length === 0 && !kwBusy && (
              <p className="lab" style={{ fontSize: 11.5, marginTop: 10, lineHeight: 1.5 }}>
                Pesquise para ver os termos que os clientes deste perfil buscam e marque os que devem entrar na descrição.
              </p>
            )}
            {kws.length > 0 && (
              <div style={{ marginTop: 8 }}>
                {kws.map((k) => {
                  const on = picked.has(k.keyword);
                  const c = comp(k.competition);
                  return (
                    <div key={k.keyword} className="tg" style={{ fontSize: 12.5, cursor: "pointer", gap: 10 }} onClick={() => togglePick(k.keyword)} role="checkbox" aria-checked={on} tabIndex={0}
                      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); togglePick(k.keyword); } }}>
                      <span>{k.keyword}</span>
                      <span style={{ display: "flex", gap: 10, alignItems: "center", flex: "none" }}>
                        {hasVolumes && (
                          <span className="lab">
                            {(k.volume ?? 0).toLocaleString("pt-BR")} buscas/mês{c ? ` · concorrência ${c}` : ""}
                          </span>
                        )}
                        <span className={`ck${on ? " dn" : ""}`} />
                      </span>
                    </div>
                  );
                })}
                <div className="lab" style={{ fontSize: 10.5, marginTop: 8 }}>
                  {picked.size} {picked.size === 1 ? "selecionada: entra" : "selecionadas: entram"} na próxima geração.
                  {!hasVolumes ? " O volume de buscas não está disponível agora." : ""}
                </div>
              </div>
            )}
          </div>
          <div>
            <label className="fd" style={{ marginTop: 0 }} htmlFor="desc-text">Descrição gerada (você pode editar antes de publicar)</label>
            <textarea
              id="desc-text"
              className="in"
              value={text}
              onChange={(e) => setText(e.target.value.slice(0, 750))}
              placeholder="A descrição gerada aparece aqui."
              style={{ ...field, minHeight: 150, lineHeight: 1.55 }}
            />
            <div style={{ display: "flex", gap: 6, marginTop: 10, alignItems: "center", flexWrap: "wrap" }}>
              <button type="button" className="btn" onClick={() => generate("new")} disabled={dis} style={{ cursor: "pointer", opacity: dis ? 0.6 : 1 }}>
                {busy === "new" ? "Gerando…" : "Sugerir nova"}
              </button>
              <button type="button" className="btn l" onClick={() => generate("improve")} disabled={dis} style={{ cursor: "pointer", opacity: dis ? 0.6 : 1 }}>
                {busy === "improve" ? "Melhorando…" : "Melhorar a atual"}
              </button>
              {text.trim() && (
                <button type="button" className="btn a" onClick={publish} disabled={dis} style={{ cursor: "pointer", opacity: dis ? 0.6 : 1 }}>
                  {busy === "save" ? "Publicando…" : "Salvar e publicar no Google"}
                </button>
              )}
              <span className="lab" style={{ marginLeft: "auto", fontSize: 10.5 }}>{text.length} de 750 caracteres</span>
            </div>
            {msg && <p style={{ fontSize: 12, marginTop: 10, color: msg.type === "ok" ? "var(--acc)" : "#e11d48" }}>{msg.text}</p>}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-3xl border border-border bg-white p-6 card-soft">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold">Descrição do perfil com IA</h2>
        <span className="inline-flex items-center gap-2 rounded-full border border-brand/30 bg-brand/5 px-3 py-1 text-xs font-medium text-brand-2">
          <span className="h-1.5 w-1.5 rounded-full bg-brand" />
          {selectedTitle}
        </span>
      </div>
      <p className="mb-4 text-sm text-muted">
        Gere uma descrição nova ou melhore a atual — a IA escreve no padrão do Google, você revisa e
        publica direto no perfil.
      </p>

      <label className="mb-3 block">
        <span className="mb-1 block text-xs text-muted">Informações extras do negócio (opcional)</span>
        <textarea
          value={extra}
          onChange={(e) => setExtra(e.target.value)}
          rows={2}
          placeholder="Diferenciais, serviços, bairros atendidos… deixa a sugestão mais assertiva."
          className="w-full rounded-2xl border border-border bg-surface-2 px-3 py-2.5 text-sm outline-none focus:border-brand"
        />
      </label>

      {/* Pesquisa de palavras-chave com volume */}
      <div className="mb-4 rounded-2xl border border-border bg-surface-2 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold">Palavras-chave com volume de busca</p>
            <p className="text-xs text-muted">A IA sugere o que seus clientes pesquisam; o Google mostra quantas buscas/mês. Marque as que quer na descrição.</p>
          </div>
          <button
            onClick={research}
            disabled={kwBusy || busy !== ""}
            className="rounded-xl border border-brand bg-white px-4 py-2 text-sm font-semibold text-brand-2 transition hover:bg-brand/10 disabled:opacity-60"
          >
            {kwBusy ? "Pesquisando…" : kws.length ? "Pesquisar de novo" : "Pesquisar palavras-chave"}
          </button>
        </div>
        {kws.length > 0 && (
          <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
            {kws.map((k) => {
              const on = picked.has(k.keyword);
              return (
                <li key={k.keyword}>
                  <button
                    onClick={() => togglePick(k.keyword)}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-sm transition ${
                      on ? "border-brand bg-brand/10" : "border-border bg-white hover:bg-surface-2"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span className={`grid h-4 w-4 place-items-center rounded border text-[10px] font-bold ${on ? "border-brand bg-brand text-white" : "border-border"}`}>{on ? "✓" : ""}</span>
                      {k.keyword}
                    </span>
                    {hasVolumes && (
                      <span className="shrink-0 text-xs text-muted">
                        <strong className="text-foreground">{(k.volume ?? 0).toLocaleString("pt-BR")}</strong>/mês
                        {k.competition ? ` · ${k.competition === "LOW" ? "baixa" : k.competition === "MEDIUM" ? "média" : "alta"}` : ""}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {kws.length > 0 && <p className="mt-2 text-xs text-muted">{picked.size} selecionada(s) — entram na próxima geração.</p>}
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => generate("new")}
          disabled={busy !== ""}
          className="rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
        >
          {busy === "new" ? "Gerando…" : "Sugerir nova"}
        </button>
        <button
          onClick={() => generate("improve")}
          disabled={busy !== ""}
          className="rounded-xl border border-brand px-4 py-2 text-sm font-semibold text-brand-2 transition hover:bg-brand/10 disabled:opacity-60"
        >
          {busy === "improve" ? "Melhorando…" : "Melhorar a atual"}
        </button>
      </div>

      <textarea
        value={text}
        onChange={(e) => setText(e.target.value.slice(0, 750))}
        rows={6}
        placeholder="A descrição gerada aparece aqui. Você pode editar antes de publicar."
        className="mt-4 w-full rounded-2xl border border-border bg-surface-2 px-3 py-2.5 text-sm outline-none focus:border-brand"
      />
      <div className="mt-1 flex items-center justify-between text-xs text-muted">
        <span>{text.length}/750</span>
        {text.trim() && (
          <button
            onClick={publish}
            disabled={busy !== ""}
            className="rounded-lg bg-foreground px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
          >
            {busy === "save" ? "Publicando…" : "Salvar e publicar no Google"}
          </button>
        )}
      </div>

      {msg && (
        <p className={`mt-3 text-sm ${msg.type === "ok" ? "text-brand-2" : "text-red-500"}`}>{msg.text}</p>
      )}
    </div>
  );
}
