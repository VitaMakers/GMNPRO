# Prévia do novo painel (modelo aprovado como direção, não publicado)

Esta pasta guarda a prévia de layout do novo painel do GMN Profile. Nada aqui
entra no site: não está em `public/` nem em `src/`, e este branch não deve ser
mesclado no branch de produção sem aprovação.

- `sistema.html`: a prévia clicável, em um arquivo só. Abra no navegador.
- `fonte/`: os arquivos que geram a prévia. Para regerar: `python3 build2.py`
  dentro de `fonte/` (lê `dash.html`, `pages.html`, `app.js`, `fin.js`,
  `v2.css`, `logos.json` e os blocos `.html`).

Números, nomes, valores e preços da prévia são exemplos.

## Abas já conferidas contra o código atual

Todas as abas foram conferidas contra o código. Desempenho, Avaliações (com
Cards dentro), Análise Completa, Geotag, Análise de Ranking, Pré-análise,
Gestão de Locais, Equipe, Relatório, e no pente-fino de 01/12 também
Agendamentos, Proteção, Categorias, Prospecção, Propostas, Estatísticas e
Suporte (ver a seção "Pente-fino" abaixo).

## Pendências antes da prévia final

1. **Admin**, **Indicação** e **Assinatura** já entraram na prévia (01/12).
   Admin fica marcada "só administrador".
3. Início financeiro depende de três cadastros novos: clientes e contratos,
   pipeline de negócios, tarefas. A explicação do módulo financeiro ainda vem.
4. Soluções de parceiro / Contratos e assinaturas (base: SignuDoc, MIT):
   - travado até o pagamento, liberado para administrador;
   - nome agora **Signa** (sem "GMN"); é um nome de trabalho, dá para trocar
     num só find-replace. Alternativas: Pacto, Firma, Firmado, Selo;
   - preço: **R$ 19,90/mês é o preço de assinante GMN**; **R$ 39,90/mês é o
     preço por fora** (quem não assina). 15 documentos/mês, +15 por R$ 9,90;
   - telas de assinatura do SignuDoc são só em inglês, um PDF por documento,
     sem ICP-Brasil; validar com advogado.

## Decisões em aberto

- Anel do banner do Início: saúde média ou % da meta do mês.
- Bloco "Mensalidades do mês" no Início ou ranking da equipe de vendas.
- Marca da agência só nas Configurações (hoje aparece também em Relatório).
- Permissões por pessoa na Equipe (função nova).
- Canais de "Ferramentas de integração" (WhatsApp, Instagram, e-mail não existem).
- Relatório: capa, destaques do mês e "o que a agência fez" (sugeridos).
- Fonte do painel: Outfit (prévia) ou Switzer (site).
- Mapas reais na prévia do relatório: confirmar se carregam no navegador.

## Estado em 01/12/2026 (sessão encerrada aqui)

Abas novas na prévia desde a primeira versão: Financeiro (Visão geral, A receber,
A pagar, Movimentações, Fluxo de caixa, DRE, Metas), Pipeline (Negócios com
arrastar, etapas editáveis, cartão editável, tempo de contrato; Leads dentro),
Soluções de parceiro com Contratos e assinaturas (travado até pagar, liberado
para administrador). Propostas voltou a ser só proposta + PDF.

Decisões confirmadas pelo dono:
- Financeiro: pagamento marcado à mão (sem banco); despesas ficam; visível só
  para o dono e quem tiver "Ver financeiro"; cobrança abre o WhatsApp com texto.
- Financeiro no fim do menu, ao lado do Suporte; Pipeline abaixo de Desempenho.
- Pipeline: mover só arrastando; excluir no cartão; etapas renomeáveis e novas.
- Botão "Adicionar ao Pipeline" na Pré-análise e na Prospecção, com cartão de dados.

## Ligações a construir (preencher uma vez, usar em tudo)

| Informação do negócio | Onde é usada |
|---|---|
| Empresa, contato, telefone, e-mail | Ficha do cliente, proposta, contrato, relatório por e-mail, cobrança |
| Valor mensal | Proposta, contrato, A receber, previsão de receita, meta |
| Tempo de contrato | Contrato, mês do contrato em A receber, aviso de renovação |
| Previsão de fechamento | Previsão do mês no Início e no Financeiro, tarefa |
| Etapa | Funil do Início; em "Ganho" cria o cliente no Financeiro |
| Responsável | Filtro e meta por pessoa, tarefas |
| Origem | "Origem dos leads" no Início |
| Nota e pontos da pré-análise | Nota do lead e texto da proposta |

Outras automações previstas: contrato assinado cria o A receber; conta recorrente
lança sozinha; marcar pago alimenta Movimentações, Fluxo de caixa e DRE; créditos
usados por cliente entram no Lucro por cliente; vencimentos viram tarefa e aviso.

## Ainda em aberto

- Aba Relatórios do Financeiro (a referência tinha; não sabemos o conteúdo).
- Chance de fechar por etapa ainda não é editável na tela.
- Ficha do cliente com "Documentos" não existe.
- Os lembretes do topo deste arquivo continuam valendo.

## Estado em 01/12/2026 (sessão 2)

Nome e preço da solução de contratos: "GMN Sign" virou **Signa**; o texto deixa
claro que R$ 19,90/mês é o preço de assinante GMN e R$ 39,90/mês é o preço por
fora.

Pente-fino (conferência contra o código) das 7 abas que faltavam. Correções
fiéis feitas:
- **Suporte**: agora mostra o número do WhatsApp (+55 (15) 99187-6671), o canal
  de e-mail (contato@vitamakers.com.br) e as dicas "antes de chamar" — tudo isso
  existe no sistema real e faltava. O FAQ foi mantido como melhoria.
- **Estatísticas**: realinhada ao real, que hoje agrega só a **saúde da
  carteira** (não visualizações/ligações/rotas — isso vive no Desempenho).
  Virou saúde por perfil (barras) + distribuição por faixa.
- **Prospecção**: adicionadas as ações "Ver ranking" e "Ver no Maps" (existem no
  real).

Mantidos de propósito (extras pedidos pelo dono ou claramente melhores), com o
aviso de que não existem hoje no código:
- Agendamentos: clicar no post e ver a prévia, editar, "Escrever com IA" e
  "Preparar foto na Geotag" (ligação Geotag↔Agendamentos que o dono aprovou).
- Prospecção: botão "+ Pipeline" e a coluna "Situação" (tags de oportunidade).
- Proteção e Categorias: blocos "Para que serve" e o painel "No seu perfil".

Abas novas na prévia:
- **Assinatura**: plano atual, alternador Mensal/Anual (−6%), 3 planos
  (Essencial R$ 20, Agência 2 R$ 97, Agência 4 R$ 130), "Gerenciar assinatura".
- **Indicação** (afiliados): link de indicação, visitas/cadastros/pagantes,
  comissão acumulada (20% recorrente) e a tabela de indicações.
- **Admin** (marcada "só administrador"): MRR, resumo do mês, cadastros/dia,
  conversão, próximas cobranças, fluxo do mês (com custos Stripe/Data), métricas,
  "Todas as contas" (ativos/em teste/expirados com ações) e afiliados.

Nota do lead e conexões:
- **Nota do lead (0–100)**: aparece no cartão do Pipeline, no modal do negócio e
  na hora de adicionar ao Pipeline. É apresentada como vinda da Pré-análise
  (perfil fraco, sem site, poucas avaliações = mais oportunidade). Na prévia o
  número é um exemplo estável por nome; no sistema real viria do cálculo da
  Pré-análise.
- **Conexões**: o modal "Dados do negócio" mostra, com atalhos, para onde cada
  informação vai: Proposta, Contrato (Signa), A receber (Financeiro), Previsão
  de receita e Avisos de renovação — demonstrando o "preencheu uma vez, usa em
  tudo".
