import type { ProductV2 } from "@/components/produto/ProductPageV2";
import { Icon } from "@/components/produto/icons";
import {
  RankMapMock, CompetitorsMock, ReviewReplyMock, PerfChartMock,
  LeadsMock, ReportMock, PostMock, AuditMock, ProtectionMock2,
} from "@/components/produto/mocks";

const fi = (icon: string, title: string, desc: string) => ({ icon: <Icon name={icon} className="h-5 w-5" />, title, desc });

export const PRODUTOS: Record<string, ProductV2> = {
  ranking: {
    slug: "ranking",
    metaTitle: "Análise de Ranking — GMN Profile",
    metaDesc: "Descubra onde seu negócio aparece no mapa do Google, em dezenas de pontos da cidade, e onde está invisível.",
    blocks: [
      {
        eyebrow: "Análise de Ranking",
        title: (<>Descubra onde você aparece.<br />E onde some.</>),
        lead: "A posição no Google muda a cada quarteirão. A gente mede a sua colocação em dezenas de pontos ao redor da empresa e mostra, no mapa, onde você domina e onde está invisível.",
        primary: "Começar grátis",
        ghost: "Ver como funciona",
        mock: <RankMapMock />,
      },
      {
        eyebrow: "Concorrentes",
        title: (<>Veja quem aparece<br />na sua frente.</>),
        lead: "Para cada busca, listamos os negócios que mais aparecem na região — com a presença de cada um, a nota e o número de avaliações. Fica claro quem você precisa ultrapassar.",
        ghost: "Ver concorrentes",
        reverse: true,
        mock: <CompetitorsMock />,
      },
    ],
    features: [
      fi("map", "Mapa de calor", "Posição em cada ponto, do verde ao vermelho, ao redor da empresa."),
      fi("star", "Posição geral", "O número que resume tudo: em que lugar você aparece na região."),
      fi("users", "Concorrentes", "Quem aparece mais que você na região, com nota e avaliações."),
      fi("chart", "Evolução no tempo", "Histórico das posições para provar o resultado mês a mês."),
      fi("search", "Qualquer empresa", "Analise até quem você não administra, direto do Google Maps."),
    ],
    endTitle: "Mostre ao cliente onde ele some.",
    endLead: "Rode a primeira análise de ranking agora, de graça.",
  },

  avaliacoes: {
    slug: "avaliacoes",
    metaTitle: "Gerenciador de Avaliações com IA — GMN Profile",
    metaDesc: "Responda avaliações do Google em segundos, no seu tom, com inteligência artificial — ou deixe no automático.",
    blocks: [
      {
        eyebrow: "Gerenciador de Avaliações",
        title: (<>Responda avaliações<br />sem perder tempo.</>),
        lead: "A IA escreve a resposta no seu tom, citando o nome de quem avaliou. Você só revisa e envia — ou deixa no automático para as de 4 e 5 estrelas.",
        primary: "Começar grátis",
        ghost: "Ver como funciona",
        mock: <ReviewReplyMock />,
      },
      {
        eyebrow: "No automático",
        title: (<>Até as negativas,<br />com a atenção certa.</>),
        lead: "Avaliações difíceis recebem um tratamento à parte: a IA sugere uma resposta cuidadosa, você aprova e mantém a reputação no lugar — sem deixar ninguém sem resposta.",
        ghost: "Ver avaliações",
        reverse: true,
        mock: <ReviewReplyMock />,
      },
    ],
    features: [
      fi("chat", "Respostas com IA", "No seu tom, citando o nome de quem avaliou, em segundos."),
      fi("bolt", "Automático opcional", "Responde sozinho as positivas; você revisa as delicadas."),
      fi("star", "Todas as estrelas", "Das elogiosas às negativas, nenhuma avaliação fica sem resposta."),
      fi("search", "Palavras-chave", "Veja os termos que mais aparecem nas avaliações do seu negócio."),
      fi("clock", "Histórico", "Acompanhe nota, volume e quando chegou a última avaliação."),
    ],
    endTitle: "Nenhuma avaliação sem resposta.",
    endLead: "Comece a responder com IA agora, de graça.",
  },

  desempenho: {
    slug: "desempenho",
    metaTitle: "Desempenho do Perfil — GMN Profile",
    metaDesc: "Acompanhe visualizações, contatos, rotas e a evolução do perfil no Google — do jeito que o cliente entende.",
    blocks: [
      {
        eyebrow: "Desempenho",
        title: (<>Prove o resultado<br />com números.</>),
        lead: "Visualizações, contatos, rotas e avaliações — com comparação por período e os termos de busca reais que levaram ao perfil. É o que você mostra ao cliente para justificar o trabalho.",
        primary: "Começar grátis",
        ghost: "Ver como funciona",
        mock: <PerfChartMock />,
      },
      {
        eyebrow: "Palavras-chave",
        title: (<>Saiba como as pessoas<br />te encontram.</>),
        lead: "Puxamos do Google os termos que as pessoas digitaram antes de chegar ao seu perfil. Você descobre o que já funciona e onde reforçar para aparecer mais.",
        ghost: "Ver desempenho",
        reverse: true,
        mock: <PerfChartMock />,
      },
    ],
    features: [
      fi("eye", "Busca vs Maps", "Veja de onde vem cada visualização, na Pesquisa e no Maps."),
      fi("phone", "Contatos e rotas", "Ligações, mensagens e rotas pedidas a partir do perfil."),
      fi("search", "Termos de busca", "As palavras reais que levaram clientes até o seu negócio."),
      fi("chart", "Comparação por período", "Do jeitinho que o Google mostra, com variação vs o período anterior."),
      fi("doc", "Exportação", "Leve os números para o relatório com a sua marca."),
    ],
    endTitle: "Transforme desempenho em argumento.",
    endLead: "Conecte seu perfil e veja os números agora.",
  },

  prospeccao: {
    slug: "prospeccao",
    metaTitle: "Buscar Leads — GMN Profile",
    metaDesc: "Encontre leads qualificados no Google por segmento e região, com telefone, site e avaliações, prontos para prospectar.",
    blocks: [
      {
        eyebrow: "Buscar Leads",
        title: (<>Garimpe clientes<br />no Google Maps.</>),
        lead: "Pesquise um segmento numa cidade e receba uma lista de negócios com telefone, site, avaliações e status do perfil — pronta para você prospectar e exportar.",
        primary: "Começar grátis",
        ghost: "Ver como funciona",
        mock: <LeadsMock />,
      },
      {
        eyebrow: "Qualidade do perfil",
        title: (<>Priorize quem mais<br />precisa de você.</>),
        lead: "Ordenamos os leads pela qualidade do perfil: quem tem menos avaliações e perfil incompleto aparece primeiro — são as melhores oportunidades de fechar contrato.",
        ghost: "Ver prospecção",
        reverse: true,
        mock: <LeadsMock />,
      },
    ],
    features: [
      fi("search", "Por segmento e cidade", "Imobiliária, buffet, clínica — na região que você atende."),
      fi("phone", "Contatos prontos", "Telefone e site de cada negócio, para abordar na hora."),
      fi("star", "Avaliações e nota", "Veja a reputação de cada perfil antes de abordar."),
      fi("doc", "Exportar para CSV", "Leve a lista para a sua planilha ou CRM."),
      fi("map", "Atalho para o ranking", "Analise o ranking do lead direto da lista."),
    ],
    endTitle: "Transforme o Maps em pipeline.",
    endLead: "Faça a primeira busca de leads agora.",
  },

  relatorio: {
    slug: "relatorio",
    metaTitle: "Relatório com sua marca — GMN Profile",
    metaDesc: "Relatórios profissionais do perfil do Google em PDF, com a sua identidade visual, prontos para entregar ao cliente.",
    blocks: [
      {
        eyebrow: "Relatório Avançado",
        title: (<>Entregue um relatório<br />que impressiona.</>),
        lead: "Saúde do perfil, desempenho, avaliações, ranking e palavras-chave reunidos num documento profissional com a sua marca — que o cliente entende e você gera em minutos.",
        primary: "Começar grátis",
        ghost: "Ver como funciona",
        mock: <ReportMock />,
      },
      {
        eyebrow: "Link e e-mail",
        title: (<>Compartilhe ao vivo<br />ou agende por e-mail.</>),
        lead: "Além do PDF, você gera um link ao vivo personalizado com o nome da empresa e pode agendar o envio do relatório por e-mail — sem precisar lembrar de fazer todo mês.",
        ghost: "Ver relatório",
        reverse: true,
        mock: <ReportMock />,
      },
    ],
    features: [
      fi("doc", "Sua marca", "Logo e cores da sua agência no PDF e no link ao vivo."),
      fi("chart", "Tudo num lugar", "Saúde, desempenho, avaliações, ranking e palavras-chave."),
      fi("bolt", "Link ao vivo", "Compartilhe uma página atualizada, não só um PDF estático."),
      fi("clock", "Envio agendado", "Programe o e-mail do relatório toda semana ou todo mês."),
      fi("users", "Para o cliente", "Linguagem clara, com o que foi feito e o que melhorou."),
    ],
    endTitle: "Relatórios que o cliente lê e entende.",
    endLead: "Gere o seu primeiro relatório agora.",
  },

  agendamento: {
    slug: "agendamento",
    metaTitle: "Gerenciador de Postagens — GMN Profile",
    metaDesc: "Crie e agende postagens no Google Meu Negócio com IA: texto, imagem e botão, com preview em tempo real.",
    blocks: [
      {
        eyebrow: "Gerenciador de Postagens",
        title: (<>Mantenha o perfil<br />ativo e relevante.</>),
        lead: "Crie postagens com texto, imagem e botão, e agende tudo numa tela só. A IA ajuda a escrever e a melhorar o texto, com preview em tempo real antes de publicar.",
        primary: "Começar grátis",
        ghost: "Ver como funciona",
        mock: <PostMock />,
      },
      {
        eyebrow: "Calendário",
        title: (<>Um mês de conteúdo,<br />agendado de uma vez.</>),
        lead: "Monte o calendário por mês, semana ou dia e deixe as publicações saírem no horário certo. Perfil ativo é perfil que o Google mostra mais — sem esforço repetitivo.",
        ghost: "Ver postagens",
        reverse: true,
        mock: <PostMock />,
      },
    ],
    features: [
      fi("calendar", "Agendamento", "Programe posts por mês, semana ou dia, de uma vez."),
      fi("chat", "IA de conteúdo", "Gere e melhore o texto do post no tom do negócio."),
      fi("eye", "Preview real", "Veja como o post fica no Google antes de publicar."),
      fi("tag", "Ofertas e novidades", "Texto, imagem e botão de ação numa tela só."),
      fi("grid", "Vários perfis", "Publique para todos os clientes da mesma conta."),
    ],
    endTitle: "Perfil parado é cliente perdido.",
    endLead: "Agende a sua primeira postagem agora.",
  },

  protecao: {
    slug: "protecao",
    metaTitle: "Proteção do Perfil — GMN Profile",
    metaDesc: "Monitore o perfil do Google e reverta automaticamente alterações indesejadas de terceiros e outros administradores.",
    blocks: [
      {
        eyebrow: "Proteção do Perfil",
        title: (<>Proteja o perfil de<br />mudanças que não foram você.</>),
        lead: "Qualquer pessoa pode sugerir alterações no seu perfil — e muitas entram sozinhas. A gente guarda o estado correto, verifica todo dia e reverte o que não foi você.",
        primary: "Começar grátis",
        ghost: "Ver como funciona",
        mock: <ProtectionMock2 />,
      },
      {
        eyebrow: "No automático",
        title: (<>Monitoramento 24h,<br />sem você vigiar.</>),
        lead: "Telefone trocado, site alterado, horário mudado — avisamos na hora e, com a reversão automática ligada, devolvemos ao correto sozinhos. Você só acompanha o histórico.",
        ghost: "Ver proteção",
        reverse: true,
        mock: <ProtectionMock2 />,
      },
    ],
    features: [
      fi("shield", "Monitoramento diário", "Verificação automática dos campos que mais importam."),
      fi("bolt", "Reversão automática", "Voltamos ao estado correto sem você fazer nada."),
      fi("chat", "Alerta por e-mail", "Avisamos assim que algo é alterado ou revertido."),
      fi("clock", "Histórico", "Registro de tudo que mudou e foi revertido, por perfil."),
      fi("grid", "Vários perfis", "Proteja todos os clientes da mesma conta."),
    ],
    endTitle: "Blinde o perfil contra sabotagem.",
    endLead: "Ative a proteção do seu perfil agora.",
  },

  auditoria: {
    slug: "auditoria",
    metaTitle: "Pré-análise e Análise Completa — GMN Profile",
    metaDesc: "Diagnóstico completo do perfil do Google: o que falta para ranquear e converter, com nota de saúde e recomendações.",
    blocks: [
      {
        eyebrow: "Análise de Saúde",
        title: (<>Veja o que falta<br />para o perfil performar.</>),
        lead: "Um diagnóstico técnico com nota de saúde: categorias, horário, fotos, descrição, avaliações e mais. Você enxerga exatamente o que corrigir — e mostra ao cliente em linguagem clara.",
        primary: "Começar grátis",
        ghost: "Ver como funciona",
        mock: <AuditMock />,
      },
      {
        eyebrow: "Pré-análise",
        title: (<>Analise qualquer perfil,<br />sem precisar de acesso.</>),
        lead: "Direto na extensão do Chrome, analise qualquer empresa no Google ou no Maps em segundos — sem ser administrador. Transforme cada diagnóstico numa oportunidade de contrato.",
        ghost: "Ver pré-análise",
        reverse: true,
        mock: <AuditMock />,
      },
    ],
    features: [
      fi("chart", "Nota de saúde", "Um número que resume o quão otimizado o perfil está."),
      fi("search", "Sem precisar de acesso", "Analise qualquer empresa do Google, mesmo sem ser admin."),
      fi("doc", "Recomendações", "O que corrigir, em ordem de impacto, em linguagem clara."),
      fi("bolt", "Extensão Chrome", "Analise direto na Pesquisa Google e no Maps."),
      fi("clock", "Evolução", "Acompanhe a nota subir conforme o perfil melhora."),
    ],
    endTitle: "Transforme diagnóstico em contrato.",
    endLead: "Faça a primeira análise agora, de graça.",
  },
};

export const PRODUTO_SLUGS = Object.keys(PRODUTOS);
