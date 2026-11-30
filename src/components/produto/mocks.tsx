/* Mocks realistas do produto para as páginas (o "momento" de cada bloco). */

function Panel({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-border bg-white shadow-[0_24px_50px_-28px_rgba(10,33,73,0.28)] ${className}`}>{children}</div>;
}

function Pin({ n, color }: { n: string; color: string }) {
  return (
    <svg width="34" height="34" viewBox="0 0 28 36" style={{ filter: "drop-shadow(0 2px 3px rgba(0,0,0,.28))" }}>
      <path d="M14 0C6.3 0 0 6.3 0 14c0 9.8 12.6 21.1 13.1 21.6.5.5 1.3.5 1.8 0C15.4 35.1 28 23.8 28 14 28 6.3 21.7 0 14 0z" fill={color} />
      <circle cx="14" cy="14" r="8" fill="#fff" />
      <text x="14" y={n.length > 2 ? 17 : 18} textAnchor="middle" fontSize={n.length > 2 ? 8.5 : 11} fontWeight="700" fill={color}>{n}</text>
    </svg>
  );
}

export function RankMapMock() {
  const pins: [string, string, number, number][] = [
    ["1", "#059669", 20, 30], ["2", "#059669", 46, 24], ["7", "#d97706", 72, 28],
    ["5", "#d97706", 32, 54], ["14", "#dc2626", 58, 58], ["20+", "#6b7280", 84, 52],
    ["16", "#dc2626", 24, 80], ["20+", "#6b7280", 68, 82],
  ];
  return (
    <div className="relative h-[330px] overflow-hidden rounded-2xl border border-border bg-white shadow-[0_24px_50px_-28px_rgba(10,33,73,0.28)]">
      <div className="absolute inset-0 opacity-50">
        <div className="absolute left-0 top-[33%] h-2.5 w-full bg-surface-2" />
        <div className="absolute left-0 top-[66%] h-3.5 w-full bg-surface-2" />
        <div className="absolute left-[28%] top-0 h-full w-3 bg-surface-2" />
        <div className="absolute left-[62%] top-0 h-full w-4 bg-surface-2" />
      </div>
      {pins.map(([n, c, x, y], i) => (
        <div key={i} className="absolute -translate-x-1/2 -translate-y-full" style={{ left: `${x}%`, top: `${y}%` }}><Pin n={n} color={c} /></div>
      ))}
      <div className="absolute bottom-4 right-4 flex items-center gap-2.5 rounded-xl border border-border bg-white px-3.5 py-2.5 shadow-lg">
        <span className="grid h-10 w-10 place-items-center rounded-full bg-brand font-display text-[15px] font-extrabold text-white">13º</span>
        <span className="leading-tight">
          <span className="block text-[11px] text-muted">Posição geral</span>
          <span className="block text-[13px] font-bold">13º de 40 empresas</span>
        </span>
      </div>
    </div>
  );
}

export function CompetitorsMock() {
  const rows: [string, string, number, boolean][] = [
    ["1", "Forno di Napoli", 88, false], ["2", "Pizza da Praça", 71, false],
    ["3", "Sua Pizzaria", 58, true], ["4", "Cantina do Bairro", 44, false], ["5", "Pizzaria Bella", 31, false],
  ];
  return (
    <Panel className="p-5">
      <p className="mb-4 text-[13px] font-medium text-muted">Concorrentes · &ldquo;pizzaria em taubaté&rdquo;</p>
      {rows.map(([rk, name, pct, me]) => (
        <div key={name} className={`grid grid-cols-[18px_1fr_80px_44px] items-center gap-3 border-t border-border py-2.5 text-sm first:border-t-0 ${me ? "font-bold text-brand-2" : ""}`}>
          <span className="font-display text-muted">{rk}</span>
          <span className="truncate">{name}</span>
          <span className="h-[7px] overflow-hidden rounded-full bg-surface-2"><span className={`block h-full rounded-full ${me ? "bg-brand-bright" : "bg-brand"}`} style={{ width: `${pct}%` }} /></span>
          <span className="text-right tabular-nums">{pct}%</span>
        </div>
      ))}
    </Panel>
  );
}

export function ReviewReplyMock() {
  return (
    <Panel className="p-5">
      <div className="flex items-start gap-3 border-b border-border pb-4">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-surface-2 text-sm font-bold">MR</span>
        <div className="min-w-0">
          <p className="text-sm font-semibold">Mariana R. <span className="text-[#fbbc05]">★★★★★</span></p>
          <p className="mt-0.5 text-[13px] leading-snug text-muted">Atendimento ótimo e a comida chegou quentinha. Recomendo demais!</p>
        </div>
      </div>
      <div className="mt-4 rounded-xl border border-brand/20 bg-brand/5 p-3.5">
        <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-brand-2">
          <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2l2 5 5 .5-3.8 3.3 1.2 5-4.4-2.7L7.4 15.8 8.6 10.8 4.8 7.5 9.8 7z" /></svg>
          Resposta gerada no seu tom
        </p>
        <p className="text-[13px] leading-snug">Que alegria, Mariana! Obrigado pela confiança — a gente caprichou pra te atender bem. Volte sempre!</p>
      </div>
      <div className="mt-3 flex justify-end gap-2">
        <span className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium">Editar</span>
        <span className="rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white">Enviar resposta</span>
      </div>
    </Panel>
  );
}

export function PerfChartMock() {
  const bars = [38, 58, 50, 72, 64, 82, 92];
  return (
    <Panel className="p-5">
      <div className="flex items-center justify-between">
        <div><p className="text-sm font-bold">Desempenho</p><p className="text-[11px] text-muted">Últimos 30 dias</p></div>
        <span className="rounded-lg bg-brand px-3 py-1.5 text-[11px] font-semibold text-white">Exportar</span>
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2">
        {[["Visualizações", "4.812", "+22%"], ["Contatos", "318", "+15%"], ["Rotas", "1.204", "+9%"]].map(([t, v, d]) => (
          <div key={t} className="rounded-xl border border-border p-2.5">
            <p className="truncate text-[10px] text-muted">{t}</p>
            <p className="mt-0.5 text-base font-extrabold tabular-nums">{v}</p>
            <p className="text-[10px] font-semibold text-brand-2">{d}</p>
          </div>
        ))}
      </div>
      <div className="mt-3 flex h-24 items-end gap-2 rounded-xl border border-border p-3">
        {bars.map((b, i) => <div key={i} className="flex-1 rounded-t bg-gradient-to-t from-brand to-brand-bright" style={{ height: `${b}%` }} />)}
      </div>
    </Panel>
  );
}

export function LeadsMock() {
  const rows = [
    ["Imobiliária Centro", "Taubaté · SP", "4,6"],
    ["Lar & Cia Imóveis", "Taubaté · SP", "4,8"],
    ["Prime Negócios", "Taubaté · SP", "4,3"],
    ["Casa Nova Imóveis", "Taubaté · SP", "4,7"],
  ];
  return (
    <Panel className="p-5">
      <p className="mb-3 text-[13px] font-medium text-muted">Buscar leads · &ldquo;imobiliária em taubaté&rdquo;</p>
      {rows.map(([n, c, r]) => (
        <div key={n} className="flex items-center gap-3 border-t border-border py-2.5 text-sm first:border-t-0">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-surface-2 text-xs font-bold">{n[0]}</span>
          <span className="min-w-0 flex-1"><span className="block truncate font-medium">{n}</span><span className="block text-[12px] text-muted">{c}</span></span>
          <span className="text-[12px] font-semibold text-[#fbbc05]">{r} ★</span>
          <span className="rounded-lg border border-border px-2.5 py-1 text-[11px] font-medium">Ver</span>
        </div>
      ))}
    </Panel>
  );
}

export function ReportMock() {
  return (
    <Panel className="overflow-hidden">
      <div className="flex items-center justify-between border-b border-border bg-surface-2 px-4 py-2.5">
        <span className="text-[12px] font-semibold">Relatório · Floricultura Sbo</span>
        <span className="text-[11px] text-muted">PDF com sua marca</span>
      </div>
      <div className="space-y-3 p-5">
        <div className="grid grid-cols-3 gap-2">
          {[["Saúde", "82"], ["Avaliações", "4,8"], ["Ranking", "13º"]].map(([t, v]) => (
            <div key={t} className="rounded-xl border border-border p-2.5 text-center">
              <p className="font-display text-xl font-extrabold">{v}</p><p className="text-[10px] text-muted">{t}</p>
            </div>
          ))}
        </div>
        <div className="h-20 rounded-xl border border-border p-3"><div className="flex h-full items-end gap-1.5">{[40, 55, 48, 66, 72, 80].map((b, i) => <div key={i} className="flex-1 rounded-t bg-brand/70" style={{ height: `${b}%` }} />)}</div></div>
        <div className="space-y-1.5">{["Perfil otimizado", "Avaliações respondidas", "Posição em evolução"].map((t) => (
          <p key={t} className="flex items-center gap-2 text-[12px]"><svg className="h-3.5 w-3.5 text-brand-2" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M20 6 9 17l-5-5" /></svg>{t}</p>
        ))}</div>
      </div>
    </Panel>
  );
}

export function PostMock() {
  return (
    <Panel className="p-5">
      <p className="mb-3 text-[13px] font-medium text-muted">Nova postagem · agendar</p>
      <div className="rounded-xl border border-border p-3">
        <div className="mb-2 h-20 rounded-lg bg-gradient-to-br from-brand/30 to-brand-bright/30" />
        <p className="text-[13px] font-medium">Promoção de inverno: buquês a partir de R$ 59,90</p>
        <p className="mt-1 text-[12px] text-muted">Válido até domingo · Flores & Cia</p>
      </div>
      <div className="mt-3 flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-[12px] text-muted"><svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></svg>Quarta, 09:00</span>
        <span className="rounded-lg bg-brand px-3 py-1.5 text-[11px] font-semibold text-white">Agendar</span>
      </div>
    </Panel>
  );
}

export function AuditMock() {
  return (
    <Panel className="p-5">
      <div className="flex items-center gap-4">
        <div className="relative grid h-24 w-24 shrink-0 place-items-center">
          <svg className="h-24 w-24 -rotate-90" viewBox="0 0 36 36"><circle cx="18" cy="18" r="15.5" fill="none" stroke="#eef1f5" strokeWidth="4" /><circle cx="18" cy="18" r="15.5" fill="none" stroke="#0d9488" strokeWidth="4" strokeLinecap="round" strokeDasharray="97.4" strokeDashoffset="17.5" /></svg>
          <span className="absolute font-display text-2xl font-extrabold">82</span>
        </div>
        <div className="space-y-1.5 text-sm">
          {[["Categoria principal", "ok"], ["Horário completo", "ok"], ["Fotos recentes", "falta"], ["Descrição com SEO", "falta"]].map(([t, s]) => (
            <p key={t} className="flex items-center gap-2">
              {s === "ok" ? <svg className="h-4 w-4 text-brand-2" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M20 6 9 17l-5-5" /></svg>
                : <svg className="h-4 w-4 text-accent" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M18 6 6 18M6 6l12 12" /></svg>}
              {t}
            </p>
          ))}
        </div>
      </div>
    </Panel>
  );
}

export function ProtectionMock2() {
  return (
    <Panel className="p-5">
      <div className="flex items-center gap-2">
        <span className="grid h-8 w-8 place-items-center rounded-xl bg-brand/10 text-brand-2"><svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></svg></span>
        <p className="text-sm font-semibold">Proteção do Perfil · Floricultura Sbo</p>
        <span className="ml-auto inline-flex h-5 w-9 items-center rounded-full bg-brand"><span className="ml-auto mr-0.5 h-4 w-4 rounded-full bg-white" /></span>
      </div>
      <div className="mt-3 flex items-start gap-2 rounded-xl border border-accent/30 bg-accent/5 px-3.5 py-2.5 text-[13px]">
        <svg className="mt-0.5 h-4 w-4 shrink-0 text-accent" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" /><path d="M12 9v4M12 17h.01" /></svg>
        <div><p className="font-medium">Alteração revertida · hoje</p><p className="text-muted">Alguém trocou o site e o telefone — voltamos ao correto.</p></div>
      </div>
      <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-brand/20 bg-brand/5 px-3.5 py-2.5 text-[13px]">
        <svg className="h-4 w-4 text-brand-2" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M20 6 9 17l-5-5" /></svg>
        Perfil verificado todo dia
      </div>
    </Panel>
  );
}
