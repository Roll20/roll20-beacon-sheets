import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
await mkdir('artifacts/reference', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 960 } });
  await page.goto('https://compcon.app', { waitUntil: 'domcontentloaded', timeout: 45000 });
  await page.locator('body').filter({ hasText: /COMP|CON/ }).waitFor({ timeout: 15000 });
  await page.screenshot({ path: 'artifacts/reference/compcon-home.png', fullPage: true });
  await page.getByText(/^pilot roster$/i).click();
  await page.screenshot({ path: 'artifacts/reference/compcon-roster.png', fullPage: true });
  console.log(await page.locator('button, a').evaluateAll(nodes => nodes.map(n => ({ text: n.textContent, label: n.getAttribute('aria-label'), href: n.getAttribute('href') }))));
  console.log((await page.locator('body').innerText()).slice(0, 8000));
} finally { await browser.close(); }
