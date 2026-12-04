import { describe, expect, it } from 'vitest';
import { actionBadge, displayedTags, missingRule, rulesBadge, tagReference } from '../src/domain/tags';
import { importCharacter, readCharacter, reimport } from '../src/domain/importer';
import { decodeDocument } from '../src/adapters/storage';
import { npcExample } from '../src/data/examples';
import type { Pack } from '../src/domain/types';

const options = { mechIndex: 0, loadoutIndex: 0, choices: {} };
const npc = () => readCharacter(JSON.stringify(npcExample));
const pack = (name: string, description: string): Pack => ({ name, version: '1', entries: [{ category: 'tags', data: { id: 'tg_homebrew', name: 'Test tag {VAL}', description } }] });

describe('rules badge definitions', () => {
  it('resolves core values, defaults, aliases, action timing and unknown tags', () => {
    expect(rulesBadge({ id: 'tg_reliable', val: [1, 2, 3] }, undefined, 2)).toMatchObject({ label: 'Reliable 2', description: expect.stringContaining('2 damage') });
    expect(rulesBadge({ id: 'tg_accurate' })).toMatchObject({ label: 'Accurate 1', description: expect.stringContaining('+1 Accuracy') });
    expect(rulesBadge({ id: 'tg_limited', val: 0 }).description).toContain('0 times');
    expect(tagReference('reliable 2')).toEqual({ id: 'tg_reliable', val: '2' });
    for (const label of ['Reaction', 'Quick Action', 'Full Action', 'Protocol', 'Free Action', 'Quick Tech', 'Full Tech']) expect(actionBadge(label).description).not.toBe(missingRule);
    expect(rulesBadge({ id: 'tg_unknown' })).toMatchObject({ label: 'unknown', description: missingRule });
    expect(tagReference('Highly reliable 2')).toEqual({ id: 'Highly reliable 2', name: 'Highly reliable 2' });
  });
  it('substitutes parameters as text rather than imported HTML', () => {
    const badge = rulesBadge({ id: 'test', val: '<b>payload</b>' }, { name: 'Custom {VAL}', description: '<b>Value:</b> {VAL}' });
    expect(badge.label).toBe('Custom <b>payload</b>');
    expect(badge.description).toBe('<b>Value:</b> &lt;b&gt;payload&lt;/b&gt;');
  });
  it('persists embedded and LCP definitions, without changing gameplay tags or stat snapshots', () => {
    const raw = npc();
    raw.features[0].data.tags = [{ id: 'tg_loading' }, { id: 'tg_accurate' }, { id: 'tg_limited', val: 2 }, { id: 'tg_homebrew', val: [1, 3, 5] }, { id: 'tg_inline', name: 'Inline', description: 'Embedded rules.' }];
    const document = importCharacter(raw, [pack('Homebrew', 'Value {VAL}.')], options).document!;
    const item = document.actors[0].equipment[0];
    expect(item).toMatchObject({ loading: true, accuracy: 1, limited: 2 });
    expect(item.tags).toContain('limited 2');
    expect(item.tagDetails![3]).toMatchObject({ label: 'Test tag 3', description: 'Value 3.' });
    expect(item.tagDetails![4].description).toBe('Embedded rules.');
    expect(document.actors[0].statSource).toBe(importCharacter(raw, [], options).document!.actors[0].statSource);
    expect(decodeDocument(JSON.stringify(document))!.actors[0].equipment[0].tagDetails).toEqual(item.tagDetails);
  });
  it('asks for a source on conflicting custom rules but never blocks for missing descriptions', () => {
    const raw = npc(); raw.features[0].data.tags = [{ id: 'tg_homebrew', val: 2 }, { id: 'tg_absent' }];
    const packs = [pack('A', 'First'), pack('B', 'Second')];
    const conflict = importCharacter(raw, packs, options);
    expect(conflict.issues.find(i => i.key === 'tags:tg_homebrew')?.choices).toEqual(['A @ 1', 'B @ 1']);
    const resolved = importCharacter(raw, packs, { ...options, choices: { 'tags:tg_homebrew': 'B @ 1' } });
    expect(resolved.issues.filter(i => i.severity === 'error')).toEqual([]);
    expect(resolved.document!.actors[0].equipment[0].tagDetails!.map(t => t.description)).toEqual(['Second', missingRule]);
    expect(resolved.document!.actors[0].statSource).toBe(importCharacter(raw, [], options).document!.actors[0].statSource);
  });
  it('honors custom-tag replacement and supports old saves without guessing from raw definitions', () => {
    const raw = npc(); raw.features[0].customTags = ['reliable 2', 'Unfamiliar'];
    const document = importCharacter(raw, [], options).document!;
    const item = document.actors[0].equipment[0];
    expect(item.tagDetails!.map(t => t.id)).toEqual(['tg_reliable', 'Unfamiliar']);
    delete item.tagDetails;
    expect(displayedTags(item).map(t => t.label)).toEqual(item.tags);
    expect(displayedTags(item)[0].description).toContain('2 damage');
    expect(displayedTags(item)[1].description).toBe(missingRule);
    const state = document.state[document.actors[0].id];
    state.resources.hp.current = 3;
    state.items[item.key].loaded = false;
    const updated = reimport(importCharacter(raw, [], options).document!, document);
    expect(updated.state[updated.actors[0].id]).toEqual(state);
    expect(updated.actors[0].equipment[0].tagDetails).toBeDefined();
  });
});
