import { describe, it, expect } from 'vitest';
import JSZip from 'jszip';
import { readFileSync, existsSync } from 'node:fs';
import { readCharacter, importCharacter, reimport } from '../src/domain/importer';
import { packFromFiles, parseJSON, readPack } from '../src/domain/packs';
import { clone, type Json } from '../src/domain/types';
import { pilotExample, npcExample } from '../src/data/examples';
import { OfflineStorage, decodeDocument } from '../src/adapters/storage';
const options = { mechIndex: 0, loadoutIndex: 0, choices: {} };
const pilot = () => readCharacter(JSON.stringify(pilotExample));
const npc = () => readCharacter(JSON.stringify(npcExample));
const build = (data: Json) => importCharacter(data, [], options);

describe('native v3 imports', () => {
  it('imports pilot, selected mech, weapon dice, triggers and exported maxima', () => {
    const { document: d, issues } = build(pilot());
    expect(issues).toEqual([]);
    expect(d!.actors).toHaveLength(2);
    expect(d!.actors[1].stats).toMatchObject({ hp: 14, repairCapacity: 6, heatcap: 6, sensorRange: 10 });
    expect(d!.actors[1].equipment).toHaveLength(4);
    expect(d!.actors[1].equipment.find(x => x.id === 'mw_hmg')!.damage[0].expression).toBe('2d6+4');
    expect(d!.triggers[0].bonus).toBe(2);
    expect(d!.state[d!.actors[1].id].resources.corePower.current).toBe(1);
  });
  it('uses assigned Agility when the active mech snapshot still reflects the previous rank', () => {
    const raw = pilot(); raw.level = 2; raw.mechSkills = [0, 4, 0, 0];
    raw.stats.max.agi = 0;
    const mech = raw.mechs[0];
    mech.loadouts[0].systems[0].data.bonuses = [{ id: 'hp', val: 2 }];
    Object.assign(mech.stats.max, { hull: 0, agi: 3, evasion: 11, speed: 5, hp: 13, repairCapacity: 5 });
    Object.assign(mech.stats.current, { agi: 3, evasion: 11, speed: 5, hp: 9 });
    const { document: d, issues } = build(raw);
    expect(issues).toEqual([]);
    expect(d!.actors[0].stats).toMatchObject({ agi: 0, evasion: 10, speed: 4 });
    expect(d!.actors[1].stats).toMatchObject({ agi: 4, evasion: 12, speed: 6, hp: 13 });
    expect(d!.state[mech.id].resources.hp).toEqual({ current: 9, max: 13 });
  });
  it('updates only stale derived stats, keeping bonuses, overrides and already current values', () => {
    const raw = pilot(); raw.mechSkills = [2, 4, 0, 0];
    const mech = raw.mechs[0];
    mech.loadouts[0].systems[0].data.bonuses = [{ id: 'evade', val: 2 }, { id: 'speed', val: 5, replace: true }];
    Object.assign(mech.stats.max, { agi: 3, evasion: 13, speed: 5, sensorRange: 15 });
    expect(build(raw).document!.actors[1].stats).toMatchObject({ agi: 4, evasion: 14, speed: 5, sensorRange: 15 });
    mech.loadouts[0].systems[0].data.bonuses = [];
    Object.assign(mech.stats.max, { evasion: 12, speed: 8 });
    expect(build(raw).document!.actors[1].stats).toMatchObject({ agi: 4, evasion: 12, speed: 8 });
  });
  it('distinguishes a respec to zero from absent or invalid skill data and respects direct skill bonuses', () => {
    const raw = pilot(), mech = raw.mechs[0];
    Object.assign(mech.stats.max, { agi: 2, evasion: 10, speed: 5 });
    expect(build(raw).document!.actors[1].stats).toMatchObject({ agi: 0, evasion: 8, speed: 4 });
    for (const skills of [undefined, [2], [2, null], [2, 'bad']]) {
      raw.mechSkills = skills;
      expect(build(raw).document!.actors[1].stats).toMatchObject({ agi: 2, evasion: 10, speed: 5 });
    }
    raw.mechSkills = [2, 1, 0, 0];
    mech.loadouts[0].systems[0].data.bonuses = [{ id: 'agility', val: 1 }];
    expect(build(raw).document!.actors[1].stats).toMatchObject({ agi: 2, evasion: 10, speed: 5 });
  });
  it('refreshes other stale mech skills without resetting tracked resources on reimport', () => {
    const raw = pilot(), mech = raw.mechs[0];
    mech.stats.max.limitedBonus = 0;
    const previous = build(raw).document!;
    previous.state[mech.id].resources.hp.current = 7;
    raw.mechSkills = [4, 0, 2, 2];
    const next = reimport(build(raw).document!, previous);
    expect(next.actors[1].stats).toMatchObject({
      hull: 4, hp: 18, repairCapacity: 7, sys: 2, edef: 10, techAttack: 2, sp: 7, eng: 2, heatcap: 8, limitedBonus: 1,
    });
    expect(next.state[mech.id].resources.hp).toEqual({ current: 7, max: 18 });
  });
  it('calculates core frame + HASE + grit without a combat snapshot', () => {
    const raw = pilot(); raw.level = 3; raw.mechSkills = [2, 2, 2, 2]; delete raw.mechs[0].stats;
    const { document: d, issues } = build(raw);
    expect(d!.actors[1].stats).toMatchObject({ hp: 16, evasion: 10, edef: 10, heatcap: 8, speed: 5, repairCapacity: 6, sp: 9, saveTarget: 12, techAttack: 2 });
    expect(issues.some(i => i.message.includes('verify'))).toBe(true);
  });
  it('does not use an active-loadout stat snapshot for a different loadout', () => {
    const raw = pilot(); const l = clone(raw.mechs[0].loadouts[0]); l.id = 'second'; l.name = 'Second';
    l.systems[0].data.bonuses = [{ id: 'hp', val: 5 }]; raw.mechs[0].loadouts.push(l);
    const r = importCharacter(raw, [], { ...options, loadoutIndex: 1 });
    expect(r.document!.actors[1].stats.hp).toBe(19);
    expect(r.document!.actors[1].statSource).toContain('Calculated');
  });
  it('selects tiered NPC damage and attack bonuses', () => {
    for (const tier of [1, 2, 3]) {
      const raw = npc(); raw.tier = tier; delete raw.combat_data;
      const d = build(raw).document!;
      expect(d.actors[0].stats.hp).toBe([16, 20, 24][tier - 1]);
      expect(d.actors[0].equipment[0].attackBonus).toBe(tier);
      expect(d.actors[0].equipment[0].damage[0].expression).toBe(String([5, 7, 9][tier - 1]));
    }
  });
  it('applies numeric NPC template bonuses when no snapshot exists', () => {
    const raw = npc(); delete raw.combat_data; raw.templates = [{ id: 'template_demo', data: { id: 'template_demo', name: 'Veteran demo', bonuses: [{ id: 'hp', val: 5 }, { id: 'structure', val: 2, replace: true }] } }];
    expect(build(raw).document!.actors[0].stats).toMatchObject({ hp: 25, structure: 2 });
  });
  it('blocks missing content and imports successfully with its homebrew LCP', () => {
    const raw = pilot(); const system = clone(raw.mechs[0].loadouts[0].systems[0].data); delete raw.mechs[0].loadouts[0].systems[0].data;
    expect(build(raw).document).toBeUndefined();
    const pack = packFromFiles({ 'lcp_manifest.json': { name: 'Test', author: 'Test', version: '1' }, 'systems.json': [system] });
    expect(importCharacter(raw, [pack], options).document!.actors[1].equipment[0].source).toBe('Test @ 1');
  });
  it('requires an explicit resolution of conflicting embedded and pack definitions', () => {
    const raw = pilot(); const system = clone(raw.mechs[0].loadouts[0].systems[0].data); system.name = 'Changed shield';
    const pack = packFromFiles({ 'lcp_manifest.json': { name: 'Test', author: 'Test', version: '2' }, 'systems.json': [system] });
    expect(importCharacter(raw, [pack], options).document).toBeUndefined();
    const d = importCharacter(raw, [pack], { ...options, choices: { 'systems:ms_shield': 'Test @ 2' } }).document!;
    expect(d.actors[1].equipment[0].name).toBe('Changed shield');
  });
  it('preserves resources, item usage, notes and conditions on repeated imports', () => {
    const original = build(pilot()).document!; const id = original.actors[1].id;
    original.state[id].resources.hp.current = 4; original.state[id].resources.heat.current = 7;
    original.state[id].items['example-shield'].uses = 2; original.state[id].conditions = ['Impaired']; original.state[id].notes = 'Keep this';
    const next = reimport(build(pilot()).document!, original);
    expect(next.state[id]).toEqual(original.state[id]);
    expect(next.actors[1].equipment).toHaveLength(4);
    expect(reimport(build(pilot()).document!, original, true).state[id].resources.hp.current).toBe(14);
  });
  it('does not carry combat state to a different character', () => {
    const original = build(npc()).document!; original.state[original.actors[0].id].resources.hp.current = 1;
    const different = npc(); different.id = 'new-npc';
    expect(reimport(build(different).document!, original).state['new-npc'].resources.hp.current).toBe(20);
  });
  it('keeps equipment instances independent', () => {
    const raw = pilot(); const second = clone(raw.mechs[0].loadouts[0].systems[0]); second.instanceId = 'second-shield'; raw.mechs[0].loadouts[0].systems.push(second);
    const d = build(raw).document!, state = d.state[d.actors[1].id]; state.items['example-shield'].uses = 2;
    expect(state.items['second-shield'].uses).toBe(0);
    second.instanceId = 'example-shield'; expect(build(raw).document).toBeUndefined();
  });
  it('rejects wrong formats and dangerous JSON keys', () => {
    expect(() => readCharacter('{broken')).toThrow();
    expect(() => readCharacter('{"id":"v2","mechs":[]}')).toThrow(/native v3/);
    expect(() => parseJSON('{"__proto__":{"owned":true}}')).toThrow(/Unsafe/);
    expect(() => readCharacter('{"npcType":"unit","id":"x","class":{},"tier":5}')).toThrow(/tier/);
  });
});

describe('LCP parsing', () => {
  const manifest = { name: 'Homebrew', author: 'Test', version: '1', item_prefix: 'test' };
  it('reads a real ZIP and generates missing v3 item IDs', async () => {
    const zip = new JSZip(); zip.file('lcp_manifest.json', JSON.stringify(manifest)); zip.file('systems.json', JSON.stringify([{ name: 'Test Shield' }]));
    const p = await readPack(await zip.generateAsync({ type: 'arraybuffer' }));
    expect(p.entries[0].data.id).toBe('test__ms_test_shield');
  });
  it('supports license and NPC collection layouts', () => {
    const p = packFromFiles({ 'lcp_manifest.json': manifest, 'license_test.json': [{ id: 'f', name: 'Frame', mechtype: ['Striker'] }, { id: 'w', name: 'Gun', data_type: 'weapon' }], 'npcc_demo.json': [{ id: 'n', role: 'defender' }, { id: 'nf', name: 'Cannon', base: true }] });
    expect(p.entries.map(x => x.category)).toEqual(['frames', 'weapons', 'npc_classes', 'npc_features']);
    expect(p.entries[3].data.origin).toBe('n');
  });
  it('rejects malformed and duplicate content', () => {
    expect(() => packFromFiles({})).toThrow(/manifest/);
    expect(() => packFromFiles({ 'lcp_manifest.json': manifest, 'systems.json': {} })).toThrow(/array/);
    expect(() => packFromFiles({ 'lcp_manifest.json': manifest, 'systems.json': [{ id: 'a' }, { id: 'a' }] })).toThrow(/duplicate/);
  });
  it.skipIf(!existsSync(new URL('../fixtures/europa-cega.lcp', import.meta.url)))('resolves the local Europa/CEGA NPC pack at every tier', async () => {
    const buffer = readFileSync(new URL('../fixtures/europa-cega.lcp', import.meta.url));
    const p = await readPack(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength));
    for (const tier of [1, 2, 3]) {
      const raw = { npcType: 'unit', id: `wyvern-${tier}`, name: 'Wyvern', tier, class: { id: 'npc_europa_wyvern' }, templates: [], features: [] };
      const r = importCharacter(raw, [p], options); expect(r.issues.filter(x => x.severity === 'error')).toEqual([]);
      const a = r.document!.actors[0]; expect(a.equipment).toHaveLength(6);
      expect(a.stats.hp).toBe([15, 18, 21][tier - 1]);
      expect(a.equipment.find(e => e.id === 'npc_europa_wyvern_weapon_0')!.damage[0].expression).toBe(String([6, 8, 10][tier - 1]));
    }
  });
});

describe('saved state', () => {
  it('round trips a fully resolved character without LCP files', () => {
    const data = new Map<string, string>(); const storage = new OfflineStorage({ getItem: k => data.get(k) || null, setItem: (k, v) => { data.set(k, v); } });
    const d = build(pilot()).document!; storage.save(d); expect(storage.load()).toEqual(d);
  });
  it('rejects unsupported versions rather than replacing them with an empty sheet', () => { expect(() => decodeDocument('{"schemaVersion":2}')).toThrow(/unsupported/); });
});
