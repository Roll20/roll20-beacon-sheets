import { createServer } from 'vite';
import { chromium, expect } from '@playwright/test';
import { mkdir, readFile } from 'node:fs/promises';

const server = await createServer({ mode: 'development', server: { host: '127.0.0.1', port: 0 } });
let browser;
try {
  await server.listen();
  const { readCharacter, importCharacter } = await server.ssrLoadModule('/src/domain/importer.ts');
  const { equipmentClassification } = await server.ssrLoadModule('/src/domain/equipment.ts');
  const { pilotExample, npcExample } = await server.ssrLoadModule('/src/data/examples.ts');
  const options = { mechIndex: 0, loadoutIndex: 0, choices: {} };
  const raw = readCharacter(JSON.stringify(pilotExample));
  const loadout = raw.mechs[0].loadouts[0];
  loadout.mounts[0].mount_type = 'Flex';
  const extra = structuredClone(loadout.mounts[2].slots[0].weapon);
  extra.instanceId = 'extra-knife'; extra.data.name = 'Secondary knife';
  loadout.mounts[0].extra = [{ weapon: extra }];
  loadout.mounts.push({ mount_type: 'Main', slots: [{ size: 'Main', weapon: null }] });
  loadout.integratedMounts = [{ weapon: null }];
  const document = importCharacter(raw, [], options).document;
  const mech = document.actors[1];
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 960 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(server.resolvedUrls.local[0]);
  const load = async doc => {
    await page.evaluate(doc => localStorage.setItem('lancer-beacon.v1', JSON.stringify(doc)), doc);
    await page.reload({ waitUntil: 'networkidle' });
  };
  const card = name => page.locator('.equipment-loadout .equipment-card').filter({ has: page.getByRole('heading', { name, exact: true }) });
  await load(document);
  await expect(page.locator('.mount-heading')).toHaveText(['Flex mount 1', 'Heavy mount 2', 'Flex mount 3', 'Main mount 4', 'Integrated mount 1']);
  await expect(page.getByRole('region', { name: 'Flex mount 1', exact: true }).locator('.equipment-card')).toHaveCount(2);
  await expect(card('Assault Rifle').locator('.equipment-classification')).toHaveText('Main Rifle');
  await expect(card('Survey shield [demo]').locator('.equipment-classification')).toHaveText('System');
  await expect(page.locator('.empty-mount')).toHaveCount(2);
  await expect(page.getByRole('region', { name: 'Main mount 4', exact: true }).getByRole('button')).toHaveCount(0);
  const equippedCards = page.locator('.equipment-loadout .equipment-card:not(.core-system):not(.core-system *)');
  await expect(equippedCards).toHaveCount(mech.equipment.length);
  await mkdir('artifacts', { recursive: true });
  await page.locator('.equipment-loadout').screenshot({ path: 'artifacts/equipment-mounts-dark.png' });
  await page.getByRole('button', { name: 'Combat', exact: true }).click();
  await expect(page.locator('.mount-group')).toHaveCount(5);
  await card('Assault Rifle').getByRole('button', { name: '⌖ Attack', exact: true }).click();
  await page.getByRole('button', { name: 'Begin Skirmish', exact: true }).click();
  await page.locator('[aria-label="Active action"]').getByRole('button', { name: 'Attack', exact: true }).first().click();
  await expect(page.locator('.roll-history .roll-result')).toHaveCount(1);
  await expect(page.locator('.roll-history')).toContainText('Assault Rifle');
  await expect(page.locator('.roll-history')).toContainText('Reliable 2 · Deals 2 Kinetic damage on a miss.');
  await page.evaluate(() => { Math.random = () => 0; });
  await card('Assault Rifle').getByRole('button', { name: '1d6 Kinetic', exact: true }).click();
  await expect(page.locator('.roll-history .roll-result')).toHaveCount(2);
  const latest = page.locator('.roll-history .roll-result').first();
  await expect(latest.locator('strong')).toHaveText('2');
  await expect(latest).toContainText('Reliable 2 · Increased damage from 1 to 2.');
  await page.locator('[aria-label="Active action"]').getByRole('button', { name: '1d6 Kinetic', exact: true }).click();
  await expect(page.locator('.roll-history .roll-result')).toHaveCount(3);
  await expect(latest.locator('strong')).toHaveText('2');
  await expect(latest).toContainText('Reliable 2 · Increased damage from 1 to 2.');
  await card('Assault Rifle').getByLabel('Destroyed', { exact: true }).check();
  await expect(card('Assault Rifle').getByRole('button', { name: '⌖ Attack', exact: true })).toBeDisabled();
  await page.getByLabel('Survey shield [demo] Limited use 2 spent', { exact: true }).check();
  await page.getByLabel('Survey shield [demo] Limited use 2 spent', { exact: true }).blur();
  await page.reload({ waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Combat', exact: true }).click();
  await expect(card('Assault Rifle').getByLabel('Destroyed', { exact: true })).toBeChecked();
  await expect(page.getByLabel('Survey shield [demo] Limited use 2 spent', { exact: true })).toBeChecked();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Switch to light theme' }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('region', { name: 'Flex mount 1', exact: true }).screenshot({ path: 'artifacts/equipment-mount-light-mobile.png' });

  const legacy = structuredClone(document); delete legacy.actors[1].mounts;
  await load(legacy);
  await expect(page.locator('.mount-group')).toHaveCount(3);
  await expect(page.locator('.empty-mount')).toHaveCount(0);
  await expect(equippedCards).toHaveCount(mech.equipment.length);
  await page.locator('.actor-nav button').first().click();
  await expect(page.locator('.mount-group')).toHaveCount(0);
  await expect(card('Light sidearm').locator('.equipment-classification')).toHaveText('Weapon');

  const npc = readCharacter(JSON.stringify(npcExample));
  npc.features[0].data.weapon_type = 'Heavy Launcher';
  Object.assign(npc.features[1].data, { type: 'System', actions: [{ name: 'Prepare', activation: 'Quick' }] });
  await load(importCharacter(npc, [], options).document);
  await expect(page.locator('.mount-group')).toHaveCount(0);
  await expect(card('Suppression cannon').locator('.equipment-classification')).toHaveText('Heavy Launcher');
  await expect(card('Defensive screen').locator('.equipment-classification')).toHaveText('System');
  await expect(card('Defensive screen').locator('.action-types')).toHaveText('Quick Action');
  await expect(card('Defensive screen').getByRole('button', { name: /Attack/ })).toHaveCount(0);

  const launcher = 'Bristlecrown Flechette Launcher', paint = 'Custom Paint Job';
  const weaponId = 'mw_bristlecrown_flechette_launcher', systemId = 'ms_custom_paint_job';
  loadout.mounts[0].slots[0].weapon = { id: weaponId, data: { id: weaponId, name: launcher, mount: 'Auxiliary', type: 'CQB', damage: [{ type: 'Kinetic', val: 1 }] } };
  loadout.systems.push({ id: systemId, data: { id: systemId, name: paint } });
  await load(importCharacter(raw, [], options).document);
  for (const value of ['1', '3']) {
    await card(launcher).getByRole('button', { name: value + ' Kinetic', exact: true }).click();
    await expect(latest.locator('strong')).toHaveText(value);
  }
  await card(paint).getByRole('button', { name: 'Roll 1d6' }).click();
  await expect(latest).toContainText(paint);
  await expect(latest).toContainText('1d6');
  await expect(latest).toContainText(/Scratched Paint|No Effect/);
  await expect(card(paint).getByRole('checkbox')).not.toBeChecked();
  await card(launcher).getByRole('button', { name: /Attack/ }).click();
  await page.getByRole('button', { name: 'Begin Skirmish', exact: true }).click();
  const active = page.locator('[aria-label="Active action"]');
  await expect(active.getByRole('button', { name: '1 Kinetic', exact: true })).toBeVisible();
  await active.getByRole('button', { name: '3 Kinetic', exact: true }).click();
  await expect(latest.locator('strong')).toHaveText('3');
  await card(paint).getByLabel('Destroyed', { exact: true }).check();
  await expect(card(paint).getByRole('button', { name: 'Roll 1d6' })).toBeDisabled();

  // Optional private exports: validate in memory, never save fixtures or screenshots.
  for (const path of process.argv.slice(2)) {
    const source = readCharacter(await readFile(path, 'utf8'));
    const result = importCharacter(source, [], options);
    expect(result.issues.filter(i => i.severity === 'error')).toEqual([]);
    await page.setViewportSize({ width: 1280, height: 960 });
    await load(result.document);
    const actor = result.document.actors.at(-1);
    await expect(equippedCards).toHaveCount(actor.equipment.length);
    for (const item of actor.equipment) await expect(card(item.name).locator('.equipment-classification')).toHaveText(equipmentClassification(item));
    if (actor.kind === 'mech') {
      await expect(page.locator('.mount-group')).toHaveCount(actor.mounts.length);
      for (const mount of actor.mounts) await expect(page.getByRole('region', { name: mount.label, exact: true }).locator('.equipment-card')).toHaveCount(mount.equipmentKeys.length);
    } else await expect(page.locator('.mount-group')).toHaveCount(0);
    console.log(`Private ${actor.kind} export: ${actor.equipment.length} classified items and ${actor.mounts?.length || 0} recorded mounts checked.`);
  }
  expect(errors).toEqual([]);
  console.log('Equipment checks passed: classification, mount membership, empty mounts, extra slots, systems, NPC/pilot grids, legacy saves, attack/damage controls, state persistence and 390px light/dark layout.');
} finally { if (browser) await browser.close(); await server.close(); }
