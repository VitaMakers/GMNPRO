"use client";

import { useState } from "react";

/** Botão "Copiar" do visual novo (`.btn.a`). */
export default function CopyBtnV2({ text, label = "Copiar" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="btn a"
      style={{ cursor: "pointer" }}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 1800);
        } catch {
          /* ignora */
        }
      }}
    >
      {done ? "Copiado" : label}
    </button>
  );
}
