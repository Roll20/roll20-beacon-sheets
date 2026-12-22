import { describe, expect, it } from 'vitest';
import { decodeDocument } from '../src/adapters/storage';
import { pilotExample } from '../src/data/examples';
import { displayedActions } from '../src/domain/actions';
import { baseActions, effectiveConditions, freshCombat, importedAction, nextTurn, recordAction, requiresBarrage, spentActions, weaponWarnings } from '../src/domain/combat';
import { importCharacter, reimport } from '../src/domain/importer';
import { weaponReliable } from '../src/domain/reliable';
import { profiledActor } from '../src/domain/spinUp';
import { displayedTags } from '../src/domain/tags';
import type { Json, SheetDocument } from '../src/domain/types';

// Standard omits tags, and Spin-Up omits the Standard-only Skirmish exception.
const profiles = [
  { name: 'Standard', skirmish: true, effect: 'Standard fire.', damage: [{ type: 'Kinetic', val: '1d6' }],
    actions: [{ name: 'Spin Up Leviathan', activation: 'Quick' }] },
  { name: 'Spin-Up Mode', effect: 'Rotating barrels.', damage: [{ type: 'Kinetic', val: '4d6+4' }],
    tags: [{ id: 'tg_reliable', val: 5 }, { id: 'tg_heat_self', val: 2 }],
    actions: [{ name: 'Cease Spin-Up', activation: 'Protocol' }] },
];
function fixture(overrides: Json = {}, modes: Json[] = profiles) {
  const raw = structuredClone(pilotExample.data);
  const id = 'mw_leviathan_heavy_assault_cannon';
  const data = { id, name: 'Leviathan', mount: 'Superheavy', type: 'Cannon', profiles: modes, range: [{ type: 'Range', val: 8 }] };
  const weapon = { id, instanceId: 'lev', data, ...overrides };
  raw.mechs[0].loadouts[0].mounts = [{ mount_type: data.mount, slots: [{ weapon }] }];
  return importCharacter(raw, [], { mechIndex: 0, loadoutIndex: 0, choices: {} }).document!;
}
function current(doc: SheetDocument) {
  const actor = profiledActor(doc.actors[1], doc.combatActions);
  const weapon = actor.equipment.find(w => w.key === 'lev')!;
  const action = importedAction(weapon, displayedActions(weapon)[0], 0);
  return { actor, weapon, action };
}
function activate(doc: SheetDocument) {
  const { actor, action } = current(doc);
  return recordAction(doc.combatActions ?? freshCombat(), actor, action, action.payment!);
}

describe('Spin-Up profiles', () => {
  it('switches the roller, tags, actions, effects and Superheavy restrictions on confirmation', () => {
    const doc = fixture();
    const standard = current(doc);
    const warnings = (id: string) => weaponWarnings(current(doc).actor, baseActions('mech').find(a => a.id === id)!,
      [{ key: 'lev', auxiliary: false }], doc.state[standard.actor.id].items, doc.combatActions ?? freshCombat());
    expect(standard.action).toMatchObject({ effect: 'spin-up', payment: 'standard', cost: 1 });
    expect(standard.weapon.damage[0].expression).toBe('1d6');
    expect(weaponReliable(standard.weapon)).toBeUndefined();
    expect(requiresBarrage(standard.weapon)).toBe(false);
    expect(warnings('skirmish')).toEqual([]);
    doc.combatActions = activate(doc);
    const { weapon, action } = current(doc);
    expect(spentActions(doc.combatActions)).toBe(1);
    expect(doc.combatActions.entries[0].weapons).toEqual([]);
    expect(weapon).toMatchObject({ key: 'lev', spinMode: 'spinning', description: 'Rotating barrels.', range: 'Range 8' });
    expect(weapon.damage[0].expression).toBe('4d6+4');
    expect(displayedTags(weapon).map(t => t.label)).toEqual(['Reliable 5', 'Heat 2 (Self)']);
    expect(weaponReliable(weapon)).toMatchObject({ minimum: 5, damageType: 'Kinetic' });
    expect(action).toMatchObject({ effect: 'cease-spin', payment: 'protocol', cost: 0 });
    expect(requiresBarrage(weapon)).toBe(true);
    expect(warnings('skirmish').join(' ')).toContain('require Barrage');
    expect(warnings('barrage')).toEqual([]);
    expect(standard.weapon.spinMode).toBe('standard');
  });

  it('remembers a ceased mode over an initially spinning export, independently of manual Slowed', () => {
    const doc = fixture({ selectedProfile: 1 });
    const actor = doc.actors[1];
    expect(effectiveConditions([], undefined, actor)).toEqual(['Slowed']);
    expect(effectiveConditions(['Slowed'], undefined, actor)).toEqual(['Slowed']);
    doc.combatActions = activate(doc);
    expect(spentActions(doc.combatActions)).toBe(0);
    expect(effectiveConditions([], doc.combatActions, actor)).toEqual([]);
    expect(effectiveConditions(['Slowed'], doc.combatActions, actor)).toEqual(['Slowed']);
    doc.combatActions = nextTurn(doc.combatActions);
    const restored = decodeDocument(JSON.stringify(doc))!;
    const fresh = fixture({ selectedProfile: 1 });
    expect(current(restored).weapon.spinMode).toBe('standard');
    expect(current(reimport(fresh, restored)).weapon.spinMode).toBe('standard');
    expect(current(reimport(fresh, restored, true)).weapon.spinMode).toBe('spinning');
  });

  it('keeps saved customizations and installed mods on both profiles', () => {
    const doc = fixture({ flavorName: 'Thunder', customDamageType: 'Energy', note: 'Pilot note',
      customTags: ['Accurate', 'Reliable 3'], customRange: [{ type: 'Range', val: 12 }],
      mod: { id: 'mod_example', data: { id: 'mod_example', name: 'Example', effect: 'Mod effect.' } } });
    const standard = current(doc).weapon;
    doc.combatActions = activate(doc);
    for (const item of [standard, current(doc).weapon]) {
      expect(item).toMatchObject({ name: 'Thunder', range: 'Range 12', accuracy: 1 });
      expect(weaponReliable(item)).toMatchObject({ minimum: 3, damageType: 'Energy' });
      expect(item.description).toContain('Pilot note');
      expect(item.description).toContain('Mod effect.');
    }
  });

  it.each([0, 1])('recovers legacy profile %i without leaking fields into the alternate', selectedProfile => {
    const doc = fixture({ selectedProfile, flavorName: 'Thunder' });
    const { weapon } = current(doc);
    delete weapon.alternateProfile;
    delete weapon.spinMode;
    delete weapon.actions;
    const restored = decodeDocument(JSON.stringify(doc))!;
    restored.combatActions = activate(restored);
    const alternate = current(restored);
    expect(alternate.weapon.name).toBe('Thunder');
    expect(alternate.weapon.damage[0].expression).toBe(selectedProfile ? '1d6' : '4d6+4');
    expect(requiresBarrage(alternate.weapon)).toBe(!selectedProfile);
    expect(weaponReliable(alternate.weapon)?.minimum).toBe(selectedProfile ? undefined : 5);
    expect(alternate.action.effect).toBe(selectedProfile ? 'spin-up' : 'cease-spin');
  });

  it('leaves a similarly named action alone without a paired profile', () => {
    const doc = fixture({}, [profiles[0]]);
    expect(current(doc).action.effect).toBeUndefined();
    expect(activate(doc).spinModes).toBeUndefined();
  });

  it('preserves legacy notes and distinct overrides without masking the alternate effect', () => {
    const doc = fixture({ customDamageType: 'Energy', customRange: [{ type: 'Range', val: 16 }],
      customTags: ['Accurate'], note: 'Pilot note', mod: { id: 'm', data: { name: 'Mod', effect: 'Bonus.' } } });
    const { weapon } = current(doc);
    delete weapon.alternateProfile;
    delete weapon.spinMode;
    const restored = decodeDocument(doc)!;
    restored.combatActions = activate(restored);
    const other = current(restored).weapon;
    expect(other).toMatchObject({ range: 'Range 16', accuracy: 1, damage: [{ type: 'Energy', expression: '4d6+4' }] });
    expect(other.description).toBe('Rotating barrels.<br><br><b>Notes</b><br>Pilot note<br><br><b>Mod: Mod</b><br>Bonus.');
    expect(displayedTags(other)).toEqual(displayedTags(weapon));
  });

  it('clears the stored mode if a reimport removes that weapon', () => {
    const doc = fixture();
    doc.combatActions = activate(doc);
    const removed = reimport(fixture({ instanceId: 'replacement' }), doc);
    const back = reimport(fixture(), removed);
    expect(current(back).weapon.spinMode).toBe('standard');
    expect(effectiveConditions([], back.combatActions, back.actors[1])).toEqual([]);
  });
});
