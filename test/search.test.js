const assert = require('node:assert/strict');
const { test } = require('node:test');
const search = require('../lib/api-handlers/public-data/search');

const createResponse = () => ({
  statusCode: 200, headers: {}, body: null,
  setHeader(name, value) { this.headers[name] = value; },
  status(code) { this.statusCode = code; return this; },
  json(body) { this.body = body; return this; }
});

test('a pesquisa ignora acentos e maiúsculas e exige cada palavra', () => {
  const { patterns, words } = search.parseQuery('  reforma   tributaria ');
  assert.deepEqual(words, ['reforma', 'tributaria']);
  assert.ok(patterns[1].test('A Reforma Tributária avança'));
  assert.ok(patterns[0].test('REFORMA'));
  assert.ok(search.parseQuery('acao').patterns[0].test('Ação direta'));
});

test('termos curtos demais, longos demais ou com caracteres especiais são tratados', () => {
  assert.equal(search.parseQuery('a'), null);
  assert.equal(search.parseQuery('x'.repeat(81)), null);
  const { patterns } = search.parseQuery('(PEC)* 45');
  assert.ok(patterns[0].test('a (PEC)* foi votada'));
  assert.ok(!patterns[0].test('PEC'));
});

test('o trecho mostra o contexto em volta da primeira ocorrência', () => {
  const { patterns } = search.parseQuery('Senado');
  const long = `${'Introdução longa. '.repeat(20)}O Senado aprovou a proposta.${' Mais texto.'.repeat(20)}`;
  const snippet = search.snippetOf([long], patterns);
  assert.match(snippet, /^….*Senado aprovou.*…$/);
  assert.ok(snippet.length < 220);
});

test('a rota recusa termo inválido sem consultar o banco', async () => {
  const response = createResponse();
  await search({ method: 'GET', query: { q: 'a' } }, response);
  assert.equal(response.statusCode, 400);
  const post = createResponse();
  await search({ method: 'POST', query: { q: 'senado' } }, post);
  assert.equal(post.statusCode, 405);
});
