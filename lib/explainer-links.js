// Liga matérias do resumo aos explicadores do King's Economy (/economy/explica/<slug>)
// e do King's Sports (/sports/explica/<slug>).
// A newsletter conta o que aconteceu; o explicador mostra o mecanismo por trás.
//
// A busca olha só categoria, título e resumo (não o contexto, que costuma citar outros
// temas de passagem) e devolve o primeiro explicador da lista que combinar.
// Os do Sports só valem para matérias da categoria Esportes: "impedimento" ou "suspensão"
// numa matéria de política não têm nada a ver com futebol.
// Ao criar um explicador novo no kings-economy (src/data/explainers.ts) ou no
// kings-sports (lib/explainers.ts), acrescente-o aqui.

const ECONOMY = '/economy/explica/';
const SPORTS = '/sports/explica/';
const SPORTS_CATEGORY = /^esportes?$/i;

// Mais específicos primeiro: uma matéria sobre pênaltis na Libertadores leva ao de pênaltis.
const SPORTS_EXPLAINERS = [
  { slug: 'saf', title: 'SAF: o que muda quando um clube vira empresa', match: /\bSAF\b|sociedade an[oô]nima do futebol/ },
  { slug: 'var', title: 'VAR: quando o vídeo pode mudar a decisão do árbitro', match: /\bVAR\b|[aá]rbitro de v[ií]deo/ },
  { slug: 'impedimento', title: 'Impedimento: a regra explicada', match: /\bimpedid[oa]s?\b|\bimpedimento\b/i },
  { slug: 'mata-mata-e-penaltis', title: 'Mata-mata, agregado e pênaltis', match: /p[eê]naltis|\bagregado\b|morte s[uú]bita/i },
  { slug: 'cartoes-e-suspensao', title: 'Cartões e suspensão: por que o jogador fica fora', match: /cart[aã]o vermelho|\bexpuls[aoã]|\bsuspens[aoã]|\bSTJD\b|\bpendurado/i },
  { slug: 'libertadores', title: 'Libertadores: das preliminares à final', match: /\blibertadores\b/i },
  { slug: 'champions-league', title: 'Champions League: o formato de liga única', match: /\bchampions\b/i },
  { slug: 'copa-do-mundo-48', title: 'Copa do Mundo com 48 seleções', match: /copa do mundo/i },
  { slug: 'formula-1-pontos', title: 'Fórmula 1: o fim de semana e a pontuação', match: /f[oó]rmula 1|\bF1\b|grande pr[eê]mio/i },
  { slug: 'nba-temporada', title: 'NBA: da temporada regular ao título', match: /\bNBA\b/ },
  { slug: 'nfl-temporada', title: 'NFL: como se marca ponto e o caminho ao Super Bowl', match: /\bNFL\b|super bowl/i },
  { slug: 'rebaixamento-e-vagas', title: 'Z4, G4, G6: rebaixamento e vagas', match: /rebaixa|\bZ-?4\b|\bG-?[46]\b|\bacesso\b/i },
  { slug: 'pontos-corridos', title: 'Pontos corridos: como o campeão é decidido', match: /pontos corridos|crit[eé]rios? de desempate|brasileir[aã]o/i },
  { slug: 'transferencias-e-multa', title: 'Transferências e multa rescisória', match: /transfer[eê]ncia|multa rescis[oó]ria|janela de/i },
  { slug: 'receitas-dos-clubes', title: 'De onde vem o dinheiro de um clube', match: /direitos de transmiss[aã]o|\bbalan[cç]o\b|\bd[ií]vidas?\b|\breceitas?\b/i },
  { slug: 'formacoes-taticas', title: '4-4-2, 4-3-3, 3-5-2: as formações explicadas', match: /\b[345]-[2345]-[1-3](-[1-3])?\b|esquema t[aá]tico/i }
].map(entry => ({ ...entry, base: SPORTS, category: SPORTS_CATEGORY }));

const ECONOMY_EXPLAINERS = [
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
].map(entry => ({ ...entry, base: ECONOMY }));

// Esportes primeiro: numa matéria de Esportes que cita "dívida" ou "receita",
// o explicador certo é o do clube, não o de impostos.
const EXPLAINERS = [...SPORTS_EXPLAINERS, ...ECONOMY_EXPLAINERS];

function explainerFor(story) {
  if (!story) return null;
  const text = value => (typeof value === 'string' ? value : '');
  const category = text(story.category).trim();
  const haystack = [story.category, story.title, story.summary].map(text).join(' \n ');
  const found = EXPLAINERS.find(entry => (!entry.category || entry.category.test(category)) && entry.match.test(haystack));
  return found ? { slug: found.slug, title: found.title, path: found.base + encodeURIComponent(found.slug) } : null;
}

// Caminho relativo do site; o e-mail soma a origem (APP_URL).
// Sem `base`, mantém o caminho antigo da Economy.
function explainerPath(slug, base = ECONOMY) {
  return base + encodeURIComponent(slug);
}

module.exports = { explainerFor, explainerPath, EXPLAINERS };
