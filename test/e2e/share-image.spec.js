const { expect, test } = require('@playwright/test');

test('reader can switch between newspaper and editorial share-image styles', async ({ page }) => {
  const stories = [{
    category: 'Brasil',
    title: 'Uma notícia de teste com manchete editorial',
    summary: 'Este resumo confirma que o novo cartão usa uma composição com texto e foto.',
    source: 'Agência de Notícias',
    image: { url: '/assets/og-image.png', credit: 'Novoklimov' },
    publishedAt: '25/11/2026',
    url: 'https://example.com/noticia'
  }];
  await page.route('**/api/news**', async route => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ date: '25/11/2026', issueNumber: 68, stories })
    });
  });
  await page.goto('/edicoes');
  await page.locator('#noticia-1 .share-trigger').click();

  const dialog = page.locator('dialog.share-dialog');
  await dialog.locator('.share-format').filter({ hasText: 'Imagem' }).click();
  const image = dialog.locator('.share-image-preview');
  await expect.poll(() => image.evaluate(node => [node.naturalWidth, node.naturalHeight])).toEqual([1080, 1350]);
  await expect(dialog.locator('[name="share-image-style"][value="newspaper"]')).toBeChecked();
  await expect(dialog.locator('[name="share-image-color-mode"][value="original"]')).toBeChecked();

  await dialog.locator('.share-image-style-options .share-format').filter({ hasText: 'Editorial' }).click();
  await expect.poll(() => image.evaluate(node => [node.naturalWidth, node.naturalHeight])).toEqual([1080, 1440]);

  await page.reload();
  await page.locator('#noticia-1 .share-trigger').click();
  await expect(dialog.locator('[name="share-image-style"][value="editorial"]')).toBeChecked();
  await expect.poll(() => image.evaluate(node => [node.naturalWidth, node.naturalHeight])).toEqual([1080, 1440]);
});

test('image color choices appear only when theme or palette differs from defaults', async ({ page }) => {
  await page.route('**/api/news**', async route => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        date: '25/11/2026',
        stories: [{ title: 'Manchete de teste', summary: 'Resumo de teste.', url: 'https://example.com/noticia' }]
      })
    });
  });
  await page.goto('/edicoes');
  await page.locator('#noticia-1 .share-trigger').click();

  const dialog = page.locator('dialog.share-dialog');
  await dialog.locator('.share-format').filter({ hasText: 'Imagem' }).click();
  await expect(dialog.locator('.share-image-color-modes')).toBeHidden();

  await page.keyboard.press('Escape');
  await page.evaluate(() => localStorage.setItem('site-palette', 'orange'));
  await page.reload();
  await page.locator('#noticia-1 .share-trigger').click();
  await expect(dialog.locator('.share-image-color-modes')).toBeVisible();
  await expect(dialog.locator('.share-image-color-note')).toContainText('cor de destaque e o tema');
});

test('share image colors can follow the page theme or stay at the original design', async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('theme')) localStorage.setItem('theme', 'dark');
    if (!localStorage.getItem('site-palette')) localStorage.setItem('site-palette', 'blue');
  });
  await page.route('**/api/news**', async route => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        date: '25/11/2026',
        issueNumber: 68,
        stories: [{
          category: 'Brasil',
          title: 'Manchete para verificar o tema ativo no PNG compartilhado',
          summary: 'Resumo de teste para verificar as cores da imagem nos dois estilos.',
          source: 'Agência de Notícias',
          image: { url: '/assets/og-image.png', credit: 'Redação' },
          url: 'https://example.com/noticia'
        }]
      })
    });
  });
  await page.goto('/edicoes');
  await page.locator('#noticia-1 .share-trigger').click();

  const dialog = page.locator('dialog.share-dialog');
  const image = dialog.locator('.share-image-preview');
  const pixelAt = (x, y) => image.evaluate((img, point) => {
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const context = canvas.getContext('2d');
    context.drawImage(img, 0, 0);
    return [...context.getImageData(point.x, point.y, 1, 1).data].slice(0, 3);
  }, { x, y });
  await dialog.locator('.share-format').filter({ hasText: 'Imagem' }).click();
  await dialog.locator('.share-image-style-options .share-format').filter({ hasText: 'Editorial' }).click();
  await expect(dialog.locator('.share-image-color-modes')).toBeVisible();
  await expect.poll(() => image.evaluate(node => node.naturalHeight)).toBe(1440);
  expect(await pixelAt(2, 2)).toEqual([96, 165, 250]);
  // Seguindo o tema, o fundo é o --bg-container do modo escuro (#161d27).
  expect(await pixelAt(1079, 1439)).toEqual([22, 29, 39]);

  await dialog.locator('.share-image-color-mode-options .share-format').filter({ hasText: 'Design original' }).click();
  await expect.poll(() => pixelAt(2, 2)).toEqual([52, 168, 154]);
  expect(await pixelAt(1079, 1439)).toEqual([0, 0, 0]);

  await page.evaluate(() => {
    localStorage.setItem('theme', 'light');
    localStorage.setItem('site-palette', 'orange');
  });
  await page.reload();
  await page.locator('#noticia-1 .share-trigger').click();
  await expect.poll(() => image.evaluate(node => node.naturalHeight)).toBe(1440);
  await expect(dialog.locator('[name="share-image-color-mode"][value="original"]')).toBeChecked();
  expect(await pixelAt(2, 2)).toEqual([7, 91, 82]);
  expect(await pixelAt(1079, 1439)).toEqual([255, 255, 255]);

  await dialog.locator('.share-image-color-mode-options .share-format').filter({ hasText: 'Seguir tema' }).click();
  await expect.poll(() => image.evaluate(node => node.naturalHeight)).toBe(1440);
  expect(await pixelAt(2, 2)).toEqual([198, 93, 22]);
  expect(await pixelAt(1079, 1439)).toEqual([255, 255, 255]);

  await dialog.locator('.share-image-color-mode-options .share-format').filter({ hasText: 'Design original' }).click();
  await expect.poll(() => image.evaluate(node => node.naturalHeight)).toBe(1440);
  expect(await pixelAt(2, 2)).toEqual([7, 91, 82]);
  expect(await pixelAt(1079, 1439)).toEqual([255, 255, 255]);
});

test('newspaper share image keeps its printed-paper design in dark mode', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('theme', 'dark');
    localStorage.setItem('site-palette', 'blue');
    localStorage.setItem('kn-share-image-style', 'newspaper');
  });
  await page.route('**/api/news**', async route => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        date: '25/11/2026',
        issueNumber: 68,
        stories: [{ category: 'Brasil', title: 'Manchete de jornal', summary: 'Resumo de teste.', url: 'https://example.com/noticia' }]
      })
    });
  });
  await page.goto('/edicoes');
  await page.locator('#noticia-1 .share-trigger').click();

  const dialog = page.locator('dialog.share-dialog');
  const image = dialog.locator('.share-image-preview');
  await dialog.locator('.share-format').filter({ hasText: 'Imagem' }).click();
  await expect.poll(() => image.evaluate(node => node.naturalHeight)).toBe(1350);
  const pixels = () => image.evaluate(img => {
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const context = canvas.getContext('2d');
    context.drawImage(img, 0, 0);
    const at = (x, y) => [...context.getImageData(x, y, 1, 1).data].slice(0, 3);
    return [at(540, 40), at(70, 215)];
  });
  const average = color => color.reduce((total, channel) => total + channel, 0) / 3;

  // Por padrão o Jornal fica no design original, mesmo no modo escuro.
  await expect(dialog.locator('[name="share-image-color-mode"][value="original"]')).toBeChecked();
  await expect(dialog.locator('.share-image-color-note')).toBeVisible();
  const [paper, rule] = await pixels();
  expect(average(paper)).toBeGreaterThan(180);
  expect(average(rule)).toBeLessThan(80);

  // "Seguir tema" usa o fundo escuro e a cor de destaque escolhida (azul).
  await dialog.locator('.share-image-color-mode-options .share-format').filter({ hasText: 'Seguir tema' }).click();
  // Espera o cartão novo (durante a troca a prévia fica sem imagem e lê como preto).
  await expect.poll(async () => (await pixels())[1]).toEqual([96, 165, 250]);
  expect(average((await pixels())[0])).toBeLessThan(40);

  // A escolha do Jornal não altera a do Editorial e é lembrada.
  await page.reload();
  await page.locator('#noticia-1 .share-trigger').click();
  await expect(dialog.locator('[name="share-image-color-mode"][value="theme"]')).toBeChecked();
});
