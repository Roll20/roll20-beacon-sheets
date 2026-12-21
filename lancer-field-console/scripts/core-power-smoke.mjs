import { chromium, expect } from '@playwright/test';
import { createServer } from 'vite';

const paired = {
  name: 'Slip Module', description: 'Flavor text only.',
  active_name: 'Open Gate', active_effect: 'Travel through the gate.',
  activation: 'Protocol', frequency: '1/scene',
  passive_name: 'Gate Access', passive_effect: 'Gain the Traverse action.',
  passive_actions: [{ name: 'Traverse', activation: 'Full', detail: 'Choose a destination.', frequency: '1/scene' }],
};

const server = await createServer({ mode: 'development', server: { host: '127.0.0.1', port: 0 } });
let browser;
try {
  await server.listen();
  const { importCharacter } = await server.ssrLoadModule('/src/domain/importer.ts');
  const { pilotExample } = await server.ssrLoadModule('/src/data/examples.ts');
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 960 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(server.resolvedUrls.local[0]);
  async function load(core) {
    const pilot = structuredClone(pilotExample.data);
    pilot.mechs[0].frameData.core_system = core;
    const { document } = importCharacter(pilot, [], { mechIndex: 0, loadoutIndex: 0, choices: {} });
    await page.evaluate(doc => localStorage.setItem('lancer-beacon.v1', JSON.stringify(doc)), document);
    await page.reload({ waitUntil: 'networkidle' });
  }
  const card = name => page.locator('.equipment-card').filter({ has: page.getByRole('heading', { name, level: 3, exact: true }) });
  const button = (root, name) => root.getByRole('button', { name, exact: true });
  await load(paired);
  const module = card(paired.name);
  await expect(module).toHaveCount(1);
  await expect(page.locator('[data-section="systems"]').getByRole('heading', { name: paired.name, exact: true })).toBeVisible();
  await expect(module).not.toContainText(paired.description);
  await expect(module.locator('.core-section')).toHaveCount(2);
  const bounds = () => module.locator('.core-section').evaluateAll(sections => sections.map(el => el.getBoundingClientRect().toJSON()));
  const [left, right] = await bounds();
  expect(left.right).toBeLessThanOrEqual(right.left);
  const side = name => module.locator('.core-section').filter({ has: page.getByRole('heading', { name, level: 4, exact: true }) });
  const active = side(paired.active_name);
  const passive = side(paired.passive_name);
  for (const [section, role, effect, timing] of [
    [active, 'Active', paired.active_effect, 'Protocol'],
    [passive, 'Passive', paired.passive_effect, 'Full Action'],
  ]) {
    await expect(section.locator('.equipment-classification')).toHaveText(role);
    await expect(section.locator('details').filter({ hasText: 'Rules & effects' }).locator('.rules-copy')).toHaveText(effect);
    await expect(section.locator('.action-types')).toHaveText(timing);
  }
  await expect(passive.getByText('Choose a destination.', { exact: true })).toBeVisible();
  const spent = section => section.locator('.use-pool input[type="checkbox"]');
  await spent(active).check();
  await expect(spent(passive)).not.toBeChecked();
  await spent(passive).check();
  await spent(active).uncheck();
  await page.reload({ waitUntil: 'networkidle' });
  await expect(spent(active)).not.toBeChecked();
  await expect(spent(passive)).toBeChecked();
  await spent(passive).uncheck();

  const combat = page.locator('[data-section="combat-actions"]');
  await button(page, 'Combat').click();
  await button(combat, 'Start turn').click();
  await expect(button(passive, 'Use Gate Access')).toHaveCount(0);
  for (const [section, name, remaining] of [[active, 'Open Gate', 2], [passive, 'Traverse', 0]]) {
    await button(section, 'Use ' + name).click();
    await button(combat, 'Begin ' + name).click();
    await expect(combat.locator('.budget-label b')).toHaveText(remaining + ' QUICK AVAILABLE');
    await button(combat, 'Finish action').click();
  }

  await page.setViewportSize({ width: 375, height: 812 });
  await expect(active).toBeVisible();
  await expect(passive).toBeVisible();
  const [top, bottom] = await bounds();
  expect(top.bottom).toBeLessThanOrEqual(bottom.top);
  expect(await module.evaluate(el => el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().right <= innerWidth)).toBe(true);
  await load({ name: 'Shield Array', description: paired.description, active_name: 'Raise Shield', active_effect: 'Block a hit.', activation: 'Quick' });
  const single = card('Raise Shield');
  await expect(single).toBeVisible();
  await expect(single.locator('.rules-copy')).toHaveText('Block a hit.');
  await expect(single).not.toContainText(/Flavor text only|Passive/i);
  await expect(card('Shield Array')).toHaveCount(0);
  expect(errors).toEqual([]);
  console.log('Core powers passed for grouped and single powers, separate rules, action costs, uses, reload and 375px layout.');
} finally {
  await browser?.close();
  await server.close();
}
