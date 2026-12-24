"use client";

import { useEffect, useRef, useState } from "react";
import { Modal } from "./ui";

const W = 1200;
const H = 900; // 4:3, o enquadramento que o Google usa nas postagens

/** Enquadra a foto em 4:3: arrastar para mover, controle para aproximar. */
export default function CropPhotoModal({ src, onClose, onDone }: { src: File | string; onClose: () => void; onDone: (f: File) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0.5, y: 0.5 }); // 0 = início, 1 = fim
  const [err, setErr] = useState("");
  const drag = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const url = typeof src === "string" ? src : URL.createObjectURL(src);
    let on = true;
    const el = new Image();
    if (typeof src === "string") el.crossOrigin = "anonymous";
    el.onload = () => { if (on) setImg(el); };
    el.onerror = () => { if (on) setErr("Não foi possível abrir esta foto para enquadrar."); };
    el.src = url;
    return () => { on = false; if (typeof src !== "string") URL.revokeObjectURL(url); };
  }, [src]);

  const scale = img ? Math.max(W / img.naturalWidth, H / img.naturalHeight) * zoom : 1;
  const free = img ? { x: img.naturalWidth * scale - W, y: img.naturalHeight * scale - H } : { x: 0, y: 0 };

  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx || !img) return;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, W, H);
    ctx.drawImage(img, -free.x * pos.x, -free.y * pos.y, img.naturalWidth * scale, img.naturalHeight * scale);
  }, [img, scale, free.x, free.y, pos]);

  const clamp = (n: number) => Math.min(1, Math.max(0, n));
  const move = (dx: number, dy: number) =>
    setPos((p) => ({ x: free.x > 1 ? clamp(p.x - dx / free.x) : 0.5, y: free.y > 1 ? clamp(p.y - dy / free.y) : 0.5 }));

  function save() {
    try {
      canvas.current!.toBlob((b) => {
        if (!b) return setErr("Não foi possível salvar o enquadramento.");
        onDone(new File([b], "foto-enquadrada.jpg", { type: "image/jpeg" }));
      }, "image/jpeg", 0.9);
    } catch {
      setErr("Não foi possível salvar o enquadramento.");
    }
  }

  return (
    <Modal open onClose={onClose} title="Enquadrar foto" sub="Arraste a foto para escolher o que aparece na postagem.">
      <canvas
        ref={canvas}
        width={W}
        height={H}
        tabIndex={0}
        role="img"
        aria-label="Foto. Arraste ou use as setas do teclado para mover."
        style={{ width: "100%", borderRadius: 12, marginTop: 10, cursor: "grab", touchAction: "none", background: "var(--sub)", display: "block" }}
        onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          const k = W / e.currentTarget.clientWidth;
          move((e.clientX - drag.current.x) * k, (e.clientY - drag.current.y) * k);
          drag.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={() => { drag.current = null; }}
        onPointerCancel={() => { drag.current = null; }}
        onKeyDown={(e) => {
          const d = ({ ArrowLeft: [40, 0], ArrowRight: [-40, 0], ArrowUp: [0, 40], ArrowDown: [0, -40] } as Record<string, [number, number]>)[e.key];
          if (d) { e.preventDefault(); move(...d); }
        }}
      />
      <label style={{ display: "block" }}>
        <span className="fl">Aproximar</span>
        <input type="range" min={1} max={3} step={0.02} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} style={{ width: "100%" }} />
      </label>
      {err && <div className="xnote b" role="alert" style={{ marginTop: 8 }}>{err}</div>}
      <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
        <button type="button" className="btn a xbtn" onClick={save} disabled={!img}>Usar assim</button>
        <button type="button" className="btn l xbtn" onClick={onClose}>Cancelar</button>
      </div>
    </Modal>
  );
}
