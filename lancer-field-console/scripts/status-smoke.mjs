import { createServer } from 'vite';
import { chromium, expect } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
const server = await createServer({ mode: 'development', server: { host: '127.0.0.1', port: 0 } });
let browser;
try {
  await server.listen();
  const { importCharacter } = await server.ssrLoadModule('/src/domain/importer.ts');
  const { pilotExample, npcExample } = await server.ssrLoadModule('/src/data/examples.ts');
  const options = { mechIndex: 0, loadoutIndex: 0, choices: {} };
  const original = importCharacter(pilotExample.data, [], options).document;
  const mech = original.actors[1];
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 960 } });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(server.resolvedUrls.local[0]);
  async function load(doc) {
    await page.evaluate(d => localStorage.setItem('lancer-beacon.v1', JSON.stringify(d)), doc);
    await page.reload({ waitUntil: 'networkidle' });
  }
  const pill = page.locator('.status-pill');
  await load(original);
  await expect(pill).toContainText('Operational');
  await page.getByRole('button', { name: 'Combat', exact: true }).click();
  async function resource(key, value) { await page.locator(`#res-${key}`).fill(String(value)); await page.locator(`#res-${key}`).blur(); }
  await resource('structure', 3); await expect(pill).toContainText('Damaged');
  await resource('structure', 1); await expect(pill).toContainText('Structure critical');
  await resource('structure', 0); await expect(pill).toContainText('Destroyed');
  await resource('structure', 4); await resource('stress', 0); await expect(pill).toContainText('Meltdown pending');
  await resource('stress', 4); await resource('hp', 0); await expect(pill).toContainText('Structure damage');
  await resource('hp', original.state[mech.id].resources.hp.max); await expect(pill).toContainText('Operational');
  await page.getByRole('button', { name: 'Stunned', exact: true }).click(); await expect(pill).toContainText('Stunned');
  await page.reload({ waitUntil: 'networkidle' }); await expect(pill).toContainText('Stunned');
  await page.locator('.actor-nav button').first().click(); await expect(pill).toContainText('Operational');
  await mkdir('artifacts', { recursive: true });
  const tones = [];
  for (const [conditions, label, tone] of [[[], 'Operational', 'good'], [['Impaired'], 'Impaired', 'warning'], [['Exposed'], 'Exposed', 'danger'], [['Shut Down'], 'Shut down', 'inactive'], [['Invisible'], 'Invisible', 'info']]) {
    const doc = structuredClone(original); doc.state[mech.id].conditions = conditions;
    await load(doc);
    await expect(pill).toContainText(label); await expect(pill).toHaveClass(new RegExp(`status-${tone}`));
    const background = await pill.evaluate(el => getComputedStyle(el).backgroundColor);
    tones.push(background);
    await pill.hover();
    expect(await pill.evaluate(el => getComputedStyle(el).backgroundColor)).toBe(background);
    const before = await page.evaluate(() => localStorage.getItem('lancer-beacon.v1'));
    await pill.focus(); await expect(page.getByRole('tooltip')).toBeVisible();
    await expect(page.getByRole('tooltip')).toContainText('Structure: 4/4');
    await page.keyboard.press('Escape'); await expect(page.getByRole('tooltip')).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('lancer-beacon.v1'))).toBe(before);
    await page.locator('.sheet-heading').screenshot({ path: `artifacts/status-${tone}-dark.png` });
    await page.getByRole('button', { name: 'Switch to light theme' }).click();
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await pill.click(); await expect(page.getByRole('tooltip')).toBeVisible();
    await page.keyboard.press('Escape');
    await page.locator('.sheet-heading').screenshot({ path: `artifacts/status-${tone}-mobile.png` });
    await page.getByRole('button', { name: 'Switch to dark theme' }).click();
    await page.setViewportSize({ width: 1280, height: 960 });
  }
  expect(new Set(tones).size).toBe(5);
  const npc = importCharacter(npcExample.data, [], options).document;
  await load(npc); await expect(pill).toContainText('Operational');
  npc.state[npc.actors[0].id].resources.hp.current = 0;
  await load(npc); await expect(pill).toContainText('Destroyed');
  const aim = structuredClone(original); aim.combatActions = { version: 1, steadyAim: { [mech.id]: { entryId: 1 } } };
  await load(aim); await expect(pill).toContainText('Immobilized');
  const unsafe = structuredClone(original); unsafe.state[mech.id].conditions = ['<img src=x onerror=alert(1)>'];
  await load(unsafe); await pill.click();
  await expect(page.getByRole('tooltip')).toContainText('<img src=x onerror=alert(1)>');
  await expect(page.getByRole('tooltip').locator('img')).toHaveCount(0);
  expect(errors).toEqual([]);
  console.log('Status pill passed: live counters, conditions, priorities, actor switching, reload, Steady Aim, NPCs, five colors, tooltip keyboard/touch, escaped text, mobile and both themes.');
} finally { await browser?.close(); await server.close(); }
