/* Mais mocks para as páginas de produto (onda 2 + recursos novos). */

function Panel({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-border bg-white shadow-[0_24px_50px_-28px_rgba(10,33,73,0.28)] ${className}`}>{children}</div>;
}

function Bars({ data, me }: { data: [string, number][]; me?: string }) {
  return (
    <div className="space-y-2.5">
      {data.map(([t, v]) => (
        <div key={t} className={`grid grid-cols-[1fr_90px_42px] items-center gap-3 text-sm ${t === me ? "font-bold text-brand-2" : ""}`}>
          <span className="truncate">{t}</span>
          <span className="h-[7px] overflow-hidden rounded-full bg-surface-2"><span className={`block h-full rounded-full ${t === me ? "bg-brand-bright" : "bg-brand"}`} style={{ width: `${v}%` }} /></span>
          <span className="text-right tabular-nums">{v}%</span>
        </div>
      ))}
    </div>
  );
}

export function CategoriesMock() {
  return (
    <Panel className="p-5">
      <p className="mb-4 text-[13px] font-medium text-muted">Categorias na sua região</p>
      <Bars data={[["Pizzaria", 100], ["Restaurante", 64], ["Delivery de comida", 48], ["Cafeteria", 22]]} me="Pizzaria" />
      <p className="mt-4 rounded-xl border border-brand/20 bg-brand/5 px-3.5 py-2.5 text-[12px]">Sua categoria principal bate com a dos concorrentes melhor posicionados.</p>
    </Panel>
  );
}

export function SentimentMock() {
  return (
    <Panel className="p-5">
      <p className="mb-3 text-[13px] font-medium text-muted">O que as avaliações revelam</p>
      <div className="grid grid-cols-2 gap-2 text-sm">
        {[["Atendimento", "+42"], ["Qualidade", "+31"], ["Tempo de espera", "-12"], ["Preço", "+8"]].map(([t, v]) => (
          <div key={t} className="rounded-xl border border-border p-3"><p className="text-[12px] text-muted">{t}</p><p className={`font-display text-lg font-extrabold ${v.startsWith("-") ? "text-accent" : "text-brand-2"}`}>{v}</p></div>
        ))}
      </div>
      <p className="mt-3 text-[12px] text-muted">Temas mais citados pelos seus clientes, dos elogios às reclamações.</p>
    </Panel>
  );
}

export function EvolutionMock() {
  const pts = [30, 44, 40, 58, 66, 62, 78, 82];
  const d = pts.map((p, i) => `${(i / (pts.length - 1)) * 100},${100 - p}`).join(" ");
  return (
    <Panel className="p-5">
      <div className="flex items-center justify-between"><p className="text-sm font-bold">Evolução da saúde</p><span className="text-[11px] font-semibold text-brand-2">+24 em 60 dias</span></div>
      <div className="mt-3 h-36">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full">
          <polyline points={d} fill="none" stroke="#0d9488" strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinecap="round" strokeLinejoin="round" />
          <polyline points={`0,100 ${d} 100,100`} fill="url(#g)" opacity="0.15" />
          <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0d9488" /><stop offset="1" stopColor="#0d9488" stopOpacity="0" /></linearGradient></defs>
        </svg>
      </div>
      <p className="text-[12px] text-muted">Histórico da nota a cada análise, com exportação em PDF.</p>
    </Panel>
  );
}

export function KeywordsMock() {
  const rows: [string, number, string][] = [
    ["pizzaria perto de mim", 1240, "+18%"], ["pizza em taubaté", 860, "+9%"],
    ["rodízio de pizza", 540, "+31%"], ["pizza delivery taubaté", 420, "-4%"],
  ];
  return (
    <Panel className="p-5">
      <p className="mb-3 text-[13px] font-medium text-muted">Termos que levaram ao seu perfil</p>
      {rows.map(([k, v, d]) => (
        <div key={k} className="flex items-center gap-3 border-t border-border py-2.5 text-sm first:border-t-0">
          <span className="min-w-0 flex-1 truncate">{k}</span>
          <span className="tabular-nums text-muted">{v.toLocaleString("pt-BR")}</span>
          <span className={`w-12 text-right text-[12px] font-semibold ${d.startsWith("-") ? "text-accent" : "text-brand-2"}`}>{d}</span>
        </div>
      ))}
    </Panel>
  );
}

export function LocaisMock() {
  const rows = [["Floricultura Sbo", "82", true], ["Horse BBQ", "74", true], ["Espetinhos do Zan", "—", false], ["Facilitoy", "68", true]];
  return (
    <Panel className="p-5">
      <p className="mb-3 text-[13px] font-medium text-muted">Seus perfis · 4 locais</p>
      {rows.map(([n, s, ok]) => (
        <div key={n as string} className="flex items-center gap-3 border-t border-border py-2.5 text-sm first:border-t-0">
          <span className={`h-2 w-2 shrink-0 rounded-full ${ok ? "bg-brand" : "bg-accent"}`} />
          <span className="min-w-0 flex-1 truncate font-medium">{n}</span>
          <span className="text-[12px] text-muted">Saúde</span>
          <span className="w-8 text-right font-display font-extrabold tabular-nums">{s}</span>
        </div>
      ))}
    </Panel>
  );
}

export function GeotagMock() {
  return (
    <Panel className="overflow-hidden">
      <div className="h-40 bg-[linear-gradient(135deg,#b7d8c2,#6aa884_60%,#4b7d5e)]" />
      <div className="flex items-center gap-3 p-4">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand/10 text-brand-2"><svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 22s7-7 7-12a7 7 0 1 0-14 0c0 5 7 12 7 12z" /><circle cx="12" cy="10" r="2.5" /></svg></span>
        <div className="min-w-0"><p className="text-sm font-semibold">foto-vitrine.jpg</p><p className="text-[12px] text-muted">−23.0253, −45.5553 · Taubaté, SP</p></div>
        <span className="ml-auto rounded-lg bg-brand px-3 py-1.5 text-[11px] font-semibold text-white">Aplicar geotag</span>
      </div>
    </Panel>
  );
}

export function ExtensionMock() {
  return (
    <Panel className="p-5">
      <div className="mb-3 flex items-center gap-2 text-[12px] text-muted"><span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" /><span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" /><span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" /><span className="ml-2">Pesquisa Google</span></div>
      <div className="rounded-xl border border-border p-3">
        <p className="text-sm font-semibold">Pizzaria do João</p>
        <p className="text-[12px] text-muted">4,5 ★ (210) · Pizzaria · Taubaté</p>
        <div className="mt-3 rounded-lg border border-brand/20 bg-brand/5 p-2.5">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold text-brand-2"><svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4-4" /></svg>Pré-análise do GMN Profile</p>
          <p className="mt-1 text-[12px]">Nota 61 · faltam fotos recentes e descrição otimizada.</p>
        </div>
      </div>
    </Panel>
  );
}

export function ReviewCardMock() {
  return (
    <Panel className="p-5 text-center">
      <p className="text-sm font-bold">Deixe sua avaliação</p>
      <p className="mt-0.5 text-[12px] text-muted">Floricultura Sbo</p>
      <div className="mx-auto my-4 grid h-28 w-28 place-items-center rounded-xl border border-border">
        <svg viewBox="0 0 100 100" className="h-20 w-20"><rect width="100" height="100" fill="#fff" />
          {Array.from({ length: 10 }).map((_, r) => Array.from({ length: 10 }).map((_, col) => ((r * 7 + col * 3) % 5 < 2 ? <rect key={`${r}-${col}`} x={col * 10} y={r * 10} width="10" height="10" fill="#0a2149" /> : null)))}
        </svg>
      </div>
      <p className="text-[12px] text-muted">Aponte a câmera e avalie em 10 segundos</p>
      <span className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#25D366] px-3 py-1.5 text-[11px] font-semibold text-white">Enviar no WhatsApp</span>
    </Panel>
  );
}

export function ProposalMock() {
  return (
    <Panel className="overflow-hidden">
      <div className="flex items-center justify-between border-b border-border bg-surface-2 px-4 py-2.5"><span className="text-[12px] font-semibold">Proposta comercial</span><span className="text-[11px] text-muted">PDF</span></div>
      <div className="space-y-3 p-5 text-sm">
        <p className="font-semibold">Gestão do Perfil no Google — Pizzaria do João</p>
        {[["Otimização do perfil", "incluso"], ["Postagens (8/mês)", "incluso"], ["Respostas de avaliações", "incluso"], ["Relatório mensal", "incluso"]].map(([t, v]) => (
          <div key={t} className="flex items-center justify-between border-t border-border pt-2.5"><span>{t}</span><span className="text-[12px] font-semibold text-brand-2">{v}</span></div>
        ))}
        <div className="flex items-center justify-between rounded-xl bg-navy px-4 py-3 text-white"><span className="text-[13px]">Investimento mensal</span><span className="font-display text-lg font-extrabold">R$ 790</span></div>
      </div>
    </Panel>
  );
}

export function CategorySearchMock() {
  return (
    <Panel className="p-5">
      <div className="flex items-center gap-2 rounded-xl border border-border px-3 py-2.5 text-sm">
        <svg className="h-4 w-4 text-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4-4" /></svg>
        <span className="text-muted">pizza</span>
      </div>
      <div className="mt-3 space-y-1">
        {["Pizzaria", "Restaurante de pizza", "Delivery de pizza", "Pizza para viagem"].map((c, i) => (
          <div key={c} className={`flex items-center justify-between rounded-lg px-3 py-2 text-sm ${i === 0 ? "bg-brand/10 font-semibold text-brand-2" : ""}`}>
            {c}{i === 0 && <span className="text-[11px]">oficial</span>}
          </div>
        ))}
      </div>
    </Panel>
  );
}

export function PortfolioMock() {
  return (
    <Panel className="p-5">
      <p className="mb-3 text-[13px] font-medium text-muted">Estatísticas do portfólio · 12 perfis</p>
      <div className="grid grid-cols-2 gap-2">
        {[["Locais gerenciados", "12"], ["Avaliações respondidas", "1.284"], ["Saúde média", "76"], ["Postagens no mês", "96"]].map(([t, v]) => (
          <div key={t} className="rounded-xl border border-border p-3"><p className="text-[11px] text-muted">{t}</p><p className="font-display text-xl font-extrabold tabular-nums">{v}</p></div>
        ))}
      </div>
    </Panel>
  );
}
