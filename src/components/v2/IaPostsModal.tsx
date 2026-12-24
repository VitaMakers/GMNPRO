"use client";

import { useEffect, useState } from "react";
import { Modal, Seg } from "./ui";
import { v2Create, v2List, v2Update } from "@/lib/v2store";
import { TONES, buildSlots, type BrandVoice } from "@/lib/aiPosts";

type SavedVoice = BrandVoice & { location: string };

interface Result {
  created: number;
  requested: number;
  withPhoto: number;
  fromReviews: number;
  offerUsed: boolean;
  remaining: number;
  skipped: { slot: string; reason: string }[];
}

/** Voz da marca salva para o perfil ({} quando não há). */
export async function loadVoice(location: string): Promise<{ id: string | null; voice: BrandVoice }> {
  const { rows } = await v2List<SavedVoice>("brand_voice");
  const row = rows.find((r) => r.data.location === location);
  return { id: row?.id ?? null, voice: row?.data ?? {} };
}

export default function IaPostsModal({ onClose, location, title, busyDays, onCreated }: {
  onClose: () => void;
  location: string;
  title: string;
  busyDays: Set<string>;
  onCreated: () => Promise<void> | void;
}) {
  const [voiceId, setVoiceId] = useState<string | null>(null);
  const [voice, setVoice] = useState<BrandVoice>({});
  const [ready, setReady] = useState(false);
  const [perWeek, setPerWeek] = useState<"1" | "2" | "3">("2");
  const [time, setTime] = useState("10:00");
  const [useReviews, setUseReviews] = useState(true);
  const [useDates, setUseDates] = useState(true);
  const [usePhotos, setUsePhotos] = useState(true);
  const [offer, setOffer] = useState("");
  const [offerUntil, setOfferUntil] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [result, setResult] = useState<Result | null>(null);

  useEffect(() => {
    let on = true;
    loadVoice(location).then((r) => {
      if (!on) return;
      setVoiceId(r.id);
      setVoice(r.voice);
      setReady(true);
    });
    return () => { on = false; };
  }, [location]);

  const slots = buildSlots(Number(perWeek) as 1 | 2 | 3, time || "10:00", busyDays);
  const set = (k: keyof BrandVoice) => (e: { target: { value: string } }) => setVoice((v) => ({ ...v, [k]: e.target.value }));

  async function create() {
    setErr("");
    setBusy(true);
    try {
      const data: SavedVoice = { location, tom: voice.tom, publico: voice.publico, diferenciais: voice.diferenciais, evitar: voice.evitar, emoji: voice.emoji === true, exemplo: voice.exemplo };
      if (voiceId) await v2Update("brand_voice", voiceId, data);
      else setVoiceId((await v2Create("brand_voice", data)).id);

      const res = await fetch("/api/ai/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "month", location, voice, slots: slots.map((s) => s.toISOString()), useReviews, useDates, usePhotos, offer, offerUntil }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.detail || "Não foi possível criar as postagens agora. Confira o calendário antes de tentar de novo.");
      setResult(j as Result);
      await onCreated();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Não foi possível criar as postagens agora.");
    } finally {
      setBusy(false);
    }
  }

  // Enquanto a IA trabalha, a janela não fecha por engano.
  const close = () => { if (!busy) onClose(); };

  if (result) {
    return (
      <Modal open onClose={close} title={`${result.created} ${result.created === 1 ? "rascunho criado" : "rascunhos criados"}`} sub="Nada foi para o Google. Leia cada texto, confira a foto e aprove no calendário.">
        <ul style={{ fontSize: 12.5, lineHeight: 1.7, margin: "10px 0 0", paddingLeft: 18 }}>
          <li>{result.withPhoto} com foto da sua galeria. A IA não vê a imagem, então confira se combina com o texto.</li>
          {result.fromReviews > 0 && <li>{result.fromReviews} com trecho real de avaliação 5 estrelas.</li>}
          {offer.trim() && !result.offerUsed && <li>A oferta não entrou: confira a validade e o texto.</li>}
          <li>Restam {result.remaining} textos com IA neste mês.</li>
        </ul>
        {result.skipped.length > 0 && (
          <div className="xnote w" style={{ marginTop: 10 }}>
            {result.skipped.length} {result.skipped.length === 1 ? "texto foi barrado" : "textos foram barrados"} na conferência e não {result.skipped.length === 1 ? "entrou" : "entraram"}:
            {result.skipped.map((s) => <div key={s.slot}>· {new Date(s.slot).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}: {s.reason}</div>)}
          </div>
        )}
        <button type="button" className="btn a xbtn" style={{ marginTop: 14 }} onClick={onClose}>Ver rascunhos</button>
      </Modal>
    );
  }

  return (
    <Modal open onClose={close} width={560} title="Criar postagens do mês com IA" sub={`${title}. A IA usa os dados reais do perfil e cria rascunhos para você aprovar.`}>
      <fieldset disabled={busy || !ready} style={{ border: 0, padding: 0, margin: 0 }}>
        <span className="fl">Postagens por semana</span>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginTop: 5 }}>
          <Seg value={perWeek} onChange={setPerWeek} options={[{ value: "1", label: "1" }, { value: "2", label: "2" }, { value: "3", label: "3" }]} />
          <label style={{ display: "flex", alignItems: "center", gap: 6 }} className="lab">às <input type="time" className="inp xinp" style={{ width: 125 }} value={time} onChange={(e) => setTime(e.target.value)} /></label>
          <span className="lab">{slots.length} postagens{slots.length ? `, de ${slots[0].toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })} a ${slots[slots.length - 1].toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}` : ""}</span>
        </div>

        <label><span className="fl">Coisas reais da empresa (só o que é verdade, uma por linha)</span>
          <textarea className="inp xinp" rows={3} maxLength={1000} value={voice.diferenciais ?? ""} onChange={set("diferenciais")} placeholder={"Ex.: Mostramos a peça velha antes de trocar\nO dono atende no balcão desde a abertura\nEstacionamento próprio"} /></label>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: "0 10px" }}>
          <label><span className="fl">Tom da marca</span>
            <input className="inp xinp" maxLength={200} value={voice.tom ?? ""} onChange={set("tom")} placeholder="Escolha abaixo ou escreva" />
            <span style={{ display: "flex", gap: 5, marginTop: 5, flexWrap: "wrap" }}>
              {TONES.map((t) => (
                <button key={t.label} type="button" className={`btn xbtn ${voice.tom === t.tom ? "a" : "l"}`} style={{ padding: "5px 11px", fontSize: 11 }} aria-pressed={voice.tom === t.tom} onClick={() => setVoice((v) => ({ ...v, tom: v.tom === t.tom ? "" : t.tom }))}>{t.label}</button>
              ))}
            </span></label>
          <label><span className="fl">Quem são os clientes</span>
            <input className="inp xinp" maxLength={300} value={voice.publico ?? ""} onChange={set("publico")} placeholder="Ex.: famílias do bairro" /></label>
        </div>
        <label><span className="fl">Um texto escrito por você (opcional, deixa bem menos com cara de IA)</span>
          <textarea className="inp xinp" rows={3} maxLength={1200} value={voice.exemplo ?? ""} onChange={set("exemplo")} placeholder="Cole uma mensagem ou legenda sua. A IA imita o seu jeito de falar, não as informações." style={{ resize: "vertical" }} /></label>
        <label><span className="fl">O que evitar</span>
          <input className="inp xinp" maxLength={300} value={voice.evitar ?? ""} onChange={set("evitar")} placeholder="Ex.: não falar de preço" /></label>

        <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 10 }}>
          <label><span className="fl">Oferta do mês (opcional)</span>
            <input className="inp xinp" maxLength={400} value={offer} onChange={(e) => setOffer(e.target.value)} placeholder="Escreva as condições exatas" /></label>
          <label><span className="fl">Válida até</span>
            <input type="date" className="inp xinp" value={offerUntil} onChange={(e) => setOfferUntil(e.target.value)} /></label>
        </div>

        <div style={{ display: "grid", gap: 6, marginTop: 12, fontSize: 12.5 }}>
          <label><input type="checkbox" checked={usePhotos} onChange={(e) => setUsePhotos(e.target.checked)} /> Sugerir fotos da galeria do perfil</label>
          <label><input type="checkbox" checked={useReviews} onChange={(e) => setUseReviews(e.target.checked)} /> Usar trechos de avaliações 5 estrelas</label>
          <label><input type="checkbox" checked={useDates} onChange={(e) => setUseDates(e.target.checked)} /> Aproveitar datas comemorativas</label>
          <label><input type="checkbox" checked={voice.emoji === true} onChange={(e) => setVoice((v) => ({ ...v, emoji: e.target.checked }))} /> Usar emoji (1 ou 2 por texto)</label>
        </div>
      </fieldset>
      <button type="button" className="btn a xbtn" style={{ marginTop: 14 }} onClick={create} disabled={busy || !ready || !slots.length}>
        {busy ? "Escrevendo e conferindo… pode levar 1 a 2 minutos" : `Criar ${slots.length} rascunhos`}
      </button>
      {err && <div className="xnote b" role="alert" style={{ marginTop: 10 }}>{err}</div>}
    </Modal>
  );
}
