const { expect, test } = require('@playwright/test');

// O navegador real só dispara beforeinstallprompt quando o site é instalável; aqui o
// evento é simulado com o mesmo formato (prompt + userChoice).
const fakeInstallPrompt = page => page.evaluate(() => {
  const event = new Event('beforeinstallprompt', { cancelable: true });
  event.prompt = () => { window.__installPrompted = true; };
  event.userChoice = Promise.resolve({ outcome: 'accepted' });
  window.dispatchEvent(event);
});

test('install button, launcher tile and entry invite appear when the app can be installed', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/sobre');
  await page.waitForFunction(() => Boolean(window.KNInstall));

  const headerButton = page.locator('#site-install-app');
  await expect(headerButton).toBeHidden();
  await expect(page.locator('[data-install-app]')).toBeHidden();
  await expect(page.locator('[data-install-hint]')).toBeVisible();

  await fakeInstallPrompt(page);
  await expect(headerButton).toBeVisible();
  await expect(page.locator('[data-install-app]')).toBeVisible();
  await expect(page.locator('[data-install-hint]')).toBeHidden();

  // O convite de entrada aparece depois de alguns segundos.
  const sheet = page.getByRole('dialog', { name: "Instale o King's Newsletter" });
  await expect(sheet).toBeVisible({ timeout: 8000 });
  await sheet.getByRole('button', { name: 'Agora não' }).click();
  await expect(sheet).toHaveCount(0);
  expect(await page.evaluate(() => Number(localStorage.getItem('kn-install-dismissed-at')) > 0)).toBe(true);

  await headerButton.click();
  await expect.poll(() => page.evaluate(() => window.__installPrompted === true)).toBe(true);
});

test('phone launcher offers the install shortcut', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/historia');
  await page.waitForFunction(() => Boolean(window.KNInstall));
  await page.evaluate(() => localStorage.setItem('kn-install-dismissed-at', String(Date.now())));
  await fakeInstallPrompt(page);

  await page.locator('#site-bottom-more').click();
  const tile = page.getByRole('dialog', { name: 'Todas as seções' }).getByRole('button', { name: 'Instalar app' });
  await expect(tile).toBeVisible();
  await tile.click();
  await expect.poll(() => page.evaluate(() => window.__installPrompted === true)).toBe(true);
});

test('bottom navbar has its own background shade in dark mode', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('theme', 'dark'));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/historia');
  const shade = () => page.locator('.site-bottom-nav').evaluate(nav => getComputedStyle(nav, '::before').backgroundColor);
  // --bg-container-bottom-navbar do modo escuro (#212c3b).
  await expect.poll(shade).toBe('rgb(33, 44, 59)');
  await page.evaluate(() => { localStorage.setItem('theme', 'light'); document.documentElement.dataset.theme = 'light'; });
  await expect.poll(shade).toBe('rgb(255, 255, 255)');
});
