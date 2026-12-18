"use client";

import { useState, type CSSProperties } from "react";
import type { Tier, Cycle } from "@/lib/entitlements";
import { createClient } from "@/lib/supabase/client";
import ManageSubscriptionButton from "@/components/ManageSubscriptionButton";
import { Icon, PageHead, Seg } from "@/components/v2/ui";

// Recursos de cada plano — fonte única para o visual atual e o visual novo (v2).
const FEATURES_ESSENCIAL = ["Até 3 perfis", "Agendar e publicar posts", "Responder avaliações com IA", "Otimizar e geotaggear fotos", "Desempenho, Checklist e Auditoria", "Suporte no WhatsApp"];
const FEATURES_AGENCIA2 = ["Tudo do Essencial", "Perfis ilimitados", "Até 2 usuários", "Gestão de Locais", "Análise de Ranking (500 créditos/mês)", "Relatório PDF com sua marca", "Link e e-mail do relatório para o cliente"];
const FEATURES_AGENCIA4 = ["Tudo do Essencial", "Perfis ilimitados", "Até 4 usuários", "Mesmo valor por usuário extra", "Gestão de Locais", "Análise de Ranking (500 créditos/mês)", "Relatório PDF com sua marca"];

/** Dados extras do cartão "Seu plano atual" do visual novo (v2). */
export interface AssinarV2Info {
  /** Subtítulo da página (situação do teste/assinatura). */
  sub: string;
  /** Etiqueta de situação: "ativa", "teste grátis", "liberada"… */
  statusLabel: string;
  statusTone?: "ok" | "warn";
  /** Linha de apoio abaixo do plano (ex.: dias de teste restantes). */
  note?: string;
  /** Mostra o botão "Gerenciar assinatura" (portal do Stripe). */
  canManage: boolean;
}

type Busy = string;

function Check() {
  return (
    <svg viewBox="0 0 24 24" className="mt-0.5 h-4 w-4 shrink-0 text-brand-2" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12.5l4 4 10-10" />
    </svg>
  );
}

export default function AssinarPlans({
  trial = false,
  currentTier = "essencial",
  needsPlan = false,
  initialPhone = "",
  v2 = false,
  v2Info,
}: {
  trial?: boolean;
  currentTier?: string;
  /** true quando a pessoa ainda não escolheu um plano. Nesse caso NENHUM plano
   *  é "o atual" — todos ficam clicáveis ("Usar no teste"), inclusive o
   *  Essencial (que é o tier padrão e, sem isto, apareceria como já ativo). */
  needsPlan?: boolean;
  initialPhone?: string;
  v2?: boolean;
  v2Info?: AssinarV2Info;
}) {
  const [cycle, setCycle] = useState<Cycle>("mensal");
  const [busy, setBusy] = useState<Busy>("");
  const [error, setError] = useState("");
  const [phone, setPhone] = useState(initialPhone);

  // Exige e salva o WhatsApp antes de liberar o plano — garante o contato
  // da pessoa (preenche a coluna "Contato" no admin), inclusive quem entrou
  // pelo Google (que não informa WhatsApp no login).
  function ensurePhone(): boolean {
    if (phone.replace(/\D/g, "").length < 10) {
      setError("Informe seu WhatsApp (com DDD) para continuar.");
      return false;
    }
    return true;
  }
  async function savePhone() {
    try {
      await createClient().auth.updateUser({ data: { phone: phone.trim() } });
    } catch {
      /* não bloqueia o fluxo se o save falhar */
    }
  }

  async function checkout(tier: Tier) {
    if (!ensurePhone()) return;
    setBusy(`pay:${tier}`);
    setError("");
    try {
      await savePhone();
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tier, cycle }),
      });
      const data = await res.json();
      if (!res.ok || !data.url) throw new Error(data.error ?? "Falha ao iniciar o pagamento.");
      window.location.href = data.url;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao iniciar o pagamento.");
      setBusy("");
    }
  }

  async function activateTrial(tier: Tier) {
    if (!ensurePhone()) return;
    setBusy(`trial:${tier}`);
    setError("");
    try {
      await savePhone();
      const res = await fetch("/api/plan/select", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tier, phone: phone.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Falha ao ativar o plano.");
      window.location.reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao ativar o plano.");
      setBusy("");
    }
  }

  const ag2 = cycle === "mensal" ? "R$ 97" : "R$ 1.091";
  const ag4 = cycle === "mensal" ? "R$ 130" : "R$ 1.463";
  const ess = cycle === "mensal" ? "R$ 20" : "R$ 225";
  const suffix = cycle === "mensal" ? "/mês" : "/ano";

  // Quem já está em um plano de agência não vê o plano de dono de negócio.
  const agencyOnly = currentTier.startsWith("agencia");

  // Botão de cada plano: no teste, "Usar no teste" (sem cartão); senão, "Assinar".
  function PlanButton({ tier, primary }: { tier: Tier; primary?: boolean }) {
    const isCurrent = currentTier === tier && !needsPlan;
    const base = "mt-6 w-full rounded-xl px-6 py-3 text-sm font-semibold transition disabled:opacity-60";
    const solid = "bg-brand text-white hover:opacity-90";
    const outline = "border border-brand text-brand-2 hover:bg-brand/10";

    if (trial) {
      if (isCurrent) {
        return (
          <div className={`${base} cursor-default border border-brand bg-brand/10 text-center text-brand-2`}>
            ✓ Ativo no seu teste
          </div>
        );
      }
      return (
        <button
          onClick={() => activateTrial(tier)}
          disabled={busy !== ""}
          className={`${base} ${primary ? solid : outline}`}
        >
          {busy === `trial:${tier}` ? "Ativando…" : "Usar no teste"}
        </button>
      );
    }

    return (
      <button
        onClick={() => checkout(tier)}
        disabled={busy !== ""}
        className={`${base} ${primary ? solid : outline}`}
      >
        {busy === `pay:${tier}` ? "Abrindo…" : "Assinar"}
      </button>
    );
  }

  if (v2) {
    const plans: { tier: Tier; name: string; price: string; desc: string; features: string[]; agency: boolean; popular?: boolean }[] = [
      ...(agencyOnly ? [] : [{ tier: "essencial" as Tier, name: "Essencial", price: ess, desc: "Pra quem cuida do próprio Google.", features: FEATURES_ESSENCIAL, agency: false }]),
      { tier: "agencia2", name: "Agência 2", price: ag2, desc: "Até 2 usuários · extra R$ 48,50", features: FEATURES_AGENCIA2, agency: true },
      { tier: "agencia4", name: "Agência 4", price: ag4, desc: "Até 4 usuários · extra R$ 48,50", features: FEATURES_AGENCIA4, agency: true, popular: true },
    ];
    const current = plans.find((p) => p.tier === currentTier);
    // "equivale a R$ x/mês" no anual: calculado a partir do MESMO preço exibido.
    const perMonth = (price: string) => {
      const n = Number(price.replace(/[^0-9,]/g, "").replace(",", "."));
      return (n / 12).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
    };
    const full: CSSProperties = { width: "100%", justifyContent: "center" };

    return (
      <>
        <PageHead title="Assinatura" sub={v2Info?.sub ?? "Seu plano do GMN Profile — troque de plano, veja faturas ou cancele quando quiser"}>
          <Seg<Cycle>
            value={cycle}
            onChange={setCycle}
            options={[
              { value: "mensal", label: "Mensal" },
              { value: "anual", label: (<>Anual <small style={{ opacity: 0.7 }}>−6%</small></>) },
            ]}
          />
        </PageHead>

        <div className="g" style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap", marginBottom: 16 }}>
          <span style={{ width: 46, height: 46, borderRadius: 13, background: "var(--acc)", display: "grid", placeItems: "center", color: "#fff", flex: "none" }}>
            <Icon name="card" size={22} />
          </span>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 11, color: "var(--mut)" }}>Seu plano atual</div>
            <div style={{ fontSize: 17, fontWeight: 600 }}>
              {current ? `${current.name} · ${current.price}${suffix}` : currentTier}
              {v2Info ? <span className={`tag${v2Info.statusTone === "warn" ? " w" : ""}`} style={{ marginLeft: 8, verticalAlign: "middle" }}>{v2Info.statusLabel}</span> : null}
            </div>
            {v2Info?.note ? <div style={{ fontSize: 11.5, color: "var(--mut)", marginTop: 3 }}>{v2Info.note}</div> : null}
          </div>
          <span style={{ flex: 1 }} />
          {v2Info?.canManage ? <ManageSubscriptionButton v2 /> : null}
        </div>

        {trial && (
          <div className="g" style={{ marginBottom: 16, padding: "12px 16px", fontSize: 12.5, color: "var(--acc)", background: "rgba(13,148,136,.08)" }}>
            Você está no <b>teste grátis</b>. Escolha um plano para <b>liberar e experimentar os recursos agora, sem cartão</b>. A cobrança só começa quando você assinar.
          </div>
        )}

        {/* WhatsApp obrigatório — mesmo campo/validação do visual atual */}
        <div className="g" style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap", marginBottom: 16, padding: "12px 16px" }}>
          <div style={{ flex: "1 1 240px" }}>
            <div style={{ fontSize: 12.5, fontWeight: 600 }}>Seu WhatsApp (com DDD)</div>
            <div className="lab" style={{ fontSize: 11 }}>Precisamos para falar com você sobre a sua conta.</div>
          </div>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Ex.: 15 99663-4333"
            aria-label="Seu WhatsApp (com DDD)"
            className="in"
            style={{ flex: "1 1 220px", maxWidth: 320, marginTop: 0, outline: "none" }}
          />
        </div>

        {error && (
          <div className="g" role="alert" style={{ marginBottom: 16, padding: "10px 16px", fontSize: 12.5, color: "var(--red)", background: "rgba(220,38,38,.08)" }}>
            {error}
          </div>
        )}

        <div className={`row ${plans.length === 2 ? "c2" : "c3"}`} style={{ alignItems: "stretch" }}>
          {plans.map((p) => {
            const isCurrent = currentTier === p.tier && !needsPlan;
            return (
              <div
                key={p.tier}
                className="g"
                style={{
                  display: "flex",
                  flexDirection: "column",
                  position: "relative",
                  ...(p.popular ? { outline: "2px solid var(--acc)" } : p.agency ? { background: "rgba(13,148,136,.06)" } : {}),
                }}
              >
                {p.popular && (
                  <span style={{ position: "absolute", top: -11, left: "50%", transform: "translateX(-50%)", background: "var(--acc)", color: "#fff", fontSize: 10.5, fontWeight: 600, borderRadius: 99, padding: "3px 12px", whiteSpace: "nowrap" }}>
                    Mais popular
                  </span>
                )}
                <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11, fontWeight: 600, color: p.agency ? "var(--acc)" : "var(--mut)", background: p.agency ? "rgba(13,148,136,.12)" : "var(--sub)", borderRadius: 99, padding: "4px 10px", alignSelf: "flex-start" }}>
                  <Icon name={p.agency ? "team" : "store"} size={12} />
                  {p.agency ? "Agências e gestores" : "Dono do negócio"}
                </span>
                <h3 style={{ marginTop: 10, fontSize: 17 }}>{p.name}</h3>
                <div style={{ display: "flex", alignItems: "baseline", gap: 5, marginTop: 6 }}>
                  <b style={{ fontSize: 28, fontWeight: 600 }}>{p.price}</b>
                  <span style={{ color: "var(--mut)" }}>{suffix}</span>
                </div>
                <span className="lab" style={{ fontSize: 11 }}>
                  {cycle === "mensal" ? "cobrado mensalmente" : `equivale a ${perMonth(p.price)}/mês`}
                </span>
                <p className="lab" style={{ fontSize: 12, margin: "8px 0 10px" }}>{p.desc}</p>
                <div style={{ marginBottom: 6 }}>
                  {p.features.map((f) => (
                    <div key={f} style={{ fontSize: 12, padding: "3px 0", lineHeight: 1.4 }}>
                      <span style={{ color: "var(--acc)", fontWeight: 700 }}>&#10003;</span> {f}
                    </div>
                  ))}
                </div>
                <div style={{ marginTop: "auto", paddingTop: 12 }}>
                  {trial ? (
                    isCurrent ? (
                      <span className="btn" style={{ ...full, background: "var(--sub)", color: "var(--ink)", cursor: "default" }}>&#10003; Ativo no seu teste</span>
                    ) : (
                      <button type="button" onClick={() => activateTrial(p.tier)} disabled={busy !== ""} className={p.popular ? "btn a" : "btn l"} style={{ ...full, cursor: "pointer", opacity: busy !== "" ? 0.6 : 1 }}>
                        {busy === `trial:${p.tier}` ? "Ativando…" : "Usar no teste"}
                      </button>
                    )
                  ) : (
                    <button type="button" onClick={() => checkout(p.tier)} disabled={busy !== ""} className={p.popular ? "btn a" : "btn l"} style={{ ...full, cursor: "pointer", opacity: busy !== "" ? 0.6 : 1 }}>
                      {busy === `pay:${p.tier}` ? "Abrindo…" : "Assinar"}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <p className="lab" style={{ fontSize: 11.5, textAlign: "center", marginTop: 14 }}>
          Pagamento seguro via Stripe. Seus 7 dias grátis são respeitados — a cobrança só começa depois do teste.
        </p>
      </>
    );
  }

  return (
    <div className="space-y-6">
      {trial && (
        <p className="rounded-2xl border border-brand/30 bg-brand/5 p-3 text-center text-sm text-brand-2">
          Você está no <strong>teste grátis</strong>. Escolha um plano para <strong>liberar e experimentar
          os recursos agora, sem cartão</strong>. A cobrança só começa quando você assinar.
        </p>
      )}

      {/* WhatsApp obrigatório — garante o contato da pessoa */}
      <div className="mx-auto w-full max-w-md rounded-2xl border border-border bg-white p-4 card-soft">
        <label className="block">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-muted">Seu WhatsApp (com DDD)</span>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Ex.: 15 99663-4333"
            className="mt-1.5 w-full border-0 border-b border-border bg-transparent pb-2 text-sm text-foreground outline-none transition placeholder:text-muted focus:border-brand"
          />
        </label>
        <p className="mt-1.5 text-[11px] text-muted">Precisamos para falar com você sobre a sua conta.</p>
      </div>

      {/* Alternador de ciclo */}
      <div className="flex justify-center">
        <div className="inline-flex rounded-full border border-border bg-white p-0.5 card-soft">
          {(["mensal", "anual"] as Cycle[]).map((c) => (
            <button
              key={c}
              onClick={() => setCycle(c)}
              className={`rounded-full px-5 py-2 text-sm font-semibold transition ${cycle === c ? "bg-brand text-white" : "text-muted hover:text-foreground"}`}
            >
              {c === "mensal" ? "Mensal" : "Anual (−6%)"}
            </button>
          ))}
        </div>
      </div>

      <div className={`grid items-stretch gap-5 ${agencyOnly ? "lg:grid-cols-2" : "lg:grid-cols-3"}`}>
        {/* Essencial — oculto para quem já é agência */}
        {!agencyOnly && (
        <div className="flex flex-col rounded-3xl border border-border bg-white p-7 card-soft">
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-surface-2 px-2.5 py-1 text-[11px] font-semibold text-muted">🏪 Dono do negócio</span>
          <h3 className="mt-3 font-display text-lg font-semibold">Essencial</h3>
          <div className="mt-2 flex items-end gap-1">
            <span className="font-display text-4xl font-extrabold">{ess}</span>
            <span className="mb-1 text-muted">{suffix}</span>
          </div>
          <p className="mt-1 text-sm text-muted">Pra quem cuida do próprio Google.</p>
          <ul className="mt-5 flex-1 space-y-2 text-sm">
            {FEATURES_ESSENCIAL.map((f) => (
              <li key={f} className="flex gap-2"><Check />{f}</li>
            ))}
          </ul>
          <PlanButton tier="essencial" />
        </div>
        )}

        {/* Agência 2 */}
        <div className="flex flex-col rounded-3xl border border-brand/30 bg-brand/5 p-7 card-soft">
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-brand/10 px-2.5 py-1 text-[11px] font-semibold text-brand-2">🏢 Agências e gestores</span>
          <h3 className="mt-3 font-display text-lg font-semibold">Agência 2</h3>
          <div className="mt-2 flex items-end gap-1">
            <span className="font-display text-4xl font-extrabold">{ag2}</span>
            <span className="mb-1 text-muted">{suffix}</span>
          </div>
          <p className="mt-1 text-sm text-muted">Até 2 usuários · extra R$ 48,50</p>
          <ul className="mt-5 flex-1 space-y-2 text-sm">
            {FEATURES_AGENCIA2.map((f) => (
              <li key={f} className="flex gap-2"><Check />{f}</li>
            ))}
          </ul>
          <PlanButton tier="agencia2" />
        </div>

        {/* Agência 4 */}
        <div className="relative flex flex-col rounded-3xl border border-brand/50 bg-white p-7 shadow-2xl ring-1 ring-brand/30">
          <div className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-brand px-3 py-1 text-xs font-semibold text-white">Mais popular</div>
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-brand/10 px-2.5 py-1 text-[11px] font-semibold text-brand-2">🏢 Agências e gestores</span>
          <h3 className="mt-3 font-display text-lg font-semibold">Agência 4</h3>
          <div className="mt-2 flex items-end gap-1">
            <span className="font-display text-4xl font-extrabold">{ag4}</span>
            <span className="mb-1 text-muted">{suffix}</span>
          </div>
          <p className="mt-1 text-sm text-muted">Até 4 usuários · extra R$ 48,50</p>
          <ul className="mt-5 flex-1 space-y-2 text-sm">
            {FEATURES_AGENCIA4.map((f) => (
              <li key={f} className="flex gap-2"><Check />{f}</li>
            ))}
          </ul>
          <PlanButton tier="agencia4" primary />
        </div>
      </div>

      {error && <p className="text-center text-sm text-red-500">{error}</p>}
      <p className="text-center text-xs text-muted">
        Pagamento seguro via Stripe. Seus 7 dias grátis são respeitados — a cobrança só começa
        depois do teste.
      </p>
    </div>
  );
}
