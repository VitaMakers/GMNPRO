"use client";

import { useState } from "react";

/** "Dúvidas sobre a análise": perguntas que abrem ao clicar (visual novo). */
export default function ChecklistFaqV2({ items }: { items: { q: string; a: string }[] }) {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div className="g">
      <h3>Dúvidas sobre a análise</h3>
      {items.map((it, i) => {
        const on = open === i;
        return (
          <div
            key={it.q}
            className="cli"
            style={{ gridTemplateColumns: "1fr auto", cursor: "pointer", marginTop: i ? 0 : 6 }}
            onClick={() => setOpen(on ? null : i)}
            role="button"
            aria-expanded={on}
            tabIndex={0}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpen(on ? null : i); } }}
          >
            <span style={{ fontSize: 12.5 }}>
              {it.q}
              {on && <small style={{ fontSize: 11.5, lineHeight: 1.5, marginTop: 3 }}>{it.a}</small>}
            </span>
            <span className="rb">{on ? "–" : "+"}</span>
          </div>
        );
      })}
    </div>
  );
}
