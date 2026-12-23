const API = "https://app.vitamakers.com.br";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Mantém o service worker vivo durante uma análise longa (chamar uma API da
// extensão a cada 20s reinicia o contador de inatividade do Chrome).
function keepAlive() {
  const t = setInterval(() => chrome.runtime.getPlatformInfo(() => {}), 20000);
  return () => clearInterval(t);
}

async function postAnalyze(data) {
  const res = await fetch(API + "/api/extension/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(data),
  });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) return { ok: false, status: res.status, error: out.detail || out.error || res.status };
  if (out.url) chrome.tabs.create({ url: out.url });
  return { ok: true, url: out.url, score: out.report?.score };
}

function waitTabComplete(tabId, timeout = 30000) {
  return new Promise((resolve) => {
    const done = () => { chrome.tabs.onUpdated.removeListener(fn); clearTimeout(t); resolve(); };
    const fn = (id, info) => { if (id === tabId && info.status === "complete") done(); };
    const t = setTimeout(done, timeout);
    chrome.tabs.onUpdated.addListener(fn);
  });
}

function sendToTab(tabId, msg) {
  return new Promise((resolve) => {
    chrome.tabs.sendMessage(tabId, msg, (r) => resolve(chrome.runtime.lastError ? null : r));
  });
}

/** Abre a empresa no Maps (aba ativa, para a página renderizar e rolar de verdade),
 *  roda a varredura profunda lá e junta com o que foi lido na Busca. */
async function searchThenMaps(search) {
  const stop = keepAlive();
  let tabId = null;
  try {
    const tab = await chrome.tabs.create({ url: search.mapsUrl, active: true });
    tabId = tab.id;
    await waitTabComplete(tabId);
    // Espera o content script do Maps ficar pronto.
    let ready = false;
    for (let i = 0; i < 40 && !ready; i++) {
      const p = await sendToTab(tabId, { type: "gmnpro-ping" });
      ready = !!(p && p.ready);
      if (!ready) await sleep(1000);
    }
    let deep = null;
    if (ready) {
      await sleep(2500); // dá tempo do painel da empresa carregar por completo
      const r = await sendToTab(tabId, { type: "gmnpro-deep", hint: search.name });
      if (r && r.ok) deep = r.data;
    }
    const { mapsUrl, text: searchText, ...searchInfo } = search;
    // Sem Maps (bloqueado/sem ficha): envia só a Busca, como antes.
    const data = deep
      ? { ...deep, search: searchInfo, searchText: (searchText || "").slice(0, 40000) }
      : { name: search.name, text: searchText, website: search.website, category: search.category, title: search.name, isMaps: false, search: searchInfo };
    const resp = await postAnalyze(data);
    if (tabId != null) chrome.tabs.remove(tabId).catch(() => {});
    return { ...resp, mapsRead: !!deep };
  } catch (e) {
    return { ok: false, error: String(e) };
  } finally {
    stop();
  }
}

/** "Sempre no Maps": abre a ficha no Maps numa aba VISÍVEL que fica aberta e
 *  dispara a análise completa lá dentro (o mesmo caminho confiável de quando se
 *  clica direto no Maps). Não fecha a aba — o gestor acompanha e o resultado
 *  abre em outra aba quando termina. */
async function openMapsAndRun(search) {
  const stop = keepAlive();
  try {
    const tab = await chrome.tabs.create({ url: search.mapsUrl, active: true });
    const tabId = tab.id;
    await waitTabComplete(tabId);
    let ready = false;
    for (let i = 0; i < 40 && !ready; i++) {
      const p = await sendToTab(tabId, { type: "gmnpro-ping" });
      ready = !!(p && p.ready);
      if (!ready) await sleep(1000);
    }
    if (!ready) return { ok: false, error: "A aba do Maps não respondeu. Abra a empresa no Maps e clique no botão lá." };
    await sleep(1500); // deixa o painel assentar antes de disparar
    await sendToTab(tabId, { type: "gmnpro-run", hint: search.name });
    return { ok: true, opened: true };
  } catch (e) {
    return { ok: false, error: String(e) };
  } finally {
    stop();
  }
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type === "gmnpro-open-maps-run") {
    openMapsAndRun(msg.search).then(sendResponse);
    return true;
  }
  if (msg?.type === "gmnpro-analyze") {
    const stop = keepAlive();
    postAnalyze(msg.data).then(sendResponse).catch((e) => sendResponse({ ok: false, error: String(e) })).finally(stop);
    return true;
  }
  if (msg?.type === "gmnpro-search-then-maps") {
    searchThenMaps(msg.search).then(sendResponse);
    return true;
  }
});
