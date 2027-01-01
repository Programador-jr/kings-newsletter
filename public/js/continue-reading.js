/*
 * "Continue de onde parou": guarda até onde o leitor chegou nos estudos (História,
 * Política, Estado brasileiro...) e no teste político, e oferece a volta a esse ponto.
 *
 * - Nas páginas de estudo, salva a posição de leitura (percentual, seção mais
 *   próxima e deslocamento dentro dela) enquanto o leitor rola.
 * - Ao abrir de novo uma página que ficou pela metade, mostra um botão flutuante
 *   "Continuar de onde parou". O endereço com #continuar leva direto ao ponto.
 * - Na página inicial, uma fileira de cartões reúne o que ficou pela metade,
 *   incluindo o teste político (o progresso dele é salvo por ideology-quiz.js).
 *
 * - No Dia em Perspectiva e na Semana em Foco, cada edição tem o seu ponto
 *   (pelo endereço com ?data= ou ?slug=). O progresso conta até o fim do texto,
 *   não até o arquivo de edições abaixo dele. Na página de entrada dessas
 *   seções, o botão leva de volta à edição que ficou pela metade.
 *
 * Tudo fica só neste navegador (localStorage); nada vai para o servidor.
 */
(() => {
  const KEY = "kn:continue";
  const QUIZ_KEY = "kn:quiz:progress";
  const MAX_ITEMS = 8;
  const MAX_AGE = 30 * 24 * 60 * 60 * 1000;
  const MIN_PERCENT = 0.04;
  const DONE_PERCENT = 0.96;
  const RESUME_HASH = "#continuar";

  // Páginas de estudo acompanhadas e o rótulo da área que aparece no cartão.
  const STUDIES = {
    "/historia": "História",
    "/presidentes": "História",
    "/personalidades-historicas": "História",
    "/politica": "Política",
    "/ideologias": "Política",
    "/livros": "Política",
    "/fascismo-nazismo": "Política",
    "/como-funciona-estado": "Estado brasileiro",
    "/estado-brasileiro": "Estado brasileiro",
    "/tres-poderes": "Estado brasileiro",
    "/cargos-publicos": "Estado brasileiro",
    "/politicas-publicas": "Estado brasileiro",
    "/economia": "Economia",
    "/como-fiscalizar": "Dados públicos"
  };
  // Resumos: cada edição tem o seu ponto, identificado pelo parâmetro do endereço.
  const READS = {
    "/resumo-diario": { area: "O Dia em Perspectiva", param: "data" },
    "/semanal": { area: "A Semana em Foco", param: "slug" },
    "/weekly": { area: "A Semana em Foco", param: "slug" }
  };
  const ARTICLE_SELECTOR = ".weekly-article";
  const QUIZ_MODES = { short: "versão curta", standard: "versão completa", deep: "versão extrema" };

  const normalizePath = (pathname) => (pathname || "/")
    .replace(/\.html$/, "")
    .replace(/\/index$/, "/")
    .replace(/(.)\/$/, "$1");
  const path = normalizePath(window.location.pathname);

  const storage = (() => {
    try {
      const probe = "kn:continue-probe";
      window.localStorage.setItem(probe, "1");
      window.localStorage.removeItem(probe);
      return window.localStorage;
    } catch {
      return null;
    }
  })();

  const readJson = (key) => {
    if (!storage) return null;
    try {
      return JSON.parse(storage.getItem(key) || "null");
    } catch {
      return null;
    }
  };

  const writeJson = (key, value) => {
    if (!storage) return;
    try {
      if (value === null) storage.removeItem(key);
      else storage.setItem(key, JSON.stringify(value));
    } catch {
      // Armazenamento cheio ou bloqueado: o site segue funcionando sem memória.
    }
  };

  const readAll = () => {
    const value = readJson(KEY);
    if (!value || typeof value !== "object") return {};
    const now = Date.now();
    return Object.fromEntries(Object.entries(value).filter(([, entry]) =>
      entry && Number.isFinite(entry.percent) && now - entry.t < MAX_AGE));
  };

  const writeEntry = (entryPath, entry) => {
    const all = readAll();
    if (entry) all[entryPath] = entry;
    else delete all[entryPath];
    const kept = Object.entries(all)
      .sort(([, first], [, second]) => second.t - first.t)
      .slice(0, MAX_ITEMS);
    writeJson(KEY, Object.fromEntries(kept));
  };

  const readQuiz = () => {
    const value = readJson(QUIZ_KEY);
    if (!value || !Number.isFinite(value.total) || !Number.isFinite(value.answered)) return null;
    if (Date.now() - value.t > MAX_AGE || value.answered < 1) return null;
    return value;
  };

  const prefersReducedMotion = () => {
    try {
      return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch {
      return false;
    }
  };

  const timeAgo = (time) => {
    const minutes = Math.round((Date.now() - time) / 60000);
    if (minutes < 2) return "agora há pouco";
    if (minutes < 60) return `há ${minutes} min`;
    const hours = Math.round(minutes / 60);
    if (hours < 24) return `há ${hours} h`;
    const days = Math.round(hours / 24);
    return days === 1 ? "ontem" : `há ${days} dias`;
  };

  const percentLabel = (value) => `${Math.max(1, Math.min(99, Math.round(value * 100)))}%`;

  const icon = (name) => {
    const paths = {
      play: '<path d="M8 5.5v13l11-6.5z" fill="currentColor"/>',
      close: '<path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'
    };
    return `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">${paths[name]}</svg>`;
  };

  // ----- Páginas de estudo: salvar e voltar ao ponto -----

  const absoluteTop = (element) => element.getBoundingClientRect().top + window.scrollY;
  // Nos resumos, o fim da leitura é o fim do texto, não o arquivo de edições abaixo dele.
  let readingEnd = null;
  const maxScroll = () => {
    const pageMax = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const end = readingEnd?.();
    return Number.isFinite(end) ? Math.max(0, Math.min(pageMax, end)) : pageMax;
  };
  const ANCHOR_SELECTOR = "main h2[id], main h3[id], main section[id], main article[id]";

  const pageTitle = () => {
    const heading = document.querySelector("main h1");
    const text = (heading?.textContent || document.title.split("|")[0] || "").replace(/\s+/g, " ").trim();
    return text.length > 90 ? `${text.slice(0, 87)}…` : text;
  };

  const findAnchor = (y) => {
    let anchor = null;
    for (const element of document.querySelectorAll(ANCHOR_SELECTOR)) {
      if (!element.getClientRects().length) continue;
      const top = absoluteTop(element);
      if (top <= y + 1) anchor = { id: element.id, offset: Math.round(y - top), label: element.matches("h2, h3") ? element.textContent : "" };
      else break;
    }
    return anchor;
  };

  const targetFor = (entry) => {
    if (entry.anchor) {
      const element = document.getElementById(entry.anchor);
      if (element && element.getClientRects().length) return Math.max(0, absoluteTop(element) + (entry.offset || 0));
    }
    return Math.round(entry.percent * maxScroll());
  };

  const setupStudyPage = (area, entryKey = path) => {
    let saved = readAll()[entryKey] || null;
    // Enquanto o botão "Continuar" está à vista, rolar a partir do topo não
    // apaga o ponto salvo: só conta se o leitor passar dele.
    let holdingSaved = Boolean(saved);
    let restoring = false;
    let pill = null;

    const save = () => {
      if (restoring) return;
      const y = window.scrollY;
      const max = maxScroll();
      if (max < 400) return;
      const percent = y / max;
      if (holdingSaved && saved && percent <= saved.percent) return;
      holdingSaved = false;
      if (percent >= DONE_PERCENT) {
        saved = null;
        writeEntry(entryKey, null);
        return;
      }
      if (percent < MIN_PERCENT) return;
      const anchor = findAnchor(y);
      saved = {
        title: pageTitle(),
        area,
        percent: Math.round(percent * 1000) / 1000,
        anchor: anchor?.id || null,
        offset: anchor?.offset || 0,
        section: (anchor?.label || "").replace(/\s+/g, " ").trim().slice(0, 80),
        t: Date.now()
      };
      writeEntry(entryKey, saved);
    };

    let timer = 0;
    const scheduleSave = () => {
      if (timer) return;
      timer = window.setTimeout(() => {
        timer = 0;
        save();
      }, 400);
    };

    const hidePill = () => {
      if (!pill) return;
      const node = pill;
      pill = null;
      node.classList.remove("is-visible");
      window.setTimeout(() => node.remove(), 260);
    };

    // O conteúdo de várias páginas chega depois do HTML: espera a página ter
    // altura suficiente e reaplica até o layout parar de mudar.
    const restore = (entry) => {
      restoring = true;
      hidePill();
      const started = Date.now();
      let lastTarget = -1;
      let stableSince = 0;
      const stop = () => {
        restoring = false;
        holdingSaved = false;
        ["wheel", "touchstart", "keydown"].forEach((type) => window.removeEventListener(type, stop, true));
      };
      ["wheel", "touchstart", "keydown"].forEach((type) => window.addEventListener(type, stop, true));
      const step = () => {
        if (!restoring) return;
        const target = targetFor(entry);
        if (maxScroll() >= target - 2) {
          const first = lastTarget < 0;
          if (Math.abs(target - lastTarget) > 2) {
            window.scrollTo({ top: target, behavior: first && !prefersReducedMotion() ? "smooth" : "instant" });
            lastTarget = target;
            stableSince = Date.now();
          }
          if (Date.now() - stableSince > 900) {
            stop();
            return;
          }
        }
        if (Date.now() - started > 8000) {
          stop();
          return;
        }
        window.setTimeout(step, 150);
      };
      step();
    };

    const showPill = (entry) => {
      pill = document.createElement("div");
      pill.className = "continue-pill";
      pill.setAttribute("role", "region");
      pill.setAttribute("aria-label", "Continuar leitura");
      const resume = document.createElement("button");
      resume.type = "button";
      resume.className = "continue-pill-resume";
      resume.innerHTML = `<span class="continue-pill-icon">${icon("play")}</span>`;
      const text = document.createElement("span");
      text.className = "continue-pill-text";
      const strong = document.createElement("strong");
      strong.textContent = "Continuar de onde parou";
      const meta = document.createElement("span");
      meta.textContent = entry.section ? `${percentLabel(entry.percent)} · ${entry.section}` : `${percentLabel(entry.percent)} lido`;
      text.append(strong, meta);
      resume.append(text);
      const bar = document.createElement("span");
      bar.className = "continue-pill-bar";
      bar.innerHTML = `<i style="width:${Math.round(entry.percent * 100)}%"></i>`;
      resume.append(bar);
      resume.addEventListener("click", () => restore(entry));
      const close = document.createElement("button");
      close.type = "button";
      close.className = "continue-pill-close";
      close.setAttribute("aria-label", "Começar do início");
      close.title = "Começar do início";
      close.innerHTML = icon("close");
      close.addEventListener("click", () => {
        holdingSaved = false;
        hidePill();
      });
      pill.append(resume, close);
      document.body.append(pill);
      window.requestAnimationFrame(() => window.requestAnimationFrame(() => pill?.classList.add("is-visible")));
    };

    if (saved && saved.percent >= MIN_PERCENT) {
      if (window.location.hash === RESUME_HASH) {
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
        restore(saved);
      } else if (!window.location.hash) {
        // Espera a restauração nativa do navegador (recarregar, voltar): se ela
        // já levou o leitor ao ponto, o botão não aparece.
        window.setTimeout(() => {
          if (saved && window.scrollY < 300 && !restoring) showPill(saved);
          else holdingSaved = false;
        }, 700);
      }
    } else {
      holdingSaved = false;
    }

    window.addEventListener("scroll", () => {
      scheduleSave();
      // O leitor seguiu lendo do começo: o botão sai de cena sem apagar o ponto.
      if (pill && window.scrollY > Math.max(900, window.innerHeight * 1.2)) hidePill();
    }, { passive: true });
    window.addEventListener("pagehide", save);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") save();
    });
  };

  // ----- Resumos: cada edição guarda o seu ponto -----

  const readKey = (config, value) => `${path}?${config.param}=${encodeURIComponent(value)}`;

  const setupReadPage = (config, value) => {
    readingEnd = () => {
      const article = document.querySelector(ARTICLE_SELECTOR);
      if (!article || !article.getClientRects().length) return null;
      return absoluteTop(article) + article.offsetHeight - window.innerHeight * 0.6;
    };
    setupStudyPage(config.area, readKey(config, value));
  };

  // Na entrada da seção, o botão leva à edição que ficou pela metade (a mais recente).
  const setupReadIndex = (config) => {
    const prefix = `${path}?${config.param}=`;
    const entry = Object.entries(readAll())
      .filter(([key]) => key.startsWith(prefix))
      .sort(([, first], [, second]) => second.t - first.t)[0];
    if (!entry) return;
    const [key, saved] = entry;
    const pill = document.createElement("div");
    pill.className = "continue-pill";
    pill.setAttribute("role", "region");
    pill.setAttribute("aria-label", "Continuar leitura");
    const link = document.createElement("a");
    link.className = "continue-pill-resume";
    link.href = `${key}${RESUME_HASH}`;
    link.innerHTML = `<span class="continue-pill-icon">${icon("play")}</span>`;
    const text = document.createElement("span");
    text.className = "continue-pill-text";
    const strong = document.createElement("strong");
    strong.textContent = "Continuar de onde parou";
    const title = document.createElement("span");
    title.className = "continue-pill-title";
    title.textContent = saved.title || config.area;
    const meta = document.createElement("span");
    meta.textContent = saved.section ? `${percentLabel(saved.percent)} · ${saved.section}` : `${percentLabel(saved.percent)} lido`;
    text.append(strong, title, meta);
    const bar = document.createElement("span");
    bar.className = "continue-pill-bar";
    bar.innerHTML = `<i style="width:${Math.round(saved.percent * 100)}%"></i>`;
    link.append(text, bar);
    const close = document.createElement("button");
    close.type = "button";
    close.className = "continue-pill-close";
    close.setAttribute("aria-label", "Dispensar");
    close.title = "Dispensar";
    close.innerHTML = icon("close");
    close.addEventListener("click", () => {
      pill.classList.remove("is-visible");
      window.setTimeout(() => pill.remove(), 260);
    });
    pill.append(link, close);
    document.body.append(pill);
    window.setTimeout(() => window.requestAnimationFrame(() => pill.classList.add("is-visible")), 600);
  };

  // ----- Página inicial: a fileira "Continue de onde parou" -----

  const setupHomeRow = () => {
    const hero = document.querySelector("main .hero");
    if (!hero) return;

    const cards = () => {
      const list = Object.entries(readAll()).map(([entryPath, entry]) => ({
        key: entryPath,
        href: `${entryPath}${RESUME_HASH}`,
        kicker: entry.area || STUDIES[entryPath] || "Estudo",
        title: entry.title || "Continuar leitura",
        meta: `${percentLabel(entry.percent)} lido · ${timeAgo(entry.t)}`,
        percent: entry.percent,
        t: entry.t,
        remove: () => writeEntry(entryPath, null)
      }));
      const quiz = readQuiz();
      if (quiz) {
        list.push({
          key: "quiz",
          href: `/teste-politico${RESUME_HASH}`,
          kicker: "Teste político",
          title: `Teste de 12 eixos · ${QUIZ_MODES[quiz.mode] || "em andamento"}`,
          meta: `${quiz.answered} de ${quiz.total} respondidas · ${timeAgo(quiz.t)}`,
          percent: quiz.answered / quiz.total,
          t: quiz.t,
          remove: () => writeJson(QUIZ_KEY, null)
        });
      }
      return list.sort((first, second) => second.t - first.t).slice(0, 6);
    };

    const section = document.createElement("section");
    section.className = "continue-row";
    section.setAttribute("aria-labelledby", "continue-row-title");

    const render = () => {
      const items = cards();
      section.hidden = !items.length;
      if (!items.length) {
        section.replaceChildren();
        return;
      }
      const heading = document.createElement("div");
      heading.className = "continue-row-heading";
      heading.innerHTML = '<p class="eyebrow">Para você</p><h2 id="continue-row-title">Continue de onde parou</h2>';
      const list = document.createElement("ul");
      list.className = "continue-row-list";
      items.forEach((item) => {
        const li = document.createElement("li");
        li.className = "continue-card";
        if (item.key === "quiz") li.classList.add("is-quiz");
        const link = document.createElement("a");
        link.href = item.href;
        link.className = "continue-card-link";
        const kicker = document.createElement("span");
        kicker.className = "continue-card-kicker";
        kicker.textContent = item.kicker;
        const title = document.createElement("strong");
        title.className = "continue-card-title";
        title.textContent = item.title;
        const meta = document.createElement("span");
        meta.className = "continue-card-meta";
        meta.textContent = item.meta;
        const action = document.createElement("span");
        action.className = "continue-card-action";
        action.innerHTML = `${icon("play")}<span>Continuar</span>`;
        const bar = document.createElement("span");
        bar.className = "continue-card-bar";
        bar.setAttribute("aria-hidden", "true");
        bar.innerHTML = `<i style="width:${Math.max(3, Math.round(item.percent * 100))}%"></i>`;
        link.append(kicker, title, meta, action, bar);
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "continue-card-remove";
        remove.setAttribute("aria-label", `Tirar "${item.title}" de Continue de onde parou`);
        remove.title = "Tirar da lista";
        remove.innerHTML = icon("close");
        remove.addEventListener("click", () => {
          item.remove();
          render();
          section.querySelector(".continue-card-link")?.focus();
        });
        li.append(link, remove);
        list.append(li);
      });
      section.replaceChildren(heading, list);
    };

    render();
    hero.after(section);
    // Voltar para a página inicial pelo histórico mostra a lista atualizada.
    window.addEventListener("pageshow", (event) => {
      if (event.persisted) render();
    });
  };

  const init = () => {
    if (!storage) return;
    if (path === "/") setupHomeRow();
    else if (STUDIES[path]) setupStudyPage(STUDIES[path]);
    else if (READS[path]) {
      const config = READS[path];
      const value = new URLSearchParams(window.location.search).get(config.param);
      if (value) setupReadPage(config, value);
      else setupReadIndex(config);
    }
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
