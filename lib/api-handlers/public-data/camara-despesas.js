const { setPublicCache } = require('../../public-cache');
const readResponseLimited = require('../../read-response-limited');
const ceapNetValue = require('../../ceap-value');

const CAMARA_API = 'https://dadosabertos.camara.leg.br/api/v2/deputados';
const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;

module.exports = async function (req, res) {
  try {
    const id = String(req.query.id || '');
    if (!/^\d+$/.test(id)) {
      return res.status(400).json({ erro: 'Identificador de deputado inválido.' });
    }

    const params = new URLSearchParams();
    const allowed = ['ano', 'mes', 'idLegislatura', 'cnpjCpfFornecedor', 'pagina', 'itens', 'ordem', 'ordenarPor'];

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

    const response = await fetch(CAMARA_API + '/' + id + '/despesas?' + params.toString(), {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(10000)
    });

    const body = (await readResponseLimited(
      response,
      MAX_RESPONSE_BYTES,
      'A resposta da Câmara excede o limite de tamanho.'
    )).toString('utf8');
    if (!response.ok) return res.status(response.status).type('application/json').send(body);

    const payload = JSON.parse(body);
    if (Array.isArray(payload.dados)) {
      payload.dados = payload.dados.map(expense => ({
        ...expense,
        valorLiquido: ceapNetValue(Number(expense.valorLiquido) || 0, Number(expense.valorDocumento) || 0)
      }));
    }
    setPublicCache(res, 300, 600);
    return res.status(200).json(payload);
  } catch (error) {
    console.error('[camara-despesas]', error.message, error.cause?.code || error.cause?.message || '');
    return res.status(502).json({ erro: 'Não foi possível consultar as despesas na API de Dados Abertos da Câmara.' });
  }
};
