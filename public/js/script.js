const grid = document.querySelector("#news-grid"),
  dateEl = document.querySelector("#edition-date"),
  featuredNews = document.querySelector("#featured-news"),
  historyPanel = document.getElementById('history-panel'),
  closeHistory = document.getElementById('close-history'),
  historyList = document.getElementById('history-list'),
  filterButtons = document.getElementById('filter-buttons');

let currentStories = [];
let currentEdition = { date: '', issueNumber: null };
let currentFilter = 'all';
let currentSearch = '';
let searchInput = null;
let searchInputBound = false;

const asText = value => value == null ? '' : String(value);

// Cache local das edições: o histórico e as edições passadas ficam guardados no
// navegador e são renovados a cada 2 horas. A edição do dia nunca entra no cache,
// porque a curadoria ainda acrescenta notícias a ela.
const NEWS_CACHE_PREFIX = 'kn:news-cache:';
const NEWS_CACHE_TTL = 2 * 60 * 60 * 1000;
const NEWS_CACHE_MAX_EDITIONS = 20;
const readNewsCache = key => {
  try {
    const entry = JSON.parse(localStorage.getItem(NEWS_CACHE_PREFIX + key) || 'null');
    return entry && Number.isFinite(entry.savedAt) ? entry : null;
  } catch {
    return null;
  }
};
const pruneNewsCache = () => {
  try {
    const editions = [];
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (key?.startsWith(NEWS_CACHE_PREFIX + 'date:')) editions.push({ key, savedAt: readNewsCache(key.slice(NEWS_CACHE_PREFIX.length))?.savedAt || 0 });
    }
    editions.sort((a, b) => b.savedAt - a.savedAt).slice(NEWS_CACHE_MAX_EDITIONS).forEach(item => localStorage.removeItem(item.key));
  } catch { /* armazenamento indisponível */ }
};
const writeNewsCache = (key, data) => {
  const value = JSON.stringify({ savedAt: Date.now(), data });
  try {
    localStorage.setItem(NEWS_CACHE_PREFIX + key, value);
  } catch {
    // Cota cheia: libera as edições mais antigas e tenta uma vez.
    try {
      Object.keys(localStorage).filter(item => item.startsWith(NEWS_CACHE_PREFIX + 'date:')).forEach(item => localStorage.removeItem(item));
      localStorage.setItem(NEWS_CACHE_PREFIX + key, value);
    } catch { /* sem cache, segue pela rede */ }
  }
  if (key.startsWith('date:')) pruneNewsCache();
};
const latestEditionDate = () => {
  const history = readNewsCache('history')?.data;
  return Array.isArray(history) ? asText(history[0]?.date) : '';
};
// Dentro das 2 horas devolve o que está guardado; depois busca de novo e, se a
// rede falhar, usa a cópia antiga em vez de mostrar erro.
const fetchNewsCached = async (key, url, { cacheable = () => true } = {}) => {
  const cached = readNewsCache(key);
  if (cached && Date.now() - cached.savedAt < NEWS_CACHE_TTL) return cached.data;
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error('Falha ao carregar.');
    const data = await response.json();
    if (cacheable(data)) writeNewsCache(key, data);
    return data;
  } catch (error) {
    if (cached) return cached.data;
    throw error;
  }
};
const fetchHistoryCached = () => fetchNewsCached('history', '/api/news?history=true', { cacheable: Array.isArray });
const fetchEditionCached = date => fetchNewsCached(`date:${date}`, `/api/news?date=${encodeURIComponent(date)}`, {
  cacheable: data => Array.isArray(data?.stories) && Boolean(latestEditionDate()) && date !== latestEditionDate()
});

const safeExternalUrl = value => {
  if (typeof value !== 'string' || !value.trim()) return null;

  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'https:' || !url.hostname || url.username || url.password) {
      return null;
    }
    return url.href;
  } catch {
    return null;
  }
};

const isValidEditionDate = value => {
  if (typeof value !== 'string') return false;
  const match = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return false;

  const [, day, month, year] = match;
  const date = new Date(Number(year), Number(month) - 1, Number(day));
  return date.getFullYear() === Number(year)
    && date.getMonth() === Number(month) - 1
    && date.getDate() === Number(day);
};

const createElement = (tag, className, text) => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = asText(text);
  return element;
};

const createLoadingState = (message, className = '') => {
  const wrapper = createElement('div', `data-loading ${className}`.trim());
  wrapper.setAttribute('role', 'status');
  wrapper.setAttribute('aria-live', 'polite');
  const spinner = createElement('span', 'data-loading-spinner');
  spinner.setAttribute('aria-hidden', 'true');
  wrapper.append(spinner, createElement('span', '', message));
  return wrapper;
};

const renderEditionSnapshot = (data, stories) => {
  if (currentPage !== '/') return;
  const snapshot = document.getElementById('edition-snapshot');
  if (!snapshot) return;

  const issueNumber = Number(data?.issueNumber);
  const issue = Number.isFinite(issueNumber) && issueNumber > 0
    ? `#${String(issueNumber).padStart(3, '0')}`
    : '';
  const date = formatDate(data?.date);
  if (!issue && !date) return;

  const categories = [...new Set(
    (Array.isArray(stories) ? stories : [])
      .map(story => asText(story?.category).trim())
      .filter(Boolean)
  )];

  const setText = (id, value) => {
    const element = document.getElementById(id);
    if (element) element.textContent = value;
  };

  setText('snapshot-issue', issue || '#—');
  setText('snapshot-date', date || '—');
  setText('snapshot-count', String(Array.isArray(stories) ? stories.length : 0));
  setText('snapshot-editors', String(categories.length));
  setText('snapshot-topics', categories.slice(0, 4).join(' · ') || '—');
  snapshot.hidden = false;
};

const showMessage = (container, title, message) => {
  if (!container) return;
  const article = createElement('article', 'story featured');
  article.append(createElement('h2', '', title), createElement('p', '', message));
  container.replaceChildren(article);
};

const bindNavigationSearch = () => {
  searchInput = document.getElementById('search-input');
  if (!searchInput || searchInputBound) return;
  searchInputBound = true;
  searchInput.addEventListener('input', event => {
    currentSearch = event.target.value.toLowerCase();
    applyFiltersAndSearch();
  });
};
window.addEventListener('site:navigation-ready', bindNavigationSearch);

const formatDate = (value) => {
  if (!value) return "";

  const match = String(value).match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (match) {
    return match[1] + '/' + match[2] + '/' + match[3];
  }

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
};

const formatEditionLabel = (issueNumber, date) => {
  const formattedDate = formatDate(date);
  if (!formattedDate) return "";
  return issueNumber
    ? `Edição #${String(issueNumber).padStart(3, '0')} • ${formattedDate}`
    : formattedDate;
};

const setLoadingState = (loading) => {
  if (dateEl && loading) {
    dateEl.textContent = "CARREGANDO...";
  }

  if (featuredNews && loading) {
    featuredNews.replaceChildren(createLoadingState('Buscando as notícias...'));
  }

  if (grid && loading) {
    grid.replaceChildren(createLoadingState('Carregando notícias...', 'data-loading-grid'));
  }
};

const currentPage = window.location.pathname;
const isEditionsPage = currentPage === "/edicoes" || currentPage === "/edicoes/" || currentPage === "/editions" || currentPage === "/editions/" || currentPage === "/editions.html";

setLoadingState(true);

fetch("/api/news")
  .then((r) => {
    if (!r.ok) throw new Error("Não foi possível carregar a edição.");
    return r.json();
  })
  .then((data) => {
    setLoadingState(false);
    const stories = Array.isArray(data?.stories) ? data.stories : [];

    if (isEditionsPage) {
      const editionTitle = document.querySelector('#edition-title');
      if (editionTitle) {
        editionTitle.textContent = formatEditionLabel(data?.issueNumber, data?.date) || 'Edição Atual';
      }
    }

    if (dateEl) {
      dateEl.textContent = formatEditionLabel(data?.issueNumber, data?.date);
    }

    // A home mantém o título do HTML; só a página de edições ganha título da edição.
    if (isEditionsPage) updateEditionSeo(data, stories);
    renderEditionSnapshot(data, stories);

    if (currentPage === '/') {
      if (featuredNews && stories.length > 0) {
        const headlineStory = stories.find(story => story?.headline === true) || stories[0];
        featuredNews.replaceChildren(createStoryCard(headlineStory, true));
      } else if (featuredNews) {
        showMessage(featuredNews, 'Nenhuma notícia disponível', 'Não há notícias para exibir nesta edição.');
      }
    } else if (isEditionsPage) {
      currentEdition = { date: asText(data?.date), issueNumber: data?.issueNumber };
      currentStories = stories;
      setupCategoryFilters(currentStories);
      bindNavigationSearch();
      renderStories(currentStories);
      if (window.location.hash && !dateParam) document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ block: 'start' });
    }
  })
  .catch(() => {
    setLoadingState(false);
    showMessage(grid, 'Não foi possível carregar esta edição.', 'Tente novamente mais tarde.');
    showMessage(featuredNews, 'Não foi possível carregar a notícia em destaque.', 'Tente novamente mais tarde.');
  });

if (historyPanel && closeHistory && historyList) {
  document.addEventListener('click', (e) => {
    const target = e.target instanceof Element ? e.target : null;
    const historyToggle = target?.closest('#history-toggle');

    if (historyToggle) {
      historyPanel.classList.toggle('open');
      if (historyPanel.classList.contains('open')) {
        loadHistoryList();
      }
      return;
    }

    if (closeHistory.contains(target)) {
      historyPanel.classList.remove('open');
      return;
    }

    if (!historyPanel.contains(target)) {
      historyPanel.classList.remove('open');
    }
  });
}

// Baixa o histórico em segundo plano, quando o navegador fica ocioso, para o painel abrir na hora.
if (historyList) {
  const prefetchHistory = () => { void fetchHistoryCached().catch(() => {}); };
  if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(prefetchHistory, { timeout: 4000 });
  else window.setTimeout(prefetchHistory, 2000);
}

async function loadHistoryList() {
  historyList.replaceChildren(createLoadingState('Carregando histórico...', 'data-loading-history'));

  try {
    // A lista já traz a contagem de notícias de cada edição: não é preciso baixar uma por uma.
    const archives = await fetchHistoryCached();
    if (!Array.isArray(archives)) throw new Error("Formato de histórico inválido.");

    const archivesWithCounts = archives.map(archive => {
      const date = asText(archive?.date);
      if (!isValidEditionDate(date)) {
        return { date: '', title: 'Edição indisponível', stories: 0 };
      }
      return {
        ...archive,
        date,
        stories: Number.isFinite(archive?.stories) ? archive.stories : 0
      };
    });

    const fragment = document.createDocumentFragment();
    archivesWithCounts.forEach(archive => {
      const item = createElement('div', 'history-item');
      item.tabIndex = archive.date ? 0 : -1;
      item.setAttribute('role', 'button');
      item.setAttribute('aria-disabled', archive.date ? 'false' : 'true');
      item.append(
        createElement('div', 'history-date', (archive.issueNumber ? 'Edição #' + String(archive.issueNumber).padStart(3, '0') + ' · ' : '') + formatDate(archive.date)),
        createElement('div', 'history-meta', `${archive.stories} notícias`)
      );

      if (archive.date) {
        item.addEventListener('click', () => window.loadArchiveEdition(archive.date));
        item.addEventListener('keydown', event => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            window.loadArchiveEdition(archive.date);
          }
        });
      }
      fragment.append(item);
    });

    historyList.replaceChildren(fragment);
    if (!archivesWithCounts.length) {
      historyList.append(createElement('p', '', 'Nenhum histórico disponível.'));
    }
  } catch {
    const message = createElement('p', '', 'Nenhum histórico disponível.');
    message.style.textAlign = 'center';
    message.style.color = 'var(--text-muted)';
    message.style.padding = '1rem';
    historyList.replaceChildren(message);
  }
}

window.loadArchiveEdition = function(date) {
  if (!isValidEditionDate(String(date))) {
    showMessage(grid, 'Data inválida', 'Selecione uma edição válida do histórico.');
    return;
  }

  if (!isEditionsPage) {
    // Mesmo formato do canonical e do sitemap (barras sem %2F).
    window.location.href = `/edicoes?date=${encodeURIComponent(date).replace(/%2F/gi, '/')}`;
    return;
  }

  if (grid) {
    grid.replaceChildren(createLoadingState('Carregando edição...', 'data-loading-grid'));
  }

  fetchEditionCached(date)
    .then((data) => {
      const editionTitle = document.querySelector('#edition-title');
      if (editionTitle) {
        editionTitle.textContent = formatEditionLabel(data.issueNumber, data.date) || 'Edição';
      }

      if (dateEl) dateEl.textContent = formatDate(data.date).toUpperCase();

      currentEdition = { date: asText(data?.date), issueNumber: data?.issueNumber };
      currentStories = Array.isArray(data.stories) ? data.stories : [];
      updateEditionSeo(data, currentStories);
      currentFilter = 'all';
      currentSearch = '';
      if (searchInput) searchInput.value = '';
      setupCategoryFilters(currentStories);
      renderStories(currentStories);

      if (historyPanel) historyPanel.classList.remove('open');
      // Link compartilhado (#noticia-N) leva direto à notícia; senão, ao topo da grade.
      const shared = window.location.hash && String(date) === dateParam
        ? document.getElementById(window.location.hash.slice(1))
        : null;
      // Ao recarregar, o ponto de leitura salvo (reading-position.js) tem prioridade.
      if (window.KingsReadingPosition?.restoring) return;
      if (shared) shared.scrollIntoView({ block: 'start' });
      else if (grid) grid.scrollIntoView({ behavior: 'smooth', block: 'start' });
    })
    .catch(() => {
      showMessage(grid, 'Edição não encontrada', 'O arquivo solicitado não existe no servidor. Selecione outra data do histórico.');
    });
};

const urlParams = new URLSearchParams(window.location.search);
const dateParam = urlParams.get('date');
if (dateParam && isEditionsPage) {
  setTimeout(() => window.loadArchiveEdition(dateParam), 500);
}

/* Título, descrição e dados estruturados da edição aberta (seo-meta.js). */
function updateEditionSeo(data, stories) {
  if (!window.KingsSeo || !Array.isArray(stories) || !stories.length) return;
  const date = formatDate(data?.date);
  const label = formatEditionLabel(data?.issueNumber, data?.date) || date;
  const lead = stories.find(story => story?.headline) || stories[0];
  const titles = stories.slice(0, 4).map(story => asText(story?.title).trim()).filter(Boolean);
  const categories = [...new Set(stories.map(story => asText(story?.category).trim()).filter(Boolean))];
  const image = stories.map(story => safeExternalUrl(story?.image?.url)).find(Boolean);
  window.KingsSeo.update({
    title: `Notícias de ${date}: ${asText(lead?.title).trim()} | King's Newsletter`,
    description: `${label}: ${stories.length} notícias com contexto — ${titles.join('; ')}`,
    image,
    jsonld: {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: `Notícias de ${date} | King's Newsletter`,
      url: window.KingsSeo.canonical,
      inLanguage: 'pt-BR',
      about: categories.map(name => ({ '@type': 'Thing', name })),
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: stories.length,
        itemListElement: stories.slice(0, 30).map((story, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: asText(story?.title).trim(),
          url: `${window.KingsSeo.canonical}#noticia-${index + 1}`
        }))
      }
    }
  });
}

function createStoryCard(story, featured = false, index = 0) {
  const article = createElement('article', `story ${featured || index === 0 ? 'featured' : ''} ${featured ? 'spotlight-card' : ''}`.trim());
  const imageUrl = safeExternalUrl(story?.image?.url);
  if (imageUrl && imageUrl.startsWith('https://')) {
    const image = createElement('img', 'story-image');
    image.src = imageUrl;
    image.alt = asText(story?.image?.alt || story?.title || 'Imagem da notícia');
    // A imagem em destaque é o maior elemento da home (LCP): baixa já, com prioridade.
    if (featured) image.fetchPriority = 'high';
    else image.loading = 'lazy';
    image.decoding = 'async';
    image.referrerPolicy = 'strict-origin-when-cross-origin';
    image.addEventListener('error', () => {
      image.remove();
      article.classList.add('has-no-image');
    }, { once: true });
    article.append(image);
  }

  if (featured) {
    article.append(createElement('h2', '', story?.title));

    const editionLink = createElement('a', 'home-edition-link');
    editionLink.href = '/edicoes';
    editionLink.setAttribute('aria-label', 'Abrir edição completa');
    editionLink.append(
      createElement('span', '', 'Abrir edição'),
      createElement('i', 'fas fa-arrow-up-right-from-square')
    );
    editionLink.lastElementChild.setAttribute('aria-hidden', 'true');
    article.append(editionLink);
    return article;
  }

  const meta = createElement('div', 'story-meta');
  meta.append(
    createElement('span', 'category', story?.category),
    createElement('span', 'dot'),
    createElement('span', 'source', story?.source)
  );

  const title = createElement('h2', '', story?.title);
  const summary = createElement('p', '', story?.summary);
  const context = createElement('p', 'context');
  context.append(createElement('strong', '', 'Contexto: '), document.createTextNode(asText(story?.context)));

  const footer = createElement('div', 'story-footer');
  footer.append(createElement('span', 'source', formatDate(story?.publishedAt)));

  // Âncora estável da notícia na edição (posição na lista completa, não na filtrada).
  const position = currentStories.indexOf(story);
  if (position >= 0) article.id = `noticia-${position + 1}`;

  const safeUrl = safeExternalUrl(story?.url);
  if (safeUrl) {
    const link = createElement('a', 'source-link', 'Ler fonte');
    link.href = safeUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    footer.append(link);
  } else {
    const unavailable = createElement('span', 'source-link', 'Fonte indisponível');
    unavailable.setAttribute('aria-disabled', 'true');
    footer.append(unavailable);
  }

  if (window.KingsShare && article.id) {
    const actions = createElement('div', 'story-actions');
    actions.append(footer.lastElementChild);
    actions.prepend(window.KingsShare.button({
      ...story,
      kicker: formatEditionLabel(currentEdition.issueNumber, currentEdition.date),
      url: window.KingsShare.permalink('/edicoes', { date: currentEdition.date }, article.id)
    }));
    footer.append(actions);
  }

  article.append(meta, title, summary, context, footer);
  return article;
}

function renderStories(stories) {
  if (!grid) return;

  if (!Array.isArray(stories) || stories.length === 0) {
    showMessage(grid, 'Nenhuma notícia encontrada', 'Tente ajustar os filtros ou a busca.');
    return;
  }

  const fragment = document.createDocumentFragment();
  stories.forEach((story, index) => fragment.append(createStoryCard(story, false, index)));
  grid.replaceChildren(fragment);
}

function setupCategoryFilters(stories) {
  if (!filterButtons) return;

  const categories = [...new Set(
    (Array.isArray(stories) ? stories : [])
      .map(story => asText(story?.category).trim())
      .filter(Boolean)
  )].sort((a, b) => a.localeCompare(b, "pt-BR"));

  const fragment = document.createDocumentFragment();
  const allButton = createElement('button', 'filter-btn active', 'Todas');
  allButton.type = 'button';
  allButton.dataset.filter = 'all';
  fragment.append(allButton);

  categories.forEach(category => {
    const button = createElement('button', 'filter-btn', category);
    button.type = 'button';
    button.dataset.filter = category;
    fragment.append(button);
  });

  filterButtons.replaceChildren(fragment);
  filterButtons.querySelectorAll(".filter-btn").forEach(button => {
    button.addEventListener("click", () => {
      filterButtons.querySelectorAll(".filter-btn").forEach(item => item.classList.remove("active"));
      button.classList.add("active");
      currentFilter = button.dataset.filter;
      applyFiltersAndSearch();
    });
  });
}

function applyFiltersAndSearch() {
  let filtered = currentStories;

  if (currentFilter !== 'all') {
    filtered = filtered.filter(story => asText(story?.category) === currentFilter);
  }

  if (currentSearch) {
    filtered = filtered.filter(story =>
      asText(story?.title).toLowerCase().includes(currentSearch) ||
      asText(story?.summary).toLowerCase().includes(currentSearch) ||
      asText(story?.context).toLowerCase().includes(currentSearch)
    );
  }

  renderStories(filtered);
}
