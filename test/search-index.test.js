const assert = require('node:assert/strict');
const { test } = require('node:test');
const { execFileSync } = require('node:child_process');
const index = require('../public/data/search-index.json');

// O índice é gerado a partir das páginas e do catálogo; se ficar velho, a pesquisa mente.
test('o índice da pesquisa está em dia com as páginas e o catálogo', () => {
  assert.doesNotThrow(() => execFileSync(process.execPath, ['scripts/build-search-index.js', '--check'], { stdio: 'pipe' }),
    'Rode npm run search:index e faça commit de public/data/search-index.json.');
});

test('o índice divide as páginas por seção e inclui o catálogo político', () => {
  const separation = index.entries.find(entry => entry.u === '/tres-poderes#separacao');
  assert.ok(separation, 'a seção sobre separação dos poderes precisa ter âncora própria');
  assert.equal(separation.p, 'Três Poderes');
  assert.match(separation.x, /freios|competências/);
  assert.ok(index.entries.some(entry => entry.k === 'catalog' && entry.u === '/personalidades#karl-marx'));
  // Páginas montadas pelo banco ficam de fora: o conteúdo delas vem de /api/search.
  assert.ok(!index.entries.some(entry => ['/', '/edicoes', '/semanal', '/editions', '/weekly', '/resumo-diario'].includes(entry.u.split('#')[0])));
});
