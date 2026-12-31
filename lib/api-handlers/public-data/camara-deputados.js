const { setPublicCache } = require('../../public-cache');
const readResponseLimited = require('../../read-response-limited');
const { listDeputies } = require('./camara-ceap');

const CAMARA_API = 'https://dadosabertos.camara.leg.br/api/v2/deputados';
const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;

// Sem a API, a lista sai do arquivo anual da CEAP, inteira na primeira página.
// Em janeiro o arquivo do ano ainda pode não existir: vale o do ano anterior.
async function deputiesFromArchive(query) {
  const year = new Date().getFullYear();
  const deputies = await listDeputies(year).catch(() => listDeputies(year - 1));
  const normalize = value => String(value || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const filtered = deputies.filter(deputy =>
    (!query.nome || normalize(deputy.nome).includes(normalize(query.nome))) &&
    (!query.siglaUf || normalize(deputy.siglaUf) === normalize(query.siglaUf)) &&
    (!query.siglaPartido || normalize(deputy.siglaPartido) === normalize(query.siglaPartido))
  );
  return { dados: Number(query.pagina || 1) > 1 ? [] : filtered, links: [], fonte: 'arquivo-anual-ceap' };
}

module.exports = async function (req, res) {
  try {
    const params = new URLSearchParams();
    const allowed = ['nome', 'siglaUf', 'siglaPartido', 'pagina', 'itens', 'ordem', 'ordenarPor'];

    allowed.forEach((key) => {
      const value = req.query[key];
      if (value !== undefined && value !== '') params.set(key, String(value));
    });

    if (params.has('itens')) {
      const itens = Number(params.get('itens'));
      if (!Number.isInteger(itens) || itens < 1 || itens > 100) {
        return res.status(400).json({ erro: 'O parâmetro itens deve estar entre 1 e 100.' });
      }
    }

    const response = await fetch(CAMARA_API + '?' + params.toString(), {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(10000)
    });

    const body = (await readResponseLimited(
      response,
      MAX_RESPONSE_BYTES,
      'A resposta da Câmara excede o limite de tamanho.'
    )).toString('utf8');
    if (response.status === 403 || response.status === 429 || response.status >= 500) {
      throw Object.assign(new Error('A API da Câmara respondeu ' + response.status + '.'), { status: response.status });
    }
    if (response.ok) setPublicCache(res, 300, 600);
    return res.status(response.status).type('application/json').send(body);
  } catch (error) {
    console.error('[camara-deputados]', error.message, error.cause?.code || error.cause?.message || '');
    try {
      const payload = await deputiesFromArchive(req.query);
      setPublicCache(res, 1800, 3600);
      return res.status(200).json(payload);
    } catch (archiveError) {
      console.error('[camara-deputados] arquivo anual', archiveError.message);
    }
    return res.status(error.status >= 500 ? error.status : 502).json({ erro: 'Não foi possível consultar a API de Dados Abertos da Câmara.' });
  }
};
