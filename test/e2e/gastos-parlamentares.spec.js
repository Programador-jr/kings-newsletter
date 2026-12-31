const { expect, test } = require('@playwright/test');

test('annual ranking leaves out party leaderships and explains negative totals', async ({ page }) => {
  await page.route('**/api/camara-deputados**', route => route.fulfill({ json: { dados: [], links: [] } }));
  await page.route('**/api/camara-ceap**', route => route.fulfill({ json: {
    ano: 2026, uf: null, total: 1400,
    deputados: [
      { id: '1', nome: 'Ana', partido: 'AAA', uf: 'AC', total: 1000 },
      { id: '2', nome: 'Beto', partido: 'BBB', uf: 'SP', total: -100 },
      { id: '3', nome: 'LIDERANÇA DO AAA', partido: '', uf: 'NA', total: 500 }
    ]
  } }));
  await page.goto('/gastos-parlamentares');
  await page.locator('#annual-search').click();

  await expect(page.locator('#annual-lowest-list li')).toHaveCount(2);
  await expect(page.locator('#annual-rankings')).not.toContainText('LIDERANÇA');
  await expect(page.locator('#annual-table-body tr')).toHaveCount(2);
  await expect(page.locator('#annual-party-chart')).not.toContainText('Sem partido');
  await expect(page.locator('#annual-negative-note')).toBeVisible();
  const summary = page.locator('#annual-summary');
  await expect(summary).toContainText(/R\$\s1\.400,00/);
  await expect(summary).toContainText(/inclui R\$\s500,00 de 1 liderança/);
  await expect(summary).toContainText(/R\$\s450,00/);
});

test('Pix amendments are a paged list and deputies link to King\'s Legis', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/api/camara-deputados**', route => route.fulfill({ json: {
    dados: [{ id: 10, nome: 'Ana Ação', siglaPartido: 'AAA', siglaUf: 'AC' }], links: []
  } }));
  const requested = [];
  await page.route('**/api/transferegov-emendas**', route => {
    const params = new URL(route.request().url()).searchParams;
    requested.push(params.get('limite') + '/' + params.get('pagina'));
    const row = { numero: 2026001, beneficiario: 'MUNICIPIO DE RIO BRANCO', cnpj: '12200135000180', uf: 'AC', objeto: 'Pavimentação', custeio: 0, investimento: 500, totalPrevisto: 500 };
    return route.fulfill({ json: {
      dados: [
        { ...row, parlamentar: 'Ana Acao', situacao: 'CIENTE' },
        { ...row, parlamentar: 'Senador Fulano', situacao: 'IMPEDIDO' }
      ],
      total: 12, totalPrevisto: 1000, pagina: Number(params.get('pagina')), limite: 10, totalPaginas: 2, parlamentares: ['Ana Acao']
    } });
  });
  await page.goto('/gastos-parlamentares');

  await page.locator('#pix-search').click();
  const cards = page.locator('#pix-list .pix-card');
  await expect(cards).toHaveCount(2);
  await expect(cards.first()).toContainText('Município de Rio Branco');
  await expect(cards.first()).toContainText('Tudo em investimento');
  await expect(cards.first().getByRole('link')).toHaveAttribute('href', '/legis/politico/camara-10#emendas-pix');
  await expect(cards.nth(1).getByRole('link')).toHaveCount(0);
  await expect(cards.nth(1).locator('.pix-card-situation')).toHaveClass(/is-blocked/);
  // A lista não rola por dentro: a página inteira mostra onde ela termina.
  expect(await page.locator('#pix-list').evaluate(list => list.scrollHeight - list.clientHeight)).toBeLessThanOrEqual(1);

  await page.locator('#pix-next').click();
  await expect(page.locator('#pix-page-label')).toContainText('Fim da página 2 de 2');
  await expect(page.locator('#pix-next')).toBeDisabled();
  expect(requested).toEqual(['10/1', '10/2']);

  const hook = page.locator('#expense-legis');
  await expect(hook).toBeHidden();
  await page.locator('#deputy-select').evaluate(select => {
    select.value = '10';
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await expect(hook).toBeVisible();
  await expect(hook).toHaveAttribute('href', '/legis/politico/camara-10');
  await expect(hook).toContainText('Ana Ação');
});
