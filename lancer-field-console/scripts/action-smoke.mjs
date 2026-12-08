import { createServer } from 'vite';
import { chromium, expect } from '@playwright/test';
import { mkdir, readFile } from 'node:fs/promises';

const server = await createServer({ mode: 'development', server: { host: '127.0.0.1', port: 0 } });
let browser;
try {
  await server.listen();
  const { readCharacter, importCharacter } = await server.ssrLoadModule('/src/domain/importer.ts');
  const { npcExample, pilotExample } = await server.ssrLoadModule('/src/data/examples.ts');
  const options = { mechIndex: 0, loadoutIndex: 0, choices: {} };
  const reaction = { name: 'Defensive pulse', activation: 'Reaction', frequency: '1/round', trigger: '<b>An attack is declared.</b>', detail: 'Apply the defense manually.' };
  const quick = { name: 'Prepare device', activation: 'Quick', detail: 'Prepare for the next activation.' };
  const raw = readCharacter(JSON.stringify(npcExample));
  Object.assign(raw.features[1].data, { type: 'Reaction', actions: [reaction, quick] });
  const doc = importCharacter(raw, [], options).document;
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 960 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(server.resolvedUrls.local[0]);
  const load = async document => {
    await page.evaluate(doc => localStorage.setItem('lancer-beacon.v1', JSON.stringify(doc)), document);
    await page.reload({ waitUntil: 'networkidle' });
  };
  const card = name => page.locator('.equipment-card').filter({ has: page.getByRole('heading', { name, exact: true }) });
  await load(doc);
  const feature = card('Defensive screen');
  await expect(feature.locator('.action-types')).toHaveText('ReactionQuick Action');
  await expect(feature.locator('.equipment-action').first()).toContainText('Defensive pulseReaction');
  await expect(feature.locator('.equipment-action').last()).toContainText('Prepare deviceQuick Action');
  await expect(feature.locator('.action-frequency')).toHaveText('Frequency: 1/round');
  await expect(feature.locator('.action-trigger')).toHaveText('Trigger: An attack is declared.');
  await expect(feature.getByText(reaction.detail, { exact: true })).toHaveCount(1);
  await expect(feature.getByText(reaction.detail, { exact: true })).toBeVisible();
  await expect(feature.getByRole('button', { name: /Attack/ })).toHaveCount(0);
  await mkdir('artifacts', { recursive: true });
  await feature.screenshot({ path: 'artifacts/actions-dark.png' });
  await page.getByRole('button', { name: 'Combat', exact: true }).click();
  await expect(feature.locator('.action-trigger')).toBeVisible();
  await expect(feature.locator('.action-frequency')).toBeVisible();
  await expect(feature.getByText(reaction.detail, { exact: true })).not.toBeVisible();
  await feature.getByText('Effect', { exact: true }).first().click();
  await expect(feature.getByText(reaction.detail, { exact: true })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Switch to light theme' }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await feature.screenshot({ path: 'artifacts/actions-light-mobile.png' });

  // Older backups keep timing in raw definitions and effects in description.
  const legacy = structuredClone(doc);
  const oldItem = legacy.actors[0].equipment[1];
  delete oldItem.actions;
  oldItem.description += `<br>${reaction.detail}`;
  await load(legacy);
  await expect(feature.locator('.action-frequency')).toHaveText('Frequency: 1/round');
  await expect(feature.getByText(reaction.detail, { exact: false })).toHaveCount(1);

  // Rules support limited markup; imported HTML never executes or adds images.
  const unsafe = structuredClone(doc);
  Object.assign(unsafe.actors[0].equipment[1].actions[0], {
    name: '<img src=x onerror="window.actionUnsafe=1">',
    trigger: '<b>Safe trigger</b><img src=x onerror="window.actionUnsafe=1"><script>window.actionUnsafe=1</script>',
    description: '<p>Safe effect</p><svg onload="window.actionUnsafe=1"></svg>',
  });
  await load(unsafe);
  await expect(feature.locator('.action-trigger')).toHaveText('Trigger: Safe trigger');
  await expect(feature.locator('.equipment-actions img, .equipment-actions script, .equipment-actions svg')).toHaveCount(0);
  expect(await page.evaluate(() => window.actionUnsafe)).toBeUndefined();

  const pilot = readCharacter(JSON.stringify(pilotExample));
  pilot.loadouts[0].weapons[0].data.actions = [reaction];
  pilot.mechs[0].loadouts[0].systems[0].data.actions = [quick];
  await load(importCharacter(pilot, [], options).document);
  await expect(card('Survey shield [demo]').locator('.action-types')).toHaveText('Quick Action');
  await page.locator('.actor-nav button').first().click();
  await expect(card('Light sidearm').locator('.action-types')).toHaveText('Reaction');

  // Optional private export: read only, no fixtures, screenshots or names saved.
  if (process.argv[2]) {
    const result = importCharacter(readCharacter(await readFile(process.argv[2], 'utf8')), [], options);
    expect(result.issues.filter(i => i.severity === 'error')).toEqual([]);
    await load(result.document);
    let checked = 0;
    for (const item of result.document.actors[0].equipment) {
      for (const action of item.actions || []) {
        await expect(card(item.name).locator('.action-types')).toContainText(action.activation);
        if (action.frequency) await expect(card(item.name).locator('.action-frequency')).toContainText(action.frequency);
        if (action.trigger) await expect(card(item.name).locator('.action-trigger')).toContainText(action.trigger);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(0);
    console.log(`Private export: ${checked} action timing entries imported and rendered.`);
  }
  expect(errors).toEqual([]);
  console.log('Action checks passed: NPC/pilot/mech timing, multiple actions, combat visibility, legacy saves, sanitized text, dark/light themes and 390px layout.');
} finally { if (browser) await browser.close(); await server.close(); }
