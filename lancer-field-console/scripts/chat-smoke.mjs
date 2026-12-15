import { createServer } from 'vite';
import { chromium, expect } from '@playwright/test';
import { mkdir, readFile } from 'node:fs/promises';

const server = await createServer({ mode: 'development', server: { host: '127.0.0.1', port: 0 } });
let browser;
try {
  await server.listen();
  const { renderRollCard } = await server.ssrLoadModule('/src/domain/chat.ts');
  const { diceBreakdown } = await server.ssrLoadModule('/src/domain/rolls.ts');
  const { sourcedCheck } = await server.ssrLoadModule('/src/domain/rolls.ts');
  const attackContext = { actorId: 'mech', weaponKey: 'rifle', scope: 'action', sequence: 1, eligible: true };
  const css = await readFile('public/host.css', 'utf8');
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 960 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: css + '\nbody { margin: 0; background: #343434; } #chat-fixtures { display:flex; flex-wrap:wrap; align-items:flex-start; gap:20px; padding:16px; } .chat-fixture { width:280px; flex-shrink:0; }' });
  const group = (sides, results) => ({ sides, dice: results.length, results });
  const cases = [
    { title: 'Hull check', expression: '1d20+3+2d6kh1', total: 22, rolls: [group(20, [14]), group(6, [2, 5])] },
    { title: 'Critical kinetic damage', expression: '4d6kh2+4', total: 16, rolls: [group(6, [6, 2, 6, 6])] },
    { title: 'Difficulty / exceptionally long attack title that must wrap', expression: '1d20+2-3d6kh1', total: 11, rolls: [group(20, [14]), group(6, [1, 5, 2])] },
    { title: 'Overkill damage', expression: '2d6r1+4', total: 13, rolls: [group(6, [4, 5])] },
    { title: 'Flat damage', expression: '7', total: 7 },
    { title: 'Missing dice metadata', expression: '1d20+3', total: 17 },
    { title: 'Large dice pool', expression: '20d6kh1', total: 6, rolls: [group(6, Array.from({ length: 20 }, (_, i) => i % 6 + 1))] },
    { title: 'Structure Damage', expression: '2d6', total: 7, rolls: [group(6, [2, 5])], damageContext: { kind: 'structure', remaining: 2, maximum: 4, dice: 2 } },
    { title: 'Structure Damage', expression: '2d6', total: 2, rolls: [group(6, [1, 1])], damageContext: { kind: 'structure', remaining: 2, maximum: 4, dice: 2 } },
    { title: 'Unresolved Structure', expression: '2d6', total: 7, damageContext: { kind: 'structure', remaining: 2, maximum: 4, dice: 2 } },
    { title: 'Pilot Survival', expression: '1d6', total: 3, rolls: [group(6, [3])], damageContext: { kind: 'survival' } },
    ...[1, 3, 4].map(difficulty => ({ title: 'Rifle with Accuracy sources', total: difficulty === 1 ? 15 : difficulty === 3 ? 10 : 6,
      rolls: [group(20, [10]), ...(difficulty === 1 ? [group(6, [2, 5])] : difficulty === 4 ? [group(6, [4])] : [])],
      ...sourcedCheck(0, [{ label: 'Steady Aim', value: 1 }, { label: 'Accurate', value: 1 }, { label: 'Manual Accuracy', value: 1 }], difficulty) })),
    { title: 'Rifle attack', expression: '1d20+2', total: 20, rolls: [group(20, [18])], attackContext },
    { title: 'Rifle critical damage', expression: '4d6kh2+4', total: 15, rolls: [group(6, [6, 5, 2, 3])], weaponDamage: { mode: 'auto', critical: true, attack: { id: 1, ordinal: 1, total: 20, critical: true } } },
    { title: 'Rifle normal damage', expression: '2d6+4', total: 12, rolls: [group(6, [5, 3])], weaponDamage: { mode: 'normal', critical: false, attack: { id: 1, ordinal: 1, total: 20, critical: true } } },
    { title: 'Duelist // Deflect', expression: '3d6', total: 10, rolls: [group(6, [2, 5, 3])], damageContext: { kind: 'deflect', dice: 3 } },
    { title: 'Duelist // Deflect', expression: '2d6', total: 8, rolls: [group(6, [4, 4])], damageContext: { kind: 'deflect', dice: 2 } },
    { title: 'Overheating Check', expression: '2d6', total: 5, rolls: [group(6, [4, 1])], damageContext: { kind: 'overheat', remaining: 2, maximum: 4, dice: 2 } },
    { title: 'Meltdown · Engineering Check', expression: '1d20+2', total: 9, rolls: [group(20, [7])], damageContext: { kind: 'engineering', remaining: 2, maximum: 4 } },
    { title: 'Assault Rifle · Kinetic', expression: '1d6', total: 1, rolls: [group(6, [1])], weaponDamage: { mode: 'auto', critical: false, reliable: { minimum: 2, damageType: 'Kinetic', multipleParts: false } } },
  ];
  const cards = ['dark', 'light'].flatMap(theme => cases.map(c => renderRollCard({ ...c, actor: 'WAYFARER', callsign: 'KESTREL', whisper: false, theme }, c.total, diceBreakdown(c.expression, c.rolls))));
  await page.evaluate(cards => { document.getElementById('app').innerHTML = `<main id="chat-fixtures">${cards.map(card => `<section class="chat-fixture">${card}</section>`).join('')}</main>`; }, cards);
  await page.evaluate(() => document.fonts.ready);
  const allCards = page.locator('.lancer-roll');
  await expect(allCards).toHaveCount(cases.length * 2);
  for (const i of [cases.length - 1, 2 * cases.length - 1]) {
    await expect(allCards.nth(i - 2).locator('.lancer-roll-result')).toHaveText('1Lowest die');
    await expect(allCards.nth(i - 2).locator('.lancer-die--lowest')).toHaveAttribute('aria-label', 'd6: 1, lowest');
    await expect(allCards.nth(i - 2)).toContainText('2/4 Stress after loss');
    await expect(allCards.nth(i - 1)).toContainText('Engineering Check Failed');
    await expect(allCards.nth(i).locator('.lancer-roll-result')).toHaveText('2Damage');
    await expect(allCards.nth(i).locator('.lancer-die-value')).toHaveText('1');
    await expect(allCards.nth(i)).toContainText('Reliable 2 · Increased damage from 1 to 2.');
  }
  const first = allCards.first();
  await expect(first.locator('.lancer-die-value')).toHaveText(['14', '2', '5']);
  await expect(first.locator('.lancer-die--discarded')).toHaveAttribute('aria-label', 'd6: 2, discarded');
  await expect(first.locator('.lancer-die--discarded .lancer-die-value')).toHaveCSS('text-decoration-line', 'line-through');
  await expect(allCards.nth(4).locator('.lancer-die')).toHaveCount(0);
  await expect(allCards.nth(5)).toContainText('Individual dice unavailable');
  await expect(allCards.nth(6).locator('.lancer-die')).toHaveCount(20);
  await expect(allCards.nth(7).locator('.lancer-roll-result')).toHaveText('2Lowest die');
  await expect(allCards.nth(7)).toContainText('System Trauma');
  await expect(allCards.nth(8).locator('.lancer-die--lowest')).toHaveCount(2);
  await expect(allCards.nth(8)).toContainText('Crushing Hit');
  await expect(allCards.nth(9)).toContainText('Outcome unavailable');
  await expect(allCards.nth(9).locator('.lancer-roll-result')).toHaveText('—Unresolved');
  await expect(allCards.nth(10)).toContainText('Down and Out');
  await expect(allCards.nth(11)).toContainText('Steady Aim +1 · Accurate +1 · Manual Accuracy +1');
  await expect(allCards.nth(11)).toContainText('2 Accuracy dice, add highest');
  await expect(allCards.nth(12)).toContainText('no Accuracy/Difficulty dice');
  await expect(allCards.nth(13)).toContainText('1 Difficulty die, subtract highest');
  await expect(allCards.nth(14)).toContainText('Critical if hit');
  await expect(allCards.nth(15)).toContainText('Critical damage · automatic · Attack 1: 20');
  await expect(allCards.nth(16)).toContainText('Normal damage · manual override · Attack 1: 20');
  await expect(allCards.nth(17)).toContainText('Success — Resistance');
  await expect(allCards.nth(17).locator('.lancer-roll-result')).toHaveText('5Highest die · 5+');
  await expect(allCards.nth(18)).toContainText('Failed — No Resistance');
  for (let i = 0; i < cards.length; i++) {
    expect(await allCards.nth(i).evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    const visible = await allCards.nth(i).locator('.lancer-die-value').all();
    for (const face of visible) await expect(face).toBeVisible();
  }
  // Foreground/background contrast also covers discarded chips (no low-opacity text).
  for (const i of [0, cases.length]) {
    const ratio = await allCards.nth(i).locator('.lancer-die--discarded').evaluate(el => {
      const luminance = c => {
        const a = c.match(/[\d.]+/g).slice(0, 3).map(Number).map(v => v / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
        return a[0] * .2126 + a[1] * .7152 + a[2] * .0722;
      };
      const style = getComputedStyle(el), a = luminance(style.color), b = luminance(style.backgroundColor);
      return (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
    });
    expect(ratio).toBeGreaterThanOrEqual(4.5);
  }
  await mkdir('artifacts', { recursive: true });
  await first.screenshot({ path: 'artifacts/chat-dice-dark.png' });
  await allCards.nth(cases.length - 3).screenshot({ path: 'artifacts/chat-overheat-dark.png' });
  await allCards.nth(2 * cases.length - 2).screenshot({ path: 'artifacts/chat-engineering-light.png' });
  await allCards.nth(cases.length - 1).screenshot({ path: 'artifacts/chat-reliable-dark.png' });
  await allCards.nth(17).screenshot({ path: 'artifacts/chat-deflect-dark.png' });
  await allCards.nth(cases.length + 1).screenshot({ path: 'artifacts/chat-dice-light.png' });
  await allCards.nth(7).screenshot({ path: 'artifacts/chat-structure-dark.png' });
  await allCards.nth(cases.length + 7).screenshot({ path: 'artifacts/chat-structure-light.png' });
  await allCards.nth(11).screenshot({ path: 'artifacts/chat-accuracy-dark.png' });
  await allCards.nth(cases.length + 11).screenshot({ path: 'artifacts/chat-accuracy-light.png' });
  await allCards.nth(15).screenshot({ path: 'artifacts/chat-critical-dark.png' });
  await allCards.nth(cases.length + 14).screenshot({ path: 'artifacts/chat-critical-light.png' });
  await page.setViewportSize({ width: 312, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
  console.log('Chat checks passed: dice chips, accessible discarded values, themes and contrast, 280px cards, long titles, accuracy/difficulty, critical/overkill damage, fixed damage, missing metadata and large pools. This does not test live Roll20 3D animation.');
} finally { if (browser) await browser.close(); await server.close(); }
