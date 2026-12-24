/* GMN Profile — content script v6 (análise profunda).
 *
 * Fluxo:
 *  - Na Busca do Google: lê o painel da empresa (posts, perfis sociais, aviso de
 *    "reivindicar", perguntas…) e pede ao background para abrir a MESMA empresa
 *    no Google Maps, onde roda a varredura profunda. Os dois resultados são
 *    juntados e enviados ao GMN Profile.
 *  - No Google Maps: varredura profunda direto. Abre cada aba (Visão geral,
 *    Avaliações, Atualizações, Sobre, galeria de fotos), rola até o fim, expande
 *    os textos e lê os dados estruturados (horários, botões de ação, redes
 *    sociais, distribuição das notas, temas das avaliações, respostas do
 *    proprietário, contagem real de fotos/vídeos…).
 *
 * Regra de ouro: só envia o que conseguiu LER. O que não deu para abrir vai
 * vazio, e o servidor marca como "não confirmado" (nunca chuta ausência).
 */
(function () {
  if (window.__gmnproV6) return;
  window.__gmnproV6 = true;

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const isMaps = () => /\/maps(\/|\?|$)/.test(location.pathname + location.search) || location.hostname.includes("maps.google");
  const norm = (s) => (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();
  const txt = (el) => ((el && (el.innerText || el.textContent)) || "").replace(/[\ue000-\uf8ff]/g, "").trim();
  const clean = (s) => (s || "").replace(/[\ue000-\uf8ff]/g, "").replace(/\s+/g, " ").trim();
  const lab = (el) => clean((el && el.getAttribute && el.getAttribute("aria-label")) || "");
  const isResultsTitle = (t) => /^(resultados|results)\b/i.test((t || "").trim());
  /** Painel da FICHA da empresa (quando há uma lista de resultados aberta junto,
   *  existe mais de um role="main": escolhemos o que tem o nome da empresa). */
  const main = () => {
    const all = [...document.querySelectorAll('[role="main"]')];
    return all.find((m) => { const h = m.querySelector("h1"); return h && !isResultsTitle(h.innerText); }) || all[0] || null;
  };
  const placeOpen = () => { const m = main(); const h = m && m.querySelector("h1"); return !!(h && !isResultsTitle(h.innerText) && txt(h).length > 1); };
  let running = false;

  // ---------- Painel de progresso ----------
  let ov = null;
  function progress(msg, pct) {
    try {
      if (!ov) {
        ov = document.createElement("div");
        ov.id = "gmnpro-ov";
        ov.style.cssText = "position:fixed;z-index:2147483647;bottom:20px;left:20px;width:330px;background:#0f172a;color:#fff;border-radius:12px;padding:14px 16px;font:13px/1.4 system-ui,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.35)";
        ov.innerHTML = '<div style="font-weight:700;margin-bottom:6px">GMN Profile · Análise profunda</div><div data-m></div><div style="margin-top:8px;height:6px;background:#334155;border-radius:9px;overflow:hidden"><div data-b style="height:100%;width:0;background:#22C7B8;transition:width .4s"></div></div><div style="margin-top:6px;font-size:11px;color:#94a3b8">Pode levar 1 a 3 minutos. Não feche esta aba até terminar.</div>';
        document.body.appendChild(ov);
      }
      ov.querySelector("[data-m]").textContent = msg;
      if (pct != null) ov.querySelector("[data-b]").style.width = Math.max(2, Math.min(100, pct)) + "%";
    } catch (e) {}
  }
  // Diagnóstico interno: vai junto no envio (deep.diag) para depuração; NÃO aparece na tela do cliente.
  const DIAG = [];
  function dlog(step, ok, note) { DIAG.push({ step, ok, note: note || "" }); }
  function progressEnd(msg, ok) {
    progress(msg, 100);
    const el = ov;
    ov = null;
    setTimeout(() => el && el.remove(), ok ? 5000 : 9000);
  }

  // ---------- Utilidades de navegação ----------
  async function waitFor(fn, timeout = 15000, step = 300) {
    const t0 = Date.now();
    while (Date.now() - t0 < timeout) {
      try { const v = fn(); if (v) return v; } catch (e) {}
      await sleep(step);
    }
    return null;
  }

  /** Converte "há 3 semanas", "há um ano", "2 months ago" em dias. */
  function ageDays(s) {
    const t = norm(s);
    let m = t.match(/(?:ha|faz)\s+(um|uma|\d+)\s+(minuto|hora|dia|semana|mes|meses|ano)/);
    if (!m) m = t.match(/(a|an|\d+)\s+(minute|hour|day|week|month|year)s?\s+ago/);
    if (!m) return null;
    const n = /^\d+$/.test(m[1]) ? parseInt(m[1], 10) : 1;
    const u = m[2];
    const mult = /minut|hora|hour/.test(u) ? 0 : /dia|day/.test(u) ? 1 : /semana|week/.test(u) ? 7 : /mes|month/.test(u) ? 30 : 365;
    return n * mult;
  }

  /** Resolução real de uma imagem do Google: pede um tamanho grande e lê o que
   *  o Google devolve (ele nunca entrega mais que o original). Serve para medir a
   *  qualidade da foto de capa/perfil. Retorna null se não carregar a tempo. */
  async function imgRes(url) {
    if (!url) return null;
    const big = url.replace(/=w\d+-h\d+[^/]*$/, "=w1600-h1600").replace(/=s\d+[^/]*$/, "=s1600");
    return await new Promise((res) => {
      const im = new Image();
      let done = false;
      const end = (v) => { if (!done) { done = true; res(v); } };
      const t = setTimeout(() => end(null), 7000);
      im.onload = () => { clearTimeout(t); end(im.naturalWidth ? { w: im.naturalWidth, h: im.naturalHeight } : null); };
      im.onerror = () => { clearTimeout(t); end(null); };
      try { im.src = big; } catch (e) { end(null); }
    });
  }

  /** Painel rolável do Maps (o maior elemento com rolagem dentro do main). */
  function mapsPane() {
    const m = main();
    if (!m) return null;
    const cands = [...m.querySelectorAll(".m6QErb.DxyBCb, .m6QErb[tabindex], div[tabindex='-1']")];
    const scrollable = (el) => el.scrollHeight > el.clientHeight + 40 && el.clientHeight > 150;
    let best = cands.filter(scrollable).sort((a, b) => b.scrollHeight - a.scrollHeight)[0];
    if (best) return best;
    let bestH = 0;
    for (const el of m.querySelectorAll("div")) {
      if (!scrollable(el)) continue;
      const oy = getComputedStyle(el).overflowY;
      if ((oy === "auto" || oy === "scroll") && el.scrollHeight > bestH) { best = el; bestH = el.scrollHeight; }
    }
    return best || m;
  }

  /** Rola até o fim (até a altura parar de crescer) ou até `until()`. */
  async function scrollAll(pane, o = {}) {
    const max = o.max ?? 30, wait = o.wait ?? 900;
    let last = -1, stable = 0;
    for (let i = 0; i < max; i++) {
      if (o.until && o.until()) break;
      try { pane ? pane.scrollTo(0, pane.scrollHeight) : window.scrollTo(0, document.body.scrollHeight); } catch (e) {}
      await sleep(wait);
      const h = pane ? pane.scrollHeight : document.body.scrollHeight;
      if (h === last) { if (++stable >= (o.stable ?? 3)) break; } else { stable = 0; last = h; }
      if (o.onStep) o.onStep(i);
    }
    try { pane ? pane.scrollTo(0, 0) : window.scrollTo(0, 0); } catch (e) {}
    await sleep(400);
  }

  /** Expande "Mais"/"Ver mais" (textos de avaliações, descrições). Só botões de expandir. */
  async function expandMore(root, max = 200) {
    let n = 0;
    for (const b of (root || document).querySelectorAll("button")) {
      if (n >= max) break;
      const t = norm(txt(b));
      const isExpand = b.getAttribute("aria-expanded") === "false" || /expand/i.test(b.getAttribute("jsaction") || "");
      if (isExpand && /^(mais|ver mais|more|see more|leia mais)$/.test(t)) {
        try { b.click(); n++; await sleep(60); } catch (e) {}
      }
    }
    return n;
  }

  /** Abre uma aba do painel do Maps pelo rótulo. Só clica em role="tab". */
  async function openTab(labels) {
    const tabs = [...document.querySelectorAll('[role="tab"]')];
    const t = tabs.find((b) => labels.some((l) => norm(lab(b) || txt(b)).includes(l)));
    if (!t) return false;
    if (t.getAttribute("aria-selected") !== "true") { t.click(); await sleep(2400); }
    return true;
  }
  const hasTab = (labels) => [...document.querySelectorAll('[role="tab"]')].some((b) => labels.some((l) => norm(lab(b) || txt(b)).includes(l)));

  /** Volta da subpágina (horários, fotos, perguntas) para a ficha. */
  async function goBack() {
    const back = [...document.querySelectorAll("button")].find((b) => /^(voltar|back)$/.test(norm(lab(b))));
    if (back) back.click(); else history.back();
    await waitFor(() => placeOpen() && document.querySelector('[role="tab"]'), 8000);
    await sleep(900);
  }

  // ---------- Maps: Visão geral ----------
  async function scanOverview() {
    const m = main();
    if (!m) return null;
    await openTab(["visao geral", "overview"]);
    await scrollAll(mapsPane(), { max: 12, wait: 700, stable: 2 });
    await expandMore(m, 20);

    const o = {};
    o.name = txt(m.querySelector("h1"));
    // Nota e total de avaliações (rótulos acessíveis, mais confiáveis que o texto).
    for (const el of m.querySelectorAll("[aria-label]")) {
      const l = lab(el);
      if (o.rating == null) { const r = l.match(/^([0-5][.,]\d)\s*(estrela|star)/i); if (r) o.rating = parseFloat(r[1].replace(",", ".")); }
      if (o.reviewCount == null) { const c = l.match(/^([\d.]+)\s*(avalia|resenha|review|coment)/i); if (c) o.reviewCount = parseInt(c[1].replace(/\./g, ""), 10); }
    }
    o.category = txt(m.querySelector('button[jsaction*="category"]')) || undefined;

    // Foto de capa (destaque no topo) + qualidade. A ficha pública mostra como
    // header a foto que o dono destacou; se não há foto, aparece o aviso de
    // "adicionar foto". Logo (imagem de perfil): imagem pequena e quadrada no
    // topo, perto do nome. Conservador: só AFIRMA presença (nunca ausência de
    // logo), para não inventar dado.
    const gImg = (el) => { const u = (el && (el.currentSrc || el.src)) || ""; return /googleusercontent|ggpht/.test(u) ? u : ""; };
    const headerBtn = [...m.querySelectorAll("button[aria-label]")].find((b) => /^(foto de|photo of)/.test(norm(lab(b))));
    let coverUrl = "";
    if (headerBtn) {
      const im = headerBtn.querySelector("img");
      coverUrl = gImg(im) || (((headerBtn.style && headerBtn.style.backgroundImage) || "").match(/url\(["']?(.*?)["']?\)/) || [])[1] || "";
    }
    const topImgs = [...m.querySelectorAll("img")].filter((im) => gImg(im) && im.getBoundingClientRect().top < 320);
    if (!coverUrl && topImgs.length) coverUrl = gImg(topImgs.sort((a, b) => (b.width * b.height) - (a.width * a.height))[0]);
    if (headerBtn || coverUrl) o.coverPresent = true;
    else if (/adicionar uma foto|seja o primeiro a adicionar|add a photo|no photos/i.test(norm(m.innerText))) o.coverPresent = false;
    o.coverUrl = coverUrl || undefined;
    // Street View SÓ pelo host oficial — o sufixo "-k-no" existe em fotos normais
    // também, então não serve para afirmar que é imagem da rua.
    o.coverStreetview = coverUrl ? /streetviewpixels|\/streetview|cbk\d|panoid=/i.test(coverUrl) : undefined;
    o.coverRes = coverUrl ? await imgRes(coverUrl) : null;

    const logoEl = [...m.querySelectorAll("img")].find((im) => {
      if (!gImg(im) || (im.currentSrc || im.src) === coverUrl) return false;
      const r = im.getBoundingClientRect();
      return r.top < 300 && r.width >= 24 && r.width <= 130 && Math.abs(r.width - r.height) <= 10;
    });
    if (logoEl) { o.logoPresent = true; o.logoUrl = gImg(logoEl); o.logoRes = await imgRes(gImg(logoEl)); }

    // Todos os itens identificados do painel (endereço, telefone, site, plus code,
    // cardápio, reservar, reivindicar…). Vai cru para o servidor interpretar.
    const items = {};
    m.querySelectorAll("[data-item-id]").forEach((el) => {
      const id = el.getAttribute("data-item-id");
      if (!id || items[id]) return;
      items[id] = { label: (lab(el) || txt(el)).replace(/\s+/g, " ").slice(0, 300), href: el.getAttribute("href") || "" };
    });
    o.items = items;
    const clean = (s) => (s || "").replace(/^(endere[cç]o|address|telefone|phone|site|website|plus code)\s*:\s*/i, "").trim();
    if (items.address) o.address = clean(items.address.label);
    const ph = Object.keys(items).find((k) => k.startsWith("phone:tel:"));
    if (ph) o.phone = clean(items[ph].label) || ph.replace("phone:tel:", "");
    if (items.authority) o.website = items.authority.href || clean(items.authority.label);
    if (items.oloc) o.plusCode = clean(items.oloc.label);
    o.claim = !!items.merchant || /reivindicar esta empresa|claim this business/i.test(m.innerText || "");

    // Botões de ação (agendar, reservar, cardápio, pedido…).
    const actRe = /(agendar|marcar|reservar|reserva|cardapio|menu|pedir|fazer pedido|encomendar|delivery|orcamento|comprar|ingresso|book|order|reserve|appointment|schedule)/;
    const acts = new Set();
    m.querySelectorAll("a[href], button, [data-item-id]").forEach((el) => {
      const id = el.getAttribute("data-item-id") || "";
      const l = norm(lab(el) || txt(el));
      if (l.length > 60) return;
      if (/^action:|menu|reserv|order/.test(id) || actRe.test(l)) {
        if (/classificar|ordenar|sort|menu principal|mais opcoes/.test(l)) return;
        acts.add((lab(el) || txt(el)).trim().slice(0, 60));
      }
    });
    o.actions = [...acts].slice(0, 15);

    // Redes sociais vinculadas.
    const soc = new Set();
    m.querySelectorAll("a[href]").forEach((a) => {
      const h = a.getAttribute("href") || "";
      const s = h.match(/(instagram\.com|facebook\.com|tiktok\.com|youtube\.com|linkedin\.com|twitter\.com|x\.com|wa\.me|whatsapp\.com|pinterest\.com)/i);
      if (s) soc.add(s[1].toLowerCase());
    });
    o.social = [...soc];

    // Horários (linhas da tabela de 7 dias).
    const dayRe = /^(segunda|terca|quarta|quinta|sexta|sabado|domingo|monday|tuesday|wednesday|thursday|friday|saturday|sunday)/;
    const hours = [];
    m.querySelectorAll("table tr").forEach((tr) => {
      const t = (tr.cells && tr.cells.length ? [...tr.cells].map((c) => txt(c)).filter(Boolean).join(" ") : txt(tr)).replace(/\s+/g, " ");
      if (dayRe.test(norm(t)) && hours.length < 7) hours.push(t.slice(0, 120));
    });
    if (!hours.length) {
      const el = [...m.querySelectorAll("[aria-label]")].find((e) => /segunda-feira|monday/i.test(lab(e)) && /domingo|sunday/i.test(lab(e)));
      if (el) lab(el).split(/;\s*/).forEach((p) => { if (dayRe.test(norm(p)) && hours.length < 7) hours.push(p.replace(/\.\s*Ocultar.*$/i, "").trim()); });
    }
    // Sem tabela na visão geral: o item "horários" abre uma SUBPÁGINA com os 7
    // dias. Lê lá e volta para a ficha (senão o resto da varredura se perde).
    if (!hours.length) {
      try {
        const oh = m.querySelector('[data-item-id="oh"]');
        if (oh) {
          oh.click();
          // Só a PRIMEIRA tabela (horário de funcionamento); as seguintes são
          // "happy hour", "delivery" etc. Um registro por dia.
          const table = await waitFor(() => document.querySelector('[role="main"] table'), 6000);
          const seenDay = new Set();
          [...(table ? table.querySelectorAll("tr") : [])].forEach((tr) => {
            const t = (tr.cells && tr.cells.length ? [...tr.cells].map((c) => txt(c)).filter(Boolean).join(" ") : txt(tr)).replace(/\s+/g, " ").trim();
            const day = (norm(t).match(dayRe) || [])[1];
            if (day && !seenDay.has(day) && hours.length < 7) { seenDay.add(day); hours.push(t.slice(0, 120)); }
          });
          const sub = main()?.innerText || "";
          if (/podem ser diferentes|may differ/i.test(sub)) o.specialHours = false;
          else if (/horario (especial|de feriado)|holiday hours|special hours/.test(norm(sub))) o.specialHours = true;
          await goBack();
        }
      } catch (e) {}
    }
    o.hours = hours;
    const ot = m.innerText || "";
    if (o.specialHours === undefined) {
      if (/podem ser diferentes|may differ|horario pode variar/i.test(norm(ot))) o.specialHours = false;
      else if (/horario (especial|de feriado)|holiday hours|special hours/i.test(norm(ot))) o.specialHours = true;
    }
    o.popularTimes = /horarios de pico|popular times|movimento/.test(norm(ot));
    const price = [...m.querySelectorAll("[aria-label]")].map(lab).find((l) => /^(pre[cç]o|price)\b/i.test(l));
    if (price) o.price = price.slice(0, 60);

    // Distribuição das notas (5★…1★).
    const dist = {};
    m.querySelectorAll("[aria-label]").forEach((el) => {
      const d = lab(el).match(/^([1-5])\s*(?:estrelas?|stars?)\s*,\s*([\d.]+)/i);
      if (d) dist[d[1]] = parseInt(d[2].replace(/\./g, ""), 10);
    });
    if (Object.keys(dist).length >= 3) o.dist = dist;

    // Seções de Produtos / Serviços / Cardápio e chips de categoria de fotos.
    const secs = new Set();
    m.querySelectorAll("h2, h3, [role='heading']").forEach((h) => {
      const t = norm(txt(h));
      if (/^(produtos|servicos|cardapio|menu|products|services)\b/.test(t)) secs.add(txt(h).slice(0, 40));
      if (/do proprietario|atualizacoes|from the owner|updates/.test(t)) o.ownerPostsSection = true;
    });
    o.productsSections = [...secs];
    o.tabs = [...document.querySelectorAll('[role="tab"]')].map((t) => (lab(t) || txt(t)).slice(0, 40));
    return o;
  }

  // ---------- Maps: Avaliações ----------
  function reviewEls() {
    const all = [...document.querySelectorAll('[role="main"] [data-review-id]')];
    const seen = new Set();
    return all.filter((el) => {
      if (el.parentElement && el.parentElement.closest("[data-review-id]")) return false;
      const id = el.getAttribute("data-review-id");
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    });
  }
  async function scanReviews(total) {
    if (!(await openTab(["avalia", "reviews", "resenha"]))) return null;
    await sleep(1200);
    const r = { sorted: false, items: [], topics: [] };

    // Temas citados ("atendimento, mencionado em 40 avaliações").
    document.querySelectorAll('[role="main"] [aria-label]').forEach((el) => {
      const t = lab(el).match(/^(.{2,40}?),\s*(?:mencionad[oa]|mentioned)\s*(?:em|in)\s*([\d.]+)/i);
      if (t && r.topics.length < 15) r.topics.push({ t: t[1].trim(), n: parseInt(t[2].replace(/\./g, ""), 10) });
    });

    // Ordena por "Mais recentes" para medir frescor e ritmo de avaliações.
    try {
      const sortBtn = [...document.querySelectorAll('[role="main"] button')].find((b) => /classificar|ordenar|sort/.test(norm(lab(b) || txt(b))));
      if (sortBtn) {
        sortBtn.click();
        const item = await waitFor(() => [...document.querySelectorAll('[role="menuitemradio"],[role="menuitem"]')].find((x) => /mais recentes|newest/.test(norm(txt(x)))), 4000);
        if (item) { item.click(); r.sorted = true; await sleep(2600); }
        else document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      }
    } catch (e) {}

    const want = Math.max(10, Math.min(total || 120, 150));
    const pane = mapsPane();
    await scrollAll(pane, {
      max: 70, wait: 1100, stable: 4,
      until: () => reviewEls().length >= want,
      onStep: () => progress(`Lendo avaliações… ${reviewEls().length} de ${want}`, 35 + Math.min(25, (reviewEls().length / want) * 25)),
    });
    await expandMore(main(), 200);

    for (const el of reviewEls().slice(0, 200)) {
      const t = el.innerText || "";
      const star = el.querySelector('[role="img"][aria-label*="estrela" i], [role="img"][aria-label*="star" i]');
      let rating = star ? parseInt((lab(star).match(/([1-5])/) || [])[1], 10) : NaN;
      if (isNaN(rating)) { const mm = t.match(/\b([1-5])\/5\b/); rating = mm ? parseInt(mm[1], 10) : NaN; }
      const replyIdx = t.search(/Resposta d[oa] propriet|Response from the owner/i);
      const body = replyIdx >= 0 ? t.slice(0, replyIdx) : t;
      const reply = replyIdx >= 0 ? t.slice(replyIdx) : "";
      const dateEl = el.querySelector(".rsqaWe");
      const d = ageDays(dateEl ? txt(dateEl) : body);
      r.items.push({
        r: isNaN(rating) ? null : rating,
        d,
        reply: replyIdx >= 0,
        replyD: reply ? ageDays(reply) : null,
        len: (txt(el.querySelector(".wiI7pd")) || "").length,
        guide: /Local Guide/i.test(body),
        photos: el.querySelectorAll('button[style*="background-image"], button[data-photo-index]').length,
      });
    }
    r.loaded = r.items.length;
    r.complete = !!total && r.loaded >= total;
    return r;
  }

  // ---------- Maps: Atualizações (postagens) ----------
  // No computador o Google mostra as postagens na seção "Do proprietário" da
  // visão geral, sem aba. Sobe do título até achar a data, sem sair da seção.
  function ownerSection() {
    const h = [...(main()?.querySelectorAll("h2, h3, [role='heading']") || [])].find((x) => /^(do proprietario|from the owner|atualizacoes d|updates from)/.test(norm(txt(x))));
    if (!h) return { opened: false };
    let el = h, last = null;
    for (let i = 0; i < 6 && el.parentElement; i++) {
      el = el.parentElement;
      const t = el.innerText || "";
      if (t.length > 1500 || el.querySelector("h1, .jftiEf, [data-item-id]")) break;
      const d = (t.match(/(há|faz)\s+(um|uma|\d+)\s+(minuto|hora|dia|semana|mês|mes|meses|ano)s?/gi) || []).map(ageDays).filter((x) => x != null);
      if (d.length) { last = Math.min(...d); break; }
    }
    return { opened: true, count: 1, lastDays: last, text: "" };
  }
  async function scanPosts() {
    if (!(await openTab(["atualizacoes", "novidades", "postagens", "updates", "posts"]))) return ownerSection();
    await scrollAll(mapsPane(), { max: 20, wait: 900 });
    const t = main()?.innerText || "";
    const dates = (t.match(/(há|faz)\s+(um|uma|\d+)\s+(minuto|hora|dia|semana|mês|mes|meses|ano)s?/gi) || []).map(ageDays).filter((x) => x != null);
    return { opened: true, count: dates.length, lastDays: dates.length ? Math.min(...dates) : null, text: t.slice(0, 20000) };
  }

  // ---------- Maps: Sobre (atributos + descrição) ----------
  async function scanAbout() {
    if (!(await openTab(["sobre", "about"]))) return null;
    await scrollAll(mapsPane(), { max: 10, wait: 700, stable: 2 });
    await expandMore(main(), 10);
    const m = main();
    const groups = [];
    m.querySelectorAll("h2").forEach((h) => {
      const box = h.parentElement;
      if (!box) return;
      const items = [...box.querySelectorAll("li")].map((li) => (lab(li.querySelector("[aria-label]")) || txt(li)).replace(/\s+/g, " ").trim()).filter((x) => x && x.length <= 90);
      if (items.length) groups.push({ h: txt(h).slice(0, 50), items: items.slice(0, 40) });
    });
    const text = m.innerText || "";
    // Descrição ESCRITA PELO DONO: só a que vem sob o título "Do estabelecimento"
    // / "Do proprietário". O resumo editorial do Google e avisos do Maps não contam.
    let description;
    const head = [...m.querySelectorAll("h2, h3, [role='heading'], div, span")].find((e) => e.children.length === 0 && /^(do estabelecimento|do proprietario|from the owner|from the business)$/.test(norm(txt(e))));
    if (head) {
      const box = head.closest("div[role='region'], section") || head.parentElement?.parentElement || head.parentElement;
      const cand = [...(box ? box.querySelectorAll("div, span") : [])].map((e) => (e.children.length === 0 ? txt(e) : "")).filter((t) => t.length >= 20 && t !== txt(head) && !/google maps|saiba mais/i.test(t));
      if (cand.length) description = cand.sort((a, b) => b.length - a.length)[0].slice(0, 1000);
    }
    return { groups, description, text: text.slice(0, 30000) };
  }

  // ---------- Maps: Galeria de fotos (contagem real) ----------
  async function countGallery() {
    const idx = [...document.querySelectorAll("a[data-photo-index]")].map((a) => parseInt(a.getAttribute("data-photo-index"), 10)).filter((n) => !isNaN(n));
    return idx.length ? Math.max(...idx) + 1 : document.querySelectorAll("a[data-photo-index], div[role='img'][style*='background-image']").length;
  }
  // Data da foto aberta no visualizador ("Foto - nov. de 2026"). O Google só mostra
  // mês e ano. "Captura da imagem" (rodapé) é outra data e não entra aqui.
  const MONTHS = { jan: 1, fev: 2, feb: 2, mar: 3, abr: 4, apr: 4, mai: 5, may: 5, jun: 6, jul: 7, ago: 8, aug: 8, set: 9, sep: 9, out: 10, oct: 10, nov: 11, dez: 12, dec: 12 };
  function shownPhotoDate() {
    const m = (document.body.innerText || "").match(/^\s*(?:foto|photo|v[ií]deo)\s*[-–]\s*([^\n]{3,40})$/im);
    if (!m) return null;
    const t = norm(m[1]);
    const a = t.match(/^([a-z]{3})[a-z]*\.?\s*(?:de\s+)?(\d{4})/);
    if (a && MONTHS[a[1]]) return { y: +a[2], m: MONTHS[a[1]] };
    const d = ageDays(m[1]);
    if (d == null) return null;
    const dt = new Date(Date.now() - d * 864e5);
    return { y: dt.getFullYear(), m: dt.getMonth() + 1 };
  }
  const newest = (list) => list.filter(Boolean).sort((a, b) => b.y * 12 + b.m - (a.y * 12 + a.m))[0] || null;
  // Abre a foto i da grade. Só vale se o endereço mudou: senão a data na tela
  // ainda é a da foto anterior.
  async function photoDateAt(i) {
    const el = document.querySelector(`a[data-photo-index="${i}"]`);
    if (!el) return null;
    const before = location.href;
    el.click();
    if (!(await waitFor(() => location.href !== before, 3000, 150))) return null;
    await sleep(900);
    return shownPhotoDate();
  }
  // A foto 0 pode já estar aberta; por isso ela é lida depois da 1.
  async function readPhotoDates(n) {
    const out = [];
    for (const i of [1, 0, 2, 3, 4, 5].filter((i) => i < Math.max(2, n))) out.push(await photoDateAt(i));
    return out;
  }
  let PHOTO = {};
  async function scanMedia() {
    PHOTO = {};
    const m = main();
    if (!m) return null;
    await openTab(["visao geral", "overview"]);
    // Abre a galeria: tenta o botão da foto principal ("Foto de …"), a aba/seção
    // "Fotos" e, por último, uma miniatura com índice de foto.
    const opener = [...m.querySelectorAll('button, [role="tab"], a')].find((b) => /^(foto de|photo of|ver (as )?fotos|ver tudo|^fotos|^photos|^todas|^tudo|^all)\b/.test(norm(lab(b) || txt(b))))
      || m.querySelector("a[data-photo-index], button[data-photo-index]");
    if (!opener) return { none: true, chips: [] };
    opener.click();
    const ok = await waitFor(() => document.querySelector("a[data-photo-index]"), 9000);
    // A foto de destaque prova que há foto pelo menos tão nova quanto ela.
    const seen = [shownPhotoDate()];
    PHOTO = { latest: newest(seen), exact: false };
    if (!ok) { await goBack(); return null; }
    const res = { chips: [] };
    const chipEls = () => [...document.querySelectorAll('[role="tab"], button[aria-label]')].filter((b) => (lab(b) || txt(b)).length <= 40);
    res.chips = [...new Set(chipEls().map((b) => (lab(b) || txt(b)).trim()))].filter((s) => /tudo|all|recentes|latest|video|propriet|owner|360|interior|fachada|exterior|comida|cardapio|menu|produto|equipe|ambiente|tour/i.test(norm(s))).slice(0, 20);
    const pane = () => [...document.querySelectorAll("div")].filter((d) => d.scrollHeight > d.clientHeight + 40 && d.querySelector("a[data-photo-index]")).sort((a, b) => a.scrollHeight - b.scrollHeight)[0];
    async function countChip(re, label) {
      const c = chipEls().find((b) => re.test(norm(lab(b) || txt(b))));
      if (!c) return undefined;
      c.click(); await sleep(1800);
      progress(`Contando fotos: ${label}…`);
      await scrollAll(pane(), { max: 25, wait: 800, stable: 3 });
      return await countGallery();
    }
    progress("Contando fotos…", 72);
    await scrollAll(pane(), { max: 25, wait: 800, stable: 3 });
    res.total = await countGallery();
    res.owner = await countChip(/^(do|pelo|por)\s+proprietario|^by owner|^from the owner/, "do proprietário");
    res.videos = await countChip(/^videos?$/, "vídeos");
    // "Street View e 360°" mistura a vista da rua: não prova foto 360° da empresa.
    res.has360 = res.chips.some((s) => /360|tour virtual|visita virtual/.test(norm(s)) && !/street ?view|vista d[ae] rua/.test(norm(s))) || undefined;
    // Última imagem: a aba "Mais recentes" vem em ordem de data. Sem ela, só
    // sabemos de fotos "pelo menos tão novas quanto" as que abrimos.
    try {
      progress("Verificando a data da última foto…", 78);
      const own = chipEls().find((b) => /^(do|pelo|por)\s+proprietario|^by owner|^from the owner/.test(norm(lab(b) || txt(b))));
      if (own) {
        own.click(); await sleep(1800);
        const dates = await readPhotoDates(6);
        PHOTO.owner = newest(dates); seen.push(...dates);
      }
      const rec = chipEls().find((b) => /^(mais recentes|recentes|latest|newest)\b/.test(norm(lab(b) || txt(b))));
      if (rec) {
        rec.click(); await sleep(1800);
        const dates = await readPhotoDates(2);
        seen.push(...dates);
        // Só é "a última" se a primeira da lista (índice 0) foi lida.
        PHOTO.exact = !!dates[1];
      }
      PHOTO.latest = newest(seen);
    } catch (e) { PHOTO.exact = false; }
    // Volta para a ficha.
    await goBack();
    return res;
  }

  // ---------- Maps: varredura completa ----------
  async function ensurePlaceOpen(hint) {
    await waitFor(() => placeOpen() || document.querySelector('[role="feed"] a[href*="/maps/place/"]'), 12000);
    if (placeOpen()) return true;
    // Caiu numa lista de resultados: abre o resultado cujo nome bate com o da Busca.
    const links = await waitFor(() => { const a = [...document.querySelectorAll('a[href*="/maps/place/"]')]; return a.length ? a : null; }, 12000);
    if (!links) return !!(await waitFor(placeOpen, 8000));
    const h = norm(hint || "");
    const pick = links.find((a) => h && (norm(lab(a)).includes(h) || h.includes(norm(lab(a))))) || links[0];
    pick.click();
    const ok = !!(await waitFor(placeOpen, 12000));
    if (ok) await sleep(2000);
    return ok;
  }

  async function deepMaps(hint) {
    progress("Abrindo a ficha no Google Maps…", 5);
    const open = await ensurePlaceOpen(hint);
    if (!open) return null;
    await sleep(1500);
    const deep = { v: 6, startedAt: Date.now() };
    const steps = [];
    DIAG.length = 0; // zera o diagnóstico a cada análise (não acumula entre perfis)

    progress("Lendo a visão geral (horários, contatos, botões)…", 12);
    try { deep.overview = await scanOverview(); steps.push("overview"); dlog("Visão geral", true, [deep.overview?.rating ? `nota ${deep.overview.rating}` : "", deep.overview?.reviewCount ? `${deep.overview.reviewCount} avaliações` : "", deep.overview?.coverPresent ? "capa" : "", deep.overview?.logoPresent ? "logo" : ""].filter(Boolean).join(", ")); } catch (e) { deep.overviewError = String(e).slice(0, 120); dlog("Visão geral", false, String(e).slice(0, 80)); }
    const baseText = (main()?.innerText || "").slice(0, 120000);

    progress("Abrindo as avaliações…", 30);
    let reviewsText = "";
    try { deep.reviews = await scanReviews(deep.overview?.reviewCount); if (deep.reviews) { steps.push("reviews"); reviewsText = (main()?.innerText || "").slice(0, 60000); dlog("Avaliações", true, `${deep.reviews.items?.length ?? 0} lidas`); } else { dlog("Avaliações", false, "aba não abriu"); } } catch (e) { dlog("Avaliações", false, String(e).slice(0, 80)); }

    progress("Abrindo as atualizações (postagens)…", 62);
    let postsText = "";
    try { deep.posts = await scanPosts(); if (deep.posts?.opened) { steps.push("posts"); postsText = deep.posts.text || ""; delete deep.posts.text; dlog("Postagens (aba Atualizações)", true, `${deep.posts.count ?? 0} postagem(ns)`); } else { dlog("Postagens", null, "o perfil não tem aba de Atualizações"); } } catch (e) { dlog("Postagens", false, String(e).slice(0, 80)); }

    progress("Lendo a aba Sobre (atributos e descrição)…", 66);
    let aboutText = "";
    try { deep.about = await scanAbout(); if (deep.about) { steps.push("about"); aboutText = deep.about.text || ""; delete deep.about.text; const nAttr = (deep.about.groups || []).reduce((n, g) => n + ((g.items || []).length), 0); dlog("Sobre (atributos)", true, `${nAttr} atributos`); } else { dlog("Sobre", false, "aba não abriu"); } } catch (e) { dlog("Sobre", false, String(e).slice(0, 80)); }

    progress("Abrindo a galeria de fotos…", 70);
    try { deep.media = await scanMedia(); deep.photo = PHOTO; if (deep.media) { steps.push("media"); dlog("Galeria de fotos", !deep.media.none, deep.media.none ? "nenhuma galeria encontrada" : [`${deep.media.total ?? "?"} fotos carregadas na galeria`, deep.media.has360 ? "360°" : "", deep.media.videos ? `${deep.media.videos} vídeos` : ""].filter(Boolean).join(", ")); } else { dlog("Galeria de fotos", false, "não abriu — 360°/vídeos ficam não confirmados"); } } catch (e) { dlog("Galeria de fotos", false, String(e).slice(0, 80)); }

    // Perguntas e respostas (quando o Maps ainda mostra a seção).
    let qaText = "";
    try {
      await openTab(["visao geral", "overview"]);
      const qa = [...(main()?.querySelectorAll("button, a") || [])].find((b) => /perguntas|questions/.test(norm(lab(b) || txt(b))));
      if (qa) { qa.click(); await sleep(2200); await scrollAll(mapsPane(), { max: 10, wait: 800 }); qaText = (main()?.innerText || "").slice(0, 30000); steps.push("qa"); await goBack(); dlog("Perguntas e respostas", true, "seção lida"); } else { dlog("Perguntas e respostas", null, "seção não aparece nesta ficha"); }
    } catch (e) { dlog("Perguntas e respostas", false, String(e).slice(0, 80)); }

    dlog("Data da última foto", PHOTO.latest ? true : null, PHOTO.latest ? `${PHOTO.latest.m}/${PHOTO.latest.y}${PHOTO.exact ? "" : " (ou mais nova)"}` : "não apareceu");
    deep.steps = steps;
    deep.diag = DIAG.map((d) => ({ step: d.step, ok: d.ok, note: d.note }));
    // Sem login no Google, o Maps mostra uma "visualização limitada" (sem a aba
    // de avaliações, sem total). Avisamos para a pessoa entrar na conta Google.
    // Sem o link "Fazer login" do Google = conta conectada.
    deep.loggedIn = !document.querySelector('a[href*="accounts.google.com/ServiceLogin"], a[href*="accounts.google.com/v3/signin"], a[href*="accounts.google.com/signin"]');
    deep.limited = !deep.loggedIn && !hasTab(["avalia", "reviews", "resenha"]) && !(deep.overview && deep.overview.reviewCount);
    deep.ms = Date.now() - deep.startedAt;
    const o = deep.overview || {};
    const photos = [...new Set([...(main()?.querySelectorAll("img") || [])].map((im) => im.currentSrc || im.src || "").filter((u) => /googleusercontent\.com|ggpht\.com/.test(u)).map((u) => u.replace(/=w\d+-h\d+.*$/, "=w600-h400")))].slice(0, 12);
    return {
      name: o.name || txt(main()?.querySelector("h1")),
      text: baseText, reviewsText, postsText, aboutText, qaText,
      mediaText: deep.media ? (deep.media.chips || []).join("\n") : "",
      photos, website: o.website, category: o.category,
      title: document.title, mapsUri: location.href.split("?")[0], isMaps: true, deep,
      ...placeCoords(),
    };
  }

  /** Coordenadas REAIS do lugar, lidas da URL do Maps. "!3d<lat>!4d<lng>" é a
   *  posição exata do estabelecimento; "@lat,lng" é o centro do mapa (fallback). */
  function placeCoords() {
    const href = location.href;
    let m = href.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
    if (!m) m = href.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
    if (!m) return {};
    const lat = parseFloat(m[1]), lng = parseFloat(m[2]);
    return isFinite(lat) && isFinite(lng) ? { lat, lng } : {};
  }

  // ---------- Busca do Google: painel da empresa ----------
  function scanSearch() {
    const kp = document.querySelector('[role="complementary"]') || document.querySelector("#rhs");
    const root = kp || document.body;
    const T = root.innerText || "";
    let name = txt(document.querySelector('[data-attrid="title"]'));
    if (!name && kp) name = txt(kp.querySelector('[role="heading"], h2, h3'));
    if (!name) name = (document.title || "").replace(/\s*[-–].*Google.*/i, "").trim();
    const hrefs = [...root.querySelectorAll("a[href]")].map((a) => a.href);
    const site = hrefs.find((h) => !/google\.|gstatic|schema\.org|youtube\.com\/@|instagram|facebook|tiktok|linkedin|wa\.me/.test(h));
    const social = [...new Set(hrefs.map((h) => (h.match(/(instagram\.com|facebook\.com|tiktok\.com|youtube\.com|linkedin\.com|twitter\.com|x\.com|pinterest\.com)/i) || [])[1]).filter(Boolean).map((s) => s.toLowerCase()))];
    const acts = [...new Set([...root.querySelectorAll("a, button")].map((b) => (lab(b) || txt(b)).trim()).filter((l) => l.length <= 40 && /(agendar|reservar|cardápio|menu|pedir|fazer pedido|orçamento|comprar|book|order|reserve)/i.test(l)))].slice(0, 10);
    const postDates = (T.match(/(há|faz)\s+(um|uma|\d+)\s+(dia|semana|mês|mes|meses|ano)s?/gi) || []);
    const hasPosts = /Atualizações de|Do proprietário|From the owner|Updates from/i.test(T);
    const qa = T.match(/perguntas?\s*[\(（]\s*(\d+)\s*[\)）]/i) || T.match(/Ver todas as\s+(\d+)\s+perguntas/i);
    const cid = (document.querySelector("[data-ludocid]") || {}).getAttribute?.("data-ludocid") || (hrefs.map((h) => (h.match(/[?&]ludocid=(\d+)/) || [])[1]).find(Boolean));
    const placeLink = hrefs.find((h) => /\/maps\/place\//.test(h));
    const addr = txt(root.querySelector('[data-attrid*="address"] span:last-child, [data-attrid="kc:/location/location:address"]')).replace(/^Endereço:\s*/i, "");
    const phone = txt(root.querySelector('[data-attrid*="phone"] span:last-child')).replace(/^Telefone:\s*/i, "") || undefined;
    const category = txt(document.querySelector('[data-attrid="subtitle"] span')) || undefined;
    const mapsUrl = placeLink || (cid ? `https://www.google.com/maps?cid=${cid}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([name, addr].filter(Boolean).join(" "))}`);
    return {
      name, text: T.slice(0, 80000), website: site, category, address: addr || undefined, phone,
      social, actions: acts,
      claim: /Reivindicar esta empresa|Reivindique|É o proprietário desta empresa|Own this business|Claim this business/i.test(T),
      posts: hasPosts ? Math.max(1, postDates.length) : undefined,
      lastPostDays: hasPosts && postDates.length ? Math.min(...postDates.map(ageDays).filter((x) => x != null)) : undefined,
      qaCount: qa ? parseInt(qa[1], 10) : undefined,
      mapsUrl,
    };
  }

  // ---------- Execução ----------
  function send(data) {
    return new Promise((res) => chrome.runtime.sendMessage({ type: "gmnpro-analyze", data }, (r) => res(r || { ok: false, error: chrome.runtime.lastError?.message })));
  }
  function setBtn(b, t, busy) { if (!b) return; b.textContent = t; b.style.opacity = busy ? "0.7" : "1"; b.disabled = !!busy; }
  function finishMsg(resp) {
    return resp?.ok && resp.incomplete ? "Leitura incompleta, sem nota" : resp?.ok ? "✓ Pré-análise aberta (nota " + (resp.score ?? "—") + ")" : resp?.status === 401 ? "Faça login no GMN Profile" : "Erro: " + (resp?.error ?? "falhou");
  }

  async function run(btn, hint, search) {
    if (running) return;
    running = true;
    try {
      if (isMaps()) {
        setBtn(btn, "Analisando a fundo…", true);
        const data = await deepMaps(hint);
        if (!data || !data.name) { progressEnd("Abra a ficha de uma empresa no Maps.", false); setBtn(btn, "Pré-análise GMN", false); return; }
        // Aberto a partir da Busca: junta o que só a Busca mostra (posts, redes…).
        if (search) { const { mapsUrl, text, ...info } = search; data.search = info; data.searchText = (text || "").slice(0, 40000); }
        progress("Enviando ao GMN Profile…", 95);
        const resp = await send(data);
        progressEnd(resp?.ok ? "Pronto! A pré-análise abriu em outra aba." : finishMsg(resp), !!resp?.ok);
        setBtn(btn, finishMsg(resp), false);
      } else {
        setBtn(btn, "Lendo a Busca…", true);
        progress("Lendo o painel da empresa na Busca do Google…", 5);
        await sleep(800);
        const search = scanSearch();
        if (!search.name) { progressEnd("Não encontrei o painel de uma empresa aqui.", false); setBtn(btn, "Pré-análise GMN", false); return; }
        progress("Abrindo a ficha no Google Maps — a análise completa roda lá (aba nova). Não feche a aba do Maps.", 20);
        setBtn(btn, "Abrindo no Maps…", true);
        const resp = await new Promise((res) => chrome.runtime.sendMessage({ type: "gmnpro-open-maps-run", search }, (r) => res(r || { ok: false, error: chrome.runtime.lastError?.message })));
        progressEnd(resp?.ok ? "Análise rodando na aba do Maps. O resultado abre quando terminar." : finishMsg(resp), !!resp?.ok);
        setBtn(btn, resp?.ok ? "Rodando no Maps…" : finishMsg(resp), false);
      }
    } catch (e) {
      progressEnd("Falha: " + (e?.message || e), false);
      setBtn(btn, "Pré-análise GMN", false);
    } finally {
      running = false;
      setTimeout(() => setBtn(btn, "Pré-análise GMN", false), 6000);
    }
  }

  // Mensagens do popup (iniciar) e do background (varredura no Maps aberto por ele).
  chrome.runtime.onMessage.addListener((msg, _s, reply) => {
    if (msg?.type === "gmnpro-run") { run(document.getElementById("gmnpro-btn"), msg.hint, msg.search); reply({ ok: true }); return; }
    if (msg?.type === "gmnpro-ping") { reply({ ok: true, maps: isMaps(), ready: !!main() }); return; }
    // Diagnóstico: devolve só a leitura do painel da Busca (não envia nada).
    if (msg?.type === "gmnpro-search-scan") { reply({ ok: true, data: isMaps() ? null : scanSearch() }); return; }
    if (msg?.type === "gmnpro-deep") {
      if (running) { reply({ ok: false, error: "ocupado" }); return; }
      running = true;
      deepMaps(msg.hint)
        .then((data) => { progressEnd(data ? "Leitura concluída. Gerando a pré-análise…" : "Não consegui abrir a ficha no Maps.", !!data); reply({ ok: !!data, data }); })
        .catch((e) => { progressEnd("Falha na leitura do Maps.", false); reply({ ok: false, error: String(e) }); })
        .finally(() => { running = false; });
      return true; // resposta assíncrona
    }
  });

  // ---------- Botão na página ----------
  function makeBtn() {
    const btn = document.createElement("button");
    btn.id = "gmnpro-btn";
    btn.textContent = "Pré-análise GMN";
    btn.style.cssText = "display:inline-flex;align-items:center;gap:6px;background:#22C7B8;color:#fff;border:0;border-radius:8px;padding:8px 14px;font:700 13px system-ui;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.2);white-space:nowrap";
    btn.addEventListener("click", () => run(btn));
    return btn;
  }
  // No Maps o botão fica FORA da ficha, ao lado dela. Preso dentro da ficha ele
  // ia parar junto de "Escrever uma avaliação", lá embaixo, fora da tela.
  function placeMapsBtn() {
    const m = main();
    let b = document.getElementById("gmnpro-btn");
    if (!m || !placeOpen()) { if (b && !running) b.remove(); return; }
    if (!b) {
      b = makeBtn();
      b.style.cssText += ";position:fixed;z-index:2147483646;padding:11px 16px;box-shadow:0 3px 12px rgba(0,0,0,.35)";
      document.body.appendChild(b);
    }
    const r = m.getBoundingClientRect();
    const left = r.right + 16 + b.offsetWidth < innerWidth ? r.right + 16 : innerWidth - b.offsetWidth - 16;
    b.style.left = Math.max(8, Math.round(left)) + "px";
    b.style.top = "76px";
  }
  function injectButton() {
    try {
      if (isMaps()) { placeMapsBtn(); return; }
      if (document.getElementById("gmnpro-btn")) return;
      const kp = document.querySelector('[role="complementary"]') || document.querySelector("#rhs");
      if (!kp) return;
      document.getElementById("gmnpro-bar")?.remove();
      const bar = document.createElement("div");
      bar.id = "gmnpro-bar";
      bar.style.cssText = "display:flex;justify-content:flex-end;gap:8px;margin:0 0 6px;padding:8px 12px 0;";
      bar.appendChild(makeBtn());
      kp.prepend(bar);
    } catch (e) {}
  }

  setTimeout(injectButton, 1000);
  let pending = false;
  new MutationObserver(() => { if (pending) return; pending = true; setTimeout(() => { pending = false; injectButton(); }, 350); }).observe(document.documentElement, { childList: true, subtree: true });
  // Rede de segurança: recoloca se sumir ou se a ficha mudar de tamanho.
  setInterval(injectButton, 1500);
})();
