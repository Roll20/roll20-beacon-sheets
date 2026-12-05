import { createServer } from 'vite';
import { chromium, expect } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

const server = await createServer({ mode: 'development', server: { host: '127.0.0.1', port: 0 } });
let browser;
try {
  await server.listen();
  const { importCharacter, readCharacter, reimport } = await server.ssrLoadModule('/src/domain/importer.ts');
  const { pilotExample, npcExample } = await server.ssrLoadModule('/src/data/examples.ts');
  const options = { mechIndex: 0, loadoutIndex: 0, choices: {} };
  const raw = readCharacter(JSON.stringify(pilotExample));
  const doc = importCharacter(raw, [], options).document;
  const mech = doc.actors.at(-1);
  const other = structuredClone(mech.equipment[0]);
  other.key = 'unassigned-demo'; other.category = 'gear'; other.name = 'Unassigned demo equipment';
  mech.equipment.push(other);
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 960 }, hasTouch: true });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(server.resolvedUrls.local[0]);
  const load = async value => {
    await page.evaluate(value => localStorage.setItem('lancer-beacon.v1', JSON.stringify(value)), value);
    await page.reload({ waitUntil: 'networkidle' });
  };
  const section = id => page.locator(`[data-section="${id}"]`);
  const toggle = id => section(id).locator('.section-toggle');
  const body = id => section(id).locator('.section-body');
  const tab = name => page.getByRole('button', { name, exact: true }).click();
  await load(doc);
  const initial = await page.locator('.collapsible-section').evaluateAll(nodes => nodes.map(n => n.dataset.section));
  expect(initial).toEqual(['checks', 'weapons', 'systems', 'other-equipment', 'rules', 'notes']);
  for (const id of initial) {
    await expect(toggle(id)).toHaveAttribute('aria-expanded', 'true');
    const count = await body(id).locator('*').count();
    await toggle(id).click();
    await expect(body(id)).toBeHidden();
    expect(await body(id).locator('*').count()).toBe(count); // Contents stay mounted.
    await toggle(id).click();
    await expect(body(id)).toBeVisible();
  }
  // Keyboard, ARIA relationships and hidden controls leaving the tab sequence.
  await toggle('weapons').focus();
  await page.keyboard.press('Enter');
  await expect(toggle('weapons')).toHaveAttribute('aria-expanded', 'false');
  expect(await toggle('weapons').getAttribute('aria-controls')).toBe(await body('weapons').getAttribute('id'));
  await page.keyboard.press('Tab');
  await expect(toggle('systems')).toBeFocused();
  await toggle('weapons').focus();
  await page.keyboard.press('Space');
  await expect(body('weapons')).toBeVisible();
  const details = body('weapons').locator('details').first();
  await details.locator('summary').click();
  const wasOpen = await details.evaluate(el => el.open);
  await toggle('weapons').click(); await toggle('weapons').click();
  expect(await details.evaluate(el => el.open)).toBe(wasOpen);
  // Notes save on heading click/blur and survive collapse/reload.
  await page.getByLabel('Field notes', { exact: true }).fill('Remember the extraction point.');
  await toggle('notes').click();
  await toggle('weapons').click();
  await expect(page.locator('.save-state')).toContainText('Saved');
  await page.reload({ waitUntil: 'networkidle' });
  await expect(body('notes')).toBeHidden();
  await expect(body('weapons')).toBeHidden();
  await toggle('notes').click();
  await expect(page.getByLabel('Field notes', { exact: true })).toHaveValue('Remember the extraction point.');
  // View and actor preferences are independent.
  await tab('Combat');
  await expect(body('weapons')).toBeVisible();
  await expect(body('combat-state')).toBeVisible();
  await page.getByRole('button', { name: 'Decrease HP', exact: true }).click();
  const hp = await page.locator('#res-hp').inputValue();
  await toggle('combat-state').click(); await toggle('combat-state').click();
  await expect(page.locator('#res-hp')).toHaveValue(hp);
  await page.getByRole('button', { name: 'Impaired', exact: true }).click();
  await toggle('conditions').click(); await toggle('conditions').click();
  await expect(page.getByRole('button', { name: 'Impaired', exact: true })).toHaveClass(/applied/);
  const rifle = body('weapons').locator('.equipment-card').filter({ has: page.getByRole('heading', { name: 'Assault Rifle', exact: true }) });
  await rifle.getByLabel('Destroyed', { exact: true }).check();
  await toggle('weapons').click(); await toggle('weapons').click();
  await expect(rifle.getByLabel('Destroyed', { exact: true })).toBeChecked();
  await expect(rifle.getByRole('button', { name: '⌖ Attack', exact: true })).toBeDisabled();
  await rifle.getByLabel('Destroyed', { exact: true }).uncheck();
  await rifle.getByRole('button', { name: '⌖ Attack', exact: true }).click();
  await page.getByRole('button', { name: 'Begin Skirmish', exact: true }).click();
  await page.locator('[aria-label="Active action"]').getByRole('button', { name: 'Attack', exact: true }).first().click();
  await expect(page.locator('.roll-history .roll-result')).toHaveCount(1);
  await toggle('rolls').click();
  await rifle.getByRole('button', { name: '1d6 Kinetic', exact: true }).click();
  await expect(body('rolls')).toBeHidden();
  await toggle('rolls').click();
  await expect(page.locator('.roll-history .roll-result')).toHaveCount(2);
  await page.getByLabel('Survey shield [demo] Limited use 2 spent', { exact: true }).check();
  await toggle('systems').click(); await toggle('systems').click();
  await expect(page.getByLabel('Survey shield [demo] Limited use 2 spent', { exact: true })).toBeChecked();
  // Closing a section dismisses its teleported tooltip.
  const badge = body('weapons').locator('.rules-badge').first();
  await badge.focus();
  await expect(page.getByRole('tooltip')).toBeVisible();
  await toggle('weapons').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('tooltip')).toHaveCount(0);
  await toggle('checks').click();
  await page.locator('.actor-nav button').first().click();
  await expect(body('checks')).toBeVisible();
  await toggle('equipment').click();
  await expect(body('equipment')).toBeHidden();
  await page.locator('.actor-nav button').last().click();
  await expect(body('checks')).toBeHidden();
  await tab('Character');
  await expect(body('checks')).toBeVisible();
  await expect(body('weapons')).toBeHidden();
  // Matching source reimports keep layout choices and tracked state.
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('lancer-beacon.v1')));
  await load(reimport(importCharacter(raw, [], options).document, saved, false));
  await expect(body('weapons')).toBeHidden();
  await expect(page.getByLabel('Field notes', { exact: true })).toHaveValue('Remember the extraction point.');
  const copy = structuredClone(doc); copy.sourceId = 'another-source';
  await load(copy);
  await expect(body('weapons')).toBeVisible();
  // Touch controls and both themes at narrow width, with visible counts when collapsed.
  await page.setViewportSize({ width: 390, height: 844 });
  await toggle('weapons').tap();
  await expect(section('weapons').locator('.section-meta')).toBeVisible();
  await mkdir('artifacts', { recursive: true });
  for (const theme of ['dark', 'light']) {
    if (theme === 'light') await page.getByRole('button', { name: 'Switch to light theme' }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await section('weapons').screenshot({ path: `artifacts/sections-${theme}-mobile.png` });
  }
  await load(importCharacter(readCharacter(JSON.stringify(npcExample)), [], options).document);
  await toggle('equipment').tap();
  await expect(body('equipment')).toBeHidden();
  await page.reload({ waitUntil: 'networkidle' });
  await expect(body('equipment')).toBeHidden();
  // Render the real loadout read-only: presentation controls still work.
  await page.evaluate(async actor => {
    // Use the same optimized Vue URL as the SFC, including Vite's cache version.
    const source = await (await fetch('/src/components/EquipmentLoadout.vue')).text();
    const vueUrl = source.match(/from ["']([^"']*\/vue\.js[^"']*)["']/)[1];
    const { createApp, h } = await import(vueUrl);
    const { default: EquipmentLoadout } = await import('/src/components/EquipmentLoadout.vue');
    const root = document.createElement('div'); root.id = 'read-only-check'; document.querySelector('.console-shell').append(root);
    createApp({ render: () => h(EquipmentLoadout, { scope: ['read-only', actor.id, 'Combat'], actor, items: {}, combat: true, editable: false }) }).mount(root);
  }, mech);
  const readOnly = page.locator('#read-only-check');
  await expect(readOnly.locator('.attack-button').first()).toBeDisabled();
  await readOnly.getByRole('button', { name: 'WEAPONS & MOUNTS', exact: true }).tap();
  await expect(readOnly.locator('[data-section="weapons"] .section-body')).toBeHidden();
  expect(errors).toEqual([]);
  console.log('Collapsible sections passed: all play sections, keyboard/touch, hidden tab order, reload/reimport persistence, actor/view/source isolation, notes/resources/equipment/roll state, tooltip dismissal, read-only controls and both mobile themes.');
} finally { if (browser) await browser.close(); await server.close(); }
