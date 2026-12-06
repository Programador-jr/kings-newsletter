/*
 * Pesquisa profunda do Explorar.
 *
 * Procura o termo em todo o site, e não só nos nomes das seções:
 * - no conteúdo fixo (páginas de estudo, dados públicos, catálogo político),
 *   pelo índice /data/search-index.json, baixado uma vez e pesquisado aqui;
 * - nas notícias e nos resumos diários e semanais, pela rota /api/search.
 *
 * Uma palavra pode aparecer em várias páginas e em vários trechos da mesma
 * página: os resultados vêm agrupados por página, com o trecho de cada
 * ocorrência e um link direto para ele.
 *
 * As respostas do banco ficam 2 horas neste navegador, como o histórico.
 */
(() => {
  const INDEX_URL = "/data/search-index.json";
  const REMOTE_URL = "/api/search?q=";
  const REMOTE_PREFIX = "kn:search:";
  const REMOTE_TTL = 2 * 60 * 60 * 1000;
  const MAX_PAGES = 8;
  const HITS_PER_PAGE = 3;
  const MAX_CATALOG = 8;
  const SNIPPET_RADIUS = 80;

  const MARKS = /[̀-ͯ]/g;
  const fold = (value) => String(value || "").normalize("NFD").replace(MARKS, "").toLowerCase();
  // Mesma posição de cada letra no texto original e no texto sem acento.
  const foldAligned = (value) => [...String(value || "")].map((char) => fold(char)[0] || char.toLowerCase()).join("");

  const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

  const wordsOf = (query) => [...new Set(fold(query).split(/\s+/).filter((word) => word.length >= 2))].slice(0, 6);

  let indexPromise = null;
  const loadIndex = () => {
    indexPromise ||= fetch(INDEX_URL, { headers: { Accept: "application/json" } })
      .then((response) => {
        if (!response.ok) throw new Error("Índice indisponível.");
        return response.json();
      })
      .then((data) => (Array.isArray(data?.entries) ? data.entries : []).map((entry) => ({
        ...entry,
        fp: fold(entry.p),
        fs: fold(entry.s),
        fg: fold(entry.g),
        fx: foldAligned(entry.x)
      })))
      .catch((error) => {
        indexPromise = null;
        throw error;
      });
    return indexPromise;
  };

  const countIn = (haystack, word) => {
    let count = 0;
    let position = haystack.indexOf(word);
    while (position !== -1 && count < 50) {
      count += 1;
      position = haystack.indexOf(word, position + word.length);
    }
    return count;
  };

  // Trecho em volta da primeira ocorrência, com as palavras destacadas.
  const snippet = (text, query, radius = SNIPPET_RADIUS) => {
    const source = String(text || "");
    const folded = foldAligned(source);
    const words = wordsOf(query);
    const first = words.map((word) => folded.indexOf(word)).filter((position) => position >= 0).sort((a, b) => a - b)[0];
    if (first === undefined) return highlight(source.slice(0, radius * 2), query);
    let start = Math.max(0, first - radius);
    let end = Math.min(source.length, first + radius * 1.4);
    // Não corta palavras ao meio.
    if (start > 0) start = source.indexOf(" ", start) + 1 || start;
    if (end < source.length) end = source.lastIndexOf(" ", end) > first ? source.lastIndexOf(" ", end) : end;
    return `${start > 0 ? "…" : ""}${highlight(source.slice(start, end), query)}${end < source.length ? "…" : ""}`;
  };

  // Escapa o texto e marca cada ocorrência das palavras, ignorando acentos.
  const highlight = (text, query) => {
    const source = String(text || "");
    const folded = foldAligned(source);
    const ranges = [];
    for (const word of wordsOf(query)) {
      let position = folded.indexOf(word);
      while (position !== -1) {
        ranges.push([position, position + word.length]);
        position = folded.indexOf(word, position + word.length);
      }
    }
    if (!ranges.length) return escapeHtml(source);
    ranges.sort((a, b) => a[0] - b[0]);
    const merged = [];
    for (const range of ranges) {
      const last = merged[merged.length - 1];
      if (last && range[0] <= last[1]) last[1] = Math.max(last[1], range[1]);
      else merged.push([...range]);
    }
    let html = "";
    let cursor = 0;
    for (const [start, end] of merged) {
      html += escapeHtml(source.slice(cursor, start)) + `<mark>${escapeHtml(source.slice(start, end))}</mark>`;
      cursor = end;
    }
    return html + escapeHtml(source.slice(cursor));
  };

  const local = async (query) => {
    const words = wordsOf(query);
    if (!words.length) return { pages: [], catalog: [], occurrences: 0, places: 0 };
    const entries = await loadIndex();
    const hits = [];
    for (const entry of entries) {
      const haystack = `${entry.fp} ${entry.fs} ${entry.fg} ${entry.fx}`;
      if (!words.every((word) => haystack.includes(word))) continue;
      let score = 0;
      let occurrences = 0;
      for (const word of words) {
        if (entry.fp.includes(word)) score += 12;
        if (entry.fs.includes(word)) score += 6;
        const inText = countIn(entry.fx, word);
        occurrences += inText + (entry.fp.includes(word) ? 1 : 0) + (entry.fs.includes(word) ? 1 : 0);
        score += Math.min(inText, 6);
      }
      if (entry.fp === words.join(" ")) score += 20;
      hits.push({ entry, score, occurrences: Math.max(1, occurrences) });
    }

    const byPage = new Map();
    const catalog = [];
    for (const hit of hits) {
      if (hit.entry.k === "catalog") {
        catalog.push(hit);
        continue;
      }
      const page = byPage.get(hit.entry.p) || { title: hit.entry.p, group: hit.entry.g, icon: hit.entry.i, url: hit.entry.u.split("#")[0], score: 0, occurrences: 0, hits: [] };
      page.score = Math.max(page.score, hit.score);
      page.occurrences += hit.occurrences;
      page.hits.push(hit);
      byPage.set(hit.entry.p, page);
    }
    const pages = [...byPage.values()]
      .map((page) => ({ ...page, hits: page.hits.sort((a, b) => b.score - a.score) }))
      .sort((a, b) => b.score - a.score || b.occurrences - a.occurrences);
    catalog.sort((a, b) => b.score - a.score || a.entry.p.localeCompare(b.entry.p));
    return {
      pages,
      catalog,
      occurrences: hits.reduce((total, hit) => total + hit.occurrences, 0),
      places: hits.length
    };
  };

  const readRemoteCache = (key) => {
    try {
      const entry = JSON.parse(localStorage.getItem(REMOTE_PREFIX + key) || "null");
      return entry && Date.now() - entry.savedAt < REMOTE_TTL ? entry.data : null;
    } catch {
      return null;
    }
  };
  const writeRemoteCache = (key, data) => {
    try {
      // Guarda só as pesquisas mais recentes.
      const keys = Object.keys(localStorage).filter((item) => item.startsWith(REMOTE_PREFIX));
      if (keys.length > 30) keys.slice(0, keys.length - 30).forEach((item) => localStorage.removeItem(item));
      localStorage.setItem(REMOTE_PREFIX + key, JSON.stringify({ savedAt: Date.now(), data }));
    } catch { /* sem cache, segue pela rede */ }
  };

  const remote = async (query, signal) => {
    const key = wordsOf(query).join(" ");
    if (!key) return { news: [], digests: [], weekly: [] };
    const cached = readRemoteCache(key);
    if (cached) return cached;
    const response = await fetch(REMOTE_URL + encodeURIComponent(key), { headers: { Accept: "application/json" }, signal });
    if (!response.ok) throw new Error("Pesquisa indisponível.");
    const data = await response.json();
    const result = {
      news: Array.isArray(data?.news) ? data.news : [],
      digests: Array.isArray(data?.digests) ? data.digests : [],
      weekly: Array.isArray(data?.weekly) ? data.weekly : []
    };
    writeRemoteCache(key, result);
    return result;
  };

  // ----- Interface: resultados agrupados dentro do Explorar -----

  const formatDate = (value) => {
    const text = String(value || "");
    const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`;
    return /^\d{2}\/\d{2}\/\d{4}$/.test(text) ? text : "";
  };

  const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;

  const renderLocal = (result, query) => {
    const pages = result.pages.slice(0, MAX_PAGES).map((page) => {
      const extra = page.hits.length - HITS_PER_PAGE;
      const hits = page.hits.slice(0, HITS_PER_PAGE).map(({ entry }) => `
        <a class="site-search-hit" href="${escapeHtml(entry.u)}">
          <span class="site-search-hit-section">${entry.s ? highlight(entry.s, query) : "Início da página"}</span>
          <span class="site-search-snippet">${snippet(entry.x, query)}</span>
        </a>`).join("");
      return `
        <article class="site-search-page">
          <a class="site-search-page-head" href="${escapeHtml(page.url)}">
            <span class="site-search-page-icon"><i class="${escapeHtml(page.icon || "fas fa-circle")}" aria-hidden="true"></i></span>
            <span class="site-search-page-name"><strong>${highlight(page.title, query)}</strong><small>${escapeHtml(page.group)} · ${plural(page.occurrences, "ocorrência", "ocorrências")}</small></span>
          </a>
          <div class="site-search-hits">${hits}</div>
          ${extra > 0 ? `<a class="site-search-more" href="${escapeHtml(page.url)}">Mais ${plural(extra, "trecho", "trechos")} nesta página</a>` : ""}
        </article>`;
    }).join("");
    const catalog = result.catalog.slice(0, MAX_CATALOG).map(({ entry }) => `
      <a class="site-search-row" href="${escapeHtml(entry.u)}">
        <span class="site-search-row-icon"><i class="${escapeHtml(entry.i || "fas fa-circle")}" aria-hidden="true"></i></span>
        <span class="site-search-row-text"><strong>${highlight(entry.p, query)}</strong><small>${escapeHtml(entry.g)}${entry.x ? ` · ${highlight(entry.x, query)}` : ""}</small></span>
      </a>`).join("");
    const catalogMore = result.catalog.length > MAX_CATALOG
      ? `<p class="site-search-note">E mais ${plural(result.catalog.length - MAX_CATALOG, "perfil", "perfis")}. Refine o termo para ver outros.</p>`
      : "";
    return {
      pages: pages ? `<section class="site-search-block"><h3>Nas páginas <span>${plural(result.pages.length, "página", "páginas")}</span></h3>${pages}</section>` : "",
      catalog: catalog ? `<section class="site-search-block"><h3>No catálogo político <span>${plural(result.catalog.length, "perfil", "perfis")}</span></h3><div class="site-search-rows">${catalog}</div>${catalogMore}</section>` : ""
    };
  };

  const remoteBlock = (title, items, query, icon) => {
    if (!items.length) return "";
    const rows = items.map((item) => {
      const meta = [item.category, formatDate(item.date)].filter(Boolean).map(escapeHtml).join(" · ");
      return `
        <a class="site-search-row site-search-row--story" href="${escapeHtml(item.url)}">
          <span class="site-search-row-icon"><i class="${icon}" aria-hidden="true"></i></span>
          <span class="site-search-row-text">
            ${meta ? `<small class="site-search-meta">${meta}</small>` : ""}
            <strong>${highlight(item.section || item.title, query)}</strong>
            ${item.section ? `<small>${highlight(item.title, query)}</small>` : ""}
            ${item.snippet ? `<span class="site-search-snippet">${highlight(item.snippet, query)}</span>` : ""}
          </span>
        </a>`;
    }).join("");
    return `<section class="site-search-block"><h3>${title} <span>${plural(items.length, "resultado", "resultados")}</span></h3><div class="site-search-rows">${rows}</div></section>`;
  };

  const renderRemote = (result, query) => [
    remoteBlock("Nas notícias", result.news, query, "fas fa-newspaper"),
    remoteBlock("No Dia em Perspectiva", result.digests, query, "fas fa-sun"),
    remoteBlock("Na Semana em Foco", result.weekly, query, "fas fa-calendar-week")
  ].join("");

  /*
   * Liga a pesquisa a um contêiner. `run(query)` atualiza os resultados;
   * a parte local aparece na hora e a do banco chega em seguida.
   */
  const attach = (container, { onEmptyChange } = {}) => {
    let controller = null;
    let timer = 0;
    let token = 0;

    const run = (query) => {
      window.clearTimeout(timer);
      controller?.abort();
      const current = ++token;
      const words = wordsOf(query);
      if (!words.length) {
        container.hidden = true;
        container.replaceChildren();
        onEmptyChange?.(false);
        return;
      }
      container.hidden = false;
      container.innerHTML = `
        <header class="site-search-head"><h2>Pesquisa profunda</h2><p class="site-search-summary">Procurando “${escapeHtml(query.trim())}” em todo o site…</p></header>
        <div class="site-search-local"><span class="site-search-skeleton" aria-hidden="true"></span></div>
        <div class="site-search-remote" aria-busy="true"><span class="site-search-skeleton" aria-hidden="true"></span></div>`;
      const summary = container.querySelector(".site-search-summary");
      const localSlot = container.querySelector(".site-search-local");
      const remoteSlot = container.querySelector(".site-search-remote");
      let localCount = null;
      let remoteCount = null;
      const updateSummary = () => {
        if (current !== token) return;
        const total = (localCount || 0) + (remoteCount || 0);
        const pending = localCount === null || remoteCount === null;
        if (!total && !pending) {
          summary.textContent = `Nada encontrado para “${query.trim()}”. Tente outra palavra ou menos termos.`;
          onEmptyChange?.(true);
          return;
        }
        onEmptyChange?.(false);
        summary.textContent = total
          ? `“${query.trim()}” aparece em ${plural(total, "lugar", "lugares")}${pending ? " até agora" : ""}.`
          : `Procurando “${query.trim()}” em todo o site…`;
      };

      local(query).then((result) => {
        if (current !== token) return;
        const html = renderLocal(result, query);
        localSlot.innerHTML = html.pages + html.catalog;
        localCount = result.places;
        updateSummary();
      }).catch(() => {
        if (current !== token) return;
        localSlot.innerHTML = '<p class="site-search-note">Não foi possível pesquisar nas páginas agora.</p>';
        localCount = 0;
        updateSummary();
      });

      // O banco espera o leitor parar de digitar.
      timer = window.setTimeout(() => {
        controller = typeof AbortController === "function" ? new AbortController() : null;
        remote(query, controller?.signal).then((result) => {
          if (current !== token) return;
          remoteSlot.removeAttribute("aria-busy");
          remoteSlot.innerHTML = renderRemote(result, query);
          remoteCount = result.news.length + result.digests.length + result.weekly.length;
          updateSummary();
        }).catch((error) => {
          if (current !== token || error?.name === "AbortError") return;
          remoteSlot.removeAttribute("aria-busy");
          remoteSlot.innerHTML = '<p class="site-search-note">Não foi possível pesquisar nas notícias agora.</p>';
          remoteCount = 0;
          updateSummary();
        });
      }, 350);
    };

    return { run, prefetch: () => loadIndex().catch(() => {}) };
  };

  window.KNSearch = { attach, local, remote, highlight, snippet, fold };
})();
