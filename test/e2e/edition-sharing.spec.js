const { expect, test } = require('@playwright/test');

async function expectShareDialog(page, selector, title, permalink, dialogTitle = 'Compartilhar notícia') {
  await page.locator(selector).click();
  const dialog = page.locator('dialog.share-dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('.share-dialog-title')).toHaveText(dialogTitle);
  await expect(dialog.locator('.share-dialog-story')).toHaveText(title);
  await expect(dialog.locator('#share-preview')).toHaveValue(new RegExp(permalink));
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
}

test('daily digest can be shared from its card and full edition', async ({ page }) => {
  const digest = {
    date: '2026-11-25',
    issueNumber: 68,
    title: 'O Dia em Perspectiva — edição de teste',
    preheader: 'Um resumo dos principais acontecimentos do dia.',
    watchNext: ['Acompanhar a votação.'],
    stories: [{
      category: 'Brasil',
      title: 'Notícia individual do resumo diário',
      summary: 'Resumo da notícia individual.',
      source: 'Agência de Notícias',
      image: { url: '/assets/og-image.png', credit: 'Redação' },
      url: 'https://example.com/noticia'
    }]
  };
  await page.route('**/api/daily-digests**', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ digest, digests: [digest] })
  }));

  await page.goto('/resumo-diario');
  // O resumo diário leva ao resumo semanal.
  await expect(page.locator('.daily-weekly-hook a[href="/semanal"]')).toBeVisible();
  await expectShareDialog(page, '#weekly-current-slot .share-trigger', digest.title, '\\/resumo-diario\\?data=2026-11-25', 'Compartilhar edição');

  await page.goto('/resumo-diario?data=2026-11-25');
  await expectShareDialog(page, '.weekly-hero-actions .share-trigger', digest.title, '\\/resumo-diario\\?data=2026-11-25', 'Compartilhar edição');
  await expectShareDialog(page, '.weekly-story-actions .share-trigger', digest.stories[0].title, '#noticia-1');
});

test('daily digest opens with the same intro sent by e-mail', async ({ page }) => {
  const digest = {
    date: '2026-12-30', issueNumber: 90, title: 'Edição com abertura', preheader: 'Linha fina do dia.',
    intro: 'Sabe aquele parente que briga com meio mundo na ceia e, mesmo assim, confirma presença no seu Réveillon?\nHoje tem <b>tarifa</b> e tecnologia.',
    watchNext: [],
    stories: [{ category: 'Mundo', title: 'Primeira notícia', summary: 'Resumo da notícia.' }]
  };
  let current = digest;
  await page.route('**/api/daily-digests**', route => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify({ digest: current, digests: [current] })
  }));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/resumo-diario?data=2026-12-30');
  const intro = page.locator('.weekly-article > .weekly-intro');
  await expect(intro.locator('p')).toHaveText(['Sabe aquele parente que briga com meio mundo na ceia e, mesmo assim, confirma presença no seu Réveillon?', 'Hoje tem <b>tarifa</b> e tecnologia.']);
  await expect(page.locator('.weekly-article > :first-child')).toHaveClass('weekly-intro');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT, fullPage: true });

  // Edições antigas, sem abertura, seguem direto para as notícias.
  current = { ...digest, intro: '' };
  await page.reload();
  await expect(page.locator('.weekly-story')).toHaveCount(1);
  await expect(intro).toHaveCount(0);
});

test('weekly edition can be shared from its card and full edition', async ({ page }) => {
  const edition = {
    slug: 'semana-de-teste',
    editionNumber: 42,
    title: 'A Semana em Foco — edição de teste',
    subtitle: 'A semana em contexto',
    weekStart: '2026-11-02',
    weekEnd: '2026-11-08',
    intro: 'Um resumo dos principais acontecimentos da semana.',
    analysis: 'A análise dos acontecimentos da semana.',
    sections: [{
      title: 'Política',
      intro: 'O que marcou a política nesta semana.',
      stories: [{
        title: 'Notícia individual da edição semanal',
        summary: 'Resumo da notícia individual.',
        source: 'Agência de Notícias',
        imageUrl: '/assets/og-image.png',
        url: 'https://example.com/noticia'
      }]
    }]
  };
  await page.route('**/api/weekly-editions**', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ edition, editions: [edition] })
  }));

  await page.goto('/semanal');
  await expectShareDialog(page, '#weekly-current-slot .share-trigger', edition.title, '\\/semanal\\?slug=semana-de-teste', 'Compartilhar edição');

  await page.goto('/semanal?slug=semana-de-teste');
  await expectShareDialog(page, '.weekly-hero-actions .share-trigger', edition.title, '\\/semanal\\?slug=semana-de-teste', 'Compartilhar edição');
  await expectShareDialog(page, '.weekly-story-actions .share-trigger', edition.sections[0].stories[0].title, '#materia-1');
});

test('editorial image of a digest edition is a cover with its headlines, not a news card', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('kn-share-image-style', 'editorial'));
  const digest = {
    date: '2026-11-25',
    issueNumber: 68,
    title: 'O Dia em Perspectiva — edição de teste',
    preheader: 'Um resumo dos principais acontecimentos do dia.',
    stories: [1, 2, 3, 4, 5, 6].map(index => ({
      category: 'Brasil',
      title: 'Manchete número ' + index + ' do resumo diário',
      summary: 'Resumo da notícia ' + index + '.',
      image: { url: '/assets/og-image.png', credit: 'Redação' },
      url: 'https://example.com/noticia-' + index
    }))
  };
  await page.route('**/api/daily-digests**', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ digest, digests: [digest] })
  }));
  await page.goto('/resumo-diario?data=2026-11-25');

  const dialog = page.locator('dialog.share-dialog');
  const image = dialog.locator('.share-image-preview');
  const pixel = () => image.evaluate(img => {
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const context = canvas.getContext('2d');
    context.drawImage(img, 0, 0);
    return [...context.getImageData(540, 200, 1, 1).data].slice(0, 3);
  });

  await page.locator('.weekly-hero-actions .share-trigger').click();
  await dialog.locator('.share-format').filter({ hasText: 'Imagem' }).click();
  await expect(image).toHaveAttribute('alt', 'Prévia da capa da edição com as manchetes');
  await expect.poll(() => image.evaluate(node => node.naturalHeight)).toBe(1440);
  // Sem foto no topo: a capa da edição mantém o fundo liso abaixo do cabeçalho.
  expect(await pixel()).toEqual([255, 255, 255]);

  await page.keyboard.press('Escape');
  await page.locator('.weekly-story-actions .share-trigger').first().click();
  await expect(image).toHaveAttribute('alt', 'Prévia da notícia como cartão editorial');
  await expect.poll(() => image.evaluate(node => node.naturalHeight)).toBe(1440);
  await expect.poll(pixel).not.toEqual([255, 255, 255]);
});
