const fs = require('node:fs');
const { expect, test } = require('@playwright/test');

const legacyProfileQuery = 'est=55&rep=57&pod=41.8&imi=28.7&dip=61.3&int=70&eco=60&con=71&com=47&rel=90&mor=38.8&tec=31.3';

test('o questionário curto calcula o perfil e abre o resultado completo', async ({ page }) => {
  await page.goto('/teste-politico');

  await expect(page.locator('.quiz-length')).toHaveCount(3);
  await page.locator('.quiz-length').first().click();
  await expect(page.locator('#quiz-length-detail')).toContainText('36 perguntas');
  await page.getByRole('button', { name: 'Começar o teste' }).click();
  await expect(page.locator('#quiz-progress-label')).toHaveText('Pergunta 1 de 36');
  await page.locator('#quiz-auto-advance').evaluate((element) => { element.checked = false; });

  for (let index = 0; index < 36; index += 1) {
    await page.locator('#quiz-answers .quiz-answer-option').nth(2).click();
    await page.locator('#quiz-next').click();
  }

  await expect(page.locator('#quiz-progress-label')).toHaveText('Identificando seu arquétipo');
  await expect(page.locator('#quiz-progress-percent')).toHaveText('1 de 6');
  await expect(page.locator('#quiz-axis-label')).toHaveText('Sociedade');
  await expect(page.locator('#quiz-question')).toHaveText('A sociedade deve se apoiar em quê?');
  await expect(page.locator('.quiz-question-number')).toHaveText('01');
  await expect(page.locator('.quiz-archetype-option')).toHaveCount(6);
  await expect(page.locator('.quiz-archetype-letter')).toHaveText(['A', 'B', 'C', 'D', 'E', 'F']);
  await expect(page.locator('#quiz-progress-segments span')).toHaveCount(13);
  await expect(page.locator('#quiz-progress-segments span').last()).toHaveClass(/is-partial/);
  await expect(page.locator('#quiz-auto-advance-label')).toBeHidden();
  await expect(page.locator('#quiz-help-button')).toBeHidden();
  await expect(page.locator('#quiz-swap')).toBeHidden();

  await page.locator('.quiz-archetype-option').nth(3).click();
  await expect(page.locator('#quiz-progress-percent')).toHaveText('2 de 6');
  await expect(page.locator('#quiz-axis-label')).toHaveText('Poder');

  // Voltar preserva a resposta; da primeira pergunta, retorna à última afirmação.
  await page.locator('#quiz-back').click();
  await expect(page.locator('#quiz-progress-percent')).toHaveText('1 de 6');
  await expect(page.locator('.quiz-archetype-option').nth(3).locator('input')).toBeChecked();
  await page.locator('#quiz-back').click();
  await expect(page.locator('#quiz-progress-label')).toHaveText('Pergunta 36 de 36');
  await expect(page.locator('#quiz-next')).toContainText('Ver meu perfil');

  // Retomar o arquétipo mantém a escolha, e clicar na mesma opção avança.
  await page.locator('#quiz-next').click();
  await expect(page.locator('#quiz-progress-percent')).toHaveText('1 de 6');
  await expect(page.locator('.quiz-archetype-option').nth(3).locator('input')).toBeChecked();
  await page.locator('.quiz-archetype-option').nth(3).click();
  await expect(page.locator('#quiz-progress-percent')).toHaveText('2 de 6');

  // Responder avança para a próxima pergunta de arquétipo.
  await page.locator('.quiz-archetype-option').nth(1).click();
  await expect(page.locator('#quiz-progress-percent')).toHaveText('3 de 6');
  await expect(page.locator('#quiz-axis-label')).toHaveText('Economia');
  await expect(page.locator('.quiz-archetype-option')).toHaveCount(6);
  await page.locator('.quiz-archetype-option').first().click();

  await expect(page.locator('#quiz-progress-percent')).toHaveText('4 de 6');
  await expect(page.locator('#quiz-axis-label')).toHaveText('Mundo');
  await page.locator('.quiz-archetype-option').nth(2).click();

  await expect(page.locator('#quiz-progress-percent')).toHaveText('5 de 6');
  await expect(page.locator('#quiz-axis-label')).toHaveText('Tecnologia');
  await page.locator('.quiz-archetype-option').nth(2).click();

  await expect(page.locator('#quiz-progress-percent')).toHaveText('6 de 6');
  await expect(page.locator('#quiz-axis-label')).toHaveText('Religião');
  await expect(page.locator('.quiz-archetype-tile')).toHaveCount(7);
  await expect(page.locator('.quiz-archetype-tile.is-wide')).toHaveCount(1);
  await expect(page.locator('.quiz-archetype-tile.is-wide')).toContainText('Sem religião');
  await page.locator('.quiz-archetype-tile.is-wide').click();

  await expect(page).toHaveURL(/\/resultado-politico\?perfil=/);
  await expect(page.locator('#quiz-results')).toBeVisible();
  await expect(page.locator('#results-empty')).toBeHidden();
  await expect(page.locator('#eixos-resultado .axis-row')).toHaveCount(12);
  await expect(page.locator('#bussola')).toBeVisible();
  await expect(page.locator('#bussola .quiz-compass-grid > span:not(.quiz-compass-x)')).toHaveCount(81);
  await expect(page.locator('#bussola .quiz-compass-strip > span:not(.quiz-compass-x)')).toHaveCount(9);
  await expect(page.locator('#bussola .quiz-compass-sentence')).toContainText('com valores sociais');
  await expect(page.locator('#results-toc a[href="#bussola"]')).toHaveCount(1);
  const tocLabels = await page.locator('#results-toc a').allTextContents();
  expect(tocLabels.map((label) => label.replace(/\s+/g, ' ').trim())).toEqual(['12 eixos', 'Bússola', 'Espectros', 'Distinção', 'Arquétipo', 'Valores', 'Ideologias', 'Personalidades', 'Áreas', 'Países', 'Mapa', 'Conflitos', 'Partidos', 'Candidato', 'País ideal', 'Governo ideal', 'Livros', 'Análise', 'Comparar', 'Imagens']);
  // O índice tem todas as seções, na ordem da página.
  const tocTargets = await page.locator('#results-toc a').evaluateAll((links) => links.map((link) => link.hash.slice(1)));
  const sectionOrder = await page.locator('#quiz-results > section[id]').evaluateAll((nodes) => nodes.map((node) => node.id));
  expect(tocTargets).toEqual(sectionOrder);
  expect(sectionOrder).toEqual([
    'eixos-resultado',
    'bussola',
    'espectros',
    'assinatura',
    'arquetipo',
    'valores',
    'resultado-ideologias',
    'resultado-figuras',
    'areas',
    'resultado-paises',
    'mapa',
    'conflitos',
    'resultado-partidos',
    'candidato',
    'pais-ideal',
    'governo-ideal',
    'resultado-livros',
    'analise-completa',
    'comparar',
    'resultado-completo'
  ]);
  const economyRow = page.locator('#eixos-resultado .axis-row').filter({
    has: page.locator('.axis-row-name strong', { hasText: 'Economia' })
  });
  await expect(economyRow.locator('.axis-row-percent')).toHaveText('60,5% Público');
  await expect(economyRow.locator('.axis-row-poles span').first()).toHaveText('Público');
  const representationRow = page.locator('#eixos-resultado .axis-row').filter({
    has: page.locator('.axis-row-name strong', { hasText: 'Representação' })
  });
  await expect(representationRow.locator('.axis-row-percent')).toHaveText('Equilibrado');
  await expect(page.locator('.quiz-profile-affinity')).toContainText('Sua ideologia mais próxima');
  await expect(page.locator('.quiz-match-group')).toHaveCount(4);
  await expect(page.locator('.quiz-match-group .section-heading h2').nth(2)).toHaveText('Países mais próximos de você');
  await expect(page.locator('.quiz-match-group .section-heading h2').nth(1)).toHaveText('Personalidades mais próximas de você');
  await expect(page.locator('.quiz-match-group .section-heading h2').nth(3)).toHaveText('Partidos mais próximos de você');
  await expect(page.locator('.quiz-match-group .section-heading h2').nth(0)).toHaveText('Ideologias mais próximas de você');
  await expect(page.locator('.quiz-match-group .section-heading p').nth(2)).toHaveText('Seu perfil comparado com 194 países e regiões de hoje e 114 regimes históricos.');
  await expect(page.locator('.quiz-match-group .section-heading p').nth(1)).toHaveText('Seu perfil comparado com 667 personalidades, separadas entre históricas e atuais.');
  await expect(page.locator('.quiz-match-group .quiz-lead')).toHaveCount(3);
  await expect(page.locator('.quiz-match-card')).toHaveCount(3);
  await expect(page.locator('.quiz-dimensions .quiz-dimension')).toHaveCount(9);
  await expect(page.locator('#espectros .quiz-spectrum-row')).toHaveCount(8);
  await expect(page.locator('#espectros .quiz-spectrum-wedge')).toHaveCount(8);
  await expect(page.locator('#bussola .quiz-compass-readings li')).toHaveCount(3);
  await expect(page.locator('#assinatura .axis-row')).toHaveCount(2);
  await expect(page.locator('#areas .quiz-rank-row')).toHaveCount(8);
  await expect(page.locator('#valores .quiz-value-card')).toHaveCount(6);
  await expect(page.locator('#resultado-livros .quiz-reading-item')).toHaveCount(4);
  await expect(page.locator('#arquetipo .quiz-archetype-poster h3')).toHaveText(/^O /);
  await expect(page.locator('#analise-completa')).toBeVisible();
  await expect(page.locator('#analise-completa .quiz-analysis-module')).toHaveCount(4);
  await expect(page.locator('#analise-completa .axis-row')).toHaveCount(15);

  const areas = page.locator('#areas');
  await expect(areas.locator('.quiz-areas-tab')).toHaveCount(2);
  await expect(areas.getByRole('tab', { name: 'Compatibilidade geral' })).toHaveAttribute('aria-selected', 'true');
  await areas.getByRole('tab', { name: 'Área de atuação' }).click();
  await expect(areas.getByRole('tab', { name: 'Área de atuação' })).toHaveAttribute('aria-selected', 'true');
  await expect(areas.locator('.quiz-panel-title')).toHaveCount(0);
  await expect(areas.locator('.section-heading h2')).toHaveText('Os mais próximos por área de atuação');
  await expect(areas.locator('.quiz-rank-row')).toHaveCount(8);
  const areaLabels = await areas.locator('.quiz-rank-info small').allTextContents();
  expect(new Set(areaLabels).size).toBe(8);

  await areas.getByRole('tab', { name: 'Área de atuação' }).press('ArrowLeft');
  await expect(areas.getByRole('tab', { name: 'Compatibilidade geral' })).toHaveAttribute('aria-selected', 'true');
  await expect(areas.locator('.quiz-areas-panel')).toHaveAttribute('aria-labelledby', 'areas-tab-general');
});

test('o resultado importado mostra eixos, afinidades, leituras e reinício', async ({ page }) => {
  await page.goto(`/resultado-politico?${legacyProfileQuery}`);

  await expect(page.locator('#results-empty')).toBeHidden();
  await expect(page.locator('#results-eyebrow')).toHaveText('Perfil convertido · 12 dimensões');
  await expect(page.locator('#eixos-resultado .axis-row')).toHaveCount(12);
  await expect(page.locator('#quiz-results details')).toHaveCount(0);
  await expect(page.locator('#eixos-resultado .axis-row-help')).toHaveCount(12);
  await expect(page.locator('main')).not.toContainText(/12 ?axes/i);

  await expect(page.locator('#bussola')).toBeVisible();
  await expect(page.locator('#bussola .section-heading p')).toContainText('Leitura calibrada');
  await expect(page.locator('#bussola .section-heading p')).toContainText('Pragmatismo de Direita');
  await expect(page.locator('#bussola .quiz-compass-sentence')).toContainText('com valores sociais');
  await expect(page.locator('#bussola .quiz-compass-sentence')).toContainText('Direita com valores sociais Moderados');
  await expect(page.locator('#bussola .quiz-compass-grid .quiz-compass-x')).toHaveAttribute('style', /left: 66\.8%/);
  await expect(page.locator('#bussola .quiz-compass-mark')).toHaveText('Moderados');
  const stripMarker = page.locator('#bussola .quiz-compass-strip .quiz-compass-x');
  await expect(stripMarker).toHaveAttribute('style', /--cell: 5/);
  const markerCrossCentered = await stripMarker.evaluate((marker) => {
    const cross = marker.querySelector('svg');
    const markerBox = marker.getBoundingClientRect();
    const crossBox = cross.getBoundingClientRect();
    const centeredX = Math.abs((crossBox.left + crossBox.width / 2) - (markerBox.left + markerBox.width / 2)) < 1;
    const centeredY = Math.abs((crossBox.top + crossBox.height / 2) - (markerBox.top + markerBox.height / 2)) < 1;
    return centeredX && centeredY;
  });
  expect(markerCrossCentered).toBe(true);

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Baixar cartão simples' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('meu-perfil-politico.png');
  const downloadPath = await download.path();
  expect(downloadPath).toBeTruthy();
  expect(fs.readFileSync(downloadPath).subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');

  await page.getByRole('button', { name: 'Refazer questionário' }).click();
  await expect(page).toHaveURL('/teste-politico#quiz-politico');
  await expect(page.locator('#quiz-intro, .quiz-intro')).toBeVisible();
});

test('o resultado concentra detalhes em pop-ups com links internos', async ({ page }) => {
  await page.goto(`/resultado-politico?${legacyProfileQuery}`);

  await expect(page.locator('#quiz-results details')).toHaveCount(0);
  const dialog = page.locator('#result-help-dialog');

  const economyRow = page.locator('#eixos-resultado .axis-row').filter({
    has: page.locator('.axis-row-name strong', { hasText: 'Economia' })
  });
  await economyRow.getByRole('button', { name: 'Entender o eixo Economia' }).click();
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('#result-help-dialog-title')).toHaveText('Sobre o eixo Economia');
  await expect(dialog).toContainText('O que mede');
  await expect(dialog.locator('.quiz-help-block h3')).toContainText(['O que mede', 'Público', 'Privado']);
  await expect(dialog.getByRole('link')).toHaveCount(0);
  await page.locator('#result-help-close').click();
  await expect(dialog).not.toBeVisible();

  await page.locator('#bussola').getByRole('button', { name: /Como a bússola é feita/ }).click();
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('#result-help-dialog-title')).toHaveText('Como a bússola é feita');
  await expect(dialog.getByRole('link')).toHaveCount(0);
  await page.locator('#result-help-close').click();
  await expect(dialog).not.toBeVisible();

  const about = page.locator('.quiz-profile-affinity .quiz-profile-about');
  const aboutText = page.locator('.quiz-profile-affinity .quiz-inline-about p');
  await expect(aboutText).toBeHidden();
  await about.click();
  await expect(about).toHaveAttribute('aria-expanded', 'true');
  await expect(aboutText).toBeVisible();
  await expect(dialog).not.toBeVisible();
  await about.click();
  await expect(about).toHaveAttribute('aria-expanded', 'false');
  await expect(aboutText).toBeHidden();

  const ideologyCard = page.locator('#resultado-ideologias .quiz-match-card').first();
  await expect(ideologyCard.locator(':scope > p')).toHaveCount(0);
  await ideologyCard.getByRole('button', { name: `Sobre ${await ideologyCard.locator('h4').innerText()}` }).click();
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('#result-help-dialog-title')).toHaveText(/^Sobre /);
  await page.locator('#result-help-close').click();
  await expect(dialog).not.toBeVisible();
  await expect(page.locator('#quiz-results .quiz-match-card > a[target="_blank"]')).toHaveCount(0);
});

test('cartões, áreas, espectros e linha do tempo abrem só o texto sobre o perfil', async ({ page }) => {
  await page.goto('/resultado-exemplo');
  const dialog = page.locator('#result-help-dialog');

  await expect(page.locator('#quiz-results figcaption')).toHaveCount(0);
  await expect(page.locator('#quiz-results .quiz-match-actions')).toHaveCount(0);
  await expect(page.locator('#quiz-results')).not.toContainText(/Ficha no catálogo|Imagem:|Wikimedia|12 ?axes/i);

  for (const trigger of [
    page.locator('#resultado-paises .quiz-distant button').first(),
    page.locator('#mapa .quiz-map-row').first(),
    page.locator('#resultado-paises .quiz-dimension').first(),
    page.locator('#resultado-figuras .quiz-distant button').first(),
    page.locator('#resultado-figuras .quiz-dimension').first(),
    page.locator('#governo-ideal .quiz-cabinet button').first(),
    page.locator('#resultado-partidos .quiz-dimension').first(),
    page.locator('#areas-panel .quiz-rank-row .quiz-card-about').first(),
    page.locator('#valores .quiz-value-about').first(),
    page.locator('#espectros .quiz-spectrum-row').nth(2),
    page.locator('#analise-completa .quiz-timeline-figure').first(),
    page.locator('#analise-completa .quiz-analysis-place').first()
  ]) {
    await trigger.click();
    await expect(dialog.locator('#result-help-dialog-title')).toHaveText(/^Sobre /);
    await expect(dialog.locator('.quiz-help-block')).toHaveCount(1);
    await expect(dialog.locator('.quiz-help-footer')).toHaveCount(0);
    await expect(dialog).not.toContainText(/proximidade com|Sua afinidade|Imagem:/i);
    await page.locator('#result-help-close').click();
  }
  await expect(page.locator('#espectros .quiz-spectrum-row').nth(2)).toHaveClass(/is-active/);
});

test('países, personalidades e partidos se dividem em abas de hoje e da história', async ({ page }) => {
  await page.goto('/resultado-exemplo');
  for (const [id, tabs] of [['resultado-paises', ['Atuais', 'Históricos']], ['resultado-figuras', ['Históricas', 'Atuais']], ['resultado-partidos', ['Atuais', 'Históricos']]]) {
    const section = page.locator(`#${id}`);
    await expect(section.getByRole('tab')).toHaveText(tabs);
    const name = section.locator('.quiz-lead h3');
    const first = await name.innerText();
    await section.getByRole('tab').nth(1).click();
    await expect(name).not.toHaveText(first);
    await expect(section.locator('.quiz-dimension')).toHaveCount(3);
    await expect(section.locator('.quiz-distant button')).toHaveCount(3);

    const about = section.locator('.quiz-profile-about');
    await expect(section.locator('.quiz-inline-about')).toBeHidden();
    await about.click();
    await expect(section.locator('.quiz-inline-about')).toBeVisible();
    await expect(page.locator('#result-help-dialog')).not.toBeVisible();
  }
});

test('o mapa colore os países e troca de região, e os conflitos usam a mesma régua', async ({ page }) => {
  await page.goto('/resultado-exemplo');
  const map = page.locator('#mapa');
  await map.scrollIntoViewIfNeeded();
  await expect(map.locator('.quiz-map-row')).toHaveCount(5);
  await expect(map.locator('path[data-country="brasil"]')).toHaveAttribute('data-level', /^[1-5]$/);
  await map.locator('path[data-country="brasil"]').hover();
  await expect(map.locator('.quiz-map-tooltip')).toHaveText(/^Brasil: \d/);

  await map.getByRole('button', { name: 'Oceania' }).click();
  await expect(map.locator('.quiz-map-summary')).toContainText('Na Oceania, o país mais próximo de você é');
  await expect(map.locator('.quiz-map-row')).toHaveCount(2);

  await expect(page.locator('#conflitos .axis-row')).toHaveCount(6);
  await expect(page.locator('#conflitos .quiz-conflict-flags')).toHaveCount(12);
  await expect(page.locator('#conflitos .axis-row').first().locator('.axis-row-poles')).toHaveText('MultipolarOcidente');
});

test('cada arquétipo tem imagem própria no resultado e no pop-up', async ({ page }) => {
  await page.goto('/resultado-exemplo');
  const section = page.locator('#arquetipo');
  const dialog = page.locator('#result-help-dialog');

  await expect(section.locator('.quiz-archetype-poster h3')).toHaveText(/^O /);
  await expect(section.locator('.quiz-archetype-post')).toHaveCount(4);

  await section.getByRole('button', { name: 'Ver os 11 arquétipos' }).click();
  const posts = dialog.locator('.quiz-archetype-post');
  await expect(posts).toHaveCount(11);
  const statuses = await posts.locator('img').evaluateAll((images) => Promise.all(images.flatMap((image) => {
    const small = image.getAttribute('src');
    return [small, small.replace('-480', '')];
  }).map(async (src) => (await fetch(src)).status)));
  expect(statuses).toEqual(Array(22).fill(200));

  await posts.nth(1).click();
  await expect(dialog.locator('.quiz-archetype-cover img')).toBeVisible();
});

test('todas as leituras por eixo usam a mesma régua e a linha do tempo segue a história', async ({ page }) => {
  await page.goto('/resultado-exemplo');

  await expect(page.locator('#assinatura .axis-row')).toHaveCount(2);
  await expect(page.locator('#analise-completa .quiz-analysis-module').nth(0).locator('.axis-row')).toHaveCount(12);
  await expect(page.locator('#analise-completa .quiz-analysis-module').nth(1).locator('.axis-row')).toHaveCount(3);
  await expect(page.locator('.quiz-government li')).toHaveCount(4);
  await expect(page.locator('.quiz-timeline h4')).toHaveText([
    'Antiguidade', 'Idade Média', 'Idade Moderna', 'Era das revoluções', 'Guerras mundiais', 'Guerra Fria', 'Mundo contemporâneo'
  ]);
  await expect(page.locator('.quiz-timeline-figure')).toHaveCount(7);
  await expect(page.locator('.quiz-timeline .is-closest')).toHaveCount(1);
});

test('o governo ideal senta uma pessoa por cargo', async ({ page }) => {
  await page.goto('/resultado-exemplo');
  const section = page.locator('#governo-ideal');
  await expect(section.locator('.quiz-cabinet li small')).toHaveText([
    'Líder político', 'Vice-líder político', 'Economia', 'Justiça', 'Defesa',
    'Relações Exteriores', 'Educação e Cultura', 'Trabalho e Direitos Sociais', 'Ciência e Tecnologia'
  ]);
  const names = await section.locator('.quiz-cabinet li strong').allTextContents();
  expect(new Set(names).size).toBe(9);
  await expect(section.locator('.quiz-government li')).toHaveCount(4);
});

test('a comparação aceita o link do resultado de outra pessoa', async ({ page }) => {
  await page.goto('/resultado-exemplo');
  const encode = (values) => Buffer.from(JSON.stringify(values)).toString('base64url');
  const link = `https://kingsnewsletter.com/resultado-politico?perfil=${encode([20, 80, 30, 70, 40, 60, 50, 50, 60, 40, 70, 30])}&v=2`;
  const section = page.locator('#comparar');
  const input = section.getByLabel('Link do resultado');
  const submit = section.getByRole('button', { name: 'Comparar', exact: true });

  await input.fill('https://kingsnewsletter.com/livros');
  await submit.click();
  await expect(section.getByRole('alert')).toContainText('não é de um resultado');
  await expect(section.locator('.quiz-compare-board')).toBeHidden();

  await section.getByLabel('Nome').fill('João');
  await input.fill(link);
  await submit.click();
  await expect(section.locator('.quiz-compare-profile').nth(1)).toContainText('João');
  await expect(section.locator('.axis-row')).toHaveCount(12);

  await input.fill(link);
  await submit.click();
  await expect(section.getByRole('alert')).toContainText('já está na comparação');
});

test('o perfil de referência mantém Distinção e Valores', async ({ page }) => {
  const atlasProfile = 'WzQwLjUsNjUsMzMuNyw0MCwzNSw2NSwzMSw1OC41LDM2LjMsNjQuNSw0Miw2Ny41XQ';
  await page.goto(`/resultado-politico?perfil=${atlasProfile}&v=2`);

  await expect(page.locator('#assinatura .axis-row-name strong').first()).toHaveText('Economia');
  await expect(page.locator('#assinatura .axis-row-name strong').nth(1)).toHaveText('Moral');

  const expectedValues = [
    ['Política', 'Democracia social'],
    ['Política externa', 'Diplomacia moderada'],
    ['Economia', 'Liberal-desenvolvimentismo'],
    ['Imigração', 'Integração cultural'],
    ['Sociedade', 'Moderado secular'],
    ['Tecnologia', 'Modernismo tecnológico']
  ];
  await expect(page.locator('#valores .quiz-value-card')).toHaveCount(expectedValues.length);
  for (let index = 0; index < expectedValues.length; index += 1) {
    const card = page.locator('#valores .quiz-value-card').nth(index);
    await expect(card.locator('.quiz-value-group')).toHaveText(expectedValues[index][0]);
    await expect(card.locator('h3')).toHaveText(expectedValues[index][1]);
    await expect(card.locator('p')).toHaveCount(0);
    await expect(card.getByRole('button', { name: `Sobre ${expectedValues[index][1]}` })).toBeVisible();
    await expect(card.locator('.quiz-value-score')).toContainText('%');
  }

  const valueCard = page.locator('#valores .quiz-value-card').first();
  const valueName = await valueCard.locator('h3').innerText();
  await valueCard.getByRole('button', { name: `Sobre ${valueName}` }).click();
  await expect(page.locator('#result-help-dialog')).toBeVisible();
  await expect(page.locator('#result-help-dialog-title')).toHaveText(`Sobre ${valueName}`);
  await page.locator('#result-help-close').click();
});

test('a seção de comparação busca perfis, cruza os 12 eixos e permite remover', async ({ page }) => {
  const atlasProfile = 'WzQwLjUsNjUsMzMuNyw0MCwzNSw2NSwzMSw1OC41LDM2LjMsNjQuNSw0Miw2Ny41XQ';
  await page.goto(`/resultado-politico?perfil=${atlasProfile}&v=2`);

  const section = page.locator('#comparar');
  await expect(section).toBeVisible();
  await expect(section.locator('.quiz-compare-profile')).toHaveCount(1);
  await expect(section.locator('.quiz-compare-board')).toBeHidden();

  const view = section.getByRole('button', { name: 'Visualizar' });
  await expect(view).toBeDisabled();
  const input = section.getByRole('combobox', { name: 'Personalidade, país ou ideologia' });
  await expect(input).toBeVisible();
  await input.focus();
  await expect(input).toHaveAttribute('aria-expanded', 'true');
  await expect(section.locator('.quiz-compare-option')).toHaveCount(6);
  await input.press('ArrowDown');
  await expect(input).toHaveAttribute('aria-activedescendant', 'compare-option-0');
  await input.press('Escape');
  await expect(input).toHaveAttribute('aria-expanded', 'false');

  await input.fill('Arist');
  await expect(input).toHaveAttribute('aria-expanded', 'true');
  await section.locator('.quiz-compare-option').filter({ hasText: 'Aristóteles' }).first().click();
  await expect(input).toHaveValue('Aristóteles');
  await view.click();
  await expect(section.locator('.quiz-compare-profile')).toHaveCount(2);
  await expect(section.locator('.quiz-compare-profile').nth(1)).toContainText('Aristóteles');
  await expect(section.locator('.quiz-compare-result')).toBeVisible();
  await expect(section.locator('.axis-row')).toHaveCount(12);
  await expect(section.locator('.axis-row').first().locator('.axis-row-marker')).toHaveCount(2);
  await expect(section.locator('.axis-row').first().locator('.axis-row-values li')).toHaveCount(2);
  await expect(section.locator('.quiz-compare-readout-card')).toHaveCount(3);
  await expect(section.locator('.quiz-compare-legend .axis-legend-item')).toHaveCount(2);

  await input.fill('Social-democracia');
  await section.locator('.quiz-compare-option').filter({ hasText: 'Social-democracia' }).first().click();
  await view.click();
  await expect(section.locator('.quiz-compare-profile')).toHaveCount(3);
  await expect(section.locator('.axis-row').first().locator('.axis-row-marker')).toHaveCount(3);
  await expect(input).toBeDisabled();
  await expect(section.locator('.quiz-compare-limit')).toBeVisible();
  await expect(section.locator('.quiz-compare-legend .axis-legend-item')).toHaveCount(3);

  await section.getByRole('button', { name: 'Remover Aristóteles da comparação' }).click();
  await expect(section.locator('.quiz-compare-profile')).toHaveCount(2);
  await expect(input).toBeEnabled();
  await expect(section.locator('.quiz-compare-result')).toBeVisible();

  await section.getByRole('button', { name: 'Remover Social-democracia da comparação' }).click();
  await expect(section.locator('.quiz-compare-profile')).toHaveCount(1);
  await expect(section.locator('.quiz-compare-board')).toBeHidden();
});

test('a seção de perguntas segue o modelo visual com ajuda em modal', async ({ page }) => {
  await page.goto('/teste-politico');
  // A versão completa já vem marcada.
  await expect(page.locator('.quiz-length input:checked')).toHaveValue('standard');
  await page.getByRole('button', { name: 'Começar o teste' }).click();

  await expect(page.locator('#quiz-progress-label')).toHaveText('Pergunta 1 de 60');
  await expect(page.locator('#quiz-progress-percent')).toHaveText('0% concluído');
  await expect(page.locator('.quiz-question-card')).toBeVisible();
  await expect(page.locator('.quiz-answer-option')).toHaveCount(5);
  await expect(page.locator('.quiz-question-number')).toHaveText('01');

  await page.locator('#quiz-help-button').click();
  await expect(page.locator('#quiz-help-dialog')).toBeVisible();
  await expect(page.locator('.quiz-help-block')).toHaveCount(3);
  await expect(page.locator('#quiz-help-dialog')).toContainText('Sobre esta pergunta');
  await page.locator('#quiz-help-close').click();
  await expect(page.locator('#quiz-help-dialog')).not.toBeVisible();

  // Trocar traz outra afirmação do mesmo eixo.
  const question = page.locator('#quiz-question');
  const firstText = await question.textContent();
  const axis = await page.locator('#quiz-axis-label').textContent();
  await page.getByRole('button', { name: 'Trocar' }).click();
  await expect(question).not.toHaveText(firstText);
  await expect(page.locator('#quiz-axis-label')).toHaveText(axis);
  const swapped = await question.textContent();

  await page.locator('#quiz-auto-advance').evaluate((element) => { element.checked = false; });
  await page.locator('.quiz-answer-option').first().click();

  // Voltar da primeira pergunta leva à escolha da versão, com as respostas guardadas.
  await page.locator('#quiz-back').click();
  await expect(page.locator('#quiz-question-view')).toBeHidden();
  await page.locator('.quiz-resume').getByRole('button', { name: 'Continuar' }).click();
  await expect(question).toHaveText(swapped);

  // A pergunta ocupa a tela, sem rolagem, e "Continuar depois" sai guardando tudo.
  for (const size of [{ width: 692, height: 889 }, { width: 390, height: 844 }, { width: 1366, height: 768 }]) {
    await page.setViewportSize(size);
    expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(0);
  }
  await page.locator('#quiz-next').click();
  await page.getByRole('button', { name: 'Continuar depois' }).click();
  await expect(page.locator('#quiz-question-view')).toBeHidden();
  await expect(page.locator('.quiz-resume')).toContainText('1 de 66 respondidas');
});

test('o resultado sem perfil convida a fazer o teste', async ({ page }) => {
  await page.goto('/resultado-politico');

  await expect(page.locator('#results-empty')).toBeVisible();
  await expect(page.locator('#results-empty')).toContainText('Nenhum perfil foi informado');
  await expect(page.locator('#ideology-quiz')).toBeHidden();
  await page.getByRole('link', { name: 'Fazer o teste político' }).click();
  await expect(page).toHaveURL('/teste-politico');
  await expect(page.locator('.quiz-length')).toHaveCount(3);
});

test('o resultado aponta para o catálogo completo sem expandir os perfis', async ({ page }) => {
  await page.goto(`/resultado-politico?${legacyProfileQuery}`);

  const figuresGroup = page.locator('.quiz-match-group').nth(1);
  await expect(figuresGroup.locator('.quiz-all-matches')).toHaveCount(0);
  await expect(figuresGroup.locator('.quiz-lead')).toHaveCount(1);
  await expect(figuresGroup.getByRole('link', { name: 'Ver os 667 no catálogo completo' })).toHaveAttribute('href', '/personalidades');
});

test('o guia explica os doze eixos políticos', async ({ page }) => {
  await page.goto('/teste-politico');

  await expect(page.locator('#guia-eixos')).toBeVisible();
  const tabs = page.locator('#quiz-axis-explorer [role="tab"]');
  const panel = page.locator('#quiz-axis-explorer [role="tabpanel"]');
  await expect(tabs).toHaveCount(12);
  await expect(tabs.first()).toHaveText('Estrutura');
  await expect(tabs.last()).toHaveText('Tecnologia');
  await expect(panel).toContainText('Federal');
  await tabs.last().click();
  await expect(panel).toContainText('Biologia');

  await page.goto('/teste-politico#eixo-economia');
  const economyCard = page.locator('#eixo-economia');
  await expect(economyCard).toBeInViewport();
  await expect(economyCard).toHaveAttribute('aria-selected', 'true');
  await expect(panel).toContainText('Privado');
  const top = await economyCard.evaluate((element) => Math.round(element.getBoundingClientRect().top));
  expect(top).toBeGreaterThan(0);
});

test('a página de exemplo mostra um perfil fictício e não oferece compartilhamento', async ({ page }) => {
  await page.goto('/resultado-exemplo');

  await expect(page.locator('#results-eyebrow')).toHaveText('Exemplo · perfil fictício');
  await expect(page.locator('.results-hero h1')).toHaveText('Exemplo de resultado.');
  await expect(page.locator('#eixos-resultado .axis-row')).toHaveCount(12);
  await expect(page.locator('.quiz-result-actions')).toHaveCount(0);
  await expect(page.locator('.quiz-example-cta a')).toHaveAttribute('href', '/teste-politico#quiz-politico');
  expect(page.url()).toContain('/resultado-exemplo');

  await page.goto('/teste-politico');
  await expect(page.locator('.quiz-example-link')).toHaveAttribute('href', '/resultado-exemplo');
});

test('o resultado usa a cor do marcador da bússola', async ({ page }) => {
  await page.goto('/resultado-exemplo');
  const colors = await page.locator('#quiz-results').evaluate((results) => {
    const background = (selector) => getComputedStyle(results.querySelector(selector)).backgroundColor;
    return [background('#bussola .quiz-compass-grid .quiz-compass-x'), background('.quiz-archetype-hero'), background('.quiz-match-top')];
  });
  expect(new Set(colors).size).toBe(1);
});

test('livros sugeridos vêm da biblioteca e abrem no centro em telas grandes e na base no celular', async ({ page }) => {
  const { livros } = require('../../public/js/data/livros-historia');
  await page.goto('/resultado-exemplo');
  const titles = await page.locator('.quiz-reading-copy strong').allTextContents();
  titles.forEach((title) => expect(livros.some((livro) => livro.titulo === title)).toBe(true));

  await page.locator('.quiz-reading-item').first().click();
  const dialog = page.locator('#result-help-dialog');
  await expect(dialog.getByRole('link', { name: 'Ver na página de livros' })).toHaveAttribute('href', /^\/livros#/);
  await dialog.evaluate((node) => Promise.all(node.getAnimations().map((animation) => animation.finished)));
  const box = await dialog.boundingBox();
  const view = page.viewportSize();
  expect(Math.abs(box.x + box.width / 2 - view.width / 2)).toBeLessThan(10);
  expect(Math.abs(box.y + box.height / 2 - view.height / 2)).toBeLessThan(3);
  expect(box.width).toBeLessThanOrEqual(608);

  // Texto curto: a janela termina logo depois do conteúdo.
  await page.locator('#result-help-close').click();
  await page.locator('#analise-completa .quiz-timeline-figure').first().click();
  await expect(dialog).toBeVisible();
  const gap = await dialog.evaluate((node) => node.getBoundingClientRect().bottom
    - node.querySelector('#result-help-content').getBoundingClientRect().bottom);
  expect(gap).toBeLessThan(40);

  await page.setViewportSize({ width: 390, height: 844 });
  const sheet = await dialog.boundingBox();
  expect(Math.round(sheet.y + sheet.height)).toBe(844);
});

// Baixa a imagem e devolve nome e tamanho lidos do cabeçalho do PNG.
const downloadPng = async (page, button) => {
  const [download] = await Promise.all([page.waitForEvent('download'), button.click()]);
  const file = fs.readFileSync(await download.path());
  expect(file.toString('latin1', 1, 4)).toBe('PNG');
  return { name: download.suggestedFilename(), width: file.readUInt32BE(16), height: file.readUInt32BE(20) };
};

test('o país ideal traz imagem própria e baixa um PNG', async ({ page }) => {
  await page.goto(`/resultado-politico?${legacyProfileQuery}`);
  const section = page.locator('#pais-ideal');
  const image = await section.locator('img').getAttribute('src');
  expect((await page.request.get(image)).status()).toBe(200);
  const button = section.getByRole('button', { name: 'Baixar imagem' });
  expect(await downloadPng(page, button)).toEqual({ name: 'meu-pais-ideal.png', width: 1620, height: 2025 });
  await expect(button).toHaveText('Baixar imagem');
});

test('o candidato mais próximo muda com o país da eleição e vira imagem', async ({ page }) => {
  await page.goto(`/resultado-politico?${legacyProfileQuery}`);
  const section = page.locator('#candidato');
  await expect(section.locator('.quiz-candidate-when')).toHaveText('4 de outubro de 2026 · Encerrada');
  await expect(section.locator('.quiz-candidate-symbols img')).toHaveCount(2);
  await expect(section.locator('.quiz-candidate-note')).toContainText('7 candidatos');
  const picker = section.getByRole('button', { name: /^Eleição de qual país/ });
  await picker.click();
  await expect(section.getByRole('option')).toHaveCount(2);
  await page.keyboard.press('Escape');
  await expect(section.getByRole('listbox')).toBeHidden();
  await expect(picker).toBeFocused();
  await picker.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(picker).toHaveAccessibleName('Eleição de qual país: Hungria');
  await expect(section.locator('.quiz-candidate-when')).toContainText('12 de abril de 2026');
  await expect(section.locator('.quiz-lead h3')).toHaveText(/Magyar|Orbán/);
  expect(await downloadPng(page, section.getByRole('button', { name: 'Baixar imagem' })))
    .toEqual({ name: 'meu-candidato-mais-proximo.png', width: 1620, height: 2025 });
});

test('os cartões simples e completo mostram a prévia e baixam a imagem', async ({ page }) => {
  await page.goto(`/resultado-politico?${legacyProfileQuery}`);
  const section = page.locator('#resultado-completo');
  await section.scrollIntoViewIfNeeded();
  await expect(section.getByRole('img', { name: 'Prévia do cartão simples' })).toBeVisible();
  await expect(section.getByRole('img', { name: 'Prévia do cartão completo' })).toBeVisible();
  expect(await downloadPng(page, section.getByRole('button', { name: 'Baixar cartão simples' })))
    .toEqual({ name: 'meu-perfil-politico.png', width: 2160, height: 3840 });
  expect(await downloadPng(page, section.getByRole('button', { name: 'Baixar cartão completo' })))
    .toEqual({ name: 'meu-resultado-completo.png', width: 3600, height: 2700 });
});

test('o índice da página aparece só em telas largas', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/resultado-exemplo');
  await expect(page.locator('#results-toc')).toBeVisible();
  // O item marcado acompanha a leitura e fica sempre visível na faixa.
  const active = page.locator('#results-toc a[aria-current]');
  await page.locator('#candidato').evaluate((node) => node.scrollIntoView({ behavior: 'instant' }));
  await expect(active).toHaveText('Candidato');
  await expect(active).toBeInViewport({ ratio: 1 });
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await expect(active).toHaveText('12 eixos');
  await expect(page.getByRole('button', { name: 'Seções anteriores' })).toBeHidden();
  await page.getByRole('button', { name: 'Próximas seções' }).click();
  await expect(page.getByRole('button', { name: 'Seções anteriores' })).toBeVisible();
  await page.setViewportSize({ width: 768, height: 1024 });
  await expect(page.locator('#results-toc')).toBeHidden();
});
