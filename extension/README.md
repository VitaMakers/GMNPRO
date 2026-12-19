# GMN Profile — Extensão de Pré-análise (Chrome)

Lê a página do Google (Maps) que você tem aberta e manda os dados para o GMN Profile
gerar a pré-análise — sem custo de API, igual ao modelo do GBP Check.

## Instalar (modo desenvolvedor, enquanto não está na Chrome Web Store)
1. Abra `chrome://extensions`
2. Ligue "Modo do desenvolvedor" (canto superior direito)
3. Clique em "Carregar sem compactação" e selecione esta pasta `extension/`
4. Faça login no GMN Profile (app.vitamakers.com.br) no mesmo navegador

## Usar (v5 — análise profunda)
1. Pesquise a empresa no Google **ou** abra a ficha no Google Maps
2. Clique no botão verde "Pré-análise GMN" (ou no ícone da extensão)
3. Na Busca: lê o painel e abre a mesma empresa no Maps em outra aba
4. No Maps: abre Visão geral, Avaliações (ordena por mais recentes), Atualizações,
   Sobre e a galeria de fotos; rola cada uma até o fim e expande os textos
5. Envia tudo ao GMN Profile e abre a pré-análise (1 a 3 minutos)

O que é lido de forma estruturada: nota e distribuição 1–5★, temas citados nas
avaliações, respostas do proprietário (inclusive às negativas), data da avaliação
mais recente e ritmo de 90 dias, horários dos 7 dias e aviso de feriado, botões de
ação (agendar/reservar/cardápio/pedido), redes sociais, produtos/serviços,
atributos da aba Sobre, descrição, postagens e frescor, total real de fotos,
fotos do proprietário e vídeos. O que não der para abrir vai vazio e vira
"não confirmado" no servidor (zero dado inventado).

## Observações
- A leitura fica em `content.js` (seletores do layout atual do Google). A
  interpretação dos dados fica no servidor (`src/lib/extensionParse.ts`), então
  dá para melhorar a análise sem republicar a extensão.
- O domínio da API está em `background.js` (`const API`).
- Para publicar na Chrome Web Store, adicione ícones (16/48/128 px) e os campos
  `icons`/`action.default_icon` no manifest.
