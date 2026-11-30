// Mock do painel de Proteção do Perfil para a landing.
export default function MockProtection() {
  return (
    <div className="relative mx-auto max-w-md rounded-3xl border border-border bg-white p-5 card-soft">
      <div className="flex items-center gap-2">
        <span className="grid h-8 w-8 place-items-center rounded-xl bg-brand/10 text-brand-2">
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          </svg>
        </span>
        <div>
          <p className="text-sm font-semibold">Proteção do Perfil</p>
          <p className="text-[11px] text-muted">Floricultura Sbo · Google</p>
        </div>
        <span className="ml-auto inline-flex h-6 w-11 items-center rounded-full bg-brand">
          <span className="ml-auto mr-0.5 h-5 w-5 rounded-full bg-white shadow" />
        </span>
      </div>

      <div className="mt-4 flex items-center justify-between rounded-xl border border-border bg-surface-2/50 px-3 py-2.5">
        <span className="text-xs font-medium">Reverter automaticamente</span>
        <span className="inline-flex h-5 w-9 items-center rounded-full bg-brand">
          <span className="ml-auto mr-0.5 h-4 w-4 rounded-full bg-white shadow" />
        </span>
      </div>

      <div className="mt-3 flex items-start gap-2 rounded-xl border border-accent/30 bg-accent/5 px-3 py-2.5">
        <svg className="mt-0.5 h-4 w-4 shrink-0 text-accent" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
          <path d="M12 9v4M12 17h.01" />
        </svg>
        <div className="text-xs">
          <p className="font-medium text-foreground">Alteração revertida · hoje</p>
          <p className="text-muted">Alguém trocou o site e o telefone — voltamos ao correto.</p>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-2 rounded-xl border border-brand/20 bg-brand/5 px-3 py-2.5 text-xs">
        <svg className="h-4 w-4 text-brand-2" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M20 6 9 17l-5-5" />
        </svg>
        <span className="text-foreground">Perfil protegido e verificado todo dia.</span>
      </div>
    </div>
  );
}
