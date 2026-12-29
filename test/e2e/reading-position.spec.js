const { expect, test } = require('@playwright/test');

// Edição longa o bastante para o leitor rolar até o meio.
const stories = Array.from({ length: 14 }, (_, index) => ({
  category: 'Brasil',
  title: `Notícia de teste ${index + 1}`,
  summary: 'Resumo da notícia. '.repeat(30),
  context: 'Contexto da notícia. '.repeat(20),
  source: 'Fonte',
  publishedAt: '15/10/2026',
  url: `https://example.com/noticia-${index + 1}`
}));

async function mockNewsApi(page) {
  await page.route('**/api/news**', async route => {
    const url = new URL(route.request().url());
    const body = url.searchParams.get('history') === 'true'
      ? []
      : { date: '15/10/2026', issueNumber: 9, stories };
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  });
}

async function scrollToStory(page, number) {
  const story = page.locator(`#noticia-${number}`);
  await expect(story).toBeVisible();
  await story.evaluate(element => element.scrollIntoView({ block: 'start', behavior: 'instant' }));
  // Desce um pouco além do topo do bloco: o ponto inclui o deslocamento dentro dele.
  await page.evaluate(() => window.scrollBy({ top: 40, behavior: 'instant' }));
  // Dá tempo ao salvamento com atraso da rolagem.
  await page.waitForTimeout(400);
  return {
    y: await page.evaluate(() => window.scrollY),
    top: await storyTop(page, number)
  };
}

async function storyTop(page, number) {
  return page.locator(`#noticia-${number}`).evaluate(element => Math.round(element.getBoundingClientRect().top));
}

// A restauração aceita até 1 px de diferença (frações de pixel no layout), como em reading-position.js.
async function expectStoryBackAt(page, number, top) {
  await expect.poll(async () => Math.abs(await storyTop(page, number) - top)).toBeLessThanOrEqual(1);
}

test.use({ viewport: { width: 390, height: 844 } });

test('opening and closing the share panel keeps the reader in place', async ({ page }) => {
  await mockNewsApi(page);
  await page.goto('/edicoes');
  const before = await scrollToStory(page, 7);
  expect(before.y).toBeGreaterThan(1000);

  // Clique via DOM: o clique do Playwright rolaria até o botão antes.
  await page.locator('#noticia-7 .share-trigger').evaluate(button => button.click());
  const dialog = page.locator('dialog.share-dialog, dialog[open]').first();
  await expect(dialog).toBeVisible();
  // Com o painel aberto, a notícia continua atrás dele no mesmo lugar.
  expect(await storyTop(page, 7)).toBe(before.top);

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  expect(Math.round(await page.evaluate(() => window.scrollY))).toBe(Math.round(before.y));
});

test('reloading the page returns to the story the reader was on', async ({ page }) => {
  await mockNewsApi(page);
  await page.goto('/edicoes');
  const { top } = await scrollToStory(page, 9);

  await page.reload();
  await expect(page.locator('#noticia-9')).toBeVisible();
  await expectStoryBackAt(page, 9, top);
});

test('after sharing, reopening the page in a new tab returns to the same story', async ({ context, page }) => {
  await mockNewsApi(page);
  await page.goto('/edicoes');
  const { top } = await scrollToStory(page, 5);
  await page.locator('#noticia-5 .share-trigger').evaluate(button => button.click());
  // O leitor sai para outro app com o painel aberto e o sistema fecha a aba.
  await page.close({ runBeforeUnload: true });

  const reopened = await context.newPage();
  await mockNewsApi(reopened);
  await reopened.goto('/edicoes');
  await expect(reopened.locator('#noticia-5')).toBeVisible();
  await expectStoryBackAt(reopened, 5, top);

  // A marca de compartilhamento vale uma vez: a visita seguinte começa no topo.
  await reopened.close();
  const later = await context.newPage();
  await mockNewsApi(later);
  await later.goto('/edicoes');
  await expect(later.locator('#noticia-5')).toBeVisible();
  await later.waitForTimeout(500);
  expect(await later.evaluate(() => window.scrollY)).toBe(0);
});

test('a fresh visit without sharing starts at the top', async ({ context, page }) => {
  await mockNewsApi(page);
  await page.goto('/edicoes');
  await scrollToStory(page, 6);
  await page.close({ runBeforeUnload: true });

  const next = await context.newPage();
  await mockNewsApi(next);
  await next.goto('/edicoes');
  await expect(next.locator('#noticia-6')).toBeVisible();
  await next.waitForTimeout(500);
  expect(await next.evaluate(() => window.scrollY)).toBe(0);
});
