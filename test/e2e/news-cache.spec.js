const { test, expect } = require('@playwright/test');

const history = [
  { date: '06/12/2026', issueNumber: 47, title: 'Edição #047', stories: 12 },
  { date: '05/12/2026', issueNumber: 46, title: 'Edição #046', stories: 9 }
];

test('histórico abre sem baixar cada edição e guarda edições passadas por 2 horas', async ({ page }) => {
  const calls = { history: 0, dates: [] };
  await page.route('**/api/news**', async route => {
    const url = new URL(route.request().url());
    if (url.searchParams.get('history') === 'true') {
      calls.history += 1;
      return route.fulfill({ json: history });
    }
    const date = url.searchParams.get('date');
    if (date) calls.dates.push(date);
    return route.fulfill({ json: { date: date || '06/12/2026', issueNumber: date === '05/12/2026' ? 46 : 47, stories: [{ title: 'Notícia', category: 'Brasil' }] } });
  });

  await page.goto('/editions', { waitUntil: 'domcontentloaded' });
  await page.locator('#history-toggle').click();
  const items = page.locator('#history-list .history-item');
  await expect(items).toHaveCount(2);
  await expect(items.first().locator('.history-meta')).toHaveText('12 notícias');
  // A contagem vem da própria lista: nenhuma edição é baixada só para contar.
  expect(calls.dates).toEqual([]);
  expect(calls.history).toBe(1);

  await items.nth(1).click();
  await expect(page.locator('#edition-title')).toHaveText('Edição #046 • 05/12/2026');
  expect(calls.dates).toEqual(['05/12/2026']);

  // Recarregando, o histórico e a edição passada saem do cache local.
  await page.goto('/editions?date=05/12/2026', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#edition-title')).toHaveText('Edição #046 • 05/12/2026');
  await page.locator('#history-toggle').click();
  await expect(items).toHaveCount(2);
  expect(calls.history).toBe(1);
  expect(calls.dates).toEqual(['05/12/2026']);

  // A edição do dia nunca vai para o cache, porque ainda recebe notícias.
  const cachedToday = await page.evaluate(() => localStorage.getItem('kn:news-cache:date:06/12/2026'));
  expect(cachedToday).toBeNull();

  // Passadas 2 horas, o cache é renovado pela rede.
  await page.evaluate(() => {
    for (const key of Object.keys(localStorage).filter(item => item.startsWith('kn:news-cache:'))) {
      const entry = JSON.parse(localStorage.getItem(key));
      entry.savedAt -= 2 * 60 * 60 * 1000 + 1000;
      localStorage.setItem(key, JSON.stringify(entry));
    }
  });
  await page.goto('/editions?date=05/12/2026', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#edition-title')).toHaveText('Edição #046 • 05/12/2026');
  await expect.poll(() => calls.dates.length).toBe(2);
});
