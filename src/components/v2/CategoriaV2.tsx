"use client";

import { useEffect, useRef, useState } from "react";
import { useActiveProfile } from "@/lib/profileStore";
import { Icon, PageHead } from "@/components/v2/ui";
import { ProfileChip } from "@/components/v2/ShellV2";
import { useProfilesV2 } from "@/components/v2/profiles";

type Cat = { name: string; displayName: string };
/** Categorias do perfil conforme a última Análise Completa (tabela audit_snapshots). */
export type ProfileCats = { category: string; secondary: string[]; analyzedAt: string | null };

const MAX_SECONDARY = 9;
const norm = (s: string) => s.trim().toLocaleLowerCase("pt-BR");

/** Pesquisar Categoria no visual novo (v2). Mesma busca do `CategoriaTool` (/api/categorias). */
export default function CategoriaV2({ profileCats = {} }: { profileCats?: Record<string, ProfileCats> }) {
  const [q, setQ] = useState("");
  const [cats, setCats] = useState<Cat[]>([]);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");
  const [copied, setCopied] = useState("");
  const t = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { profiles } = useProfilesV2();
  const active = useActiveProfile();
  const cur = profiles.find((p) => p.location_name === active) ?? profiles[0];
  const mine = cur ? profileCats[cur.location_name] : undefined;
  const inProfile = new Set(mine ? [mine.category, ...mine.secondary].filter(Boolean).map(norm) : []);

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

  const copy = (c: Cat) => {
    navigator.clipboard?.writeText(c.displayName);
    setCopied(c.name);
    setTimeout(() => setCopied(""), 1500);
  };

  return (
    <div>
      <PageHead
        title="Pesquisar categoria"
        titleExtra={<ProfileChip />}
        sub="Encontre o nome exato das categorias oficiais do Google para usar no perfil"
      />

      <div className="g row" style={{ gridTemplateColumns: "1.1fr 1fr", gap: 22, alignItems: "center" }}>
        <div>
          <h3 style={{ fontSize: 18 }}>Para que serve</h3>
          <p style={{ fontSize: 13, lineHeight: 1.6, marginTop: 8 }}>
            No Google Meu Negócio você não escreve a categoria do jeito que quiser: precisa escolher uma da lista oficial do Google, que tem
            milhares de opções. Muita gente usa uma genérica (“Restaurante”) quando existe uma mais específica (“Churrascaria”).
          </p>
          <p style={{ fontSize: 13, lineHeight: 1.6, marginTop: 8 }}>
            A categoria principal é um dos fatores que mais pesam para aparecer no mapa, e as secundárias ampliam as buscas em que o perfil
            entra. Aqui você descobre o nome exato de cada uma antes de colocar no perfil.
          </p>
        </div>
        <div>
          {[
            ["Digite um termo", "Por exemplo “pizzaria” ou “salão de beleza”."],
            ["Veja as categorias oficiais que combinam", "A lista vem direto do Google, em português."],
            ["Clique para copiar o nome exato", "Depois é só colar no perfil como categoria principal ou secundária."],
          ].map(([a, b], i) => (
            <div key={a} className="tk" style={{ gridTemplateColumns: "28px 1fr", ...(i === 0 ? { border: 0, padding: "6px 0" } : { padding: "8px 0" }) }}>
              <span className="te a">{i + 1}</span>
              <span>{a}<small>{b}</small></span>
            </div>
          ))}
        </div>
      </div>

      <div className="row c21" style={{ alignItems: "start" }}>
        <div className="g">
          <label className="search" style={{ width: "100%", padding: "11px 18px", fontSize: 13, color: "var(--ink)", marginBottom: 6 }}>
            <Icon name="search" size={15} style={{ color: "var(--mut)", flex: "none" }} />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Ex.: pizzaria, imobiliária, salão de beleza…"
              autoFocus
              aria-label="Termo para pesquisar categorias"
              style={{ flex: 1, minWidth: 0, background: "transparent", border: 0, outline: "none", color: "var(--ink)", font: "inherit" }}
            />
          </label>

          {loading && <p className="lab" style={{ fontSize: 12, padding: "10px 0" }}>Buscando…</p>}
          {msg && !loading && <p className="lab" style={{ fontSize: 12, padding: "10px 0" }}>{msg}</p>}
          {!loading && !msg && cats.length === 0 && (
            <p className="lab" style={{ fontSize: 12, padding: "10px 0", lineHeight: 1.5 }}>
              Digite pelo menos 2 letras para ver as categorias oficiais do Google.
            </p>
          )}

          {cats.map((c) => {
            const has = inProfile.has(norm(c.displayName));
            const done = copied === c.name;
            return (
              <div
                key={c.name}
                className="cli"
                style={{ gridTemplateColumns: "1fr auto", cursor: "pointer" }}
                onClick={() => copy(c)}
                role="button"
                tabIndex={0}
                title="Clique para copiar o nome exato"
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); copy(c); } }}
              >
                <span>
                  {has ? <b style={{ fontWeight: 600 }}>{c.displayName}</b> : c.displayName}
                  {has && <small>Já está no perfil selecionado</small>}
                </span>
                <span className={`tag${done ? "" : " n"}`}>{done ? "copiado" : "copiar"}</span>
              </div>
            );
          })}
        </div>

        <div className="g accb">
          <h3>No seu perfil</h3>
          <p className="lab" style={{ margin: "6px 0 12px" }}>{cur?.title ?? "Nenhum perfil selecionado"}</p>
          {mine && mine.category ? (
            <>
              <span className="dk" style={{ background: "#fff", color: "#0f766e" }}>Principal: {mine.category}</span>
              <br />
              {mine.secondary.map((s) => <span key={s} className="dk">{s}</span>)}
              <p style={{ fontSize: 11.5, opacity: 0.85, marginTop: 14, lineHeight: 1.5 }}>
                {mine.secondary.length === 0
                  ? `Este perfil ainda não usa categorias secundárias. O Google permite até ${MAX_SECONDARY}.`
                  : `Você usa ${mine.secondary.length} de ${MAX_SECONDARY} categorias secundárias.`}
                {mine.secondary.length < MAX_SECONDARY ? " Cada secundária que combina com o negócio amplia as buscas em que o perfil aparece." : ""}
              </p>
              {mine.analyzedAt && (
                <p style={{ fontSize: 10.5, opacity: 0.7, marginTop: 8 }}>
                  Conforme a Análise Completa de {new Date(mine.analyzedAt).toLocaleDateString("pt-BR")}.
                </p>
              )}
            </>
          ) : (
            <>
              <p style={{ fontSize: 12, opacity: 0.9, lineHeight: 1.5 }}>
                {cur
                  ? "Ainda não lemos as categorias deste perfil. Rode a Análise Completa para vê-las aqui."
                  : "Conecte o Google e sincronize um perfil para ver as categorias atuais."}
              </p>
              <a className="btn l" href={cur ? "/checklist" : "/agendamento"} style={{ marginTop: 12, background: "#fff", color: "#0f766e" }}>
                {cur ? "Abrir Análise Completa" : "Conectar o Google"}
              </a>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
