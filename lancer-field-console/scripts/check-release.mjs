import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';

for (const file of ['sheet.js', 'sheet.css', 'host.css', 'sheet.json', 'preview.png', 'LICENSE', 'THIRD_PARTY.md', 'THIRD_PARTY_NOTICES.txt', 'assets/powered-by-lancer.svg', 'licenses/dependencies.json']) await access(`dist/${file}`);
const metadata = JSON.parse(await readFile('dist/sheet.json', 'utf8'));
assert.equal(metadata.advanced, true);
assert.equal(metadata.legacy, false);
for (const field of ['authors', 'preview', 'instructions']) assert.equal(typeof metadata[field], 'string');
assert.deepEqual(metadata, JSON.parse(await readFile('sheet.json', 'utf8')));
const notices = JSON.parse(await readFile('dist/licenses/dependencies.json', 'utf8'));
for (const item of notices) await access(`dist/${item.notice}`);
for (const name of ['@roll20-official/beacon-sdk', 'vue', 'dompurify', 'jszip', '@fontsource/inter', 'sanitize-html']) assert(notices.some(n => n.name === name), `Missing notice: ${name}`);
assert(notices.some(n => n.name === 'sanitize-html' && n.version === '2.18.2'));
const css = await readFile('dist/sheet.css', 'utf8'), js = await readFile('dist/sheet.js', 'utf8');
const cdn = process.env.VITE_SHEET_PATH && process.env.VITE_SHEET_SHORT_NAME ? `${process.env.VITE_SHEET_PATH}/${process.env.VITE_SHEET_SHORT_NAME}/` : null;
let assets = 0;
for (const match of css.matchAll(/url\(([^)]+)\)/g)) {
  const url = match[1].replaceAll('"', '').replaceAll("'", '');
  if (url.startsWith('data:')) continue;
  if (cdn) assert(url.startsWith(cdn), `Unexpected asset URL: ${url}`);
  const relative = cdn ? url.slice(cdn.length) : url.replace(/^\.\//, '');
  assert(relative.startsWith('assets/'), `Unexpected asset path: ${relative}`);
  await access(`dist/${relative}`); assets++;
}
assert(assets > 0);
if (cdn) assert(js.includes(`${cdn}assets/powered-by-lancer.svg`), 'Badge URL must use the deployment CDN base');
assert(js.includes('published via the Lancer Third Party License'));
assert(js.includes('Lancer is copyright Massif Press'));
assert(!(await readFile('dist/host.css', 'utf8')).includes('http://localhost'));
console.log(`Release checks passed: metadata, required outputs, ${notices.length} dependency notices, ${assets} font references, badge and credits${cdn ? ', CDN URLs' : ''}.`);
