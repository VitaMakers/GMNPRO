const MENU = ["Agendamento", "Avaliações", "Desempenho", "Ranking", "Prospecção", "Proteção"];
const BARS = [38, 58, 50, 72, 64, 82, 90];

/** Prévia do app numa moldura de navegador — dá peso de "produto real" no hero. */
export default function HeroShowcase() {
  return (
    <div className="relative w-full">
      <div className="overflow-hidden rounded-2xl border border-border bg-white shadow-2xl shadow-slate-300/50">
        <div className="flex items-center gap-2 border-b border-border bg-surface-2 px-4 py-2.5">
          <span className="h-3 w-3 rounded-full bg-[#ff5f57]" />
          <span className="h-3 w-3 rounded-full bg-[#febc2e]" />
          <span className="h-3 w-3 rounded-full bg-[#28c840]" />
          <span className="ml-3 flex-1 truncate rounded-md bg-white px-3 py-1 text-left text-[11px] text-muted">
            app.gmnprofile.com.br/desempenho
          </span>
        </div>
        <div className="flex">
          <aside className="hidden w-48 shrink-0 border-r border-border bg-surface p-3 sm:block">
            <div className="flex items-center gap-2 px-2 pb-3">
              <span className="grid h-6 w-6 place-items-center rounded-md bg-brand text-xs font-bold text-white">G</span>
              <span className="text-sm font-semibold">GMN Profile</span>
            </div>
            {MENU.map((m, i) => (
              <div key={m} className={`rounded-lg px-2.5 py-2 text-[13px] ${i === 2 ? "bg-brand/10 font-semibold text-brand-2" : "text-muted"}`}>
                {m}
              </div>
            ))}
          </aside>
          <div className="flex-1 p-5 text-left">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-bold">Desempenho</p>
                <p className="text-[11px] text-muted">Últimos 30 dias · Floricultura Sbo</p>
              </div>
              <span className="rounded-lg bg-brand px-3 py-1.5 text-[11px] font-semibold text-white">Exportar</span>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2">
              {[
                ["Visualizações", "4.812", "+22%"],
                ["Contatos", "318", "+15%"],
                ["Rotas", "1.204", "+9%"],
              ].map(([t, v, d]) => (
                <div key={t} className="min-w-0 rounded-xl border border-border bg-surface p-2.5">
                  <p className="truncate text-[10px] text-muted">{t}</p>
                  <p className="mt-1 text-base font-extrabold">{v}</p>
                  <p className="text-[10px] font-semibold text-brand-2">{d}</p>
                </div>
              ))}
            </div>
            <div className="mt-4 rounded-xl border border-border bg-surface p-4">
              <p className="mb-3 text-[11px] font-semibold text-muted">Visualizações por dia</p>
              <div className="flex h-28 items-end gap-2">
                {BARS.map((b, i) => (
                  <div key={i} className="flex-1 rounded-t bg-gradient-to-t from-brand to-brand-bright" style={{ height: `${b}%` }} />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
