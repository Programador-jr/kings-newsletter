const { expect, test } = require('@playwright/test');

// "Continue de onde parou": teste político, estudos e abertura do app instalado.

const answerQuestions = async (page, count) => {
  const autoAdvance = page.locator('#quiz-auto-advance');
  for (let index = 0; index < count; index += 1) {
    await page.locator('.quiz-answer-option').nth(1).click();
    if (!(await autoAdvance.isChecked())) await page.locator('#quiz-next').click();
    await expect(page.locator('#quiz-progress-label')).toHaveText(`Pergunta ${index + 2} de 36`);
  }
};

test('o teste político continua de onde parou depois de recarregar', async ({ page }) => {
  await page.goto('/teste-politico');
  await page.locator('.quiz-length').first().click();
  await page.getByRole('button', { name: 'Começar o teste' }).click();
  await expect(page.locator('#quiz-question-view')).toBeVisible();
  await answerQuestions(page, 4);

  await page.reload();
  const resume = page.locator('.quiz-resume');
  await expect(resume).toBeVisible();
  await expect(resume).toContainText('4 de 42 respondidas');
  await resume.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.locator('#quiz-progress-label')).toHaveText('Pergunta 5 de 36');

  // A página inicial mostra o teste na fileira e leva direto à pergunta.
  await page.goto('/');
  const card = page.locator('.continue-card.is-quiz');
  await expect(card).toContainText('4 de 42 respondidas');
  await card.locator('.continue-card-link').click();
  await expect(page.locator('#quiz-progress-label')).toHaveText('Pergunta 5 de 36');
});

test('começar do zero apaga o progresso salvo', async ({ page }) => {
  await page.goto('/teste-politico');
  await page.locator('.quiz-length').first().click();
  await page.getByRole('button', { name: 'Começar o teste' }).click();
  await answerQuestions(page, 2);
  await page.reload();
  await page.locator('.quiz-resume').getByRole('button', { name: 'Começar do zero' }).click();
  await expect(page.locator('.quiz-resume')).toHaveCount(0);
  await page.goto('/');
  await expect(page.locator('.continue-card.is-quiz')).toHaveCount(0);
});

test('páginas de estudo oferecem voltar ao ponto de leitura', async ({ page }) => {
  await page.goto('/historia');
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => window.scrollTo(0, (document.documentElement.scrollHeight - innerHeight) * 0.4));
  await expect.poll(() => page.evaluate(() => localStorage.getItem('kn:continue'))).toContain('/historia');

  await page.goto('/');
  await expect(page.locator('.continue-row')).toBeVisible();
  await expect(page.locator('.continue-card:not(.is-quiz) .continue-card-kicker')).toHaveText('História');

  await page.goto('/historia');
  const pill = page.locator('.continue-pill');
  await expect(pill).toBeVisible();
  await pill.getByRole('button', { name: /Continuar de onde parou/ }).click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(500);
});

test('o resultado oferece link para copiar e comparação com o próprio resultado', async ({ page }) => {
  await page.goto('/resultado-politico?est=55&rep=57&pod=41.8&imi=28.7&dip=61.3&int=70&eco=60&con=71&com=47&rel=90&mor=38.8&tec=31.3');
  await expect(page.getByRole('button', { name: /Copiar link/ })).toBeVisible();
  // Um resultado compartilhado de outra pessoa, com o próprio salvo neste navegador.
  const own = await page.evaluate(() => {
    const encode = (values) => {
      let binary = '';
      new TextEncoder().encode(JSON.stringify(values)).forEach((byte) => { binary += String.fromCharCode(byte); });
      return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
    };
    const mine = encode([60, 40, 55, 45, 50, 50, 65, 35, 40, 60, 30, 70]);
    localStorage.setItem('kn:quiz:result', JSON.stringify({ perfil: mine, t: Date.now() }));
    return { mine, friend: encode([20, 80, 30, 70, 40, 60, 50, 50, 60, 40, 70, 30]) };
  });
  await page.goto(`/resultado-politico?perfil=${own.friend}&v=2`);
  await expect(page.locator('#results-eyebrow')).toHaveText(/compartilhado/);
  await page.getByRole('link', { name: 'Comparar com o meu resultado' }).click();
  await expect(page.locator('#results-eyebrow')).toHaveText(/Seu resultado/);
  await expect(page.locator('#comparar .quiz-compare-profile')).toContainText(['Seu perfil', 'Resultado do link']);
});

test('o app instalado abre com a animação completa da coroa', async ({ page }) => {
  await page.addInitScript(() => {
    const original = window.matchMedia.bind(window);
    window.matchMedia = (query) => query.includes('display-mode: standalone')
      ? { matches: true, media: query, addEventListener() {}, removeEventListener() {} }
      : original(query);
  });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const overlay = page.locator('#page-loading-overlay');
  await expect(overlay).toHaveClass(/is-splash/);
  await page.waitForTimeout(1000);
  await expect(overlay).not.toHaveClass(/is-hidden/);
  await expect(overlay).toHaveClass(/is-hidden/, { timeout: 4000 });

  // A abertura vale uma vez por sessão do app.
  await page.goto('/historia', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#page-loading-overlay')).not.toHaveClass(/is-splash/);
});

test('o Dia em Perspectiva guarda o ponto de cada edição e a entrada leva de volta a ela', async ({ page }) => {
  const stories = Array.from({ length: 14 }, (_, index) => ({
    category: index % 2 ? 'Brasil' : 'Mundo',
    title: `Notícia ${index + 1} do resumo`,
    summary: 'Resumo da notícia. '.repeat(40),
    context: 'Contexto da notícia. '.repeat(20),
    source: 'Agência'
  }));
  const digest = { date: '2026-12-05', issueNumber: 70, title: 'Resumo de teste', preheader: 'Prévia', stories };
  await page.route('**/api/daily-digests**', route => route.fulfill({ json: { digest, digests: [digest] } }));

  await page.goto('/resumo-diario?data=2026-12-05');
  await expect(page.locator('#noticia-14')).toBeVisible();
  await page.waitForFunction(() => document.querySelector('script[src="/js/continue-reading.js"]'));
  await page.evaluate(() => document.getElementById('noticia-7').scrollIntoView());
  await expect.poll(() => page.evaluate(() => localStorage.getItem('kn:continue'))).toContain('/resumo-diario?data=2026-12-05');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('kn:continue'))['/resumo-diario?data=2026-12-05']);
  expect(saved.area).toBe('O Dia em Perspectiva');
  // O progresso conta até o fim do texto, não até o arquivo abaixo dele.
  expect(saved.percent).toBeGreaterThan(0.3);
  expect(saved.percent).toBeLessThan(0.8);

  // A entrada da seção oferece voltar à edição que ficou pela metade.
  await page.goto('/resumo-diario');
  const pill = page.locator('.continue-pill');
  await expect(pill).toContainText('Continuar de onde parou');
  await pill.locator('a.continue-pill-resume').click();
  await expect(page).toHaveURL(/\/resumo-diario\?data=2026-12-05/);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(1000);

  // A página inicial também mostra o resumo na fileira.
  await page.goto('/');
  await expect(page.locator('.continue-card').filter({ hasText: 'O Dia em Perspectiva' })).toBeVisible();
});
