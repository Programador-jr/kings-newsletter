const { expect, test } = require('@playwright/test');

const routes = [
  '/',
  '/edicoes',
  '/historia',
  '/presidentes',
  '/politica',
  '/ideologias',
  '/livros',
  '/teste-politico',
  '/resultado-politico',
  '/catalogo-politico',
  '/comparar',
  '/valores',
  '/fascismo-nazismo',
  '/politicas-publicas',
  '/tres-poderes',
  '/cargos-publicos',
  '/como-funciona-estado',
  '/arrecadacao',
  '/impostometro',
  '/gastometro',
  '/gastos-publicos',
  '/gastos-parlamentares',
  '/como-fiscalizar',
  '/sobre',
  '/subscription-status.html?status=confirmed',
  '/not-found'
];

test('desktop menu opens as a dropdown below the header without covering the full page', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/', { waitUntil: 'domcontentloaded' });

  const header = page.locator('.site-header');
  const openButton = page.locator('#sidebar-toggle');
  const primaryLinks = page.locator('.header-primary-links a');
  const launcher = page.getByRole('dialog', { name: 'Todas as seções' });

  await expect(page.locator('#site-sidebar')).toBeHidden();
  await expect(page.locator('.site-bottom-nav')).toBeHidden();
  await expect(page.locator('#header-search-toggle')).toHaveCount(0);
  await expect(openButton).toBeVisible();
  await expect(openButton).toContainText('Menu');
  await expect(primaryLinks).toHaveCount(5);
  await expect(primaryLinks.first()).toBeVisible();
  await expect(page.locator('.header-nav-actions #theme-toggle')).toBeVisible();
  await expect(page.locator('.header-nav-actions #site-palette-toggle')).toBeVisible();

  await openButton.click();
  await expect(launcher).toBeVisible();
  await expect(openButton).toHaveAttribute('aria-expanded', 'true');
  await expect(openButton).toContainText('Fechar');
  await expect(launcher.locator('#site-launcher-search')).toBeFocused();

  const headerBox = await header.boundingBox();
  const box = await launcher.boundingBox();
  expect(box.width).toBe(1280);
  expect(box.y).toBeGreaterThanOrEqual(Math.floor(headerBox.height) - 2);
  expect(box.height).toBeLessThan(900 - headerBox.height);

  await expect(launcher.locator('.site-launcher-tile--wide[href="/edicoes"]')).toBeVisible();
  await expect(launcher.locator('.site-launcher-tile--wide[href="/teste-politico"]')).toBeVisible();
  await expect(launcher.locator('.site-launcher-tile[href="/semanal"]')).toBeVisible();
  await expect(launcher.locator('.site-launcher-family .site-launcher-tile[href="https://kingsnewsletter.com/finance"]')).toBeVisible();

  const search = launcher.locator('#site-launcher-search');
  await search.fill('Impostômetro');
  await expect(launcher.locator('.site-launcher-tile[href="/impostometro"]')).toBeVisible();
  await expect(launcher.locator('.site-launcher-tile[href="/semanal"]')).toBeHidden();

  await page.keyboard.press('Escape');
  await expect(launcher).toBeHidden();
  await expect(openButton).toHaveAttribute('aria-expanded', 'false');
  await expect(openButton).toContainText('Menu');

  // Clicar fora do dropdown também fecha o menu no desktop.
  await openButton.click();
  await expect(launcher).toBeVisible();
  await page.mouse.click(640, 880);
  await expect(launcher).toBeHidden();
  await expect(openButton).toHaveAttribute('aria-expanded', 'false');
});

test('os atalhos de catálogo abrem as páginas dedicadas', async ({ page }) => {
  const dedicatedPages = [
    ['/personalidades', 'Personalidades'],
    ['/paises', 'Países e regimes'],
    ['/partidos', 'Partidos'],
    ['/comparar', 'Comparar perfis']
  ];
  for (const [path, label] of dedicatedPages) {
    await page.goto(path);
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await page.locator('#sidebar-toggle').click();
    const activeLink = page.locator(`#site-launcher a[href="${path}"]`);
    await expect(activeLink).toContainText(label);
    await expect(activeLink).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('#site-launcher a[href="/catalogo-politico"]')).not.toHaveAttribute('aria-current', 'page');
    await page.keyboard.press('Escape');
  }

  await page.goto('/valores');
  await expect(page).toHaveURL(/catalogo-politico\?catalogo=valores$/);
  await page.locator('#sidebar-toggle').click();
  await expect(page.locator('#site-launcher a[href="/catalogo-politico"]')).toHaveAttribute('aria-current', 'page');
});

test('dropdown menu works on tablets', async ({ page }) => {
  for (const route of ['/subscription-status.html?status=confirmed', '/not-found']) {
    await page.setViewportSize({ width: 900, height: 844 });
    await page.goto(route, { waitUntil: 'domcontentloaded' });

    const openButton = page.locator('#sidebar-toggle');
    const launcher = page.getByRole('dialog', { name: 'Todas as seções' });

    await expect(page.locator('#site-sidebar'), route).toBeHidden();
    await expect(page.locator('.site-bottom-nav'), route).toBeHidden();
    await expect(openButton, route).toBeVisible();
    await expect(openButton, route).toContainText('Menu');
    await openButton.click();
    await expect(launcher, route).toBeVisible();
    await expect(openButton, route).toHaveAttribute('aria-expanded', 'true');
    const box = await launcher.boundingBox();
    expect(box.height).toBeLessThan(844);

    await page.keyboard.press('Escape');
    await expect(launcher, route).toBeHidden();
    await expect(openButton, route).toHaveAttribute('aria-expanded', 'false');
  }
});

test('bottom navbar replaces the hamburger on phones', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/historia', { waitUntil: 'domcontentloaded' });

  const bottomNav = page.getByRole('navigation', { name: 'Navegação inferior' });
  const more = page.locator('#site-bottom-more');
  const launcher = page.getByRole('dialog', { name: 'Todas as seções' });

  await expect(bottomNav).toBeVisible();
  await expect(page.locator('#sidebar-toggle')).toBeHidden();
  // No celular, tema e cores saem do cabeçalho e ficam no Explorar.
  await expect(page.locator('.header-nav-actions #theme-toggle')).toBeHidden();
  await expect(page.locator('.header-nav-actions #site-palette-toggle')).toBeHidden();

  // Destinos fixos: início, perspectiva, impostômetro e história, com o + no meio.
  await expect(bottomNav.locator('[data-bottom-route]')).toHaveCount(4);
  for (const route of ['/', '/resumo-diario', '/impostometro', '/historia']) {
    await expect(bottomNav.locator(`a[data-bottom-route="${route}"]`)).toHaveCount(1);
  }
  await expect(bottomNav.locator('a[href="/historia"]')).toHaveAttribute('aria-current', 'page');
  await expect(more.locator('i')).toHaveClass(/fa-plus/);
  await expect(more).not.toHaveClass(/active/);

  // O botão Explorar abre as outras seções na tela toda e vira um X com o nome Fechar.
  await expect(more.locator('.site-bottom-more-label')).toHaveText('Explorar');
  await more.click();
  await expect(launcher).toBeVisible();
  await expect(more).toHaveAttribute('aria-expanded', 'true');
  await expect(more.locator('i')).toHaveClass(/fa-xmark/);
  await expect(launcher.locator('.site-launcher-tile[href="/ideologias"] .site-launcher-icon')).toBeVisible();
  await expect(more.locator('.site-bottom-more-label')).toHaveText('Fechar');
  await expect(launcher.locator('.site-launcher-tile[href="/historia"]')).toHaveCount(0);
  // Atalhos em destaque e descrição em cada seção.
  await expect(launcher.locator('.site-launcher-tile--wide[href="/teste-politico"]')).toBeVisible();
  await expect(launcher.locator('.site-launcher-tile[href="/ideologias"] .site-launcher-desc')).toHaveText('Esquerda, direita e além');
  // A busca filtra as seções sem depender de acento.
  await launcher.locator('#site-launcher-search').fill('tres poderes');
  await expect(launcher.locator('.site-launcher-tile[href="/tres-poderes"]')).toBeVisible();
  await expect(launcher.locator('.site-launcher-tile[href="/ideologias"]')).toBeHidden();
  await launcher.locator('#site-launcher-search').fill('');
  const box = await launcher.boundingBox();
  expect(box.width).toBe(390);
  expect(box.height).toBe(844);
  await more.click();
  await expect(launcher).toBeHidden();
  await expect(more).toHaveAttribute('aria-expanded', 'false');
  await expect(more).toBeFocused();

  await more.click();
  await page.keyboard.press('Escape');
  await expect(launcher).toBeHidden();
  await expect(more).toBeFocused();

  // Ao abrir uma seção pelo lançador, o botão do meio assume o ícone dela.
  await more.click();
  await launcher.locator('.site-launcher-tile[href="/ideologias"]').click();
  await expect(page).toHaveURL(/\/ideologias$/);
  await expect(more).toHaveClass(/active/);
  await expect(more.locator('i')).toHaveClass(/fa-scale-balanced/);
  await expect(more).toHaveAttribute('aria-label', /Ideologias/);

  await more.click();
  await launcher.getByRole('button', { name: 'Ocean Blue' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-palette', 'blue');
  await launcher.getByRole('button', { name: 'Escuro' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(launcher.getByRole('button', { name: 'Escuro' })).toHaveAttribute('aria-pressed', 'true');

  await page.goto('/impostometro', { waitUntil: 'domcontentloaded' });
  await expect(bottomNav.locator('a[href="/impostometro"]')).toHaveAttribute('aria-current', 'page');
  await expect(more.locator('i')).toHaveClass(/fa-plus/);

  await page.goto('/edicoes', { waitUntil: 'domcontentloaded' });
  const navTop = await bottomNav.evaluate(nav => nav.getBoundingClientRect().top);
  const historyBottom = await page.locator('.history-toggle').evaluate(button => button.getBoundingClientRect().bottom);
  expect(historyBottom).toBeLessThanOrEqual(navTop);
});

test('editions search stays visible on small screens and only on editions', async ({ page }) => {
  for (const width of [320, 390, 768, 1024]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/edicoes', { waitUntil: 'domcontentloaded' });
    const search = page.locator('#search-input');
    await expect(search, `${width}px`).toBeVisible();
    const menuButton = width <= 768 ? '#site-bottom-more' : '#sidebar-toggle';
    await expect(page.locator(menuButton), `${width}px`).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `${width}px`).toBeLessThanOrEqual(0);
  }

  await page.goto('/comparar', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#search-input')).toBeHidden();
});

test('theme choice is available in the desktop header and persists across pages', async ({ page }) => {
  await page.goto('/');

  const themeToggle = page.locator('#theme-toggle');
  await expect(themeToggle).toHaveAttribute('aria-pressed', 'false');
  await themeToggle.click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  await page.goto('/sobre');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('.header-nav-actions #theme-toggle')).toBeVisible();

  await page.locator('#theme-toggle').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('theme and color changes can be interrupted and respect reduced motion', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const html = page.locator('html');
  for (const reducedMotion of ['no-preference', 'reduce']) {
    await page.emulateMedia({ reducedMotion });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/historia');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.locator('#site-bottom-more').click();
    const launcher = page.locator('#site-launcher');
    await expect(launcher).toHaveClass(/is-open/);
    // Toques em sequência, sem esperar a animação: vale o último de cada controle.
    await launcher.evaluate(async panel => {
      const press = selector => panel.querySelector(selector).click();
      const wait = () => new Promise(resolve => setTimeout(resolve, 80));
      press('[data-palette-choice="blue"]'); await wait();
      press('[data-palette-choice="red"]'); await wait();
      press('[data-theme-choice="dark"]'); press('[data-theme-choice="light"]'); await wait();
      press('[data-theme-choice="dark"]');
    });
    await expect(html).toHaveAttribute('data-palette', 'red');
    await expect(html).toHaveAttribute('data-theme', 'dark');
    await expect(html).not.toHaveClass(/appearance-changing/);
    expect(await page.evaluate(() => [localStorage.getItem('theme'), localStorage.getItem('site-palette')])).toEqual(['dark', 'red']);
  }
  expect(errors).toEqual([]);
});

test('back-to-top button is shared by every page', async ({ page }) => {
  for (const route of routes) {
    await page.goto(route, { waitUntil: 'domcontentloaded' });
    const expectedButtonCount = route === '/edicoes' ? 0 : 1;
    await expect(page.locator('#back-to-top'), route).toHaveCount(expectedButtonCount);
  }

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/historia', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => {
    document.body.style.minHeight = '1800px';
    window.scrollTo(0, 700);
  });

  const backToTop = page.getByRole('button', { name: 'Voltar ao topo' });
  await expect(backToTop).toBeVisible();
  await backToTop.click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});

test('accordion animation is available wherever accordions appear', async ({ page }) => {
  for (const route of routes) {
    await page.goto(route, { waitUntil: 'domcontentloaded' });
    const pageHasAccordions = await page.locator('details').count() > 0;
    if (pageHasAccordions) {
      expect(await page.evaluate(() => typeof window.accordionMotion?.setOpen)).toBe('function');
    }
  }

  for (const route of ['/historia', '/politicas-publicas', '/tres-poderes']) {
    await page.goto(route, { waitUntil: 'domcontentloaded' });
    const accordion = page.locator('details').first();
    const summary = accordion.locator(':scope > summary');

    await expect(accordion, route).toBeVisible();
    await summary.click();
    await expect(accordion, route).toHaveAttribute('open', '');
    await summary.click();
    await expect.poll(() => accordion.evaluate(element => element.open), { timeout: 3000 }).toBe(false);
  }
});
