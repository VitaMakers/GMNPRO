"use client";

import { useEffect, type CSSProperties, type ReactNode } from "react";
import { useProfilesV2 } from "./profiles";

/** Ícones de traço do visual novo (mesmo conjunto da prévia). */
export const ICONS: Record<string, ReactNode> = {
  home: <path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  chart: (<><path d="M3 3v18h18" /><path d="M7 15l3-3 3 2 5-6" /></>),
  star: <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" />,
  cal: (<><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></>),
  check: (<><path d="M9 11l3 3 8-8" /><path d="M20 12v7a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h10" /></>),
  scan: (<><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></>),
  shield: <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />,
  pin: (<><path d="M12 21s7-6.2 7-11a7 7 0 0 0-14 0c0 4.8 7 11 7 11z" /><circle cx="12" cy="10" r="2.5" /></>),
  qr: (<><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /><path d="M14 14h3v3M21 17v4h-4M14 21v-1" /></>),
  bars: <path d="M5 21V10M12 21V4M19 21v-7" />,
  doc: (<><path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z" /><path d="M14 3v5h5M9 13h6M9 17h6" /></>),
  tag: (<><path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8z" /><circle cx="7" cy="7" r="1.3" /></>),
  grid: (<><circle cx="5" cy="5" r="1.5" /><circle cx="12" cy="5" r="1.5" /><circle cx="19" cy="5" r="1.5" /><circle cx="5" cy="12" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="19" cy="12" r="1.5" /><circle cx="5" cy="19" r="1.5" /><circle cx="12" cy="19" r="1.5" /><circle cx="19" cy="19" r="1.5" /></>),
  target: (<><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></>),
  store: <path d="M3 9l1.5-5h15L21 9M4 9v11h16V9M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0" />,
  team: (<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a6 6 0 0 1 3.5 5.5" /></>),
  mail: (<><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></>),
  box: (<><path d="M21 8l-9-5-9 5v8l9 5 9-5z" /><path d="M3 8l9 5 9-5M12 13v8" /></>),
  coin: (<><circle cx="12" cy="12" r="9" /><path d="M14.8 9.2c-.5-1-1.6-1.5-2.8-1.5-1.7 0-3 .9-3 2.2 0 3 6 1.4 6 4.3 0 1.3-1.3 2.2-3 2.2-1.3 0-2.5-.6-3-1.6M12 5.8v1.900M12 16.4v1.8" /></>),
  kanban: (<><rect x="3" y="4" width="5" height="16" rx="1.5" /><rect x="9.5" y="4" width="5" height="10" rx="1.5" /><rect x="16" y="4" width="5" height="13" rx="1.5" /></>),
  help: (<><circle cx="12" cy="12" r="9" /><path d="M9.5 9a2.5 2.5 0 0 1 4.5 1.5c0 1.5-2 1.8-2 3M12 17h.01" /></>),
  gift: (<><path d="M20 12v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-8M3 8h18v4H3zM12 8v13" /><path d="M12 8S10.5 3.5 8 4.500 10 8 12 8zM12 8s1.5-4.5 4-3.5S14 8 12 8z" /></>),
  card: (<><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="M3 10h18M7 15h4" /></>),
  crown: <path d="M3 7l4.5 4L12 4.5 16.5 11 21 7v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM3 19h18" />,
  search: (<><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></>),
  sun: (<><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.500 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19" /></>),
  out: <path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 16l-4-4 4-4M6 12h10" />,
  bell: <path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7M10 20a2 2 0 0 0 4 0" />,
  plus: <path d="M12 5v14M5 12h14" />,
  arrow: <path d="M7 17L17 7M9 7h8v8" />,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  chev: <path d="M6 9l6 6 6-6" />,
};

export function Icon({ name, size = 16, style }: { name: keyof typeof ICONS | string; size?: number; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" style={style} aria-hidden="true">
      {ICONS[name] ?? null}
    </svg>
  );
}

export function initialsOf(name: string | null | undefined) {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

/** Bolinha com a foto (ou as iniciais) de um perfil — classe `.lgo` da prévia. */
export function Logo({ title, photoUrl, size, style }: { title?: string | null; photoUrl?: string | null; size?: number; style?: CSSProperties }) {
  const s: CSSProperties = { ...(size ? { width: size, height: size } : {}), ...(photoUrl ? { backgroundImage: `url(${photoUrl})` } : {}), ...style };
  return <span className="lgo" style={s}>{photoUrl ? null : initialsOf(title)}</span>;
}

/** Logo de um perfil pelo `location_name` (busca a foto na lista de perfis em cache). */
export function ProfileLogo({ locationName, title, size, style }: { locationName?: string | null; title?: string | null; size?: number; style?: CSSProperties }) {
  const { profiles } = useProfilesV2();
  const p = profiles.find((x) => x.location_name === locationName);
  return <Logo title={title ?? p?.title ?? locationName ?? ""} photoUrl={p?.photoUrl ?? null} size={size} style={style} />;
}

/** Cabeçalho de página: título + subtítulo à esquerda, ações à direita (`.ph`). */
export function PageHead({ title, sub, children, titleExtra }: { title: ReactNode; sub?: ReactNode; children?: ReactNode; titleExtra?: ReactNode }) {
  return (
    <div className="ph">
      <div>
        <h2>{title}{titleExtra}</h2>
        {sub ? <p>{sub}</p> : null}
      </div>
      {children ? <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>{children}</div> : null}
    </div>
  );
}

/** Seletor em pílulas (`.sg`). */
export function Seg<T extends string>({ value, onChange, options, style }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[]; style?: CSSProperties }) {
  return (
    <div className="sg" style={style}>
      {options.map((o) => (
        <span key={o.value} className={o.value === value ? "on" : ""} onClick={() => onChange(o.value)} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter") onChange(o.value); }}>
          {o.label}
        </span>
      ))}
    </div>
  );
}

/** Janela modal (`.ovl` + `.md.one`). Fecha no ×, no Esc e ao clicar fora. */
export function Modal({ open, onClose, title, sub, children, width }: { open: boolean; onClose: () => void; title?: ReactNode; sub?: ReactNode; children: ReactNode; width?: number }) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="ovl sh" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="md one" style={width ? { width: `min(${width}px,92vw)` } : undefined}>
        <div className="mb">
          <span className="x" onClick={onClose} role="button" aria-label="Fechar">×</span>
          {title ? <h4>{title}</h4> : null}
          {sub ? <p>{sub}</p> : null}
          {children}
        </div>
      </div>
    </div>
  );
}

export const brl = (n: number) => "R$ " + (Number.isFinite(n) ? n : 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
export const num = (n: number) => (Number.isFinite(n) ? n : 0).toLocaleString("pt-BR");
