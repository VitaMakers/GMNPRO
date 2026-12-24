"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import ScheduleCalendar from "@/components/ScheduleCalendar";
import DateTimePicker, { markedDaysFromPosts } from "@/components/DateTimePicker";
import { useActiveProfile, initActiveProfile } from "@/lib/profileStore";
import GalleryVerifier from "@/components/GalleryVerifier";
import { ProfileChip } from "@/components/v2/ShellV2";
import { PageHead, Seg, ProfileLogo } from "@/components/v2/ui";
import IaPostsModal, { loadVoice } from "@/components/v2/IaPostsModal";
import CropPhotoModal from "@/components/v2/CropPhotoModal";
import { localDay } from "@/lib/aiPosts";
import "@/components/v2/avag.css";

type Topic = "STANDARD" | "EVENT" | "OFFER";
type Status = "draft" | "scheduled" | "published" | "failed";

interface Post {
  id: string;
  location_name: string;
  kind: string;
  topic: Topic;
  summary: string | null;
  cta_type: string | null;
  cta_url: string | null;
  media_url: string | null;
  scheduled_at: string;
  status: Status;
  error: string | null;
}

const CTA_OPTIONS = [
  { value: "", label: "Sem botão" },
  { value: "LEARN_MORE", label: "Saiba mais" },
  { value: "BOOK", label: "Reservar" },
  { value: "ORDER", label: "Fazer pedido" },
  { value: "SHOP", label: "Comprar" },
  { value: "SIGN_UP", label: "Inscrever-se" },
  { value: "CALL", label: "Ligar" },
];

const TOPIC_LABEL: Record<Topic, string> = {
  STANDARD: "Novidade",
  OFFER: "Oferta",
  EVENT: "Evento",
};

const STATUS_LABEL: Record<Status, { label: string; cls: string }> = {
  draft: { label: "Rascunho", cls: "bg-muted/15 text-muted" },
  scheduled: { label: "Agendada", cls: "bg-accent/15 text-accent" },
  published: { label: "Publicada", cls: "bg-brand-2/15 text-brand-2" },
  failed: { label: "Falhou", cls: "bg-red-400/15 text-red-400" },
};

const ERROR_LABELS: Record<string, string> = {
  oauth_nao_configurado: "A conexão com o Google não está configurada no servidor (variáveis OAuth).",
  sem_codigo: "O Google não retornou o código de autorização. Tente de novo.",
  estado_invalido: "Sessão de segurança expirou. Tente conectar de novo.",
  falha_na_troca: "Falha ao trocar o código por um token. Verifique o Client ID/Secret e a URL de redirecionamento.",
  access_denied: "Você cancelou ou negou a autorização no Google.",
  escopo_insuficiente:
    "Conexão feita, mas a permissão do Perfil da Empresa (Google Meu Negócio) não foi concedida. Clique em Reconectar e, na tela do Google, MARQUE a caixa de permissão (ou \"Selecionar tudo\") antes de continuar.",
};

const V2_MONTHS = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const V2_WEEKDAYS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
const V2_STATUS: Record<Status, { label: string; cp: string }> = {
  draft: { label: "Rascunho", cp: "cp w" },
  scheduled: { label: "Agendado", cp: "cp w" },
  published: { label: "Publicado", cp: "cp" },
  failed: { label: "Falhou", cp: "cp b" },
};

export default function AgendamentoDashboard({
  userEmail,
  googleEmail,
  connected,
  v2,
  iaPosts = false,
}: {
  userEmail: string;
  googleEmail: string | null;
  connected: boolean;
  v2?: boolean;
  /** IA de postagens (em teste): ver src/lib/features.ts. */
  iaPosts?: boolean;
}) {
  const router = useRouter();
  const supabase = createClient();
  const [flash, setFlash] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [needReconnect, setNeedReconnect] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const err = params.get("error");
    const detail = params.get("detalhe");
    const ok = params.get("conectado");
    if (err) {
      const base = ERROR_LABELS[err] ?? `Erro na conexão: ${err}`;
      setFlash({ type: "err", text: detail ? `${base} (Google: ${detail})` : base });
      if (err === "escopo_insuficiente") setNeedReconnect(true);
    } else if (ok) {
      setFlash({ type: "ok", text: "Google conectado com sucesso!" });
    }
    if (err || ok) {
      window.history.replaceState({}, "", "/agendamento");
    }
  }, []);

  const [posts, setPosts] = useState<Post[]>([]);
  const active = useActiveProfile();
  const [locations, setLocations] = useState<{ location_name: string; title: string | null }[]>([]);
  const [loading, setLoading] = useState(true);

  // Form
  const [profile, setProfile] = useState("");
  const [topic, setTopic] = useState<Topic>("STANDARD");
  const [summary, setSummary] = useState("");
  const [ctaType, setCtaType] = useState("");
  const [ctaUrl, setCtaUrl] = useState("");
  const [when, setWhen] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [formMsg, setFormMsg] = useState("");
  const [formError, setFormError] = useState("");

  const loadPosts = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("scheduled_posts")
      .select("*")
      .order("scheduled_at", { ascending: true });
    setPosts((data as Post[]) ?? []);
    setLoading(false);
  }, [supabase]);

  const [syncing, setSyncing] = useState(false);

  const loadLocations = useCallback(async () => {
    const { data } = await supabase
      .from("gmb_locations")
      .select("location_name, title")
      .order("title", { ascending: true });
    const locs = (data as { location_name: string; title: string | null }[]) ?? [];
    setLocations(locs);
    if (locs[0]) initActiveProfile(locs[0].location_name);
  }, [supabase]);

  const syncLocations = useCallback(async () => {
    setSyncing(true);
    setFlash(null);
    try {
      const res = await fetch("/api/google/sync-locations", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        const text = data.error === "escopo_insuficiente" ? ERROR_LABELS.escopo_insuficiente : `Não foi possível buscar os locais: ${data.error ?? res.status}`;
        setFlash({ type: "err", text });
        if (data.error === "escopo_insuficiente") setNeedReconnect(true);
      } else if (data.count === 0) {
        setFlash({ type: "err", text: "Conectado, mas nenhum local foi encontrado nesta conta. Confira se o perfil está nela." });
      } else {
        setFlash({ type: "ok", text: `${data.count} local(is) sincronizado(s)!` });
        await loadLocations();
      }
    } catch {
      setFlash({ type: "err", text: "Falha ao sincronizar. Tente de novo." });
    } finally {
      setSyncing(false);
    }
  }, [loadLocations]);

  useEffect(() => {
    loadPosts();
    loadLocations();
  }, [loadPosts, loadLocations]);

  // O form de nova postagem acompanha o perfil escolhido lá no topo.
  useEffect(() => {
    if (active) setProfile(active);
  }, [active]);

  async function logout() {
    await supabase.auth.signOut();
    router.push("/entrar");
    router.refresh();
  }

  async function savePost() {
    setFormError("");
    setFormMsg("");
    if (!profile.trim()) return setFormError("Informe o nome do perfil/empresa.");
    if (summary.trim().length < 10) return setFormError("Escreva um texto com pelo menos 10 caracteres.");
    if (!when) return setFormError("Escolha a data e a hora do agendamento.");

    setSaving(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Sessão expirada. Entre novamente.");

      let mediaUrl: string | null = null;
      if (file) {
        const okTypes = ["image/jpeg", "image/png", "image/webp"];
        if (!okTypes.includes(file.type)) throw new Error("Envie uma imagem JPG, PNG ou WEBP.");
        if (file.size > 10 * 1024 * 1024) throw new Error("A imagem pode ter no máximo 10 MB.");
        const path = `${user.id}/${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9.]/g, "_")}`;
        const { error: upErr } = await supabase.storage.from("post-media").upload(path, file);
        if (upErr) throw upErr;
        mediaUrl = supabase.storage.from("post-media").getPublicUrl(path).data.publicUrl;
      }

      const { error } = await supabase.from("scheduled_posts").insert({
        user_id: user.id,
        location_name: profile.trim(),
        topic,
        summary: summary.trim(),
        cta_type: ctaType || null,
        cta_url: ctaUrl.trim() || null,
        media_url: mediaUrl,
        scheduled_at: new Date(when).toISOString(),
        status: "scheduled",
      });
      if (error) throw error;

      const perfilNome = locations.find((l) => l.location_name === profile.trim())?.title ?? profile.trim();
      const quando = new Date(when).toLocaleString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      });
      setFormMsg(`Postagem agendada para "${perfilNome}" em ${quando}. Será publicada automaticamente no horário.`);
      setSummary("");
      setCtaType("");
      setCtaUrl("");
      setWhen("");
      setFile(null);
      await loadPosts();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : "Não foi possível agendar.");
    } finally {
      setSaving(false);
    }
  }

  async function removePost(id: string) {
    await supabase.from("scheduled_posts").delete().eq("id", id);
    await loadPosts();
  }

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editWhen, setEditWhen] = useState("");

  async function saveReschedule(id: string) {
    if (!editWhen) return;
    await supabase
      .from("scheduled_posts")
      .update({ scheduled_at: new Date(editWhen).toISOString() })
      .eq("id", id);
    setEditingId(null);
    await loadPosts();
  }

  const locationTitle = (name: string) =>
    locations.find((l) => l.location_name === name)?.title ?? name;

  // Mostra apenas os posts do perfil selecionado no topo.
  const shownPosts = active ? posts.filter((p) => p.location_name === active) : posts;
  const markedDays = markedDaysFromPosts(shownPosts);

  // Totais do perfil ativo (puxados do sistema).
  const nowD = new Date();
  const publishedThisMonth = shownPosts.filter((p) => {
    if (p.status !== "published") return false;
    const d = new Date(p.scheduled_at);
    return d.getMonth() === nowD.getMonth() && d.getFullYear() === nowD.getFullYear();
  }).length;
  const scheduledPosts = shownPosts.filter((p) => p.status === "scheduled");
  const scheduledCount = scheduledPosts.length;
  const upcomingScheduled = scheduledPosts.slice(0, 4); // só as 4 próximas na lista

  function toLocalInput(iso: string) {
    const d = new Date(iso);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  // ───────────── Visual novo (v2) ─────────────
  const [calView, setCalView] = useState<"mes" | "semana" | "lista">("mes");
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  });
  const [viewId, setViewId] = useState<string | null>(null);
  const [editPostId, setEditPostId] = useState<string | null>(null);
  const [keepMedia, setKeepMedia] = useState<string | null>(null);
  const [iaMsg, setIaMsg] = useState(false);
  const [iaOpen, setIaOpen] = useState(false);
  const [iaBusy, setIaBusy] = useState(false);
  const [ideas, setIdeas] = useState<string[]>([]);
  const [ideaSeed, setIdeaSeed] = useState(0);
  const [cropOpen, setCropOpen] = useState(false);
  const [fileUrl, setFileUrl] = useState("");
  // Prévia ao vivo da foto escolhida (só com a IA de postagens ligada).
  useEffect(() => {
    if (!iaPosts || !file) return setFileUrl("");
    const u = URL.createObjectURL(file);
    setFileUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file, iaPosts]);
  useEffect(() => setIdeas([]), [profile]);
  const fileRef = useRef<HTMLInputElement>(null);

  // v2: chegou da Geotag ("Criar post com esta foto") — abre o formulário já
  // com a foto enviada, o texto e o perfil. Lê uma vez e limpa.
  useEffect(() => {
    if (!v2) return;
    try {
      const raw = sessionStorage.getItem("gmnpro.v2.newPost");
      if (!raw) return;
      sessionStorage.removeItem("gmnpro.v2.newPost");
      const d = JSON.parse(raw) as { mediaUrl?: string; summary?: string; location_name?: string };
      if (d.mediaUrl) setKeepMedia(d.mediaUrl);
      if (d.summary) setSummary(d.summary.slice(0, 1500));
      if (d.location_name) setProfile(d.location_name);
      setTimeout(() => document.getElementById("ag-form")?.scrollIntoView({ behavior: "smooth", block: "center" }), 400);
    } catch {
      /* ignora */
    }
  }, [v2]);

  if (v2) {
    const viewPost = viewId ? posts.find((p) => p.id === viewId) ?? null : null;
    const editPost = editPostId ? posts.find((p) => p.id === editPostId) ?? null : null;
    const photoEdit = editPost?.kind === "photo";
    const failedCount = shownPosts.filter((p) => p.status === "failed").length;

    const hm = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    const dm = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
    const postLabel = (p: Post) =>
      p.kind === "photo" ? `Foto${p.summary?.trim() ? `: ${p.summary.trim()}` : ""}` : p.summary?.trim() || TOPIC_LABEL[p.topic] || "Post";
    const statusLabel = (p: Post) => (p.status === "scheduled" && p.kind === "photo" ? "Foto agendada" : V2_STATUS[p.status]?.label ?? p.status);
    const ctaLabel = (v: string | null) => (v ? CTA_OPTIONS.find((o) => o.value === v)?.label ?? v : "");

    const clearForm = () => {
      setSummary("");
      setCtaType("");
      setCtaUrl("");
      setWhen("");
      setFile(null);
      setTopic("STANDARD");
      setKeepMedia(null);
      if (fileRef.current) fileRef.current.value = "";
    };
    const startNew = (keepWhen?: string) => {
      setViewId(null);
      setEditPostId(null);
      setFormError("");
      setFormMsg("");
      clearForm();
      if (active) setProfile(active);
      if (keepWhen) setWhen(keepWhen);
    };
    const fillFrom = (p: Post) => {
      setProfile(p.location_name);
      setTopic(p.topic ?? "STANDARD");
      setSummary(p.summary ?? "");
      setCtaType(p.cta_type ?? "");
      setCtaUrl(p.cta_url ?? "");
      setFile(null);
      if (fileRef.current) fileRef.current.value = "";
      setFormError("");
      setFormMsg("");
    };
    const startEdit = (p: Post) => {
      fillFrom(p);
      setWhen(toLocalInput(p.scheduled_at));
      setKeepMedia(p.media_url);
      setEditPostId(p.id);
      setViewId(null);
    };
    const duplicate = (p: Post) => {
      fillFrom(p);
      setWhen("");
      setKeepMedia(p.media_url);
      setEditPostId(null);
      setViewId(null);
      setFormMsg("Cópia pronta. Escolha a nova data e agende.");
    };
    const cancelEdit = () => {
      const id = editPostId;
      startNew();
      if (id) setViewId(id);
    };

    const savePostV2 = async () => {
      // Post novo sem mídia reaproveitada: mesmo caminho de sempre.
      if (!editPost && !keepMedia) return savePost();
      setFormError("");
      setFormMsg("");
      if (!profile.trim()) return setFormError("Informe o nome do perfil/empresa.");
      if (!photoEdit && summary.trim().length < 10) return setFormError("Escreva um texto com pelo menos 10 caracteres.");
      if (!when) return setFormError("Escolha a data e a hora do agendamento.");
      setSaving(true);
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error("Sessão expirada. Entre novamente.");
        let mediaUrl: string | null = null;
        if (file && !photoEdit) {
          const okTypes = ["image/jpeg", "image/png", "image/webp"];
          if (!okTypes.includes(file.type)) throw new Error("Envie uma imagem JPG, PNG ou WEBP.");
          if (file.size > 10 * 1024 * 1024) throw new Error("A imagem pode ter no máximo 10 MB.");
          const path = `${user.id}/${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9.]/g, "_")}`;
          const { error: upErr } = await supabase.storage.from("post-media").upload(path, file);
          if (upErr) throw upErr;
          mediaUrl = supabase.storage.from("post-media").getPublicUrl(path).data.publicUrl;
        }
        const quando = new Date(when).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
        if (editPost) {
          const patch = photoEdit
            ? { scheduled_at: new Date(when).toISOString() }
            : {
                topic,
                summary: summary.trim(),
                cta_type: ctaType || null,
                cta_url: ctaUrl.trim() || null,
                scheduled_at: new Date(when).toISOString(),
                ...(mediaUrl ? { media_url: mediaUrl } : editPost.status === "draft" && !keepMedia ? { media_url: null } : {}),
              };
          // Só altera o que ainda está agendado (não mexe em post já publicado).
          const { error } = await supabase.from("scheduled_posts").update(patch).eq("id", editPost.id).eq("status", editPost.status === "draft" ? "draft" : "scheduled");
          if (error) throw error;
          const id = editPost.id;
          setEditPostId(null);
          clearForm();
          await loadPosts();
          setViewId(id);
          setFormMsg(editPost.status === "draft" ? "Rascunho salvo. Só será publicado depois que você aprovar." : `Alterações salvas. Publicação em ${quando}.`);
        } else {
          const { error } = await supabase.from("scheduled_posts").insert({
            user_id: user.id,
            location_name: profile.trim(),
            topic,
            summary: summary.trim(),
            cta_type: ctaType || null,
            cta_url: ctaUrl.trim() || null,
            media_url: mediaUrl ?? keepMedia,
            scheduled_at: new Date(when).toISOString(),
            status: "scheduled",
          });
          if (error) throw error;
          setFormMsg(`Postagem agendada para "${locationTitle(profile.trim())}" em ${quando}. Será publicada automaticamente no horário.`);
          clearForm();
          await loadPosts();
        }
      } catch (e) {
        setFormError(e instanceof Error ? e.message : "Não foi possível salvar.");
      } finally {
        setSaving(false);
      }
    };

    const removeV2 = async (id: string) => {
      if (!window.confirm("Excluir este agendamento?")) return;
      setViewId(null);
      await removePost(id);
    };

    // ── IA de postagens (em teste) ──
    const drafts = iaPosts ? shownPosts.filter((p) => p.status === "draft") : [];
    const futureDrafts = drafts.filter((p) => +new Date(p.scheduled_at) > Date.now());
    const approve = async (list: Post[]) => {
      setFormError("");
      setFormMsg("");
      const ids = list.filter((p) => +new Date(p.scheduled_at) > Date.now()).map((p) => p.id);
      if (!ids.length) return setFormError("A data deste rascunho já passou. Edite e escolha uma nova.");
      const { data, error } = await supabase.from("scheduled_posts").update({ status: "scheduled" }).in("id", ids).eq("status", "draft").select("id");
      if (error || !data?.length) return setFormError("Não foi possível aprovar agora. Tente de novo.");
      setFormMsg(data.length === 1 ? "Aprovada. Será publicada automaticamente no horário." : `${data.length} postagens aprovadas. Serão publicadas automaticamente nos horários.`);
      await loadPosts();
    };
    const approveAll = () => {
      if (window.confirm(`Você já leu os textos e conferiu as fotos? ${futureDrafts.length} postagens de "${locationTitle(active ?? "")}" serão publicadas no Google nas datas marcadas.`)) approve(futureDrafts);
    };
    const callIa = async (body: Record<string, unknown>) => {
      setFormError("");
      setFormMsg("");
      if (!profile.trim()) return setFormError("Escolha o perfil antes de usar a IA.");
      setIaBusy(true);
      try {
        const { voice } = await loadVoice(profile);
        const res = await fetch("/api/ai/posts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ location: profile, voice, ...body }),
        });
        const j = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(j.detail || "A IA não respondeu agora. Tente de novo.");
        if (body.mode === "ideas") setIdeas(j.ideas ?? []);
        else { setSummary(j.text); setIdeas([]); }
      } catch (e) {
        setFormError(e instanceof Error ? e.message : "A IA não respondeu agora. Tente de novo.");
      } finally {
        setIaBusy(false);
      }
    };
    const writeWithIa = () => (iaPosts ? callIa({ mode: "single", idea: summary }) : setIaMsg(true));
    const getIdeas = () => { setIdeaSeed(ideaSeed + 1); callIa({ mode: "ideas", seed: ideaSeed }); };

    // ── calendário ──
    const cur = new Date(cursor);
    const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    const todayKey = dayKey(nowD);
    const byDay = new Map<string, Post[]>();
    for (const p of shownPosts) {
      const d = new Date(p.scheduled_at);
      if (isNaN(d.getTime())) continue;
      const k = dayKey(d);
      const arr = byDay.get(k) ?? [];
      arr.push(p);
      byDay.set(k, arr);
    }
    for (const arr of byDay.values()) arr.sort((a, b) => +new Date(a.scheduled_at) - +new Date(b.scheduled_at));
    const mondayOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
    const days: Date[] = [];
    if (calView === "semana") {
      const m0 = mondayOf(cur);
      for (let i = 0; i < 7; i++) days.push(new Date(m0.getFullYear(), m0.getMonth(), m0.getDate() + i));
    } else {
      const start = mondayOf(new Date(cur.getFullYear(), cur.getMonth(), 1));
      const last = new Date(cur.getFullYear(), cur.getMonth() + 1, 0);
      const endMonday = mondayOf(last);
      const total = Math.round((+endMonday - +start) / 86400000) + 7;
      for (let i = 0; i < total; i++) days.push(new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
    }
    const shortMonth = (d: Date) => V2_MONTHS[d.getMonth()].slice(0, 3).toLowerCase();
    const calTitle =
      calView === "semana"
        ? `${days[0].getDate()} ${shortMonth(days[0])} – ${days[6].getDate()} ${shortMonth(days[6])} ${days[6].getFullYear()}`
        : calView === "lista"
          ? "Todas as postagens"
          : `${V2_MONTHS[cur.getMonth()]} ${cur.getFullYear()}`;
    const step = (dir: 1 | -1) =>
      setCursor(
        calView === "semana"
          ? new Date(cur.getFullYear(), cur.getMonth(), cur.getDate() + 7 * dir).getTime()
          : new Date(cur.getFullYear(), cur.getMonth() + dir, 1).getTime(),
      );
    const goToday = () => setCursor(new Date(nowD.getFullYear(), nowD.getMonth(), nowD.getDate()).getTime());
    const pad2 = (n: number) => String(n).padStart(2, "0");
    // Clicar num dia leva a data para o formulário (sem apagar o que já foi escrito).
    const pickDay = (d: Date) => {
      setViewId(null);
      setWhen(`${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${when.split("T")[1] || "09:00"}`);
    };
    const maxPerDay = calView === "semana" ? 99 : 3;

    const listed = [
      ...shownPosts.filter((p) => p.status === "scheduled" || p.status === "draft"),
      ...shownPosts.filter((p) => p.status === "failed").reverse(),
      ...shownPosts.filter((p) => p.status === "published").reverse(),
    ];

    const fieldProfile = (
      <label>
        <span className="fl">Perfil</span>
        {locations.length > 0 ? (
          <select className="inp xinp" value={profile} onChange={(e) => setProfile(e.target.value)} disabled={!!editPost}>
            {!profile && <option value="" disabled>Selecione o perfil…</option>}
            {locations.map((l) => (
              <option key={l.location_name} value={l.location_name}>{l.title ?? l.location_name}</option>
            ))}
          </select>
        ) : (
          <input className="inp xinp" value={profile} onChange={(e) => setProfile(e.target.value)} placeholder="Ex.: Buffet Sorocaba" />
        )}
      </label>
    );

    return (
      <div>
        <PageHead title="Agendamentos" titleExtra={<ProfileChip />} sub="Posts do perfil, programados e publicados">
          <Seg
            value={calView}
            onChange={setCalView}
            options={[
              { value: "mes", label: "Mês" },
              { value: "semana", label: "Semana" },
              { value: "lista", label: "Lista" },
            ]}
          />
          {iaPosts && connected && active && (
            <button type="button" className="btn a xbtn" onClick={() => setIaOpen(true)}>Criar postagens do mês</button>
          )}
          <button
            type="button"
            className="btn xbtn"
            onClick={() => {
              startNew();
              document.getElementById("ag-form")?.scrollIntoView({ behavior: "smooth", block: "center" });
            }}
          >
            + Novo post
          </button>
        </PageHead>

        {flash && (
          <div className={`xnote${flash.type === "ok" ? "" : " b"}`} style={{ marginBottom: 14, fontSize: 13 }}>
            {flash.text}
            {needReconnect && (
              <div style={{ marginTop: 8 }}>
                <a href="/api/google/connect" className="btn a xbtn">Reconectar o Google (marque a permissão)</a>
              </div>
            )}
          </div>
        )}

        {iaOpen && active && (
          <IaPostsModal
            key={active}
            location={active}
            title={locationTitle(active)}
            busyDays={new Set(shownPosts.filter((p) => p.status !== "failed").map((p) => localDay(new Date(p.scheduled_at))))}
            onClose={() => setIaOpen(false)}
            onCreated={loadPosts}
          />
        )}

        {cropOpen && (file || keepMedia) && (
          <CropPhotoModal src={file ?? keepMedia!} onClose={() => setCropOpen(false)} onDone={(f) => { setFile(f); setCropOpen(false); }} />
        )}

        {drafts.length > 0 && active && (
          <div className="g" style={{ marginBottom: 14, padding: "12px 16px", display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <div style={{ flex: 1, minWidth: 220, fontSize: 12.5, lineHeight: 1.5 }}>
              <b style={{ fontWeight: 600 }}>{drafts.length} {drafts.length === 1 ? "rascunho espera" : "rascunhos esperam"} sua aprovação.</b> Rascunho não é publicado. Clique em cada um para ler, editar ou aprovar.
            </div>
            <button type="button" className="btn l xbtn" onClick={() => { setViewId(drafts[0].id); setEditPostId(null); }}>Revisar o primeiro</button>
            {futureDrafts.length > 1 && <button type="button" className="btn a xbtn" onClick={approveAll}>Aprovar todos</button>}
          </div>
        )}

        {/* Conta + Google */}
        <div className="g" style={{ marginBottom: 14, padding: "10px 16px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap", fontSize: 12.5 }}>
          <div>
            <span className="lab" style={{ fontSize: 12 }}>Conta: </span>
            <span style={{ fontWeight: 500 }}>{userEmail}</span>
            <button type="button" onClick={logout} className="lab xbtn" style={{ marginLeft: 10, background: "none", border: 0, textDecoration: "underline", fontSize: 11 }}>
              Sair
            </button>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            {connected ? (
              <>
                <span className="cp" style={{ padding: "5px 11px" }}>Google conectado{googleEmail ? `: ${googleEmail}` : ""}</span>
                <button type="button" className="btn l xbtn" style={{ padding: "6px 12px", fontSize: 11.5 }} onClick={syncLocations} disabled={syncing}>
                  {syncing ? "Sincronizando…" : "Sincronizar locais"}
                </button>
              </>
            ) : (
              <span className="cp w" style={{ padding: "5px 11px" }}>Google ainda não conectado</span>
            )}
          </div>
        </div>

        {!connected && (
          <div className="g" style={{ marginBottom: 14 }}>
            <h3>Conecte sua conta do Google</h3>
            <p className="lab" style={{ fontSize: 12.5, marginTop: 4, lineHeight: 1.5 }}>
              Autorize o acesso ao seu perfil para publicar as postagens automaticamente no horário agendado.
            </p>
            <div className="xnote w" style={{ marginTop: 10 }}>
              Importante: na tela do Google, <b>marque a caixa de permissão</b> do Perfil da Empresa (ou “Selecionar tudo”). Sem isso, o Google bloqueia o acesso aos seus locais.
            </div>
            <a href="/api/google/connect" className="btn a xbtn" style={{ marginTop: 12 }}>Conectar Google</a>
          </div>
        )}

        <div className="row c21" style={{ alignItems: "start" }}>
          <div className="g" style={{ minWidth: 0 }}>
            <div className="hd" style={{ marginBottom: 10, gap: 10, flexWrap: "wrap" }}>
              <h3>{calTitle}</h3>
              {calView !== "lista" && (
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <button type="button" className="btn l xbtn" style={{ padding: "6px 12px", fontSize: 11.5 }} onClick={goToday}>Hoje</button>
                  <span className="rb" style={{ display: "inline-grid" }} role="button" aria-label="Anterior" onClick={() => step(-1)}>‹</span>
                  <span className="rb" style={{ display: "inline-grid" }} role="button" aria-label="Próximo" onClick={() => step(1)}>›</span>
                </div>
              )}
            </div>

            {calView === "lista" ? (
              loading ? (
                <p className="lab">Carregando…</p>
              ) : listed.length === 0 ? (
                <p className="lab">Nenhuma postagem para este perfil. Crie a primeira no formulário ao lado.</p>
              ) : (
                <div>
                  {listed.map((p) => (
                    <div key={p.id} className="xrow" onClick={() => { setViewId(p.id); setEditPostId(null); }} style={viewId === p.id ? { background: "var(--sub)", borderRadius: 12, padding: "11px 10px" } : undefined}>
                      {p.media_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={p.media_url} alt="" style={{ width: 46, height: 46, borderRadius: 10, objectFit: "cover", flex: "none" }} />
                      ) : null}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                          <span className={V2_STATUS[p.status]?.cp ?? "cp"}>{statusLabel(p)}</span>
                          <span className="lab">{p.kind === "photo" ? "Foto" : TOPIC_LABEL[p.topic]}</span>
                          <span className="lab">· {new Date(p.scheduled_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</span>
                          {!active && <span className="lab">· {locationTitle(p.location_name)}</span>}
                        </div>
                        <p style={{ fontSize: 12.5, marginTop: 3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.summary}</p>
                        {p.error && <p style={{ fontSize: 11, marginTop: 2, color: "#be123c" }}>{p.error}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              )
            ) : (
              <>
                <div className={`cal xcal${calView === "semana" ? " wk" : ""}`}>
                  {V2_WEEKDAYS.map((w) => <div key={w} className="h">{w}</div>)}
                  {days.map((d) => {
                    const k = dayKey(d);
                    const items = byDay.get(k) ?? [];
                    const other = calView === "mes" && d.getMonth() !== cur.getMonth();
                    const cls = [k === todayKey ? "t" : "", other ? "xo" : "", "xd"].filter(Boolean).join(" ");
                    return (
                      <div
                        key={k}
                        className={cls}
                        title="Clique para agendar neste dia"
                        onClick={() => pickDay(d)}
                      >
                        {d.getDate()}
                        {items.slice(0, maxPerDay).map((p) => (
                          <u
                            key={p.id}
                            className={[p.status === "published" ? "d" : p.status === "failed" ? "e" : p.status === "draft" ? "r" : p.kind === "photo" ? "f" : "", viewId === p.id ? "sel" : ""].filter(Boolean).join(" ") || undefined}
                            title={`${statusLabel(p)} · ${postLabel(p)}`}
                            onClick={(e) => { e.stopPropagation(); setViewId(p.id); setEditPostId(null); }}
                          >
                            {hm(p.scheduled_at)} {postLabel(p)}
                          </u>
                        ))}
                        {items.length > maxPerDay && (
                          <div
                            className="xm"
                            onClick={(e) => { e.stopPropagation(); setCursor(d.getTime()); setCalView("semana"); }}
                          >
                            +{items.length - maxPerDay} mais
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
                <div className="lab" style={{ display: "flex", gap: 16, marginTop: 10, fontSize: 11, flexWrap: "wrap" }}>
                  <span><i className="lgd" style={{ background: "rgba(13,148,136,.3)" }} /> Post agendado</span>
                  <span><i className="lgd" style={{ background: "rgba(124,58,237,.3)" }} /> Foto da Geotag</span>
                  <span><i className="lgd" style={{ background: "var(--dark)" }} /> Publicado</span>
                  <span><i className="lgd" style={{ background: "rgba(225,29,72,.35)" }} /> Falhou</span>
                  {iaPosts && <span><i className="lgd" style={{ background: "rgba(217,119,6,.4)" }} /> Rascunho</span>}
                  {loading && <span>Carregando…</span>}
                </div>
              </>
            )}
          </div>

          <div style={{ minWidth: 0 }}>
            {viewPost && !editPost ? (
              <div className="g" style={{ marginBottom: 14, padding: 0, overflow: "hidden" }}>
                <div
                  style={{
                    height: viewPost.media_url ? 190 : 84,
                    position: "relative",
                    backgroundSize: "cover",
                    backgroundPosition: "center",
                    backgroundImage: viewPost.media_url ? `url(${JSON.stringify(viewPost.media_url)})` : "linear-gradient(135deg,#0f766e,#0b5d57 60%,#127a72)",
                  }}
                >
                  <span
                    className="x"
                    role="button"
                    title="Fechar prévia"
                    onClick={() => setViewId(null)}
                    style={{ position: "absolute", right: 10, top: 10, width: 28, height: 28, borderRadius: 99, background: "rgba(20,27,38,.6)", color: "#fff", display: "grid", placeItems: "center", float: "none", fontSize: 15 }}
                  >
                    ×
                  </span>
                  <span className="dp" style={{ position: "absolute", left: 12, top: 12, background: "rgba(20,27,38,.65)", color: "#fff", margin: 0 }}>{statusLabel(viewPost)}</span>
                </div>
                <div style={{ padding: "14px 16px 16px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <ProfileLogo locationName={viewPost.location_name} title={locationTitle(viewPost.location_name)} size={32} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <b style={{ fontSize: 13, fontWeight: 500 }}>{locationTitle(viewPost.location_name)}</b>
                      <div className="lab" style={{ fontSize: 10.5 }}>
                        {dm(viewPost.scheduled_at)} às {hm(viewPost.scheduled_at)} · {viewPost.kind === "photo" ? "Foto na galeria do perfil" : "Post no Perfil da Empresa"}
                      </div>
                    </div>
                  </div>
                  <div style={{ fontSize: 15, fontWeight: 500, marginTop: 10 }}>{viewPost.kind === "photo" ? "Foto" : TOPIC_LABEL[viewPost.topic]}</div>
                  {viewPost.summary && <p style={{ fontSize: 12.5, lineHeight: 1.5, marginTop: 4, whiteSpace: "pre-wrap" }}>{viewPost.summary}</p>}
                  {viewPost.cta_type && (
                    <span className="dp" style={{ background: "var(--sub)", color: "var(--acc)", fontWeight: 500, marginTop: 10, padding: "6px 14px" }}>{ctaLabel(viewPost.cta_type)}</span>
                  )}
                  {viewPost.error && <div className="xnote b" style={{ marginTop: 10 }}>{viewPost.error}</div>}
                  {formMsg && <div className="xnote" style={{ marginTop: 10 }}>{formMsg}</div>}
                  {iaPosts && formError && <div className="xnote b" role="alert" style={{ marginTop: 10 }}>{formError}</div>}
                  <div style={{ display: "flex", gap: 6, marginTop: 14, borderTop: "1px solid var(--line)", paddingTop: 12, flexWrap: "wrap" }}>
                    {viewPost.status === "draft" && <button type="button" className="btn a xbtn" onClick={() => approve([viewPost])}>Aprovar e agendar</button>}
                    {viewPost.status === "draft" && <button type="button" className="btn l xbtn" onClick={() => startEdit(viewPost)}>Editar</button>}
                    {viewPost.status === "scheduled" && (
                      <button type="button" className="btn a xbtn" onClick={() => startEdit(viewPost)}>
                        {viewPost.kind === "photo" ? "Editar horário" : "Editar post"}
                      </button>
                    )}
                    {viewPost.kind !== "photo" && <button type="button" className="btn l xbtn" onClick={() => duplicate(viewPost)}>Duplicar</button>}
                    {viewPost.status !== "published" && (
                      <button type="button" className="btn l xbtn" style={{ marginLeft: "auto", color: "#be123c" }} onClick={() => removeV2(viewPost.id)}>Excluir</button>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="g" id="ag-form" style={{ marginBottom: 14, position: "relative", zIndex: 4 }}>
                <div className="hd">
                  <h3>{editPost ? (photoEdit ? "Editar horário da foto" : "Editar post") : "Novo post"}</h3>
                  {editPost && <span className="x" role="button" title="Cancelar edição" onClick={cancelEdit}>×</span>}
                </div>

                {fieldProfile}
                {locations.length > 0 && !profile && <div className="xnote w" style={{ marginTop: 8 }}>Escolha o perfil antes de agendar.</div>}

                {!photoEdit && (
                  <>
                    <span className="fl">Tipo</span>
                    <div style={{ marginTop: 5 }}>
                      <Seg
                        value={topic}
                        onChange={setTopic}
                        options={[
                          { value: "STANDARD", label: "Novidade" },
                          { value: "OFFER", label: "Oferta" },
                          { value: "EVENT", label: "Evento" },
                        ]}
                      />
                    </div>

                    <label>
                      <span className="fl">Texto</span>
                      <textarea
                        className="inp xinp"
                        rows={4}
                        maxLength={1500}
                        value={summary}
                        onChange={(e) => setSummary(e.target.value)}
                        placeholder="Escreva a novidade, oferta ou evento…"
                        style={{ minHeight: 64 }}
                      />
                    </label>
                    <div className="lab" style={{ fontSize: 10.5, textAlign: "right", marginTop: 3 }}>{summary.length}/1500</div>

                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      style={{ display: "none" }}
                      onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                    />
                    <div style={{ marginTop: 4, display: "flex", gap: 6, flexWrap: "wrap" }}>
                      <button type="button" className="btn l xbtn" onClick={writeWithIa} disabled={iaBusy}>{iaBusy ? "Escrevendo…" : iaPosts && summary.trim() ? "Melhorar com IA" : "Escrever com IA"}</button>
                      {iaPosts && <button type="button" className="btn l xbtn" onClick={getIdeas} disabled={iaBusy}>{ideas.length ? "Outras ideias" : "Ideias prontas"}</button>}
                      <button type="button" className="btn l xbtn" onClick={() => fileRef.current?.click()} style={{ maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {file ? `Foto: ${file.name.length > 22 ? `${file.name.slice(0, 20)}…` : file.name} ✓` : keepMedia ? "Trocar foto" : "+ Foto"}
                      </button>
                      <Link href="/geotag" className="btn l xbtn">Preparar foto na Geotag</Link>
                    </div>
                    {ideas.length > 0 && (
                      <div style={{ marginTop: 8, display: "grid", gap: 5 }}>
                        <span className="lab" style={{ fontSize: 11 }}>Clique em uma ideia e a IA escreve o texto:</span>
                        {ideas.map((x) => (
                          <button key={x} type="button" className="btn l xbtn" disabled={iaBusy} style={{ whiteSpace: "normal", textAlign: "left", justifyContent: "flex-start", fontWeight: 500, borderRadius: 12 }} onClick={() => callIa({ mode: "single", idea: x })}>{x}</button>
                        ))}
                      </div>
                    )}
                    {iaMsg && <div className="lab" style={{ fontSize: 11, marginTop: 6 }}>Escrever o post com IA: disponível na próxima etapa.</div>}
                    {(file || keepMedia) && (
                      <div className="lab" style={{ fontSize: 11, marginTop: 6, display: "flex", alignItems: "center", gap: 8 }}>
                        {!file && keepMedia ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={keepMedia} alt="" style={{ width: 34, height: 34, borderRadius: 8, objectFit: "cover" }} />
                        ) : null}
                        <span>{file ? "Imagem JPG, PNG ou WEBP, até 10 MB." : "Usando a foto atual do post."}</span>
                        {!file && keepMedia && editPost?.status === "draft" && (
                          <button type="button" className="xbtn" style={{ background: "none", border: 0, color: "var(--mut)", textDecoration: "underline", fontSize: 11 }} onClick={() => setKeepMedia(null)}>Tirar foto</button>
                        )}
                        {iaPosts && (
                          <button type="button" className="xbtn" style={{ background: "none", border: 0, color: "var(--acc)", textDecoration: "underline", fontSize: 11 }} onClick={() => setCropOpen(true)}>Enquadrar</button>
                        )}
                        {file && (
                          <button type="button" className="xbtn" style={{ background: "none", border: 0, color: "var(--mut)", textDecoration: "underline", fontSize: 11 }} onClick={() => { setFile(null); if (fileRef.current) fileRef.current.value = ""; }}>
                            Remover
                          </button>
                        )}
                      </div>
                    )}

                    <label>
                      <span className="fl">Botão</span>
                      <select className="inp xinp" value={ctaType} onChange={(e) => setCtaType(e.target.value)}>
                        {CTA_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                      </select>
                    </label>
                    {ctaType && ctaType !== "CALL" && (
                      <label>
                        <span className="fl">Link do botão</span>
                        <input className="inp xinp" value={ctaUrl} onChange={(e) => setCtaUrl(e.target.value)} placeholder="https://…" />
                      </label>
                    )}
                  </>
                )}

                {iaPosts && !photoEdit && (summary.trim() || fileUrl || keepMedia) && (
                  <div data-previa>
                    <span className="fl">Prévia (o Google pode mostrar um pouco diferente)</span>
                    <div style={{ marginTop: 5, borderRadius: 14, overflow: "hidden", border: "1px solid var(--line)", background: "var(--sub)" }}>
                      {(fileUrl || keepMedia) && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={fileUrl || keepMedia || ""} alt="" style={{ display: "block", width: "100%", aspectRatio: "4 / 3", objectFit: "cover" }} />
                      )}
                      <div style={{ padding: "10px 12px 12px" }}>
                        <b style={{ fontSize: 12, fontWeight: 600 }}>{profile ? locationTitle(profile) : "Seu perfil"}</b>
                        <p style={{ fontSize: 12, lineHeight: 1.5, marginTop: 4, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{summary}</p>
                        {ctaType && <span style={{ display: "inline-block", marginTop: 8, fontSize: 12, fontWeight: 600, color: "var(--acc)" }}>{ctaLabel(ctaType)}</span>}
                      </div>
                    </div>
                  </div>
                )}

                <span className="fl">Data e hora</span>
                <div className="xdtp">
                  <DateTimePicker value={when} onChange={setWhen} marked={markedDays} />
                </div>

                <div style={{ marginTop: 12 }}>
                  <button type="button" className="btn a xbtn" onClick={savePostV2} disabled={saving}>
                    {saving ? (editPost ? "Salvando…" : "Agendando…") : editPost ? "Salvar alterações" : "Agendar"}
                  </button>
                </div>
                {formError && <div className="xnote b" style={{ marginTop: 10 }}>{formError}</div>}
                {formMsg && <div className="xnote" style={{ marginTop: 10 }}>{formMsg}</div>}
              </div>
            )}

            <div className="g darkc">
              <span className="lab" style={{ color: "rgba(255,255,255,.6)" }}>Neste perfil</span>
              <div style={{ fontSize: 34, fontWeight: 500 }}>
                {scheduledCount} <span style={{ fontSize: 12, opacity: 0.7 }}>{scheduledCount === 1 ? "agendado" : "agendados"}</span>
              </div>
              <div style={{ marginTop: 8 }}>
                <span className="dk a">{publishedThisMonth} {publishedThisMonth === 1 ? "publicado" : "publicados"} no mês</span>
                <span className="dk">{failedCount} com erro</span>
              </div>
            </div>
          </div>
        </div>

        {connected && locations.length > 0 && (
          <div className="g xgal">
            <GalleryVerifier locations={locations} />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {flash && (
        <div
          className={`rounded-xl border p-3 text-sm ${
            flash.type === "ok"
              ? "border-brand-2/40 bg-brand-2/10 text-brand-2"
              : "border-red-400/40 bg-red-400/10 text-red-400"
          }`}
        >
          {flash.text}
          {needReconnect && (
            <a href="/api/google/connect" className="mt-2 inline-block rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90">
              Reconectar o Google (marque a permissão)
            </a>
          )}
        </div>
      )}

      {/* Conta + Google */}
      <div className="flex flex-col gap-3 rounded-3xl border border-border bg-white card-soft p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="text-sm">
          <span className="text-muted">Conta: </span>
          <span className="font-medium">{userEmail}</span>
          <button onClick={logout} className="ml-3 text-xs text-muted hover:text-foreground hover:underline">
            Sair
          </button>
        </div>
        <div className="flex items-center gap-2 text-sm">
          {connected ? (
            <>
              <span className="rounded-full bg-brand-2/15 px-3 py-1 text-xs font-medium text-brand-2">
                Google conectado{googleEmail ? `: ${googleEmail}` : ""}
              </span>
              <button
                onClick={syncLocations}
                disabled={syncing}
                className="rounded-lg border border-border px-2.5 py-1 text-xs text-muted transition hover:bg-surface-2 disabled:opacity-50"
              >
                {syncing ? "Sincronizando…" : "Sincronizar locais"}
              </button>
            </>
          ) : (
            <span className="rounded-full bg-accent/15 px-3 py-1 text-xs font-medium text-accent">
              Google ainda não conectado
            </span>
          )}
        </div>
      </div>

      {!connected && (
        <div className="rounded-xl border border-brand/40 bg-brand/10 p-4 text-sm">
          <p className="font-medium">Conecte sua conta do Google</p>
          <p className="mt-1 text-muted">
            Autorize o acesso ao seu perfil para publicar as postagens automaticamente
            no horário agendado.
          </p>
          <p className="mt-2 rounded-lg border border-amber-300 bg-amber-50 p-2 text-xs text-amber-800">
            ⚠️ Importante: na tela do Google, <strong>marque a caixa de permissão</strong> do Perfil
            da Empresa (ou &ldquo;Selecionar tudo&rdquo;). Sem isso, o Google bloqueia o acesso aos
            seus locais.
          </p>
          <a
            href="/api/google/connect"
            className="mt-3 inline-block rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90"
          >
            Conectar Google
          </a>
        </div>
      )}

      {/* Calendário (topo) — sempre visível */}
      <ScheduleCalendar posts={shownPosts} />

      {/* Compositor */}
      <div className="rounded-3xl border border-border bg-white card-soft p-5">
        <h2 className="mb-4 text-lg font-semibold">Nova postagem</h2>

        {/* Aviso em destaque do perfil escolhido — evita publicar no perfil errado */}
        {locations.length > 0 &&
          (profile ? (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-brand/40 bg-brand/10 px-4 py-2.5 text-sm">
              <span aria-hidden>📍</span>
              <span className="text-muted">Agendando para:</span>
              <span className="font-semibold text-brand-2">
                {locations.find((l) => l.location_name === profile)?.title ?? profile}
              </span>
            </div>
          ) : (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-accent/50 bg-accent/10 px-4 py-2.5 text-sm text-accent">
              <span aria-hidden>⚠️</span> Escolha o perfil antes de agendar.
            </div>
          ))}

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-xs text-muted">Perfil / empresa</span>
            {locations.length > 0 ? (
              <select
                value={profile}
                onChange={(e) => setProfile(e.target.value)}
                className="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm outline-none focus:border-brand"
              >
                {!profile && (
                  <option value="" disabled>
                    Selecione o perfil…
                  </option>
                )}
                {locations.map((l) => (
                  <option key={l.location_name} value={l.location_name}>
                    {l.title ?? l.location_name}
                  </option>
                ))}
              </select>
            ) : (
              <input
                value={profile}
                onChange={(e) => setProfile(e.target.value)}
                placeholder="Ex.: Buffet Sorocaba"
                className="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm outline-none focus:border-brand"
              />
            )}
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-muted">Tipo</span>
            <select
              value={topic}
              onChange={(e) => setTopic(e.target.value as Topic)}
              className="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm outline-none focus:border-brand"
            >
              <option value="STANDARD">Novidade</option>
              <option value="OFFER">Oferta</option>
              <option value="EVENT">Evento</option>
            </select>
          </label>
        </div>

        <label className="mt-4 block">
          <span className="mb-1 block text-xs text-muted">Texto da postagem</span>
          <textarea
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            rows={4}
            maxLength={1500}
            placeholder="Escreva a novidade, oferta ou evento…"
            className="w-full resize-y rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm outline-none focus:border-brand"
          />
          <span className="mt-1 block text-right text-xs text-muted">{summary.length}/1500</span>
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-xs text-muted">Botão de ação</span>
            <select
              value={ctaType}
              onChange={(e) => setCtaType(e.target.value)}
              className="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm outline-none focus:border-brand"
            >
              {CTA_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </label>
          {ctaType && ctaType !== "CALL" && (
            <label className="block">
              <span className="mb-1 block text-xs text-muted">Link do botão</span>
              <input
                value={ctaUrl}
                onChange={(e) => setCtaUrl(e.target.value)}
                placeholder="https://…"
                className="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm outline-none focus:border-brand"
              />
            </label>
          )}
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-xs text-muted">Imagem (opcional)</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="w-full text-sm text-muted file:mr-3 file:rounded-lg file:border-0 file:bg-surface-2 file:px-3 file:py-2 file:text-sm file:text-foreground"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-muted">Agendar para</span>
            <DateTimePicker value={when} onChange={setWhen} marked={markedDays} />
          </label>
        </div>

        <button
          onClick={savePost}
          disabled={saving}
          className="mt-5 rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
        >
          {saving ? "Agendando…" : "Agendar postagem"}
        </button>
        {formError && <p className="mt-3 text-sm text-red-400">{formError}</p>}
        {formMsg && <p className="mt-3 text-sm text-brand-2">{formMsg}</p>}
      </div>

      {/* Lista */}
      <div className="rounded-3xl border border-border bg-white card-soft p-5">
        <h2 className="mb-4 text-lg font-semibold">Suas postagens</h2>

        {/* Totais do perfil */}
        <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex items-center justify-between rounded-2xl bg-gradient-to-br from-sky-500 to-blue-600 p-4 text-white">
            <div>
              <p className="text-sm font-medium text-white/90">Agendadas</p>
              <p className="font-display text-3xl font-extrabold leading-tight">{scheduledCount}</p>
            </div>
            <svg viewBox="0 0 24 24" className="h-7 w-7 text-white/70" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4.5" width="18" height="16" rx="2.5" /><path d="M3 9h18M8 2.5v4M16 2.5v4" /></svg>
          </div>
          <div className="flex items-center justify-between rounded-2xl bg-gradient-to-br from-brand to-brand-2 p-4 text-white">
            <div>
              <p className="text-sm font-medium text-white/90">Publicadas no mês</p>
              <p className="font-display text-3xl font-extrabold leading-tight">{publishedThisMonth}</p>
            </div>
            <svg viewBox="0 0 24 24" className="h-7 w-7 text-white/70" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M8.5 12.2l2.3 2.3 4.7-4.7" /></svg>
          </div>
        </div>

        <h3 className="mb-3 text-sm font-semibold text-muted">
          Próximas agendadas{scheduledCount > 4 ? ` (mostrando 4 de ${scheduledCount})` : ""}
        </h3>
        {loading ? (
          <p className="text-sm text-muted">Carregando…</p>
        ) : upcomingScheduled.length === 0 ? (
          <p className="text-sm text-muted">Nenhuma postagem agendada para este perfil. Crie a primeira acima.</p>
        ) : (
          <ul className="space-y-3">
            {upcomingScheduled.map((p) => {
              const st = STATUS_LABEL[p.status];
              return (
                <li key={p.id} className="flex gap-3 rounded-xl border border-border bg-surface-2 p-3">
                  {p.media_url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.media_url} alt="" className="h-16 w-16 shrink-0 rounded-lg object-cover" />
                  )}
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${st.cls}`}>{st.label}</span>
                      <span className="text-xs text-muted">{p.kind === "photo" ? "Foto" : TOPIC_LABEL[p.topic]}</span>
                      <span className="rounded bg-background px-1.5 py-0.5 text-xs font-medium text-foreground">
                        {locationTitle(p.location_name)}
                      </span>
                      <span className="text-xs text-muted">
                        · {new Date(p.scheduled_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-sm">{p.summary}</p>
                    {p.error && <p className="mt-1 text-xs text-red-400">{p.error}</p>}
                    {editingId === p.id && (
                      <div className="mt-2 flex gap-2">
                        <DateTimePicker
                          value={editWhen}
                          onChange={setEditWhen}
                          marked={markedDays}
                          className="flex-1"
                        />
                        <button onClick={() => saveReschedule(p.id)} className="rounded-lg bg-brand px-3 py-1.5 text-sm font-medium text-white">Salvar</button>
                        <button onClick={() => setEditingId(null)} className="text-sm text-muted hover:underline">Cancelar</button>
                      </div>
                    )}
                  </div>
                  {p.status === "scheduled" && (
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <button
                        onClick={() => { setEditingId(p.id); setEditWhen(toLocalInput(p.scheduled_at)); }}
                        className="text-xs text-brand-2 hover:underline"
                      >
                        Editar horário
                      </button>
                      <button
                        onClick={() => removePost(p.id)}
                        className="text-xs text-red-400 hover:underline"
                      >
                        Excluir
                      </button>
                    </div>
                  )}
                  {p.status === "failed" && (
                    <button
                      onClick={() => removePost(p.id)}
                      className="shrink-0 self-start text-xs text-red-400 hover:underline"
                    >
                      Excluir
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {connected && locations.length > 0 && <GalleryVerifier locations={locations} />}
    </div>
  );
}
