"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useProfilesV2 } from "./profiles";
import { Switch } from "./inicio/bits";
import { INTRO_KEY, NOTIF_DEF, useHome, usePref, type NotifPrefs } from "./inicio/useHome";
import "./inicio/inicio.css";

type Prefs = { open: boolean; dark: boolean; rm: boolean; glass: number };
export type SettingsTab = "perfil" | "marca" | "notif" | "apar" | "integ" | "conta";

const TABS: { id: SettingsTab; label: string }[] = [
  { id: "perfil", label: "Meu perfil" },
  { id: "marca", label: "Marca da agência" },
  { id: "notif", label: "Notificações" },
  { id: "apar", label: "Aparência" },
  { id: "integ", label: "Integrações" },
  { id: "conta", label: "Assinatura" },
];

const NOTIFS: { key: keyof NotifPrefs; label: string; sub: string }[] = [
  { key: "post_err", label: "Post com erro ou recusado", sub: "Quando uma publicação agendada falha" },
  { key: "protecao", label: "Alteração no perfil", sub: "Detectada pela Proteção" },
  { key: "nota", label: "Saúde do perfil mudou", sub: "Quando uma nova Análise Completa muda a nota" },
  { key: "ranking", label: "Análise de ranking concluída", sub: "Com a posição média encontrada" },
  { key: "post_ok", label: "Post publicado", sub: "Toda publicação que foi ao ar" },
  { key: "tarefas", label: "Tarefas atrasadas", sub: "Tarefas do Início que passaram do dia" },
];

interface Brand { name: string; logo_url: string; color: string; phone: string; site: string }
const BRAND0: Brand = { name: "", logo_url: "", color: "#059669", phone: "", site: "" };

/** Janela "Todas as configurações" (prévia: #mset). Tudo aqui grava em algo que existe de verdade. */
export default function ShellSettings({
  open, onClose, tab, setTab, prefs, savePrefs, onToggleDark, userName,
}: {
  open: boolean;
  onClose: () => void;
  tab: SettingsTab;
  setTab: (t: SettingsTab) => void;
  prefs: Prefs;
  savePrefs: (p: Partial<Prefs>) => void;
  onToggleDark: (e: React.MouseEvent) => void;
  userName: string;
}) {
  const router = useRouter();
  const { profiles } = useProfilesV2();
  const { data: home } = useHome();
  const notif = usePref<NotifPrefs>("notificacoes", NOTIF_DEF);

  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, onClose]);

  // ── Meu perfil ─────────────────────────────────────────────────────────
  const [nome, setNome] = useState(userName);
  const [email, setEmail] = useState("");
  const [uid, setUid] = useState("");
  const [pMsg, setPMsg] = useState("");
  const [pBusy, setPBusy] = useState(false);
  useEffect(() => {
    if (!open) return;
    setPMsg("");
    let alive = true;
    (async () => {
      try {
        const { data: { user } } = await createClient().auth.getUser();
        if (!alive || !user) return;
        setEmail(user.email ?? "");
        setUid(user.id);
        const m = user.user_metadata ?? {};
        const n = (typeof m.full_name === "string" && m.full_name) || (typeof m.name === "string" && m.name) || "";
        if (n) setNome(n);
      } catch { /* sem sessão */ }
    })();
    return () => { alive = false; };
  }, [open]);
  async function saveNome() {
    const v = nome.trim().slice(0, 60);
    if (!v) { setPMsg("Escreva como quer ser chamado."); return; }
    setPBusy(true);
    setPMsg("");
    try {
      const { error } = await createClient().auth.updateUser({ data: { full_name: v } });
      if (error) throw error;
      setPMsg("Nome salvo.");
      router.refresh();
    } catch { setPMsg("Não foi possível salvar o nome."); }
    finally { setPBusy(false); }
  }

  // ── Marca da agência (/api/branding) ───────────────────────────────────
  const [brand, setBrand] = useState<Brand>(BRAND0);
  const [bState, setBState] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [bMsg, setBMsg] = useState("");
  const [bBusy, setBBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!open || tab !== "marca" || bState !== "idle") return;
    setBState("loading");
    fetch("/api/branding")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("falha"))))
      .then((d: { branding?: Partial<Brand> | null }) => {
        const b = d.branding ?? {};
        setBrand({ name: b.name ?? "", logo_url: b.logo_url ?? "", color: /^#[0-9a-fA-F]{6}$/.test(b.color ?? "") ? b.color! : BRAND0.color, phone: b.phone ?? "", site: b.site ?? "" });
        setBState("ready");
      })
      .catch(() => setBState("error"));
  }, [open, tab, bState]);
  async function saveBrand(next?: Brand) {
    const b = next ?? brand;
    setBBusy(true);
    setBMsg("");
    try {
      const res = await fetch("/api/branding", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) });
      if (!res.ok) throw new Error("falha");
      setBMsg("Marca salva.");
    } catch { setBMsg("Não foi possível salvar a marca."); }
    finally { setBBusy(false); }
  }
  async function onLogo(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) { setBMsg("Envie uma imagem JPG, PNG ou WEBP."); return; }
    if (file.size > 5 * 1024 * 1024) { setBMsg("O logotipo pode ter no máximo 5 MB."); return; }
    setBBusy(true);
    setBMsg("Enviando logotipo…");
    try {
      const sb = createClient();
      const ext = (file.name.split(".").pop() || "png").toLowerCase();
      const path = `branding/${uid || "x"}/logo-${Date.now()}.${ext}`;
      const { error } = await sb.storage.from("post-media").upload(path, file, { upsert: true });
      if (error) throw error;
      const url = sb.storage.from("post-media").getPublicUrl(path).data.publicUrl;
      const next = { ...brand, logo_url: url };
      setBrand(next);
      await saveBrand(next);
    } catch { setBMsg("Não foi possível enviar o logotipo."); setBBusy(false); }
  }

  // ── Aparência ──────────────────────────────────────────────────────────
  const [intro, setIntro] = useState(true);
  useEffect(() => { try { setIntro(localStorage.getItem(INTRO_KEY) !== "0"); } catch { /* ignora */ } }, [open]);
  const saveIntro = (v: boolean) => { setIntro(v); try { localStorage.setItem(INTRO_KEY, v ? "1" : "0"); } catch { /* ignora */ } };

  // ── Assinatura (/api/access) ───────────────────────────────────────────
  const [acc, setAcc] = useState<{ label: string; trial: boolean; daysLeft: number; status: string | null; isMember: boolean } | null>(null);
  const [accErr, setAccErr] = useState(false);
  const [accTry, setAccTry] = useState(0);
  useEffect(() => {
    if (!open || tab !== "conta" || acc) return;
    setAccErr(false);
    fetch("/api/access")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("falha"))))
      .then((d: { trial?: boolean; daysLeft?: number; status?: string | null; isMember?: boolean; entitlements?: { label?: string } }) =>
        setAcc({ label: d.entitlements?.label ?? "", trial: !!d.trial, daysLeft: d.daysLeft ?? 0, status: d.status ?? null, isMember: !!d.isMember }))
      .catch(() => setAccErr(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, tab, accTry]);

  if (!open) return null;
  const msg = (m: string) => (m ? <span className="lab" role="status" style={{ color: m.startsWith("Não") || m.startsWith("Envie") || m.startsWith("O logotipo") || m.startsWith("Escreva") ? "#e11d48" : "var(--acc)" }}>{m}</span> : null);

  return (
    <div className="ovl sh" style={{ cursor: "default", fontWeight: 400 }} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="md" role="dialog" aria-label="Configurações" style={{ minHeight: "min(520px,86vh)", textAlign: "left", fontSize: 13 }}>
        <div className="ms">
          <h4>Configurações</h4>
          {TABS.map((t) => (
            <div key={t.id} className={tab === t.id ? "on" : ""} role="button" tabIndex={0} onClick={() => setTab(t.id)} onKeyDown={(e) => { if (e.key === "Enter") setTab(t.id); }}>{t.label}</div>
          ))}
        </div>
        <div className="mb">
          <span className="x" onClick={onClose} role="button" aria-label="Fechar">×</span>

          {tab === "perfil" && (
            <div>
              <h4>Meu perfil</h4>
              <p>Como você aparece na saudação e no menu da conta.</p>
              <label className="fd" htmlFor="st-nome">Como quer ser chamado</label>
              <input id="st-nome" className="in" value={nome} maxLength={60} onChange={(e) => { setNome(e.target.value); setPMsg(""); }} onKeyDown={(e) => { if (e.key === "Enter") void saveNome(); }} />
              <label className="fd" htmlFor="st-email">E-mail de acesso</label>
              <input id="st-email" className="in" value={email} readOnly disabled style={{ opacity: 0.7 }} />
              <div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 14 }}>
                <button className="bd" disabled={pBusy} onClick={() => void saveNome()}>{pBusy ? "Salvando…" : "Salvar"}</button>
                {msg(pMsg)}
              </div>
            </div>
          )}

          {tab === "marca" && (
            <div>
              <h4>Marca da agência</h4>
              <p>Aparece no relatório enviado aos clientes e nos links compartilhados.</p>
              {bState === "loading" || bState === "idle" ? <div className="lab">Carregando a marca…</div> : bState === "error" ? (
                <div className="ini-empty"><b>Não foi possível carregar a marca</b><span className="ini-link" onClick={() => setBState("idle")}>Tentar de novo</span></div>
              ) : (
                <>
                  <span className="fd">Logotipo</span>
                  <div className="upl">
                    <span className="ph0 sq" style={brand.logo_url ? { background: `#fff url(${brand.logo_url}) center/contain no-repeat`, borderStyle: "solid" } : undefined}>{brand.logo_url ? "" : "logotipo"}</span>
                    <button className="bd" disabled={bBusy} onClick={() => fileRef.current?.click()}>{brand.logo_url ? "Trocar logotipo" : "Enviar logotipo"}</button>
                    <span className="lab">JPG, PNG ou WEBP, até 5 MB</span>
                    <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={onLogo} />
                  </div>
                  <label className="fd" htmlFor="st-bn">Nome da agência</label>
                  <input id="st-bn" className="in" value={brand.name} maxLength={80} placeholder="Sua Agência" onChange={(e) => setBrand({ ...brand, name: e.target.value })} />
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
                    <div>
                      <label className="fd" htmlFor="st-bc">Cor principal</label>
                      <div className="in" style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 10px" }}>
                        <input id="st-bc" type="color" value={brand.color} onChange={(e) => setBrand({ ...brand, color: e.target.value })} style={{ width: 24, height: 24, border: 0, padding: 0, background: "none", cursor: "pointer" }} />
                        <span>{brand.color.toUpperCase()}</span>
                      </div>
                    </div>
                    <div>
                      <label className="fd" htmlFor="st-bp">Telefone</label>
                      <input id="st-bp" className="in" value={brand.phone} maxLength={40} placeholder="(00) 0000-0000" onChange={(e) => setBrand({ ...brand, phone: e.target.value })} />
                    </div>
                    <div>
                      <label className="fd" htmlFor="st-bs">Site</label>
                      <input id="st-bs" className="in" value={brand.site} maxLength={200} placeholder="suaagencia.com.br" onChange={(e) => setBrand({ ...brand, site: e.target.value })} />
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 14 }}>
                    <button className="bd" disabled={bBusy} onClick={() => void saveBrand()}>{bBusy ? "Salvando…" : "Salvar marca"}</button>
                    {msg(bMsg)}
                  </div>
                </>
              )}
            </div>
          )}

          {tab === "notif" && (
            <div>
              <h4>Notificações</h4>
              <p>Escolha o que aparece no sino do topo. Estes avisos ficam só dentro do sistema; não há envio por e-mail.</p>
              {NOTIFS.map((n) => (
                <div className="tg" key={n.key}>
                  <span>{n.label}<small>{n.sub}</small></span>
                  <Switch label={n.label} on={notif.value[n.key]} onChange={(v) => void notif.set({ [n.key]: v } as Partial<NotifPrefs>)} />
                </div>
              ))}
            </div>
          )}

          {tab === "apar" && (
            <div>
              <h4>Aparência</h4>
              <p>Ajustes visuais do painel, guardados neste navegador.</p>
              <div className="tg"><span>Modo escuro</span><span className={`sw${prefs.dark ? "" : " off"}`} role="switch" aria-checked={prefs.dark} aria-label="Modo escuro" tabIndex={0} onClick={onToggleDark} /></div>
              <div className="tg"><span>Animação de entrada<small>Anima os cartões e os números ao abrir o Início</small></span><Switch label="Animação de entrada" on={intro && !prefs.rm} onChange={(v) => { if (v && prefs.rm) savePrefs({ rm: false }); saveIntro(v); }} /></div>
              <div className="tg"><span>Reduzir movimento<small>Desliga todas as animações e transições</small></span><Switch label="Reduzir movimento" on={prefs.rm} onChange={(v) => savePrefs({ rm: v })} /></div>
              <div className="tg"><span>Menu lateral aberto por padrão</span><Switch label="Menu lateral aberto por padrão" on={prefs.open} onChange={(v) => savePrefs({ open: v })} /></div>
              <label className="fd" htmlFor="st-glass">Efeito de vidro · {prefs.glass}%</label>
              <input id="st-glass" type="range" min={0} max={100} value={prefs.glass} onChange={(e) => savePrefs({ glass: Number(e.target.value) })} />
            </div>
          )}

          {tab === "integ" && (
            <div>
              <h4>Integrações</h4>
              <p>Contas ligadas ao seu painel.</p>
              <div className="tg">
                <span>Google Perfil da Empresa
                  <small>{home.google.connected ? `${home.google.email ? home.google.email + " · " : ""}${profiles.length} ${profiles.length === 1 ? "perfil sincronizado" : "perfis sincronizados"}` : "Conecte para publicar posts, responder avaliações e analisar perfis"}</small>
                </span>
                {home.google.connected ? (
                  <span style={{ display: "flex", gap: 8, alignItems: "center" }}><span className="cp">conectado</span><a className="bd" style={{ background: "var(--sub)", color: "var(--ink)" }} href="/api/google/connect">Reconectar</a></span>
                ) : (
                  <a className="bd" href="/api/google/connect">Conectar</a>
                )}
              </div>
              <div className="tg">
                <span>Google Agenda<small>Trazer reuniões e compromissos para o Início</small></span>
                <span className="cp w">disponível na próxima etapa</span>
              </div>
            </div>
          )}

          {tab === "conta" && (
            <div>
              <h4>Assinatura</h4>
              <p>Plano e cobrança.</p>
              {accErr ? (
                <div className="ini-empty"><b>Não foi possível carregar o plano</b><span className="ini-link" onClick={() => setAccTry((n) => n + 1)}>Tentar de novo</span></div>
              ) : !acc ? <div className="lab">Carregando o plano…</div> : (
                <div className="tg">
                  <span>{acc.label ? `Plano ${acc.label}` : "Seu plano"}
                    <small>{acc.status === "admin" ? "Conta de administração" : acc.trial ? `Teste grátis · ${acc.daysLeft} dia(s) restante(s)` : acc.isMember ? "Você usa o plano da conta da sua equipe" : "Assinatura ativa"}</small>
                  </span>
                  <Link className="bd" href="/assinar" onClick={onClose}>{acc.trial ? "Assinar agora" : "Gerenciar"}</Link>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
