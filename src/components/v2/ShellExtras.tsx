"use client";

import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useV2Records } from "@/lib/v2store";
import type { Task } from "@/lib/v2types";
import { Icon, Modal } from "./ui";
import { ActIcon } from "./inicio/bits";
import { EV_INTRO, EV_NEW_TASK, INTRO_KEY, NOTIF_DEF, addDays, parseDate, startOfDay, timeAgo, useHome, usePref, type NotifPrefs } from "./inicio/useHome";
import type { ActivityType } from "./inicio/types";
import ShellSettings, { type SettingsTab } from "./ShellSettings";
import "./inicio/inicio.css";

type Prefs = { open: boolean; dark: boolean; rm: boolean; glass: number };

const SEEN = "gmnpro.v2.notif.seen";
/** Outras telas podem abrir as configurações: `window.dispatchEvent(new CustomEvent("gmnpro:v2-open-settings", { detail: "marca" }))`. */
export const EV_SETTINGS = "gmnpro:v2-open-settings";

interface Note { id: string; type: ActivityType | "tarefa"; titulo: string; texto: string; detalhe?: string; at: string; tom: string; href: string }

const typing = (t: EventTarget | null) => {
  const el = t as HTMLElement | null;
  return !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable);
};

/**
 * Botões do topo à direita do seletor de perfil: sino de notificações e
 * engrenagem de ajustes rápidos (com a janela de configurações e os atalhos).
 */
export default function ShellExtras({
  gearOpen,
  setGearOpen,
  gearRef,
  prefs,
  savePrefs,
  onToggleDark,
  userName,
}: {
  gearOpen: boolean;
  setGearOpen: (f: (o: boolean) => boolean) => void;
  gearRef: RefObject<HTMLSpanElement | null>;
  prefs: Prefs;
  savePrefs: (p: Partial<Prefs>) => void;
  onToggleDark: (e: React.MouseEvent) => void;
  isAgency: boolean;
  userName: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { data: home } = useHome();
  const tasksQ = useV2Records<Task>("task");
  const notif = usePref<NotifPrefs>("notificacoes", NOTIF_DEF);

  // ── Sino ───────────────────────────────────────────────────────────────
  const [bell, setBell] = useState(false);
  const bellRef = useRef<HTMLSpanElement>(null);
  const [seen, setSeen] = useState("");
  const [now, setNow] = useState(0);
  useEffect(() => {
    setNow(Date.now());
    try { setSeen(localStorage.getItem(SEEN) ?? ""); } catch { /* ignora */ }
  }, []);
  useEffect(() => {
    if (!bell) return;
    setNow(Date.now());
    const h = (e: MouseEvent) => { if (bellRef.current && !bellRef.current.contains(e.target as Node)) setBell(false); };
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setBell(false); };
    document.addEventListener("mousedown", h);
    window.addEventListener("keydown", k);
    return () => { document.removeEventListener("mousedown", h); window.removeEventListener("keydown", k); };
  }, [bell]);

  const notes = useMemo<Note[]>(() => {
    if (!now) return [];
    const on = notif.value;
    const list: Note[] = home.activity.filter((a) => on[a.type]).map((a) => ({ id: a.id, type: a.type, titulo: a.titulo, texto: a.texto, detalhe: a.detalhe, at: a.at, tom: a.tom, href: a.href }));
    if (on.tarefas) {
      const today = startOfDay(new Date(now));
      for (const t of tasksQ.rows) {
        const d = parseDate(t.data.quando);
        if (t.data.feito || !d || startOfDay(d) >= today) continue;
        const dias = Math.round((today.getTime() - startOfDay(d).getTime()) / 86400000);
        // Conta como aviso a partir da virada do dia em que venceu.
        list.push({ id: `tk-${t.id}`, type: "tarefa", titulo: "Tarefa atrasada:", texto: t.data.titulo, detalhe: [`${dias}d de atraso`, t.data.cliente].filter(Boolean).join(" · "), at: addDays(startOfDay(d), 1).toISOString(), tom: "a", href: "/inicio" });
      }
    }
    return list.sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 8);
  }, [home.activity, tasksQ.rows, notif.value, now]);
  const seenAt = seen ? Date.parse(seen) : 0;
  const isNew = (n: Note) => Date.parse(n.at) > seenAt;
  const unread = notes.filter(isNew).length;
  function markRead() {
    const v = new Date().toISOString();
    setSeen(v);
    try { localStorage.setItem(SEEN, v); } catch { /* ignora */ }
  }

  // ── Configurações e atalhos ────────────────────────────────────────────
  const [setOpen, setSetOpen] = useState(false);
  const [setTab, setSetTab] = useState<SettingsTab>("perfil");
  const [kb, setKb] = useState(false);
  const closeGear = () => setGearOpen(() => false);
  useEffect(() => {
    const h = (e: Event) => {
      const t = (e as CustomEvent<SettingsTab | undefined>).detail;
      setSetTab(t ?? "perfil");
      setSetOpen(true);
    };
    window.addEventListener(EV_SETTINGS, h);
    return () => window.removeEventListener(EV_SETTINGS, h);
  }, []);

  function replayIntro() {
    closeGear();
    try { localStorage.setItem(INTRO_KEY, "1"); } catch { /* ignora */ }
    if (pathname === "/inicio") window.dispatchEvent(new Event(EV_INTRO));
    else router.push("/inicio");
  }

  // Atalhos do teclado (os mesmos listados na janela "Atalhos do teclado"; ⌘K é do ShellV2).
  const st = useRef({ prefs, pathname });
  st.current = { prefs, pathname };
  useEffect(() => {
    let prefix = "", at = 0;
    const h = (e: KeyboardEvent) => {
      const { prefs: p, pathname: path } = st.current;
      if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "d") { e.preventDefault(); savePrefs({ dark: !p.dark }); return; }
      if (e.metaKey || e.ctrlKey || e.altKey || typing(e.target)) return;
      if (document.querySelector(".v2 .ovl.sh")) return; // janela aberta: não navega por trás
      const key = e.key.toLowerCase();
      if (key === "[") { savePrefs({ open: !p.open }); return; }
      if (key === "?") { setKb(true); return; }
      const fresh = Date.now() - at < 1200;
      if (fresh && prefix === "g" && key === "i") { router.push("/inicio"); prefix = ""; return; }
      if (fresh && prefix === "n" && key === "p") { router.push("/agendamento"); prefix = ""; return; }
      if (fresh && prefix === "n" && key === "t") {
        if (path === "/inicio") window.dispatchEvent(new Event(EV_NEW_TASK)); else router.push("/inicio?tarefa=1");
        prefix = ""; return;
      }
      if (key === "g" || key === "n") { prefix = key; at = Date.now(); } else prefix = "";
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [router, savePrefs]);

  const mac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);
  const mod = mac ? "⌘" : "Ctrl";

  return (
    <>
      <span className={`ic${bell ? " act" : ""}`} ref={bellRef} title="Notificações" role="button" aria-label={unread > 0 ? `Notificações: ${unread} não lidas` : "Notificações"} tabIndex={0}
        onClick={() => { setBell((o) => !o); closeGear(); }} onKeyDown={(e) => { if (e.key === "Enter") setBell((o) => !o); }}>
        <svg viewBox="0 0 24 24"><path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7M10 20a2 2 0 0 0 4 0" /></svg>
        {unread > 0 && <i className="rd" />}
        <div className={`pop${bell ? " sh" : ""}`} style={{ width: 330, maxWidth: "86vw", maxHeight: "min(560px,78vh)", overflowY: "auto" }} onClick={(e) => e.stopPropagation()}>
          <h5>Notificações
            {unread > 0 && <span style={{ float: "right", fontWeight: 400, color: "var(--mut)", fontSize: 11, cursor: "pointer" }} role="button" tabIndex={0} onClick={markRead}>Marcar como lidas</span>}
          </h5>
          {notes.length === 0 ? (
            <div style={{ padding: "14px 8px 10px", textAlign: "center", color: "var(--mut)", fontSize: 12, lineHeight: 1.45, borderTop: "1px solid var(--line)" }}>
              <b style={{ display: "block", color: "var(--ink)", fontWeight: 500, fontSize: 13 }}>Nada novo por aqui</b>
              Posts publicados ou com erro, alterações no perfil, análises e tarefas atrasadas aparecem neste sino.
            </div>
          ) : (
            notes.map((n) => (
              <div className={`nt${isNew(n) ? " un" : ""}`} key={n.id} onClick={() => { setBell(false); router.push(n.href); }}>
                <span className={`ni${n.type === "post_err" || (n.tom === "a" && n.type === "nota") ? " r" : n.type === "protecao" || n.type === "tarefa" ? " y" : ""}`}><ActIcon type={n.type} tom={n.tom} /></span>
                <span><b>{n.titulo}</b> {n.texto}<small>{timeAgo(n.at, now)}{n.detalhe ? ` · ${n.detalhe}` : ""}</small></span>
              </div>
            ))
          )}
          <div className="pi" style={{ justifyContent: "center", color: "var(--acc)", fontSize: 12, marginTop: 4 }} onClick={() => { setBell(false); markRead(); router.push("/inicio#atividade"); }}>Ver todas</div>
          <div className="pi" style={{ justifyContent: "center", color: "var(--mut)", fontSize: 11.5 }} onClick={() => { setBell(false); setSetTab("notif"); setSetOpen(true); }}>Escolher o que aparece aqui</div>
        </div>
      </span>

      <span className={`ic${gearOpen ? " act" : ""}`} ref={gearRef} title="Configurações" onClick={() => { setGearOpen((o) => !o); setBell(false); }}>
        <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.8 1.2V21a2 2 0 1 1-4 0v-.1A1.7 1.7 0 0 0 7.2 19.4l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3.2 13.8H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 2.8-1.2V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.9H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></svg>
        <div className={`pop${gearOpen ? " sh" : ""}`} onClick={(e) => e.stopPropagation()}>
          <h5>Ajustes rápidos</h5>
          <div className="pi" onClick={() => { closeGear(); setSetTab("perfil"); setSetOpen(true); }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="3" /><circle cx="12" cy="12" r="8.5" /></svg>Todas as configurações
          </div>
          <div className="pi" onClick={replayIntro}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 12a8 8 0 1 0 2.5-5.8M4 4v5h5" /></svg>Repetir animação de entrada
          </div>
          <div className="pi" onClick={() => { closeGear(); setKb(true); }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="6" width="18" height="12" rx="2" /><path d="M7 10h.01M11 10h.01M15 10h.01M8 14h8" /></svg>Atalhos do teclado
          </div>
          <div className="pi" onClick={() => savePrefs({ rm: !prefs.rm })}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 4l1.8 4.2L18 10l-4.2 1.8L12 16l-1.8-4.2L6 10l4.2-1.8z" /></svg>Reduzir movimento
            <b style={{ marginLeft: "auto", fontSize: 10.5, color: "var(--acc)" }}>{prefs.rm ? "ligado" : ""}</b>
          </div>
          <hr />
          <div className="pi" onClick={onToggleDark}><Icon name="sun" size={15} />{prefs.dark ? "Modo claro" : "Modo escuro"}</div>
          <Link className="pi" href="/assinar" onClick={closeGear}><Icon name="card" size={15} />Assinatura</Link>
          <hr />
          <div style={{ padding: "4px 6px" }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Vidro</span>
              <span style={{ color: "var(--mut)", fontSize: 12 }}>{prefs.glass}%</span>
            </div>
            <input type="range" min={0} max={100} value={prefs.glass} aria-label="Efeito de vidro" onChange={(e) => savePrefs({ glass: Number(e.target.value) })} style={{ width: "100%" }} />
          </div>
        </div>
      </span>

      <ShellSettings open={setOpen} onClose={() => setSetOpen(false)} tab={setTab} setTab={setSetTab} prefs={prefs} savePrefs={savePrefs} onToggleDark={onToggleDark} userName={userName} />

      <Modal open={kb} onClose={() => setKb(false)} title="Atalhos do teclado" sub="Para andar pelo sistema sem o mouse.">
        <div className="tg"><span>Pesquisar</span><span><span className="kb">{mod}</span> <span className="kb">K</span></span></div>
        <div className="tg"><span>Ir para o Início</span><span><span className="kb">G</span> <span className="kb">I</span></span></div>
        <div className="tg"><span>Novo post</span><span><span className="kb">N</span> <span className="kb">P</span></span></div>
        <div className="tg"><span>Nova tarefa</span><span><span className="kb">N</span> <span className="kb">T</span></span></div>
        <div className="tg"><span>Abrir ou recolher o menu</span><span className="kb">[</span></div>
        <div className="tg"><span>Modo escuro</span><span><span className="kb">{mod}</span> <span className="kb">D</span></span></div>
        <div className="tg"><span>Ver estes atalhos</span><span className="kb">?</span></div>
      </Modal>
    </>
  );
}
