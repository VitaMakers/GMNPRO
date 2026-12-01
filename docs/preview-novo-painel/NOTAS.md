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

Desempenho, Avaliações (com Cards dentro), Análise Completa, Geotag, Análise de
Ranking, Pré-análise, Gestão de Locais, Equipe, Relatório.

## Pendências antes da prévia final

1. Conferir contra o código as abas que faltam: Agendamentos, Proteção,
   Categorias, Prospecção, Propostas, Estatísticas e Suporte.
2. Manter na construção as abas que ficaram fora da prévia: **Admin** (só o
   administrador), **Indicação** (afiliados) e **Assinatura**.
3. Início financeiro depende de três cadastros novos: clientes e contratos,
   pipeline de negócios, tarefas. A explicação do módulo financeiro ainda vem.
4. Soluções de parceiro / Contratos e assinaturas (base: SignuDoc, MIT):
   - travado até o pagamento, liberado para administrador;
   - preço proposto: R$ 19,90/mês assinante, R$ 39,90 por fora, 15 documentos,
     +15 por R$ 9,90 (a confirmar; o preço por fora precisa existir de verdade);
   - nome "GMN Sign" é provisório;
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
- Nota do lead (0 a 100) ainda não existe; sugerido calcular pela Pré-análise.
- Chance de fechar por etapa ainda não é editável na tela.
- Ficha do cliente com "Documentos" não existe.
- Os lembretes do topo deste arquivo continuam valendo.
