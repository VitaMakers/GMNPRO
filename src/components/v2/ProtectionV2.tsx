"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import { useActiveProfile } from "@/lib/profileStore";
import { useV2Records } from "@/lib/v2store";
import { PageHead } from "@/components/v2/ui";
import { ProfileChip } from "@/components/v2/ShellV2";

/**
 * Proteção do Perfil no visual novo (v2). Mesma API e mesmas ações do
 * `ProtectionTool` (/api/protecao: enable, disable, autoRevert, check, revert, accept).
 */
type Change = { at: string; reverted: boolean; manual?: boolean; fields: { key: string; label: string }[] };
type Item = {
  location_name: string;
  title: string | null;
  enabled: boolean;
  auto_revert: boolean;
  last_checked: string | null;
  protected: boolean;
  changes: Change[];
};

/** Registro de "aceitei esta alteração" (só o visual novo usa; kind `protecao_aceite`). */
type Accept = { location: string; at: string };

function relTime(iso: string): string {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return "";
  const min = Math.max(0, Math.round((Date.now() - t) / 60000));
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? "ontem" : `há ${d} dias`;
}

export default function ProtectionV2() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [busy, setBusy] = useState<string>("");
  const [msg, setMsg] = useState<string>("");
  const active = useActiveProfile();
  const accepts = useV2Records<Accept>("protecao_aceite");
  const [openRow, setOpenRow] = useState<string | null>(null);
  const [allBusy, setAllBusy] = useState("");
  const [showAll, setShowAll] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/protecao");
      const data = await res.json();
      setItems((data.items ?? []) as Item[]);
    } catch {
      setItems([]);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function act(location: string, action: string, value?: boolean) {
    setBusy(`${location}:${action}`);
    setMsg("");
    try {
      const res = await fetch("/api/protecao", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, location, value }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setMsg(data.detail ?? data.error ?? "Não foi possível concluir."); return; }
      if (action === "check") {
        setMsg(data.changes?.length ? `${data.changes.length} alteração(ões) ${data.reverted ? "revertida(s)" : "detectada(s)"}.` : "Nenhuma alteração detectada.");
      }
      if (action === "revert") setMsg(data.changes?.length ? "Perfil revertido ao estado protegido." : "Nada para reverter.");
      await load();
    } finally {
      setBusy("");
    }
  }

  const list = items ?? [];
  const acceptedAt = (loc: string) =>
    accepts.rows.filter((r) => r.data.location === loc).map((r) => r.data.at).sort().pop() ?? "";
  const isPending = (it: Item) => {
    const c = it.changes[0];
    return it.enabled && !!c && !c.reverted && acceptedAt(it.location_name) < c.at;
  };
  const protectedList = list.filter((i) => i.enabled);
  const pendingList = list.filter(isPending);
  const since = Date.now() - 30 * 86400000;
  const reverted30 = list.reduce((n, i) => n + i.changes.filter((c) => c.reverted && new Date(c.at).getTime() >= since).length, 0);
  const lastChecked = protectedList.map((i) => i.last_checked ?? "").sort().pop() ?? "";
  const feed = list
    .flatMap((it) => it.changes.map((c, idx) => ({ it, c, idx })))
    .sort((a, b) => (a.c.at < b.c.at ? 1 : -1));
  const shown = showAll ? feed : feed.slice(0, 8);
  const expanded = openRow ?? (list.some((i) => i.location_name === active) ? active : null);
  const anyBusy = busy !== "" || allBusy !== "";

  const acceptV2 = async (location: string) => {
    setBusy(`${location}:accept`);
    setMsg("");
    try {
      const res = await fetch("/api/protecao", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "accept", location }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setMsg(data.detail ?? data.error ?? "Não foi possível concluir."); return; }
      await accepts.create({ location, at: new Date().toISOString() });
      setMsg("Estado atual aceito: ele passa a ser o padrão protegido deste perfil.");
      await load();
    } catch {
      setMsg("Falha de conexão.");
    } finally {
      setBusy("");
    }
  };

  const checkAll = async () => {
    const targets = list.filter((i) => i.enabled && i.protected);
    if (targets.length === 0) { setMsg("Nenhum perfil protegido para verificar. Ligue “Proteger” em um perfil."); return; }
    setMsg("");
    let found = 0, rev = 0, failed = 0;
    for (let i = 0; i < targets.length; i++) {
      setAllBusy(`Verificando ${i + 1} de ${targets.length}…`);
      try {
        const res = await fetch("/api/protecao", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "check", location: targets[i].location_name }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) failed++;
        else if (data.changes?.length) { if (data.reverted) rev += data.changes.length; else found += data.changes.length; }
      } catch {
        failed++;
      }
    }
    setAllBusy("");
    const parts = [
      found || rev ? `${found + rev} alteração(ões) encontrada(s)${rev ? `, ${rev} revertida(s)` : ""}` : "Nenhuma alteração detectada",
      `${targets.length - failed} de ${targets.length} perfis verificados`,
    ];
    if (failed) parts.push(`${failed} não responderam (tente de novo)`);
    setMsg(parts.join(" · ") + ".");
    await load();
  };

  const sw = (on: boolean, disabled: boolean, onClick: () => void, label: string) => (
    <span
      className={`sw${on ? "" : " off"}`}
      role="switch"
      aria-checked={on}
      aria-label={label}
      tabIndex={disabled ? -1 : 0}
      style={disabled ? { opacity: 0.45, cursor: "default" } : undefined}
      onClick={disabled ? undefined : onClick}
      onKeyDown={(e) => { if (!disabled && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); onClick(); } }}
    />
  );
  const mini = { padding: "6px 12px", fontSize: 11, cursor: "pointer" } as const;

  return (
    <div>
      <PageHead title="Proteção do Perfil" titleExtra={<ProfileChip />} sub="Vigia o perfil no Google todos os dias e desfaz alterações que não foram suas">
        <button type="button" className="btn" onClick={checkAll} disabled={anyBusy || items === null} style={{ cursor: "pointer", opacity: anyBusy ? 0.6 : 1 }}>
          {allBusy || "Verificar agora"}
        </button>
      </PageHead>

      <div className="g row" style={{ gridTemplateColumns: "1.1fr 1fr", gap: 22, alignItems: "center" }}>
        <div>
          <h3 style={{ fontSize: 18 }}>Para que serve</h3>
          <p style={{ fontSize: 13, lineHeight: 1.6, marginTop: 8 }}>
            No Google, qualquer pessoa pode sugerir mudanças no seu perfil, e muitas entram sem você aprovar: um telefone trocado, um horário errado,
            uma categoria diferente. Outros administradores também podem editar sem avisar. Cada alteração dessas pode custar ligações e clientes até
            alguém perceber.
          </p>
          <p style={{ fontSize: 13, lineHeight: 1.6, marginTop: 8 }}>
            A Proteção guarda o estado correto do perfil, confere todos os dias se algo mudou e desfaz o que não foi você.
          </p>
        </div>
        <div>
          {[
            ["Você ativa e o sistema guarda o perfil como está hoje", "Nome, categorias, endereço, telefone, site, horário e descrição."],
            ["Todo dia ele compara o perfil no Google com o que foi guardado", "Se algo mudou, a alteração aparece aqui e você recebe um aviso."],
            ["Você decide: reverter ou aceitar", "Com “Reverter sozinho” ligado, o sistema volta ao estado correto na hora. Se a mudança foi sua, aceite e ela vira o novo padrão."],
          ].map(([t, d], i) => (
            <div key={t} className="tk" style={{ gridTemplateColumns: "28px 1fr", ...(i === 0 ? { border: 0, padding: "6px 0" } : { padding: "8px 0" }) }}>
              <span className="te a">{i + 1}</span>
              <span>{t}<small>{d}</small></span>
            </div>
          ))}
        </div>
      </div>

      {items === null ? (
        <div className="g"><p className="lab" style={{ fontSize: 12 }}>Carregando…</p></div>
      ) : list.length === 0 ? (
        <div className="g" style={{ textAlign: "center", padding: 32 }}>
          <h3>Nenhum perfil conectado</h3>
          <p className="lab" style={{ fontSize: 12, marginTop: 6 }}>Conecte um perfil do Google para ativar a proteção.</p>
          <a className="btn a" href="/agendamento" style={{ marginTop: 14 }}>Conectar o Google</a>
        </div>
      ) : (
        <>
          <div className="hero" style={{ padding: "18px 24px", gap: 16, flexWrap: "wrap" }}>
            <div>
              <span className="pillw">
                {lastChecked ? `Última verificação: ${new Date(lastChecked).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}` : "Ainda sem verificação"}
              </span>
              <h2>
                {protectedList.length === 0
                  ? "Nenhum perfil protegido ainda"
                  : `${protectedList.length} ${protectedList.length === 1 ? "perfil protegido" : "perfis protegidos"}, ${
                      pendingList.length === 0 ? "nenhuma alteração pendente" : pendingList.length === 1 ? "1 alteração aguardando você" : `${pendingList.length} alterações aguardando você`
                    }`}
              </h2>
              <p>
                {protectedList.length === 0
                  ? "Ligue “Proteger” nos perfis abaixo para o sistema guardar o estado correto de cada um."
                  : reverted30 === 0
                    ? "Nenhuma alteração revertida nos últimos 30 dias."
                    : `${reverted30} ${reverted30 === 1 ? "alteração revertida" : "alterações revertidas"} nos últimos 30 dias.`}
              </p>
            </div>
            <div className="hs" style={{ margin: 0 }}>
              <div><b>{protectedList.length}</b><span>{protectedList.length === 1 ? "protegido" : "protegidos"}</span></div>
              <div><b>{pendingList.length}</b><span>{pendingList.length === 1 ? "pendente" : "pendentes"}</span></div>
              <div><b>{reverted30}</b><span>{reverted30 === 1 ? "revertida" : "revertidas"}</span></div>
            </div>
          </div>

          {msg && <div className="g" style={{ marginBottom: 14, padding: "11px 16px", fontSize: 12.5, color: "var(--acc)" }}>{msg}</div>}

          <div className="row c21" style={{ alignItems: "start" }}>
            <div className="g">
              <h3>Alterações detectadas</h3>
              {feed.length === 0 ? (
                <p className="lab" style={{ fontSize: 12, marginTop: 10, lineHeight: 1.5 }}>
                  {protectedList.length === 0
                    ? "Quando a proteção estiver ligada, as alterações feitas no perfil aparecem aqui."
                    : "Nenhuma alteração não autorizada detectada até agora."}
                </p>
              ) : (
                <div style={{ marginTop: 6 }}>
                  {shown.map(({ it, c, idx }) => {
                    const pending = idx === 0 && isPending(it);
                    const accepted = !c.reverted && !pending && acceptedAt(it.location_name) >= c.at;
                    const b = (a: string) => busy === `${it.location_name}:${a}`;
                    return (
                      <div key={`${it.location_name}:${c.at}:${idx}`} className="cli" style={{ gridTemplateColumns: "20px 1fr auto" }}>
                        <span className={`dot${pending ? " w" : ""}`}>{pending ? "!" : "✓"}</span>
                        <span>
                          <b style={{ fontWeight: 600 }}>{it.title ?? "Perfil"}</b> · {c.fields.map((f) => f.label).join(", ") || "Perfil"}
                          <small>
                            {c.reverted
                              ? c.manual ? "Revertido por você" : "Revertido automaticamente"
                              : pending ? "Alteração detectada, aguardando você" : accepted ? "Aceito por você" : "Alteração detectada"}
                            {" · "}
                            <span title={new Date(c.at).toLocaleString("pt-BR")}>{relTime(c.at)}</span>
                          </small>
                        </span>
                        {pending ? (
                          <span style={{ display: "flex", gap: 6 }}>
                            <button type="button" className="btn a" disabled={anyBusy} onClick={() => act(it.location_name, "revert")} style={{ cursor: "pointer", opacity: anyBusy ? 0.6 : 1 }}>
                              {b("revert") ? "Revertendo…" : "Reverter"}
                            </button>
                            <button type="button" className="btn l" disabled={anyBusy} onClick={() => acceptV2(it.location_name)} style={{ cursor: "pointer", opacity: anyBusy ? 0.6 : 1 }}>
                              {b("accept") ? "Aceitando…" : "Aceitar"}
                            </button>
                          </span>
                        ) : (
                          <span className={`tag${c.reverted ? "" : " n"}`}>{c.reverted ? "revertido" : accepted ? "aceito" : "detectado"}</span>
                        )}
                      </div>
                    );
                  })}
                  {feed.length > 8 && (
                    <div style={{ marginTop: 10 }}>
                      <button type="button" className="btn l" onClick={() => setShowAll((v) => !v)} style={mini}>
                        {showAll ? "Mostrar menos" : `Ver histórico completo (${feed.length})`}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="g">
              <h3>Perfis</h3>
              <table style={{ marginTop: 6 }}>
                <thead>
                  <tr><th>Perfil</th><th>Proteger</th><th>Reverter sozinho</th></tr>
                </thead>
                <tbody>
                  {list.map((it) => {
                    const b = (a: string) => busy === `${it.location_name}:${a}`;
                    const open = expanded === it.location_name;
                    return (
                      <Fragment key={it.location_name}>
                        <tr>
                          <td
                            style={{ cursor: "pointer", fontWeight: it.location_name === active ? 600 : undefined }}
                            onClick={() => setOpenRow(open ? "" : it.location_name)}
                            title="Ver detalhes e ações deste perfil"
                          >
                            {it.title ?? "Perfil"} <span className="lab" style={{ fontSize: 10 }}>{open ? "▴" : "▾"}</span>
                          </td>
                          <td>{sw(it.enabled, b("enable") || b("disable"), () => act(it.location_name, it.enabled ? "disable" : "enable"), `Proteger ${it.title ?? "perfil"}`)}</td>
                          <td>{sw(it.enabled && it.auto_revert, !it.enabled || b("autoRevert"), () => act(it.location_name, "autoRevert", !it.auto_revert), `Reverter sozinho ${it.title ?? "perfil"}`)}</td>
                        </tr>
                        {open && (
                          <tr>
                            <td colSpan={3} style={{ borderTop: 0, paddingTop: 0 }}>
                              <div className="s">
                                <span>
                                  {it.enabled
                                    ? it.last_checked
                                      ? `Última verificação: ${new Date(it.last_checked).toLocaleString("pt-BR")}`
                                      : "Proteção ativa"
                                    : "Proteção desligada. Ligue “Proteger” para guardar o estado atual do perfil."}
                                </span>
                                {it.enabled && (
                                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
                                    <button type="button" className="btn l" disabled={anyBusy} onClick={() => act(it.location_name, "check")} style={mini}>
                                      {b("check") ? "Verificando…" : "Verificar agora"}
                                    </button>
                                    <button type="button" className="btn l" disabled={anyBusy} onClick={() => act(it.location_name, "revert")} style={mini}>
                                      {b("revert") ? "Revertendo…" : "Reverter agora"}
                                    </button>
                                    <button type="button" className="btn l" disabled={anyBusy} onClick={() => acceptV2(it.location_name)} style={mini}>
                                      {b("accept") ? "Aceitando…" : "Aceitar estado atual"}
                                    </button>
                                  </div>
                                )}
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
              <p className="lab" style={{ marginTop: 10 }}>Campos vigiados: nome, telefone, site, endereço, horário, categorias e descrição.</p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
