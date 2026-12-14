const handlers = {
  'admin/dashboard': require('../lib/api-handlers/admin/dashboard'),
  'admin/dispatch': require('../lib/api-handlers/admin/dispatch'),
  'admin/test-email': require('../lib/api-handlers/admin/test-email'),
  'admin/login': require('../lib/api-handlers/admin/login'),
  'admin/logout': require('../lib/api-handlers/admin/logout'),
  'admin/schedule': require('../lib/api-handlers/admin/schedule'),
  'admin/updates': require('../lib/api-handlers/admin/updates'),
  'admin/digests': require('../lib/api-handlers/admin/digests'),
  'admin/email-banner': require('../lib/api-handlers/admin/email-banner'),
  'admin/editorial': require('../lib/api-handlers/admin/editorial'),
  'sitemap/editions': require('../lib/api-handlers/public-data/sitemap-editions'),
  'rss/feed': require('../lib/api-handlers/public-data/rss-feed'),
  'page/news': require('../lib/api-handlers/public-data/edition-page').news,
  'page/daily': require('../lib/api-handlers/public-data/edition-page').daily,
  'page/weekly': require('../lib/api-handlers/public-data/edition-page').weekly,
  'worker/config': require('../lib/api-handlers/worker/config'),
  'worker/heartbeat': require('../lib/api-handlers/worker/heartbeat'),
  'updates/active': require('../lib/api-handlers/updates/active'),
  'share-image': require('../lib/api-handlers/public-data/share-image'),
  search: require('../lib/api-handlers/public-data/search')
};

module.exports = function controlHandler(req, res) {
  const route = req.query?.route;
  const handler = typeof route === 'string' ? handlers[route] : null;
  if (!handler) return res.status(404).json({ error: 'Rota não encontrada.' });
  return handler(req, res);
};
