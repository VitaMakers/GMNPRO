"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import type { Task } from "@/lib/v2types";
import type { ActivityType } from "./types";

/** Muda a cada "repetir animação de entrada"; 0 = sem animação. */
export const IntroCtx = createContext(0);

const reduced = () => typeof document !== "undefined" && !!document.querySelector(".v2.rm");

/** Número que conta até o valor (como na prévia). Respeita "reduzir movimento". */
export function CountUp({ value, format }: { value: number; format?: (n: number) => string }) {
  const run = useContext(IntroCtx);
  const [shown, setShown] = useState(value);
  const cur = useRef(0);
  const lastRun = useRef(-1);
  useEffect(() => {
    const from = lastRun.current !== run ? 0 : cur.current;
    lastRun.current = run;
    if (run === 0 || reduced() || from === value) { cur.current = value; setShown(value); return; }
    const t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / 1100);
      const v = from + (value - from) * (1 - Math.pow(1 - p, 3));
      cur.current = v;
      setShown(p < 1 ? v : value);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, run]);
  const f = format ?? ((n: number) => Math.round(n).toLocaleString("pt-BR"));
  return <>{f(shown === value ? value : Math.round(shown))}</>;
}

const P = {
  vid: <path d="M3 7h12v10H3zM15 10l6-3v10l-6-3" />,
  star: <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" />,
  post: (<><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M3 10h18M8 2v4M16 2v4" /></>),
  sh: <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />,
  up: <path d="M3 17l6-6 4 4 8-8M15 7h6v6" />,
  dn: <path d="M3 7l6 6 4-4 8 8M15 17h6v-6" />,
  al: (<><path d="M12 8v5M12 17h.01" /><circle cx="12" cy="12" r="9" /></>),
  ok: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  grid: (<><circle cx="6" cy="6" r="1.6" /><circle cx="12" cy="6" r="1.6" /><circle cx="18" cy="6" r="1.6" /><circle cx="6" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="18" cy="12" r="1.6" /><circle cx="6" cy="18" r="1.6" /><circle cx="12" cy="18" r="1.6" /><circle cx="18" cy="18" r="1.6" /></>),
};

export function TaskIcon({ tipo }: { tipo: Task["tipo"] | "postagem" }) {
  return <svg viewBox="0 0 24 24">{tipo === "reuniao" ? P.vid : tipo === "resposta" ? P.star : tipo === "post" || tipo === "postagem" ? P.post : P.ok}</svg>;
}

export function ActIcon({ type, tom }: { type: ActivityType | "tarefa"; tom?: string }) {
  const k = type === "post_ok" ? P.post : type === "post_err" ? P.al : type === "protecao" ? P.sh : type === "ranking" ? P.grid : type === "tarefa" ? P.ok : tom === "a" ? P.dn : P.up;
  return <svg viewBox="0 0 24 24">{k}</svg>;
}

export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <span className={`sw${on ? "" : " off"}`} role="switch" aria-checked={on} aria-label={label} tabIndex={0}
      onClick={() => onChange(!on)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onChange(!on); } }} />
  );
}

/** Curva suave entre pontos (igual à prévia). */
export function smooth(p: [number, number][]): string {
  if (p.length === 0) return "";
  let d = `M${p[0][0]} ${p[0][1]}`;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i], b = p[i + 1], m = (a[0] + b[0]) / 2;
    d += ` C${m} ${a[1]} ${m} ${b[1]} ${b[0]} ${b[1]}`;
  }
  return d;
}

export const fmtK = (n: number) =>
  n >= 1e6 ? (n / 1e6).toFixed(1).replace(".", ",") + " mi" : n >= 1e4 ? (n / 1e3).toFixed(1).replace(".", ",").replace(",0", "") + " mil" : Math.round(n).toLocaleString("pt-BR");
