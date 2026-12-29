const { test, expect } = require('@playwright/test');

const directComparison =
  '/comparar?perfis=ideologias:social-democracia,paises:brasil,personalidades:angela-davis';

test('comparação direta mostra os 12 eixos e a compatibilidade par a par', async ({ page }) => {
  await page.goto(directComparison);

  await expect(page.locator('.compare-profile')).toHaveCount(3);
  await expect(page.locator('.compare-profile .compare-name')).toHaveText([
    'Social-democracia',
    'Brasil',
    'Angela Davis'
  ]);
  await expect(page.locator('#compare-results')).toBeVisible();
  await expect(page.locator('#compare-axes .axis-row')).toHaveCount(12);
  await expect(page.locator('#compare-axes .axis-row-marker')).toHaveCount(36);
  await expect(page.locator('#compare-axes .axis-row-poles .axis-icon')).toHaveCount(24);
  await expect(page.locator('#compare-axes .axis-row-help')).toHaveCount(12);
  await expect(page.locator('#compare-axes .axis-row-values li')).toHaveCount(36);
  await expect(page.locator('#compare-compass .compare-compass-body')).toHaveCount(1);
  await expect(page.locator('.compare-pair')).toHaveCount(3);
  await expect(page.locator('.compare-pair-score')).toHaveCount(3);
  await expect(page.locator('#compare-summary')).toContainText('Social-democracia');
  await expect(page.locator('#compare-summary')).toContainText('Brasil');
  await expect(page.locator('#compare-summary')).toContainText('Angela Davis');
  await expect(page).toHaveURL(
    /perfis=ideologias:social-democracia,paises:brasil,personalidades:angela-davis/
  );
});

test('busca, teclado e limite de três perfis', async ({ page }) => {
  await page.goto('/comparar');
  await expect(page.locator('#compare-workbench')).toHaveAttribute('aria-busy', 'false');

  await expect(page.locator('.compare-slot')).toHaveCount(3);
  const input = page.locator('#compare-search');
  await page.keyboard.press('/');
  await expect(input).toBeFocused();
  await expect(page.locator('#compare-options')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(input).toHaveAttribute('aria-expanded', 'false');

  await input.fill('brasil');
  await expect(page.locator('#compare-options')).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');

  await expect(page.locator('.compare-profile')).toHaveCount(1);
  await expect(page.locator('.compare-profile .compare-name').first()).toHaveText('Brasil');
  await expect(page.locator('#compare-empty')).toBeVisible();
  await expect(page.locator('#compare-results')).toBeHidden();
  await expect(page).toHaveURL(/perfis=paises:brasil/);

  await input.fill('social-democracia');
  await expect(page.locator('#compare-options .compare-option-name').first()).toContainText(
    'Social-democracia'
  );
  await page.keyboard.press('Enter');
  await expect(page.locator('.compare-profile')).toHaveCount(2);
  await expect(page.locator('#compare-results')).toBeVisible();

  await input.fill('angela');
  await page.locator('#compare-options .compare-option').first().click();
  await expect(page.locator('.compare-profile')).toHaveCount(3);
  await expect(page.locator('#compare-picker')).toBeHidden();
  await expect(page.locator('#compare-limit')).toBeVisible();
  await expect(page.locator('#compare-axes .axis-row')).toHaveCount(12);
  await expect(page.locator('.compare-pair')).toHaveCount(3);
  await expect(page).toHaveURL(/perfis=paises:brasil,ideologias:social-democracia/);
  await expect(page).toHaveURL(/personalidades:angela-davis/);

  await page.locator('.compare-profile-remove').first().click();
  await expect(page.locator('.compare-profile')).toHaveCount(2);
  await expect(page.locator('#compare-picker')).toBeVisible();
  await expect(page.locator('#compare-limit')).toBeHidden();
  await expect(page).not.toHaveURL(/paises:brasil/);
});

test('fichas do catálogo apontam para o comparador', async ({ page }) => {
  const cases = [
    {
      url: '/catalogo-politico?catalogo=ideologias#social-democracia',
      token: 'ideologias:social-democracia',
      shell: '.catalog-profile-shell'
    },
    {
      url: '/paises#brasil',
      token: 'paises:brasil',
      shell: '.catalog-profile-shell'
    },
    {
      url: '/paises#uniao-sovietica',
      token: 'regimes:uniao-sovietica',
      shell: '.catalog-profile-shell'
    },
    {
      url: '/personalidades#angela-davis',
      token: 'personalidades:angela-davis',
      shell: '.catalog-profile-shell'
    },
    {
      url: '/partidos#pt',
      token: 'partidos:pt',
      shell: '.catalog-profile-shell'
    },
    {
      url: '/catalogo-politico?catalogo=valores#valor-democracia',
      token: 'valores:democracia',
      shell: '.atlas-dialog-shell'
    }
  ];

  for (const entry of cases) {
    await page.goto(entry.url);
    await expect(page.locator(entry.shell), entry.url).toBeVisible();
    const link = page.locator('#catalog-dialog .catalog-profile-actions a').first();
    await expect(link, entry.url).toHaveAttribute(
      'href',
      `/comparar?perfis=${entry.token}`
    );
  }

  await page.goto('/catalogo-politico?catalogo=ideologias#social-democracia');
  await page.locator('#catalog-dialog .catalog-profile-actions a').first().click();
  await expect(page).toHaveURL(/\/comparar\?perfis=ideologias:social-democracia/);
  await expect(page.locator('.compare-profile')).toHaveCount(1);
  await expect(page.locator('#compare-empty')).toBeVisible();
});

test('fichas de proximidade abrem sem sair da comparação', async ({ page }) => {
  await page.goto('/comparar?perfis=ideologias:social-democracia,personalidades:angela-davis');

  await page.getByRole('tab', { name: 'Pessoas' }).click();
  const link = page.locator('#compare-personalities .compare-near-link').first();
  await expect(link).toBeVisible();
  const currentUrl = page.url();
  await link.click();

  await expect(page).toHaveURL(currentUrl);
  await expect(page.locator('#catalog-dialog')).toBeVisible();
  await expect(page.locator('#catalog-dialog .catalog-profile-shell')).toBeVisible();
  await expect(page.locator('#catalog-dialog h1')).not.toHaveText('');
  await page.locator('#catalog-dialog .catalog-profile-close').click();
  await expect(page.locator('#catalog-dialog')).toBeHidden();
  await expect(page.locator('#compare-personalities .compare-near-link').first()).toHaveText('Ver ficha');
});

test('explicação de cada eixo abre na própria comparação', async ({ page }) => {
  await page.goto('/comparar?perfis=ideologias:social-democracia,personalidades:angela-davis');

  await page.locator('#compare-axes .axis-row-help').first().click();
  await expect(page).toHaveURL(/comparar\?perfis=/);
  await expect(page.locator('#compare-axis-dialog')).toBeVisible();
  await expect(page.locator('#compare-axis-dialog-title')).toHaveText('Sobre o eixo Estrutura');

  // Em telas grandes a janela fica no meio da página.
  const dialog = page.locator('#compare-axis-dialog');
  await dialog.evaluate((node) => Promise.all(node.getAnimations().map((animation) => animation.finished)));
  const box = await dialog.boundingBox();
  expect(Math.abs(box.y + box.height / 2 - page.viewportSize().height / 2)).toBeLessThan(3);
  await expect(page.locator('.compare-axis-dialog-poles')).toContainText('Federal');
  await expect(page.locator('.compare-axis-dialog-poles')).toContainText('Unitário');
});

test('links no formato antigo abrem a mesma comparação', async ({ page }) => {
  await page.goto(
    '/comparar?items=personality:renan-santos,personality:lula-da-silva'
  );

  await expect(page.locator('.compare-profile')).toHaveCount(2);
  await expect(page.locator('.compare-profile .compare-name')).toHaveText([
    'Renan Santos',
    'Luiz Inácio Lula da Silva'
  ]);
  await expect(page.locator('#compare-results')).toBeVisible();
  await expect(page).toHaveURL(
    /perfis=personalidades:renan-santos,personalidades:lula/
  );

  await page.goto('/comparar?items=ideology:social-democracia,country:brasil');
  await expect(page.locator('.compare-profile .compare-name')).toHaveText([
    'Social-democracia',
    'Brasil'
  ]);
  await expect(page).toHaveURL(
    /perfis=ideologias:social-democracia,paises:brasil/
  );
});

test('conceitos com perfil parcial comparam apenas os eixos definidos', async ({ page }) => {
  await page.goto('/comparar?perfis=valores:democracia,ideologias:social-democracia');

  await expect(page.locator('#compare-axes .axis-row')).toHaveCount(12);
  await expect(page.locator('#compare-axes .axis-row-marker')).toHaveCount(15);
  await expect(page.locator('#compare-axes .axis-row-values .is-unknown')).toHaveCount(9);
  await expect(page.locator('.compare-pair-note')).toContainText('3 de 12 eixos em comum');
  await expect(page.locator('#compare-axes .axis-row-values .is-unknown').first()).toContainText(
    'Sem posição'
  );
});

test('o comparador responde no mobile e no tema escuro', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/comparar?perfis=ideologias:social-democracia,regimes:uniao-sovietica');

  await expect(page.locator('.compare-profile')).toHaveCount(2);
  await expect(page.locator('#compare-axes .axis-row')).toHaveCount(12);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
  expect(overflow).toBeLessThanOrEqual(1);

  // No celular, o tema fica no Explorar da navbar inferior.
  await page.locator('#site-bottom-more').click();
  await page.locator('#site-launcher [data-theme-choice="dark"]').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.locator('#site-bottom-more').click();

  await expect(page.locator('.compare-profile').first()).toBeVisible();
  await expect(page.locator('.compare-legend')).toContainText('União Soviética');
});

test('seções de proximidade mostram ideologia, países, personalidades e partidos', async ({ page }) => {
  await page.goto('/comparar?items=personality:renan-santos,personality:lula-da-silva');

  await expect(page.locator('.compare-common-ideology')).toContainText('Centrismo Social');
  await expect(page.locator('.compare-common-ideology')).toContainText('97%');
  await expect(page.locator('.compare-ideology-card')).toHaveCount(2);
  await expect(page.locator('.compare-ideology-card .compare-ideology-copy h4')).toHaveText([
    'Atlantismo',
    'Socialismo democrático'
  ]);

  const currentCountries = page.locator('#compare-countries .compare-near-info h4');
  await expect(currentCountries).toHaveText(['Ucrânia', 'África do Sul']);
  await expect(page.locator('#compare-countries .compare-near-also')).toHaveCount(2);
  await expect(page.locator('#compare-countries.compare-near-grid .compare-near-card')).toHaveCount(2);
  await expect(page.locator('#compare-personalities.compare-near-grid .compare-near-card')).toHaveCount(2);
  await expect(page.locator('#compare-parties.compare-near-grid .compare-near-card')).toHaveCount(2);

  await page.getByRole('tab', { name: 'Países' }).click();
  await page.locator('#compare-country-tabs [data-mode="historical"]').click();
  await expect(page.locator('#compare-country-tabs [data-mode="historical"]')).toHaveAttribute(
    'aria-pressed',
    'true'
  );
  await expect(currentCountries).toHaveText(['Roma Republicana', 'Chile de Allende']);

  await expect(page.locator('#compare-personalities .compare-near-info h4')).toHaveText([
    'Alex Karp',
    'Zohran Mamdani'
  ]);

  const currentParties = page.locator('#compare-parties .compare-near-info h4');
  await expect(currentParties).toHaveText([
    'Partido Missão (MISSÃO)',
    'Partido dos Trabalhadores'
  ]);
  await page.getByRole('tab', { name: 'Partidos' }).click();
  await page.locator('#compare-party-tabs [data-mode="historical"]').click();
  await expect(currentParties).toHaveText([
    'Liberais italianos (Giolitti)',
    'Mencheviques'
  ]);
});

test('valores e bússola acompanham os perfis selecionados', async ({ page }) => {
  await page.goto('/comparar?items=personality:renan-santos,personality:lula-da-silva');

  await expect(page.locator('.compare-value-family')).toHaveCount(6);
  const firstFamily = page.locator('.compare-value-family').first();
  await expect(firstFamily).toContainText('Política');
  await expect(firstFamily.locator('.compare-value-pick-value')).toHaveText([
    'Monarquismo Constitucional',
    'Democracia'
  ]);

  const immigrationFamily = page.locator('.compare-value-family').nth(3);
  await expect(immigrationFamily).toContainText('Imigração');
  await expect(immigrationFamily.locator('.compare-value-pick-value')).toHaveText([
    'Equilíbrio',
    'Multiculturalismo'
  ]);

  await expect(page.locator('.compare-compass-grid .compare-compass-marker')).toHaveCount(2);
  await expect(page.locator('.compare-compass-strip .compare-compass-marker')).toHaveCount(2);
  await expect(page.locator('.compare-compass-legend li')).toHaveCount(2);
  await expect(page.locator('.compare-compass-legend')).toContainText('Renan Santos');
  await expect(page.locator('.compare-compass-legend')).toContainText('Luiz Inácio Lula da Silva');
  await expect(page.locator('.compare-compass-chart')).toHaveAttribute(
    'aria-label',
    /Renan Santos, 65% à direita.*Luiz Inácio Lula da Silva, 21% à direita/
  );
  await expect(page.locator('.compare-pair-score').first()).toHaveText('57,1%');
});

test('Lula fica mais próximo do PT do que do PDT', async ({ page }) => {
  // Regressão do caso que motivou a calibração: o vetor antigo aproximava
  // Lula do PDT e o afastava do próprio PT.
  await page.goto('/comparar?perfis=personalidades:lula,partidos:pt,partidos:pdt');

  const pairs = page.locator('.compare-pair');
  await expect(pairs).toHaveCount(3);
  await expect(pairs.nth(0)).toContainText('Luiz Inácio Lula da Silva');
  await expect(pairs.nth(0)).toContainText('Partido dos Trabalhadores');
  await expect(pairs.nth(0).locator('.compare-pair-score')).toHaveText('99,3%');
  await expect(pairs.nth(1)).toContainText('Partido Democrático Trabalhista');
  await expect(pairs.nth(1).locator('.compare-pair-score')).toHaveText('96,1%');
});

test('comparação pronta, busca por tipo e sugestões levam ao resultado', async ({ page }) => {
  await page.goto('/comparar');
  await expect(page.locator('.compare-starter')).toHaveCount(4);
  await page.getByRole('button', { name: /Dois países/ }).click();
  await expect(page.locator('.compare-profile .compare-name')).toHaveText(['Brasil', 'Estados Unidos']);
  await expect(page.locator('#compare-empty')).toBeHidden();
  await expect(page.locator('#compare-results')).toBeVisible();
  await expect(page.locator('#compare-options')).toBeHidden();

  await page.getByRole('button', { name: 'Começar de novo' }).click();
  await expect(page.locator('.compare-profile')).toHaveCount(0);
  await expect(page.locator('#compare-options')).toBeHidden();

  // O filtro de tipo vale para a lista aberta e para a busca.
  await page.getByRole('button', { name: 'Partidos', exact: true }).click();
  await expect(page.locator('#compare-options .compare-option')).toHaveCount(9);
  await expect(page.locator('#compare-options .compare-option-type').filter({ hasNotText: 'Partido' })).toHaveCount(0);
  await page.locator('#compare-options .compare-option').first().click();
  await expect(page.locator('.compare-starter')).toHaveCount(4);
  await page.locator('.compare-starter').last().click();
  await expect(page.locator('.compare-profile')).toHaveCount(2);
  await expect(page.locator('#compare-results')).toBeVisible();
});

test('o resultado mostra uma parte por vez, também pelo teclado', async ({ page }) => {
  await page.goto('/comparar?perfis=ideologias:social-democracia,paises:brasil');
  const visible = page.locator('#compare-results [role="tabpanel"]:visible');
  await expect(visible).toHaveCount(1);
  await expect(visible).toHaveAttribute('id', 'compare-axes-section');
  await page.getByRole('tab', { name: 'Os 12 eixos' }).press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Ideologia' })).toBeFocused();
  await expect(visible).toHaveCount(1);
  await expect(visible).toHaveAttribute('id', 'compare-ideology');
});

test('no celular, a comparação pronta desce até o resultado', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/comparar');
  await page.getByRole('button', { name: /Dois países/ }).click();
  await expect(page.locator('#compare-results-title')).toBeInViewport();
  await expect(page.locator('.compare-pair-score')).toBeInViewport();
});
