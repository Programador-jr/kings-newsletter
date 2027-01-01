// Gera uma página dedicada para cada história da linha do tempo (/historia/<slug>).
//
//   node scripts/build-historia.js           escreve public/historias/*.html
//   node scripts/build-historia.js --check   falha se algo estiver desatualizado
//
// Fontes:
//   public/js/data/historia-data.js   períodos, capítulos e marcos (também usados pela linha do tempo)
//   public/js/data/livros-historia.js biblioteca de livros por período e por história
//   content/historia/<slug>.md        texto aprofundado de um período ou artigo especial
//   content/personalidades/<slug>.md  perfil de uma personalidade histórica
//
// Um .md com o slug de um período substitui o texto curto do capítulo. Um .md
// com outro slug vira um artigo especial, ligado ao período indicado em
// `periodo` e aos marcos listados em `relacionados`.
//
// Personalidades ficam fora da linha do tempo: cada .md vira uma página em
// /personalidades-historicas/<slug>, e a página /personalidades-historicas
// reúne os perfis e as fichas do catálogo político (HISTORICAL_FIGURES).
//
// As sugestões de leitura só andam para a frente: um marco ou período nunca
// indica, como próxima leitura, algo que aconteceu antes dele.
//
// Rode sempre que um desses arquivos mudar. test/historia-pages.test.js
// confere que as páginas geradas estão em dia.

const fs = require('node:fs');
const path = require('node:path');
const HistoriaData = require('../public/js/data/historia-data');
const { livros, areas: bookAreas, capaLivro } = require('../public/js/data/livros-historia');

const ROOT = path.join(__dirname, '..');
const CONTENT_DIR = path.join(ROOT, 'content', 'historia');
const OUTPUT_DIR = path.join(ROOT, 'public', 'historias');
const PEOPLE_CONTENT_DIR = path.join(ROOT, 'content', 'personalidades');
const PEOPLE_OUTPUT_DIR = path.join(ROOT, 'public', 'perfis-historicos');
const PEOPLE_HUB_FILE = path.join(ROOT, 'public', 'personalidades-historicas.html');
const PEOPLE_PATH = '/personalidades-historicas';
const CATALOG_FILE = path.join(ROOT, 'public', 'data', 'political-catalog.json');
const MEDIA_BASE = 'https://pub-fcf4bc76fe3b4643b8c8b2c76bc61ad1.r2.dev';
const INDEX_FILE = path.join(ROOT, 'public', 'js', 'data', 'historia-indice.js');
const SITEMAP_FILE = path.join(ROOT, 'public', 'sitemap-newsletter.xml');
const SITE = 'https://kingsnewsletter.com';
const SITEMAP_START = '  <!-- historia:start -->';
const SITEMAP_END = '  <!-- historia:end -->';
const LASTMOD = '2026-12-31';
const UPCOMING_LIMIT = 3;

const { periods, chapters, milestoneEntries } = HistoriaData;

const REFERENCES = {
  cpdoc: { label: 'FGV CPDOC — Dicionário Histórico-Biográfico', href: 'https://cpdoc.fgv.br/acervo/dicionarios/dhbb' },
  archive: { label: 'Arquivo Nacional', href: 'https://www.gov.br/arquivonacional/pt-br' },
  library: { label: 'Biblioteca da Presidência — ex-presidentes', href: 'https://biblioteca.presidencia.gov.br/presidencia/ex-presidentes' },
  anPresidents: { label: 'Arquivo Nacional — Acervos Presidenciais', href: 'https://presidentes.an.gov.br/' },
  bn: { label: 'Biblioteca Nacional Digital', href: 'https://bndigital.bn.gov.br/' },
  tse: { label: 'Tribunal Superior Eleitoral', href: 'https://www.tse.jus.br/' },
  senate: { label: 'Senado Federal', href: 'https://www12.senado.leg.br/' },
  chamber: { label: 'Câmara dos Deputados', href: 'https://www.camara.leg.br/' },
  planalto: { label: 'Planalto — legislação', href: 'https://www.planalto.gov.br/legislacao' },
  cnv: { label: 'Comissão Nacional da Verdade', href: 'http://cnv.memoriasreveladas.gov.br/' }
};
const SOURCE_IDS = {
  colonial: ['archive', 'bn', 'cpdoc'],
  joanino: ['archive', 'bn', 'cpdoc'],
  'primeiro-reinado': ['archive', 'bn', 'cpdoc', 'planalto'],
  regencias: ['archive', 'bn', 'cpdoc'],
  'segundo-reinado': ['archive', 'bn', 'cpdoc', 'planalto'],
  'primeira-republica': ['archive', 'cpdoc', 'planalto'],
  vargas: ['archive', 'cpdoc', 'planalto'],
  'republica-1946': ['archive', 'cpdoc', 'senate', 'planalto'],
  'regime-militar': ['archive', 'cpdoc', 'cnv', 'planalto'],
  'nova-republica': ['cpdoc', 'library', 'anPresidents', 'tse', 'senate', 'chamber', 'planalto']
};
// Brasileiros históricos que já têm ficha no catálogo político, por época.
const HISTORICAL_FIGURES = [
  { era: 'Colônia', ids: ['zumbi-dos-palmares', 'tiradentes'] },
  { era: 'Império', ids: ['jose-bonifacio', 'dom-pedro-i', 'barao-de-maua', 'machado-de-assis'] },
  {
    era: 'República',
    ids: [
      'deodoro-da-fonseca', 'floriano-peixoto', 'rui-barbosa', 'santos-dumont', 'getulio-vargas', 'bertha-lutz',
      'carlota-pereira', 'luis-carlos-prestes', 'juscelino-kubitschek', 'carlos-lacerda', 'joao-goulart', 'castelo-branco'
    ]
  }
];
// Datas que o catálogo ainda não traz.
const FIGURE_YEARS = { 'bertha-lutz': '1894–1976', 'carlota-pereira': '1892–1982' };
const DIFFICULTY = { introdutorio: 'Introdutório', intermediario: 'Intermediário', avancado: 'Avançado' };

// ---------------------------------------------------------------- utilidades

const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[char]));

const slugify = HistoriaData.slugify;
const plainText = html => html.replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();
const wordCount = text => (text.match(/\S+/g) || []).length;
const readingMinutes = text => Math.max(1, Math.round(wordCount(text) / 200));

function trimDescription(text, max = 158) {
  const clean = String(text).replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  return cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:.\s]+$/, '') + '…';
}

// ------------------------------------------------------------ markdown mínimo

function inline(text) {
  let out = escapeHtml(text);
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (match, label, href) => {
    const external = /^https?:\/\//.test(href);
    return '<a href="' + href + '"' + (external ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' + label + '</a>';
  });
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
  return out;
}

function parseFrontmatter(source) {
  const text = source.replace(/\r\n/g, '\n');
  const match = text.match(/^---\n([\s\S]*?)\n---\n/);
  if (!match) return { meta: {}, body: text };
  const meta = {};
  match[1].split('\n').forEach(line => {
    const index = line.indexOf(':');
    if (index < 0) return;
    meta[line.slice(0, index).trim()] = line.slice(index + 1).trim();
  });
  return { meta, body: text.slice(match[0].length) };
}

// Blocos: ## / ### títulos, parágrafos, listas (- e 1.), > destaque,
// :::fato / :::interpretacao (quadros), ![alt](src "legenda | crédito").
function renderMarkdown(body) {
  const lines = body.split('\n');
  const html = [];
  const toc = [];
  const usedIds = new Set();
  let index = 0;

  const headingId = text => {
    let id = slugify(text) || 'secao';
    while (usedIds.has(id)) id += '-2';
    usedIds.add(id);
    return id;
  };

  const collectParagraph = () => {
    const buffer = [];
    while (index < lines.length && lines[index].trim() && !/^(#{2,4} |[-*] |\d+\. |> |:::|!\[|---\s*$)/.test(lines[index])) {
      buffer.push(lines[index].trim());
      index += 1;
    }
    return buffer.join(' ');
  };

  while (index < lines.length) {
    const line = lines[index];
    if (!line.trim()) { index += 1; continue; }

    const heading = line.match(/^(#{2,4}) (.+)$/);
    if (heading) {
      const level = heading[1].length;
      const text = heading[2].trim();
      const id = headingId(text);
      if (level === 2) toc.push({ id, text });
      html.push('<h' + level + ' id="' + id + '">' + inline(text) + '</h' + level + '>');
      index += 1;
      continue;
    }

    if (/^---\s*$/.test(line)) { html.push('<hr>'); index += 1; continue; }

    const image = line.match(/^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)\s*$/);
    if (image) {
      const [, alt, src, caption = ''] = image;
      const [legend, credit] = caption.split('|').map(part => part.trim());
      html.push(
        '<figure class="story-figure"><img src="' + escapeHtml(src) + '" alt="' + escapeHtml(alt) + '" loading="lazy" decoding="async">' +
        (legend || credit
          ? '<figcaption>' + (legend ? inline(legend) : '') + (credit ? '<small>' + inline(credit) + '</small>' : '') + '</figcaption>'
          : '') +
        '</figure>'
      );
      index += 1;
      continue;
    }

    const box = line.match(/^:::(\w+)(?:\s+(.+))?$/);
    if (box) {
      const kind = box[1];
      const label = box[2] || { fato: 'Fato documentado', interpretacao: 'Interpretação', atencao: 'Atenção' }[kind] || '';
      index += 1;
      const inner = [];
      while (index < lines.length && lines[index].trim() !== ':::') { inner.push(lines[index]); index += 1; }
      index += 1;
      const rendered = renderMarkdown(inner.join('\n')).html;
      html.push('<aside class="story-box story-box-' + escapeHtml(kind) + '">' + (label ? '<span class="story-box-label">' + escapeHtml(label) + '</span>' : '') + rendered + '</aside>');
      continue;
    }

    if (/^> /.test(line)) {
      const buffer = [];
      while (index < lines.length && /^> ?/.test(lines[index])) { buffer.push(lines[index].replace(/^> ?/, '')); index += 1; }
      html.push('<blockquote>' + renderMarkdown(buffer.join('\n')).html + '</blockquote>');
      continue;
    }

    if (/^[-*] /.test(line)) {
      const items = [];
      while (index < lines.length && /^[-*] /.test(lines[index])) {
        let item = lines[index].replace(/^[-*] /, '').trim();
        index += 1;
        while (index < lines.length && /^ {2,}\S/.test(lines[index])) { item += ' ' + lines[index].trim(); index += 1; }
        items.push('<li>' + inline(item) + '</li>');
      }
      html.push('<ul>' + items.join('') + '</ul>');
      continue;
    }

    if (/^\d+\. /.test(line)) {
      const items = [];
      while (index < lines.length && /^\d+\. /.test(lines[index])) {
        const title = lines[index].replace(/^\d+\. /, '').trim();
        index += 1;
        const extra = [];
        while (index < lines.length && (!lines[index].trim() || /^ {3,}\S/.test(lines[index]))) {
          if (lines[index].trim()) extra.push(lines[index].trim());
          else if (index + 1 < lines.length && !/^ {3,}\S/.test(lines[index + 1])) { index += 1; break; }
          index += 1;
        }
        items.push('<li>' + inline(title) + extra.map(text => '<p>' + inline(text) + '</p>').join('') + '</li>');
      }
      html.push('<ol>' + items.join('') + '</ol>');
      continue;
    }

    const paragraph = collectParagraph();
    // Linha que nenhum bloco reconhece (ex.: imagem com parênteses no endereço): sem isto o laço não anda.
    if (!paragraph) throw new Error('markdown não reconhecido: ' + line.slice(0, 120));
    html.push('<p>' + inline(paragraph) + '</p>');
  }

  return { html: html.join('\n'), toc };
}

// ------------------------------------------------------------------ conteúdo

function loadArticles(directory = CONTENT_DIR) {
  if (!fs.existsSync(directory)) return new Map();
  const articles = new Map();
  fs.readdirSync(directory).filter(name => name.endsWith('.md')).sort().forEach(name => {
    const slug = name.replace(/\.md$/, '');
    const { meta, body } = parseFrontmatter(fs.readFileSync(path.join(directory, name), 'utf8'));
    articles.set(slug, { slug, meta, ...renderMarkdown(body) });
  });
  return articles;
}

const periodById = new Map(periods.map(period => [period.id, period]));

function booksFor(slugs, { periodId, limit = 6 } = {}) {
  const wanted = new Set(slugs);
  // Primeiro os livros do próprio período ou tema; depois os gerais que também tratam dele.
  const rank = book => (book.area === periodId ? 0 : 1);
  const direct = livros.filter(book => book.historias.some(slug => wanted.has(slug)));
  const fromPeriod = periodId ? livros.filter(book => book.area === periodId && !direct.includes(book)) : [];
  return [...direct, ...fromPeriod]
    .map((book, index) => ({ book, index }))
    .sort((x, y) => rank(x.book) - rank(y.book) || x.index - y.index)
    .map(({ book }) => book)
    .slice(0, limit);
}

function buildPages() {
  const articles = loadArticles();
  const pages = [];

  chapters.forEach((chapter, index) => {
    const period = periodById.get(chapter.period);
    const article = articles.get(chapter.slug);
    pages.push({
      kind: 'periodo',
      slug: chapter.slug,
      title: article?.meta.titulo || chapter.title,
      shortTitle: chapter.title,
      year: chapter.year,
      period,
      lead: article?.meta.linha_fina || chapter.lead,
      description: article?.meta.descricao || chapter.lead,
      image: article?.meta.imagem,
      body: article ? article.html : chapter.sections.map(([title, text]) => '<h2 id="' + slugify(title) + '">' + escapeHtml(title) + '</h2><p>' + escapeHtml(text) + '</p>').join('\n'),
      toc: article ? article.toc : chapter.sections.map(([title]) => ({ id: slugify(title), text: title })),
      summarySections: chapter.sections,
      upcoming: chapters.slice(index + 1, index + 2)
    });
  });

  milestoneEntries.forEach((entry, index) => {
    const period = periodById.get(entry.period);
    const article = articles.get(entry.slug);
    pages.push({
      kind: 'marco',
      slug: entry.slug,
      title: entry.title,
      shortTitle: entry.title,
      year: entry.year,
      period,
      lead: entry.summary,
      description: entry.year + ' — ' + entry.summary,
      body: article ? article.html : entry.sections.map(([title, text]) => '<h2 id="' + slugify(title) + '">' + escapeHtml(title) + '</h2><p>' + escapeHtml(text) + '</p>').join('\n'),
      toc: article ? article.toc : entry.sections.map(([title]) => ({ id: slugify(title), text: title })),
      upcoming: milestoneEntries.slice(index + 1, index + 1 + UPCOMING_LIMIT)
    });
  });

  articles.forEach(article => {
    if (pages.some(page => page.slug === article.slug)) return;
    const { meta } = article;
    const period = periodById.get(meta.periodo);
    if (!period) throw new Error(`content/historia/${article.slug}.md: periodo "${meta.periodo}" desconhecido`);
    pages.push({
      kind: 'artigo',
      slug: article.slug,
      title: meta.titulo,
      shortTitle: meta.titulo_curto || meta.titulo,
      year: meta.anos || period.years,
      period,
      lead: meta.linha_fina,
      description: meta.descricao || meta.linha_fina,
      image: meta.imagem,
      related: (meta.relacionados || '').split(',').map(item => item.trim()).filter(Boolean),
      books: (meta.livros || '').split(',').map(item => item.trim()).filter(Boolean),
      body: article.html,
      toc: article.toc
    });
  });

  loadArticles(PEOPLE_CONTENT_DIR).forEach(article => {
    const { meta } = article;
    const period = periodById.get(meta.periodo);
    if (!period) throw new Error(`content/personalidades/${article.slug}.md: periodo "${meta.periodo}" desconhecido`);
    if (pages.some(page => page.slug === article.slug)) throw new Error(`${article.slug}: slug já usado na história`);
    pages.push({
      kind: 'personalidade',
      slug: article.slug,
      title: meta.titulo,
      shortTitle: meta.nome,
      role: meta.papel,
      leaderName: meta.governante,
      year: meta.vida,
      period,
      lead: meta.linha_fina,
      description: meta.descricao || meta.linha_fina,
      image: meta.imagem,
      related: (meta.relacionados || '').split(',').map(item => item.trim()).filter(Boolean),
      books: (meta.livros || '').split(',').map(item => item.trim()).filter(Boolean),
      body: article.html,
      toc: article.toc
    });
  });

  const slugs = new Set(pages.map(page => page.slug));
  pages.forEach(page => (page.related || []).forEach(slug => {
    if (!slugs.has(slug)) throw new Error(`${page.slug}: história relacionada inexistente: ${slug}`);
  }));
  livros.forEach(book => book.historias.forEach(slug => {
    if (!slugs.has(slug)) throw new Error(`livro ${book.id}: história inexistente: ${slug}`);
  }));
  return pages;
}

// ------------------------------------------------------------------- páginas

const pagePath = page => (page.kind === 'personalidade' ? PEOPLE_PATH : '/historia') + '/' + page.slug;
const pageFile = page => path.join(page.kind === 'personalidade' ? PEOPLE_OUTPUT_DIR : OUTPUT_DIR, page.slug + '.html');

function imageFigure(spec, title) {
  if (!spec) return '';
  const [src, alt, legend, credit] = spec.split('|').map(part => part.trim());
  return '<figure class="story-hero-figure" style="--story-figure-bg:url(&quot;' + escapeHtml(src) + '&quot;)"><div class="story-hero-frame"><img src="' + escapeHtml(src) + '" alt="' + escapeHtml(alt || title) + '" fetchpriority="high" decoding="async"></div>' +
    ((legend || credit) ? '<figcaption>' + (legend ? inline(legend) : '') + (credit ? '<small>' + inline(credit) + '</small>' : '') + '</figcaption>' : '') +
    '</figure>';
}

function storyLink(slug, pagesBySlug, extraClass = '') {
  const page = pagesBySlug.get(slug);
  return '<a class="story-link-card' + extraClass + '" href="' + escapeHtml(pagePath(page)) + '">' +
    '<span class="story-link-year">' + escapeHtml(page.year) + '</span>' +
    '<strong>' + escapeHtml(page.shortTitle) + '</strong>' +
    '<span>' + escapeHtml(trimDescription(page.lead, 130)) + '</span></a>';
}

function leadersSection(page, pages) {
  if (page.kind !== 'periodo' || !page.period.leaders.length) return '';
  const profileLink = leader => {
    const profile = pages.find(other => other.kind === 'personalidade' && other.leaderName === leader.name);
    return profile
      ? '<a class="story-leader-profile" href="' + escapeHtml(pagePath(profile)) + '">Conheça a vida de ' + escapeHtml(profile.shortTitle) + ' <i class="fas fa-arrow-right" aria-hidden="true"></i></a>'
      : '';
  };
  return '<section class="story-section story-leaders" id="quem-governou" aria-labelledby="quem-governou-title">' +
    '<div class="story-section-heading"><span class="eyebrow">Governantes</span><h2 id="quem-governou-title">Quem estava no poder</h2></div>' +
    '<div class="story-leader-grid">' +
    page.period.leaders.map(leader =>
      '<article class="story-leader"><header><h3>' + escapeHtml(leader.name) + '</h3><span>' + escapeHtml(leader.role) + '</span><time>' + escapeHtml(leader.years) + '</time></header>' +
      '<div><h4>Medidas e atuação</h4><ul>' + leader.achievements.map(item => '<li>' + escapeHtml(item) + '</li>').join('') + '</ul></div>' +
      '<div><h4>Conflitos e controvérsias</h4><ul>' + leader.controversies.map(item => '<li>' + escapeHtml(item) + '</li>').join('') + '</ul></div>' + profileLink(leader) + '</article>'
    ).join('') + '</div></section>';
}

function relatedStoriesSection(page, pages, pagesBySlug) {
  let slugs;
  let heading = 'Continue lendo';
  let eyebrow = 'Histórias relacionadas';
  if (page.kind === 'periodo') {
    slugs = (HistoriaData.periodMilestoneMap[page.period.id] || []).map(entry => entry.slug);
    heading = 'Marcos do período';
    eyebrow = 'Linha do tempo';
  } else if (page.kind === 'personalidade') {
    slugs = page.related;
    heading = 'Acontecimentos da época';
    eyebrow = 'Na linha do tempo';
  } else if (page.kind === 'artigo') {
    slugs = [page.period.id, ...page.related];
  } else {
    slugs = page.upcoming.map(entry => entry.slug);
    heading = 'O que veio depois';
    eyebrow = 'Próximas leituras';
  }
  const features = pages.filter(other => page.kind === 'periodo' && other.kind === 'artigo' &&
    (other.period.id === page.period.id || (other.related || []).includes(page.slug)));
  const featureBlock = features.length
    ? '<div class="story-feature-list">' + features.map(feature =>
      '<a class="story-feature" href="/historia/' + escapeHtml(feature.slug) + '"><span class="eyebrow">Leitura aprofundada</span><strong>' + escapeHtml(feature.title) + '</strong><span>' + escapeHtml(trimDescription(feature.lead, 170)) + '</span><span class="story-feature-cta">Ler artigo <i class="fas fa-arrow-right" aria-hidden="true"></i></span></a>'
    ).join('') + '</div>'
    : '';
  if (!slugs.length && !featureBlock) return '';
  return '<section class="story-section" id="relacionadas" aria-labelledby="relacionadas-title">' +
    '<div class="story-section-heading"><span class="eyebrow">' + eyebrow + '</span><h2 id="relacionadas-title">' + heading + '</h2></div>' +
    featureBlock +
    (slugs.length ? '<div class="story-link-grid">' + slugs.map(slug => storyLink(slug, pagesBySlug, slug === page.period.id ? ' is-period' : '')).join('') + '</div>' : '') +
    '</section>';
}

function booksSection(page) {
  const books = page.books?.length
    ? page.books.map(id => {
      const book = livros.find(item => item.id === id);
      if (!book) throw new Error(`${page.slug}: livro inexistente: ${id}`);
      return book;
    })
    : booksFor([page.slug], { periodId: page.period.id, limit: page.kind === 'periodo' ? 8 : 4 });
  if (!books.length) return '';
  const areaLabel = id => bookAreas.find(area => area.id === id)?.rotulo || '';
  return '<section class="story-section story-books" id="para-aprofundar" aria-labelledby="para-aprofundar-title">' +
    '<div class="story-section-heading"><span class="eyebrow">Biblioteca</span><h2 id="para-aprofundar-title">Para aprofundar</h2>' +
    '<p>Leituras selecionadas para este tema. As notas são editoriais e não substituem as obras.</p></div>' +
    '<div class="story-book-grid">' + books.map(book =>
      '<article class="story-book">' +
      '<div class="story-book-cover' + (book.capa ? ' has-cover' : '') + '" style="--book-area:' + escapeHtml(bookAreas.find(area => area.id === book.area)?.cor || '#0b766b') + '">' +
      (book.capa ? '<img src="' + escapeHtml(capaLivro(book)) + '" alt="" loading="lazy" decoding="async" width="180" height="270">' : '') + '<span>' + escapeHtml(book.ano) + '</span><strong>' + escapeHtml(book.titulo) + '</strong><small>' + escapeHtml(book.autor) + '</small></div>' +
      '<div class="story-book-body"><span class="story-book-meta">' + escapeHtml(areaLabel(book.area)) + ' · ' + escapeHtml(DIFFICULTY[book.dificuldade] || '') + '</span>' +
      '<p>' + escapeHtml(book.porque) + '</p>' +
      '<div class="story-book-actions"><a href="/livros#' + encodeURIComponent(book.id) + '">Ficha do livro</a><a href="' + escapeHtml(book.link) + '" target="_blank" rel="noopener noreferrer">Open Library <i class="fas fa-arrow-up-right-from-square" aria-hidden="true"></i></a></div></div>' +
      '</article>'
    ).join('') + '</div>' +
    '<a class="story-more-books" href="/livros">Ver toda a biblioteca <i class="fas fa-arrow-right" aria-hidden="true"></i></a></section>';
}

function sourcesSection(page) {
  const links = (SOURCE_IDS[page.period.id] || ['archive', 'cpdoc']).map(id => REFERENCES[id]);
  return '<section class="story-sources" id="fontes"><span class="eyebrow">Fontes e metodologia</span>' +
    '<p>Este texto é uma síntese para consulta e não substitui a pesquisa historiográfica. Diferenciamos, sempre que possível, fatos documentados de interpretações. Para conferir datas e documentos, consulte:</p>' +
    '<div class="source-list">' + links.map(link => '<a href="' + escapeHtml(link.href) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(link.label) + '</a>').join('') + '</div></section>';
}

// Uma única saída, sempre para a frente. No fim da linha do tempo, a história
// continua nas notícias do dia.
function pagerSection(page) {
  if (page.kind === 'artigo' || page.kind === 'personalidade') return '';
  const next = page.upcoming[0];
  const link = next
    ? '<a class="story-pager-next" href="/historia/' + escapeHtml(next.slug) + '" rel="next"><small>' + (page.kind === 'periodo' ? 'Próximo período' : 'Próximo marco') + '</small><strong>' + escapeHtml(next.title) + '</strong><span>' + escapeHtml(next.year) + '</span></a>'
    : '<a class="story-pager-next" href="/resumo-diario"><small>A história continua</small><strong>O Dia em Perspectiva</strong><span>O que está acontecendo agora</span></a>';
  return '<nav class="story-pager" aria-label="Próxima leitura">' + link + '</nav>';
}

function jsonLd(page, url, description, image) {
  const crumbs = [
    { name: 'Início', item: SITE + '/' },
    page.kind === 'personalidade'
      ? { name: 'Personalidades históricas', item: SITE + PEOPLE_PATH }
      : { name: 'História do Brasil', item: SITE + '/historia' }
  ];
  if (page.kind === 'marco' || page.kind === 'artigo') crumbs.push({ name: page.period.label, item: SITE + '/historia/' + page.period.id });
  crumbs.push({ name: page.shortTitle, item: url });
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Article',
        '@id': url + '#article',
        headline: page.title,
        description,
        url,
        mainEntityOfPage: url,
        inLanguage: 'pt-BR',
        image,
        about: page.kind === 'personalidade' ? { '@type': 'Person', name: page.shortTitle } : page.period.label,
        author: { '@type': 'Organization', name: "King's Newsletter", url: SITE + '/' },
        publisher: { '@id': SITE + '/#organization' },
        isPartOf: { '@id': SITE + (page.kind === 'personalidade' ? PEOPLE_PATH : '/historia') + '#webpage' },
        dateModified: LASTMOD,
        isAccessibleForFree: true
      },
      {
        '@type': 'BreadcrumbList',
        '@id': url + '#breadcrumb',
        itemListElement: crumbs.map((crumb, index) => ({ '@type': 'ListItem', position: index + 1, name: crumb.name, item: crumb.item }))
      }
    ]
  });
}

// O ano entra no <title> só quando o título ainda não o traz.
const withYear = (page) => page.title.includes(page.year) ? page.title : page.title + ' (' + page.year + ')';

// Casca comum: cabeçalho, metadados, navegação e rodapé.
function renderShell({ url, fullTitle, description, ogImage, ogImageAlt = "King's Newsletter — notícias do Brasil e do mundo com contexto", ogType = 'article', structuredData, kind, main, styles = [], scripts = [] }) {
  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(fullTitle)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1">
  <link rel="canonical" href="${url}">
  <meta name="theme-color" content="#064e46">
  <link rel="icon" href="/favicon.ico" sizes="48x48">
  <link rel="icon" type="image/png" sizes="32x32" href="/assets/icons/kn-crown-32.png">
  <link rel="icon" type="image/png" sizes="192x192" href="/assets/icons/kn-crown-192.png">
  <link rel="apple-touch-icon" sizes="180x180" href="/assets/icons/kn-crown-apple-180.png">
  <link rel="manifest" href="/manifest.webmanifest">
  <meta property="og:type" content="${ogType}">
  <meta property="og:site_name" content="King's Newsletter">
  <meta property="og:locale" content="pt_BR">
  <meta property="og:title" content="${escapeHtml(fullTitle)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${escapeHtml(ogImage)}">
  <meta property="og:image:alt" content="${escapeHtml(ogImageAlt)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(fullTitle)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  <meta name="twitter:image" content="${escapeHtml(ogImage)}">
  <script type="application/ld+json">${structuredData}</script>
  <link rel="preload" href="/fonts/ibm-plex-sans-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="/fonts/space-grotesk-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="/css/fonts.css">
  <link rel="stylesheet" href="/css/styles.css">
  <link rel="stylesheet" href="/css/editorial.css">
  <link rel="stylesheet" href="/css/components.css">
  <link rel="stylesheet" href="/css/historia-artigo.css">${styles.map(href => '\n  <link rel="stylesheet" href="' + href + '">').join('')}
  <script src="/js/vercel-observability.js" defer></script>
  <script>
    window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
  </script>
  <script defer src="/_vercel/insights/script.js"></script>
</head>
<body class="editorial-page story-page" data-story-kind="${kind}">
  <a class="skip-link" href="#main">Pular para o conteúdo</a>
  <div class="story-progress" aria-hidden="true"><span></span></div>
  <div class="container">
    <header class="site-header">
      <a class="logo" href="/" aria-label="Página inicial"><span class="logo-img" role="img" aria-label="King's Newsletter"></span></a>
      <nav class="header-main-nav" aria-label="Navegação principal">
        <div class="header-primary-links"></div>
        <div class="header-nav-actions"><button class="sidebar-toggle" id="sidebar-toggle" type="button" aria-label="Abrir menu de navegação" aria-controls="site-sidebar" aria-expanded="false" title="Abrir menu"><span class="hamburger-icon" aria-hidden="true"><span></span><span></span><span></span></span></button></div>
      </nav>
    </header>
    <aside class="site-sidebar" id="site-sidebar" aria-label="Navegação principal" aria-hidden="true">
      <div class="site-sidebar-header"><div><span class="eyebrow">King's Newsletter</span><strong>Navegação</strong></div><button class="site-sidebar-close" id="site-sidebar-close" type="button" aria-label="Fechar navegação"><i class="fas fa-xmark" aria-hidden="true"></i></button></div>
      <nav class="site-sidebar-nav" aria-label="Páginas principais"></nav>
      <div class="site-sidebar-preferences"><span class="site-sidebar-label">Preferências</span><button class="sidebar-theme-toggle" id="theme-toggle" type="button" aria-label="Ativar tema escuro" title="Ativar tema escuro" aria-pressed="false"><span class="theme-switch-track" aria-hidden="true"><i class="fas fa-moon" id="theme-icon"></i></span><span>Tema</span></button></div>
    </aside>
    <div class="site-sidebar-backdrop" id="site-sidebar-backdrop" aria-hidden="true"></div>

${main}    </main>

    <div id="footer"></div>
  </div>

  <script src="/js/sidebar.js"></script>
  <script src="/js/footer.js"></script>
${scripts.map(src => '  <script src="' + src + '" defer></script>\n').join('')}</body>
</html>
`;
}

function renderPage(page, pages, pagesBySlug) {
  const url = SITE + pagePath(page);
  const isPerson = page.kind === 'personalidade';
  const titleText = page.kind === 'periodo'
    ? withYear(page) + (page.title.includes(':') ? '' : ': história e contexto')
    : page.kind === 'marco' ? withYear(page) : page.title;
  const fullTitle = titleText + " | King's Newsletter";
  const description = trimDescription(page.description);
  const imageSpec = page.image ? page.image.split('|')[0].trim() : '';
  const ogImage = imageSpec || SITE + '/assets/og-image.png';
  const kindLabel = { periodo: 'Período', marco: 'Marco histórico', artigo: 'Artigo aprofundado', personalidade: page.role }[page.kind];
  const minutes = readingMinutes(plainText(page.body));
  const toc = page.toc.length > 2
    ? '<nav class="story-toc" aria-label="Nesta página"><details class="story-toc-details" open>' +
      '<summary><span class="eyebrow">Nesta página</span><span class="story-toc-count">' + page.toc.length + ' seções</span><i class="fas fa-chevron-down" aria-hidden="true"></i></summary><ol>' +
      page.toc.map(item => '<li><a href="#' + item.id + '">' + inline(item.text) + '</a></li>').join('') + '</ol></details></nav>'
    : '';
  const breadcrumb = '<nav class="story-breadcrumb" aria-label="Trilha de navegação">' +
    (isPerson ? '<a href="' + PEOPLE_PATH + '">Personalidades históricas</a>' : '<a href="/historia">História do Brasil</a>') +
    (page.kind !== 'periodo' && !isPerson ? '<span aria-hidden="true">/</span><a href="/historia/' + escapeHtml(page.period.id) + '">' + escapeHtml(page.period.label) + '</a>' : '') +
    '<span aria-hidden="true">/</span><span aria-current="page">' + escapeHtml(page.shortTitle) + '</span></nav>';

  const main = `    <main id="main" tabindex="-1">
      ${breadcrumb}
      <div class="story-intro${page.image ? ' has-figure' : ''}">
      <header class="story-hero">
        <span class="eyebrow">${escapeHtml(kindLabel)} · ${escapeHtml(page.period.era)} · ${escapeHtml(page.year)}</span>
        <h1>${escapeHtml(page.title)}</h1>
        <p class="story-lead">${escapeHtml(page.lead)}</p>
        <p class="story-meta"><span><i class="fas fa-clock" aria-hidden="true"></i> ${minutes} min de leitura</span><span><i class="fas fa-landmark" aria-hidden="true"></i> ${escapeHtml(page.period.label)} (${escapeHtml(page.period.years)})</span></p>
      </header>
      ${imageFigure(page.image, page.title)}
      </div>
      <div class="story-layout${toc ? '' : ' no-toc'}">
        ${toc}
        <article class="story-body">
${page.body}
        </article>
      </div>
      ${leadersSection(page, pages)}
      ${relatedStoriesSection(page, pages, pagesBySlug)}
      ${booksSection(page)}
      ${sourcesSection(page)}
      ${pagerSection(page)}
      <p class="story-back"><a href="${isPerson ? PEOPLE_PATH : '/historia#linha-do-tempo'}"><i class="fas fa-arrow-left" aria-hidden="true"></i> ${isPerson ? 'Ver todas as personalidades' : 'Voltar para a linha do tempo'}</a></p>
`;
  return renderShell({
    url, fullTitle, description, ogImage, main, kind: page.kind,
    structuredData: jsonLd(page, url, description, ogImage),
    ...(page.image ? { ogImageAlt: page.image.split('|')[1]?.trim() || page.title } : {}),
    scripts: ['/js/historia-artigo.js']
  });
}

// /personalidades-historicas: perfis completos primeiro, depois as fichas que já existem no catálogo.
function renderPeopleHub(pages) {
  const url = SITE + PEOPLE_PATH;
  const title = 'Personalidades históricas do Brasil';
  const description = 'Quem foram as pessoas que marcaram a História do Brasil: perfis aprofundados, com fatos separados de interpretações, e fichas com retrato por época.';
  const profiles = pages.filter(page => page.kind === 'personalidade')
    .sort((a, b) => parseInt(a.year, 10) - parseInt(b.year, 10));
  const figures = new Map(JSON.parse(fs.readFileSync(CATALOG_FILE, 'utf8')).profiles.figures.map(item => [item.id, item]));
  const profileCards = profiles.map(page => {
    const portrait = figures.get(page.slug)?.imagePath;
    return '<a class="person-profile" href="' + escapeHtml(pagePath(page)) + '">' +
      (portrait ? '<img src="' + escapeHtml(MEDIA_BASE + portrait) + '" alt="Retrato de ' + escapeHtml(page.shortTitle) + '" width="300" height="400" decoding="async">' : '') +
      '<span class="person-profile-body"><span class="eyebrow">' + escapeHtml(page.role) + ' · ' + escapeHtml(page.year) + '</span>' +
      '<strong>' + escapeHtml(page.shortTitle) + '</strong><span class="person-profile-title">' + escapeHtml(page.title) + '</span>' +
      '<span class="person-profile-cta">' + readingMinutes(plainText(page.body)) + ' min de leitura <i class="fas fa-arrow-right" aria-hidden="true"></i></span></span></a>';
  }).join('');
  // Quem já tem perfil completo não repete na lista de fichas.
  const profiled = new Set(profiles.map(page => page.slug));
  const groups = HISTORICAL_FIGURES.map(({ era, ids }) => ({ era, ids: ids.filter(id => !profiled.has(id)) })).filter(group => group.ids.length).map(({ era, ids }) =>
    '<h3 class="person-era">' + escapeHtml(era) + '</h3><div class="person-grid">' + ids.map(id => {
      const figure = figures.get(id);
      if (!figure) throw new Error(`personalidade histórica sem ficha no catálogo: ${id}`);
      return { id, figure, years: figure.periodo || FIGURE_YEARS[id] || '' };
    }).sort((a, b) => parseInt(a.years, 10) - parseInt(b.years, 10)).map(({ id, figure, years }) => {
      return '<a class="person-card" href="/personalidades#' + escapeHtml(id) + '">' +
        '<img src="' + escapeHtml(MEDIA_BASE + figure.imagePath) + '" alt="" width="300" height="400" loading="lazy" decoding="async">' +
        '<strong>' + escapeHtml(figure.nome) + '</strong><span>' + escapeHtml(String(figure.papel).replace(/^Brasil · (.)/, (_, first) => first.toUpperCase())) + '</span>' +
        (years ? '<small>' + escapeHtml(years) + '</small>' : '') + '</a>';
    }).join('') + '</div>').join('\n        ');
  const main = `    <main id="main" tabindex="-1">
      <section class="page-hero">
        <span class="eyebrow">Personalidades históricas</span>
        <h1>As pessoas por trás da História do Brasil.</h1>
        <p>Quem foram, o que fizeram e por que ainda são discutidas. Cada perfil separa fatos documentados de interpretações. Para acompanhar os acontecimentos em ordem, siga a <a class="text-link" href="/historia">linha do tempo</a>.</p>
      </section>
      <section class="story-section" id="perfis" aria-labelledby="perfis-title">
        <div class="story-section-heading"><span class="eyebrow">Leitura aprofundada</span><h2 id="perfis-title">Perfis completos</h2></div>
        <div class="person-profile-list">${profileCards}</div>
      </section>
      <section class="story-section" id="fichas" aria-labelledby="fichas-title">
        <div class="story-section-heading"><span class="eyebrow">Por época</span><h2 id="fichas-title">Fichas para consulta</h2><p>Retrato, resumo da trajetória e posição nos 12 eixos. As fichas abrem no <a class="text-link" href="/personalidades">catálogo de personalidades</a>.</p></div>
        ${groups}
      </section>
`;
  return renderShell({
    url, description, main, kind: 'personalidades', ogType: 'website',
    fullTitle: title + " | King's Newsletter",
    ogImage: SITE + '/assets/og-image.png',
    styles: ['/css/personalidades-historicas.css'],
    structuredData: JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'CollectionPage', '@id': url + '#webpage', url, name: title, description, inLanguage: 'pt-BR', dateModified: LASTMOD },
        {
          '@type': 'BreadcrumbList',
          '@id': url + '#breadcrumb',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Início', item: SITE + '/' },
            { '@type': 'ListItem', position: 2, name: 'Personalidades históricas', item: url }
          ]
        }
      ]
    })
  });
}

function renderIndex(pages) {
  // Períodos e artigos levam também o resumo, o tempo de leitura e as seções,
  // que a linha do tempo de /historia mostra em cada capítulo.
  const plainHeading = text => String(text).replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[*`_]/g, '').trim();
  const index = Object.fromEntries(pages.map(page => {
    const entry = { titulo: page.shortTitle, ano: page.year, tipo: page.kind, periodo: page.period.id };
    if (page.kind === 'personalidade') entry.caminho = pagePath(page);
    else if (page.kind !== 'marco') {
      entry.resumo = page.lead;
      entry.minutos = readingMinutes(plainText(page.body));
      entry.secoes = page.toc.map(item => plainHeading(item.text));
    }
    return [page.slug, entry];
  }));
  return '// Gerado por scripts/build-historia.js — não edite à mão.\n' +
    '// Índice das páginas /historia/<slug>, usado pela linha do tempo (/historia) e pela biblioteca (/livros).\n' +
    '(function (root) {\n  root.HistoriaIndice = ' + JSON.stringify(index, null, 2).replace(/\n/g, '\n  ') + ';\n})(typeof globalThis !== "undefined" ? globalThis : this);\n';
}

function renderSitemap(current, pages) {
  const block = SITEMAP_START + '\n' + [PEOPLE_PATH, ...pages.map(pagePath)].map(location =>
    '  <url>\n    <loc>' + SITE + location + '</loc>\n    <lastmod>' + LASTMOD + '</lastmod>\n  </url>'
  ).join('\n') + '\n' + SITEMAP_END;
  const text = current.replace(/\r\n/g, '\n');
  if (text.includes(SITEMAP_START)) {
    return text.replace(new RegExp(SITEMAP_START + '[\\s\\S]*?' + SITEMAP_END), block);
  }
  return text.replace('</urlset>', block + '\n</urlset>');
}

function build() {
  const pages = buildPages();
  const pagesBySlug = new Map(pages.map(page => [page.slug, page]));
  const files = new Map();
  pages.forEach(page => files.set(pageFile(page), renderPage(page, pages, pagesBySlug)));
  files.set(PEOPLE_HUB_FILE, renderPeopleHub(pages));
  files.set(INDEX_FILE, renderIndex(pages));
  files.set(SITEMAP_FILE, renderSitemap(fs.readFileSync(SITEMAP_FILE, 'utf8'), pages));
  return { pages, files };
}

function main() {
  const check = process.argv.includes('--check');
  const { pages, files } = build();
  const stale = [];
  files.forEach((content, file) => {
    const current = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n') : null;
    if (current !== content) stale.push(path.relative(ROOT, file));
  });
  const orphans = [OUTPUT_DIR, PEOPLE_OUTPUT_DIR].filter(directory => fs.existsSync(directory)).flatMap(directory =>
    fs.readdirSync(directory).filter(name => name.endsWith('.html')).map(name => path.join(directory, name)).filter(file => !files.has(file)));

  if (check) {
    if (stale.length || orphans.length) {
      console.error('Páginas de história desatualizadas. Rode: npm run historia:build');
      [...stale, ...orphans.map(file => path.relative(ROOT, file) + ' (órfã)')].forEach(file => console.error('  ' + file));
      process.exitCode = 1;
    } else {
      console.log(`${pages.length} páginas de história em dia.`);
    }
    return;
  }

  [OUTPUT_DIR, PEOPLE_OUTPUT_DIR].forEach(directory => fs.mkdirSync(directory, { recursive: true }));
  files.forEach((content, file) => fs.writeFileSync(file, content));
  orphans.forEach(name => fs.unlinkSync(name));
  console.log(`${pages.length} páginas geradas (${stale.length} alteradas, ${orphans.length} removidas).`);
}

module.exports = { build, pageFile, pagePath, HISTORICAL_FIGURES, renderMarkdown, parseFrontmatter };

if (require.main === module) main();
