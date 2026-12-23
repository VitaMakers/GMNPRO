const $ = (id) => document.getElementById(id);
function setStatus(m, c) { const e = $("status"); e.className = "s" + (c ? " " + c : ""); e.innerHTML = m; }

// O popup só DISPARA a análise: quem faz a varredura profunda é o script da
// página (que mostra o progresso na própria aba). Assim a análise continua
// mesmo quando o popup fecha.
$("go").addEventListener("click", async () => {
  $("go").disabled = true;
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !/google\./.test(tab.url || "")) { setStatus("Abra uma empresa na Busca do Google ou no Google Maps primeiro.", "err"); $("go").disabled = false; return; }
    chrome.tabs.sendMessage(tab.id, { type: "gmnpro-run" }, (r) => {
      if (chrome.runtime.lastError || !r?.ok) { setStatus("Recarregue a página do Google (F5) e tente de novo.", "err"); $("go").disabled = false; return; }
      setStatus("Análise profunda iniciada! Acompanhe o progresso no canto da página. Leva de 1 a 3 minutos.", "ok");
    });
  } catch (e) { setStatus("Falha: " + (e?.message || e), "err"); $("go").disabled = false; }
});
