'use strict';

/*
 * Pesquisa profunda (parte do banco): procura um termo nas notícias, nos
 * resumos diários enviados e nas edições semanais publicadas.
 *
 * O conteúdo fixo do site (páginas de estudo e catálogo) fica no índice
 * estático public/data/search-index.json, pesquisado no navegador.
 *
 * A busca ignora acentos e maiúsculas e exige todas as palavras do termo.
 * Cada resposta fica 2 horas na CDN, como o histórico de edições.
 */

const { connectDatabase } = require('../../db');
const News = require('../../news');
const DailyDigest = require('../../daily-digest');
const WeeklyEdition = require('../../weekly-edition');
const { setPublicCache } = require('../../public-cache');
const { editionKey } = require('../../digest-schedule');

const SEARCH_CDN_SECONDS = 7200;
const SEARCH_STALE_SECONDS = 86400;
const MIN_LENGTH = 2;
const MAX_LENGTH = 80;
const MAX_WORDS = 6;
const NEWS_LIMIT = 12;
const DIGEST_LIMIT = 6;
const WEEKLY_LIMIT = 6;
const SNIPPET_RADIUS = 90;

const ACCENTS = {
  a: 'aáàâãäå', e: 'eéèêë', i: 'iíìîï', o: 'oóòôõö', u: 'uúùûü', c: 'cç', n: 'nñ'
};

const strip = value => String(value || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const escapeRegex = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// "acao" vira um padrão que também encontra "ação".
const wordPattern = word => [...strip(word)].map(char => {
  const variants = ACCENTS[char];
  return variants ? `[${variants}${variants.toUpperCase()}]` : escapeRegex(char);
}).join('');

const parseQuery = raw => {
  const query = typeof raw === 'string' ? raw.replace(/\s+/g, ' ').trim() : '';
  if (query.length < MIN_LENGTH || query.length > MAX_LENGTH) return null;
  const words = [...new Set(query.split(' ').filter(word => strip(word).length >= MIN_LENGTH))].slice(0, MAX_WORDS);
  if (!words.length) return null;
  return { query, words, patterns: words.map(word => new RegExp(wordPattern(word), 'i')) };
};

// Todas as palavras precisam aparecer em pelo menos um dos campos.
const allWordsIn = (fields, patterns) => ({
  $and: patterns.map(pattern => ({ $or: fields.map(field => ({ [field]: pattern })) }))
});

const text = value => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '');

// Trecho em volta da primeira ocorrência, para o leitor ver o contexto.
const snippetOf = (values, patterns) => {
  for (const value of values.map(text).filter(Boolean)) {
    const match = patterns.map(pattern => value.match(pattern)).find(Boolean);
    if (!match) continue;
    const start = Math.max(0, match.index - SNIPPET_RADIUS);
    const end = Math.min(value.length, match.index + match[0].length + SNIPPET_RADIUS);
    return `${start > 0 ? '…' : ''}${value.slice(start, end).trim()}${end < value.length ? '…' : ''}`;
  }
  return text(values.find(Boolean)).slice(0, SNIPPET_RADIUS * 2);
};

const matchesAll = (values, patterns) => {
  const joined = values.map(text).join(' ');
  return patterns.every(pattern => pattern.test(joined));
};

const dayFirstToKey = value => {
  const match = String(value || '').match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  return match ? `${match[3]}-${match[2]}-${match[1]}` : '';
};

const searchNews = async patterns => {
  const rows = await News.find(allWordsIn(['title', 'summary', 'context', 'category'], patterns))
    .select('title summary context category editionDate')
    .sort({ _id: -1 })
    .limit(NEWS_LIMIT * 3)
    .lean();
  // Mais recentes primeiro, pela data da edição.
  return rows
    .sort((first, second) => dayFirstToKey(second.editionDate).localeCompare(dayFirstToKey(first.editionDate)))
    .slice(0, NEWS_LIMIT)
    .map(row => ({
      title: text(row.title),
      category: text(row.category),
      date: row.editionDate,
      snippet: snippetOf([row.summary, row.context, row.title], patterns),
      url: `/edicoes?date=${encodeURIComponent(row.editionDate).replace(/%2F/gi, '/')}`
    }));
};

const searchDigests = async patterns => {
  const fields = ['headline', 'subject', 'preheader', 'stories.title', 'stories.summary', 'stories.context'];
  const rows = await DailyDigest.find({ status: 'sent', ...allWordsIn(fields, patterns) })
    .select('editionDate headline subject preheader stories.title stories.summary stories.context')
    .sort({ editionDate: -1 })
    .limit(DIGEST_LIMIT * 2)
    .lean();
  return rows.map(row => {
    const date = editionKey(row.editionDate);
    const stories = Array.isArray(row.stories) ? row.stories : [];
    // Leva à notícia do resumo onde o termo aparece, quando há uma.
    const position = stories.findIndex(story => matchesAll([story.title, story.summary, story.context], patterns));
    const story = stories[position];
    return {
      title: text(row.headline) || text(row.subject),
      date,
      section: story ? text(story.title) : '',
      snippet: story
        ? snippetOf([story.summary, story.context, story.title], patterns)
        : snippetOf([row.preheader, ...stories.map(item => item.title)], patterns),
      url: `/resumo-diario?data=${encodeURIComponent(date)}${position >= 0 ? `#noticia-${position + 1}` : ''}`
    };
  }).sort((first, second) => second.date.localeCompare(first.date)).slice(0, DIGEST_LIMIT);
};

const searchWeekly = async patterns => {
  const fields = ['title', 'subtitle', 'intro', 'analysis', 'sections.title', 'sections.intro', 'sections.stories.title', 'sections.stories.summary', 'sections.stories.context'];
  const rows = await WeeklyEdition.find({ status: 'published', ...allWordsIn(fields, patterns) })
    .select('slug title subtitle intro analysis weekStart sections')
    .sort({ weekStart: -1 })
    .limit(WEEKLY_LIMIT)
    .lean();
  return rows.map(row => {
    const stories = (row.sections || []).flatMap(section => section.stories || []);
    const position = stories.findIndex(story => matchesAll([story.title, story.summary, story.context], patterns));
    const story = stories[position];
    return {
      title: text(row.title),
      date: row.weekStart instanceof Date ? row.weekStart.toISOString().slice(0, 10) : '',
      section: story ? text(story.title) : '',
      snippet: story
        ? snippetOf([story.summary, story.context, story.title], patterns)
        : snippetOf([row.intro, row.analysis, row.subtitle], patterns),
      url: `/semanal?slug=${encodeURIComponent(row.slug)}${position >= 0 ? `#materia-${position + 1}` : ''}`
    };
  });
};

module.exports = async function searchHandler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Método não permitido.' });
  }
  const parsed = parseQuery(req.query?.q);
  if (!parsed) return res.status(400).json({ error: `Digite de ${MIN_LENGTH} a ${MAX_LENGTH} caracteres.` });

  try {
    await connectDatabase();
    const [news, digests, weekly] = await Promise.all([
      searchNews(parsed.patterns),
      searchDigests(parsed.patterns),
      searchWeekly(parsed.patterns)
    ]);
    setPublicCache(res, SEARCH_CDN_SECONDS, SEARCH_STALE_SECONDS);
    return res.status(200).json({ query: parsed.query, news, digests, weekly });
  } catch (error) {
    console.error(JSON.stringify({ event: 'search.failed', name: error?.name }));
    return res.status(500).json({ error: 'Não foi possível pesquisar agora.' });
  }
};

module.exports.parseQuery = parseQuery;
module.exports.snippetOf = snippetOf;
