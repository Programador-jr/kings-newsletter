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
  const SPLASH_REVEAL = 1650; // a coroa termina de aparecer em ~1,1 s; segura até aqui
  const SPLASH_MIN = 2300;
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

  const getOverlay = () => {
    let overlay = document.getElementById(OVERLAY_ID);
    if (overlay) return overlay;

    overlay = document.createElement("div");
    overlay.id = OVERLAY_ID;
    overlay.setAttribute("role", "status");
    overlay.setAttribute("aria-live", "polite");
    overlay.setAttribute("aria-label", "Carregando");
    // A pena mergulha no tinteiro, a gota cai e a mancha de tinta revela a coroa (1,8 s).
    // A coroa fica sempre visível bem clara por trás, para cargas rápidas não mostrarem
    // só a pena. Com "reduzir movimento", o CSS mostra a coroa parada.
    overlay.innerHTML = `
      <div class="page-loading-mark" aria-hidden="true">
        <svg class="page-loading-ink" viewBox="100 130 800 760" focusable="false"><defs><mask id="page-loading-blot" maskUnits="userSpaceOnUse" x="-500" y="-500" width="2000" height="2000"><g transform="translate(520 560)"><g><animateTransform attributeName="transform" type="scale" values="0;0;1;1" keyTimes="0;0.36;0.6;1" calcMode="spline" keySplines="0 0 1 1;0.15 0.8 0.3 1;0 0 1 1" dur="1.8s" repeatCount="indefinite"/><path d="M505,0 L504,44 L485,85 L471,126 L462,168 L444,207 L412,238 L379,266 L358,300 L337,337 L301,359 L250,358 L204,354 L175,376 L156,428 L129,483 L90,510 L45,509 L0,501 L-43,494 L-85,480 L-120,449 L-151,416 L-186,399 L-230,398 L-272,389 L-298,355 L-308,308 L-324,272 L-365,256 L-422,244 L-467,218 L-487,177 L-491,132 L-493,87 L-489,43 L-465,0 L-430,-38 L-410,-72 L-419,-112 L-439,-160 L-437,-204 L-405,-234 L-366,-257 L-345,-289 L-337,-337 L-324,-387 L-294,-420 L-252,-437 L-211,-452 L-168,-463 L-122,-457 L-76,-430 L-35,-404 L-0,-409 L39,-445 L84,-477 L128,-477 L164,-450 L198,-424 L239,-413 L284,-405 L321,-383 L347,-347 L371,-312 L398,-279 L415,-240 L409,-191 L389,-141 L385,-103 L419,-74 L471,-41Z" fill="#fff"/></g></g></mask></defs><g class="page-loading-ink-ghost"><path d="${P.crown}" fill-rule="evenodd"/><path d="${P.book}" fill-rule="evenodd"/></g><g class="page-loading-ink-well"><animate attributeName="opacity" values="1;1;0;0" keyTimes="0;0.34;0.42;1" dur="1.8s" repeatCount="indefinite"/><ellipse class="page-loading-ink-soft" cx="510" cy="868" rx="70" ry="14"/><path d="M455,800 Q455,782 470,780 H550 Q565,782 565,800 V850 Q565,868 545,868 H475 Q455,868 455,850 Z"/><rect x="478" y="762" width="64" height="22" rx="6"/><ellipse class="page-loading-ink-dark" cx="510" cy="764" rx="26" ry="6"/></g><g transform="translate(520 560)"><g><animateTransform attributeName="transform" type="scale" values="0;0;1;1" keyTimes="0;0.36;0.6;1" calcMode="spline" keySplines="0 0 1 1;0.15 0.8 0.3 1;0 0 1 1" dur="1.8s" repeatCount="indefinite"/><path class="page-loading-ink-stain" d="M505,0 L504,44 L485,85 L471,126 L462,168 L444,207 L412,238 L379,266 L358,300 L337,337 L301,359 L250,358 L204,354 L175,376 L156,428 L129,483 L90,510 L45,509 L0,501 L-43,494 L-85,480 L-120,449 L-151,416 L-186,399 L-230,398 L-272,389 L-298,355 L-308,308 L-324,272 L-365,256 L-422,244 L-467,218 L-487,177 L-491,132 L-493,87 L-489,43 L-465,0 L-430,-38 L-410,-72 L-419,-112 L-439,-160 L-437,-204 L-405,-234 L-366,-257 L-345,-289 L-337,-337 L-324,-387 L-294,-420 L-252,-437 L-211,-452 L-168,-463 L-122,-457 L-76,-430 L-35,-404 L-0,-409 L39,-445 L84,-477 L128,-477 L164,-450 L198,-424 L239,-413 L284,-405 L321,-383 L347,-347 L371,-312 L398,-279 L415,-240 L409,-191 L389,-141 L385,-103 L419,-74 L471,-41Z" opacity="0"><animate attributeName="opacity" values="0;0;0.16;0.16;0;0" keyTimes="0;0.36;0.38;0.62;0.8;1" dur="1.8s" repeatCount="indefinite"/></path></g></g><g mask="url(#page-loading-blot)"><path d="${P.crown}" fill-rule="evenodd"/><path d="${P.book}" fill-rule="evenodd"/></g><circle cx="552" cy="585" r="11" opacity="0"><animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes="0;0.28;0.29;0.36;0.37;1" dur="1.8s" repeatCount="indefinite"/><animate attributeName="cy" values="585;585;585;640;640" keyTimes="0;0.28;0.29;0.37;1" dur="1.8s" repeatCount="indefinite"/><animate attributeName="r" values="11;11;11;16;16" keyTimes="0;0.28;0.29;0.37;1" dur="1.8s" repeatCount="indefinite"/></circle><g><animateTransform attributeName="transform" type="translate" values="0 -60;-40 150;-40 136;-40 150;0 -40;0 0;0 0" keyTimes="0;0.12;0.17;0.21;0.3;0.38;1" calcMode="spline" keySplines="0.4 0 0.6 1;0.4 0 0.6 1;0.4 0 0.6 1;0.3 0 0.4 1;0.4 0 0.6 1;0 0 1 1" dur="1.8s" repeatCount="indefinite"/><path d="${P.quill}" fill-rule="evenodd"/></g></svg>
        <svg class="page-loading-still" viewBox="100 130 800 760" focusable="false"><path d="${P.crown}" fill-rule="evenodd"/><path d="${P.book}" fill-rule="evenodd"/><path d="${P.quill}" fill-rule="evenodd"/></svg>
      </div>
      <p class="page-loading-wordmark" aria-hidden="true">King&#39;s <span>Newsletter</span></p>`;

    (document.body || document.documentElement).append(overlay);
    return overlay;
  };

  const show = ({ splash = false } = {}) => {
    const overlay = getOverlay();
    overlay.classList.toggle("is-splash", splash);
    // Cada vez que aparece, a animação da pena recomeça do início.
    const ink = overlay.querySelector(".page-loading-ink");
    if (ink && typeof ink.setCurrentTime === "function") {
      ink.setCurrentTime(0);
      ink.unpauseAnimations?.();
      // Na abertura do app a animação roda uma vez e para com a coroa pronta.
      if (splash) window.setTimeout(() => ink.pauseAnimations?.(), SPLASH_REVEAL);
    }
    overlay.classList.remove("is-hidden");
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
    overlay.classList.add("is-hidden");
    overlay.setAttribute("aria-hidden", "true");
    document.documentElement.classList.remove("page-loader-active");
  };

  const finishInitialLoad = () => {
    if (initialLoadFinished) return;
    initialLoadFinished = true;
    if (fallbackTimer) window.clearTimeout(fallbackTimer);
    // A abertura do app espera a animação terminar, mesmo com a página pronta.
    const wait = splashUntil - Date.now();
    if (wait > 0) window.setTimeout(hide, wait);
    else hide();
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
