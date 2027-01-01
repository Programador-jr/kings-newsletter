require('dotenv').config();

const express = require('express');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { validateRuntimeEnvironment } = require('./lib/config');
const { securityHeaders } = require('./lib/security-headers');
const { errorHandler } = require('./lib/error-handler');
const { staticCacheHeaders } = require('./lib/static-cache');
const { createMediaProxy } = require('./lib/media-proxy');

const { warnings } = validateRuntimeEnvironment();
warnings.forEach(message => console.warn(`[config] ${message}`));

const app = express();
const PORT = process.env.PORT || 3000;
// Sem HOST o Node escuta em todas as interfaces (IPv4 e IPv6), o que já atende
// a rede local. Defina HOST=0.0.0.0 para restringir a IPv4.
const HOST = process.env.HOST || null;

function localIpv4Addresses() {
  return Object.values(os.networkInterfaces())
    .flat()
    .filter(iface => iface && !iface.internal && iface.family === 'IPv4')
    .map(iface => iface.address);
}


app.disable('x-powered-by');
app.use(securityHeaders);
// Banner uploads arrive as base64 JSON (up to 2 MB of image); parse them
// before the global 100 kB limit applies.
app.use('/api/admin/email-banner', express.json({ limit: '3mb' }));
// Uma edição semanal inteira (texto de todas as matérias) passa de 100 kB.
app.use('/api/admin/editorial', express.json({ limit: '1mb' }));
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));

app.get('/media/*path', createMediaProxy());
const publicRoot = path.join(__dirname, 'public');
const dataRoot = path.join(__dirname, 'data');
app.use(express.static(publicRoot, { setHeaders: staticCacheHeaders()(publicRoot) }));
app.use('/data', express.static(dataRoot, { dotfiles: 'deny', index: false, setHeaders: staticCacheHeaders('/data')(dataRoot) }));

app.get('/api/news', require('./api/news'));
app.get('/api/weekly-editions', require('./api/weekly-editions'));
app.get('/api/daily-digests', require('./api/daily-digests'));
app.post('/api/news', require('./api/news'));
app.post('/api/subscribe', require('./api/subscribe'));
app.get('/api/confirm', require('./api/confirm'));
app.get('/api/unsubscribe', require('./api/unsubscribe'));
app.post('/api/unsubscribe', require('./api/unsubscribe'));
app.post('/api/notify-news', require('./api/notify-news'));
app.post('/api/admin/login', require('./lib/api-handlers/admin/login'));
app.post('/api/admin/logout', require('./lib/api-handlers/admin/logout'));
app.get('/api/admin/dashboard', require('./lib/api-handlers/admin/dashboard'));
app.post('/api/admin/dispatch', require('./lib/api-handlers/admin/dispatch'));
app.post('/api/admin/test-email', require('./lib/api-handlers/admin/test-email'));
app.get('/api/admin/schedule', require('./lib/api-handlers/admin/schedule'));
app.put('/api/admin/schedule', require('./lib/api-handlers/admin/schedule'));
app.all('/api/admin/updates', require('./lib/api-handlers/admin/updates'));
app.all('/api/admin/digests', require('./lib/api-handlers/admin/digests'));
app.all('/api/admin/email-banner', require('./lib/api-handlers/admin/email-banner'));
app.all('/api/admin/editorial', require('./lib/api-handlers/admin/editorial'));
app.get('/api/updates/active', require('./lib/api-handlers/updates/active'));
app.get('/api/share-image', require('./lib/api-handlers/public-data/share-image'));
app.get('/api/worker/config', require('./lib/api-handlers/worker/config'));
app.post('/api/worker/heartbeat', require('./lib/api-handlers/worker/heartbeat'));
app.get('/api/camara-deputados', require('./lib/api-handlers/public-data/camara-deputados'));
app.get('/api/camara-despesas', require('./lib/api-handlers/public-data/camara-despesas'));
app.get('/api/camara-ceap', require('./lib/api-handlers/public-data/camara-ceap'));
app.get('/api/transferegov-emendas', require('./lib/api-handlers/public-data/transferegov-emendas'));
app.get('/api/impostometro', require('./lib/api-handlers/public-data/impostometro'));
app.get('/api/gastometro', require('./lib/api-handlers/public-data/gastometro'));
app.get('/api/search', require('./lib/api-handlers/public-data/search'));
app.get('/sitemap-edicoes.xml', require('./lib/api-handlers/public-data/sitemap-editions'));
app.get('/rss.xml', require('./lib/api-handlers/public-data/rss-feed'));

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/index.html'));
});

const redirect301 = target => (req, res) => {
  const queryIndex = req.originalUrl.indexOf('?');
  const query = queryIndex >= 0 ? req.originalUrl.slice(queryIndex) : '';
  res.redirect(301, target + query);
};

// Com ?date, ?slug ou ?data a página sai com as metas da edição (prévia de links).
const editionPage = require('./lib/api-handlers/public-data/edition-page');
app.get('/edicoes', editionPage.news);
app.get('/semanal', editionPage.weekly);
app.get('/resumo-diario', editionPage.daily);
app.get('/editions', redirect301('/edicoes'));
app.get('/weekly', redirect301('/semanal'));

app.get('/historia', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/historia.html'));
});

app.get('/personalidades-historicas', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/personalidades-historicas.html'));
});

// O artigo sobre Dom Pedro II saiu da linha do tempo para as personalidades históricas.
app.get('/historia/dom-pedro-ii-abolicao-e-queda-do-imperio', redirect301('/personalidades-historicas/dom-pedro-ii'));

// Páginas da linha do tempo e das personalidades, geradas por scripts/build-historia.js.
const generatedPage = folder => (req, res, next) => {
  if (!/^[a-z0-9-]+$/.test(req.params.slug)) return next();
  const file = path.join(__dirname, 'public', folder, req.params.slug + '.html');
  if (!fs.existsSync(file)) return next();
  res.sendFile(file);
};
app.get('/historia/:slug', generatedPage('historias'));
app.get('/personalidades-historicas/:slug', generatedPage('perfis-historicos'));

app.get('/presidentes', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/presidentes.html'));
});

app.get('/ideologias', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/ideologias.html'));
});

app.get('/personalidades', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/personalidades.html'));
});
app.get('/paises', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/paises.html'));
});

app.get('/partidos', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/partidos.html'));
});

app.get('/livros', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/livros.html'));
});

app.get('/teste-politico', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/teste-politico.html'));
});

// O exemplo usa a mesma página; ideology-quiz.js reconhece o endereço e mostra um perfil fictício.
app.get(['/resultado-politico', '/resultado-exemplo'], (req, res) => {
  res.sendFile(path.join(__dirname, 'public/results-12axes.html'));
});

// Personalidades, países e partidos têm páginas próprias; links antigos do catálogo são redirecionados.
const DEDICATED_CATALOG_PAGES = new Set(['personalidades', 'paises', 'partidos']);

app.get('/catalogo-politico', (req, res) => {
  const legacyTab = typeof req.query.catalogo === 'string' ? req.query.catalogo : '';
  if (DEDICATED_CATALOG_PAGES.has(legacyTab)) return res.redirect(301, `/${legacyTab}`);
  res.sendFile(path.join(__dirname, 'public/catalogo-politico.html'));
});

app.get('/comparar', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/comparar.html'));
});

app.get('/valores', (req, res) => {
  res.redirect(301, '/catalogo-politico?catalogo=valores');
});

app.get('/politica', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/politica.html'));
});

app.get('/economia', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/economia.html'));
});

app.get('/fascismo-nazismo', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/fascismo-nazismo.html'));
});

app.get('/politicas-publicas', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/politicas-publicas.html'));
});

app.get('/tres-poderes', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/tres-poderes.html'));
});

app.get('/cargos-publicos', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/cargos-publicos.html'));
});

app.get('/arrecadacao', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/arrecadacao.html'));
});

app.get('/gastos-publicos', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/gastos-publicos.html'));
});

app.get('/impostometro', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/impostometro.html'));
});

app.get('/gastometro', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/gastometro.html'));
});

// A antiga página combinada virou duas: Impostômetro e Gastômetro.
app.get('/impostos-gastos', (req, res) => {
  res.redirect(301, '/gastometro');
});

app.get('/gastos-parlamentares', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/gastos-parlamentares.html'));
});

app.get('/estado-brasileiro', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/estado-brasileiro.html'));
});

app.get('/como-funciona-estado', (req, res) => {
  res.redirect(301, '/estado-brasileiro');
});

app.get('/como-fiscalizar', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/como-fiscalizar.html'));
});

app.get('/sobre', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/about.html'));
});

app.get('/about', redirect301('/sobre'));

app.get('/privacidade', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/privacidade.html'));
});

app.get('/termos', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/termos.html'));
});

app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/admin.html'));
});

app.use((req, res) => {
  res.status(404).sendFile(path.join(__dirname, 'public/404.html'));
});

app.use(errorHandler);

const server = HOST ? app.listen(PORT, HOST) : app.listen(PORT);

server.on('listening', () => {
  const { address, port } = server.address();
  const family = address === '::' || address === '0.0.0.0' ? 'todas as interfaces' : address;
  console.log(`Servidor rodando em http://localhost:${port} (${family})`);

  const lanAddresses = localIpv4Addresses();
  if (lanAddresses.length) {
    console.log(`Na rede local: ${lanAddresses.map(ip => `http://${ip}:${port}`).join(' | ')}`);
  } else {
    console.log('Nenhum endereço IPv4 de rede local encontrado.');
  }
});
