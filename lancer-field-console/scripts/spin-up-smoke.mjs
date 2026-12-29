import { chromium, expect } from '@playwright/test';
import { createServer } from 'vite';

// Synthetic profile data. Standard Leviathan deliberately omits tags and
// Spin-Up Mode omits skirmish to catch fields leaking across profile changes.
function cannon(instanceId, heavy = false) {
  const id = heavy ? 'mw_leviathan_heavy_assault_cannon' : 'mw_assault_cannon';
  const name = heavy ? 'Leviathan Heavy Assault Cannon' : 'Assault Cannon';
  const mount = heavy ? 'Superheavy' : 'Main';
  const damage = val => [{ type: 'Kinetic', val }];
  const range = [{ type: 'Range', val: 8 }];
  const tags = [{ id: 'tg_overkill' }, { id: 'tg_heat_self', val: 1 }];
  const profiles = [
    { name: 'Standard', range, damage: damage(heavy ? '1d6' : '1d6+2'), effect: 'Standard barrels.',
      ...(heavy ? { skirmish: true } : { tags }),
      actions: [{ name: heavy ? 'Spin Up Leviathan' : 'Spin Up Assault Cannon', activation: 'Quick' }] },
    { name: 'Spin-Up Mode', range, damage: damage(heavy ? '4d6+4' : '1d6+2'), effect: 'Rotating barrels. You are Slowed.',
      tags: [{ id: 'tg_reliable', val: heavy ? 5 : 3 }, ...(heavy ? [{ id: 'tg_heat_self', val: 2 }] : tags)],
      actions: [{ name: 'Cease Spin-Up', activation: 'Protocol' }] },
  ];
  return { mount_type: mount, slots: [{ weapon: { id, instanceId, selectedProfile: 0, data: { id, name, type: 'Cannon', mount, profiles } } }] };
}

const server = await createServer({ mode: 'development', server: { host: '127.0.0.1', port: 0 } });
let browser;
try {
  await server.listen();
  const { importCharacter } = await server.ssrLoadModule('/src/domain/importer.ts');
  const { pilotExample } = await server.ssrLoadModule('/src/data/examples.ts');
  const raw = structuredClone(pilotExample.data);
  raw.mechs[0].loadouts[0].mounts = [cannon('leviathan', true), cannon('left'), cannon('right')];
  const { document } = importCharacter(raw, [], { mechIndex: 0, loadoutIndex: 0, choices: {} });
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 1060 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(server.resolvedUrls.local[0]);
  await page.evaluate(doc => localStorage.setItem('lancer-beacon.v1', JSON.stringify(doc)), document);
  const button = (root, name) => root.getByRole('button', { name, exact: true });
  const reload = async () => {
    await page.reload({ waitUntil: 'networkidle' });
    await button(page, 'Combat').click();
  };
  await reload();
  const ui = page.locator('[data-section="combat-actions"]');
  const [heavy, left, right] = [0, 1, 2].map(i => page.locator('.mount-group').nth(i).locator('.equipment-card'));
  const slowed = page.locator('.condition-toggle').filter({ hasText: /^Slowed/ });
  const latest = page.locator('.roll-history .roll-result').first();
  const confirm = async (card, name, finish = true) => {
    await button(card, 'Use ' + name).click();
    await button(card, 'Begin ' + name).click();
    if (finish) await button(card, 'Finish action').click();
  };
  const standard = async () => {
    await expect(heavy.locator('.profile-mode')).toHaveText('Standard');
    await expect(button(heavy, '1d6 Kinetic')).toBeVisible();
    await expect(heavy.locator(':scope > details .rules-copy')).toHaveText('Standard barrels.');
    await expect(heavy).not.toContainText(/Reliable 5|Heat 2/);
    await expect(button(heavy, 'Use Spin Up Leviathan')).toBeVisible();
  };
  const spun = async () => {
    await expect(heavy.locator('.profile-mode')).toHaveText('Spin-Up Mode');
    await expect(button(heavy, '4d6+4 Kinetic')).toBeVisible();
    await expect(heavy.locator(':scope > details .rules-copy')).toContainText('Rotating barrels.');
    await expect(heavy).toContainText('Reliable 5');
    await expect(heavy).toContainText('Heat 2 (Self)');
    await expect(button(heavy, 'Use Cease Spin-Up')).toBeVisible();
    await expect(slowed).toHaveAttribute('aria-pressed', 'true');
  };
  await standard();
  await heavy.locator('.attack-button').click();
  await expect(button(ui, 'Begin Skirmish')).toBeVisible();
  await button(ui, 'Cancel').click();
  await button(heavy, 'Use Spin Up Leviathan').click();
  await button(heavy, 'Cancel').click();
  await standard();
  await confirm(heavy, 'Spin Up Leviathan', false);
  await expect(heavy.locator('.spin-panel')).toContainText('4d6+4 Kinetic');
  await expect(heavy.locator('.spin-panel')).toContainText('Slowed');
  await expect(button(heavy, '4d6+4 Kinetic')).toBeVisible();
  await expect(ui.locator('.budget-label b')).toHaveText('1 QUICK AVAILABLE');
  await button(heavy, 'Undo').click();
  await standard();
  await expect(slowed).toHaveAttribute('aria-pressed', 'false');

  await ui.locator('summary').filter({ hasText: 'Imported feature actions' }).click();
  await ui.locator('.feature-list').getByRole('button', { name: /Spin Up Leviathan/ }).click();
  await button(ui, 'Begin Spin Up Leviathan').click();
  await spun();
  await button(heavy, '4d6+4 Kinetic').click();
  await expect(latest).toContainText('4d6+4');
  await button(ui, 'End turn').click();
  await ui.locator('.start-turn').click();
  await reload();
  await spun();
  await heavy.locator('.attack-button').click();
  await button(ui, 'Begin Barrage').click();
  await button(ui.getByLabel('Active action', { exact: true }), '4d6+4 Kinetic').click();
  await expect(latest).toContainText('4d6+4');

  await ui.locator('.start-turn').click();
  await page.setViewportSize({ width: 375, height: 812 });
  await confirm(left, 'Spin Up Assault Cannon');
  expect(await left.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await expect(button(left, '1d6+2 Kinetic')).toBeVisible();
  await expect(left).toContainText('Reliable 3');
  await expect(right).not.toContainText('Reliable 3');
  await ui.locator('.start-turn').click();
  await confirm(heavy, 'Cease Spin-Up');
  await standard();
  await expect(slowed).toHaveAttribute('aria-pressed', 'true');
  await slowed.click(); // Add a manual Slowed source before the last cannon stops.
  await confirm(left, 'Cease Spin-Up');
  await expect(left).not.toContainText('Reliable 3');
  await expect(slowed).toHaveAttribute('aria-pressed', 'true');
  await slowed.click();
  await expect(slowed).toHaveAttribute('aria-pressed', 'false');
  expect(errors).toEqual([]);
  console.log('Spin-Up passed for profiles, actions, damage, tags, Slowed, duplicate weapons, Undo and reload.');
} finally {
  await browser?.close();
  await server.close();
}
