import { mkdir } from 'node:fs/promises';
import { chromium, expect } from '@playwright/test';
import { createServer } from 'vite';

const server = await createServer({ mode: 'development', server: { host: '127.0.0.1', port: 0 } });
let browser;
try {
  await server.listen();
  const { importCharacter } = await server.ssrLoadModule('/src/domain/importer.ts');
  const { pilotExample } = await server.ssrLoadModule('/src/data/examples.ts');
  const raw = structuredClone(pilotExample.data);
  const action = (name, activation = 'Free') => ({ name, activation, frequency: '1/round', detail: name + ' example.' });
  raw.talents = [
    { id: 'mf_orator', rank: 3, data: { id: 'mf_orator', name: 'Orator', ranks: [
      { name: 'Convincing Rhetoric', actions: [action('Convincing Rhetoric', 'Reaction')] },
      { name: 'Voice of Reason', actions: [action('Encourage'), action('Investigate'), action('Cast Doubt')] },
      { name: 'The March of the Ten Thousand', actions: [action('Demoralize')] },
    ] } },
    { id: 't_duelist', rank: 3, data: { id: 't_duelist', name: 'Duelist', ranks: [{}, {}, {}] } },
  ];
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 960 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(server.resolvedUrls.local[0]);
  const load = async rank => {
    raw.talents[0].rank = rank;
    const { document } = importCharacter(raw, [], { mechIndex: 0, loadoutIndex: 0, choices: {} });
    await page.evaluate(doc => localStorage.setItem('lancer-beacon.v1', JSON.stringify(doc)), document);
    await page.reload({ waitUntil: 'networkidle' });
  };
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('lancer-beacon.v1')));
  const button = (root, name) => root.getByRole('button', { name, exact: true });
  const panel = page.locator('.orator'), ui = page.locator('[data-section="combat-actions"]');
  const card = page.locator('.equipment-card').filter({ has: page.getByRole('heading', { name: 'Orator', exact: true }) });
  const count = panel.locator('output'), used = panel.getByRole('checkbox');
  const add = button(panel, 'Add Orator die'), remove = button(panel, 'Remove Orator die');
  const reset = button(panel, 'Reset for combat'), clear = button(panel, 'Clear dice');
  const confirm = n => button(ui, n === 1 ? 'Spend 1 die' : `Spend ${n} dice`);
  const warnings = ui.getByLabel('Action warnings');

  await load(1);
  await expect(card.getByRole('checkbox', { name: /Convincing Rhetoric/ })).toHaveCount(1);
  await expect(panel).toHaveCount(0);
  await load(2);
  await expect(count).toHaveText('1 / 3');
  await expect(button(panel, 'Demoralize')).toHaveCount(0);
  await clear.click();
  await expect(remove).toBeDisabled();
  await reset.click();
  await expect(count).toHaveText('1 / 3');

  await load(3);
  await expect(count).toHaveText('2 / 3');
  const reaction = card.getByRole('checkbox', { name: /Convincing Rhetoric/ });
  await expect(card.getByRole('checkbox')).toHaveCount(2);
  await reaction.check();
  await expect(used).not.toBeChecked();
  await button(page.locator('.duelist'), 'Add Blademaster die').click();
  await add.click();
  await expect(add).toBeDisabled();
  await remove.click();
  await mkdir('artifacts', { recursive: true });
  await panel.screenshot({ path: 'artifacts/orator-dark.png' });
  await button(panel, 'Encourage rules').hover();
  await expect(page.getByRole('tooltip')).toHaveCount(0);
  await expect(page.getByRole('tooltip')).toContainText('Encourage');
  await page.keyboard.press('Escape');

  await button(panel, 'Demoralize').click();
  await expect(confirm(3)).toBeDisabled();
  await expect(warnings).toContainText(/dice/i);
  await button(ui, 'Cancel').click();
  await button(panel, 'Investigate').click();
  await expect(confirm(2)).toBeEnabled();
  await button(ui, 'Cancel').click();
  await expect(count).toHaveText('2 / 3');
  await expect(used).not.toBeChecked();
  expect((await saved()).combatActions).toBeUndefined();

  await button(panel, 'Encourage').click();
  await confirm(1).evaluate(el => { el.click(); el.click(); });
  await expect(count).toHaveText('1 / 3');
  await expect(used).toBeChecked();
  expect((await saved()).combatActions.entries).toMatchObject([{ payment: 'free', cost: 0 }]);
  await button(ui, 'Undo').click();
  await expect(count).toHaveText('1 / 3');
  await expect(used).toBeChecked();
  await button(ui, 'End turn').click();
  await ui.locator('.start-turn').click();
  await page.reload({ waitUntil: 'networkidle' });
  await expect(count).toHaveText('1 / 3');
  await expect(used).toBeChecked();

  await add.click();
  await button(page, 'Combat').click();
  await ui.locator('summary').filter({ hasText: 'Imported feature actions' }).click();
  await ui.locator('.feature-list').getByRole('button', { name: /Investigate/ }).click();
  await expect(warnings).toContainText(/Voice of Reason/i);
  await confirm(2).click();
  await expect(count).toHaveText('0 / 3');
  await used.uncheck();
  await expect(count).toHaveText('0 / 3');
  await expect(reaction).toBeChecked();
  await reset.click();
  await button(panel, 'Cast Doubt').click();
  await confirm(2).click();
  await expect(count).toHaveText('0 / 3');
  await expect(used).toBeChecked();
  await reset.click();
  await expect(count).toHaveText('2 / 3');
  await expect(used).not.toBeChecked();
  await expect(reaction).toBeChecked();
  await add.click();
  await button(panel, 'Demoralize').click();
  await confirm(3).click();
  await expect(count).toHaveText('0 / 3');
  await expect(used).toBeChecked();
  await expect(page.locator('.roll-result')).toHaveCount(0);
  await expect(page.locator('.duelist output')).toHaveText('1 / 3');
  const entries = (await saved()).combatActions.entries;
  expect(entries.map(e => e.action.name)).toEqual(['Investigate', 'Cast Doubt', 'Demoralize'].map(name => expect.stringContaining(name)));
  for (const entry of entries) expect(entry).toMatchObject({ payment: 'free', cost: 0 });

  await page.locator('.actor-nav button').first().click();
  await expect(button(panel, 'Encourage')).toBeDisabled();
  await expect(used).toBeChecked();
  await add.click();
  await page.locator('.actor-nav button').last().click();
  await expect(count).toHaveText('1 / 3');
  await page.setViewportSize({ width: 390, height: 844 });
  await button(page, 'Switch to light theme').click();
  await panel.screenshot({ path: 'artifacts/orator-mobile.png' });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

  // Mount the same component without edit rights, as the offline app is always editable.
  await page.evaluate(async doc => {
    const vue = performance.getEntriesByType('resource').find(e => new URL(e.name).pathname.endsWith('/vue.js'));
    const { createApp, h } = await import(vue.name);
    const { default: OratorPanel } = await import('/src/components/OratorPanel.vue');
    const root = document.createElement('div');
    root.id = 'readonly-orator';
    document.querySelector('.console-shell').append(root);
    const item = doc.rules.find(i => i.id === 'mf_orator');
    const app = createApp({ render: () => h(OratorPanel, { item, dice: 2, used: true, editable: false, canAct: true }) });
    app.config.idPrefix = 'readonly';
    app.mount(root);
  }, await saved());
  const readonly = page.locator('#readonly-orator');
  await expect(readonly.locator('output')).toHaveText('2 / 3');
  await expect(readonly.locator('button:not(.help):enabled, input:enabled')).toHaveCount(0);
  await expect(button(readonly, 'Encourage rules')).toBeEnabled();
  expect(errors).toEqual([]);
  console.log('Orator passed: ranks, dice, costs, shared usage, reaction, reload, Undo, Duelist, mobile and read-only controls.');
} finally {
  await browser?.close();
  await server.close();
}
