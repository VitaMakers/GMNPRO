"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Modal, PageHead, Seg } from "./ui";
import SignaApp, { type SignaSub } from "./solucoes/SignaApp";
import "./solucoes/solucoes.css";

/**
 * Soluções de parceiro (módulo novo do visual v2). A solução principal é a Signa
 * (contratos e assinaturas).
 *
 * `SIGNA_UNLOCKED` é a ÚNICA chave do estado liberado/bloqueado. Hoje só a conta de
 * teste enxerga o módulo e ainda não existe cobrança deste adicional, então fica
 * `true`. Quando a contratação existir, troque por "administrador OU pagamento confirmado".
 */
export const SIGNA_UNLOCKED = true;

const NEXT = "Disponível na próxima etapa";
const LockIcon = ({ size = 12 }: { size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={size > 14 ? 1.8 : 2} strokeLinecap="round" strokeLinejoin="round" style={size > 14 ? undefined : { verticalAlign: -1, marginRight: 5 }}>
    <rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </svg>
);

export default function SolucoesV2({ agencyName, isAdmin = true, unlocked = SIGNA_UNLOCKED, comingSoon = false }: { agencyName: string; isAdmin?: boolean; unlocked?: boolean; comingSoon?: boolean }) {
  const [view, setView] = useState<"a" | "b">("a");
  // Trocar de aba: a aba "Contratos e assinaturas" só abre para quem tem acesso.
  const changeView = (v: "a" | "b") => { if (v === "b" && !unlocked) return; setView(v); };
  // /solucoes?deal=<id> (vindo do Pipeline), ?novo=1 ou ?signa=1 abrem direto a Signa.
  useEffect(() => {
    if (unlocked && /[?&](deal|novo|signa)=/.test(window.location.search)) setView("b");
  }, [unlocked]);
  const [sub, setSub] = useState<SignaSub>("c");
  const [pay, setPay] = useState(false);
  const [notify, setNotify] = useState(false);
  const [persisted, setPersisted] = useState(true);
  const onPersisted = useCallback((p: boolean) => setPersisted(p), []);

  const openSigna = (s: SignaSub) => { setSub(s); setView("b"); };

  return (
    <>
      <PageHead
        title="Soluções de parceiro"
        sub="Sistemas extras que funcionam junto com o GMN Profile. Quem assina o GMN paga bem menos; o desconto vale a partir do pagamento."
      />
      <Seg
        value={view}
        onChange={changeView}
        style={{ marginBottom: 14 }}
        options={[
          { value: "a", label: "Soluções" },
          { value: "b", label: <>{unlocked ? null : <LockIcon />}Contratos e assinaturas{comingSoon ? <span className="au m" style={{ marginLeft: 6 }}>em breve</span> : null}</> },
        ]}
      />

      {view === "a" ? (
        <div>
          <div className="g sol-steps" style={{ marginBottom: 14 }}>
            {[
              ["Contrate aqui mesmo", "Pagou, liberou: a solução abre nesta aba, sem instalar nada."],
              ["Bônus de assinante", "O preço menor é ativado depois do pagamento e vale enquanto o seu plano estiver ativo."],
              ["Tudo na mesma fatura", "Cobrado junto com o plano. Cancele quando quiser."],
            ].map(([t, d], i) => (
              <div key={t} className="tk" style={{ gridTemplateColumns: "28px 1fr", border: 0, padding: 0 }}>
                <span className="te a">{i + 1}</span>
                <span>{t}<small>{d}</small></span>
              </div>
            ))}
          </div>
          <div className="row c3" style={{ alignItems: "stretch" }}>
            <div className="g" style={{ marginBottom: 0, display: "flex", flexDirection: "column" }}>
              <div className="hd">
                <span style={{ width: 44, height: 44, borderRadius: 13, background: "linear-gradient(140deg,#0a2149,#14a394)", display: "grid", placeItems: "center", color: "#fff" }}>
                  <svg viewBox="0 0 24 24" width="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z" /><path d="M14 3v5h5M8 16c1.5-3 2.5 2 4-1s2 1 4 0" />
                  </svg>
                </span>
                <span>{unlocked ? <span className="cp">{isAdmin ? "liberada · administrador" : "ativa"}</span> : <span className="au m">{comingSoon ? "em breve" : "bloqueada"}</span>}</span>
              </div>
              <h3 style={{ marginTop: 12, fontSize: 17 }}>Contratos e assinaturas</h3>
              <div className="lab" style={{ fontSize: 12, lineHeight: 1.5, marginTop: 4 }}>
                Signa: monte o contrato a partir do negócio, envie para o cliente assinar e acompanhe cada etapa em um só lugar.
              </div>
              <div style={{ margin: "12px 0", fontSize: 12, lineHeight: 1.9 }}>
                {[
                  ["Contrato pronto a partir do negócio do Pipeline", true],
                  ["Modelos de contrato com campos automáticos", true],
                  ["Status e linha do tempo de cada documento", true],
                  ["Assinatura por link, lembretes e documento selado", false],
                ].map(([t, ready]) => (
                  <div key={String(t)}>
                    <span style={{ color: ready ? "var(--acc)" : "var(--mut)" }}>✓</span> {t}
                    {ready ? null : <span className="au m" style={{ marginLeft: 6 }}>próxima etapa</span>}
                  </div>
                ))}
              </div>
              <div className="s" style={{ marginTop: "auto" }}>
                <span className="au" style={{ marginBottom: 4 }}>preço de assinante GMN</span>
                <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                  <b style={{ fontSize: 26, display: "inline" }}>R$ 19,90</b><span>/mês</span>
                </div>
                <span>Sem ser assinante: <s>R$ 39,90/mês</s> · 15 contratos por mês inclusos</span>
              </div>
              <div style={{ marginTop: 10 }}>
                {unlocked ? (
                  <div style={{ display: "flex", gap: 6 }}>
                    <span className="btn a" role="button" style={{ flex: 1, justifyContent: "center", cursor: "pointer" }} onClick={() => openSigna("c")}>Abrir</span>
                    <span className="btn l" role="button" style={{ cursor: "pointer" }} onClick={() => openSigna("g")}>Gerenciar</span>
                  </div>
                ) : comingSoon ? (
                  <span className="btn l" aria-disabled="true" style={{ width: "100%", justifyContent: "center", cursor: "default", opacity: 0.7 }}>Em breve</span>
                ) : (
                  <span className="btn a" role="button" style={{ width: "100%", justifyContent: "center", cursor: "pointer" }} onClick={() => setPay(true)}>Contratar por R$ 19,90/mês</span>
                )}
              </div>
            </div>

            <div className="g" style={{ marginBottom: 0, display: "flex", flexDirection: "column", borderStyle: "dashed" }}>
              <div className="hd">
                <span style={{ width: 44, height: 44, borderRadius: 13, background: "var(--sub)", display: "grid", placeItems: "center", color: "var(--mut)", fontSize: 20 }}>+</span>
                <span className="au m">em breve</span>
              </div>
              <h3 style={{ marginTop: 12, fontSize: 17, color: "var(--mut)" }}>Próxima solução</h3>
              <div className="lab" style={{ fontSize: 12, lineHeight: 1.5, marginTop: 4 }}>Este espaço recebe os próximos sistemas. Cada um entra aqui com descrição, preço de assinante e preço por fora.</div>
              <div style={{ marginTop: "auto", paddingTop: 14 }}>
                {notify ? <div className="lab" style={{ fontSize: 11.5, textAlign: "center", marginBottom: 8 }}>Aviso de lançamento: {NEXT.toLowerCase()}.</div> : null}
                <span className="btn l" role="button" style={{ width: "100%", justifyContent: "center", cursor: "pointer" }} onClick={() => setNotify(true)}>Avisar quando lançar</span>
              </div>
            </div>

            <div className="g" style={{ marginBottom: 0, display: "flex", flexDirection: "column", borderStyle: "dashed" }}>
              <div className="hd">
                <span style={{ width: 44, height: 44, borderRadius: 13, background: "var(--sub)", display: "grid", placeItems: "center", color: "var(--mut)", fontSize: 20 }}>+</span>
                <span className="au m">em breve</span>
              </div>
              <h3 style={{ marginTop: 12, fontSize: 17, color: "var(--mut)" }}>Próxima solução</h3>
              <div className="lab" style={{ fontSize: 12, lineHeight: 1.5, marginTop: 4 }}>Tem uma necessidade que o GMN Profile ainda não resolve? Conte para a gente.</div>
              <div style={{ marginTop: "auto", paddingTop: 14 }}>
                <Link href="/suporte" className="btn l" style={{ width: "100%", justifyContent: "center" }}>Sugerir uma solução</Link>
              </div>
            </div>
          </div>
        </div>
      ) : unlocked ? (
        <>
          {persisted ? null : (
            <div className="lab" style={{ fontSize: 11.5, marginBottom: 10 }}>
              Os contratos estão sendo guardados só neste navegador por enquanto; eles passam para a sua conta quando o armazenamento for ativado.
            </div>
          )}
          <SignaApp key={sub} agencyName={agencyName} initialSub={sub} persistedNotice={onPersisted} />
        </>
      ) : comingSoon ? (
        <div className="g" style={{ maxWidth: 640, margin: "30px auto", textAlign: "center", padding: 34 }}>
          <span style={{ width: 58, height: 58, borderRadius: 99, background: "var(--sub)", display: "inline-grid", placeItems: "center" }}><LockIcon size={24} /></span>
          <h3 style={{ fontSize: 20, marginTop: 14 }}>Em breve</h3>
          <p className="lab" style={{ fontSize: 13, lineHeight: 1.55, margin: "8px auto 0", maxWidth: 460 }}>
            Contratos e assinaturas está em testes finais e será liberado em breve. Avisaremos assim que estiver disponível para a sua conta.
          </p>
        </div>
      ) : (
        <div className="g" style={{ maxWidth: 640, margin: "30px auto", textAlign: "center", padding: 34 }}>
          <span style={{ width: 58, height: 58, borderRadius: 99, background: "var(--sub)", display: "inline-grid", placeItems: "center" }}><LockIcon size={24} /></span>
          <h3 style={{ fontSize: 20, marginTop: 14 }}>Contratos e assinaturas está bloqueado</h3>
          <p className="lab" style={{ fontSize: 13, lineHeight: 1.55, margin: "8px auto 0", maxWidth: 460 }}>
            Contrate a solução para liberar todas as funções: enviar para assinar, modelos, acompanhamento e contrato selado. Ela abre aqui mesmo, nesta aba, assim que o pagamento for confirmado.
          </p>
          <div className="s" style={{ display: "inline-block", marginTop: 18, padding: "14px 26px" }}>
            <span className="au">preço de assinante GMN</span>
            <div><b style={{ fontSize: 30, display: "inline" }}>R$ 19,90</b><span> /mês</span></div>
            <span>em vez de <s>R$ 39,90/mês</s> para quem não assina · 15 contratos por mês</span>
          </div>
          <div style={{ marginTop: 18 }}>
            <span className="btn a" role="button" style={{ cursor: "pointer", padding: "12px 26px", fontSize: 13.5 }} onClick={() => setPay(true)}>Contratar por R$ 19,90/mês</span>
          </div>
          <div className="lab" style={{ fontSize: 11, marginTop: 10 }}>O desconto é aplicado no pagamento. Cancele quando quiser.</div>
        </div>
      )}

      <Modal open={pay} onClose={() => setPay(false)} title="Contratar Contratos e assinaturas" sub="A solução é liberada assim que o pagamento for confirmado.">
        <div className="tg"><span>Preço por fora</span><s style={{ color: "var(--mut)" }}>R$ 39,90/mês</s></div>
        <div className="tg"><span>Bônus de assinante GMN Profile<small>válido enquanto o seu plano estiver ativo</small></span><span style={{ color: "#15803d" }}>− R$ 20,00</span></div>
        <div className="tg"><span><b style={{ fontWeight: 600 }}>Você paga</b><small>15 contratos por mês · cobrado junto com o plano</small></span><b style={{ fontSize: 20, fontWeight: 600 }}>R$ 19,90/mês</b></div>
        <div className="tg"><span>Forma de pagamento</span><span className="lab">a mesma do seu plano</span></div>
        <div className="lab" style={{ fontSize: 11.5, marginTop: 10 }}>A contratação por aqui ainda não está ativa: nenhuma cobrança é feita. {NEXT}.</div>
        <div style={{ display: "flex", gap: 6, justifyContent: "flex-end", marginTop: 14 }}>
          <button type="button" className="bd" style={{ float: "none", background: "var(--track)", color: "var(--ink)", fontSize: 12 }} onClick={() => setPay(false)}>Cancelar</button>
          <button type="button" className="bd" style={{ background: "var(--acc)", opacity: 0.5, cursor: "not-allowed" }} disabled title={NEXT}>Confirmar pagamento · {NEXT.toLowerCase()}</button>
        </div>
      </Modal>
    </>
  );
}
