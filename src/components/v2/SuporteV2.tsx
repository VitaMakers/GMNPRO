import { PageHead, Icon } from "./ui";
import FaqV2 from "./FaqV2";
import { whatsappLink, supportWhatsappDisplay, SUPPORT_EMAIL } from "@/lib/support";

const FAQ = [
  {
    q: "Como conecto um perfil do Google?",
    a: "Em Agendamento, clique em conectar o Google, entre com a conta que administra os perfis e autorize. Depois sincronize: os perfis aparecem no seletor do topo e você troca de empresa a qualquer momento.",
  },
  {
    q: "Como funcionam os créditos da Análise de Ranking?",
    a: "Cada ponto da grade consome 1 crédito, então uma grade maior gasta mais. Os planos com Análise de Ranking incluem créditos mensais, liberados quando o pagamento começa (durante o teste grátis não há créditos). A pré-visualização da grade não desconta nada.",
  },
  {
    q: "A resposta automática publica sem eu revisar?",
    a: "Só se você ligar. Com a resposta automática ativada em Avaliações, o sistema responde sozinho as avaliações novas, com a IA e o tom que você configurou. As negativas só são respondidas se você ligar essa opção à parte. Desligada, nada é publicado sem você.",
  },
  {
    q: "Como coloco minha logo no relatório?",
    a: "Na área de marca do Relatório (também disponível em Locais), envie o logo (até 5 MB) e ajuste nome, cor, telefone e site. Disponível nos planos com relatório com a sua marca.",
  },
  {
    q: "O que a Proteção reverte sozinha?",
    a: "Com a opção Reverter automaticamente ligada no perfil, quando alguém altera um dado protegido (como telefone ou site), o sistema volta ao estado correto e registra no histórico. Desligada, a alteração é só detectada e você decide em Reverter agora.",
  },
];

const WA_PATH =
  "M12.04 2c-5.46 0-9.9 4.44-9.9 9.9 0 1.75.46 3.45 1.33 4.95L2 22l5.3-1.38a9.9 9.9 0 0 0 4.74 1.2h.01c5.46 0 9.9-4.44 9.9-9.9S17.5 2 12.04 2Zm5.8 14.17c-.25.7-1.44 1.33-1.98 1.38-.53.06-1.03.26-3.47-.72-2.92-1.15-4.78-4.15-4.93-4.34-.14-.2-1.18-1.57-1.18-3s.75-2.13 1.02-2.42c.26-.29.57-.36.76-.36l.55.01c.18 0 .42-.07.65.5.25.6.84 2.08.91 2.23.07.14.12.31.02.5-.1.2-.14.31-.29.48-.14.17-.3.38-.43.5-.14.15-.29.3-.12.59.17.29.74 1.22 1.59 1.98 1.1.97 2.02 1.28 2.31 1.42.29.14.46.12.63-.07.18-.2.73-.85.92-1.14.2-.29.39-.24.66-.14.26.1 1.67.79 1.96.93.29.14.48.22.55.34.07.12.07.7-.18 1.4Z";

export default function SuporteV2() {
  const wa = whatsappLink("Olá! Preciso de ajuda com o GMN Profile.");
  return (
    <>
      <PageHead title="Suporte" sub="Fale com a nossa equipe ou resolva sozinho em dois minutos" />
      <div className="row c12">
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="g accb">
            <h3>Suporte no WhatsApp</h3>
            <p style={{ fontSize: 12, opacity: 0.85, margin: "8px 0 6px" }}>
              Atendimento humano, em horário comercial. Normalmente respondemos em poucos minutos.
            </p>
            <div style={{ fontSize: 15, fontWeight: 600, margin: "2px 0 14px" }}>{supportWhatsappDisplay()}</div>
            <a className="btn w" href={wa} target="_blank" rel="noopener noreferrer">
              <svg viewBox="0 0 24 24" width={14} height={14} fill="currentColor" aria-hidden="true"><path d={WA_PATH} /></svg>
              Falar no WhatsApp
            </a>
          </div>
          <div className="g">
            <h3>Prefere e-mail?</h3>
            <p className="lab" style={{ fontSize: 12, margin: "8px 0 10px" }}>Escreva para a gente e retornamos assim que possível.</p>
            <a href={`mailto:${SUPPORT_EMAIL}`} style={{ display: "flex", alignItems: "center", gap: 9 }}>
              <span style={{ width: 34, height: 34, borderRadius: 9, background: "var(--sub)", display: "grid", placeItems: "center", color: "var(--acc)" }}>
                <Icon name="mail" size={17} />
              </span>
              <b style={{ fontWeight: 600, fontSize: 13, color: "var(--ink)" }}>{SUPPORT_EMAIL}</b>
            </a>
          </div>
          <div className="g">
            <h3>Antes de chamar, pode ajudar</h3>
            <div style={{ fontSize: 12.5, lineHeight: 1.95, marginTop: 8, color: "var(--mut)" }}>
              <div>• Diga qual perfil do Google você está usando.</div>
              <div>• Se for um erro, mande um print da tela.</div>
              <div>• Conte o que você tentou fazer e o que aconteceu.</div>
            </div>
          </div>
        </div>
        <div className="g">
          <h3>Dúvidas frequentes</h3>
          <FaqV2 items={FAQ} />
          <div className="lab" style={{ fontSize: 11, marginTop: 12 }}>
            Não encontrou?{" "}
            <a href={wa} target="_blank" rel="noopener noreferrer" style={{ color: "var(--acc)" }}>Chame no WhatsApp</a>, a gente responde rápido.
          </div>
        </div>
      </div>
    </>
  );
}
