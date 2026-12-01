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
