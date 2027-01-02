const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const { build, pageFile, pagePath, renderMarkdown, parseFrontmatter } = require('../scripts/build-historia');
const HistoriaData = require('../public/js/data/historia-data');
const { livros, areas } = require('../public/js/data/livros-historia');

const ROOT = path.join(__dirname, '..');
const { pages, files } = build();
const read = (file) => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');

// As páginas /historia/<slug> são geradas: o que está no repositório tem de
// bater com o que o gerador produz hoje.
test('generated history pages, index and sitemap are up to date', () => {
  for (const [file, content] of files) {
    assert.ok(fs.existsSync(file), `${path.relative(ROOT, file)} não foi gerado: rode npm run historia:build`);
    assert.equal(read(file), content, `${path.relative(ROOT, file)} está desatualizado: rode npm run historia:build`);
  }
  for (const folder of ['historias', 'perfis-historicos']) {
    const directory = path.join(ROOT, 'public', folder);
    const orphans = fs.readdirSync(directory).filter((name) => !files.has(path.join(directory, name)));
    assert.deepEqual(orphans, [], `páginas órfãs em public/${folder}`);
  }
});

test('every timeline entry has its own page and a unique slug', () => {
  const slugs = HistoriaData.timelineEntries.map((entry) => entry.slug);
  assert.equal(new Set(slugs).size, slugs.length);
  const pageSlugs = new Set(pages.map((page) => page.slug));
  slugs.forEach((slug) => {
    assert.match(slug, /^[a-z0-9-]+$/);
    assert.ok(pageSlugs.has(slug), `sem página para ${slug}`);
  });
  HistoriaData.periods.forEach((period) => assert.ok(pageSlugs.has(period.id), `sem página para o período ${period.id}`));
});

test('history pages carry SEO metadata and link only to existing history pages', () => {
  const paths = new Set(pages.map(pagePath));
  for (const page of pages) {
    const html = files.get(pageFile(page));
    assert.match(html, new RegExp(`<link rel="canonical" href="https://kingsnewsletter.com${pagePath(page)}">`));
    assert.match(html, /<meta name="description" content="[^"]{50,}">/);
    assert.match(html, /"@type":"Article"/);
    assert.equal((html.match(/<h1>/g) || []).length, 1, `${page.slug}: deve ter um único h1`);
    for (const [, target] of html.matchAll(/href="(\/(?:historia|personalidades-historicas)\/[^"#]+)"/g)) {
      assert.ok(paths.has(target), `${page.slug} aponta para ${target}, que não existe`);
    }
  }
});

// Sugestões de leitura: um acontecimento ou período nunca indica algo anterior a ele.
test('reading suggestions only move forward in time', () => {
  for (const [kind, list] of [['marco', HistoriaData.milestoneEntries], ['periodo', HistoriaData.chapters]]) {
    const order = new Map(list.map((entry, index) => [entry.slug, index]));
    const years = list.map((entry) => Number(String(entry.year).match(/\d{4}/)[0]));
    assert.deepEqual(years, [...years].sort((a, b) => a - b), `${kind}: linha do tempo fora de ordem`);
    for (const page of pages.filter((item) => item.kind === kind)) {
      const html = files.get(pageFile(page));
      const pager = html.match(/<nav class="story-pager"[\s\S]*?<\/nav>/)[0];
      const related = kind === 'marco' ? html.match(/id="relacionadas"[\s\S]*?<\/section>/)?.[0] || '' : '';
      const targets = [...(pager + related).matchAll(/href="\/historia\/([^"]+)"/g)].map(([, slug]) => slug);
      const isLast = order.get(page.slug) === list.length - 1;
      assert.equal(targets.length > 0, !isLast, `${page.slug}: sugestões inesperadas`);
      targets.forEach((slug) => assert.ok(order.get(slug) > order.get(page.slug), `${page.slug} sugere ${slug}, que veio antes`));
      if (isLast) assert.match(pager, /href="\/resumo-diario"/);
    }
  }
});

test('historical figures live outside the timeline and the old address redirects', () => {
  const people = pages.filter((page) => page.kind === 'personalidade');
  assert.ok(people.some((page) => page.slug === 'dom-pedro-ii'));
  const hub = files.get(path.join(ROOT, 'public', 'personalidades-historicas.html'));
  people.forEach((page) => assert.ok(hub.includes(`href="${pagePath(page)}"`), `${page.slug} fora da página de personalidades`));
  // A página reúne só perfis próprios, sem fichas dos 12 eixos.
  assert.doesNotMatch(hub.match(/<main[\s\S]*<\/main>/)[0], /\/personalidades["#]|12 eixos/);
  // Blocos da página de história: links apontam para páginas que existem.
  const paths = new Set(pages.map(pagePath));
  const historia = fs.readFileSync(path.join(ROOT, 'public', 'historia.html'), 'utf8');
  for (const [, target] of historia.matchAll(/href="(\/(?:historia|personalidades-historicas)\/[^"#]+)/g)) assert.ok(paths.has(target), `historia.html aponta para ${target}`);
  assert.doesNotMatch(historia, /ser[ãa]o (apresentados|analisados)/);
  const vercel = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
  assert.ok(vercel.redirects.some((rule) => rule.source === '/historia/dom-pedro-ii-abolicao-e-queda-do-imperio' &&
    rule.destination === '/personalidades-historicas/dom-pedro-ii' && rule.permanent));
  assert.ok(vercel.rewrites.some((rule) => rule.source === '/personalidades-historicas/:slug' && rule.destination === '/perfis-historicos/:slug.html'));
});

test('book library references valid areas and history pages', () => {
  const ids = livros.map((book) => book.id);
  assert.equal(new Set(ids).size, ids.length, 'ids de livros repetidos');
  const areaIds = new Set(areas.map((area) => area.id));
  const slugs = new Set(pages.map((page) => page.slug));
  livros.forEach((book) => {
    assert.ok(areaIds.has(book.area), `${book.id}: área desconhecida ${book.area}`);
    assert.ok(['introdutorio', 'intermediario', 'avancado'].includes(book.dificuldade), `${book.id}: dificuldade inválida`);
    (book.historias || []).forEach((slug) => assert.ok(slugs.has(slug), `${book.id}: história desconhecida ${slug}`));
  });
});

test('markdown renderer handles boxes, figures and escapes HTML', () => {
  const { meta, body } = parseFrontmatter('---\ntitulo: Teste\nperiodo: colonial\n---\n\nTexto');
  assert.equal(meta.titulo, 'Teste');
  assert.equal(body.trim(), 'Texto');
  const { html } = renderMarkdown([
    '## Seção',
    '',
    'Um <script>alert(1)</script> texto com **negrito**.',
    '',
    ':::fato',
    'Fato documentado.',
    ':::',
    '',
    '![Legenda alt](https://example.com/a.jpg "Legenda | Crédito")'
  ].join('\n'));
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /<h2 id="secao">Seção<\/h2>/);
  assert.match(html, /<strong>negrito<\/strong>/);
  assert.match(html, /class="story-box story-box-fato"/);
  assert.match(html, /<figure class="story-figure"><img src="https:\/\/example.com\/a.jpg" alt="Legenda alt"/);
});

// Revisão de 02/01/2027: data de alteração por perfil, botão externo dos
// livros e nomes distintos para o cabeçalho e o menu lateral.
test('profiles report their own modification date in JSON-LD and the sitemap', () => {
  const sitemap = files.get(path.join(ROOT, 'public', 'sitemap-newsletter.xml'));
  for (const page of pages.filter((item) => item.kind === 'personalidade')) {
    const html = files.get(pageFile(page));
    const expected = page.updated || '2026-12-31';
    assert.match(html, new RegExp(`"dateModified":"${expected}"`), `${page.slug}: dateModified`);
    assert.match(sitemap, new RegExp(`${pagePath(page)}</loc>\\n    <lastmod>${expected}</lastmod>`), `${page.slug}: lastmod`);
  }
});

test('book buttons name where they lead and landmarks have distinct names', () => {
  for (const page of pages) {
    const html = files.get(pageFile(page));
    for (const [, href, label] of html.matchAll(/<a href="([^"]+)" target="_blank" rel="noopener noreferrer">(Open Library|Site oficial) </g)) {
      assert.equal(label === 'Open Library', new URL(href.replace(/&amp;/g, '&')).hostname === 'openlibrary.org', `${page.slug}: ${href} rotulado como ${label}`);
    }
    const names = [...html.matchAll(/<(?:nav|aside)[^>]*aria-label="([^"]+)"/g)].map(([, name]) => name);
    assert.equal(new Set(names).size, names.length, `${page.slug}: marcos de navegação com o mesmo nome`);
  }
});
