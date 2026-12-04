// Instalação do app (PWA): botão próprio no cabeçalho, atalho no lançador do celular
// e um convite discreto ao entrar no site.
//
// Chrome, Edge e Android avisam que o app pode ser instalado com "beforeinstallprompt"
// (capturado cedo em sidebar.js, em window.__knInstallPrompt). O iPhone não tem esse
// aviso: lá o convite explica o caminho Compartilhar → Adicionar à Tela de Início.
(() => {
  const DISMISS_KEY = "kn-install-dismissed-at";
  const INSTALLED_KEY = "kn-app-installed";
  const DISMISS_DAYS = 14;
  const PROMPT_DELAY = 4000;

  const standalone = () =>
    window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  const isIos = () =>
    /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isIosSafari = () => isIos() && !/crios|fxios|edgios/i.test(navigator.userAgent);
  const read = key => { try { return localStorage.getItem(key); } catch { return null; } };
  const write = (key, value) => { try { localStorage.setItem(key, value); } catch { /* modo privado */ } };

  const state = {
    deferred: window.__knInstallPrompt || null,
    installed: standalone() || read(INSTALLED_KEY) === "1"
  };

  const canInstall = () => !state.installed && !standalone() && (Boolean(state.deferred) || isIosSafari());
  const recentlyDismissed = () => {
    const at = Number(read(DISMISS_KEY));
    return at > 0 && Date.now() - at < DISMISS_DAYS * 864e5;
  };

  let sheet = null;
  const closeSheet = ({ remember = false } = {}) => {
    if (!sheet) return;
    if (remember) write(DISMISS_KEY, String(Date.now()));
    const current = sheet;
    sheet = null;
    current.classList.remove("is-open");
    window.setTimeout(() => current.remove(), 260);
  };

  const openSheet = ({ manual = false } = {}) => {
    if (sheet || !canInstall()) return;
    const ios = !state.deferred && isIosSafari();
    sheet = document.createElement("section");
    sheet.className = "kn-install-sheet";
    sheet.setAttribute("role", "dialog");
    sheet.setAttribute("aria-labelledby", "kn-install-title");
    sheet.innerHTML = `
      <img class="kn-install-icon" src="/assets/icons/kn-crown-192.png" width="56" height="56" alt="">
      <div class="kn-install-text">
        <h2 id="kn-install-title">Instale o King&#39;s Newsletter</h2>
        <p>${ios
          ? 'Toque em <strong>Compartilhar</strong> <i class="fas fa-arrow-up-from-bracket" aria-hidden="true"></i> e depois em <strong>Adicionar à Tela de Início</strong>.'
          : "Abra as notícias do dia com um toque, direto da tela inicial, mesmo com a internet fraca."}</p>
      </div>
      <div class="kn-install-actions">
        ${ios ? "" : '<button type="button" class="kn-install-confirm"><i class="fas fa-download" aria-hidden="true"></i> Instalar</button>'}
        <button type="button" class="kn-install-dismiss">${ios ? "Entendi" : "Agora não"}</button>
      </div>`;
    document.body.append(sheet);
    requestAnimationFrame(() => requestAnimationFrame(() => sheet?.classList.add("is-open")));
    sheet.querySelector(".kn-install-confirm")?.addEventListener("click", () => install());
    sheet.querySelector(".kn-install-dismiss").addEventListener("click", () => closeSheet({ remember: true }));
    if (manual) sheet.querySelector("button")?.focus({ preventScroll: true });
  };

  // Pede a instalação ao navegador; no iPhone mostra as instruções.
  const install = async () => {
    if (!state.deferred) {
      openSheet({ manual: true });
      return;
    }
    const prompt = state.deferred;
    state.deferred = null;
    window.__knInstallPrompt = null;
    closeSheet();
    prompt.prompt();
    const { outcome } = await prompt.userChoice.catch(() => ({ outcome: "dismissed" }));
    if (outcome !== "accepted") write(DISMISS_KEY, String(Date.now()));
    sync();
  };

  // Botão do cabeçalho: aparece só quando dá para instalar.
  const headerButton = () => {
    let button = document.getElementById("site-install-app");
    const actions = document.querySelector(".site-header .header-nav-actions");
    if (!button && actions) {
      button = document.createElement("button");
      button.type = "button";
      button.id = "site-install-app";
      button.className = "site-install-button";
      button.innerHTML = '<i class="fas fa-download" aria-hidden="true"></i><span>Instalar app</span>';
      button.addEventListener("click", () => install());
      actions.prepend(button);
    }
    return button;
  };

  const sync = () => {
    const available = canInstall();
    const button = headerButton();
    if (button) button.hidden = !available;
    // Botões "Instalar app" das próprias páginas (ex.: Sobre) e a dica para quando não dá.
    document.querySelectorAll("[data-install-app]").forEach(pageButton => {
      pageButton.hidden = !available;
      if (!pageButton.dataset.installBound) {
        pageButton.dataset.installBound = "1";
        pageButton.addEventListener("click", () => install());
      }
    });
    document.querySelectorAll("[data-install-hint]").forEach(hint => { hint.hidden = available || state.installed; });
    document.documentElement.classList.toggle("kn-can-install", available);
    window.dispatchEvent(new CustomEvent("kn:install-change", { detail: { available } }));
    if (!available) closeSheet();
  };

  window.KNInstall = { canInstall, install };

  window.addEventListener("kn:install-available", () => {
    state.deferred = window.__knInstallPrompt;
    sync();
    if (!recentlyDismissed()) window.setTimeout(() => openSheet(), PROMPT_DELAY);
  });
  window.addEventListener("appinstalled", () => {
    state.installed = true;
    state.deferred = null;
    write(INSTALLED_KEY, "1");
    sync();
  });
  window.addEventListener("site:navigation-ready", sync);

  sync();
  if (canInstall() && !recentlyDismissed()) window.setTimeout(() => openSheet(), PROMPT_DELAY);
})();
