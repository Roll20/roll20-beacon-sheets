import { readFile, readdir, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';

// Include the production dependency tree (a superset of tree-shaken modules).
// Do not depend on network access during the deployment build.
export async function writeNotices(out) {
  const lock = JSON.parse(await readFile('package-lock.json', 'utf8'));
  const index = [], text = ['Lancer Field Console — third-party dependency notices'];
  const supplemental = {
    '@roll20-official/beacon-sdk': 'licenses/beacon-sdk-ISC.txt',
    'regexp-quote': 'licenses/regexp-quote.txt',
  };
  await mkdir(join(out, 'licenses', 'dependencies'), { recursive: true });
  for (const [path, entry] of Object.entries(lock.packages).sort(([a], [b]) => a.localeCompare(b))) {
    if (!path || entry.dev) continue;
    let files;
    try { files = await readdir(path, { withFileTypes: true }); }
    catch (error) { if (entry.optional && error.code === 'ENOENT') continue; throw error; }
    const pkg = JSON.parse(await readFile(join(path, 'package.json'), 'utf8'));
    const name = pkg.name, version = pkg.version;
    const chunks = [];
    for (const file of files) {
      if (file.isFile() && /^(licen[cs]e|copying|notice)([.-]|$)/i.test(file.name)) {
        chunks.push(`${file.name}\n\n${await readFile(join(path, file.name), 'utf8')}`);
      }
    }
    if (!chunks.length && supplemental[name]) chunks.push(await readFile(supplemental[name], 'utf8'));
    if (!chunks.length) {
      const readme = files.find(f => f.isFile() && /^readme(?:\.|$)/i.test(f.name));
      if (readme) {
        const contents = await readFile(join(path, readme.name), 'utf8');
        const start = contents.search(/^(?:#{1,6}\s+)?(?:license|copyright|the mit license)\b/im);
        if (start >= 0) chunks.push(contents.slice(start));
      }
    }
    if (!chunks.length) throw new Error(`Missing dependency notice: ${name}@${version}`);
    const license = pkg.license || entry.license || (name === 'regexp-quote' ? 'MIT' : 'See notice');
    const file = `${name.replaceAll('@', '').replaceAll('/', '__')}@${version}.txt`;
    const contents = `${name}@${version}\nDeclared license: ${typeof license === 'string' ? license : JSON.stringify(license)}\n\n${chunks.join('\n\n')}`;
    await writeFile(join(out, 'licenses', 'dependencies', file), contents);
    index.push({ name, version, license, notice: `licenses/dependencies/${file}` });
    text.push(contents);
  }
  await writeFile(join(out, 'licenses', 'dependencies.json'), JSON.stringify(index, null, 2) + '\n');
  await writeFile(join(out, 'THIRD_PARTY_NOTICES.txt'), text.join('\n\n--------------------\n\n') + '\n');
  console.log(`Packaged notices for ${index.length} production dependencies.`);
}
