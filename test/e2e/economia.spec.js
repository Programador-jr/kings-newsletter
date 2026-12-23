const { expect, test } = require('@playwright/test');

const mockSharedApis = async page => {
  await page.route('**/api/updates/active', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ update: null })
  }));
  await page.route('**/api/news', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      date: '20/10/2026',
      stories: [{
        category: 'Economia',
        title: 'Exemplo de notícia econômica',
        summary: 'Resumo de teste.',
        context: 'Contexto de teste.',
        source: 'Fonte de teste',
        publishedAt: '20/10/2026',
        url: 'https://example.com/economia'
      }]
    })
  }));
  await page.route('https://api.bcb.gov.br/**', route => {
    const url = new URL(route.request().url());
    const rows = url.searchParams.has('dataInicial')
      ? [
          { data: '16/10/2025', valor: '12.00' },
          { data: '16/09/2026', valor: '14.50' },
          { data: '16/10/2026', valor: '15.00' }
        ]
      : [{ data: '16/10/2026', valor: '15.00' }];
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(rows) });
  });
  await page.route('https://apisidra.ibge.gov.br/**', route => {
    const url = new URL(route.request().url());
    const table = url.pathname.match(/\/t\/(\d+)/)?.[1];
    const variable = table === '4099' ? 'Taxa de desocupação' : table === '1737' ? 'IPCA - Variação mensal' : 'Taxa de variação do PIB';
    const value = table === '4099' ? '5,8' : table === '1737' ? '0,4' : '0,5';
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([{ D3N: '2º trimestre 2026', V: 'Valor' }, { D3N: '2º trimestre 2026', V: value, Variável: variable }])
    });
  });
};

test('página de economia apresenta indicadores, explicações e fontes oficiais', async ({ page }) => {
  await mockSharedApis(page);
  await page.goto('/economia');
  await expect(page.getByRole('heading', { name: 'Entenda os números da economia.' })).toBeVisible();
  await expect(page.locator('#site-sidebar')).toHaveCount(1);
  await expect(page.locator('#sidebar-toggle')).toHaveCount(1);
  await expect(page.locator('#back-to-top')).toHaveCount(1);
  await expect(page.locator('.site-sidebar-nav a[href="/economia"]')).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('.live-indicator')).toHaveCount(6);
  await expect(page.getByRole('button', { name: /Entenda o indicador/ })).toHaveCount(6);
  await expect(page.locator('#indicator-ipca-mensal-value')).toContainText('0,40%');
  await expect(page.locator('#indicator-pib-value')).toContainText('0,50%');
  await expect(page.getByRole('heading', { name: 'Como funciona o arcabouço fiscal?' })).toBeVisible();
  await expect(page.locator('#economy-news')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Como a Selic afeta seu bolso?' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'A Selic não é a taxa do seu empréstimo' })).toBeVisible();
  await expect(page.locator('#basket-result')).toContainText('210,00');
  await expect(page.locator('#loan-interest')).toContainText('Juros estimados');
});

test('gráfico de economia permite percorrer as observações pelo teclado', async ({ page }) => {
  await mockSharedApis(page);
  await page.goto('/economia');
  await page.getByRole('tab', { name: 'Séries oficiais' }).click();
  const chart = page.locator('#economy-history-chart');
  await expect(chart.locator('.economy-chart-area')).toHaveCount(1);
  await chart.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(chart).toHaveAttribute('aria-label', /16\/09\/2026, 14,50 % a\.a\./);
});

test('página de economia adapta a grade para dispositivos móveis', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockSharedApis(page);
  await page.goto('/economia');
  await expect(page.locator('.economy-indicator')).toHaveCount(6);
  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    page: document.documentElement.scrollWidth
  }));
  expect(dimensions.page).toBeLessThanOrEqual(dimensions.viewport + 1);
});

test('indicadores abrem explicações em pop-up acessível', async ({ page }) => {
  await mockSharedApis(page);
  await page.goto('/economia');
  const firstIndicatorButton = page.getByRole('button', { name: /Entenda o indicador/ }).first();
  await firstIndicatorButton.click();
  await expect(page.locator('#economy-modal')).toHaveClass(/detail-panel/);
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Taxa Selic' })).toBeVisible();
  const dialog = page.locator('.detail-panel-dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('.economy-modal-block h3')).toHaveText(['O que é', 'Como interpretar', 'O número do cartão']);
  // Em telas grandes a janela fica no meio da página.
  await dialog.evaluate((node) => Promise.all(node.getAnimations().map((animation) => animation.finished)));
  const box = await dialog.boundingBox();
  expect(Math.abs(box.y + box.height / 2 - page.viewportSize().height / 2)).toBeLessThan(3);
  await page.getByRole('button', { name: 'Fechar explicação' }).click();
  await expect(page.getByRole('dialog')).not.toBeVisible();
  await firstIndicatorButton.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).not.toBeVisible();
  await expect(firstIndicatorButton).toBeFocused();
});

test('simuladores recalculam resultados e juros totais ao alterar os valores', async ({ page }) => {
  await mockSharedApis(page);
  await page.goto('/economia');
  await page.locator('#basket-inflation').fill('10');
  await expect(page.locator('#basket-result')).toContainText('220,00');
  await page.getByRole('tab', { name: 'Empréstimo' }).click();
  await page.locator('#loan-rate').fill('3');
  await expect(page.locator('#loan-interest')).toContainText('Juros estimados: R$');
  await page.getByRole('tab', { name: 'Limite de despesa' }).click();
  // O <select> é aprimorado pelo seletor pesquisável (option-picker.js).
  await page.locator('.economy-picker-field .picker-trigger').click();
  await page.getByRole('option', { name: /Não cumpriu a meta/ }).click();
  await expect(page.locator('#fiscal-target')).toHaveValue('no');
  await expect(page.locator('#fiscal-result')).toContainText('1,5%');
});

test('o laboratório mostra uma atividade por vez, com abas', async ({ page }) => {
  await mockSharedApis(page);
  await page.goto('/economia');
  const lab = page.getByRole('tablist', { name: 'Exemplos do laboratório' });
  await expect(lab.getByRole('tab')).toHaveCount(5);
  await expect(page.locator('#price-lab-title')).toBeVisible();
  await expect(page.locator('#compound-title')).toBeHidden();
  await lab.getByRole('tab', { name: 'Juros compostos' }).click();
  await expect(page.locator('#compound-title')).toBeVisible();
  await expect(page.locator('#price-lab-title')).toBeHidden();
  await page.keyboard.press('ArrowRight');
  await expect(lab.getByRole('tab', { name: 'Dinheiro público' })).toBeFocused();
  await expect(page.locator('#money-flow-title')).toBeVisible();
  // As calculadoras têm as próprias abas e não mudam junto.
  await expect(page.locator('#basket-title')).toBeVisible();
});

test('um link da pesquisa abre a aba da atividade procurada', async ({ page }) => {
  await mockSharedApis(page);
  await page.goto('/economia#purchasing-title');
  await expect(page.locator('#purchasing-title')).toBeInViewport();
  await expect(page.locator('#price-lab-title')).toBeHidden();
});
