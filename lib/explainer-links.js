// Liga matérias do resumo aos explicadores do King's Economy (/economy/explica/<slug>).
// A newsletter conta o que aconteceu; o explicador mostra o mecanismo por trás.
//
// A busca olha só categoria, título e resumo (não o contexto, que costuma citar outros
// temas de passagem) e devolve o primeiro explicador da lista que combinar.
// Ao criar um explicador novo no kings-economy (src/data/explainers.ts), acrescente-o aqui.

const EXPLAINERS = [
  {
    slug: 'selic',
    title: 'Selic: como os juros controlam a inflação',
    match: /\bselic\b|\bcopom\b|taxa b[aá]sica de juros|juros b[aá]sicos/i
  },
  {
    slug: 'inflacao-pessoal',
    title: 'Por que a sua inflação é diferente do IPCA',
    match: /\bipca\b|\binfla[cç][aã]o\b|custo de vida/i
  },
  {
    slug: 'dolar',
    title: 'Por que o dólar afeta até o pãozinho',
    match: /\bd[oó]lar\b|\bc[aâ]mbio\b|\bptax\b/i
  },
  {
    slug: 'pib',
    title: 'PIB: o que mede e o que não mede',
    match: /\bpib\b|produto interno bruto|recess[aã]o t[eé]cnica/i
  },
  {
    slug: 'desemprego',
    title: 'Desemprego: quem conta e por que a taxa engana',
    match: /\bdesemprego\b|\bdesocupa[cç][aã]o\b|\bpnad\b|taxa de desocupa/i
  },
  {
    slug: 'impostos',
    title: 'Onde você realmente paga imposto',
    match: /reforma tribut[aá]ria|\bimpostos?\b|\bicms\b|\bcbs\b|\bibs\b|\bcarga tribut[aá]ria\b/i
  }
];

const EXPLAINER_PATH = '/economy/explica/';

function explainerFor(story) {
  if (!story) return null;
  const haystack = [story.category, story.title, story.summary]
    .map(value => (typeof value === 'string' ? value : ''))
    .join(' \n ');
  const found = EXPLAINERS.find(entry => entry.match.test(haystack));
  return found ? { slug: found.slug, title: found.title } : null;
}

// Caminho relativo do site; o e-mail soma a origem (APP_URL).
function explainerPath(slug) {
  return EXPLAINER_PATH + encodeURIComponent(slug);
}

module.exports = { explainerFor, explainerPath, EXPLAINERS };
