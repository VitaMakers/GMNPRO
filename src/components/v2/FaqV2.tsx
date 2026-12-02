"use client";

import { useState } from "react";
import "./faq.css";

/** Perguntas e respostas que abrem e fecham (linhas `.cli` + botão `.rb` da prévia). */
export default function FaqV2({ items }: { items: { q: string; a: string }[] }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <>
      {items.map((it, i) => (
        <div key={it.q}>
          <button
            type="button"
            className={`cli fq${open === i ? " op" : ""}`}
            style={{ gridTemplateColumns: "1fr auto" }}
            aria-expanded={open === i}
            onClick={() => setOpen(open === i ? null : i)}
          >
            <span>{it.q}</span>
            <span className="rb">+</span>
          </button>
          {open === i && <div className="fq-a">{it.a}</div>}
        </div>
      ))}
    </>
  );
}
