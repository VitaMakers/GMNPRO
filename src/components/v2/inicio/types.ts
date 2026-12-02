/** Formato de /api/v2/home (Início e sino de notificações do visual novo). */

export type ActivityType = "post_ok" | "post_err" | "protecao" | "ranking" | "nota";

export interface HomeActivity {
  id: string;
  type: ActivityType;
  location_name: string;
  /** Nome do perfil (ou o location_name quando não achamos o título). */
  perfil: string;
  /** Parte em negrito do texto. */
  titulo: string;
  texto: string;
  /** Detalhe opcional mostrado na linha de baixo. */
  detalhe?: string;
  at: string; // ISO
  /** "" neutro, "p" positivo, "a" alerta. */
  tom: "" | "p" | "a";
  href: string;
}

export interface HomeHealth {
  location_name: string;
  score: number;
  analyzed_at: string;
}

export interface HomePost {
  id: string;
  location_name: string;
  perfil: string;
  resumo: string;
  kind: string;
  status: "scheduled" | "published" | "failed" | "draft";
  scheduled_at: string;
}

export interface HomeData {
  health: HomeHealth[];
  posts: HomePost[];
  activity: HomeActivity[];
  google: { connected: boolean; email: string | null };
}

export const EMPTY_HOME: HomeData = { health: [], posts: [], activity: [], google: { connected: false, email: null } };
