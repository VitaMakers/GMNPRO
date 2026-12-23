"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useActiveProfile, setActiveProfile } from "@/lib/profileStore";
import { Icon, Logo, initialsOf } from "./ui";
import { useProfilesV2 } from "./profiles";
import ShellExtras from "./ShellExtras";

/**
 * Estrutura do visual novo (v2): fundo, menu lateral em trilho, topo com
 * saudação, busca, perfil selecionado, notificações e ajustes.
 * Só é renderizado para quem `isUiV2()` libera (hoje: conta de teste).
 */

type NavItem = { href: string; label: string; icon: string; agency?: boolean; admin?: boolean; affiliate?: boolean };
const NAV: { group: string; items: NavItem[] }[] = [
  { group: "Geral", items: [
    { href: "/inicio", label: "Início", icon: "home" },
    { href: "/desempenho", label: "Desempenho", icon: "chart" },
    { href: "/pipeline", label: "Pipeline", icon: "kanban" },
    { href: "/estatisticas", label: "Estatísticas", icon: "bars" },
  ] },
  { group: "Perfil", items: [
    { href: "/avaliacoes", label: "Avaliações", icon: "star" },
    { href: "/checklist", label: "Análise Completa", icon: "check" },
    { href: "/protecao", label: "Proteção", icon: "shield" },
    { href: "/pesquisar-categoria", label: "Categorias", icon: "tag" },
  ] },
  { group: "Conteúdo", items: [
    { href: "/agendamento", label: "Agendamentos", icon: "cal" },
    { href: "/geotag", label: "Geotag", icon: "pin" },
  ] },
  { group: "Agência", items: [
    { href: "/ranking", label: "Análise de Ranking", icon: "grid", agency: true },
    { href: "/prospeccao", label: "Prospecção", icon: "target", agency: true },
    { href: "/auditoria", label: "Pré-análise", icon: "scan" },
    { href: "/propostas", label: "Propostas", icon: "doc" },
    { href: "/relatorio", label: "Relatório", icon: "mail" },
    { href: "/locais", label: "Gestão de Locais", icon: "store", agency: true },
    { href: "/equipe", label: "Equipe", icon: "team", agency: true },
  ] },
  { group: "Conta", items: [
    { href: "/solucoes", label: "Soluções de parceiro", icon: "box" },
    { href: "/afiliado", label: "Indicação", icon: "gift", affiliate: true },
    { href: "/assinar", label: "Assinatura", icon: "card" },
    { href: "/financeiro", label: "Financeiro", icon: "coin" },
    { href: "/suporte", label: "Suporte", icon: "help" },
  ] },
  { group: "Administração", items: [{ href: "/admin", label: "Admin", icon: "crown", admin: true }] },
];

/** Páginas em que o seletor de perfil do topo faz sentido (as demais são da conta toda). */
const PROFILE_PAGES = ["/desempenho", "/avaliacoes", "/agendamento", "/checklist", "/protecao", "/geotag", "/cards", "/pesquisar-categoria", "/ranking", "/relatorio", "/estatisticas"];

const PREF = "gmnpro.v2.prefs";
type Prefs = { open: boolean; dark: boolean; rm: boolean; glass: number };
const DEF: Prefs = { open: false, dark: false, rm: false, glass: 100 };

function useOutside(ref: React.RefObject<HTMLElement | null>, on: boolean, close: () => void) {
  useEffect(() => {
    if (!on) return;
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) close(); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [ref, on, close]);
}

export default function ShellV2({
  isAgency,
  isAdmin,
  trial,
  userName,
  children,
}: {
  isAgency: boolean;
  isAdmin: boolean;
  trial: { daysLeft: number } | null;
  userName: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [prefs, setPrefs] = useState<Prefs>(DEF);
  const [ready, setReady] = useState(false);
  const [isAffiliate, setIsAffiliate] = useState(false);
  const [now, setNow] = useState<Date | null>(null);
  // Tooltip do menu recolhido (posicionado por JS, fora da área que rola).
  const [tip, setTip] = useState<{ label: string; x: number; y: number } | null>(null);

  // Preferências visuais (ficam só neste navegador).
  useEffect(() => {
    try {
      const raw = localStorage.getItem(PREF);
      if (raw) setPrefs({ ...DEF, ...(JSON.parse(raw) as Partial<Prefs>) });
    } catch { /* ignora */ }
    // Marca este navegador como "visual novo" para o esqueleto de carregamento
    // (loading.tsx / AppLoading) mostrar a barra lateral no lugar ao trocar de aba.
    try { document.cookie = "gmn_v2=1; path=/; max-age=2592000; samesite=lax"; } catch { /* ignora */ }
    setReady(true);
    setNow(new Date());
  }, []);
  const save = useCallback((p: Partial<Prefs>) => {
    setPrefs((old) => {
      const n = { ...old, ...p };
      try { localStorage.setItem(PREF, JSON.stringify(n)); } catch { /* ignora */ }
      return n;
    });
  }, []);

  // Aba "Indicação": só para quem tem código de afiliado (ou admin).
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const sb = createClient();
        const { data: { user } } = await sb.auth.getUser();
        if (!user) return;
        const { data } = await sb.from("affiliates").select("code").eq("user_id", user.id).eq("active", true).maybeSingle();
        if (alive && data) setIsAffiliate(true);
      } catch { /* sem afiliado */ }
    })();
    return () => { alive = false; };
  }, []);

  const groups = useMemo(
    () =>
      NAV.map((g) => ({
        ...g,
        items: g.items.filter((i) => (!i.agency || isAgency) && (!i.admin || isAdmin) && (!i.affiliate || isAffiliate || isAdmin)),
      })).filter((g) => g.items.length > 0),
    [isAgency, isAdmin, isAffiliate],
  );
  const flat = useMemo(() => groups.flatMap((g) => g.items), [groups]);

  // Perfil selecionado (o mesmo usado pelo resto do sistema).
  const { profiles } = useProfilesV2();
  const active = useActiveProfile();
  const cur = profiles.find((p) => p.location_name === active) ?? profiles[0] ?? null;
  const [gpOpen, setGpOpen] = useState(false);
  const [gq, setGq] = useState("");
  const gpRef = useRef<HTMLSpanElement>(null);
  useOutside(gpRef, gpOpen, () => setGpOpen(false));
  useEffect(() => {
    const h = () => { setGpOpen(true); window.scrollTo({ top: 0, behavior: "smooth" }); };
    window.addEventListener("gmnpro:v2-open-profile", h);
    return () => window.removeEventListener("gmnpro:v2-open-profile", h);
  }, []);

  // Busca (⌘K): páginas e perfis.
  const [q, setQ] = useState("");
  const [qOpen, setQOpen] = useState(false);
  const qRef = useRef<HTMLInputElement>(null);
  const qBox = useRef<HTMLLabelElement>(null);
  useOutside(qBox, qOpen, () => setQOpen(false));
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); qRef.current?.focus(); setQOpen(true); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);
  const ql = q.trim().toLowerCase();
  const hitPages = ql ? flat.filter((i) => i.label.toLowerCase().includes(ql)).slice(0, 6) : flat.slice(0, 6);
  const hitProfiles = ql ? profiles.filter((p) => (p.title ?? "").toLowerCase().includes(ql)).slice(0, 6) : [];

  // Menus do topo.
  const [gear, setGear] = useState(false);
  const gearRef = useRef<HTMLSpanElement>(null);
  useOutside(gearRef, gear, () => setGear(false));
  const [me, setMe] = useState(false);
  const meRef = useRef<HTMLSpanElement>(null);
  useOutside(meRef, me, () => setMe(false));

  async function sair() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  }

  const rootRef = useRef<HTMLDivElement>(null);
  function toggleDark(e: React.MouseEvent) {
    const toDark = !prefs.dark;
    const root = rootRef.current;
    if (prefs.rm || !root) { save({ dark: toDark }); return; }
    // Transição em círculo a partir do botão (igual à prévia).
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const v = document.createElement("div");
    v.className = "thv";
    v.style.setProperty("--x", `${r.left + r.width / 2}px`);
    v.style.setProperty("--y", `${r.top + r.height / 2}px`);
    v.style.background = toDark ? "rgba(14,20,28,.55)" : "rgba(240,244,246,.6)";
    root.appendChild(v);
    requestAnimationFrame(() => v.classList.add("in"));
    setTimeout(() => { save({ dark: toDark }); v.classList.add("out"); }, 430);
    setTimeout(() => v.remove(), 1050);
  }

  const greeting = now ? (now.getHours() < 12 ? "Bom dia" : now.getHours() < 18 ? "Boa tarde" : "Boa noite") : "Olá";
  const dateLabel = now
    ? now.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" }).replace(/^./, (c) => c.toUpperCase())
    : " ";
  const firstName = userName.trim();
  const showProfile = PROFILE_PAGES.some((p) => pathname === p || pathname.startsWith(p + "/")) && profiles.length > 0;

  return (
    <div
      ref={rootRef}
      className={`v2${prefs.dark ? " dk" : ""}${prefs.rm ? " rm" : ""}`}
      style={{ ["--glass" as string]: String(prefs.glass / 100), visibility: ready ? "visible" : "hidden" }}
    >
      <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
        <defs>
          <linearGradient id="gg"><stop offset="0" stopColor="#14a394" /><stop offset="1" stopColor="#0b5d57" /></linearGradient>
        </defs>
      </svg>
      <div className="bgx" />
      <div className="shell">
        <nav className={`rail${prefs.open ? " open" : ""}${isAdmin ? " big" : ""}`} aria-label="Menu principal">
          <div
            className="rlogo"
            title={prefs.open ? "Recolher menu" : "Abrir menu"}
            onClick={() => save({ open: !prefs.open })}
            role="button"
            aria-label={prefs.open ? "Recolher menu" : "Abrir menu"}
            onMouseEnter={(e) => {
              if (prefs.open) return;
              const r = e.currentTarget.getBoundingClientRect();
              setTip({ label: "Abrir menu", x: r.right + 10, y: r.top + r.height / 2 });
            }}
            onMouseLeave={() => setTip(null)}
          >
            <svg viewBox="0 0 24 24"><path d="M12 21s7-6.2 7-11a7 7 0 0 0-14 0c0 4.8 7 11 7 11z" /><circle cx="12" cy="10" r="2.5" /></svg>
          </div>
          <span className="nub" title="Abrir ou recolher o menu" onClick={() => save({ open: !prefs.open })} />
          <div className="rscroll">
            {groups.map((g, gi) => (
              <div key={g.group} style={{ display: "contents" }}>
                {gi > 0 && <div className="rsep" />}
                <div className="rgl">{g.group}</div>
                {g.items.map((i) => {
                  const on = pathname === i.href || pathname.startsWith(i.href + "/");
                  return (
                    <Link
                      key={i.href}
                      href={i.href}
                      className={`nv${on ? " on" : ""}`}
                      aria-label={i.label}
                      aria-current={on ? "page" : undefined}
                      onMouseEnter={(e) => {
                        if (prefs.open) return;
                        const r = e.currentTarget.getBoundingClientRect();
                        setTip({ label: i.label, x: r.right + 10, y: r.top + r.height / 2 });
                      }}
                      onMouseLeave={() => setTip(null)}
                    >
                      <Icon name={i.icon} size={14} />
                      <span>{i.label}</span>
                    </Link>
                  );
                })}
              </div>
            ))}
          </div>
          <div className="rsep" />
          <button className="nv" data-t="Pesquisar" onClick={() => { qRef.current?.focus(); setQOpen(true); }}>
            <Icon name="search" size={14} /><span>Pesquisar</span>
          </button>
          <button className="nv" data-t="Modo claro ou escuro" onClick={toggleDark}>
            <Icon name="sun" size={14} /><span>{prefs.dark ? "Modo claro" : "Modo escuro"}</span>
          </button>
          <button className="nv" data-t="Sair" onClick={sair}>
            <Icon name="out" size={14} /><span>Sair</span>
          </button>
        </nav>

        <div className="main">
          {trial && pathname !== "/assinar" && (
            <div className="v2-banner">
              Teste grátis: {trial.daysLeft} dia(s) restante(s). <Link href="/assinar">Assinar agora</Link>
            </div>
          )}
          <div className="top">
            <div>
              <small>{dateLabel}</small>
              <h1>{greeting}{firstName ? `, ${firstName}` : ""}</h1>
            </div>
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", justifyContent: "flex-end" }}>
              <label className="search" ref={qBox} style={{ position: "relative" }}>
                <Icon name="search" size={14} />
                <input
                  ref={qRef}
                  value={q}
                  onChange={(e) => { setQ(e.target.value); setQOpen(true); }}
                  onFocus={() => setQOpen(true)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") { setQOpen(false); qRef.current?.blur(); }
                    if (e.key === "Enter") {
                      if (hitPages[0]) { router.push(hitPages[0].href); setQOpen(false); setQ(""); }
                      else if (hitProfiles[0]) { setActiveProfile(hitProfiles[0].location_name); setQOpen(false); setQ(""); }
                    }
                  }}
                  placeholder="Pesquise perfis, clientes, páginas…"
                  style={{ border: 0, background: "none", outline: 0, font: "inherit", color: "inherit", flex: 1, minWidth: 0 }}
                />
                <span className="kbd">⌘K</span>
                <div className={`pop${qOpen ? " sh" : ""}`} style={{ left: 0, right: "auto", width: "100%", minWidth: 260 }}>
                  <h5>Páginas</h5>
                  {hitPages.length === 0 && <div className="pi" style={{ cursor: "default", color: "var(--mut)" }}>Nenhuma página encontrada</div>}
                  {hitPages.map((i) => (
                    <div key={i.href} className="pi" onMouseDown={(e) => { e.preventDefault(); router.push(i.href); setQOpen(false); setQ(""); }}>
                      <Icon name={i.icon} size={15} />{i.label}
                    </div>
                  ))}
                  {hitProfiles.length > 0 && <h5 style={{ marginTop: 10 }}>Perfis</h5>}
                  {hitProfiles.map((p) => (
                    <div key={p.location_name} className="pi" onMouseDown={(e) => { e.preventDefault(); setActiveProfile(p.location_name); setQOpen(false); setQ(""); }}>
                      <Logo title={p.title} photoUrl={p.photoUrl} />{p.title ?? p.location_name}
                    </div>
                  ))}
                </div>
              </label>

              {showProfile && cur && (
                <span className="dd" ref={gpRef} title="Perfil selecionado" style={{ padding: "5px 12px 5px 6px", border: "1.5px solid rgba(255,255,255,.5)" }} onClick={() => setGpOpen((o) => !o)}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 7, fontWeight: 500 }}>
                    <Logo title={cur.title} photoUrl={cur.photoUrl} size={22} />
                    <span style={{ maxWidth: 150, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{cur.title ?? cur.location_name}</span>
                  </span>
                  <svg className="chv" viewBox="0 0 12 12"><path d="M2.5 4.5L6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
                  <div className={`pop${gpOpen ? " sh" : ""}`} style={{ width: 250 }} onClick={(e) => e.stopPropagation()}>
                    <h5>Perfil selecionado</h5>
                    <input value={gq} onChange={(e) => setGq(e.target.value)} placeholder="Buscar perfil…" />
                    <div style={{ maxHeight: 260, overflow: "auto" }}>
                      {profiles
                        .filter((p) => (p.title ?? "").toLowerCase().includes(gq.toLowerCase()))
                        .map((p) => (
                          <div key={p.location_name} className="pi" onClick={() => { setActiveProfile(p.location_name); setGpOpen(false); setGq(""); }}>
                            <Logo title={p.title} photoUrl={p.photoUrl} />
                            <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.title ?? p.location_name}</span>
                            {p.location_name === cur.location_name && <span style={{ marginLeft: "auto", color: "var(--acc)" }}>✓</span>}
                          </div>
                        ))}
                    </div>
                  </div>
                </span>
              )}

              <ShellExtras
                gearOpen={gear}
                setGearOpen={setGear}
                gearRef={gearRef}
                prefs={prefs}
                savePrefs={save}
                onToggleDark={toggleDark}
                isAgency={isAgency}
                userName={userName}
              />

              <span className="me" ref={meRef} style={{ position: "relative", cursor: "pointer" }} onClick={() => setMe((o) => !o)} title={userName}>
                {initialsOf(userName)}
                <div className={`pop${me ? " sh" : ""}`} style={{ fontWeight: 400 }} onClick={(e) => e.stopPropagation()}>
                  <h5>{userName || "Minha conta"}</h5>
                  <Link className="pi" href="/assinar" onClick={() => setMe(false)}><Icon name="card" size={15} />Assinatura</Link>
                  <Link className="pi" href="/suporte" onClick={() => setMe(false)}><Icon name="help" size={15} />Suporte</Link>
                  <div className="pi" onClick={sair}><Icon name="out" size={15} />Sair</div>
                </div>
              </span>
            </div>
          </div>

          {children}
        </div>
      </div>
      {tip && !prefs.open && (
        <div className="railtip" style={{ top: tip.y, left: tip.x }} aria-hidden="true">{tip.label}</div>
      )}
    </div>
  );
}

/** Chip ao lado do título da página que mostra o perfil selecionado e abre o seletor do topo. */
export function ProfileChip() {
  const { profiles } = useProfilesV2();
  const active = useActiveProfile();
  const cur = profiles.find((p) => p.location_name === active) ?? profiles[0];
  if (!cur) return null;
  return (
    <span className="gpc" title="Perfil selecionado. Clique para trocar" onClick={() => window.dispatchEvent(new Event("gmnpro:v2-open-profile"))}>
      <Logo title={cur.title} photoUrl={cur.photoUrl} size={22} />
      <span>{cur.title ?? cur.location_name}</span> ⌄
    </span>
  );
}
