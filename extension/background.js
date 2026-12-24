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
  return { ok: true, url: out.url, score: out.report?.score, incomplete: !!out.incomplete };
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
    await sendToTab(tabId, { type: "gmnpro-run", hint: search.name, search });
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
});
