"use client";

import { useEffect, useState } from "react";
import { PageHead, initialsOf } from "@/components/v2/ui";
import "@/components/v2/agency.css";

type Member = { member_email: string; member_id: string | null; role: string; created_at: string };

export default function TeamTool({ v2, ownerName }: { v2?: boolean; ownerName?: string } = {}) {
  const [members, setMembers] = useState<Member[]>([]);
  const [used, setUsed] = useState(1);
  const [seats, setSeats] = useState(1);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ t: "ok" | "err"; m: string } | null>(null);

  async function load() {
    const res = await fetch("/api/team");
    const d = await res.json();
    if (res.ok) { setMembers(d.members ?? []); setUsed(d.used ?? 1); setSeats(d.seats ?? 1); }
  }
  useEffect(() => { load(); }, []);

  async function add() {
    setBusy(true); setMsg(null);
    const res = await fetch("/api/team", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: email.trim() }) });
    const d = await res.json();
    setBusy(false);
    if (!res.ok) { setMsg({ t: "err", m: d.detail ?? d.error ?? "Erro" }); return; }
    setEmail(""); setMsg({ t: "ok", m: "Usuário convidado. Ele entra com esse e-mail e já acessa seus perfis." });
    load();
  }
  async function remove(e: string) {
    await fetch("/api/team", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: e }) });
    load();
  }
  async function buySeat() {
    setBusy(true);
    const res = await fetch("/api/team/seat", { method: "POST" });
    const d = await res.json();
    setBusy(false);
    if (d.url) window.location.href = d.url; else setMsg({ t: "err", m: d.error ?? "Erro ao iniciar compra." });
  }

  const full = used >= seats;
  if (v2) {
    const pct = seats > 0 ? Math.min(100, Math.round((used / seats) * 100)) : 100;
    const total = members.length + 1;
    const dt = (s: string) => { const d = new Date(s); return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("pt-BR"); };
    return (
      <div className="agx">
        <PageHead title="Equipe" sub="Convide usuários para acessar os perfis da sua agência. Eles entram com o próprio login e herdam o seu plano." />

        <div className="row" style={{ gridTemplateColumns: "1fr 1.4fr", alignItems: "stretch" }}>
          <div className="g dkc" style={{ marginBottom: 0 }}>
            <span style={{ fontSize: 11, opacity: 0.75 }}>Usuários do plano</span>
            <div style={{ fontSize: 40, fontWeight: 300, marginTop: 6 }}>{used} <span style={{ fontSize: 14, opacity: 0.7 }}>de {seats} em uso</span></div>
            <div className="br" style={{ height: 7, margin: "10px 0 14px" }}>
              <i style={{ width: `${pct}%`, background: "#14a394" }} />
              {pct < 100 && <i style={{ flex: 1, background: "rgba(255,255,255,.14)" }} />}
            </div>
            <div style={{ fontSize: 11.5, color: full ? "#fbbf24" : "rgba(255,255,255,.7)", lineHeight: 1.45, marginBottom: 12 }}>
              {full
                ? "Você atingiu o limite de usuários do plano. Compre um usuário extra para adicionar mais."
                : `${seats - used} ${seats - used === 1 ? "vaga livre" : "vagas livres"} para convidar. Precisa de mais? Compre usuários extras.`}
            </div>
            <button type="button" className="bw" style={{ marginTop: "auto", alignSelf: "flex-start", border: 0, fontFamily: "inherit", opacity: busy ? 0.6 : 1 }} onClick={buySeat} disabled={busy}>Comprar usuário extra (R$ 48,50/mês)</button>
          </div>

          <div className="g" style={{ marginBottom: 0 }}>
            <h3>Convidar usuário</h3>
            <div className="lab" style={{ fontSize: 11.5, marginTop: 3 }}>A pessoa entra com esse e-mail e já acessa os seus perfis.</div>
            <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
              <input className="in" style={{ flex: 1, margin: 0, width: "auto", minWidth: 200 }} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email@daequipe.com"
                onKeyDown={(e) => { if (e.key === "Enter" && !busy && !full && email.includes("@")) add(); }} />
              <button type="button" className="btn" onClick={add} disabled={busy || full || !email.includes("@")} title={full ? "Sem vagas: compre um usuário extra" : ""}>{busy ? "…" : "Convidar"}</button>
            </div>
            {msg && <div className="s" style={{ marginTop: 12, fontSize: 12, color: msg.t === "ok" ? "var(--acc)" : "#be123c" }}>{msg.m}</div>}
          </div>
        </div>

        <div className="g" style={{ marginBottom: 14 }}>
          <div className="hd"><h3>Usuários</h3><span className="lab" style={{ fontSize: 11 }}>{total} {total === 1 ? "usuário" : "usuários"}</span></div>
          <div className="tg" style={{ fontSize: 13, marginTop: 8 }}>
            <span style={{ display: "flex", gap: 10, alignItems: "center" }}>
              <span className="lgo" style={{ width: 34, height: 34, background: "var(--dark)", color: "#fff", border: 0 }}>{initialsOf(ownerName || "Você")}</span>
              <span><b style={{ fontWeight: 500 }}>Você</b> <span className="lab">(dono)</span><small>administrador</small></span>
            </span>
            <span className="cp">ativo</span>
          </div>
          {members.map((m) => (
            <div className="tg" key={m.member_email} style={{ fontSize: 13, gap: 10 }}>
              <span style={{ display: "flex", gap: 10, alignItems: "center", minWidth: 0 }}>
                <span className="lgo" style={{ width: 34, height: 34, flex: "none" }}>{m.member_email.slice(0, 2).toUpperCase()}</span>
                <span style={{ minWidth: 0 }}><span className="ell" style={{ display: "block" }}>{m.member_email}</span><small>{dt(m.created_at) ? `convidado em ${dt(m.created_at)}` : "membro"}</small></span>
              </span>
              <span style={{ display: "flex", gap: 8, alignItems: "center", flex: "none" }}>
                <span className={`cp${m.member_id ? "" : " w"}`}>{m.member_id ? "ativo" : "convite pendente"}</span>
                <button type="button" className="btn l sm" style={{ color: "#be123c" }} onClick={() => remove(m.member_email)}>Remover</button>
              </span>
            </div>
          ))}
          {members.length === 0 && <div className="lab" style={{ fontSize: 12.5, padding: "12px 0 2px", borderTop: "1px solid var(--line)" }}>Nenhum usuário convidado ainda.</div>}
        </div>

        <div className="g">
          <div className="hd">
            <div>
              <h3>Permissões por pessoa <span className="au m">próxima etapa</span></h3>
              <div className="lab" style={{ fontSize: 11, marginTop: 2 }}>Hoje todo convidado acessa todos os perfis e recursos do seu plano. Escolher o que cada pessoa vê e faz estará disponível na próxima etapa.</div>
            </div>
          </div>
          <div className="tw">
            <table style={{ marginTop: 8, minWidth: 640 }}>
              <thead>
                <tr><th>Pessoa</th><th>Função</th><th>Perfis</th><th>Publicar posts</th><th>Responder avaliações</th><th>Usar créditos</th><th>Gerenciar equipe</th></tr>
              </thead>
              <tbody>
                <tr>
                  <td>Você</td><td><span className="cp">Dono</span></td><td>Todos</td>
                  {[0, 1, 2, 3].map((i) => <td key={i}><span className="sw" style={{ cursor: "default", opacity: 0.6 }} title="Acesso atual" /></td>)}
                </tr>
                {members.map((m) => (
                  <tr key={m.member_email}>
                    <td>{m.member_email}</td><td><span className="au m">Membro</span></td><td>Todos</td>
                    {[0, 1, 2].map((i) => <td key={i}><span className="sw" style={{ cursor: "default", opacity: 0.6 }} title="Acesso atual: liberado para todo convidado" /></td>)}
                    <td><span className="sw off" style={{ cursor: "default", opacity: 0.6 }} title="Só o dono gerencia a equipe" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-white p-4 card-soft">
        <p className="text-sm"><strong>{used}</strong> de <strong>{seats}</strong> usuários em uso.</p>
        <button onClick={buySeat} disabled={busy} className="rounded-xl border border-brand px-4 py-2 text-sm font-semibold text-brand-2 transition hover:bg-brand/10 disabled:opacity-60">
          Comprar usuário extra (R$ 48,50/mês)
        </button>
      </div>

      <div className="rounded-3xl border border-border bg-white p-6 card-soft">
        <p className="text-sm font-semibold">Convidar usuário</p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="email@daequipe.com"
            className="flex-1 rounded-xl border border-border bg-surface-2 px-3 py-2.5 text-sm outline-none focus:border-brand" />
          <button onClick={add} disabled={busy || full || !email.includes("@")} title={full ? "Sem assentos — compre um usuário extra" : ""}
            className="rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60">
            {busy ? "…" : "Convidar"}
          </button>
        </div>
        {full && <p className="mt-2 text-xs text-amber-700">Você atingiu o limite de usuários do plano. Compre um usuário extra para adicionar mais.</p>}
        {msg && <p className={`mt-2 text-xs ${msg.t === "ok" ? "text-brand-2" : "text-red-500"}`}>{msg.m}</p>}
      </div>

      <div className="rounded-3xl border border-border bg-white p-6 card-soft">
        <p className="mb-3 text-sm font-semibold">Usuários</p>
        <ul className="divide-y divide-border/60">
          <li className="flex items-center justify-between py-2.5 text-sm">
            <span><strong>Você</strong> <span className="text-muted">(dono)</span></span>
            <span className="text-xs text-muted">administrador</span>
          </li>
          {members.map((m) => (
            <li key={m.member_email} className="flex items-center justify-between gap-2 py-2.5 text-sm">
              <span className="min-w-0">
                <span className="truncate">{m.member_email}</span>
                <span className="ml-2 text-xs text-muted">{m.member_id ? "ativo" : "convite pendente"}</span>
              </span>
              <button onClick={() => remove(m.member_email)} className="rounded-lg border border-red-300 px-2.5 py-1 text-xs text-red-500 hover:bg-red-50">Remover</button>
            </li>
          ))}
          {members.length === 0 && <li className="py-3 text-sm text-muted">Nenhum usuário convidado ainda.</li>}
        </ul>
      </div>
    </div>
  );
}
