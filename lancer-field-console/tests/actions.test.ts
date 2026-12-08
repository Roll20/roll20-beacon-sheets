import { describe, expect, it } from 'vitest';
import { displayedActions, readEquipmentActions } from '../src/domain/actions';
import { importCharacter, readCharacter, reimport } from '../src/domain/importer';
import { decodeDocument } from '../src/adapters/storage';
import { npcExample, pilotExample } from '../src/data/examples';

const options = { mechIndex: 0, loadoutIndex: 0, choices: {} };
const reaction = { name: 'Defensive pulse', activation: 'Reaction', frequency: '1/round', trigger: 'An attack is declared.', detail: 'Apply the defense manually.' };

describe('equipment action timing', () => {
  it('imports a structured NPC reaction without duplicating the effect', () => {
    const raw = readCharacter(JSON.stringify(npcExample));
    Object.assign(raw.features[1].data, { type: 'Reaction', actions: [reaction] });
    const document = importCharacter(raw, [], options).document!;
    const item = document.actors[0].equipment[1];
    expect(item.actions).toEqual([{ name: reaction.name, activation: 'Reaction', frequency: reaction.frequency, trigger: reaction.trigger, description: reaction.detail }]);
    expect(item.description).not.toContain(reaction.detail);
    expect(decodeDocument(JSON.stringify(document))!.actors[0].equipment[1].actions).toEqual(item.actions);
  });
  it('supports NPC reaction metadata stored directly on a feature', () => {
    expect(readEquipmentActions({ name: 'Countermeasure', type: 'Reaction', trigger: 'An ally is attacked.', frequency: '1/round', effect: 'Already in the general description.' }))
      .toEqual([{ name: 'Countermeasure', activation: 'Reaction', trigger: 'An ally is attacked.', frequency: '1/round', description: '' }]);
  });
  it('keeps distinct pilot/mech actions, selected profiles, and acquired talent ranks', () => {
    const raw = readCharacter(JSON.stringify(pilotExample));
    raw.loadouts[0].weapons[0].data.actions = [reaction, { name: 'Prepare', activation: 'quick', detail: 'Prepare the device.' }];
    const weapon = raw.mechs[0].loadouts[0].mounts[0].slots[0].weapon;
    weapon.data.profiles = [{ name: 'Defense', actions: [reaction] }, { name: 'Assault', actions: [{ name: 'Burst', activation: 'Full', detail: 'Fire a burst.' }] }];
    weapon.selectedProfile = 1;
    raw.talents[0].data.ranks[0].actions = [reaction];
    raw.talents[0].data.ranks.push({ name: 'Unlearned', actions: [{ name: 'Future action', activation: 'Full' }] });
    const doc = importCharacter(raw, [], options).document!;
    expect(doc.actors[0].equipment[0].actions!.map(a => a.activation)).toEqual(['Reaction', 'Quick Action']);
    expect(doc.actors[1].equipment.find(e => e.id === weapon.id)!.actions!.map(a => a.activation)).toEqual(['Full Action']);
    expect(doc.rules.find(r => r.category === 'talents')!.actions!.map(a => a.name)).toEqual(['Rank 1 / Defensive pulse']);
  });
  it('keeps nested action names and unknown homebrew activation labels without guessing from prose', () => {
    const actions = readEquipmentActions({ actions: [{ name: 'Choose mode', activation: 'Free', sub_actions: [null, {}, { name: 'Scan', activation: 'quick_tech' }, { name: 'Signal', activation: 'Homebrew Phase' }] }] });
    expect(actions.map(a => [a.name, a.activation])).toEqual([['Choose mode', 'Free Action'], ['Choose mode / Scan', 'Quick Tech'], ['Choose mode / Signal', 'Homebrew Phase']]);
    expect(readEquipmentActions({ type: 'Weapon', effect: 'This movement may provoke reactions.' })).toEqual([]);
    expect(readEquipmentActions({ actions: [null, 'Reaction', {}] })).toEqual([]);
  });
  it('recovers timing from old saves and keeps combat state when reimported', () => {
    const raw = readCharacter(JSON.stringify(npcExample));
    raw.features[1].data.actions = [reaction];
    const old = importCharacter(raw, [], options).document!;
    const item = old.actors[0].equipment[1];
    delete item.actions;
    item.description += `<br><br><b>${reaction.name}</b><br>${reaction.detail}`;
    old.state[old.actors[0].id].resources.hp.current = 3;
    const restored = decodeDocument(JSON.stringify(old))!;
    expect(displayedActions(restored.actors[0].equipment[1])[0]).toMatchObject({ activation: 'Reaction', frequency: '1/round', trigger: reaction.trigger, description: '' });
    const updated = reimport(importCharacter(raw, [], options).document!, restored);
    expect(updated.state[updated.actors[0].id].resources.hp.current).toBe(3);
    expect(updated.actors[0].equipment[1].actions![0].description).toBe(reaction.detail);
  });
});
