const { expect, test } = require('@playwright/test');
const { stubRemoteMedia } = require('./helpers/media');

test('history timeline items and milestone chips link to dedicated pages', async ({ page }) => {
  await page.goto('/historia');

  const timelineItems = page.locator('#timeline a.timeline-item');
  await expect(timelineItems.first()).toBeVisible();
  expect(await timelineItems.count()).toBeGreaterThan(0);
  await expect(timelineItems.first()).toHaveAttribute('href', /^\/historia\/[a-z0-9-]+$/);
  await expect(page.locator('#detail-panel')).toHaveCount(0);

  const independence = page.getByRole('link', { name: 'Independência — 1822' });
  await independence.focus();
  await page.keyboard.press('Enter');

  await expect(page).toHaveURL(/\/historia\/independencia-do-brasil-1822$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Independência do Brasil' })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('history timeline tells the story in chapters and finds milestones inside them', async ({ page }) => {
  await page.goto('/historia');

  const timelineItems = page.locator('#timeline a.timeline-item');
  await expect(timelineItems).toHaveCount(10);
  await expect(page.locator('#timeline-count')).toHaveText('10 capítulos');
  await expect(page.locator('.chronicle-era')).toHaveText(['Colônia', 'Império', 'República']);
  await expect(timelineItems.first()).toHaveAttribute('href', '/historia/colonial');
  await expect(page.locator('#timeline a.is-article')).toHaveCount(0);
  await expect(page.locator('#timeline a[href="/historia/segundo-reinado"] .chronicle-topics li').first()).toBeVisible();

  await page.locator('#search-field').fill('AI-5');
  await expect(timelineItems).toHaveCount(1);
  await expect(timelineItems.first()).toHaveAttribute('href', '/historia/regime-militar');
  await expect(page.locator('.chronicle-match')).toContainText('AI-5 (1968)');
});

test('a period page has the deep article, leaders, books, sources and pager', async ({ page }) => {
  await page.goto('/historia/segundo-reinado');

  await expect(page.locator('h1')).toContainText('Segundo Reinado');
  await expect(page.locator('.story-toc a').first()).toBeVisible();
  await expect(page.locator('.story-body h2').first()).toBeVisible();
  await expect(page.locator('.story-box').first()).toBeVisible();
  await expect(page.locator('.story-leader').first()).toBeVisible();
  await expect(page.locator('.story-feature')).toHaveCount(0);
  await expect(page.locator('.story-leader-profile')).toHaveAttribute('href', '/personalidades-historicas/dom-pedro-ii');
  expect(await page.locator('.story-book').count()).toBeGreaterThan(0);
  await expect(page.locator('.story-book a[href^="/livros#"]').first()).toBeVisible();
  await expect(page.locator('.story-sources .source-list a').first()).toBeVisible();
  await expect(page.locator('.story-pager a')).toHaveCount(1);
  await expect(page.locator('.story-pager-next')).toHaveAttribute('href', '/historia/primeira-republica');

  await page.locator('.story-pager-next').click();
  await expect(page).toHaveURL(/\/historia\/primeira-republica$/);
});

test('unknown history slugs return 404', async ({ page }) => {
  const response = await page.goto('/historia/nao-existe');
  expect(response.status()).toBe(404);
});

test('historical figures have their own section, and the old address still works', async ({ page }) => {
  await stubRemoteMedia(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/personalidades-historicas');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  expect(await page.locator('.person-profile').count()).toBeGreaterThanOrEqual(19);
  await expect(page.locator('.person-eras a')).toHaveText(['Colônia', 'Império', 'República']);
  await page.locator('.person-profile[href$="/dom-pedro-ii"]').click();
  await expect(page).toHaveURL(/\/personalidades-historicas\/dom-pedro-ii$/);
  await expect(page.locator('.story-breadcrumb a')).toHaveAttribute('href', '/personalidades-historicas');

  await page.goto('/historia/dom-pedro-ii-abolicao-e-queda-do-imperio');
  await expect(page).toHaveURL(/\/personalidades-historicas\/dom-pedro-ii$/);
});

test('mobile history article has no horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/personalidades-historicas/dom-pedro-ii');
  await expect(page.locator('h1')).toBeVisible();
  const dimensions = await page.evaluate(() => ({
    documentWidth: document.documentElement.scrollWidth,
    viewportWidth: window.innerWidth
  }));
  expect(dimensions.documentWidth).toBeLessThanOrEqual(dimensions.viewportWidth);
});

test('economy and culture accordions expand and collapse by keyboard', async ({ page }) => {
  await page.goto('/historia');

  for (const selector of [
    '#governos .history-topic-accordion',
    '#guerras-conflitos .history-topic-accordion',
    '#economia-sociedade .history-topic-accordion',
    '#cultura .history-topic-accordion'
  ]) {
    const accordion = page.locator(selector).first();
    const summary = accordion.locator('summary');

    await summary.focus();
    await page.keyboard.press('Enter');
    await expect(accordion).toHaveAttribute('open', '');
    await expect(accordion.locator('.history-topic-content li').first()).toBeVisible();

    await page.keyboard.press('Enter');
    await expect(accordion).not.toHaveAttribute('open', '');
  }
});

test('mobile history page has no horizontal overflow and retains usable accordions', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/historia');

  const dimensions = await page.evaluate(() => ({
    documentWidth: document.documentElement.scrollWidth,
    viewportWidth: window.innerWidth
  }));
  expect(dimensions.documentWidth).toBeLessThanOrEqual(dimensions.viewportWidth);
  await expect(page.locator('#economia-sociedade .history-topic-accordion summary').first()).toBeVisible();
  await expect(page.locator('#cultura .history-topic-accordion summary').first()).toBeVisible();
});

test('presidents timeline shows the bundled portrait with its credit', async ({ page }) => {
  const externalRequests = [];
  page.on('request', request => {
    if (/wikimedia\.org/.test(new URL(request.url()).hostname)) externalRequests.push(request.url());
  });
  await stubRemoteMedia(page);
  await page.goto('/presidentes');

  const portrait = page.locator('.mandate-portrait-image');
  await expect(portrait).toBeVisible();
  await expect(portrait).toHaveAttribute('src', /\/presidents\/portraits\/[a-z-]+\.(jpg|png)$/);
  await expect.poll(() => portrait.evaluate(image => image.naturalWidth)).toBeGreaterThan(0);
  await expect(page.locator('.mandate-portrait-credit')).toContainText('Foto:');
  expect(externalRequests).toEqual([]);
});
