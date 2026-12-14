const { connectDatabase } = require('../../db');
const DailyDigest = require('../../daily-digest');
const WeeklyEdition = require('../../weekly-edition');
const { editionKey } = require('../../digest-schedule');

/* Feed RSS 2.0 das edições publicadas (O Dia em Perspectiva e A Semana em Foco).
   Servido em /rss.xml para leitores de feed, agregadores, Google News e Discover. */

const SITE = 'https://kingsnewsletter.com';
const SITE_NAME = "King's Newsletter";
const FEED_URL = `${SITE}/rss.xml`;
const CACHE = 'public, max-age=0, s-maxage=1800, stale-while-revalidate=86400';

const text = value => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '');

const xml = value => String(value || '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&apos;');

const firstLine = value => String(value || '').split(/\r?\n/).map(line => line.trim()).find(Boolean) || '';

const toDate = value => {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

function renderRss(items, buildDate = new Date()) {
  const sorted = [...items].sort((a, b) => (b.pubDate?.getTime() || 0) - (a.pubDate?.getTime() || 0)).slice(0, 30);
  const lastBuild = (sorted[0]?.pubDate || buildDate).toUTCString();
  const entries = sorted.map(item => {
    const categories = (item.categories || [])
      .map(cat => text(cat))
      .filter(Boolean)
      .slice(0, 5)
      .map(cat => `      <category>${xml(cat)}</category>`)
      .join('\n');
    const pubDate = item.pubDate ? `\n      <pubDate>${item.pubDate.toUTCString()}</pubDate>` : '';
    return [
      '    <item>',
      `      <title>${xml(item.title)}</title>`,
      `      <link>${xml(item.link)}</link>`,
      `      <guid isPermaLink="true">${xml(item.link)}</guid>${pubDate}`,
      `      <description>${xml(item.description)}</description>`,
      categories,
      '    </item>'
    ].filter(Boolean).join('\n');
  }).join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${xml(SITE_NAME)}</title>
    <link>${SITE}/</link>
    <description>${xml('Notícias do Brasil e do mundo com contexto e fontes: política, economia, tecnologia, Congresso e geopolítica.')}</description>
    <language>pt-BR</language>
    <lastBuildDate>${lastBuild}</lastBuildDate>
    <atom:link href="${FEED_URL}" rel="self" type="application/rss+xml" />
${entries}
  </channel>
</rss>
`;
}

async function collectItems() {
  const [digests, weeklies] = await Promise.all([
    DailyDigest.find({ status: 'sent' })
      .select('editionDate headline subject preheader sentAt stories.summary stories.category')
      .sort({ sentAt: -1 })
      .limit(25)
      .lean(),
    WeeklyEdition.find({ status: 'published' })
      .select('slug title subtitle intro publishedAt weekEnd sections.title')
      .sort({ publishedAt: -1 })
      .limit(10)
      .lean()
  ]);

  const items = [];
  const seenDaily = new Set();

  for (const digest of digests) {
    const key = editionKey(digest.editionDate);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key) || seenDaily.has(key)) continue;
    seenDaily.add(key);
    const title = text(digest.headline) || text(digest.subject) || `O Dia em Perspectiva (${key})`;
    const description = text(digest.preheader) || firstLine(digest.stories?.[0]?.summary) || title;
    const categories = ['O Dia em Perspectiva', ...new Set((digest.stories || []).map(s => text(s.category)).filter(Boolean))];
    items.push({
      title,
      link: `${SITE}/resumo-diario?data=${key}`,
      description,
      pubDate: toDate(digest.sentAt) || toDate(`${key}T12:00:00.000Z`),
      categories
    });
  }

  for (const edition of weeklies) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(edition.slug || '')) continue;
    const title = text(edition.title) || 'A Semana em Foco';
    const description = firstLine(edition.intro) || text(edition.subtitle) || title;
    const categories = ['A Semana em Foco', ...(edition.sections || []).map(s => text(s.title)).filter(Boolean)];
    items.push({
      title,
      link: `${SITE}/semanal?slug=${edition.slug}`,
      description,
      pubDate: toDate(edition.publishedAt) || toDate(edition.weekEnd),
      categories
    });
  }

  return items;
}

module.exports = async function rssFeed(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    return res.status(405).end();
  }
  try {
    await connectDatabase();
    const body = renderRss(await collectItems());
    res.setHeader('Content-Type', 'application/rss+xml; charset=utf-8');
    res.setHeader('Cache-Control', CACHE);
    return res.status(200).send(body);
  } catch (error) {
    console.error(JSON.stringify({ event: 'rss.feed.failed', name: error?.name || 'Error' }));
    res.setHeader('Cache-Control', 'no-store');
    return res.status(503).end();
  }
};

module.exports.renderRss = renderRss;
