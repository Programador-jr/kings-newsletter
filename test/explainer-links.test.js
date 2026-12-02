const test = require('node:test');
const assert = require('node:assert/strict');
const { explainerFor, explainerPath } = require('../lib/explainer-links');
const { renderDigestEmail } = require('../lib/digest-email');

test('liga a matéria ao explicador pelo tema', () => {
  assert.equal(explainerFor({ title: 'Copom mantém a Selic em 13,75%' }).slug, 'selic');
  assert.equal(explainerFor({ category: 'Economia', title: 'IPCA de outubro desacelera' }).slug, 'inflacao-pessoal');
  assert.equal(explainerFor({ title: 'Dólar fecha em alta com tensão externa' }).slug, 'dolar');
  assert.equal(explainerFor({ summary: 'A reforma tributária entra em nova fase em 2027.' }).slug, 'impostos');
  assert.equal(explainerFor({ title: 'PIB cresce 0,5% no segundo trimestre' }).slug, 'pib');
  assert.equal(explainerFor({ title: 'Desemprego cai para 5,1%, menor da série' }).slug, 'desemprego');
});

test('não liga quando o tema não aparece em categoria, título ou resumo', () => {
  assert.equal(explainerFor({ title: 'Seleção vence amistoso', context: 'O dólar subiu ontem.' }), null);
  assert.equal(explainerFor(null), null);
});

test('a Selic vem antes da inflação quando a matéria cita as duas', () => {
  assert.equal(explainerFor({ title: 'Copom sobe juros para conter a inflação' }).slug, 'selic');
});

test('caminho do explicador fica sob /economy/explica', () => {
  assert.equal(explainerPath('selic'), '/economy/explica/selic');
});

test('o e-mail mostra "Para entender" com link absoluto só quando há APP_URL', () => {
  const digest = {
    editionDate: '01/12/2026',
    stories: [{ title: 'Copom mantém a Selic', summary: 'Decisão unânime.', context: '', articleUrl: 'https://example.com/a' }]
  };
  const withUrl = renderDigestEmail(digest, { appUrl: 'https://kingsnewsletter.com', mode: 'test' });
  assert.match(withUrl.html, /Para entender:/);
  assert.match(withUrl.html, /https:\/\/kingsnewsletter\.com\/economy\/explica\/selic/);
  assert.match(withUrl.text, /Para entender: .* — https:\/\/kingsnewsletter\.com\/economy\/explica\/selic/);
  const withoutUrl = renderDigestEmail(digest, { mode: 'test' });
  assert.doesNotMatch(withoutUrl.html, /Para entender:/);
});

test('matérias de Esportes levam aos explicadores do King\'s Sports', () => {
  const penaltis = explainerFor({ category: 'Esportes', title: 'Flamengo vence nos pênaltis e avança na Libertadores' });
  assert.equal(penaltis.slug, 'mata-mata-e-penaltis');
  assert.equal(penaltis.path, '/sports/explica/mata-mata-e-penaltis');
  assert.equal(explainerFor({ category: 'Esportes', title: 'Gol anulado pelo VAR' }).slug, 'var');
  assert.equal(explainerFor({ category: 'Esportes', title: 'Grêmio entra no Z4' }).slug, 'rebaixamento-e-vagas');
});

test('termos de futebol fora de Esportes não levam ao Sports', () => {
  assert.equal(explainerFor({ category: 'Política', title: 'Câmara discute impedimento de ministro' }), null);
  assert.equal(explainerFor({ category: 'Justiça e Segurança', title: 'STJD julga recurso' }), null);
});

test('explicadores da Economy ganham caminho completo', () => {
  assert.equal(explainerFor({ title: 'Copom mantém a Selic' }).path, '/economy/explica/selic');
});

test('o e-mail usa o caminho do Sports quando a matéria é de Esportes', () => {
  const digest = {
    editionDate: '02/12/2026',
    stories: [{ category: 'Esportes', title: 'Gol anulado pelo VAR', summary: 'Lance revisado.', context: '', articleUrl: 'https://example.com/a' }]
  };
  const email = renderDigestEmail(digest, { appUrl: 'https://kingsnewsletter.com', mode: 'test' });
  assert.match(email.html, /https:\/\/kingsnewsletter\.com\/sports\/explica\/var/);
});
