import FaqV2 from "./FaqV2";

/** Card "O que realmente melhora sua foto" (fica na coluna esquerda da ferramenta). */
export function GeotagBenefitsV2({ items }: { items: string[] }) {
  return (
    <div className="g">
      <h3>O que realmente melhora sua foto no GMB</h3>
      <div className="lab" style={{ fontSize: 11.5, marginTop: 4, lineHeight: 1.5 }}>
        Sejamos transparentes: o Google remove boa parte dos metadados (como o GPS) ao subir a foto. O que de fato ajuda
        é preparar a imagem para performar:
      </div>
      {items.map((b) => (
        <div key={b} className="tk" style={{ gridTemplateColumns: "18px 1fr", fontSize: 12, padding: "7px 0" }}>
          <svg viewBox="0 0 24 24" width={13} height={13} fill="none" stroke="var(--acc)" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
          <span>{b}</span>
        </div>
      ))}
    </div>
  );
}

/** Blocos de apoio abaixo da ferramenta: guia de boa foto, como funciona e dúvidas. */
export function GeotagGuideV2({
  tips,
  steps,
  faq,
}: {
  tips: { title: string; desc: string }[];
  steps: { n: number; title: string; desc: string }[];
  faq: { q: string; a: string }[];
}) {
  return (
    <>
      <div className="g" style={{ marginBottom: 14 }}>
        <h3>Guia de boa foto</h3>
        <div className="lab" style={{ fontSize: 11.5, marginTop: 3 }}>
          A foto que mais ajuda é a que o Google e o cliente entendem bem:
        </div>
        <div className="row c3" style={{ margin: "10px 0 0" }}>
          {tips.map((t) => (
            <div key={t.title} className="s">
              <b style={{ fontSize: 12.5 }}>{t.title}</b>
              <span>{t.desc}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="row c2" style={{ alignItems: "start" }}>
        <div className="g">
          <h3>Como funciona</h3>
          {steps.map((s, i) => (
            <div key={s.n} className="tk" style={{ gridTemplateColumns: "28px 1fr", ...(i === 0 ? { border: 0 } : {}) }}>
              <span className="te a">{s.n}</span>
              <span>
                {s.title}
                <small>{s.desc}</small>
              </span>
            </div>
          ))}
        </div>
        <div className="g">
          <h3>Dúvidas sobre geotag</h3>
          <FaqV2 items={faq} />
        </div>
      </div>
    </>
  );
}
