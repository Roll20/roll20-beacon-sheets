import { createServer } from 'vite';
import { chromium, expect } from '@playwright/test';
import { mkdir, readFile } from 'node:fs/promises';

const server = await createServer({ mode: 'development', server: { host: '127.0.0.1', port: 0 } });
let browser;
try {
  await server.listen();
  const { readCharacter, importCharacter } = await server.ssrLoadModule('/src/domain/importer.ts');
  const { npcExample } = await server.ssrLoadModule('/src/data/examples.ts');
  const options = { mechIndex: 0, loadoutIndex: 0, choices: {} };
  const raw = readCharacter(JSON.stringify(npcExample));
  raw.features[0].data.tags.push({ id: 'tg_reliable', val: [1, 2, 3] }, { id: 'tg_limited', val: 2 });
  raw.features[1].data.actions = [{ name: 'Defensive screen', activation: 'Reaction', frequency: '1/round', trigger: 'An attack is declared.' }];
  raw.features[1].data.tags = [{ id: 'custom', name: 'Custom rule', description: '<b>Custom effect.</b><img src=x onerror="window.badgeUnsafe=1"><script>window.badgeUnsafe=1</script>' + '<p>Long reference text.</p>'.repeat(35) }, { id: 'missing', name: 'Unknown rule' }];
  const doc = importCharacter(raw, [], options).document;
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 960 }, hasTouch: true });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', msg => { if (msg.type() === 'warning' && msg.text().includes('[Vue warn]')) errors.push(msg.text()); });
  await page.goto(server.resolvedUrls.local[0]);
  const load = async document => {
    await page.evaluate(doc => localStorage.setItem('lancer-beacon.v1', JSON.stringify(doc)), document);
    await page.reload({ waitUntil: 'networkidle' });
  };
  const tooltip = page.getByRole('tooltip');
  const badge = name => page.getByRole('button', { name, exact: true });
  const readable = async locator => {
    const contrast = await locator.evaluate(el => {
      const luminance = color => {
        const rgb = color.match(/[\d.]+/g).slice(0, 3).map(Number).map(v => v / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
        return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
      };
      const style = getComputedStyle(el), fg = luminance(style.color), bg = luminance(style.backgroundColor);
      return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
    });
    expect(contrast).toBeGreaterThanOrEqual(4.5);
  };
  const inBounds = async () => {
    const box = await tooltip.boundingBox();
    const viewport = page.viewportSize();
    expect(box.x).toBeGreaterThanOrEqual(7);
    expect(box.y).toBeGreaterThanOrEqual(7);
    expect(box.x + box.width).toBeLessThanOrEqual(viewport.width - 7);
    expect(box.y + box.height).toBeLessThanOrEqual(viewport.height - 7);
  };
  await load(doc);
  await badge('Loading').hover();
  await expect(tooltip).toContainText('must be reloaded');
  await readable(badge('Loading'));
  await readable(badge('Reliable 2'));
  await readable(tooltip);
  await expect(tooltip).toHaveCount(1);
  await inBounds();
  await tooltip.hover();
  await expect(tooltip).toBeVisible();
  await page.mouse.move(0, 0);
  await expect(tooltip).toHaveCount(0);
  await badge('Reliable 2').focus();
  await expect(tooltip).toContainText('2 damage');
  expect(await badge('Reliable 2').getAttribute('aria-describedby')).toBe(await tooltip.getAttribute('id'));
  await page.keyboard.press('Escape');
  await expect(tooltip).toHaveCount(0);
  await expect(badge('Reliable 2')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(badge('Limited 2')).toBeFocused();
  await expect(tooltip).toContainText('2 times');
  await badge('Reliable 2').click();
  await page.mouse.move(0, 0);
  await expect(tooltip).toContainText('2 damage');
  await mkdir('artifacts', { recursive: true });
  await page.screenshot({ path: 'artifacts/tooltip-dark.png' });
  await badge('Reliable 2').click();
  await expect(tooltip).toHaveCount(0);
  await badge('Loading').click();
  await page.locator('.section-heading').first().click();
  await expect(tooltip).toHaveCount(0);

  await badge('Custom rule').click();
  await expect(tooltip).toContainText('Custom effect.');
  await expect(tooltip.locator('img,script,svg')).toHaveCount(0);
  expect(await page.evaluate(() => window.badgeUnsafe)).toBeUndefined();
  expect(await tooltip.evaluate(el => el.scrollHeight > el.clientHeight)).toBe(true);
  await tooltip.focus();
  await page.keyboard.press('End');
  await expect.poll(() => tooltip.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
  await inBounds();
  await page.keyboard.press('Escape');
  await expect(tooltip).toHaveCount(0);
  await expect(badge('Custom rule')).toBeFocused();
  await badge('Unknown rule').click();
  await expect(tooltip).toContainText('No rules description was supplied');
  await page.getByRole('button', { name: 'Combat', exact: true }).click();
  await badge('Reaction').click();
  await expect(tooltip).toContainText('activated as a reaction');
  await expect(page.locator('.action-trigger')).toBeVisible();
  await expect(page.locator('.action-frequency')).toBeVisible();
  const conditions = page.locator('[data-section="conditions"]');
  const conditionButton = name => conditions.getByRole('button', { name, exact: true });
  const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem('lancer-beacon.v1')));
  await page.keyboard.press('Escape');
  const beforeConditions = await stored();
  await conditionButton('Impaired').hover();
  await page.waitForTimeout(1100);
  await expect(tooltip).toHaveCount(0);
  await conditionButton('Impaired rules').hover();
  await page.waitForTimeout(500);
  await expect(tooltip).toHaveCount(0);
  await page.mouse.move(0, 0);
  await page.waitForTimeout(650);
  await expect(tooltip).toHaveCount(0);
  await conditionButton('Impaired rules').hover();
  await expect(tooltip).toContainText('+1 difficulty');
  await readable(tooltip);
  await inBounds();
  await page.screenshot({ path: 'artifacts/condition-tooltip-dark.png' });
  await page.keyboard.press('Escape');
  for (const name of ['Impaired', 'Jammed', 'Slowed', 'Immobilized', 'Stunned', 'Exposed', 'Shredded', 'Prone', 'Hidden', 'Invisible', 'Lock On', 'Danger Zone']) {
    await conditionButton(`${name} rules`).click();
    await expect(tooltip.locator('.rules-tooltip-title')).toHaveText(name);
    await expect(tooltip).not.toContainText('No rules description');
    await conditionButton(`${name} rules`).click();
  }
  expect(await stored()).toEqual(beforeConditions);
  await conditionButton('Impaired').click();
  await expect(conditionButton('Impaired')).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(async () => (await stored()).state[doc.actors[0].id].conditions.includes('Impaired')).toBe(true);
  const withImpaired = await stored();
  await conditionButton('Impaired rules').focus();
  await expect(tooltip).toContainText('+1 difficulty');
  await page.keyboard.press('Escape');
  expect(await stored()).toEqual(withImpaired);
  await conditionButton('Impaired').click();
  await expect(conditionButton('Impaired')).toHaveAttribute('aria-pressed', 'false');
  await conditions.getByLabel('Custom condition').fill('Marked by beacon');
  await conditionButton('Add').click();
  await conditionButton('Marked by beacon rules').click();
  await expect(tooltip).toContainText('custom condition');
  await expect(tooltip).toContainText('ask your GM');
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Switch to light theme' }).click();
  await conditionButton('Prone rules').tap();
  await expect(tooltip).toContainText('standing up');
  await readable(tooltip);
  await inBounds();
  await page.screenshot({ path: 'artifacts/condition-tooltip-light-mobile.png' });
  await conditionButton('Prone rules').tap();
  await expect(tooltip).toHaveCount(0);
  await badge('Reliable 2').tap();
  await expect(tooltip).toContainText('2 damage');
  await readable(badge('Reliable 2'));
  await readable(badge('Loading'));
  await readable(tooltip);
  await inBounds();
  await page.screenshot({ path: 'artifacts/tooltip-light-mobile.png' });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await badge('Reliable 2').tap();
  await expect(tooltip).toHaveCount(0);
  await badge('Custom rule').tap();
  await inBounds();
  await page.setViewportSize({ width: 390, height: 360 });
  // A resize can move the anchor offscreen, which dismisses its tooltip.
  await page.keyboard.press('Escape');
  await badge('Custom rule').tap();
  await expect(tooltip).toBeVisible();
  await inBounds();

  // Read-only condition controls still expose rules, without allowing toggles.
  await page.evaluate(async () => {
    const source = await (await fetch('/src/components/ConditionButton.vue')).text();
    const vueUrl = source.match(/from ["']([^"']*\/vue\.js[^"']*)["']/)[1];
    const { createApp, h } = await import(vueUrl);
    const { default: ConditionButton } = await import('/src/components/ConditionButton.vue');
    const root = document.createElement('div'); root.id = 'readonly-condition'; root.className = 'conditions';
    document.querySelector('.console-shell').append(root);
    window.conditionToggleCount = 0;
    const app = createApp({ render: () => h(ConditionButton, { name: 'Impaired', applied: true, editable: false, onToggle: () => window.conditionToggleCount++ }) });
    app.config.idPrefix = 'readonly-condition'; app.mount(root);
  });
  const readOnly = page.locator('#readonly-condition');
  await expect(readOnly.getByRole('button', { name: 'Impaired', exact: true })).toBeDisabled();
  await readOnly.getByRole('button', { name: 'Impaired rules', exact: true }).tap();
  await expect(tooltip).toContainText('+1 difficulty');
  expect(await page.evaluate(() => window.conditionToggleCount)).toBe(0);
  await page.keyboard.press('Escape');

  const legacy = structuredClone(doc);
  delete legacy.actors[0].equipment[0].tagDetails;
  await load(legacy);
  await badge('reliable 2').click();
  await expect(tooltip).toContainText('2 damage');

  // The optional private export is read only and never saved or screenshotted.
  if (process.argv[2]) {
    const result = importCharacter(readCharacter(await readFile(process.argv[2], 'utf8')), [], options);
    expect(result.issues.filter(i => i.severity === 'error')).toEqual([]);
    await page.setViewportSize({ width: 1280, height: 960 });
    await load(result.document);
    const badges = page.locator('.equipment-card .rules-badge');
    const count = await badges.count();
    expect(count).toBeGreaterThan(0);
    for (let i = 0; i < count; i++) {
      await badges.nth(i).click();
      await expect(tooltip).toBeVisible();
      await expect(tooltip).not.toContainText('No rules description was supplied');
      await inBounds();
      await page.keyboard.press('Escape');
    }
    console.log(`Private export: ${count} badges have working rules tooltips.`);
  }
  expect(errors).toEqual([]);
  console.log('Tooltip checks passed: hover, focus/Tab, tap, Escape, outside dismissal, one open panel, values, legacy saves, sanitized and scrollable content, viewport boundaries and both themes.');
} finally { if (browser) await browser.close(); await server.close(); }
