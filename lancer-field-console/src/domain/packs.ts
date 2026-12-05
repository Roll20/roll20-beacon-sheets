import JSZip from 'jszip';
import { array, record, text, type Json, type Pack } from './types';

const categories: Record<string, string> = {
  frames: 'frames', weapons: 'weapons', systems: 'systems', mods: 'mods', talents: 'talents',
  core_bonuses: 'core_bonuses', pilot_gear: 'pilot_gear', skills: 'skills', tags: 'tags',
  npc_classes: 'npc_classes', npc_templates: 'npc_templates', npc_features: 'npc_features',
  manufacturers: 'manufacturers', backgrounds: 'backgrounds', reserves: 'reserves', bonds: 'bonds', bond_powers: 'bond_powers',
};
const prefixes: Record<string, string> = { frames: 'mf', weapons: 'mw', systems: 'ms', mods: 'wm', talents: 't', core_bonuses: 'cb', pilot_gear: 'pg', tags: 'tg' };

export function parseJSON(raw: string): any {
  if (raw.length > 20_000_000) throw new Error('JSON exceeds the 20 MB import limit.');
  return JSON.parse(raw, (key, value) => {
    if (['__proto__', 'prototype', 'constructor'].includes(key)) throw new Error('Unsafe JSON property.');
    return value;
  });
}

export async function readPack(buffer: ArrayBuffer): Promise<Pack> {
  if (buffer.byteLength > 20_000_000) throw new Error('LCP exceeds the 20 MB import limit.');
  const zip = await JSZip.loadAsync(buffer);
  const files = Object.values(zip.files).filter(f => !f.dir && f.name.endsWith('.json'));
  if (files.length > 500) throw new Error('LCP contains too many JSON files.');
  const docs: Record<string, any> = {};
  let total = 0;
  for (const file of files) {
    // JSZip exposes the uncompressed length before inflation. Bound it as well as the result.
    const uncompressed = (file as any)._data?.uncompressedSize;
    if (uncompressed > 20_000_000) throw new Error('LCP entry is too large.');
    if (typeof uncompressed === 'number') {
      total += uncompressed;
      if (total > 50_000_000) throw new Error('Expanded LCP exceeds 50 MB.');
    }
    const contents = await file.async('string');
    docs[file.name] = parseJSON(contents);
  }
  return packFromFiles(docs);
}

export function packFromFiles(files: Record<string, any>): Pack {
  const manifest = record(files['lcp_manifest.json']);
  if (!text(manifest.name) || !text(manifest.author) || !text(manifest.version)) throw new Error('LCP needs a valid root lcp_manifest.json (name, author, version).');
  const entries: Pack['entries'] = [];
  const add = (category: string, raw: unknown) => {
    const data = { ...record(raw) };
    if (!data.id && prefixes[category] && manifest.item_prefix && data.name) {
      data.id = `${manifest.item_prefix}__${prefixes[category]}_${text(data.name).replace(/[ /-]/g, '_').replace(/[^A-Za-z0-9_]/g, '').toLowerCase()}`;
    }
    if (!text(data.id)) throw new Error(`${manifest.name}: ${category} entry has no ID.`);
    entries.push({ category, data });
  };
  for (const [file, value] of Object.entries(files)) {
    if (file === 'lcp_manifest.json') continue;
    const base = file.replace(/\.json$/, '');
    if (categories[base]) {
      if (!Array.isArray(value)) throw new Error(`${file} must contain an array.`);
      value.forEach(x => add(categories[base], x));
    } else if (/^license_/.test(base)) {
      const frame = array(value).find(x => x.mechtype);
      if (!frame) throw new Error(`${file}: missing frame in license collection.`);
      add('frames', frame);
      array(value).filter(x => x !== frame).forEach(x => add(x.data_type === 'weapon' || x.mount || x.type ? 'weapons' : x.data_type === 'mod' || x.allowed_types ? 'mods' : 'systems', { ...x, license_id: frame.id }));
    } else if (/^npcc_|^npct_/.test(base)) {
      const isClass = base.startsWith('npcc_');
      const owner = array(value).find(x => isClass ? x.role : x.template);
      if (!owner) throw new Error(`${file}: missing NPC class/template.`);
      add(isClass ? 'npc_classes' : 'npc_templates', owner);
      array(value).filter(x => x !== owner).forEach(x => add('npc_features', { ...x, origin: owner.id }));
    } else if (/^npc_/.test(base)) array(value).forEach(x => add('npc_features', x));
  }
  const seen = new Set<string>();
  for (const e of entries) {
    const key = `${e.category}:${e.data.id}`;
    if (seen.has(key)) throw new Error(`${manifest.name}: duplicate content ID ${key}.`);
    seen.add(key);
  }
  return { name: manifest.name, version: manifest.version, entries };
}

export function canonical(value: any): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') return `{${Object.keys(value).filter(k => !['pack', '_id'].includes(k)).sort().map(k => JSON.stringify(k) + ':' + canonical(value[k])).join(',')}}`;
  return JSON.stringify(value);
}
