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
  const closeButton = document.getElementById("site-sidebar-close");
  const sidebarNav = sidebar?.querySelector(".site-sidebar-nav");
  const sidebarScrollKey = "site-sidebar-scroll-top";
  const header = document.querySelector(".site-header");
  const sidebarPreferences = sidebar?.querySelector(".site-sidebar-preferences");
  const preferencesLabel = sidebarPreferences?.querySelector(".site-sidebar-label");
  const palettePicker = sidebarPreferences?.querySelector(".site-palette-picker");
  const headerLinks = header?.querySelector(".header-primary-links");
  const headerNav = header?.querySelector(".header-main-nav");

  if (!sidebar || !backdrop || !openButton || !sidebarNav || !headerNav) return;

  const saveSidebarScroll = () => {
    try {
      sessionStorage.setItem(sidebarScrollKey, String(Math.round(sidebar.scrollTop)));
    } catch { /* storage indisponível não impede a navegação */ }
  };
  const restoreSidebarScroll = () => {
    try {
      const saved = Number(sessionStorage.getItem(sidebarScrollKey));
      if (!Number.isFinite(saved) || saved <= 0) return;
      sidebar.scrollTop = saved;
      requestAnimationFrame(() => {
        sidebar.scrollTop = saved;
      });
    } catch { /* storage indisponível não impede a navegação */ }
  };
  sidebar.addEventListener("scroll", saveSidebarScroll, { passive: true });

  if (canonicalPath !== "/editions") initializeBackToTop();
  document.getElementById("shared-nav-search")?.toggleAttribute("hidden", canonicalPath !== "/editions");
  if (canonicalPath === "/editions") headerNav.classList.add("header-main-nav-editions");

  const currentCanonicalPath = () => {
    const path = window.location.pathname.replace(/\/+$/, "") || "/";
    return path === "/index.html" ? "/" : path.replace(/\.html$/, "");
  };
  // Destinos fixos da barra inferior do celular; o resto abre pelo botão do meio.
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
  // Lançador do celular: as seções que não cabem na barra, em botões quadrados, na tela toda.
  const bottomMore = document.getElementById("site-bottom-more");
  let launcher = null;
  // Durante o fechamento o lançador ainda aparece, mas já conta como fechado.
  let launcherOpen = false;
  const launcherIsOpen = () => launcherOpen;
  function syncLauncherButton() {
    if (!bottomMore) return;
    const open = launcherIsOpen();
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
  const normalizeSearch = value => String(value || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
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
      <a class="site-launcher-feature-footer" href="/editions">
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
  const renderLauncher = () => {
    const activePath = currentCanonicalPath();
    let order = 0;
    const tile = (link, variant) => {
      const href = link.getAttribute("href");
      const icon = link.querySelector("i")?.className || "fas fa-circle";
      const name = link.textContent.trim();
      const desc = link.dataset.desc || "";
      const current = linkPath(link) === activePath ? ' aria-current="page"' : "";
      const delay = 40 + Math.min(order++, 18) * 18;
      const search = escapeHtml(normalizeSearch(`${name} ${desc}`));
      const arrow = variant === "wide" ? '<i class="fas fa-arrow-right site-launcher-arrow" aria-hidden="true"></i>' : "";
      return `<a class="site-launcher-tile site-launcher-tile--${variant}" href="${escapeHtml(href)}" data-search="${search}" style="--tile-delay:${delay}ms"${current}><span class="site-launcher-icon"><i class="${escapeHtml(icon)}" aria-hidden="true"></i></span><span class="site-launcher-text"><span class="site-launcher-name">${escapeHtml(name)}</span>${desc ? `<small class="site-launcher-desc">${escapeHtml(desc)}</small>` : ""}</span>${arrow}</a>`;
    };
    const groups = [...(sidebarNav?.querySelectorAll(".site-sidebar-group") || [])];
    const allLinks = groups.flatMap(group => [...group.querySelectorAll("a[href]")]);
    const isPrimary = link => primaryRoutes.includes(linkPath(link));
    const wideLinks = allLinks.filter(link => link.hasAttribute("data-launcher-wide") && !isPrimary(link));
    const wideHtml = wideLinks.map(link => tile(link, "wide")).join("");
    const groupsHtml = groups.map(group => {
      const links = [...group.querySelectorAll("a[href]")].filter(link => !isPrimary(link) && !link.hasAttribute("data-launcher-wide"));
      if (!links.length) return "";
      const label = group.querySelector(".site-sidebar-label")?.textContent.trim() || "";
      return `<section class="site-launcher-group"><h2 class="site-launcher-label">${escapeHtml(label)}</h2><div class="site-launcher-grid">${links.map(link => tile(link, "grid")).join("")}</div></section>`;
    }).join("");
    const examples = ["Impostômetro", "Três Poderes", "Teste político", "Presidentes"];
    // Atalho para instalar o app, quando o navegador permite.
    const installChip = window.KNInstall?.canInstall()
      ? '<button type="button" class="site-launcher-chip site-launcher-install"><i class="fas fa-download" aria-hidden="true"></i><span>Instalar app</span></button>'
      : "";
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    launcher.innerHTML = `
      <div class="site-launcher-inner">
        <label class="site-launcher-search">
          <i class="fas fa-magnifying-glass" aria-hidden="true"></i>
          <input type="search" id="site-launcher-search" placeholder="Seção, tema ou ferramenta" aria-label="Buscar seções" autocomplete="off" enterkeyhint="go">
        </label>
        <p class="site-launcher-hint">Ex.: ${examples.map(example => `<button type="button" class="site-launcher-example">${escapeHtml(example)}</button>`).join('<span aria-hidden="true"> · </span>')}</p>
        <div class="site-launcher-feature is-loading" aria-live="polite"><span class="site-launcher-feature-skeleton" aria-hidden="true"></span></div>
        <div class="site-launcher-wide">${wideHtml}</div>
        ${groupsHtml}
        <div class="site-search" hidden aria-live="polite"></div>
        <footer class="site-launcher-footer">
          <nav class="site-launcher-links" aria-label="Institucional">
            <a href="/privacidade">Privacidade</a><a href="/termos">Termos</a>
          </nav>
          <div class="site-launcher-chips">
            <a class="site-launcher-chip" href="/#subscription-title"><i class="fas fa-envelope" aria-hidden="true"></i><span>Receber por e-mail</span></a>
            <button type="button" class="site-launcher-chip site-launcher-share"><i class="fas fa-arrow-up-from-bracket" aria-hidden="true"></i><span>Compartilhar</span></button>
            ${installChip}
            <button type="button" class="site-launcher-chip site-launcher-chip--icon site-launcher-theme" aria-label="${isDark ? "Ativar tema claro" : "Ativar tema escuro"}"><i class="fas ${isDark ? "fa-sun" : "fa-moon"}" aria-hidden="true"></i></button>
          </div>
        </footer>
      </div>`;
    launcher.querySelectorAll("a").forEach(link => link.addEventListener("click", () => setLauncherOpen(false, { restoreFocus: false })));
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
    launcher.querySelector(".site-launcher-theme")?.addEventListener("click", event => {
      const theme = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      localStorage.setItem("theme", theme);
      setTheme(theme);
      const button = event.currentTarget;
      button.querySelector("i").className = `fas ${theme === "dark" ? "fa-sun" : "fa-moon"}`;
      button.setAttribute("aria-label", theme === "dark" ? "Ativar tema claro" : "Ativar tema escuro");
    });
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
  const setLauncherOpen = (open, { restoreFocus = true } = {}) => {
    window.clearTimeout(launcherCloseTimer);
    launcherOpen = Boolean(open);
    if (open) {
      launcher ||= buildLauncher();
      renderLauncher();
      launcher.hidden = false;
      launcher.scrollTop = 0;
      // Dois quadros depois, para a transição partir do estado inicial.
      requestAnimationFrame(() => requestAnimationFrame(() => launcher.classList.add("is-open")));
      document.documentElement.classList.add("site-launcher-active");
      launcher.querySelector('[aria-current="page"], a')?.focus({ preventScroll: true });
    } else if (launcher && !launcher.hidden) {
      launcher.classList.remove("is-open");
      document.documentElement.classList.remove("site-launcher-active");
      // Some suavemente antes de sair da árvore de acessibilidade.
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      launcherCloseTimer = window.setTimeout(() => { launcher.hidden = true; }, reduceMotion ? 0 : 240);
      if (restoreFocus) bottomMore?.focus();
    }
    syncLauncherButton();
  };

  syncActiveLinks();
  window.addEventListener("site:catalog-change", syncActiveLinks);

  const headerActions = header?.querySelector(".header-nav-actions");
  const topPreferences = document.createElement("div");
  topPreferences.className = "sidebar-top-preferences";
  if (preferencesLabel) topPreferences.append(preferencesLabel);
  if (themeToggle) {
    Array.from(themeToggle.children)
      .find(child => child.textContent.trim().toLowerCase() === "tema")
      ?.remove();
    topPreferences.append(themeToggle);
  }
  if (palettePicker) topPreferences.append(palettePicker);
  sidebar.insertBefore(topPreferences, sidebarNav);
  sidebarPreferences?.remove();

  const desktopSidebar = window.matchMedia("(min-width: 1100px)");
  // No celular, a bottom navbar substitui o hambúrguer e as preferências sobem para o topo.
  const mobileNavigation = window.matchMedia("(max-width: 768px)");
  let desktopSidebarOpen = true;
  const syncThemeToggleLocation = () => {
    if (!headerActions) return;
    const isMobile = mobileNavigation.matches;
    headerActions.classList.toggle("header-mobile-preferences", isMobile);
    topPreferences.hidden = isMobile;
    if (isMobile) {
      themeToggle?.classList.remove("header-theme-toggle");
      headerActions.prepend(...[palettePicker, themeToggle].filter(Boolean));
      return;
    }
    if (themeToggle) {
      themeToggle.classList.toggle("header-theme-toggle", desktopSidebar.matches);
      if (desktopSidebar.matches) headerActions.append(themeToggle);
      else topPreferences.append(themeToggle);
    }
    if (palettePicker) topPreferences.append(palettePicker);
  };
  const syncBottomMore = () => {};
  const syncSidebarLayout = () => {
    const isDesktop = desktopSidebar.matches;
    const isOpen = isDesktop && desktopSidebarOpen;
    sidebar.classList.toggle("is-open", isOpen);
    backdrop.classList.remove("is-open");
    sidebar.setAttribute("aria-hidden", String(!isOpen));
    backdrop.setAttribute("aria-hidden", "true");
    openButton.setAttribute("aria-expanded", String(isOpen));
    openButton.setAttribute("aria-label", isOpen ? "Fechar menu" : "Abrir menu");
    document.body.classList.toggle("sidebar-collapsed", isDesktop && !isOpen);
    document.body.classList.remove("sidebar-open");
    syncBottomMore();
  };

  const setOpen = open => {
    const isDesktop = desktopSidebar.matches;
    const isOpen = isDesktop || Boolean(open);
    if (isDesktop) desktopSidebarOpen = true;
    sidebar.classList.toggle("is-open", isOpen);
    backdrop.classList.toggle("is-open", isOpen && !isDesktop);
    sidebar.setAttribute("aria-hidden", String(!isOpen));
    backdrop.setAttribute("aria-hidden", String(!isOpen || isDesktop));
    openButton.setAttribute("aria-expanded", String(isOpen));
    openButton.setAttribute("aria-label", isOpen ? "Fechar menu" : "Abrir menu");
    document.body.classList.toggle("sidebar-collapsed", isDesktop && !isOpen);
    document.body.classList.toggle("sidebar-open", isOpen && !isDesktop);
    syncBottomMore();
    if (isOpen) closeButton?.focus();
    else openButton.focus();
  };

  syncThemeToggleLocation();
  // O aviso não é necessário para a primeira pintura: espera o navegador ficar ocioso.
  const scheduleIdle = typeof window.requestIdleCallback === "function"
    ? (callback, options) => window.requestIdleCallback(callback, options)
    : callback => window.setTimeout(callback, 1);
  scheduleIdle(() => void initializeUpdateNotice(headerActions), { timeout: 2000 });
  desktopSidebar.addEventListener("change", syncThemeToggleLocation);
  mobileNavigation.addEventListener("change", syncThemeToggleLocation);
  syncSidebarLayout();
  restoreSidebarScroll();
  desktopSidebar.addEventListener("change", syncSidebarLayout);
  openButton.addEventListener("click", () => {
    setOpen(desktopSidebar.matches ? !sidebar.classList.contains("is-open") : true);
  });
  bottomMore?.addEventListener("click", () => setLauncherOpen(!launcherIsOpen()));
  mobileNavigation.addEventListener("change", () => {
    if (!mobileNavigation.matches && launcherIsOpen()) setLauncherOpen(false, { restoreFocus: false });
  });
  closeButton?.addEventListener("click", () => setOpen(false));
  backdrop.addEventListener("click", () => setOpen(false));
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && launcherIsOpen()) {
      setLauncherOpen(false);
      return;
    }
    if (event.key === "Escape" && !desktopSidebar.matches && sidebar.classList.contains("is-open")) {
      setOpen(false);
    }
  });
  sidebar.querySelectorAll("a").forEach(link => link.addEventListener("click", () => {
    saveSidebarScroll();
    setOpen(false);
  }));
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
