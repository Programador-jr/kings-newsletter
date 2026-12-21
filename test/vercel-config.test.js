const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');

// As fontes de dados públicos são brasileiras e o impostometro.com.br recusa
// conexões vindas de iad1 (EUA); a função roda em São Paulo.
test('public data function runs in São Paulo, next to its Brazilian sources', () => {
  const config = JSON.parse(fs.readFileSync('vercel.json', 'utf8'));
  assert.deepEqual(config.functions?.['api/public-data.js']?.regions, ['gru1']);
});

// O servidor local e a Vercel precisam aplicar a mesma política de cache.
test('static cache headers in vercel.json match lib/static-cache rules', () => {
  const { STATIC_CACHE_RULES } = require('../lib/static-cache');
  const config = JSON.parse(fs.readFileSync('vercel.json', 'utf8'));
  const fromVercel = (config.headers || [])
    .filter(({ headers }) => headers.some(header => header.key === 'Cache-Control'))
    .map(({ source, headers }) => ({
      source,
      cacheControl: headers.find(header => header.key === 'Cache-Control')?.value
    }));
  assert.deepEqual(
    fromVercel,
    STATIC_CACHE_RULES.map(({ source, cacheControl }) => ({ source, cacheControl }))
  );
});

test('vercel.json sets global security headers for static pages', () => {
  const config = JSON.parse(fs.readFileSync('vercel.json', 'utf8'));
  const globalRule = (config.headers || []).find(rule => rule.source === '/(.*)');
  assert.ok(globalRule, 'falta regra global de segurança em vercel.json');
  const keys = new Set(globalRule.headers.map(header => header.key));
  for (const key of ['X-Content-Type-Options', 'X-Frame-Options', 'Referrer-Policy', 'Strict-Transport-Security']) {
    assert.ok(keys.has(key), `falta header de segurança ${key}`);
  }
});

test('static cache rules leave HTML pages revalidating and cache shared assets', () => {
  const { staticCacheControl } = require('../lib/static-cache');
  assert.equal(staticCacheControl('/index.html'), null);
  assert.equal(staticCacheControl('/historia.html'), null);
  assert.match(staticCacheControl('/css/styles.css'), /max-age=300, stale-while-revalidate/);
  assert.match(staticCacheControl('/navigation.html'), /max-age=300/);
  assert.match(staticCacheControl('/data/political-catalog.json'), /max-age=3600/);
  assert.match(staticCacheControl('/fonts/inter-latin-400.woff2'), /immutable/);
});
test('legacy alias routes permanently redirect to canonical paths in vercel.json', () => {
  const config = JSON.parse(fs.readFileSync('vercel.json', 'utf8'));
  const expected = [
    ['/editions', '/edicoes'],
    ['/weekly', '/semanal'],
    ['/about', '/sobre'],
    ['/partido', '/partidos'],
    ['/como-funciona-estado', '/estado-brasileiro'],
    ['/impostos-gastos', '/gastometro'],
    ['/valores', '/catalogo-politico?catalogo=valores']
  ];
  for (const [source, destination] of expected) {
    assert.ok(config.redirects.some(rule =>
      rule.source === source &&
      rule.destination === destination &&
      rule.permanent === true
    ), `falta redirect 301 de ${source} para ${destination}`);
  }
});

test('legis assets and scripts proxy to kings-legis.shardweb.app', () => {
  const config = JSON.parse(fs.readFileSync('vercel.json', 'utf8'));
  const expected = [
    ['/assets/style.css', 'https://kings-legis.shardweb.app/assets/style.css'],
    ['/assets/ilhas/:path*', 'https://kings-legis.shardweb.app/assets/ilhas/:path*'],
    ['/scripts/:path*', 'https://kings-legis.shardweb.app/scripts/:path*'],
    ['/fotos/:path*', 'https://kings-legis.shardweb.app/fotos/:path*'],
    ['/fonts/atkinson-hyperlegible-next-:file', 'https://kings-legis.shardweb.app/fonts/atkinson-hyperlegible-next-:file'],
    ['/brand/:path*', 'https://kings-legis.shardweb.app/brand/:path*']
  ];
  for (const [source, destination] of expected) {
    assert.ok(config.rewrites.some(rule =>
      rule.source === source &&
      rule.destination === destination
    ), `falta rewrite de ${source} para ${destination}`);
  }
});

test('finance routes proxy to kings-finance-seven.vercel.app', () => {
  const config = JSON.parse(fs.readFileSync('vercel.json', 'utf8'));
  const expected = [
    ['/finance/', 'https://kings-finance-seven.vercel.app/finance'],
    ['/finance', 'https://kings-finance-seven.vercel.app/finance'],
    ['/finance/:path*', 'https://kings-finance-seven.vercel.app/finance/:path*']
  ];
  for (const [source, destination] of expected) {
    assert.ok(config.rewrites.some(rule =>
      rule.source === source &&
      rule.destination === destination
    ), `falta rewrite de ${source} para ${destination}`);
  }
});
