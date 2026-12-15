import { describe, expect, it } from 'vitest';
import { baseActions, effectiveConditions, endSteadyAim, freshCombat, importedAction, nextTurn, normalizeCombat, recordAction, spentActions, steadyAimAccuracy, steadyAimActive, weaponWarnings } from '../src/domain/combat';
import { importCharacter, readCharacter, reimport } from '../src/domain/importer';
import { pilotExample } from '../src/data/examples';
import { decodeDocument } from '../src/adapters/storage';
import { clone, type Equipment } from '../src/domain/types';
import { accuracySummary, sourcedCheck, weaponAccuracySources } from '../src/domain/rolls';
import { renderRollCard } from '../src/domain/chat';

function fixture() {
  const raw = readCharacter(JSON.stringify(pilotExample));
  raw.talents = [{ id: 't_crack_shot', rank: 1, data: { id: 't_crack_shot', name: 'Crack Shot', ranks: [{ name: 'Steady', actions: [{ name: 'Steady Aim', activation: 'Protocol', detail: 'Steady Aim test.' }] }] } }];
  const doc = importCharacter(raw, [], { mechIndex: 0, loadoutIndex: 0, choices: {} }).document!;
  const actor = doc.actors[1], item = doc.rules.find(i => i.id === 't_crack_shot')!;
  const action = importedAction(item, item.actions![0], 0);
  const state = recordAction(freshCombat(), actor, action, 'protocol');
  const rifle = actor.equipment.find(i => i.data.type === 'Rifle')!;
  return { doc, actor, item, action, state, rifle };
}

describe('Steady Aim', () => {
  it('allows Ordnance after protocols but still warns after movement or other actions', () => {
    const { doc, actor, state, rifle } = fixture();
    rifle.tags.push('Ordnance');
    const choices = [{ key: rifle.key, auxiliary: false }];
    const protocols = recordAction(state, actor, { id: 'other-protocol', name: 'Other protocol', cost: 0 }, 'protocol');
    for (const id of ['skirmish', 'barrage']) {
      const attack = baseActions('mech').find(a => a.id === id)!;
      const warnings = (tracker: typeof state) => weaponWarnings(actor, attack, choices, doc.state[actor.id].items, tracker).join(' ');
      expect(warnings(state)).not.toContain('Ordnance timing');
      expect(warnings(protocols)).not.toContain('Ordnance timing');
      expect(warnings({ ...protocols, moved: true })).toContain('Ordnance timing');
      for (const payment of ['standard', 'free', 'overcharge', 'reaction'] as const) {
        const afterAction = recordAction(protocols, actor, { id: 'other-action', name: 'Other action', cost: 1 }, payment);
        expect(warnings(afterAction)).toContain('Ordnance timing');
        expect(warnings(nextTurn(afterAction))).not.toContain('Ordnance timing');
      }
    }
  });
  it('recognizes only the canonical protocol and applies it only to the activating mech', () => {
    const { doc, actor, item, action, state, rifle } = fixture();
    expect(action.effect).toBe('steady-aim');
    expect(importedAction({ ...item, id: 'homebrew' }, item.actions![0], 0).effect).toBeUndefined();
    expect(importedAction(item, { ...item.actions![0], activation: 'Quick Action' }, 0).effect).toBeUndefined();
    expect(steadyAimActive(state, actor)).toBe(true);
    expect(steadyAimActive(state, { ...actor, id: 'different-mech' })).toBe(false);
    expect(steadyAimActive(state, doc.actors[0])).toBe(false);
    expect(steadyAimAccuracy(state, actor, rifle)).toBe(1);
    expect(steadyAimAccuracy(state, actor, { ...rifle, data: { type: 'CQB' } })).toBe(0);
    expect(steadyAimAccuracy(state, actor, { ...rifle, category: 'pilot_gear' })).toBe(0);
    expect(spentActions(state)).toBe(0);
    expect(steadyAimActive(recordAction(freshCombat(), actor, action, 'standard'), actor)).toBe(false);
  });
  it('does not stack, survives End Turn, and expires on next Start Turn or cancellation', () => {
    const { actor, action, state, rifle } = fixture();
    const twice = recordAction(state, actor, action, 'protocol');
    twice.active = false; twice.reactionUsed = false;
    expect(steadyAimAccuracy(normalizeCombat(twice), actor, rifle)).toBe(1);
    expect(steadyAimActive(nextTurn(twice), actor)).toBe(false);
    expect(steadyAimActive(endSteadyAim(twice, actor.id), actor)).toBe(false);
    expect(steadyAimActive(state, actor)).toBe(true); // Earlier Undo snapshots are untouched.
  });
  it('keeps manual Immobilized independent, including when added during Steady Aim', () => {
    const { actor, state } = fixture();
    const manual: string[] = [];
    expect(effectiveConditions(manual, state, actor)).toEqual(['Immobilized']);
    expect(manual).toEqual([]);
    manual.push('Immobilized');
    expect(effectiveConditions(manual, state, actor)).toEqual(['Immobilized']);
    expect(effectiveConditions(manual, nextTurn(state), actor)).toEqual(['Immobilized']);
    expect(effectiveConditions([], nextTurn(state), actor)).toEqual([]);
  });
  it('persists through backup and matching reimport, but clears on reset or replacement', () => {
    const { doc, actor, state } = fixture(); doc.combatActions = state;
    const restored = decodeDocument(JSON.stringify(doc))!;
    expect(steadyAimActive(restored.combatActions, actor)).toBe(true);
    expect(steadyAimActive(reimport(fixture().doc, restored).combatActions, actor)).toBe(true);
    expect(reimport(fixture().doc, restored, true).combatActions).toBeUndefined();
    expect(reimport({ ...fixture().doc, sourceId: 'different' }, restored).combatActions).toBeUndefined();
    expect(normalizeCombat({ ...freshCombat(), steadyAim: { bad: { entryId: -1 } } }).steadyAim).toBeUndefined();
    expect(normalizeCombat(freshCombat()).steadyAim).toBeUndefined();
  });
});

describe('Accuracy provenance', () => {
  it('accounts for Accurate and numeric weapon Accuracy once, including legacy items', () => {
    const { rifle } = fixture();
    const item: Equipment = { ...rifle, tags: ['Accurate', 'Inaccurate'], accuracy: 2 };
    const roll = sourcedCheck(2, [...weaponAccuracySources(item), { label: 'Steady Aim', value: 1 }, { label: 'Manual Accuracy', value: 1 }], 1);
    expect(roll.expression).toBe('1d20+2+3d6kh1');
    expect(roll.accuracyContext).toMatchObject({ accuracy: 5, difficulty: 2, net: 3 });
    expect(roll.accuracyContext.sources.map(s => s.label)).toEqual(['Accurate', `${rifle.name} Accuracy`, 'Steady Aim', 'Manual Accuracy']);
    expect(sourcedCheck(0, weaponAccuracySources({ ...rifle, tags: ['Accurate'], accuracy: 1 }), 0).expression).toBe('1d20+0+1d6kh1');
  });
  it('retains positive sources through partial, full and excess Difficulty cancellation', () => {
    const sources = [{ label: 'Steady Aim', value: 1 }, { label: 'Accurate', value: 1 }];
    for (const difficulty of [1, 2, 3]) {
      const result = sourcedCheck(0, sources, difficulty);
      expect(result.expression).toBe(['1d20+0+1d6kh1', '1d20+0', '1d20+0-1d6kh1'][difficulty - 1]);
      expect(result.accuracyContext.sources).toEqual(sources);
    }
    expect(accuracySummary(sourcedCheck(0, sources, 2).accuracyContext)).toContain('no Accuracy/Difficulty dice');
    expect(accuracySummary(sourcedCheck(0, sources, 3).accuracyContext)).toContain('1 Difficulty die, subtract highest');
    expect(() => sourcedCheck(0, [{ label: 'bad', value: NaN }], 0)).toThrow();
    expect(() => sourcedCheck(0, [{ label: 'bad', value: 21 }], 0)).toThrow();
  });
  it('snapshots source metadata, escapes chat labels, and omits empty source blocks', () => {
    const sources = [{ label: '<Steady & Aim>', value: 1 }];
    const prepared = sourcedCheck(0, sources, 1);
    sources[0].label = 'changed';
    const request = { actor: 'Mech', title: 'Rifle', whisper: false, ...prepared };
    const html = renderRollCard(request, 10);
    expect(html).toContain('&lt;Steady &amp; Aim&gt; +1');
    expect(html).toContain('no Accuracy/Difficulty dice');
    expect(html).not.toContain('changed');
    const empty = renderRollCard({ ...request, ...sourcedCheck(0, [], 1) }, 10);
    expect(empty).not.toContain('lancer-roll-accuracy');
    expect(clone(request).accuracyContext).toEqual(prepared.accuracyContext);
  });
});
