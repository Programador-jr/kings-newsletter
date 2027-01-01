#!/usr/bin/env node
'use strict';

/*
 * Gera public/data/search-index.json, o índice da pesquisa profunda do Explorar.
 *
 * Reúne o conteúdo fixo do site:
 * - cada página da navegação, dividida pelas seções com âncora (h2/h3/section
 *   com id), para que um termo leve direto ao trecho onde aparece;
 * - os perfis do catálogo político (ideologias, personalidades, países,
 *   regimes e partidos), que abrem pelo #id na página do catálogo.
 *
 * Notícias, resumos diários e semanais vêm do banco, pela rota /api/search.
 *
 * Rode `npm run search:index` depois de mudar o texto de uma página ou o
 * catálogo. O teste test/search-index.test.js falha se o índice ficar velho.
 */

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const PUBLIC = path.join(ROOT, 'public');
const OUTPUT = path.join(PUBLIC, 'data', 'search-index.json');
const MAX_TEXT = 1600;
const MIN_TEXT = 40;

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…', laquo: '«', raquo: '»', ordm: 'º', ordf: 'ª', middot: '·' };
const decode = value => value
  .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
  .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(Number.parseInt(code, 16)))
  .replace(/&([a-z]+);/gi, (match, name) => ENTITIES[name.toLowerCase()] ?? match);
const clean = value => decode(String(value || '').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
const clip = (value, max = MAX_TEXT) => (value.length > max ? `${value.slice(0, max - 1).trimEnd()}…` : value);

// Páginas: as mesmas da navegação, com o grupo como rótulo da seção do site.
const navigation = fs.readFileSync(path.join(PUBLIC, 'navigation.html'), 'utf8');
const sidebar = navigation.slice(navigation.indexOf('site-sidebar-nav'), navigation.indexOf('site-sidebar-preferences'));
const pages = [];
for (const group of sidebar.split('site-sidebar-group').slice(1)) {
  const label = clean(group.match(/site-sidebar-label">([^<]+)</)?.[1] || '');
  for (const match of group.matchAll(/<a href="([^"]+)"[^>]*><i class="([^"]+)"[^>]*><\/i><span>([^<]+)<\/span><\/a>/g)) {
    pages.push({ href: match[1], icon: match[2], title: clean(match[3]), group: label });
  }
}

const vercel = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
const fileFor = href => {
  if (href === '/') return path.join(PUBLIC, 'index.html');
  const rewrite = (vercel.rewrites || []).find(rule => rule.source === href && !rule.has && /\.html$/.test(rule.destination));
  return path.join(PUBLIC, rewrite ? rewrite.destination : `${href}.html`);
};

const mainContent = html => {
  const start = html.search(/<main[\s>]/i);
  const end = html.search(/<\/main>/i);
  const main = start >= 0 && end > start ? html.slice(start, end) : html;
  return main
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<template[\s\S]*?<\/template>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ');
};

const ANCHOR = /<(h2|h3|section|article)\b[^>]*\bid="([^"]+)"[^>]*>/gi;
// Páginas montadas a partir do banco: o conteúdo delas entra pela rota /api/search.
const DYNAMIC_PAGES = new Set(['/', '/edicoes', '/semanal', '/editions', '/weekly', '/resumo-diario']);
const pageEntries = [];
for (const page of pages) {
  if (DYNAMIC_PAGES.has(page.href)) continue;
  const file = fileFor(page.href);
  if (!fs.existsSync(file)) continue;
  const html = mainContent(fs.readFileSync(file, 'utf8'));
  const anchors = [...html.matchAll(ANCHOR)].map(match => ({ index: match.index, tag: match[1].toLowerCase(), id: match[2], open: match[0] }));
  const cuts = [{ index: 0, id: '', heading: '' }, ...anchors.map(anchor => {
    const inner = html.slice(anchor.index, anchor.index + 4000).match(/<h[1-4][^>]*>([\s\S]*?)<\/h[1-4]>/i);
    const heading = anchor.tag === 'h2' || anchor.tag === 'h3'
      ? clean(html.slice(anchor.index, html.indexOf(`</${anchor.tag}>`, anchor.index)))
      : (inner ? clean(inner[1]) : '');
    return { index: anchor.index, id: anchor.id, heading };
  })];
  // Trechos sem texto próprio (uma seção que só abre outra) se juntam ao seguinte.
  let pending = null;
  cuts.forEach((cut, position) => {
    const next = cuts[position + 1]?.index ?? html.length;
    const text = clean(html.slice(cut.index, next));
    const current = pending
      ? { ...pending, text: `${pending.text} ${text}`.trim() }
      : { id: cut.id, heading: cut.heading, text };
    if (current.text.length < MIN_TEXT && position < cuts.length - 1) {
      pending = current.id ? current : { ...current, id: cut.id, heading: cut.heading || current.heading };
      return;
    }
    pending = null;
    if (current.text.length < MIN_TEXT) return;
    pageEntries.push({
      k: 'page',
      p: page.title,
      g: page.group,
      i: page.icon,
      s: current.heading && current.heading !== page.title ? current.heading : '',
      u: current.id ? `${page.href}#${current.id}` : page.href,
      x: clip(current.text)
    });
  });
}

// Páginas de história e de personalidades históricas, geradas por scripts/build-historia.js:
// uma entrada por página, com título e resumo.
const generatedEntries = (folder, base, group, icon) => {
  const directory = path.join(PUBLIC, folder);
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory).filter(name => name.endsWith('.html')).sort().map(name => {
    const html = fs.readFileSync(path.join(directory, name), 'utf8');
    const heading = html.match(/<h1>([\s\S]*?)<\/h1>/);
    const lead = html.match(/<p class="story-lead">([\s\S]*?)<\/p>/);
    return {
      k: 'page',
      p: clean(heading ? heading[1] : name),
      g: group,
      i: icon,
      s: '',
      u: base + '/' + name.replace(/\.html$/, ''),
      x: clip(clean(lead ? lead[1] : ''))
    };
  });
};
const historiaEntries = [
  ...generatedEntries('historias', '/historia', 'História do Brasil', 'fas fa-landmark'),
  ...generatedEntries('perfis-historicos', '/personalidades-historicas', 'Personalidades históricas', 'fas fa-feather-pointed')
];

// Catálogo político: cada perfil abre pelo #id na página do catálogo.
const core = JSON.parse(fs.readFileSync(path.join(PUBLIC, 'data', 'catalog', 'core.json'), 'utf8'));
const CATALOGS = [
  { key: 'ideologies', page: '/catalogo-politico', label: 'Ideologia', icon: 'fas fa-table-cells-large', text: item => [item.ideia, item.categoria, item.periodo] },
  { key: 'figures', page: '/personalidades', label: 'Personalidade', icon: 'fas fa-users', text: item => [item.papel, item.areaLabel, item.pais, item.periodo] },
  { key: 'countries', page: '/paises', label: 'País', icon: 'fas fa-earth-americas', text: item => [item.categoria, item.regiao, item.periodo] },
  { key: 'regimes', page: '/paises', label: 'Regime', icon: 'fas fa-earth-americas', text: item => [item.categoria, item.regiao, item.periodo] },
  { key: 'parties', page: '/partidos', label: 'Partido', icon: 'fas fa-flag', text: item => [item.sigla, item.orientacao, item.regiao, item.periodo] }
];
const catalogEntries = CATALOGS.flatMap(catalog => (core.profiles?.[catalog.key] || []).map(item => ({
  k: 'catalog',
  p: clean(item.nome),
  g: catalog.label,
  i: catalog.icon,
  s: '',
  u: `${catalog.page}#${encodeURIComponent(item.id)}`,
  x: clip(catalog.text(item).map(clean).filter(Boolean).join(' · '), 280)
})));

const index = {
  version: 1,
  entries: [...pageEntries, ...historiaEntries, ...catalogEntries]
};

const output = `${JSON.stringify(index)}\n`;
if (process.argv.includes('--check')) {
  const current = fs.existsSync(OUTPUT) ? fs.readFileSync(OUTPUT, 'utf8') : '';
  if (current !== output) {
    console.error('public/data/search-index.json está desatualizado. Rode: npm run search:index');
    process.exit(1);
  }
  process.exit(0);
}
fs.writeFileSync(OUTPUT, output);
console.log(`Índice da pesquisa: ${pageEntries.length} trechos de páginas e ${catalogEntries.length} perfis do catálogo (${Math.round(output.length / 1024)} KB).`);

module.exports = { build: () => output };
