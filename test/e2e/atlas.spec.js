const { expect, test } = require('@playwright/test');
const { stubRemoteMedia } = require('./helpers/media');

test.beforeEach(async ({ page }) => {
  await stubRemoteMedia(page);
});

test('/livros mostra a biblioteca de história e política', async ({ page }) => {
  const { livros, areas } = require('../../public/js/data/livros-historia');
  require('../../public/js/data/historia-indice');
  await page.goto('/livros');

  await expect(page.locator('#atlas-tabs')).toHaveCount(0);
  await expect(page.locator('#atlas-featured-grid .atlas-card')).toHaveCount(3);
  await expect(page.locator('#atlas-grid .atlas-card')).toHaveCount(livros.length);
  await expect(page.locator('#atlas-grid .atlas-book-card-image, #atlas-grid .atlas-book-card-fallback').first()).toBeVisible();
  await expect(page.locator('[data-atlas-stat="total"]')).toHaveText(String(livros.length));
  await expect(page.locator('[data-atlas-stat="historias"]')).toHaveText(String(Object.keys(globalThis.HistoriaIndice).length));
  await expect(page.locator('[data-atlas-stat="areas"]')).toHaveText(String(areas.length));
  await expect(page.locator('.atlas-book-spectrum-segment')).toHaveCount(areas.length);

  // Livros com capa conferida mostram a imagem guardada no site; os demais, a capa desenhada.
  const withCover = livros.filter(livro => livro.capa);
  await expect(page.locator('#atlas-grid .atlas-book-cover.has-cover')).toHaveCount(withCover.length);
  await expect(page.locator('#atlas-grid .atlas-book-cover-image').first()).toHaveAttribute('src', /^\/assets\/livros\/capas\/[a-z0-9-]+\.(?:jpg|png)$/);
  await expect(page.locator('#atlas-grid .atlas-book-cover.has-cover h3').first()).toHaveCount(1);
});

test('a página de livros não cria uma segunda navegação', async ({ page }) => {
  await page.goto('/livros');
  await expect(page.locator('.atlas-tabs')).toHaveCount(0);
});

test('a ficha de um livro mostra ficha, histórias relacionadas e por que ler', async ({ page }) => {
  await page.goto('/livros#as-barbas-do-imperador');

  // Books open in the history-style detail panel, not in the native catalog dialog.
  const dialog = page.locator('#atlas-book-detail [role="dialog"]');
  await expect(dialog).toBeVisible();
  await expect(page.locator('#atlas-dialog-title')).toContainText('As Barbas do Imperador');
  await expect(dialog.locator('.atlas-dialog-section')).toHaveCount(3);
  await expect(dialog).toContainText('Ficha');
  await expect(dialog).toContainText('Na História do Brasil');
  await expect(dialog.locator('a[href="/historia/segundo-reinado"]')).toBeVisible();
  await expect(dialog).toContainText('Por que ler');
  // Este livro não tem capa local: a ficha abre sem o bloco da capa.
  await expect(dialog.locator('.atlas-dialog-book-cover')).toHaveCount(0);
  await expect(dialog.locator('.atlas-book-card-image, .atlas-book-card-fallback')).toHaveCount(0);
  await expect(dialog.locator('.atlas-axis-row')).toHaveCount(0);
  await expect(dialog.locator('.atlas-nearby-item')).toHaveCount(0);

  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
});

test('a ficha de um livro com capa local mostra a capa', async ({ page }) => {
  await page.goto('/livros#1808-laurentino-gomes');
  const dialog = page.locator('#atlas-book-detail [role="dialog"]');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('.atlas-dialog-book-cover.has-cover img'))
    .toHaveAttribute('src', '/assets/livros/capas/1808-laurentino-gomes.jpg');
});

test.describe('filtros no celular', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  for (const path of ['/livros', '/partidos']) {
    test(`${path} abre o painel de filtros visível e tocável`, async ({ page }) => {
      await page.goto(path);
      const toggle = page.locator('.atlas-filter-accordion > summary').filter({ visible: true }).first();
      await toggle.scrollIntoViewIfNeeded();
      await toggle.tap();

      const panel = page.locator('.atlas-filter-accordion[open] .atlas-filters');
      // O <details> não pode cortar o painel suspenso (antes a regra global de cards aplicava overflow: hidden).
      await expect(page.locator('.atlas-filter-accordion[open]')).toHaveCSS('overflow', 'visible');
      // O accordion anima a abertura: mede depois que o painel cresce.
      await expect.poll(async () => (await panel.boundingBox())?.height ?? 0).toBeGreaterThan(100);
      const box = await panel.boundingBox();
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(390);

      const option = panel.locator('button').nth(1);
      await option.tap();
      await expect(option).toHaveAttribute('aria-pressed', 'true');
    });
  }
});

test('/ideologias vira guia conceitual e aponta para o catálogo', async ({ page }) => {
  await page.goto('/ideologias');

  await expect(page.locator('h1')).toHaveText('Entenda as ideias antes de escolher os rótulos.');
  await expect(page.locator('#atlas-grid')).toHaveCount(0);
  await expect(page.locator('#atlas-dialog')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Explorar o catálogo', exact: true })).toHaveAttribute('href', '/catalogo-politico?catalogo=ideologias');
  await expect(page.getByRole('link', { name: 'Fazer o teste político' })).toHaveAttribute('href', '/teste-politico');
  await expect(page.locator('#atalhos .ideology-card')).toHaveCount(5);
});
