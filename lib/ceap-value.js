/**
 * A Câmara publica o valor líquido da CEAP com o sinal trocado na maior parte
 * das despesas (documento de R$ 98.350,00 com líquido de -98.350,00), tanto na
 * API quanto no arquivo anual. O sinal do documento é o confiável: positivo é
 * gasto; negativo é estorno, como o de uma passagem cancelada.
 */
module.exports = function ceapNetValue(netValue, documentValue) {
  const magnitude = Math.abs(netValue);
  if (!magnitude) return 0;
  return documentValue < 0 ? -magnitude : magnitude;
};
