let themeToggle = null;
let themeIcon = null;
const setTheme = theme => {
  const normalizedTheme = theme === "dark" ? "dark" : "light";
  const isDark = normalizedTheme === "dark";

  document.documentElement.setAttribute("data-theme", normalizedTheme);
  if (themeToggle) {
    themeToggle.setAttribute("aria-label", isDark ? "Ativar tema claro" : "Ativar tema escuro");
    themeToggle.setAttribute("title", isDark ? "Ativar tema claro" : "Ativar tema escuro");
    themeToggle.setAttribute("aria-pressed", String(isDark));
  }
  if (themeIcon) themeIcon.className = isDark ? "fas fa-sun" : "fas fa-moon";
};

const allowedPalettes = new Set(["green", "blue", "purple", "red", "orange", "gray"]);
const paletteDetails = {
  green: { name: "King's Green", color: "#064e46" },
  blue: { name: "Ocean Blue", color: "#2563eb" },
  purple: { name: "Royal Purple", color: "#7c3aed" },
  red: { name: "Imperial Red", color: "#D50032" },
  orange: { name: "Amber", color: "#c65d16" },
  gray: { name: "Mission Gold", color: "#f5c518" }
};
const setPalette = palette => {
  const normalizedPalette = allowedPalettes.has(palette) ? palette : "green";
  const details = paletteDetails[normalizedPalette];
  document.documentElement.setAttribute("data-palette", normalizedPalette);
  document.querySelectorAll("[data-palette-choice]").forEach(button => {
    button.setAttribute("aria-pressed", String(button.dataset.paletteChoice === normalizedPalette));
  });
  const currentName = document.getElementById("site-palette-current-name");
  const currentSwatch = document.getElementById("site-palette-current-swatch");
  if (currentName) currentName.textContent = details.name;
  if (currentSwatch) currentSwatch.style.setProperty("--swatch", details.color);
};

setTheme(localStorage.getItem("theme"));
setPalette(localStorage.getItem("site-palette"));
window.addEventListener("storage", event => {
  if (event.key === "theme") setTheme(event.newValue);
  if (event.key === "site-palette") setPalette(event.newValue);
});

const initializeBackToTop = () => {
  let button = document.getElementById("back-to-top");
  if (!button) {
    button = document.createElement("button");
    button.id = "back-to-top";
    button.className = "back-to-top";
    button.type = "button";
    button.setAttribute("aria-label", "Voltar ao topo");
    button.setAttribute("title", "Voltar ao topo");
    button.setAttribute("aria-hidden", "true");
    button.tabIndex = -1;
    button.innerHTML = '<i class="fas fa-arrow-up" aria-hidden="true"></i>';
  }
  if (button.parentElement !== document.body) document.body.append(button);

  const updateVisibility = () => {
    const visible = window.scrollY > 500;
    button.classList.toggle("is-visible", visible);
    button.setAttribute("aria-hidden", String(!visible));
    button.tabIndex = visible ? 0 : -1;
  };

  window.addEventListener("scroll", updateVisibility, { passive: true });
  button.addEventListener("click", () => {
    window.scrollTo({
      top: 0,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"
    });
  });
  updateVisibility();
};

const appendMarkdownInline = (parent, source) => {
  const tokenPattern = /(\[[^\]]+\]\(https?:\/\/[^)\s]+\)|\*\*\*.+?\*\*\*|___.+?___|\*\*(?:[^*]+|\*[^*]+\*)+\*\*|__(?:[^_]+|_[^_]+_)+__|~~[^~]+~~|\*[^*]+\*|_[^_]+_|\x60[^\x60]+\x60)/g;
  let cursor = 0;
  for (const match of source.matchAll(tokenPattern)) {
    if (match.index > cursor) parent.append(document.createTextNode(source.slice(cursor, match.index)));
    const token = match[0];
    let element;
    if (token.startsWith('[')) {
      const link = token.match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/);
      if (link) {
        try {
          const url = new URL(link[2]);
          if (url.protocol === 'http:' || url.protocol === 'https:') {
            element = document.createElement('a');
            element.href = url.href;
            element.target = '_blank';
            element.rel = 'noopener noreferrer';
            appendMarkdownInline(element, link[1]);
          }
        } catch { /* link inválido vira texto literal */ }
      }
    } else if (token.startsWith('***') || token.startsWith('___')) {
      element = document.createElement('strong');
      const emphasis = document.createElement('em');
      appendMarkdownInline(emphasis, token.slice(3, -3));
      element.append(emphasis);
    } else if (token.startsWith('**') || token.startsWith('__')) {
      element = document.createElement('strong');
      appendMarkdownInline(element, token.slice(2, -2));
    } else if (token.startsWith('~~')) {
      element = document.createElement('del');
      appendMarkdownInline(element, token.slice(2, -2));
    } else if (token.startsWith('\x60')) {
      element = document.createElement('code');
      element.textContent = token.slice(1, -1);
    } else if (token.startsWith('*') || token.startsWith('_')) {
      element = document.createElement('em');
      appendMarkdownInline(element, token.slice(1, -1));
    }
    parent.append(element || document.createTextNode(token));
    cursor = match.index + token.length;
  }
  if (cursor < source.length) parent.append(document.createTextNode(source.slice(cursor)));
};

const renderUpdateMarkdown = (container, markdown) => {
  container.replaceChildren();
  const lines = String(markdown || '').replace(/\r\n?/g, '\n').split('\n');
  let index = 0;
  const isListItem = line => /^\s{0,3}(?:[-*+](?:[ \t]+|$)|\d{1,9}[.)](?:[ \t]+|$))/.test(line);
  const isBlockStart = line => /^(#{1,4}\s|>\s?)/.test(line.trim()) || isListItem(line) || /^(?:[-*_][ \t]*){3,}$/.test(line.trim()) || line.trim().startsWith('\x60\x60\x60');
  while (index < lines.length) {
    const line = lines[index].trim();
    if (!line) { index += 1; continue; }
    if (line.startsWith('\x60\x60\x60')) {
      index += 1;
      const codeLines = [];
      while (index < lines.length && !lines[index].trim().startsWith('\x60\x60\x60')) codeLines.push(lines[index++]);
      if (index < lines.length) index += 1;
      const pre = document.createElement('pre');
      const code = document.createElement('code');
      code.textContent = codeLines.join('\n');
      pre.append(code);
      container.append(pre);
      continue;
    }
    if (/^(?:[-*_][ \t]*){3,}$/.test(line)) {
      container.append(document.createElement('hr'));
      index += 1;
      continue;
    }
    const heading = line.match(/^(#{1,4})\s+(.+)$/);
    if (heading) {
      const element = document.createElement('h' + Math.min(4, heading[1].length + 2));
      appendMarkdownInline(element, heading[2]);
      container.append(element);
      index += 1;
      continue;
    }
    if (line.startsWith('>')) {
      const quote = document.createElement('blockquote');
      while (index < lines.length && lines[index].trim().startsWith('>')) {
        const paragraph = document.createElement('p');
        appendMarkdownInline(paragraph, lines[index++].trim().replace(/^>\s?/, ''));
        quote.append(paragraph);
      }
      container.append(quote);
      continue;
    }
    const listMatch = line.match(/^\s{0,3}(?:([-*+])(?:[ \t]+|$)|(\d{1,9})[.)](?:[ \t]+|$))(.*)$/);
    if (listMatch) {
      const ordered = Boolean(listMatch[2]);
      const list = document.createElement(ordered ? 'ol' : 'ul');
      while (index < lines.length) {
        const itemMatch = lines[index].match(/^\s{0,3}(?:([-*+])(?:[ \t]+|$)|(\d{1,9})[.)](?:[ \t]+|$))(.*)$/);
        if (!itemMatch || Boolean(itemMatch[2]) !== ordered) break;
        const item = document.createElement('li');
        appendMarkdownInline(item, itemMatch[3].trim());
        list.append(item);
        index += 1;
      }
      container.append(list);
      continue;
    }
    const paragraphLines = [line];
    index += 1;
    while (index < lines.length && lines[index].trim() && !isBlockStart(lines[index].trim())) {
      paragraphLines.push(lines[index++].trim());
    }
    const paragraph = document.createElement('p');
    appendMarkdownInline(paragraph, paragraphLines.join(' '));
    container.append(paragraph);
  }
};

const initializeUpdateNotice = async headerActions => {
  if (window.location.pathname === '/admin' || window.location.pathname === '/admin.html') return;
  if (!headerActions || headerActions.querySelector('.site-update-notice')) return;
  try {
    const response = await fetch('/api/updates/active', { headers: { Accept: 'application/json' } });
    if (!response.ok) return;
    const { update } = await response.json();
    if (!update?.activationId || !Number.isInteger(update.maxDisplays) || update.maxDisplays < 1) return;

    const browserKey = 'kings-newsletter:notice-browser-id';
    let browserId = localStorage.getItem(browserKey);
    if (!browserId) {
      browserId = globalThis.crypto?.randomUUID?.();
      if (!browserId && globalThis.crypto?.getRandomValues) {
        const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
        browserId = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
      }
      if (!browserId) return;
      localStorage.setItem(browserKey, browserId);
    }

    const countKey = 'kings-newsletter:notice:' + browserId + ':' + update.activationId;
    const displayed = Number(localStorage.getItem(countKey) || 0);
    if (!Number.isSafeInteger(displayed) || displayed >= update.maxDisplays) return;

    const notice = document.createElement('div');
    notice.className = 'site-update-notice';
    const trigger = document.createElement('button');
    trigger.className = 'site-update-trigger';
    trigger.type = 'button';
    trigger.setAttribute('aria-label', 'Abrir nota de lançamento');
    trigger.setAttribute('aria-controls', 'site-update-panel');
    trigger.setAttribute('aria-expanded', 'false');
    const bell = document.createElement('i');
    bell.className = 'fas fa-bell';
    bell.setAttribute('aria-hidden', 'true');
    const indicator = document.createElement('span');
    indicator.className = 'site-update-indicator';
    indicator.setAttribute('aria-hidden', 'true');
    trigger.append(bell, indicator);

    const panel = document.createElement('aside');
    panel.className = 'site-update-panel';
    panel.id = 'site-update-panel';
    panel.hidden = true;
    panel.setAttribute('role', 'region');
    panel.setAttribute('aria-labelledby', 'site-update-title');
    const header = document.createElement('div');
    header.className = 'site-update-panel-header';
    const brand = document.createElement('div');
    brand.className = 'site-update-brand';
    const mark = document.createElement('span');
    mark.className = 'site-update-mark';
    mark.setAttribute('aria-hidden', 'true');
    // Coroa do logotipo, pintada pela cor do selo (currentColor) via máscara.
    const crown = document.createElement('span');
    crown.className = 'site-update-crown';
    mark.append(crown);
    const brandCopy = document.createElement('span');
    brandCopy.className = 'site-update-brand-copy';
    const brandName = document.createElement('strong');
    brandName.textContent = "KING'S NEWSLETTER";
    const releaseLabel = document.createElement('small');
    releaseLabel.textContent = 'NOTA DE RELEASE';
    brandCopy.append(brandName, releaseLabel);
    brand.append(mark, brandCopy);
    const close = document.createElement('button');
    close.className = 'site-update-close';
    close.type = 'button';
    close.setAttribute('aria-label', 'Fechar nota de lançamento');
    close.textContent = '×';
    header.append(brand, close);
    const eyebrow = document.createElement('span');
    eyebrow.className = 'site-update-eyebrow';
    eyebrow.textContent = 'MUDANÇAS INCLUÍDAS';
    const heading = document.createElement('h2');
    heading.id = 'site-update-title';
    heading.textContent = update.title;
    const body = document.createElement('div');
    body.id = 'site-update-copy';
    body.className = 'site-update-markdown';
    renderUpdateMarkdown(body, update.body);
    panel.append(header, eyebrow, heading, body);
    notice.append(trigger, panel);
    headerActions.append(notice);
    let displayCount = displayed;
    let cleanupListeners = () => {};

    const collapse = () => {
      panel.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
      if (displayCount >= update.maxDisplays) {
        notice.remove();
        cleanupListeners();
      }
    };
    const expand = () => {
      panel.hidden = false;
      trigger.setAttribute('aria-expanded', 'true');
      displayCount += 1;
      localStorage.setItem(countKey, String(displayCount));
    };

    trigger.addEventListener('click', () => {
      if (panel.hidden) expand();
      else collapse();
    });
    close.addEventListener('click', () => {
      collapse();
      if (notice.isConnected) trigger.focus();
      else headerActions.querySelector('button')?.focus();
    });
    const onKeydown = event => {
      if (event.key === 'Escape' && !panel.hidden) {
        collapse();
        if (notice.isConnected) trigger.focus();
        else headerActions.querySelector('button')?.focus();
      }
    };
    const onDocumentClick = event => {
      if (!panel.hidden && !notice.contains(event.target)) collapse();
    };
    document.addEventListener('keydown', onKeydown);
    document.addEventListener('click', onDocumentClick);
    cleanupListeners = () => {
      document.removeEventListener('keydown', onKeydown);
      document.removeEventListener('click', onDocumentClick);
    };
  } catch {
    // Avisos são opcionais; falha de rede ou armazenamento não deve afetar a página.
  }
};

const currentPath = window.location.pathname.replace(/\/+$/, "") || "/";
const canonicalPath = currentPath === "/index.html"
  ? "/"
  : currentPath.replace(/\.html$/, "");

const initializeNavigation = () => {
  themeToggle = document.getElementById("theme-toggle");
  themeIcon = document.getElementById("theme-icon");
  setTheme(localStorage.getItem("theme"));
  setPalette(localStorage.getItem("site-palette"));
  const paletteToggle = document.getElementById("site-palette-toggle");
  const paletteOptions = document.getElementById("site-palette-options");
  let paletteOptionsAnimation = null;
  const paletteMotionDuration = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 500;
  const clearPaletteAnimationStyles = () => {
    ["height", "opacity", "padding-top", "padding-bottom", "margin-top", "overflow"].forEach(property => {
      paletteOptions.style.removeProperty(property);
    });
  };
  const setPalettePickerExpanded = expanded => {
    if (!paletteToggle || !paletteOptions) return;
    const wasExpanded = paletteToggle.getAttribute("aria-expanded") === "true";
    if (wasExpanded === expanded && !paletteOptionsAnimation) return;

    const currentStyles = getComputedStyle(paletteOptions);
    const currentHeight = paletteOptions.hidden ? 0 : paletteOptions.getBoundingClientRect().height;
    const currentOpacity = paletteOptions.hidden ? 0 : Number.parseFloat(currentStyles.opacity) || 1;
    const currentPaddingTop = paletteOptions.hidden ? "0px" : currentStyles.paddingTop;
    const currentPaddingBottom = paletteOptions.hidden ? "0px" : currentStyles.paddingBottom;
    const currentMarginTop = paletteOptions.hidden ? "0px" : currentStyles.marginTop;

    if (paletteOptionsAnimation) {
      paletteOptionsAnimation.cancel();
      paletteOptionsAnimation = null;
    }
    paletteToggle.setAttribute("aria-expanded", String(expanded));

    if (paletteMotionDuration === 0) {
      paletteOptions.hidden = !expanded;
      clearPaletteAnimationStyles();
      return;
    }

    if (expanded) paletteOptions.hidden = false;
    const targetStyles = getComputedStyle(paletteOptions);
    const targetHeight = expanded ? paletteOptions.scrollHeight : 0;
    const targetPaddingTop = expanded ? targetStyles.paddingTop : "0px";
    const targetPaddingBottom = expanded ? targetStyles.paddingBottom : "0px";
    const targetMarginTop = expanded ? targetStyles.marginTop : "0px";

    paletteOptions.style.overflow = "hidden";
    paletteOptions.style.height = `${currentHeight}px`;
    paletteOptions.style.opacity = String(currentOpacity);
    paletteOptions.style.paddingTop = currentPaddingTop;
    paletteOptions.style.paddingBottom = currentPaddingBottom;
    paletteOptions.style.marginTop = currentMarginTop;
    void paletteOptions.offsetHeight;

    paletteOptionsAnimation = paletteOptions.animate([
      {
        height: `${currentHeight}px`,
        opacity: currentOpacity,
        paddingTop: currentPaddingTop,
        paddingBottom: currentPaddingBottom,
        marginTop: currentMarginTop,
        transform: expanded ? "translateY(-5px)" : "translateY(0)"
      },
      {
        height: `${targetHeight}px`,
        opacity: expanded ? 1 : 0,
        paddingTop: targetPaddingTop,
        paddingBottom: targetPaddingBottom,
        marginTop: targetMarginTop,
        transform: expanded ? "translateY(0)" : "translateY(-5px)"
      }
    ], { duration: paletteMotionDuration, easing: "cubic-bezier(.4, 0, .2, 1)" });
    const activeAnimation = paletteOptionsAnimation;
    activeAnimation.onfinish = () => {
      if (paletteOptionsAnimation !== activeAnimation) return;
      paletteOptions.hidden = !expanded;
      clearPaletteAnimationStyles();
      paletteOptionsAnimation = null;
    };
  };
  paletteToggle?.addEventListener("click", () => {
    setPalettePickerExpanded(paletteToggle.getAttribute("aria-expanded") !== "true");
  });
  document.querySelectorAll("[data-palette-choice]").forEach(button => {
    button.addEventListener("click", () => {
      const palette = button.dataset.paletteChoice;
      if (!allowedPalettes.has(palette)) return;
      localStorage.setItem("site-palette", palette);
      setPalette(palette);
      setPalettePickerExpanded(false);
    });
  });
  document.addEventListener("click", event => {
    if (paletteToggle?.getAttribute("aria-expanded") !== "true") return;
    if (paletteToggle.closest(".site-palette-picker")?.contains(event.target)) return;
    setPalettePickerExpanded(false);
  });
  paletteOptions?.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      setPalettePickerExpanded(false);
      paletteToggle?.focus();
    }
  });
  themeToggle?.addEventListener("click", event => {
    event.stopImmediatePropagation();
    const theme = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    localStorage.setItem("theme", theme);
    setTheme(theme);
  });
  const sidebar = document.getElementById("site-sidebar");
  const backdrop = document.getElementById("site-sidebar-backdrop");
  const openButton = document.getElementById("sidebar-toggle");
  const sidebarNav = sidebar?.querySelector(".site-sidebar-nav");
  const header = document.querySelector(".site-header");
  const sidebarPreferences = sidebar?.querySelector(".site-sidebar-preferences");
  const palettePicker = sidebarPreferences?.querySelector(".site-palette-picker");
  const headerLinks = header?.querySelector(".header-primary-links");
  const headerNav = header?.querySelector(".header-main-nav");

  if (!sidebar || !backdrop || !openButton || !sidebarNav || !headerNav) return;

  // A barra lateral foi substituída pelo lançador de tela cheia; mantém o <aside>
  // apenas como fonte de dados das seções carregadas de navigation.html.
  sidebar.hidden = true;
  sidebar.setAttribute("aria-hidden", "true");
  backdrop.hidden = true;
  backdrop.setAttribute("aria-hidden", "true");
  openButton.setAttribute("aria-controls", "site-launcher");

  const isEditionsRoute = canonicalPath === "/edicoes" || canonicalPath === "/editions";
  if (!isEditionsRoute) initializeBackToTop();
  document.getElementById("shared-nav-search")?.toggleAttribute("hidden", !isEditionsRoute);
  if (isEditionsRoute) headerNav.classList.add("header-main-nav-editions");

  const currentCanonicalPath = () => {
    const path = window.location.pathname.replace(/\/+$/, "") || "/";
    return path === "/index.html" ? "/" : path.replace(/\.html$/, "");
  };
  // Destinos fixos da barra inferior do celular; o resto abre pelo botão do meio.
  const primaryRoutes = ["/", "/resumo-diario", "/impostometro", "/historia"];
  const featuredRoutes = new Set(["/edicoes", "/teste-politico"]);
  const sectionDescriptions = {
    "/": "Capa e destaques de hoje",
    "/edicoes": "Todas as edições, por data",
    "/semanal": "A retrospectiva de domingo",
    "/resumo-diario": "As notícias do dia em ordem",
    "/sobre": "Quem somos e como trabalhamos",
    "/historia": "Linha do tempo do Brasil",
    "/presidentes": "Todos os mandatos desde 1889",
    "/politica": "Guia cívico e conceitos",
    "/ideologias": "Correntes e ideias políticas",
    "/livros": "Clássicos e obras essenciais",
    "/fascismo-nazismo": "Análise histórica comparada",
    "/estado-brasileiro": "Federação e administração",
    "/tres-poderes": "Funções e freios recíprocos",
    "/cargos-publicos": "Quem faz o quê no Estado",
    "/politicas-publicas": "Do diagnóstico à avaliação",
    "/teste-politico": "Descubra sua posição nos 12 eixos",
    "/catalogo-politico": "Valores e perfis em 12 eixos",
    "/personalidades": "Trajetórias e posicionamentos",
    "/paises": "Sistemas e regimes no mundo",
    "/partidos": "Perfis e programas no Brasil",
    "/comparar": "Compare perfis lado a lado",
    "/economia": "Indicadores oficiais explicados",
    "/arrecadacao": "Tributos por esfera de governo",
    "/impostometro": "Impostos em tempo real",
    "/gastometro": "Gastos públicos em tempo real",
    "/gastos-publicos": "Empenhado, liquidado e pago",
    "/gastos-parlamentares": "Cota parlamentar e emendas Pix",
    "/como-fiscalizar": "Portais e acesso à informação"
  };

  const escapeHtml = value => String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

  const normalizeSearch = value => String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

  const syncActiveLinks = () => {
    const activePath = currentCanonicalPath();
    [headerLinks, sidebarNav].forEach(container => {
      container?.querySelectorAll("a[href]").forEach(link => {
        const href = (link.getAttribute("href") || "/").split(/[?#]/)[0].replace(/\/+$/, "") || "/";
        const isCurrentPage = href === activePath;
        link.classList.toggle("active", isCurrentPage);
        if (isCurrentPage) link.setAttribute("aria-current", "page");
        else link.removeAttribute("aria-current");
      });
    });
    const bottomNav = document.querySelector(".site-bottom-nav");
    bottomNav?.querySelectorAll("[data-bottom-route]").forEach(link => {
      const route = link.dataset.bottomRoute;
      const isCurrentPage = route === activePath;
      link.classList.toggle("active", isCurrentPage);
      if (isCurrentPage) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
    // Fora dos atalhos fixos, o botão do meio assume o ícone da seção aberta.
    const moreButton = bottomNav?.querySelector("#site-bottom-more");
    const sectionLink = primaryRoutes.includes(activePath)
      ? null
      : sidebarNav?.querySelector(`a[href="${activePath}"]`);
    moreButton?.classList.toggle("active", !primaryRoutes.includes(activePath));
    if (moreButton) {
      moreButton.dataset.sectionIcon = sectionLink?.querySelector("i")?.className || "";
      moreButton.dataset.sectionName = sectionLink?.textContent.trim() || "";
      syncLauncherButton?.();
    }
  };

  // Lançador de tela cheia: navegação completa em qualquer tela, no mesmo design do app móvel.
  const bottomMore = document.getElementById("site-bottom-more");
  const mobileNavigation = window.matchMedia("(max-width: 768px)");
  let launcher = null;
  let launcherOpen = false;
  let lastTrigger = null;
  let headlineCache = undefined;
  let headlinePromise = null;
  const launcherIsOpen = () => launcherOpen;

  const fetchLauncherHeadline = () => {
    if (headlineCache !== undefined) return Promise.resolve(headlineCache);
    if (headlinePromise) return headlinePromise;
    headlinePromise = fetch("/api/news", { headers: { Accept: "application/json" } })
      .then(response => (response.ok ? response.json() : null))
      .then(data => {
        const stories = Array.isArray(data?.stories) ? data.stories : [];
        if (!stories.length) {
          headlineCache = null;
          return null;
        }
        const lead = stories.find(story => story?.headline === true) || stories[0];
        const issueNumber = Number(data?.issueNumber);
        const issue = Number.isFinite(issueNumber) && issueNumber > 0
          ? `Edição #${String(issueNumber).padStart(3, "0")}`
          : "";
        headlineCache = {
          title: lead?.title || "",
          category: lead?.category || "",
          date: data?.date || "",
          issue,
          count: stories.length
        };
        return headlineCache;
      })
      .catch(() => {
        headlineCache = null;
        return null;
      });
    return headlinePromise;
  };

  function syncLauncherButton() {
    const open = launcherIsOpen();
    openButton.setAttribute("aria-expanded", String(open));
    openButton.setAttribute("aria-label", open ? "Fechar menu de navegação" : "Abrir menu de navegação");
    openButton.classList.toggle("is-open", open);
    if (!bottomMore) return;
    const sectionIcon = bottomMore.dataset.sectionIcon;
    const icon = bottomMore.querySelector("i") || bottomMore.appendChild(document.createElement("i"));
    icon.setAttribute("aria-hidden", "true");
    icon.className = open ? "fas fa-xmark" : (sectionIcon || "fas fa-plus");
    bottomMore.classList.toggle("has-section", !open && Boolean(sectionIcon));
    bottomMore.setAttribute("aria-expanded", String(open));
    const sectionName = bottomMore.dataset.sectionName;
    bottomMore.setAttribute("aria-label", open
      ? "Fechar seções"
      : sectionName ? `Abrir todas as seções (atual: ${sectionName})` : "Abrir todas as seções");
  }

  const collectGroups = () => [...(sidebarNav?.querySelectorAll(".site-sidebar-group") || [])].map(group => {
    const label = group.querySelector(".site-sidebar-label")?.textContent.trim() || "";
    const items = [...group.querySelectorAll("a[href]")].map(link => {
      const href = link.getAttribute("href") || "/";
      const path = href.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
      const name = link.textContent.trim();
      const icon = link.querySelector("i")?.className || "fas fa-circle";
      const description = sectionDescriptions[path] || "";
      return { href, path, name, icon, description, group: label };
    });
    return { label, items };
  });

  const renderHeadlineSlot = container => {
    if (!container) return;
    if (!headlineCache?.title) {
      container.innerHTML = "";
      container.hidden = true;
      return;
    }
    const metaParts = ["Manchete do dia", headlineCache.issue, headlineCache.date].filter(Boolean);
    const categoryHtml = headlineCache.category
      ? `<span class="site-launcher-pill">${escapeHtml(headlineCache.category)}</span>`
      : "";
    const countText = headlineCache.count === 1
      ? "Ver a notícia da edição"
      : `Ver as ${headlineCache.count} notícias da edição`;
    container.hidden = false;
    container.innerHTML = `
      <a class="site-launcher-headline-card" href="/edicoes">
        <div class="site-launcher-headline-body">
          <div class="site-launcher-headline-meta"><span class="site-launcher-dot" aria-hidden="true"></span><span>${escapeHtml(metaParts.join(" · "))}</span></div>
          <strong class="site-launcher-headline-title">${escapeHtml(headlineCache.title)}</strong>
          ${categoryHtml}
        </div>
        <div class="site-launcher-headline-footer">
          <span>${escapeHtml(countText)}</span>
          <i class="fas fa-arrow-right" aria-hidden="true"></i>
        </div>
      </a>
    `;
    container.querySelector("a")?.addEventListener("click", () => setLauncherOpen(false, { restoreFocus: false }));
  };

  const buildLauncher = () => {
    const element = document.createElement("div");
    element.className = "site-launcher";
    element.id = "site-launcher";
    element.hidden = true;
    element.setAttribute("role", "dialog");
    element.setAttribute("aria-modal", "true");
    element.setAttribute("aria-label", "Todas as seções");
    document.body.append(element);
    return element;
  };

  const renderLauncher = () => {
    const activePath = currentCanonicalPath();
    const groups = collectGroups();
    const exampleTerms = ["Impostômetro", "Três Poderes", "Teste político", "Presidentes"];
    const exampleButtons = exampleTerms
      .map(term => `<button type="button" class="site-launcher-example" data-launcher-example="${escapeHtml(term)}">${escapeHtml(term)}</button>`)
      .join('<span aria-hidden="true"> · </span>');

    const featuredCards = [
      { href: "/edicoes", icon: "fas fa-clock-rotate-left", name: "Edições", description: "Todas as edições, por data" },
      { href: "/teste-politico", icon: "fas fa-list-check", name: "Teste político", description: "Descubra sua posição nos 12 eixos" }
    ].map(item => {
      const current = item.href === activePath ? ' aria-current="page"' : "";
      return `
        <a class="site-launcher-featured-card" href="${item.href}"${current}>
          <span class="site-launcher-featured-icon"><i class="${item.icon}" aria-hidden="true"></i></span>
          <span class="site-launcher-featured-copy">
            <strong>${escapeHtml(item.name)}</strong>
            <span>${escapeHtml(item.description)}</span>
          </span>
          <i class="fas fa-arrow-right site-launcher-featured-arrow" aria-hidden="true"></i>
        </a>
      `;
    }).join("");

    const canInstall = Boolean(window.KNInstall?.canInstall());

    launcher.innerHTML = `
      <div class="site-launcher-inner">
        <div class="site-launcher-top">
          <div class="site-launcher-search-wrap">
            <i class="fas fa-magnifying-glass site-launcher-search-icon" aria-hidden="true"></i>
            <input type="search" id="site-launcher-search" class="site-launcher-search" placeholder="Seção, tema ou ferramenta" aria-label="Buscar seção, tema ou ferramenta" autocomplete="off">
          </div>
          <button type="button" class="site-launcher-close" id="site-launcher-close" aria-label="Fechar menu">
            <i class="fas fa-xmark" aria-hidden="true"></i>
          </button>
        </div>
        <p class="site-launcher-examples"><span>Ex.: </span>${exampleButtons}</p>
        <div class="site-launcher-highlights" id="site-launcher-highlights">
          <div class="site-launcher-headline-slot" id="site-launcher-headline-slot" hidden></div>
          <div class="site-launcher-featured">${featuredCards}</div>
        </div>
        <nav class="site-launcher-groups" id="site-launcher-groups" aria-label="Seções do site"></nav>
        ${canInstall ? '<div class="site-launcher-install-wrap"><button type="button" class="site-launcher-install"><span class="site-launcher-item-icon"><i class="fas fa-download" aria-hidden="true"></i></span><span class="site-launcher-item-copy"><strong>Instalar aplicativo</strong><span>Acesso rápido na tela inicial</span></span></button></div>' : ""}
      </div>
    `;

    const searchInput = launcher.querySelector("#site-launcher-search");
    const highlights = launcher.querySelector("#site-launcher-highlights");
    const headlineSlot = launcher.querySelector("#site-launcher-headline-slot");
    const groupsContainer = launcher.querySelector("#site-launcher-groups");

    const renderGroupsList = query => {
      const normalized = normalizeSearch(query);
      const isSearching = normalized.length > 0;
      highlights.hidden = isSearching;

      const sectionsHtml = groups.map(group => {
        const items = group.items.filter(item => {
          if (!isSearching) {
            if (featuredRoutes.has(item.path)) return false;
            if (mobileNavigation.matches && primaryRoutes.includes(item.path)) return false;
            return true;
          }
          const haystack = normalizeSearch(`${item.name} ${item.description} ${item.group}`);
          return haystack.includes(normalized);
        });
        if (!items.length) return "";
        const itemsHtml = items.map(item => {
          const current = item.path === activePath ? ' aria-current="page"' : "";
          return `
            <a class="site-launcher-item" href="${item.href}"${current}>
              <span class="site-launcher-item-icon"><i class="${item.icon}" aria-hidden="true"></i></span>
              <span class="site-launcher-item-copy">
                <strong>${escapeHtml(item.name)}</strong>
                <span>${escapeHtml(item.description)}</span>
              </span>
            </a>
          `;
        }).join("");
        return `
          <section class="site-launcher-group">
            <h2 class="site-launcher-group-title">${escapeHtml(group.label)}</h2>
            <div class="site-launcher-group-grid">${itemsHtml}</div>
          </section>
        `;
      }).filter(Boolean).join("");

      if (!sectionsHtml) {
        groupsContainer.innerHTML = `<p class="site-launcher-empty">Nenhuma seção encontrada para "${escapeHtml(query.trim())}".</p>`;
        return;
      }
      groupsContainer.innerHTML = sectionsHtml;
      groupsContainer.querySelectorAll("a").forEach(link => {
        link.addEventListener("click", () => setLauncherOpen(false, { restoreFocus: false }));
      });
    };

    renderGroupsList("");
    renderHeadlineSlot(headlineSlot);
    if (headlineCache === undefined) {
      fetchLauncherHeadline().then(() => {
        if (launcher && !launcher.hidden) renderHeadlineSlot(launcher.querySelector("#site-launcher-headline-slot"));
      });
    }

    searchInput?.addEventListener("input", () => renderGroupsList(searchInput.value));
    launcher.querySelectorAll("[data-launcher-example]").forEach(button => {
      button.addEventListener("click", () => {
        if (!searchInput) return;
        searchInput.value = button.dataset.launcherExample || "";
        renderGroupsList(searchInput.value);
        searchInput.focus();
      });
    });
    launcher.querySelector("#site-launcher-close")?.addEventListener("click", () => setLauncherOpen(false));
    launcher.querySelectorAll(".site-launcher-featured a").forEach(link => {
      link.addEventListener("click", () => setLauncherOpen(false, { restoreFocus: false }));
    });
    launcher.querySelector(".site-launcher-install")?.addEventListener("click", () => {
      setLauncherOpen(false, { restoreFocus: false });
      window.KNInstall?.install();
    });
  };

  let launcherCloseTimer = 0;
  const setLauncherOpen = (open, { restoreFocus = true, trigger = null } = {}) => {
    window.clearTimeout(launcherCloseTimer);
    launcherOpen = Boolean(open);
    if (open) {
      lastTrigger = trigger || (mobileNavigation.matches ? bottomMore : openButton);
      launcher ||= buildLauncher();
      renderLauncher();
      launcher.hidden = false;
      launcher.scrollTop = 0;
      requestAnimationFrame(() => requestAnimationFrame(() => launcher.classList.add("is-open")));
      document.documentElement.classList.add("site-launcher-active");
      const focusTarget = launcher.querySelector("#site-launcher-search") || launcher.querySelector("a");
      focusTarget?.focus({ preventScroll: true });
    } else if (launcher && !launcher.hidden) {
      launcher.classList.remove("is-open");
      document.documentElement.classList.remove("site-launcher-active");
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      launcherCloseTimer = window.setTimeout(() => { launcher.hidden = true; }, reduceMotion ? 0 : 240);
      if (restoreFocus) (lastTrigger || (mobileNavigation.matches ? bottomMore : openButton))?.focus();
    }
    syncLauncherButton();
  };

  syncActiveLinks();
  window.addEventListener("site:catalog-change", syncActiveLinks);

  const headerActions = header?.querySelector(".header-nav-actions");
  if (themeToggle) {
    Array.from(themeToggle.children)
      .find(child => child.textContent.trim().toLowerCase() === "tema")
      ?.remove();
    themeToggle.classList.remove("header-theme-toggle");
  }
  if (headerActions) {
    headerActions.classList.add("header-mobile-preferences");
    headerActions.prepend(...[palettePicker, themeToggle].filter(Boolean));
  }
  sidebarPreferences?.remove();

  // O aviso não é necessário para a primeira pintura: espera o navegador ficar ocioso.
  const scheduleIdle = typeof window.requestIdleCallback === "function"
    ? (callback, options) => window.requestIdleCallback(callback, options)
    : callback => window.setTimeout(callback, 1);
  scheduleIdle(() => void initializeUpdateNotice(headerActions), { timeout: 2000 });

  openButton.addEventListener("click", () => setLauncherOpen(!launcherIsOpen(), { trigger: openButton }));
  bottomMore?.addEventListener("click", () => setLauncherOpen(!launcherIsOpen(), { trigger: bottomMore }));
  mobileNavigation.addEventListener("change", () => {
    if (launcherIsOpen()) renderLauncher();
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && launcherIsOpen()) {
      setLauncherOpen(false);
    }
  });
};

const mountSharedNavigation = async () => {
  try {
    const response = await fetch("/navigation.html");
    if (!response.ok) throw new Error("Navegação compartilhada indisponível.");
    const template = document.createElement("template");
    template.innerHTML = await response.text();
    const sharedHeader = template.content.querySelector(".site-header");
    const sharedSidebar = template.content.querySelector("#site-sidebar");
    const sharedBackdrop = template.content.querySelector("#site-sidebar-backdrop");
    const sharedBottomNav = template.content.querySelector(".site-bottom-nav");
    const currentHeader = document.querySelector(".site-header");
    const currentSidebar = document.querySelector("#site-sidebar");
    const currentBackdrop = document.querySelector("#site-sidebar-backdrop");
    const currentBottomNav = document.querySelector(".site-bottom-nav");
    if (!sharedHeader || !sharedSidebar || !sharedBackdrop || !sharedBottomNav || !currentHeader || !currentSidebar) return;
    currentHeader.replaceWith(sharedHeader);
    currentSidebar.replaceWith(sharedSidebar);
    if (currentBackdrop) currentBackdrop.replaceWith(sharedBackdrop);
    else document.body.append(sharedBackdrop);
    if (currentBottomNav) currentBottomNav.replaceWith(sharedBottomNav);
    else document.body.append(sharedBottomNav);
    window.dispatchEvent(new CustomEvent("site:navigation-ready"));
    initializeNavigation();
  } catch (error) {
    console.error("Não foi possível carregar a navegação compartilhada.", error);
    initializeNavigation();
  }
};

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", mountSharedNavigation, { once: true });
} else {
  void mountSharedNavigation();
}

// PWA: o aviso de que o app pode ser instalado chega cedo, então é guardado aqui;
// a interface de instalação (install-app.js) só carrega depois da página.
window.addEventListener("beforeinstallprompt", event => {
  event.preventDefault();
  window.__knInstallPrompt = event;
  window.dispatchEvent(new CustomEvent("kn:install-available"));
});

// PWA: registra o service worker depois do carregamento, para não competir com a página.
window.addEventListener("load", () => {
  if ("serviceWorker" in navigator && window.isSecureContext) {
    navigator.serviceWorker.register("/sw.js").catch(error => {
      console.warn("Service worker não registrado.", error);
    });
  }
  const installScript = document.createElement("script");
  installScript.src = "/js/install-app.js";
  installScript.defer = true;
  document.body.append(installScript);
}, { once: true });
