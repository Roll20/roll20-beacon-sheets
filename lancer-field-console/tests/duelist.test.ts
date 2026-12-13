import { describe, it, expect } from 'vitest';
import { decodeDocument } from '../src/adapters/storage';
import { pilotExample } from '../src/data/examples';
import { displayedActions } from '../src/domain/actions';
import { importCharacter, reimport } from '../src/domain/importer';
import { learnedDuelist } from '../src/domain/duelist';
import { previewRoll, diceBreakdown } from '../src/domain/rolls';
import { resolveDamageRoll } from '../src/domain/damage';
import { renderRollCard } from '../src/domain/chat';

function pilot(rank: number, value?: unknown, id = 't_duelist') {
  const raw = structuredClone(pilotExample.data);
  raw.talents = [{ id, rank, data: { id, name: 'Duelist', ranks: [{}, {
    actions: [{ name: 'Blademaster: Deflect', activation: 'Reaction', detail: 'Imported effect' }]
  }, { name: 'Unstoppable' }] } }];
  raw.counters = { counter_data: [{ id: 'ctr_duelist', val: value }] };
  return importCharacter(raw, [], { mechIndex: 0, loadoutIndex: 0, choices: {} }).document!;
}

describe('Blademaster dice', () => {
  it('only adds controls for learned Duelist ranks and recovers older saves', () => {
    expect(learnedDuelist(pilot(1))).toBeUndefined();
    expect(learnedDuelist(pilot(3, 1, 'homebrew'))).toBeUndefined();
    const second = learnedDuelist(pilot(2))!;
    expect(displayedActions(second)).toHaveLength(4);
    expect(displayedActions(second)[1].description).toBe('Imported effect');
    const third = pilot(3);
    delete third.blademasterDice;
    delete learnedDuelist(third)!.actions;
    const restored = decodeDocument(third)!;
    expect(restored.blademasterDice).toBe(0);
    expect(displayedActions(learnedDuelist(restored)!).map(a => a.name)).toEqual([
      'Blademaster: Parry', 'Blademaster: Deflect', 'Blademaster: Feint', 'Blademaster: Trip', 'Unstoppable: Ram', 'Unstoppable: Grapple'
    ]);
  });
  it('loads valid saved counts, rejecting invalid counters on import and restore', () => {
    expect(pilot(2, 2).blademasterDice).toBe(2);
    for (const val of [-1, 4, 1.5, '3', null]) {
      expect(pilot(2, val).blademasterDice).toBe(0);
      expect(decodeDocument({ ...pilot(3), blademasterDice: val })!.blademasterDice).toBe(0);
    }
    const raw = structuredClone(pilotExample.data);
    raw.talents = [{ id: 't_duelist', rank: 2, data: { id: 't_duelist', name: 'Duelist' } }];
    raw.mechs[0].counters = { counter_data: [{ id: 'ctr_duelist', val: 3 }] };
    expect(importCharacter(raw, [], { mechIndex: 0, loadoutIndex: 0, choices: {} }).document?.blademasterDice).toBe(3);
  });
  it('persists through backup and matching reimport, dropping unlearned ranks and respecting replacement/reset', () => {
    const doc = pilot(3, 3);
    doc.unstoppableUsed = true;
    const restored = decodeDocument(JSON.stringify(doc))!;
    expect(reimport(pilot(3), restored)).toMatchObject({ blademasterDice: 3, unstoppableUsed: true });
    expect(reimport(pilot(2), restored).unstoppableUsed).toBeUndefined();
    expect(reimport(pilot(1), restored).blademasterDice).toBeUndefined();
    expect(reimport(pilot(3, 1), restored, true).blademasterDice).toBe(1);
    expect(reimport({ ...pilot(3), sourceId: 'other' }, restored).blademasterDice).toBe(0);
  });
  it.each([[5], [4, 4], [1, 6, 2], [3, 3, 4]])('resolves Deflect using the highest of the reported dice starting with %i', (...faces) => {
    const dice = faces.length;
    const queue = [...faces];
    const roll = previewRoll({ title: 'Deflect', actor: 'Mech', whisper: false, expression: `${dice}d6`, damageContext: { kind: 'deflect', dice } }, () => (queue.shift()! - 0.5) / 6);
    const highest = Math.max(...faces);
    expect(roll.outcome?.value).toBe(highest);
    expect(roll.outcome?.title).toBe(highest >= 5 ? 'Success — Resistance' : 'Failed — No Resistance');
    expect(renderRollCard(roll, roll.total, roll.dice)).toContain(roll.outcome!.title);
  });
  it('leaves incomplete or inconsistent Deflect results unresolved', () => {
    const context = { kind: 'deflect', dice: 2 } as const;
    for (const faces of [[], [6], [2, 4], [7, 1]]) {
      const dice = diceBreakdown('2d6', [{ sides: 6, dice: 2, results: faces }]);
      expect(resolveDamageRoll(context, dice, 8)?.label).toBe('Unresolved');
    }
  });
});
