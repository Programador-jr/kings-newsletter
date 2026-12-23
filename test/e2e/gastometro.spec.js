const { test, expect } = require('@playwright/test');

const ENTITIES = [
  { codigo: 0, id: 'geral', tipo: 'brasil', nome: 'Governo Geral', valor: 1000, incrementoPorSegundo: 0 },
  { codigo: 1, id: 'uniao', tipo: 'uniao', nome: 'União', valor: 500, incrementoPorSegundo: 0 },
  { codigo: 2, id: 'estados', tipo: 'estados', nome: 'Estados', valor: 300, incrementoPorSegundo: 0 },
  { codigo: 3, id: 'municipios', tipo: 'municipios', nome: 'Municípios', valor: 200, incrementoPorSegundo: 0 }
];

async function openWith(page, entes) {
  await page.route('**/api/gastometro**', route => {
    if (new URL(route.request().url()).search) return route.fulfill({ status: 404, json: { erro: 'Sem dados.' } });
    const now = new Date().toISOString();
    return route.fulfill({ json: { fonte: {}, periodo: { ano: 2026, emAndamento: true }, referencia: now, consultadoEm: now, emAndamento: true, entes, previdencia: null } });
  });
  await page.goto('/gastometro');
}

test('a barra do total divide o gasto entre as três esferas', async ({ page }) => {
  await openWith(page, ENTITIES);
  await expect(page.locator('.spend-composition-legend li')).toHaveText([/União\s*50/, /Estados e DF\s*30/, /Municípios\s*20/]);
  await expect(page.locator('[data-sphere] [data-share]')).toHaveText([/^50/, /^30/, /^20/]);
});

test('a barra do total não aparece quando falta uma esfera', async ({ page }) => {
  await openWith(page, ENTITIES.slice(0, 2));
  await expect(page.locator('[data-sphere="2"]')).toContainText('Sem dados para esta esfera.');
  await expect(page.locator('#spend-composition')).toBeHidden();
});
