const assert = require('node:assert/strict');
const { afterEach, test } = require('node:test');
const fs = require('node:fs');
const zlib = require('node:zlib');
const ceapNetValue = require('../lib/ceap-value');

const originalFetch = globalThis.fetch;
const originalConsoleError = console.error;
afterEach(() => {
  globalThis.fetch = originalFetch;
  console.error = originalConsoleError;
});

function load(name) {
  // Módulo novo a cada teste: o arquivo anual fica em cache na memória.
  for (const file of ['camara-ceap', 'camara-deputados', 'camara-despesas']) {
    delete require.cache[require.resolve('../lib/api-handlers/public-data/' + file)];
  }
  return require('../lib/api-handlers/public-data/' + name);
}

async function call(handler, query) {
  const res = {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    setHeader() { return this; },
    set() { return this; },
    type() { return this; },
    json(body) { this.body = body; return this; },
    send(body) { this.body = JSON.parse(body); return this; }
  };
  await handler({ query }, res);
  return res;
}

function zip(text) {
  const content = Buffer.from(text, 'utf8');
  const data = zlib.deflateRawSync(content);
  const name = Buffer.from('Ano.csv');
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(8, 8);
  local.writeUInt16LE(name.length, 26);
  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50, 0);
  central.writeUInt16LE(8, 10);
  central.writeUInt32LE(data.length, 20);
  central.writeUInt32LE(content.length, 24);
  central.writeUInt16LE(name.length, 28);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(1, 10);
  end.writeUInt32LE(central.length + name.length, 12);
  end.writeUInt32LE(local.length + name.length + data.length, 16);
  return Buffer.concat([local, name, data, central, name, end]);
}

const CSV = '\uFEFF"txNomeParlamentar";"ideCadastro";"sgUF";"sgPartido";"txtDescricao";"txtFornecedor";"vlrDocumento";"vlrGlosa";"vlrLiquido";"nuDeputadoId"\r\n' +
  '"Ana Ação";"10";"AC";"AAA";"DIVULGAÇÃO";"Gráfica ""Boa""; Cia";"1000.0";"100.0";"-900.0";"1"\r\n' +
  '"Ana Ação";"10";"AC";"AAA";"PASSAGEM";"TAM";"500.0";"0.0";"500.0";"1"\r\n' +
  '"Ana Ação";"10";"AC";"AAA";"PASSAGEM";"TAM";"-200.0";"0.0";"-200.0";"1"\r\n' +
  '"LIDERANÇA";"";"NA";"";"TELEFONIA";"Tel";"50,5";"0";"-50,5";"2"\r\n';

test('every API route of the local server also exists on Vercel', () => {
  const server = fs.readFileSync('server.js', 'utf8');
  const { rewrites } = JSON.parse(fs.readFileSync('vercel.json', 'utf8'));
  const sources = new Set(rewrites.map(rule => rule.source));
  const routes = [...server.matchAll(/app\.\w+\('(\/api\/[^':]+)'/g)].map(match => match[1]);
  assert.ok(routes.includes('/api/camara-deputados'));
  const missing = [...new Set(routes)].filter(route => !sources.has(route) && !fs.existsSync('.' + route + '.js'));
  assert.deepEqual(missing, []);
});

test('CEAP net value follows the sign of the document', () => {
  assert.equal(ceapNetValue(-98350, 98350), 98350);
  assert.equal(ceapNetValue(442, 442), 442);
  assert.equal(ceapNetValue(-200, -200), -200);
  assert.equal(Object.is(ceapNetValue(0, 10), 0), true);
});

test('annual CEAP file adds expenses and subtracts refunds', async () => {
  globalThis.fetch = async () => new Response(zip(CSV));
  const handler = load('camara-ceap');
  const { body } = await call(handler, { ano: '2024' });
  assert.equal(body.total, 1250.5);
  assert.equal(body.deputados.find(row => row.nome === 'Ana Ação').total, 1200);
  const detail = await call(handler, { ano: '2024', id: '10' });
  assert.equal(detail.body.despesas.length, 3);
  assert.equal(detail.body.despesas[0].nomeFornecedor, 'Gráfica "Boa"; Cia');
});

test('expenses from the Chamber API get the corrected sign', async () => {
  globalThis.fetch = async () => Response.json({ dados: [{ valorDocumento: 294.96, valorLiquido: -294.96 }], links: [] });
  const { body } = await call(load('camara-despesas'), { id: '10', ano: '2024' });
  assert.equal(body.dados[0].valorLiquido, 294.96);
});

test('deputy list falls back to the annual file when the Chamber API fails', async () => {
  console.error = () => {};
  globalThis.fetch = async url => String(url).includes('dadosabertos')
    ? new Response('bloqueado', { status: 403 })
    : new Response(zip(CSV));
  const handler = load('camara-deputados');
  const { statusCode, body } = await call(handler, { itens: '100', pagina: '1' });
  assert.equal(statusCode, 200);
  assert.deepEqual(body.dados, [{ id: 10, nome: 'Ana Ação', siglaPartido: 'AAA', siglaUf: 'AC' }]);
  assert.deepEqual((await call(handler, { pagina: '2' })).body.dados, []);
  assert.deepEqual((await call(handler, { siglaUf: 'SP' })).body.dados, []);
});
