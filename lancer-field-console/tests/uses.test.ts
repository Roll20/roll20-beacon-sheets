import { describe, expect, it } from 'vitest';
import { equipmentUsePools, parseFrequency, spentUses, normalizeFrequencyUses } from '../src/domain/uses';
import { importCharacter, readCharacter, reimport } from '../src/domain/importer';
import { decodeDocument } from '../src/adapters/storage';
import { npcExample, pilotExample } from '../src/data/examples';
const options = { mechIndex: 0, loadoutIndex: 0, choices: {} };
const build = (raw: any) => importCharacter(raw, [], options).document!;
const npc = () => readCharacter(JSON.stringify(npcExample));

describe('manual use pools', () => {
  it('recognizes explicit frequency formats without guessing conditional prose', () => {
    for (const value of ['1/Scene', '1 / scene', 'once per scene', '1 each scene']) expect(parseFrequency(value)).toEqual({ capacity: 1, period: 'scene' });
    expect(parseFrequency('Twice per round')).toEqual({ capacity: 2, period: 'round' });
    expect(parseFrequency('3/full repair')).toEqual({ capacity: 3, period: 'full repair' });
    for (const value of ['', 'Unlimited', '0/scene', '-1/round', '1d6/scene', '1/scene if the target is marked', '999999999999999999999/round']) expect(parseFrequency(value)).toBeUndefined();
  });
  it('preserves imported spent charges and the effective Limited capacity', () => {
    const raw = readCharacter(JSON.stringify(pilotExample));
    raw.mechs[0].loadouts[0].systems[0].currentUses = 2;
    const doc = build(raw), actor = doc.actors[1], item = actor.equipment.find(e => e.id === 'ms_shield')!;
    const pool = equipmentUsePools(item)[0];
    expect(pool).toEqual({ key: 'limited', label: 'Limited', capacity: 3 });
    expect(spentUses(doc.state[actor.id].items[item.key], pool)).toBe(2);
  });
  it('supports tiered NPC Limited tags and independent charge/frequency pools', () => {
    const raw = npc();
    Object.assign(raw.features[1].data, { tags: [{ id: 'tg_limited', val: [1, 2, 3] }], frequency: '1/scene' });
    const doc = build(raw), item = doc.actors[0].equipment[1];
    const pools = equipmentUsePools(item);
    expect(pools.map(p => p.capacity)).toEqual([2, 1]);
    const state = { uses: 2, loaded: true, destroyed: false, frequencyUses: { [pools[1].key]: 0 } };
    expect(pools.map(p => spentUses(state, p))).toEqual([2, 0]);
  });
  it('shares inherited parent frequencies across alternatives and recovers old saves', () => {
    const raw = npc();
    Object.assign(raw.features[1].data, { frequency: '1/round', actions: [{ name: 'Defend', activation: 'Reaction' }, { name: 'Redirect', activation: 'Reaction' }] });
    const item = build(raw).actors[0].equipment[1];
    expect(equipmentUsePools(item)).toHaveLength(1);
    const expected = equipmentUsePools(item);
    delete item.actions;
    expect(equipmentUsePools(item)).toEqual(expected);
  });
  it('keys distinct actions by name and frequency, independent of ordering', () => {
    const raw = npc();
    raw.features[1].data.actions = [{ name: 'Defend', frequency: '1/round' }, { name: 'Redirect', frequency: '2/scene' }];
    const item = build(raw).actors[0].equipment[1];
    const pools = equipmentUsePools(item);
    item.actions!.reverse();
    expect(equipmentUsePools(item).map(p => p.key)).toEqual(pools.map(p => p.key).reverse());
    expect(pools[0].key).not.toBe(pools[1].key);
  });
  it('saves equipment and shared rule uses through backups/reimport, and resets on explicit reset', () => {
    const raw = readCharacter(JSON.stringify(pilotExample));
    const doc = build(raw), actor = doc.actors[1], key = actor.equipment[0].key;
    const useState = { uses: 1, loaded: true, destroyed: false, frequencyUses: { 'frequency:test': 1 } };
    doc.state[actor.id].items[key] = useState;
    doc.ruleItems = { [doc.rules[0].key]: useState };
    const restored = decodeDocument(JSON.stringify(doc))!;
    const updated = reimport(build(raw), restored);
    expect(updated.state[actor.id].items[key]).toEqual(useState);
    expect(updated.ruleItems).toEqual(doc.ruleItems);
    const reset = reimport(build(raw), restored, true);
    expect(reset.ruleItems).toBeUndefined();
    expect(reset.state[actor.id].items[key].frequencyUses).toBeUndefined();
    expect(doc.state[doc.actors[0].id].items[key]).toBeUndefined();
  });
  it('tolerates absent/malformed legacy counts without erasing over-capacity expenditure', () => {
    const pool = { key: 'frequency:test', label: '1/scene', capacity: 1 };
    expect(spentUses(undefined, pool)).toBe(0);
    expect(spentUses({ uses: 0, loaded: true, destroyed: false, frequencyUses: { [pool.key]: 3 } }, pool)).toBe(3);
    expect(normalizeFrequencyUses({ 'frequency:a': -2, 'frequency:b': 1.8, 'frequency:c': Infinity, other: 2 })).toEqual({ 'frequency:a': 0, 'frequency:b': 1 });
  });
});
