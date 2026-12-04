import type { MetadataRoute } from "next";

/**
 * robots.txt: permite indexar as páginas públicas (marketing) e bloqueia as
 * áreas internas do app e as rotas de API. Não impede cópia manual, mas evita
 * que rastreadores e clones automáticos varram o sistema por dentro.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/api/",
          "/inicio",
          "/desempenho",
          "/avaliacoes",
          "/checklist",
          "/agendamento",
          "/geotag",
          "/ranking",
          "/prospeccao",
          "/auditoria",
          "/propostas",
          "/relatorio",
          "/locais",
          "/equipe",
          "/pipeline",
          "/financeiro",
          "/estatisticas",
          "/solucoes",
          "/protecao",
          "/pesquisar-categoria",
          "/admin",
          "/afiliado",
          "/assinar",
          "/cards",
        ],
      },
    ],
  };
}
