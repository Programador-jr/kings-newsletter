const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const { build, renderMarkdown, parseFrontmatter } = require('../scripts/build-historia');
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
  const expected = new Set(pages.map((page) => page.slug + '.html'));
  const orphans = fs.readdirSync(path.join(ROOT, 'public', 'historias')).filter((name) => !expected.has(name));
  assert.deepEqual(orphans, [], 'páginas órfãs em public/historias');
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
  const pageSlugs = new Set(pages.map((page) => page.slug));
  for (const page of pages) {
    const html = files.get(path.join(ROOT, 'public', 'historias', page.slug + '.html'));
    assert.match(html, new RegExp(`<link rel="canonical" href="https://kingsnewsletter.com/historia/${page.slug}">`));
    assert.match(html, /<meta name="description" content="[^"]{50,}">/);
    assert.match(html, /"@type":"Article"/);
    assert.equal((html.match(/<h1>/g) || []).length, 1, `${page.slug}: deve ter um único h1`);
    for (const [, target] of html.matchAll(/href="\/historia\/([^"#]+)"/g)) {
      assert.ok(pageSlugs.has(target), `${page.slug} aponta para /historia/${target}, que não existe`);
    }
  }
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
