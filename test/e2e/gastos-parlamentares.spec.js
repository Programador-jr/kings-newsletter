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
