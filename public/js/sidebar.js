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
  document.querySelectorAll("[data-theme-choice]").forEach(button => {
    button.setAttribute("aria-pressed", String(button.dataset.themeChoice === normalizedTheme));
  });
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
  document.querySelectorAll(".site-launcher-palette-name").forEach(name => {
    name.textContent = details.name;
  });
  if (currentSwatch) currentSwatch.style.setProperty("--swatch", details.color);
};

// Troca de tema ou cor: a aparência nova se abre em círculo a partir do ponto tocado.
// Um novo toque interrompe a animação em curso; sem suporte do navegador ou com
// movimento reduzido, a troca é direta.
let appearanceTransition = null;
const changeAppearance = (event, apply) => {
  const root = document.documentElement;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (typeof document.startViewTransition !== "function" || reduceMotion) {
    apply();
    return;
  }
  // Pelo teclado, o clique não traz coordenadas: usa o centro do botão.
  const rect = event.currentTarget.getBoundingClientRect();
  const fromPointer = event.detail > 0;
  const x = fromPointer ? event.clientX : rect.left + rect.width / 2;
  const y = fromPointer ? event.clientY : rect.top + rect.height / 2;
  const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
  root.style.setProperty("--reveal-x", `${x}px`);
  root.style.setProperty("--reveal-y", `${y}px`);
  root.style.setProperty("--reveal-radius", `${Math.ceil(radius)}px`);
  root.classList.add("appearance-changing");
  const transition = document.startViewTransition(apply);
  appearanceTransition = transition;
  // Uma troca interrompida rejeita "ready"; não é erro.
  transition.ready.catch(() => {});
  const cleanUp = () => {
    if (appearanceTransition !== transition) return;
    appearanceTransition = null;
    root.classList.remove("appearance-changing");
    ["--reveal-x", "--reveal-y", "--reveal-radius"].forEach(property => root.style.removeProperty(property));
  };
  transition.finished.then(cleanUp, cleanUp);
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
    button.addEventListener("click", event => {
      const palette = button.dataset.paletteChoice;
      if (!allowedPalettes.has(palette)) return;
      localStorage.setItem("site-palette", palette);
      if (document.documentElement.getAttribute("data-palette") !== palette) {
        changeAppearance(event, () => setPalette(palette));
      }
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
    const theme = localStorage.getItem("theme") === "dark" ? "light" : "dark";
    localStorage.setItem("theme", theme);
    changeAppearance(event, () => setTheme(theme));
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
  const searchButton = document.getElementById("site-search-toggle");
  const familyToggle = document.getElementById("kings-family-toggle");
  const familyMenu = document.getElementById("kings-family-menu");

  if (!sidebar || !backdrop || !openButton || !sidebarNav || !headerNav) return;

  // O topo das barras sticky (controles dos catálogos) acompanha a altura real
  // do cabeçalho fixo, que varia com a largura da tela e o conteúdo do header.
  const syncHeaderHeight = () => {
    if (!header) return;
    document.documentElement.style.setProperty(
      "--site-header-height",
      `${header.getBoundingClientRect().height}px`
    );
  };
  syncHeaderHeight();
  if (typeof ResizeObserver === "function") new ResizeObserver(syncHeaderHeight).observe(header);
  window.addEventListener("resize", syncHeaderHeight);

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
  if (searchButton) searchButton.hidden = isEditionsRoute;

  const currentCanonicalPath = () => {
    const path = window.location.pathname.replace(/\/+$/, "") || "/";
    return path === "/index.html" ? "/" : path.replace(/\.html$/, "");
  };
  // Destinos fixos da barra inferior do celular; no celular ficam fora do Explorar, no desktop entram todos.
  const primaryRoutes = ["/", "/resumo-diario", "/impostometro", "/historia"];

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

  // Explorar em tela cheia: navegação completa em qualquer tela, no mesmo design da bottom navbar móvel.
  const bottomMore = document.getElementById("site-bottom-more");
  const mobileNavigation = window.matchMedia("(max-width: 768px)");
  let launcher = null;
  let launcherOpen = false;
  let lastTrigger = null;
  const launcherIsOpen = () => launcherOpen;

  function syncLauncherButton() {
    const open = launcherIsOpen();
    openButton.setAttribute("aria-expanded", String(open));
    openButton.setAttribute("aria-label", open ? "Fechar menu de navegação" : "Abrir menu de navegação");
    openButton.setAttribute("title", open ? "Fechar menu" : "Abrir menu");
    openButton.classList.toggle("is-open", open);
    const openLabel = openButton.querySelector(".sidebar-toggle-label");
    if (openLabel) openLabel.textContent = open ? "Fechar" : "Menu";
    searchButton?.setAttribute("aria-expanded", String(open));
    if (!bottomMore) return;
    const sectionIcon = bottomMore.dataset.sectionIcon;
    const circle = bottomMore.querySelector(".site-bottom-more-circle") || bottomMore;
    const icon = circle.querySelector("i") || circle.appendChild(document.createElement("i"));
    icon.setAttribute("aria-hidden", "true");
    icon.className = open ? "fas fa-xmark" : (sectionIcon || "fas fa-plus");
    const label = bottomMore.querySelector(".site-bottom-more-label");
    if (label) label.textContent = open ? "Fechar" : "Explorar";
    bottomMore.classList.toggle("has-section", !open && Boolean(sectionIcon));
    bottomMore.setAttribute("aria-expanded", String(open));
    const sectionName = bottomMore.dataset.sectionName;
    bottomMore.setAttribute("aria-label", open
      ? "Fechar seções"
      : sectionName ? `Abrir todas as seções (atual: ${sectionName})` : "Abrir todas as seções");
  }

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

  // Texto vindo do HTML compartilhado ou da API entra sempre escapado.
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  const normalizeSearch = value => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const linkPath = link => (link.getAttribute("href") || "/").split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  // Manchete do dia no topo do Explorar: busca uma vez, só quando o painel abre.
  let launcherHeadline = null;
  const loadLauncherHeadline = async () => {
    if (launcherHeadline) return launcherHeadline;
    launcherHeadline = fetch("/api/news", { headers: { Accept: "application/json" } })
      .then(response => (response.ok ? response.json() : null))
      .then(data => {
        const stories = Array.isArray(data?.stories) ? data.stories : [];
        if (!stories.length) return null;
        const story = stories.find(item => item?.headline === true) || stories[0];
        const issue = Number(data?.issueNumber);
        return {
          title: String(story?.title || "").trim(),
          category: String(story?.category || "").trim(),
          issue: Number.isFinite(issue) && issue > 0 ? `#${String(issue).padStart(3, "0")}` : "",
          date: /^\d{2}\/\d{2}\/\d{4}$/.test(String(data?.date || "")) ? data.date : "",
          count: stories.length
        };
      })
      .catch(() => null);
    return launcherHeadline;
  };
  const fillLauncherHeadline = async () => {
    const card = launcher?.querySelector(".site-launcher-feature");
    if (!card) return;
    const headline = await loadLauncherHeadline();
    if (!launcher?.contains(card)) return;
    if (!headline?.title) {
      card.hidden = true;
      return;
    }
    const meta = ["Manchete do dia", headline.issue && `Edição ${headline.issue}`, headline.date].filter(Boolean).join(" · ");
    card.innerHTML = `
      <a class="site-launcher-feature-main" href="/">
        <span class="site-launcher-feature-meta"><span class="site-launcher-feature-dot" aria-hidden="true"></span>${escapeHtml(meta)}</span>
        <strong class="site-launcher-feature-title">${escapeHtml(headline.title)}</strong>
        ${headline.category ? `<span class="site-launcher-feature-chip">${escapeHtml(headline.category)}</span>` : ""}
      </a>
      <a class="site-launcher-feature-footer" href="/edicoes">
        <span>Ver as ${headline.count} notícias da edição</span><i class="fas fa-arrow-right" aria-hidden="true"></i>
      </a>`;
    card.classList.remove("is-loading");
    card.querySelectorAll("a").forEach(link => link.addEventListener("click", () => setLauncherOpen(false, { restoreFocus: false })));
  };
  // A pesquisa profunda só é baixada quando o Explorar abre.
  let siteSearchScript = null;
  const loadSiteSearch = () => {
    if (window.KNSearch) return Promise.resolve();
    siteSearchScript ||= new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "/js/site-search.js";
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        siteSearchScript = null;
        script.remove();
        reject(new Error("Pesquisa indisponível."));
      };
      document.head.append(script);
    });
    return siteSearchScript;
  };
  const CUSTOM_LAUNCHER_ICONS = {
    finance: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/></svg>',
    sports: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8 4h8v3a4 4 0 0 1-8 0V4Z"/><path d="M8 6H5v1a4 4 0 0 0 4 4M16 6h3v1a4 4 0 0 1-4 4M12 11v5m-4 4h8m-7-4h6l1 4H8l1-4Z"/></svg>'
  };
  const renderLauncher = () => {
    const activePath = currentCanonicalPath();
    let order = 0;
    const tile = (link, variant) => {
      const href = link.getAttribute("href");
      const customIcon = CUSTOM_LAUNCHER_ICONS[link.dataset.iconKey];
      const icon = link.querySelector("i")?.className || "fas fa-circle";
      const iconMarkup = customIcon || `<i class="${escapeHtml(icon)}" aria-hidden="true"></i>`;
      const name = link.textContent.trim();
      const desc = link.dataset.desc || "";
      const current = linkPath(link) === activePath ? ' aria-current="page"' : "";
      const delay = 40 + Math.min(order++, 18) * 18;
      const search = escapeHtml(normalizeSearch(`${name} ${desc}`));
      const arrow = variant === "wide"
        ? '<i class="fas fa-arrow-right site-launcher-arrow" aria-hidden="true"></i>'
        : '<i class="fas fa-chevron-down site-launcher-chevron" aria-hidden="true"></i>';
      return `<a class="site-launcher-tile site-launcher-tile--${variant}" href="${escapeHtml(href)}" data-search="${search}" style="--tile-delay:${delay}ms"${current}><span class="site-launcher-icon">${iconMarkup}</span><span class="site-launcher-text"><span class="site-launcher-name">${escapeHtml(name)}</span>${desc ? `<small class="site-launcher-desc">${escapeHtml(desc)}</small>` : ""}</span>${arrow}</a>`;
    };
    const groups = [...(sidebarNav?.querySelectorAll(".site-sidebar-group") || [])];
    const allLinks = groups.flatMap(group => [...group.querySelectorAll("a[href]")]);
    const hidePrimary = mobileNavigation.matches;
    const isHiddenPrimary = link => hidePrimary && primaryRoutes.includes(linkPath(link));
    const wideLinks = allLinks.filter(link => link.hasAttribute("data-launcher-wide") && !isHiddenPrimary(link));
    const wideHtml = wideLinks.map(link => tile(link, "wide")).join("");
    const groupsHtml = groups.map(group => {
      const links = [...group.querySelectorAll("a[href]")].filter(link => !isHiddenPrimary(link) && !link.hasAttribute("data-launcher-wide"));
      if (!links.length) return "";
      const label = group.querySelector(".site-sidebar-label")?.textContent.trim() || "";
      return `<section class="site-launcher-group"><h2 class="site-launcher-label">${escapeHtml(label)}</h2><div class="site-launcher-grid">${links.map(link => tile(link, "grid")).join("")}</div></section>`;
    }).join("");
    // Família Kings: bloco próprio no fim do Explorar, com os sites irmãos e o atual marcado.
    const familyLinks = [...(familyMenu?.querySelectorAll("a[href]") || [])];
    const familyHtml = familyLinks.length
      ? `<section class="site-launcher-group site-launcher-family" aria-labelledby="site-launcher-family-label"><h2 class="site-launcher-label" id="site-launcher-family-label">Família Kings</h2><div class="site-launcher-grid">${familyLinks.map(link => {
        const customIcon = CUSTOM_LAUNCHER_ICONS[link.dataset.iconKey];
        const icon = link.querySelector("i")?.className || "fas fa-circle";
        const iconMarkup = customIcon || `<i class="${escapeHtml(icon)}" aria-hidden="true"></i>`;
        const name = link.querySelector("b")?.textContent.trim() || link.textContent.trim();
        const desc = link.dataset.desc || "";
        const isCurrent = link.getAttribute("aria-current") === "page";
        const search = escapeHtml(normalizeSearch(`${name} ${desc} familia kings`));
        return `<a class="site-launcher-tile site-launcher-tile--grid site-launcher-family-tile" href="${escapeHtml(link.getAttribute("href"))}" data-search="${search}" style="--tile-delay:${40 + Math.min(order++, 18) * 18}ms"${isCurrent ? ' aria-current="page"' : ""}><span class="site-launcher-icon">${iconMarkup}</span><span class="site-launcher-text"><span class="site-launcher-name">${escapeHtml(name)}</span><small class="site-launcher-desc">${isCurrent ? "Você está aqui" : escapeHtml(desc)}</small></span></a>`;
      }).join("")}</div></section>`
      : "";
    const examples = ["Impostômetro", "Três Poderes", "Teste político", "Presidentes"];
    // Atalho para instalar o app, quando o navegador permite.
    const installChip = window.KNInstall?.canInstall()
      ? '<button type="button" class="site-launcher-chip site-launcher-install"><i class="fas fa-download" aria-hidden="true"></i><span>Instalar app</span></button>'
      : "";
    // Aparência: no celular, tema e cores ficam aqui, e não no cabeçalho.
    const themeChoices = [["light", "fa-sun", "Claro"], ["dark", "fa-moon", "Escuro"]];
    const appearanceHtml = `<section class="site-launcher-appearance" aria-labelledby="site-launcher-appearance-label">
          <h2 class="site-launcher-label" id="site-launcher-appearance-label">Aparência <span class="site-launcher-palette-name" aria-live="polite"></span></h2>
          <div class="site-launcher-themes" role="group" aria-label="Tema">${themeChoices.map(([theme, icon, label]) => `<button type="button" class="site-launcher-theme" data-theme-choice="${theme}" aria-pressed="false"><i class="fas ${icon}" aria-hidden="true"></i><span>${label}</span></button>`).join("")}</div>
          <div class="site-launcher-palettes" role="group" aria-label="Cor de destaque">${Object.entries(paletteDetails).map(([palette, { name, color }]) => `<button type="button" class="site-launcher-palette" data-palette-choice="${palette}" style="--swatch:${color}" aria-label="${escapeHtml(name)}" title="${escapeHtml(name)}" aria-pressed="false"><i class="fas fa-check" aria-hidden="true"></i></button>`).join("")}</div>
        </section>`;
    launcher.innerHTML = `
      <div class="site-launcher-inner">
        <div class="site-launcher-head">
          <div class="site-launcher-search-col">
            <div class="site-launcher-top">
              <label class="site-launcher-search">
                <i class="fas fa-magnifying-glass" aria-hidden="true"></i>
                <input type="search" id="site-launcher-search" placeholder="Seção, tema ou ferramenta" aria-label="Buscar seções" autocomplete="off" enterkeyhint="go">
              </label>
              <button type="button" class="site-launcher-close" id="site-launcher-close" aria-label="Fechar menu">
                <i class="fas fa-xmark" aria-hidden="true"></i>
              </button>
            </div>
            <p class="site-launcher-hint">Ex.: ${examples.map(example => `<button type="button" class="site-launcher-example">${escapeHtml(example)}</button>`).join('<span aria-hidden="true"> · </span>')}</p>
          </div>
          <div class="site-launcher-wide">${wideHtml}</div>
        </div>
        ${appearanceHtml}
        <div class="site-launcher-feature is-loading" aria-live="polite"><span class="site-launcher-feature-skeleton" aria-hidden="true"></span></div>
        <div class="site-launcher-columns">${groupsHtml}</div>
        ${familyHtml}
        <div class="site-search" hidden aria-live="polite"></div>
        <footer class="site-launcher-footer">
          <nav class="site-launcher-links" aria-label="Institucional">
            <a href="/privacidade">Privacidade</a><a href="/termos">Termos</a>
          </nav>
          <div class="site-launcher-chips">
            <a class="site-launcher-chip" href="/#subscription-title"><i class="fas fa-envelope" aria-hidden="true"></i><span>Receber por e-mail</span></a>
            <button type="button" class="site-launcher-chip site-launcher-share"><i class="fas fa-arrow-up-from-bracket" aria-hidden="true"></i><span>Compartilhar</span></button>
            ${installChip}
          </div>
        </footer>
      </div>`;
    launcher.querySelectorAll("a").forEach(link => link.addEventListener("click", () => setLauncherOpen(false, { restoreFocus: false })));
    launcher.querySelector("#site-launcher-close")?.addEventListener("click", () => setLauncherOpen(false));
    launcher.querySelector(".site-launcher-install")?.addEventListener("click", () => {
      setLauncherOpen(false, { restoreFocus: false });
      window.KNInstall?.install();
    });
    launcher.querySelector(".site-launcher-share")?.addEventListener("click", async () => {
      const data = { title: "King's Newsletter", text: "Notícias com fonte e contexto, todo dia.", url: window.location.origin + "/" };
      if (typeof navigator.share === "function") {
        try { await navigator.share(data); } catch { /* compartilhamento cancelado */ }
        return;
      }
      window.open(`https://wa.me/?text=${encodeURIComponent(`${data.text} ${data.url}`)}`, "_blank", "noopener");
    });
    setTheme(document.documentElement.getAttribute("data-theme"));
    setPalette(document.documentElement.getAttribute("data-palette"));
    launcher.querySelectorAll("[data-theme-choice]").forEach(button => button.addEventListener("click", event => {
      const theme = button.dataset.themeChoice;
      if (localStorage.getItem("theme") === theme || button.getAttribute("aria-pressed") === "true" && !appearanceTransition) return;
      localStorage.setItem("theme", theme);
      changeAppearance(event, () => setTheme(theme));
    }));
    launcher.querySelectorAll("[data-palette-choice]").forEach(button => button.addEventListener("click", event => {
      const palette = button.dataset.paletteChoice;
      if (localStorage.getItem("site-palette") === palette || button.getAttribute("aria-pressed") === "true" && !appearanceTransition) return;
      localStorage.setItem("site-palette", palette);
      changeAppearance(event, () => setPalette(palette));
    }));
    // A busca filtra os atalhos pelo nome e pela descrição e, abaixo deles,
    // faz a pesquisa profunda em todo o site (páginas, catálogo e notícias).
    const searchInput = launcher.querySelector("#site-launcher-search");
    const deepSlot = launcher.querySelector(".site-search");
    let deepSearch = null;
    const runDeepSearch = query => {
      if (deepSearch) {
        deepSearch.run(query);
        return;
      }
      loadSiteSearch().then(() => {
        if (!launcher.contains(deepSlot) || !window.KNSearch) return;
        deepSearch ||= window.KNSearch.attach(deepSlot);
        deepSearch.run(searchInput.value);
      }).catch(() => {});
    };
    const applySearch = () => {
      const query = normalizeSearch(searchInput.value);
      const searching = Boolean(query);
      launcher.querySelectorAll(".site-launcher-tile[data-search]").forEach(item => {
        item.hidden = searching && !item.dataset.search.includes(query);
      });
      launcher.querySelectorAll(".site-launcher-group").forEach(group => {
        group.hidden = !group.querySelector(".site-launcher-tile:not([hidden])");
      });
      launcher.classList.toggle("is-searching", searching);
      runDeepSearch(searchInput.value);
    };
    searchInput.addEventListener("input", applySearch);
    searchInput.addEventListener("keydown", event => {
      if (event.key !== "Enter") return;
      event.preventDefault();
      const first = launcher.querySelector(".site-launcher-tile[data-search]:not([hidden])");
      if (first && normalizeSearch(first.textContent) === normalizeSearch(searchInput.value)) first.click();
      // No celular, Enter fecha o teclado para o leitor ver os resultados.
      else searchInput.blur();
    });
    // Os resultados são links: fecham o Explorar ao abrir.
    deepSlot.addEventListener("click", event => {
      if (event.target.closest("a[href]")) setLauncherOpen(false, { restoreFocus: false });
    });
    launcher.querySelectorAll(".site-launcher-example").forEach(button => button.addEventListener("click", () => {
      searchInput.value = button.textContent;
      applySearch();
      searchInput.focus({ preventScroll: true });
    }));
    void fillLauncherHeadline();
    void loadSiteSearch().catch(() => {});
  };

  let launcherCloseTimer = 0;
  const syncLauncherOffset = () => {
    if (!header || !launcher) return;
    const rect = header.getBoundingClientRect();
    launcher.style.setProperty("--site-header-bottom", `${Math.max(0, Math.round(rect.bottom))}px`);
  };
  const setLauncherOpen = (open, { restoreFocus = true, trigger = null } = {}) => {
    window.clearTimeout(launcherCloseTimer);
    launcherOpen = Boolean(open);
    if (open) {
      lastTrigger = trigger || (mobileNavigation.matches ? bottomMore : openButton);
      launcher ||= buildLauncher();
      renderLauncher();
      syncLauncherOffset();
      launcher.setAttribute("aria-modal", mobileNavigation.matches ? "true" : "false");
      launcher.hidden = false;
      launcher.scrollTop = 0;
      // Dois quadros depois, para a transição partir do estado inicial.
      requestAnimationFrame(() => requestAnimationFrame(() => launcher.classList.add("is-open")));
      if (mobileNavigation.matches) document.documentElement.classList.add("site-launcher-active");
      const focusTarget = launcher.querySelector("#site-launcher-search") || launcher.querySelector("a");
      if (!mobileNavigation.matches || trigger === searchButton) focusTarget?.focus({ preventScroll: true });
      setFamilyOpen(false);
    } else if (launcher && !launcher.hidden) {
      launcher.classList.remove("is-open");
      document.documentElement.classList.remove("site-launcher-active");
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      launcherCloseTimer = window.setTimeout(() => { launcher.hidden = true; }, reduceMotion ? 0 : 220);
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

  openButton.addEventListener("click", event => {
    event.stopPropagation();
    setLauncherOpen(!launcherIsOpen(), { trigger: openButton });
  });
  bottomMore?.addEventListener("click", () => setLauncherOpen(!launcherIsOpen(), { trigger: bottomMore }));
  searchButton?.addEventListener("click", event => {
    event.stopPropagation();
    if (launcherIsOpen() && lastTrigger === searchButton) setLauncherOpen(false);
    else {
      if (launcherIsOpen()) setLauncherOpen(false, { restoreFocus: false });
      setLauncherOpen(true, { trigger: searchButton });
    }
  });

  // Seletor discreto da Família Kings na navbar do computador.
  function setFamilyOpen(open, { restoreFocus = false } = {}) {
    if (!familyToggle || !familyMenu) return;
    const isOpen = familyToggle.getAttribute("aria-expanded") === "true";
    if (isOpen === open) return;
    familyToggle.setAttribute("aria-expanded", String(open));
    familyMenu.hidden = !open;
    if (!open && restoreFocus) familyToggle.focus();
  }
  familyToggle?.addEventListener("click", event => {
    event.stopPropagation();
    const open = familyToggle.getAttribute("aria-expanded") !== "true";
    if (open && launcherIsOpen()) setLauncherOpen(false, { restoreFocus: false });
    setFamilyOpen(open);
  });
  familyMenu?.addEventListener("click", event => {
    if (event.target.closest("a[href]")) setFamilyOpen(false);
  });
  document.addEventListener("click", event => {
    if (familyToggle?.getAttribute("aria-expanded") !== "true") return;
    if (familyToggle.closest(".kings-family")?.contains(event.target)) return;
    setFamilyOpen(false);
  });
  mobileNavigation.addEventListener("change", () => {
    if (launcherIsOpen()) setLauncherOpen(false, { restoreFocus: false });
  });
  window.addEventListener("resize", () => {
    if (launcherIsOpen() && !mobileNavigation.matches) syncLauncherOffset();
  });
  document.addEventListener("click", event => {
    if (!launcherIsOpen() || mobileNavigation.matches || !launcher) return;
    if (launcher.contains(event.target) || openButton.contains(event.target) || searchButton?.contains(event.target)) return;
    setLauncherOpen(false, { restoreFocus: false });
  });
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;
    if (familyToggle?.getAttribute("aria-expanded") === "true") setFamilyOpen(false, { restoreFocus: true });
    else if (launcherIsOpen()) setLauncherOpen(false);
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

/*
 * Pop-ups que sobem da base da tela (estilo em components.css): arrastar o topo
 * para baixo fecha, pelo mesmo caminho do Esc ou do toque no fundo.
 */
(() => {
  const SHEETS = "dialog[open], .detail-panel.open .detail-panel-dialog, .subscription-popup[aria-hidden='false'] .subscription-popup-card";
  const GRAB_AREA = 56;
  const CLOSE_AT = 90;
  let drag = null;

  const dismiss = (sheet) => {
    if (sheet.tagName === "DIALOG") {
      if (sheet.dispatchEvent(new Event("cancel", { cancelable: true }))) sheet.close();
      return;
    }
    sheet.parentElement?.querySelector(".detail-panel-backdrop, .subscription-popup-backdrop")?.click();
  };

  document.addEventListener("touchstart", (event) => {
    drag = null;
    if (event.touches.length !== 1 || !(event.target instanceof Element)) return;
    const sheet = event.target.closest(SHEETS);
    if (!sheet || event.target.closest("button, a, input, select, textarea")) return;
    const y = event.touches[0].clientY;
    const offset = y - sheet.getBoundingClientRect().top;
    if (offset < 0 || offset > GRAB_AREA) return;
    drag = { sheet, start: y, distance: 0 };
  }, { passive: true });

  document.addEventListener("touchmove", (event) => {
    if (!drag) return;
    drag.distance = Math.max(0, event.touches[0].clientY - drag.start);
    if (event.cancelable) event.preventDefault();
    drag.sheet.style.setProperty("transition", "none");
    drag.sheet.style.setProperty("translate", `0 ${drag.distance}px`);
  }, { passive: false });

  const finish = (cancelled) => {
    if (!drag) return;
    const { sheet, distance } = drag;
    drag = null;
    sheet.style.removeProperty("transition");
    sheet.style.removeProperty("translate");
    if (!cancelled && distance > CLOSE_AT) dismiss(sheet);
  };
  document.addEventListener("touchend", () => finish(false));
  document.addEventListener("touchcancel", () => finish(true));
})();
