import type { ProductV2 } from "@/components/produto/ProductPageV2";
import { Icon } from "@/components/produto/icons";
import {
  RankMapMock, CompetitorsMock, ReviewReplyMock, PerfChartMock,
  LeadsMock, ReportMock, PostMock, AuditMock, ProtectionMock2,
} from "@/components/produto/mocks";
import {
  CategoriesMock, SentimentMock, EvolutionMock, KeywordsMock, LocaisMock,
  GeotagMock, ExtensionMock, ReviewCardMock, ProposalMock, CategorySearchMock, PortfolioMock,
} from "@/components/produto/mocks2";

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
  explorar: {
    slug: "explorar",
    metaTitle: "Explorar Negócios — GMN Profile",
    metaDesc: "Liste e filtre negócios do Google Maps por segmento e região, com filtros avançados, e exporte para prospectar.",
    blocks: [
      { eyebrow: "Explorar Negócios", title: (<>O Maps já tem os leads.<br />Você só precisa filtrar.</>), lead: "Transforme qualquer categoria do Google Maps numa lista organizada, com filtros avançados por nota, avaliações e presença online — e exporte tudo em um clique.", primary: "Começar grátis", ghost: "Ver como funciona", mock: <LeadsMock /> },
      { eyebrow: "Filtros avançados", title: (<>Refine até sobrar<br />só quem interessa.</>), lead: "Combine filtros de nota, quantidade de avaliações, categoria e verificação para chegar nos negócios certos — os que mais precisam de ajuda e têm dinheiro para pagar.", ghost: "Ver prospecção", reverse: true, mock: <LeadsMock /> },
    ],
    features: [
      fi("search", "Por categoria", "Qualquer segmento do Google Maps, na região que você escolher."),
      fi("star", "Filtros de nota", "Separe os perfis por avaliações e reputação."),
      fi("phone", "Contatos", "Telefone e site de cada negócio, prontos para abordar."),
      fi("doc", "Exportar CSV", "Leve a lista para a sua planilha ou CRM."),
      fi("map", "Direto do Maps", "Resultados reais do Google Maps, não uma base velha."),
    ],
    endTitle: "O Maps é a sua lista de prospecção.",
    endLead: "Explore o primeiro segmento agora.",
  },

  concorrentes: {
    slug: "concorrentes",
    metaTitle: "Análise de Concorrentes — GMN Profile",
    metaDesc: "Compare qualquer perfil do Google com a concorrência local: categorias, avaliações, presença e posição no mapa.",
    blocks: [
      { eyebrow: "Análise de Concorrentes", title: (<>Nada convence mais<br />do que mostrar a realidade.</>), lead: "Coloque o perfil do cliente lado a lado com os concorrentes: categorias, avaliações, presença online e posição no mapa. Vira um argumento de venda imbatível.", primary: "Começar grátis", ghost: "Ver como funciona", mock: <CompetitorsMock /> },
      { eyebrow: "No mapa", title: (<>Veja quem domina<br />cada ponto da região.</>), lead: "Compare a cobertura no Google Maps ponto a ponto. Fica claro onde o concorrente aparece e o seu cliente some — e onde dá para virar o jogo.", ghost: "Ver ranking", reverse: true, mock: <RankMapMock /> },
    ],
    features: [
      fi("users", "Lado a lado", "Seu perfil contra os concorrentes, nos pontos que importam."),
      fi("star", "Avaliações", "Nota e volume de cada concorrente, lado a lado."),
      fi("grid", "Categorias", "Compare a categoria principal e as secundárias."),
      fi("map", "Mapa de concorrência", "Quem aparece mais em cada região."),
      fi("doc", "Relatório", "Exporte a comparação com a sua marca."),
    ],
    endTitle: "Mostre ao cliente quem o ultrapassa.",
    endLead: "Compare com a concorrência agora.",
  },

  categorias: {
    slug: "categorias",
    metaTitle: "Análise de Categorias — GMN Profile",
    metaDesc: "Descubra se a classificação do perfil no Google está certa — a categoria é um dos fatores de maior peso no ranking local.",
    blocks: [
      { eyebrow: "Análise de Categorias", title: (<>A categoria certa<br />muda o seu ranking.</>), lead: "A categoria é um dos fatores de maior peso no ranqueamento local. A gente compara a sua com a dos concorrentes melhor posicionados e aponta o que ajustar.", primary: "Começar grátis", ghost: "Ver como funciona", mock: <CategoriesMock /> },
    ],
    features: [
      fi("grid", "Categoria principal", "Veja se a sua bate com a dos líderes da busca."),
      fi("search", "Categorias secundárias", "Oportunidades que o cliente ainda não usa."),
      fi("chart", "Peso no ranking", "Entenda o impacto da categoria na posição."),
      fi("users", "Comparação", "Sua classificação lado a lado com a concorrência."),
      fi("bolt", "Direto na extensão", "Analise categorias de qualquer perfil, sem acesso."),
    ],
    endTitle: "Acerte a categoria, suba no ranking.",
    endLead: "Analise as categorias do seu perfil agora.",
  },

  "analise-manual": {
    slug: "analise-manual",
    metaTitle: "Análise Manual — GMN Profile",
    metaDesc: "Checklist guiado para o que a análise automática não cobre: tour virtual, fotos 360, atributos e posição do alfinete.",
    blocks: [
      { eyebrow: "Análise Manual", title: (<>O que o automático<br />não enxerga, você confere.</>), lead: "Alguns itens só o olho humano confirma: tour virtual, fotos 360, posição do alfinete no mapa, atributos. A gente te guia por um checklist para não deixar nada passar.", primary: "Começar grátis", ghost: "Ver como funciona", mock: <AuditMock /> },
    ],
    features: [
      fi("eye", "Checklist guiado", "Passo a passo do que precisa de verificação visual."),
      fi("map", "Posição do alfinete", "Confirme se o pin está no lugar certo no mapa."),
      fi("star", "Tour e fotos 360", "Itens que pesam na confiança e o Google valoriza."),
      fi("doc", "Complemento", "Soma à Análise Completa para 100% de cobertura."),
      fi("chart", "Score visual", "Acompanhe quanto do perfil já foi verificado."),
    ],
    endTitle: "Cobertura de 100% do perfil.",
    endLead: "Faça a análise manual agora.",
  },

  "analise-avaliacoes": {
    slug: "analise-avaliacoes",
    metaTitle: "Análise de Avaliações — GMN Profile",
    metaDesc: "Descubra o que as avaliações do Google revelam sobre o negócio: temas, sentimento, pontos fortes e fracos.",
    blocks: [
      { eyebrow: "Análise de Avaliações", title: (<>Suas avaliações contam<br />uma história.</>), lead: "A gente lê o conteúdo das avaliações e organiza por tema: atendimento, qualidade, tempo, preço. Você vê o que elogiam e o que reclamam — e age sobre dados, não achismo.", primary: "Começar grátis", ghost: "Ver como funciona", mock: <SentimentMock /> },
    ],
    features: [
      fi("chat", "Temas citados", "Do atendimento ao preço, o que os clientes falam."),
      fi("star", "Pontos fortes", "O que mais elogiam, para reforçar na comunicação."),
      fi("eye", "Pontos fracos", "Reclamações recorrentes que custam reputação."),
      fi("search", "Palavras-chave", "Termos que aparecem nas avaliações do negócio."),
      fi("doc", "Diagnóstico", "Transforma avaliações em um plano de ação."),
    ],
    endTitle: "Avaliação é diagnóstico, não só nota.",
    endLead: "Veja o que as suas avaliações revelam.",
  },

  evolucao: {
    slug: "evolucao",
    metaTitle: "Evolução da Análise — GMN Profile",
    metaDesc: "Histórico visual do score de saúde do perfil no Google: mostre o progresso e prove o resultado ao cliente.",
    blocks: [
      { eyebrow: "Evolução da Análise", title: (<>Prove o progresso<br />com uma linha que sobe.</>), lead: "A cada análise, guardamos a nota de saúde do perfil. Com o tempo, vira um gráfico que mostra a evolução — o jeito mais simples de provar o seu trabalho ao cliente.", primary: "Começar grátis", ghost: "Ver como funciona", mock: <EvolutionMock /> },
    ],
    features: [
      fi("chart", "Linha do tempo", "A nota do perfil a cada análise executada."),
      fi("bolt", "Acompanhe o progresso", "Mostre o antes e depois do trabalho."),
      fi("star", "Prove resultado", "Argumento visual para manter o contrato."),
      fi("eye", "Identifique quedas", "Veja na hora quando algo piora no perfil."),
      fi("doc", "Exportar em PDF", "Leve o histórico para o relatório do cliente."),
    ],
    endTitle: "Uma linha que sobe fecha contrato.",
    endLead: "Comece a registrar a evolução agora.",
  },

  "palavras-chave": {
    slug: "palavras-chave",
    metaTitle: "Palavras-chave — GMN Profile",
    metaDesc: "Veja os termos reais que as pessoas digitaram no Google antes de chegar ao perfil — e onde ganhar mais visibilidade.",
    blocks: [
      { eyebrow: "Palavras-chave", title: (<>Saiba exatamente<br />como te encontram.</>), lead: "Puxamos do Google os termos reais que levaram clientes ao seu perfil. Nada de achismo: você vê o que já funciona e descobre onde reforçar para aparecer mais.", primary: "Começar grátis", ghost: "Ver como funciona", mock: <KeywordsMock /> },
    ],
    features: [
      fi("search", "Termos reais", "As palavras que as pessoas digitaram no Google."),
      fi("chart", "Volume e tendência", "Quais termos crescem e quais caem."),
      fi("star", "Oportunidades", "Buscas onde você pode ganhar posição."),
      fi("grid", "Por perfil", "Palavras-chave de cada cliente que você gerencia."),
      fi("doc", "No relatório", "Leve os termos para o documento do cliente."),
    ],
    endTitle: "Apareça para quem já te procura.",
    endLead: "Veja as suas palavras-chave agora.",
  },

  locais: {
    slug: "locais",
    metaTitle: "Gestão de Locais — GMN Profile",
    metaDesc: "Gerencie todos os perfis do Google numa conta só, com visão central da saúde, avaliações e pendências de cada local.",
    blocks: [
      { eyebrow: "Gestão de Locais", title: (<>Todos os clientes,<br />num painel só.</>), lead: "Conecte quantos perfis quiser e gerencie todos na mesma conta. Uma visão central mostra a saúde, as avaliações e as pendências de cada local — sem planilha e sem bagunça.", primary: "Começar grátis", ghost: "Ver como funciona", mock: <LocaisMock /> },
    ],
    features: [
      fi("grid", "Vários perfis", "Conecte e gerencie todos os clientes numa conta."),
      fi("chart", "Visão central", "Saúde, avaliações e pendências de cada local."),
      fi("bolt", "Prioridade", "Veja onde agir primeiro, sem abrir perfil por perfil."),
      fi("users", "Equipe", "Convide pessoas para cuidar dos locais com você."),
      fi("shield", "Proteção", "Proteja todos os perfis contra alterações."),
    ],
    endTitle: "Muitos perfis, uma operação organizada.",
    endLead: "Conecte os seus perfis agora.",
  },

  geotag: {
    slug: "geotag",
    metaTitle: "Geotag de fotos — GMN Profile",
    metaDesc: "Adicione a localização real nas fotos do perfil antes de publicar — um reforço de relevância local para o Google.",
    blocks: [
      { eyebrow: "Geotag de fotos", title: (<>Cada foto aponta<br />para o seu endereço.</>), lead: "Antes de publicar, a gente insere a coordenada real do negócio nos metadados da foto. É um reforço de relevância local — o Google entende que aquela imagem é daquele lugar.", primary: "Começar grátis", ghost: "Ver como funciona", mock: <GeotagMock /> },
    ],
    features: [
      fi("map", "Coordenada real", "A localização exata do negócio em cada foto."),
      fi("eye", "Antes de publicar", "Prepare as imagens no padrão certo."),
      fi("bolt", "Reforço local", "Sinal extra de relevância para a região."),
      fi("grid", "Em lote", "Prepare várias fotos de uma vez."),
      fi("doc", "Pronto para o perfil", "Baixe e publique no Google na hora."),
    ],
    endTitle: "Fotos que falam o seu endereço.",
    endLead: "Prepare a sua primeira foto agora.",
  },

  extensao: {
    slug: "extensao",
    metaTitle: "Extensão Chrome — GMN Profile",
    metaDesc: "Analise qualquer empresa direto na Pesquisa Google e no Maps, sem precisar de acesso ao perfil.",
    blocks: [
      { eyebrow: "Extensão Chrome", title: (<>Analise qualquer perfil<br />sem sair do Google.</>), lead: "Com a extensão instalada, você faz a pré-análise de qualquer empresa direto na Pesquisa Google ou no Maps — em segundos, sem ser administrador. Prospecção vira um clique.", primary: "Começar grátis", ghost: "Ver como funciona", mock: <ExtensionMock /> },
    ],
    features: [
      fi("search", "Na Pesquisa e no Maps", "Analise onde você já está navegando."),
      fi("bolt", "Sem acesso", "Qualquer empresa, sem ser administrador."),
      fi("chart", "Nota na hora", "O diagnóstico do perfil em segundos."),
      fi("users", "Concorrentes", "Compare perfis enquanto pesquisa."),
      fi("doc", "Vira contrato", "Transforme cada análise em oportunidade."),
    ],
    endTitle: "Prospecte sem sair do Google.",
    endLead: "Peça a extensão e comece agora.",
  },

  "cards-avaliacao": {
    slug: "cards-avaliacao",
    metaTitle: "Cards de Avaliação — GMN Profile",
    metaDesc: "Cartão de avaliação pronto com QR Code e envio no WhatsApp para transformar clientes em avaliações no Google.",
    blocks: [
      { eyebrow: "Cards de Avaliação", title: (<>Transforme cliente<br />em avaliação.</>), lead: "Um cartão pronto, com QR Code e link direto para avaliar o seu perfil. Imprima no balcão ou envie no WhatsApp no pós-venda — o cliente avalia em segundos.", primary: "Começar grátis", ghost: "Ver como funciona", mock: <ReviewCardMock /> },
    ],
    features: [
      fi("star", "QR e link direto", "Leva o cliente direto para a tela de avaliar."),
      fi("chat", "Envio no WhatsApp", "Mande o cartão no pós-venda, em um toque."),
      fi("doc", "Pronto para imprimir", "Deixe no balcão ou na comanda."),
      fi("grid", "Com sua marca", "Personalizado com o nome do negócio."),
      fi("chart", "Mais avaliações", "Mais volume, melhor nota, melhor ranking."),
    ],
    endTitle: "Mais avaliações, com um clique.",
    endLead: "Crie o seu cartão de avaliação agora.",
  },

  propostas: {
    slug: "propostas",
    metaTitle: "Criar Propostas — GMN Profile",
    metaDesc: "Gere propostas comerciais em PDF para serviços de gestão de perfil do Google, com a sua marca, em segundos.",
    blocks: [
      { eyebrow: "Criar Propostas", title: (<>Da análise<br />ao contrato, sem planilha.</>), lead: "Depois da pré-análise, monte uma proposta comercial profissional em segundos: serviços, valores e a sua marca num PDF pronto para enviar — enquanto o cliente ainda está quente.", primary: "Começar grátis", ghost: "Ver como funciona", mock: <ProposalMock /> },
    ],
    features: [
      fi("doc", "PDF profissional", "Proposta com a sua identidade, pronta para enviar."),
      fi("bolt", "Em segundos", "Monte a partir da análise que você acabou de fazer."),
      fi("tag", "Serviços e valores", "Pacotes e preços num formato claro."),
      fi("chat", "Envio direto", "Mande por e-mail ou WhatsApp na hora."),
      fi("chart", "Fecha mais", "Menos tempo entre o diagnóstico e o sim."),
    ],
    endTitle: "Do diagnóstico ao sim, sem fricção.",
    endLead: "Crie a sua primeira proposta agora.",
  },

  "pesquisar-categoria": {
    slug: "pesquisar-categoria",
    metaTitle: "Pesquisar Categoria — GMN Profile",
    metaDesc: "Encontre a categoria oficial do Google certa para cada tipo de negócio local, com nome e variações.",
    blocks: [
      { eyebrow: "Pesquisar Categoria", title: (<>Ache a categoria<br />oficial do Google.</>), lead: "Digite um termo e veja as categorias oficiais que o Google reconhece, com as variações disponíveis. A categoria certa é um dos fatores de maior peso para aparecer nas buscas.", primary: "Começar grátis", ghost: "Ver como funciona", mock: <CategorySearchMock /> },
    ],
    features: [
      fi("search", "Busca instantânea", "Digite e veja as categorias oficiais na hora."),
      fi("grid", "Variações", "Todas as opções que o Google reconhece para o termo."),
      fi("star", "A certa importa", "Categoria é peso alto no ranqueamento local."),
      fi("doc", "Para o perfil", "Confirme antes de configurar o Google Meu Negócio."),
      fi("bolt", "Rápido", "Sem adivinhação, direto na fonte oficial."),
    ],
    endTitle: "A categoria certa, sem adivinhar.",
    endLead: "Pesquise a categoria do seu negócio agora.",
  },

  estatisticas: {
    slug: "estatisticas",
    metaTitle: "Estatísticas de Uso — GMN Profile",
    metaDesc: "Painel agregado do portfólio: saúde média, avaliações respondidas e postagens de todos os perfis numa visão só.",
    blocks: [
      { eyebrow: "Estatísticas de Uso", title: (<>Todo o portfólio,<br />numa visão só.</>), lead: "Quem gerencia muitos perfis precisa de visão de conjunto. A gente soma tudo: locais, saúde média, avaliações respondidas e postagens — o resumo da sua operação num painel.", primary: "Começar grátis", ghost: "Ver como funciona", mock: <PortfolioMock /> },
    ],
    features: [
      fi("grid", "Visão agregada", "Todos os perfis somados, não um por um."),
      fi("chart", "Saúde média", "O estado geral da carteira de clientes."),
      fi("star", "Avaliações", "Total respondido no portfólio inteiro."),
      fi("calendar", "Postagens", "Volume de conteúdo publicado no mês."),
      fi("users", "Para agências", "Prove a entrega do time num painel só."),
    ],
    endTitle: "A sua operação inteira, num painel.",
    endLead: "Veja as estatísticas do portfólio agora.",
  },
};

export const PRODUTO_SLUGS = Object.keys(PRODUTOS);
