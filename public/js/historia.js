/**
 * Linha do tempo da História do Brasil (/historia).
 *
 * Mostra a história em capítulos: cada período tem uma página aprofundada
 * (/historia/<slug>) e os artigos especiais aparecem dentro do período a que
 * pertencem. Os marcos não viram cartões próprios — eles são contados no
 * capítulo, encontrados pela busca e listados na página de cada período.
 *
 * Dados: /js/data/historia-data.js (períodos e marcos) e
 * /js/data/historia-indice.js (resumo, seções e tempo de leitura, gerado por
 * scripts/build-historia.js).
 */
const { periods, chapters, periodMilestoneMap } = globalThis.HistoriaData;
const indice = globalThis.HistoriaIndice || {};

const filters = ["Todos", "Colônia", "Império", "República"];
const timeline = document.getElementById("timeline");
const filterContainer = document.getElementById("filter-group");
const search = document.getElementById("search-field");
const count = document.getElementById("timeline-count");
const MAX_TOPICS = 5;
let activeFilter = "Todos";

const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
}[char]));
const normalize = value => String(value ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLocaleLowerCase("pt-BR");

const periodById = new Map(periods.map(period => [period.id, period]));

// Um capítulo por período, seguido dos artigos especiais daquele período.
const entries = chapters.flatMap((chapter, index) => {
  const period = periodById.get(chapter.period);
  const page = indice[chapter.slug] || {};
  const chapterEntry = {
    kind: "chapter",
    number: index + 1,
    slug: chapter.slug,
    period,
    year: chapter.year,
    title: page.titulo || chapter.title,
    lead: page.resumo || chapter.lead,
    topics: page.secoes || chapter.sections.map(([title]) => title),
    minutes: page.minutos,
    milestones: periodMilestoneMap[chapter.period] || []
  };
  const articles = Object.entries(indice)
    .filter(([, item]) => item.tipo === "artigo" && item.periodo === chapter.period)
    .map(([slug, item]) => ({
      kind: "article",
      slug,
      period,
      year: item.ano,
      title: item.titulo,
      lead: item.resumo,
      topics: item.secoes || [],
      minutes: item.minutos,
      milestones: []
    }));
  return [chapterEntry, ...articles];
});

const milestoneText = milestone => normalize(milestone.year + " " + milestone.title + " " + milestone.summary);

entries.forEach(entry => {
  const leaders = entry.kind === "chapter" ? entry.period.leaders.map(leader => leader.name) : [];
  entry.searchText = normalize([
    entry.year, entry.title, entry.lead, entry.period.label, entry.period.era, ...entry.topics, ...leaders
  ].join(" ")) + " " + entry.milestones.map(milestoneText).join(" ");
});

function filteredEntries(query) {
  return entries.filter(entry =>
    (activeFilter === "Todos" || entry.period.era === activeFilter) &&
    (!query || entry.searchText.includes(query)));
}

function renderFilters() {
  filterContainer.innerHTML = filters.map(filter =>
    '<button class="filter-chip ' + (filter === activeFilter ? "active" : "") + '" type="button" data-filter="' + escapeHtml(filter) + '" aria-pressed="' + (filter === activeFilter) + '">' + escapeHtml(filter) + "</button>"
  ).join("");

  filterContainer.querySelectorAll(".filter-chip").forEach(button => {
    button.addEventListener("click", () => {
      activeFilter = button.dataset.filter;
      renderFilters();
      renderTimeline();
    });
  });
}

function renderEntry(entry, query) {
  const topics = entry.topics.slice(0, MAX_TOPICS).map(topic => "<li>" + escapeHtml(topic) + "</li>").join("") +
    (entry.topics.length > MAX_TOPICS ? '<li class="chronicle-more">+' + (entry.topics.length - MAX_TOPICS) + " seções</li>" : "");
  // Na busca, mostra quais marcos do capítulo correspondem ao termo.
  const matches = query ? entry.milestones.filter(milestone => milestoneText(milestone).includes(query)) : [];
  const match = matches.length
    ? '<div class="chronicle-match">Inclui: ' + matches.slice(0, 3).map(item => "<b>" + escapeHtml(item.title) + "</b> (" + escapeHtml(item.year) + ")").join(", ") + (matches.length > 3 ? " e mais " + (matches.length - 3) : "") + "</div>"
    : "";
  const footer = [
    entry.minutes ? '<li><i class="fas fa-clock" aria-hidden="true"></i>' + entry.minutes + " min de leitura</li>" : "",
    entry.milestones.length ? '<li><i class="fas fa-flag" aria-hidden="true"></i>' + entry.milestones.length + (entry.milestones.length === 1 ? " marco" : " marcos") + "</li>" : "",
    '<li class="chronicle-cta">' + (entry.kind === "article" ? "Ler o artigo" : "Ler o capítulo") + '<i class="fas fa-arrow-right" aria-hidden="true"></i></li>'
  ].join("");
  const label = entry.kind === "article"
    ? "Artigo aprofundado · " + entry.period.label
    : "Capítulo " + entry.number + " · " + entry.period.era;

  return '<a class="timeline-item' + (entry.kind === "article" ? " is-article" : "") + '" href="/historia/' + encodeURIComponent(entry.slug) + '">' +
    '<span class="timeline-year">' + escapeHtml(entry.year) + "</span>" +
    '<span class="timeline-dot" aria-hidden="true"></span>' +
    '<span class="timeline-card">' +
      "<small>" + escapeHtml(label) + "</small>" +
      "<strong>" + escapeHtml(entry.title) + "</strong>" +
      '<div class="chronicle-lead">' + escapeHtml(entry.lead) + "</div>" +
      match +
      (topics ? '<ul class="chronicle-topics" aria-label="Seções">' + topics + "</ul>" : "") +
      '<ul class="chronicle-footer">' + footer + "</ul>" +
    "</span>" +
    "</a>";
}

function renderTimeline() {
  const query = normalize(search.value.trim());
  const visible = filteredEntries(query);
  const chapterCount = visible.filter(entry => entry.kind === "chapter").length;
  const articleCount = visible.length - chapterCount;
  count.textContent = chapterCount + (chapterCount === 1 ? " capítulo" : " capítulos") +
    (articleCount ? " e " + articleCount + (articleCount === 1 ? " artigo" : " artigos") : "");

  if (!visible.length) {
    timeline.innerHTML = '<div class="empty-state"><h3>Nenhuma história encontrada</h3><p>Tente outro termo ou filtro.</p></div>';
    return;
  }

  let era = "";
  timeline.innerHTML = visible.map(entry => {
    const heading = entry.period.era !== era ? '<h3 class="chronicle-era"><span>' + escapeHtml(entry.period.era) + "</span></h3>" : "";
    era = entry.period.era;
    return heading + renderEntry(entry, query);
  }).join("");
}

timeline.className = "timeline mode-chronicle";
search.addEventListener("input", renderTimeline);
renderFilters();
renderTimeline();
