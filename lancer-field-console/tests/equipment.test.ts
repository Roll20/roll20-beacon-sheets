import { describe, expect, it } from 'vitest';
import { importCharacter, readCharacter, reimport } from '../src/domain/importer';
import { equipmentClassification, mechEquipmentSections } from '../src/domain/equipment';
import { decodeDocument } from '../src/adapters/storage';
import { pilotExample, npcExample } from '../src/data/examples';

const options = { mechIndex: 0, loadoutIndex: 0, choices: {} };
const pilot = () => readCharacter(JSON.stringify(pilotExample));

describe('equipment classification and mounts', () => {
  it('uses NPC feature types and weapon classes without changing action timing or attack fields', () => {
    const raw = readCharacter(JSON.stringify(npcExample));
    raw.features[0].data.weapon_type = 'Heavy Launcher';
    Object.assign(raw.features[1].data, { type: 'System', actions: [{ name: 'Burn', activation: 'Quick' }] });
    const npc = importCharacter(raw, [], options).document!.actors[0];
    expect(npc.mounts).toBeUndefined();
    expect(npc.equipment.map(equipmentClassification)).toEqual(['Heavy Launcher', 'System']);
    expect(npc.equipment[0].attackBonus).toBe(2);
    expect(npc.equipment[1].actions![0].activation).toBe('Quick Action');
    for (const type of ['Reaction', 'Trait', 'Tech', 'Homebrew feature']) {
      npc.equipment[1].data.type = type;
      expect(equipmentClassification(npc.equipment[1])).toBe(type);
    }
    delete npc.equipment[1].data.type;
    expect(equipmentClassification(npc.equipment[1])).toBe('Feature');
  });
  it('keeps weapon size distinct from the assigned mount and uses selected profile types', () => {
    const raw = pilot(), loadout = raw.mechs[0].loadouts[0];
    loadout.mounts[0].mount_type = 'Flex';
    loadout.mounts[0].slots[0].weapon.data.profiles = [{ name: 'Close', type: 'CQB' }, { name: 'Far', type: 'Rifle' }];
    loadout.mounts[0].slots[0].weapon.selectedProfile = 1;
    const doc = importCharacter(raw, [], options).document!, mech = doc.actors[1];
    const section = mechEquipmentSections(mech).mounts[0];
    expect(section.label).toBe('Flex mount 1');
    expect(equipmentClassification(section.items[0])).toBe('Main Rifle');
    expect(equipmentClassification(mech.equipment.find(e => e.category === 'systems')!)).toBe('System');
    expect(equipmentClassification(doc.actors[0].equipment[0])).toBe('Weapon');
    const talent = doc.rules.find(e => e.category === 'talents')!;
    expect(equipmentClassification(talent)).toBe('Rank 1');
  });
  it('retains ordered duplicate, empty, extra-slot, bonus, special and integrated mounts', () => {
    const raw = pilot(), loadout = raw.mechs[0].loadouts[0];
    const weapon = (id: string) => {
      const value = structuredClone(loadout.mounts[0].slots[0].weapon);
      value.id = id; value.instanceId = id; value.data.id = id; return value;
    };
    loadout.mounts[0].extra = [{ weapon: weapon('extra-slot') }];
    loadout.mounts.push({ mount_type: 'Main', slots: [{ size: 'Main', weapon: null }], extra: [] });
    loadout.bonus_mounts = [{ mount_type: 'Aux/Aux', slots: [{ weapon: weapon('bonus') }] }];
    loadout.improved_armament = { mount_type: 'Flex', slots: [{ weapon: weapon('improved') }] };
    loadout.integratedWeapon = { mount_type: 'Auxiliary', slots: [{ weapon: weapon('core-integrated') }] };
    loadout.superheavy_mounting = { mount_type: 'Heavy', slots: [] };
    loadout.integratedMounts = [{ weapon: weapon('frame-integrated') }, { weapon: null }];
    const doc = importCharacter(raw, [], options).document!, mech = doc.actors[1];
    const sections = mechEquipmentSections(mech);
    expect(sections.mounts.map(m => m.label)).toEqual(['Main mount 1', 'Heavy mount 2', 'Flex mount 3', 'Main mount 4', 'Aux/Aux mount 5', 'Flex mount 6', 'Auxiliary mount 7', 'Integrated mount 1', 'Integrated mount 2']);
    expect(sections.mounts[0].items).toHaveLength(2);
    expect(sections.mounts[3].items).toEqual([]);
    expect(sections.mounts[8].items).toEqual([]);
    expect(new Set(mech.mounts!.map(m => m.id)).size).toBe(9);
    const keys = [...sections.mounts.flatMap(m => m.items), ...sections.systems, ...sections.unassigned].map(e => e.key);
    expect(keys.sort()).toEqual(mech.equipment.map(e => e.key).sort());
    expect(new Set(keys).size).toBe(keys.length);
    expect(decodeDocument(JSON.stringify(doc))!.actors[1].mounts).toEqual(mech.mounts);
  });
  it('recovers occupied legacy mounts, collects ambiguous integrated weapons, and retains unassigned items', () => {
    const mech = importCharacter(pilot(), [], options).document!.actors[1];
    delete mech.mounts;
    const weapons = mech.equipment.filter(e => e.category === 'weapons');
    expect(mechEquipmentSections(mech).mounts).toHaveLength(3);
    weapons[0].mount = 'Integrated'; weapons[1].mount = 'Integrated'; weapons[2].mount = '';
    const sections = mechEquipmentSections(mech);
    expect(sections.mounts).toHaveLength(1);
    expect(sections.mounts[0]).toMatchObject({ label: 'Integrated weapons', items: [weapons[0], weapons[1]] });
    expect(sections.unassigned).toEqual([weapons[2]]);
  });
  it('hides unacquired special placeholders while retaining empty acquired mounts', () => {
    const raw = pilot(), loadout = raw.mechs[0].loadouts[0];
    loadout.improved_armament = { mount_type: 'Flex', slots: [{ weapon: null }] };
    loadout.integratedWeapon = { mount_type: 'Aux', slots: [{ weapon: null }] };
    loadout.superheavy_mounting = { mount_type: 'Superheavy', slots: [{ weapon: null }] };
    expect(importCharacter(raw, [], options).document!.actors[1].mounts).toHaveLength(3);
    raw.core_bonuses = ['cb_integrated_weapon', 'cb_improved_armament', 'cb_superheavy_mounting'].map(id => ({ id, data: { id, name: id } }));
    // Improved Armament and Superheavy Mounting require fewer than three base mounts.
    expect(importCharacter(raw, [], options).document!.actors[1].mounts!.map(m => m.label)).toEqual(['Main mount 1', 'Heavy mount 2', 'Flex mount 3', 'Aux mount 5']);
    loadout.mounts.pop();
    expect(importCharacter(raw, [], options).document!.actors[1].mounts).toHaveLength(5);
    raw.core_bonuses = [];
    raw.mechs[0].frameData.traits.push({ name: 'Synthetic mount grant', bonuses: [{ id: 'superheavy_mounting', val: 1 }] });
    expect(importCharacter(raw, [], options).document!.actors[1].mounts!.map(m => m.label)).toEqual(['Main mount 1', 'Heavy mount 2', 'Superheavy mount 5']);
  });
  it('never duplicates equipment from malformed or stale saved mount references', () => {
    const mech = importCharacter(pilot(), [], options).document!.actors[1];
    const weapon = mech.equipment.find(e => e.category === 'weapons')!, system = mech.equipment.find(e => e.category === 'systems')!;
    mech.mounts = [{ id: 'one', label: 'Main mount 1', equipmentKeys: [weapon.key, weapon.key, system.key, 'missing'] }, { id: 'two', label: 'Main mount 2', equipmentKeys: [weapon.key] }];
    const sections = mechEquipmentSections(mech);
    expect(sections.mounts[0].items).toEqual([weapon]);
    expect(sections.mounts[1].items).toEqual([]);
    expect([...sections.mounts.flatMap(m => m.items), ...sections.systems, ...sections.unassigned].map(e => e.key).sort()).toEqual(mech.equipment.map(e => e.key).sort());
  });
  it('preserves equipment keys and tracked state when reimport adds empty-mount metadata', () => {
    const raw = pilot();
    const before = importCharacter(raw, [], options).document!, mech = before.actors[1];
    delete mech.mounts;
    const state = before.state[mech.id];
    state.resources.hp.current = 3;
    for (const value of Object.values(state.items)) { value.uses = 2; value.loaded = false; value.destroyed = true; }
    raw.mechs[0].loadouts[0].mounts.push({ mount_type: 'Main', slots: [] });
    const next = reimport(importCharacter(raw, [], options).document!, before);
    expect(next.actors[1].equipment.map(e => e.key)).toEqual(mech.equipment.map(e => e.key));
    expect(next.state[mech.id]).toEqual(state);
    expect(next.actors[1].mounts).toHaveLength(4);
  });
});
