(() => {
  const OVERLAY_ID = "page-loading-overlay";
  // O overlay inicial sai assim que o HTML estiver pronto: imagens, fontes e
  // dados continuam chegando sob os skeletons de cada seção. O limite só
  // protege contra um DOMContentLoaded que nunca chega.
  const FALLBACK_TIMEOUT = 3000;
  // A navegação mostra o overlay antes de a página sair. Se ela não sair
  // (download, navegação cancelada, link tratado por JS), o overlay some sozinho.
  const NAVIGATION_TIMEOUT = 8000;
  // Navegações rápidas trocam de página antes deste atraso, sem piscar a coroa.
  const NAVIGATION_SHOW_DELAY = 150;
  let initialLoadFinished = false;
  let fallbackTimer = null;
  let navigationTimer = null;
  let navigationShowTimer = null;
  let skeletonRefreshQueued = false;

  // Coroa vetorial compartilhada (js/brand-crown.js, carregado antes deste script).
  const P = globalThis.KingsCrown || { crown: "", book: "", quill: "" };

  // App instalado (PWA): a primeira tela de cada abertura mostra a animação
  // inteira, como a vinheta de abertura de um app de streaming. No site, o
  // carregamento é rápido demais para ela aparecer, e isso é bom.
  const SPLASH_KEY = "kn:splash-shown";
  const SPLASH_MIN = 2650;
  const isInstalledApp = () => {
    try {
      return window.matchMedia("(display-mode: standalone)").matches
        || window.matchMedia("(display-mode: fullscreen)").matches
        || window.navigator.standalone === true;
    } catch {
      return false;
    }
  };
  const takeSplash = () => {
    if (!isInstalledApp()) return false;
    try {
      if (window.sessionStorage.getItem(SPLASH_KEY)) return false;
      window.sessionStorage.setItem(SPLASH_KEY, "1");
      return true;
    } catch {
      return false;
    }
  };
  let splashUntil = 0;
  let splashTimer = null;
  // Saída da abertura: a coroa voa até o logo e a página abre num círculo.
  const SPLASH_LEAVE = 520;

  // Cada letra do nome entra em sequência na abertura do app.
  const letters = (text, start) => [...text]
    .map((char, i) => `<span class="pl-l" style="--i:${start + i}">${char === " " ? "&nbsp;" : char}</span>`)
    .join("");
  // Respingos da gota ao bater no livro (deslocamento e altura do salto).
  const SPLASH_DROPLETS = [[-150, -70], [-95, -100], [-40, -120], [40, -115], [95, -95], [150, -65]]
    .map(([dx, dy]) => `<circle class="pl-splash-droplet" cx="552" cy="682" r="8" style="--dx:${dx}px;--dy:${dy}px" />`)
    .join("");

  const getOverlay = () => {
    let overlay = document.getElementById(OVERLAY_ID);
    if (overlay) return overlay;

    overlay = document.createElement("div");
    overlay.id = OVERLAY_ID;
    overlay.setAttribute("role", "status");
    overlay.setAttribute("aria-live", "polite");
    overlay.setAttribute("aria-label", "Carregando");
    // Navegação: junção "Lacre & Selo" + "Escreve & Vira a Página".
    // Abertura do PWA (.is-splash): "Gota & Onda 3.0" com a coroa oficial, sobre o verde do app.
    // Com "reduzir movimento", o CSS exibe apenas a coroa parada (.page-loading-still).
    overlay.innerHTML = `
      <div class="page-loading-mark" aria-hidden="true">
        <svg class="page-loading-book" viewBox="0 0 220 220" focusable="false">
          <circle class="pl-seal-track" cx="110" cy="110" r="94" />
          <circle class="pl-seal-ring" cx="110" cy="110" r="94" />
          <circle class="pl-seal-warm" cx="110" cy="110" r="85" />
          <g transform="translate(110 116) scale(0.72) translate(-110 -110)">
            <ellipse class="pl-book-shadow" cx="110" cy="149" rx="68" ry="6" />
            <path class="pl-book-base" d="M40 137 C65 133 89 134 110 140 C131 134 155 133 180 137 L180 143 C155 139 131 140 110 146 C89 140 65 139 40 143 Z" />
            <path class="pl-page" d="M110 84 C90 76 66 75 44 79 L44 135 C66 131 90 132 110 140 Z" />
            <g class="pl-left-lines">
              <line x1="56" y1="95" x2="96" y2="95" />
              <line x1="56" y1="108" x2="92" y2="108" />
              <line x1="56" y1="121" x2="82" y2="121" />
            </g>
            <path class="pl-page" d="M110 84 C130 76 154 75 176 79 L176 135 C154 131 130 132 110 140 Z" />
            <g class="pl-right-lines">
              <line class="pl-line pl-line-1" x1="122" y1="95" x2="164" y2="95" />
              <line class="pl-line pl-line-2" x1="122" y1="108" x2="160" y2="108" />
              <line class="pl-line pl-line-3" x1="122" y1="121" x2="152" y2="121" />
            </g>
            <g class="pl-turning-page">
              <path class="pl-page-tint" d="M110 84 C130 76 154 75 176 79 L176 135 C154 131 130 132 110 140 Z" />
              <line class="pl-turn-line pl-turn-line-1" x1="122" y1="95" x2="164" y2="95" />
              <line class="pl-turn-line" x1="122" y1="108" x2="160" y2="108" />
              <line class="pl-turn-line pl-turn-line-3" x1="122" y1="121" x2="152" y2="121" />
            </g>
            <line class="pl-spine" x1="110" y1="84" x2="110" y2="144" />
            <g class="pl-quill">
              <g class="pl-quill-wobble">
                <g transform="rotate(34)">
                  <path class="pl-quill-nib" d="M0 0 L-3.6 -9.5 L-2 -14.5 L2 -14.5 L3.6 -9.5 Z" />
                  <line class="pl-quill-slit" x1="0" y1="0" x2="0" y2="-7.5" />
                  <rect class="pl-quill-collar" x="-2.4" y="-17.2" width="4.8" height="2.6" rx="1" />
                  <path class="pl-quill-feather" fill-rule="evenodd" d="M0 -64 C7 -56 10.5 -45 9 -35 L4.6 -32.4 L8.5 -29.6 C7.6 -24 4.8 -20 1.8 -17.5 L-1.8 -17.5 C-4.8 -20 -7.6 -24 -8.5 -29.6 L-4.6 -32.4 L-9 -35 C-10.5 -45 -7 -56 0 -64 Z M-0.9 -18 L0.9 -18 L0.6 -52 L-0.6 -52 Z" />
                </g>
              </g>
            </g>
          </g>
        </svg>
        <svg class="page-loading-splash" viewBox="100 130 800 720" focusable="false">
          <defs>
            <mask id="page-loading-wave-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="1000" height="1000">
              <circle class="pl-splash-mask" cx="500" cy="675" r="460" fill="#ffffff" />
            </mask>
            <mask id="page-loading-crown-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="1000" height="1000">
              <g fill="#ffffff">
                <path d="${P.crown}" fill-rule="evenodd" />
                <path d="${P.book}" fill-rule="evenodd" />
              </g>
            </mask>
          </defs>
          <g class="pl-splash-ghost">
            <path d="${P.crown}" fill-rule="evenodd" />
            <path d="${P.book}" fill-rule="evenodd" />
          </g>
          <circle class="pl-splash-ripple" cx="500" cy="675" r="340" />
          <circle class="pl-splash-ripple pl-splash-ripple-2" cx="500" cy="675" r="340" />
          <g class="pl-splash-reveal" mask="url(#page-loading-wave-mask)">
            <path d="${P.crown}" fill-rule="evenodd" />
            <path d="${P.book}" fill-rule="evenodd" />
          </g>
          <g mask="url(#page-loading-crown-mask)">
            <g transform="skewX(-20)"><rect class="pl-splash-shine" x="-300" y="150" width="120" height="800" /></g>
          </g>
          <path class="pl-splash-drop" d="M552 612 C552 612 566 632 566 641 A14 14 0 1 1 538 641 C538 632 552 612 552 612 Z" />
          ${SPLASH_DROPLETS}
          <path class="pl-splash-quill" d="${P.quill}" fill-rule="evenodd" />
        </svg>
        <svg class="page-loading-still" viewBox="100 130 800 760" focusable="false"><path d="${P.crown}" fill-rule="evenodd"/><path d="${P.book}" fill-rule="evenodd"/><path d="${P.quill}" fill-rule="evenodd"/></svg>
      </div>
      <p class="page-loading-wordmark" aria-hidden="true">${letters("King's", 0)}${letters(" ", 6)}<span class="pl-wm-rest">${letters("Newsletter", 7)}</span></p>
      <p class="page-loading-tagline" aria-hidden="true">As notícias que importam</p>`;
    // Tocar na abertura do app pula a vinheta.
    overlay.addEventListener("pointerdown", () => {
      if (!overlay.classList.contains("is-splash")) return;
      splashUntil = 0;
      if (initialLoadFinished) leaveSplash();
    });

    (document.body || document.documentElement).append(overlay);
    return overlay;
  };

  const show = ({ splash = false } = {}) => {
    const overlay = getOverlay();
    if (splashTimer) window.clearTimeout(splashTimer);
    splashTimer = null;
    overlay.classList.remove("is-leaving");
    overlay.querySelector(".page-loading-mark").style.transformOrigin = "";
    overlay.classList.toggle("is-splash", splash);
    overlay.classList.remove("is-animating", "is-hidden");
    void overlay.offsetWidth;
    overlay.classList.add("is-animating");
    overlay.setAttribute("aria-hidden", "false");
    document.documentElement.classList.add("page-loader-active");
  };

  const clearNavigationTimer = () => {
    if (navigationTimer) window.clearTimeout(navigationTimer);
    if (navigationShowTimer) window.clearTimeout(navigationShowTimer);
    navigationTimer = null;
    navigationShowTimer = null;
  };

  const showForNavigation = () => {
    clearNavigationTimer();
    navigationShowTimer = window.setTimeout(() => {
      navigationShowTimer = null;
      show();
      navigationTimer = window.setTimeout(hide, NAVIGATION_TIMEOUT);
    }, NAVIGATION_SHOW_DELAY);
  };

  const hide = () => {
    clearNavigationTimer();
    const overlay = getOverlay();
    overlay.classList.remove("is-animating");
    overlay.classList.add("is-hidden");
    overlay.setAttribute("aria-hidden", "true");
    document.documentElement.classList.remove("page-loader-active");
  };

  const prefersReducedMotion = () => {
    try {
      return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch {
      return false;
    }
  };

  const findVisibleLogo = () => [...document.querySelectorAll(".logo-img")].find(logo => {
    const rect = logo.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < window.innerHeight;
  });

  // Fim da abertura do app: a coroa encolhe até o logo do cabeçalho enquanto a
  // página aparece num círculo que se abre a partir dela. Fora da abertura, ou
  // com "reduzir movimento", o overlay só some.
  const leaveSplash = () => {
    const overlay = getOverlay();
    if (overlay.classList.contains("is-leaving")) return;
    if (!overlay.classList.contains("is-splash") || overlay.classList.contains("is-hidden") || prefersReducedMotion()) {
      hide();
      return;
    }
    if (splashTimer) window.clearTimeout(splashTimer);

    const mark = overlay.querySelector(".page-loading-mark");
    const art = overlay.querySelector(".page-loading-splash").getBoundingClientRect();
    const markRect = mark.getBoundingClientRect();
    // viewBox "100 130 800 720": a coroa tem centro em (500, 500) e 726 de largura.
    const cx = art.left + art.width * 0.5;
    const cy = art.top + art.height * ((500 - 130) / 720);
    const crownWidth = art.width * (726 / 800);
    let fly = "translate(0px, -24px) scale(0.6)";
    const logo = findVisibleLogo();
    if (logo && crownWidth > 0) {
      // No PNG do logo (900 × 107), a coroa ocupa os primeiros 150 px.
      const rect = logo.getBoundingClientRect();
      const targetX = rect.left + rect.width * (75 / 900);
      const targetY = rect.top + rect.height * 0.5;
      const scale = (rect.width * (150 / 900)) / crownWidth;
      fly = `translate(${targetX - cx}px, ${targetY - cy}px) scale(${scale})`;
    }
    const far = Math.hypot(Math.max(cx, window.innerWidth - cx), Math.max(cy, window.innerHeight - cy));

    mark.style.transformOrigin = `${cx - markRect.left}px ${cy - markRect.top}px`;
    overlay.style.setProperty("--pl-fly", fly);
    overlay.style.setProperty("--pl-hole-x", `${cx}px`);
    overlay.style.setProperty("--pl-hole-y", `${cy}px`);
    overlay.style.setProperty("--pl-hole-end", `${Math.ceil(far) + 2}px`);
    overlay.classList.add("is-leaving");
    splashTimer = window.setTimeout(hide, SPLASH_LEAVE);
  };

  const finishInitialLoad = () => {
    if (initialLoadFinished) return;
    initialLoadFinished = true;
    if (fallbackTimer) window.clearTimeout(fallbackTimer);
    // A abertura do app espera a animação terminar, mesmo com a página pronta.
    const wait = splashUntil - Date.now();
    if (wait > 0) splashTimer = window.setTimeout(leaveSplash, wait);
    else leaveSplash();
  };

  const isNavigableInternalLink = anchor => {
    if (!anchor || (anchor.target && anchor.target !== "_self")) return false;
    if (anchor.hasAttribute("download")) return false;
    if (anchor.origin !== window.location.origin) return false;
    if (anchor.protocol !== "http:" && anchor.protocol !== "https:") return false;

    const current = new URL(window.location.href);
    const target = new URL(anchor.href, window.location.href);
    return target.pathname !== current.pathname || target.search !== current.search;
  };

  const isSkeletonImageCandidate = image => {
    if (image.closest(`#${OVERLAY_ID}, .logo, .brand, .login-card-mark`)) return false;
    return Boolean(
      image.getAttribute("loading") === "lazy"
      || image.src.startsWith("http")
      || image.matches(".gallery-image-wrap img, .mandate-portrait-image, .atlas-book-card-image")
    );
  };

  const prepareImageSkeleton = image => {
    if (!(image instanceof HTMLImageElement) || !isSkeletonImageCandidate(image)) return;
    image.classList.add("page-skeleton-image");

    const markLoaded = () => {
      image.classList.remove("is-loading");
      image.classList.add("is-loaded");
    };
    const markFailed = () => {
      image.classList.remove("is-loading");
      image.classList.add("is-error");
    };

    if (image.complete) {
      if (image.naturalWidth > 0) markLoaded();
      else markFailed();
      return;
    }

    if (image.classList.contains("is-loading")) return;
    image.classList.remove("is-error", "is-loaded");
    image.classList.add("is-loading");
    image.addEventListener("load", markLoaded, { once: true });
    image.addEventListener("error", markFailed, { once: true });
  };

  const refreshSkeletons = () => {
    skeletonRefreshQueued = false;
    document.querySelectorAll("img").forEach(prepareImageSkeleton);

    document.querySelectorAll(".data-loading, .catalog-loading, #tax-history").forEach(element => {
      const isLoading = element.matches(".data-loading, .catalog-loading")
        || element.getAttribute("aria-busy") === "true";
      element.classList.toggle("page-skeleton-block", isLoading);
    });

    document.querySelectorAll("[data-meter-value], [data-meter-rate], [data-meter-compact], [data-meter-share]")
      .forEach(element => {
        const isLoading = element.closest("[aria-busy='true']");
        element.classList.toggle("page-skeleton-value", Boolean(isLoading));
      });

    document.querySelectorAll("[data-meter-status], #economy-chart-status").forEach(element => {
      const isLoading = element.matches("[data-state='loading']")
        || /carregando|loading/i.test(element.textContent || "");
      element.classList.toggle("page-skeleton-line", isLoading);
    });

    document.querySelectorAll("#economy-history-chart").forEach(chart => {
      const isLoading = /carregando|loading/i.test(chart.textContent || "") && !chart.querySelector("path, polyline, line");
      chart.classList.toggle("page-skeleton-chart", isLoading);
    });
  };

  const queueSkeletonRefresh = () => {
    if (skeletonRefreshQueued) return;
    skeletonRefreshQueued = true;
    window.requestAnimationFrame(refreshSkeletons);
  };

  // Só cobre a página enquanto o HTML ainda está sendo lido; depois disso o
  // conteúdo aparece e os skeletons indicam o que ainda carrega.
  const splash = takeSplash();
  if (splash) splashUntil = Date.now() + SPLASH_MIN;
  if (document.readyState === "loading") {
    show({ splash });
    document.addEventListener("DOMContentLoaded", finishInitialLoad, { once: true });
  } else {
    if (splash) show({ splash });
    finishInitialLoad();
  }
  refreshSkeletons();

  const skeletonObserver = new MutationObserver(queueSkeletonRefresh);
  skeletonObserver.observe(document.documentElement, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["aria-busy", "data-state", "loading", "src"]
  });

  document.addEventListener("click", event => {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (!(event.target instanceof Element)) return;

    const anchor = event.target.closest("a");
    if (!isNavigableInternalLink(anchor)) return;
    // Decide depois que todos os handlers rodaram: cards e fichas usam links
    // reais, mas abrem o conteúdo na própria página com preventDefault().
    window.setTimeout(() => {
      if (!event.defaultPrevented) showForNavigation();
    }, 0);
  }, true);

  window.addEventListener("beforeunload", () => showForNavigation());
  window.addEventListener("pageshow", event => {
    // Voltar/avançar pode restaurar a página do cache com o overlay da saída.
    if (event.persisted) {
        hide();
    }
    finishInitialLoad();
  });

  if (!initialLoadFinished) fallbackTimer = window.setTimeout(finishInitialLoad, FALLBACK_TIMEOUT);

  window.pageLoader = Object.freeze({ show: () => show(), splash: () => show({ splash: true }), hide, ready: finishInitialLoad });
  window.pageSkeleton = Object.freeze({ refresh: refreshSkeletons });
})();
