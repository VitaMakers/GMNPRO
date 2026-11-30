// Card de perfil do Google (ilustrativo) para o hero.
const G = "Google".split("");
const G_COLORS = ["#4285F4", "#EA4335", "#FBBC05", "#4285F4", "#34A853", "#EA4335"];

function ActionIcon({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <div className="flex flex-col items-center gap-1.5 text-[11px] font-semibold text-[#1a73e8]">
      <span className="grid h-10 w-10 place-items-center rounded-full border border-[#dadce0]">{children}</span>
      {label}
    </div>
  );
}

export default function GoogleProfileCard() {
  return (
    <div className="mx-auto w-full max-w-[340px] overflow-hidden rounded-[22px] border border-border bg-white shadow-[0_40px_70px_-26px_rgba(10,33,73,0.35)]">
      <div className="flex items-center gap-2 border-b border-[#f1f1f1] px-4 pb-2.5 pt-3 text-[12px] font-semibold text-[#70757a]">
        <span className="text-[14px] font-bold">
          {G.map((c, i) => (
            <span key={i} style={{ color: G_COLORS[i] }}>{c}</span>
          ))}
        </span>
        <span>· Perfil da empresa</span>
      </div>
      <div className="h-[150px] bg-[linear-gradient(135deg,#caa06a,#8a5a2b_55%,#5b3a18)]" />
      <div className="px-4 pb-1 pt-3">
        <h3 className="font-display text-[19px] font-bold">Seu Negócio</h3>
        <div className="mt-0.5 flex items-center gap-1.5 text-[13px]">
          <span className="font-bold">4,8</span>
          <span className="tracking-[1px] text-[#fbbc05]">★★★★★</span>
          <span className="text-[#70757a]">(320)</span>
        </div>
        <p className="mt-0.5 text-[12.5px] text-[#70757a]">Cafeteria · Serviços profissionais</p>
      </div>
      <div className="flex justify-between px-5 pb-2.5 pt-3.5">
        <ActionIcon label="Ligar"><svg width="18" height="18" viewBox="0 0 24 24" fill="#1a73e8"><path d="M6.6 10.8c1.4 2.8 3.8 5.1 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1C10.6 21 3 13.4 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.2.2 2.4.6 3.6.1.4 0 .8-.2 1l-2.3 2.2z" /></svg></ActionIcon>
        <ActionIcon label="Mensagem"><svg width="18" height="18" viewBox="0 0 24 24" fill="#1a73e8"><path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z" /></svg></ActionIcon>
        <ActionIcon label="Rotas"><svg width="18" height="18" viewBox="0 0 24 24" fill="#1a73e8"><path d="M21.7 11.3 12.7 2.3c-.4-.4-1-.4-1.4 0l-9 9c-.4.4-.4 1 0 1.4l9 9c.4.4 1 .4 1.4 0l9-9c.4-.4.4-1 0-1.4zM14 14.5V12h-4v3H8v-4c0-.6.4-1 1-1h5V7.5l3.5 3.5-3.5 3.5z" /></svg></ActionIcon>
        <ActionIcon label="Site"><svg width="18" height="18" viewBox="0 0 24 24" fill="#1a73e8"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm6.9 6h-3c-.3-1.3-.8-2.5-1.4-3.6A8 8 0 0 1 18.9 8zM12 4c.8 1.2 1.5 2.5 1.9 4h-3.8c.4-1.5 1.1-2.8 1.9-4zM4.3 14a8 8 0 0 1 0-4h3.4a16 16 0 0 0 0 4H4.3zm.8 2h3c.3 1.3.8 2.5 1.4 3.6A8 8 0 0 1 5.1 16zm3-8h-3a8 8 0 0 1 4.4-3.6C8.8 5.5 8.3 6.7 8 8zm4 12c-.8-1.2-1.5-2.5-1.9-4h3.8c-.4 1.5-1.1 2.8-1.9 4zm2.3-6h-4.6a14 14 0 0 1 0-4h4.6a14 14 0 0 1 0 4zm.3 5.6c.6-1.1 1.1-2.3 1.4-3.6h3a8 8 0 0 1-4.4 3.6zM16.3 14a16 16 0 0 0 0-4h3.4a8 8 0 0 1 0 4h-3.4z" /></svg></ActionIcon>
      </div>
      <div className="mx-3.5 mb-4 mt-1 flex items-center gap-2 rounded-xl bg-[#e6f4ea] px-3.5 py-2.5 text-[13px] font-semibold text-[#1e8e3e]">
        <span className="grid h-5 w-5 place-items-center rounded-full bg-[#1e8e3e] text-[12px] text-white">✓</span>
        Perfil otimizado com GMN Profile
      </div>
    </div>
  );
}
