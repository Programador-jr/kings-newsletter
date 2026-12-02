const test = require('node:test');
const assert = require('node:assert/strict');
const { createShareImageProxy, isPrivateAddress, parseTarget } = require('../lib/api-handlers/public-data/share-image');

function mockRes() {
  return {
    statusCode: 200, headers: {}, body: null,
    setHeader(key, value) { this.headers[key.toLowerCase()] = value; },
    status(code) { this.statusCode = code; return this; },
    end() { return this; },
    send(body) { this.body = body; return this; }
  };
}

const publicLookup = async () => [{ address: '93.184.216.34', family: 4 }];
const imageResponse = (type = 'image/jpeg', status = 200, extra = {}) =>
  new Response(status === 200 ? Buffer.from('img') : null, { status, headers: { 'content-type': type, ...extra } });

test('bloqueia endereços privados e URLs inválidas', () => {
  assert.equal(isPrivateAddress('10.0.0.1'), true);
  assert.equal(isPrivateAddress('169.254.169.254'), true);
  assert.equal(isPrivateAddress('::1'), true);
  assert.equal(isPrivateAddress('8.8.8.8'), false);
  assert.equal(parseTarget('http://example.com/a.jpg'), null);
  assert.equal(parseTarget('https://localhost/a.jpg'), null);
  assert.equal(parseTarget('https://127.0.0.1/a.jpg'), null);
  assert.equal(parseTarget('https://u:p@example.com/a.jpg'), null);
  assert.ok(parseTarget('https://example.com/a.jpg'));
});

test('repassa imagem externa com cabeçalhos seguros', async () => {
  const proxy = createShareImageProxy({ fetchImpl: async () => imageResponse(), lookup: publicLookup });
  const res = mockRes();
  await proxy({ method: 'GET', headers: { 'sec-fetch-site': 'same-origin' }, query: { url: 'https://example.com/a.jpg' } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.headers['content-type'], 'image/jpeg');
  assert.match(res.headers['content-security-policy'], /sandbox/);
  assert.equal(res.body.toString(), 'img');
});

test('recusa SVG, HTML e pedidos de outros sites', async () => {
  for (const type of ['image/svg+xml', 'text/html']) {
    const proxy = createShareImageProxy({ fetchImpl: async () => imageResponse(type), lookup: publicLookup });
    const res = mockRes();
    await proxy({ method: 'GET', headers: {}, query: { url: 'https://example.com/a' } }, res);
    assert.equal(res.statusCode, 415);
  }
  const proxy = createShareImageProxy({ fetchImpl: async () => imageResponse(), lookup: publicLookup });
  const res = mockRes();
  await proxy({ method: 'GET', headers: { 'sec-fetch-site': 'cross-site' }, query: { url: 'https://example.com/a.jpg' } }, res);
  assert.equal(res.statusCode, 403);
});

test('não segue redirecionamento nem DNS para rede interna', async () => {
  const redirect = createShareImageProxy({
    fetchImpl: async () => imageResponse('text/plain', 302, { location: 'https://127.0.0.1/x.jpg' }),
    lookup: publicLookup
  });
  let res = mockRes();
  await redirect({ method: 'GET', headers: {}, query: { url: 'https://example.com/a.jpg' } }, res);
  assert.equal(res.statusCode, 502);

  let fetched = false;
  const rebind = createShareImageProxy({
    fetchImpl: async () => { fetched = true; return imageResponse(); },
    lookup: async () => [{ address: '192.168.0.10', family: 4 }]
  });
  res = mockRes();
  await rebind({ method: 'GET', headers: {}, query: { url: 'https://evil.example/a.jpg' } }, res);
  assert.equal(res.statusCode, 400);
  assert.equal(fetched, false);
});
