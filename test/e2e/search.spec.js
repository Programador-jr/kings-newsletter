const { test, expect } = require('@playwright/test');

const remote = {
  query: 'constituicao',
  news: [{ title: 'STF julga ação sobre a Constituição', category: 'Justiça', date: '05/12/2026', snippet: 'O tribunal analisa se a lei respeita a Constituição Federal.', url: '/edicoes?date=05%2F12%2F2026' }],
  digests: [{ title: 'Resumo de sexta', date: '2026-12-05', section: 'Congresso discute emenda', snippet: 'A emenda à Constituição avança.', url: '/resumo-diario?data=2026-12-05#noticia-2' }],
  weekly: []
};

test('a pesquisa profunda acha o termo em várias páginas, no catálogo e nas notícias', async ({ page }) => {
  let remoteCalls = 0;
  await page.route('**/api/search**', route => {
    remoteCalls += 1;
    return route.fulfill({ json: remote });
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/historia', { waitUntil: 'domcontentloaded' });
  await page.locator('#site-bottom-more').click();
  const launcher = page.getByRole('dialog', { name: 'Todas as seções' });

  // Sem acento, e o termo aparece em várias páginas, cada uma com seus trechos.
  await launcher.locator('#site-launcher-search').fill('constituicao');
  const results = launcher.locator('.site-search');
  await expect(results.locator('.site-search-summary')).toContainText('aparece em');
  const pages = results.locator('.site-search-page');
  expect(await pages.count()).toBeGreaterThan(2);
  // Os marcos da História com o termo no título vêm primeiro.
  await expect(results.locator('.site-search-page-head', { hasText: 'Constituição Federal' })).toBeVisible();
  await expect(results.locator('.site-search-hit mark').first()).toHaveText(/constitui/i);

  // O banco responde com notícias e resumos.
  await expect(results.getByRole('link', { name: /STF julga ação/ })).toBeVisible();
  await expect(results.getByRole('link', { name: /Congresso discute emenda/ })).toHaveAttribute('href', '/resumo-diario?data=2026-12-05#noticia-2');
  expect(remoteCalls).toBe(1);

  // Catálogo político.
  await launcher.locator('#site-launcher-search').fill('karl marx');
  await expect(results.locator('.site-search-row[href="/personalidades#karl-marx"]')).toBeVisible();

  // Um trecho leva direto à seção da página.
  await launcher.locator('#site-launcher-search').fill('separação dos poderes');
  const hit = results.locator('.site-search-hit[href="/tres-poderes#separacao"]');
  await expect(hit).toBeVisible();
  await hit.click();
  await expect(page).toHaveURL(/\/tres-poderes#separacao$/);
  await expect(launcher).toBeHidden();
});

test('a pesquisa profunda avisa quando nada é encontrado', async ({ page }) => {
  await page.route('**/api/search**', route => route.fulfill({ json: { news: [], digests: [], weekly: [] } }));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/historia', { waitUntil: 'domcontentloaded' });
  await page.locator('#site-bottom-more').click();
  await page.locator('#site-launcher-search').fill('xyzwqk');
  await expect(page.locator('.site-search-summary')).toContainText('Nada encontrado para “xyzwqk”');
});
