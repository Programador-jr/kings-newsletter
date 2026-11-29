const CATEGORIES = Object.freeze([
  'Política',
  'Economia',
  'Justiça e Segurança',
  'Ciência e Tecnologia',
  'Saúde',
  'Meio Ambiente',
  'Mundo',
  'Sociedade',
  'Esportes',
  'Brasil'
]);

function normalizeNewsCategory(value) {
  const category = String(value || '').trim().normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').toLowerCase();
  if (/esport/.test(category)) return 'Esportes';
  if (/saude|epidem|medicin/.test(category)) return 'Saúde';
  if (/meio ambiente|clima|desastre natural|defesa civil|amazonia/.test(category)) return 'Meio Ambiente';
  if (/ciencia|tecnolog|inteligencia artificial|cibersegur|videogame|espaco/.test(category)) return 'Ciência e Tecnologia';
  if (/geopolit|conflit|guerra|internacional|relacoes|migracao|oriente medio|seguranca maritima/.test(category)) return 'Mundo';
  if (/eleic|politica|governo|congresso|governanca|estatais/.test(category)) return 'Política';
  if (/justica|seguranca|defesa|trafico/.test(category)) return 'Justiça e Segurança';
  if (/econom|mercado|energia|financ|fiscal|industria|comercio|invest|petroleo|credito|agronegocio|tribut|orcamento|varejo|consumo|banco|moeda|cambio/.test(category)) return 'Economia';
  if (/infraestrutura|transporte|mobilidade|servicos publicos|cidades|acre|regional/.test(category)) return 'Brasil';
  if (/educacao|trabalho|direitos humanos|sociedade|cultura|entretenimento/.test(category)) return 'Sociedade';
  if (/brasil/.test(category)) return 'Brasil';
  return 'Sociedade';
}

module.exports = { CATEGORIES, normalizeNewsCategory };
