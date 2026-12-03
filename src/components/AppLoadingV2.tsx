/**
 * Esqueleto do visual novo (v2) ao trocar de aba. Mantém a barra lateral e o
 * topo no lugar — com a mesma posição e largura do ShellV2 — enquanto o servidor
 * busca os dados, para a tela não "piscar"/sumir a cada navegação.
 */
export default function AppLoadingV2({ title }: { title?: string }) {
  return (
    <div className="v2" aria-hidden="true">
      <div className="bgx" />
      <div className="shell">
        <nav className="rail" aria-label="Carregando">
          <div className="rlogo">
            <svg viewBox="0 0 24 24">
              <path d="M12 21s7-6.2 7-11a7 7 0 0 0-14 0c0 4.8 7 11 7 11z" fill="none" stroke="#7fe0d4" strokeWidth={2} />
              <circle cx="12" cy="10" r="2.5" fill="none" stroke="#7fe0d4" strokeWidth={2} />
            </svg>
          </div>
          {Array.from({ length: 16 }).map((_, i) => (
            <span key={i} className="nv">
              <span className="v2dot" />
            </span>
          ))}
        </nav>

        <div className="main">
          <div className="top">
            <div>
              <div className="v2sk" style={{ height: 11, width: 92, borderRadius: 6 }} />
              <div className="v2sk" style={{ height: 18, width: 188, borderRadius: 7, marginTop: 7 }} />
            </div>
            <div className="v2sk" style={{ height: 36, width: 250, borderRadius: 999 }} />
          </div>

          {title ? (
            <h2 style={{ fontSize: 24, fontWeight: 500, letterSpacing: "-.01em" }}>{title}</h2>
          ) : (
            <div className="v2sk" style={{ height: 24, width: 200, borderRadius: 8 }} />
          )}
          <div className="v2sk" style={{ height: 12, width: 264, borderRadius: 6, marginTop: 8 }} />

          <div
            style={{ display: "grid", gap: 14, gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", marginTop: 18 }}
          >
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="g">
                <div className="v2sk" style={{ height: 12, width: 90, borderRadius: 6 }} />
                <div className="v2sk" style={{ height: 28, width: 72, borderRadius: 8, marginTop: 12 }} />
                <div className="v2sk" style={{ height: 8, width: "100%", borderRadius: 999, marginTop: 16 }} />
              </div>
            ))}
          </div>

          <div className="g" style={{ marginTop: 14, height: 260 }} />
        </div>
      </div>
    </div>
  );
}
