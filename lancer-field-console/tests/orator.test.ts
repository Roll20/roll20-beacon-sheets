import { describe, expect, it } from 'vitest';
import { decodeDocument } from '../src/adapters/storage';
import { pilotExample } from '../src/data/examples';
import { displayedActions } from '../src/domain/actions';
import { importCharacter, reimport } from '../src/domain/importer';
import { learnedOrator, oratorCost, oratorMove, spendOratorDice } from '../src/domain/orator';
import type { Json } from '../src/domain/types';
import { equipmentUsePools, spentUses } from '../src/domain/uses';

const build = (raw: Json) => importCharacter(raw, [], { mechIndex: 0, loadoutIndex: 0, choices: {} }).document!;
const counter = (val: unknown) => ({ id: 'ctr_voice_of_reason', val });
const frequencyKey = (name: string) => 'frequency:' + JSON.stringify([name, '1/round']);

function pilot(rank: number, value?: unknown, id = 'mf_orator'): Json {
  const raw = structuredClone(pilotExample.data);
  const free = (name: string) => ({ name, activation: 'Free', frequency: '1/round', detail: 'Imported ' + name });
  raw.talents = [{ id, rank, data: { id, name: 'Orator', ranks: [
    { actions: [{ name: 'Convincing Rhetoric', activation: 'Reaction', frequency: '1/round' }] },
    { actions: ['Encourage', 'Investigate', 'Cast Doubt'].map(free), counters: [{ id: 'ctr_voice_of_reason', default_value: 1, max: 3 }] },
    { actions: [free('Demoralize')], counters: [{ id: 'ctr_voice_of_reason', default_value: 2, max: 4 }] },
  ] } }];
  raw.counters = { counter_data: value === undefined ? [] : [counter(value)] };
  return raw;
}

describe('Orator dice', () => {
  it('recognizes learned ranks by talent ID and keeps Convincing Rhetoric independent', () => {
    const first = build(pilot(1, 3));
    expect(learnedOrator(first)).toBeUndefined();
    expect(first.oratorDice).toBeUndefined();
    expect(displayedActions(first.rules[0])).toMatchObject([{ activation: 'Reaction' }]);
    const other = build(pilot(3, 3, 'homebrew'));
    expect(learnedOrator(other)).toBeUndefined();
    expect(equipmentUsePools(other.rules[0])).toHaveLength(5);
    for (const rank of [2, 3]) {
      const doc = build(pilot(rank)), item = learnedOrator(doc)!;
      expect(doc.oratorDice).toBe(rank - 1);
      const moves = displayedActions(item).flatMap(action => {
        const move = oratorMove(item, action);
        if (!move) return [];
        expect(action).toMatchObject({ activation: 'Free Action', description: 'Imported ' + move });
        return [move];
      });
      expect(moves).toEqual(['Encourage', 'Investigate', 'Cast Doubt', 'Demoralize'].slice(0, rank + 1));
      expect(equipmentUsePools(item)).toMatchObject([{ label: expect.stringContaining('Convincing Rhetoric'), capacity: 1 }]);
    }
  });

  it('prefers saved pilot dice, including zero, then checks the selected mech and caps Rank III at three', () => {
    const raw = pilot(3, 0);
    raw.mechs[0].counters = { counter_data: [counter(1)] };
    expect(build(raw).oratorDice).toBe(0);
    delete raw.counters;
    expect(build(raw).oratorDice).toBe(1);
    expect(build(pilot(3, 4)).oratorDice).toBe(3);
    for (const value of [-1, 1.5, '3', null]) {
      expect(build(pilot(2, value)).oratorDice).toBe(1);
      expect(decodeDocument({ ...build(pilot(3)), oratorDice: value })!.oratorDice).toBe(2);
    }
  });

  it.each(['Rank 1 / Convincing Rhetoric', 'Rank 2 / Encourage', 'Rank 2 / Investigate', 'Rank 2 / Cast Doubt', 'Rank 3 / Demoralize'])(
    'migrates a legacy %s checkbox once, keeping the reaction independent', name => {
      const old = build(pilot(3)), item = learnedOrator(old)!;
      delete old.oratorDice;
      delete old.voiceOfReasonUsed;
      delete item.actions;
      old.ruleItems = { [item.key]: { uses: 0, loaded: true, destroyed: false, frequencyUses: { [frequencyKey(name)]: 1 } } };
      const restored = decodeDocument(JSON.stringify(old))!;
      const reaction = name === 'Rank 1 / Convincing Rhetoric';
      expect(restored.oratorDice).toBe(2);
      expect(!!restored.voiceOfReasonUsed).toBe(!reaction);
      const orator = learnedOrator(restored)!;
      expect(displayedActions(orator).filter(a => oratorMove(orator, a))).toHaveLength(4);
      const pools = equipmentUsePools(orator);
      expect(pools).toHaveLength(1);
      expect(spentUses(restored.ruleItems?.[orator.key], pools[0])).toBe(reaction ? 1 : 0);
      restored.voiceOfReasonUsed = false;
      expect(decodeDocument(restored)!.voiceOfReasonUsed).toBeFalsy();
    }
  );

  for (const [move, cost] of [['Encourage', 1], ['Investigate', 2], ['Cast Doubt', 2], ['Demoralize', 3]] as const) {
    it(`charges ${cost} for ${move} only when affordable`, () => {
      expect(oratorCost(move)).toBe(cost);
      const doc = build(pilot(3, cost - 1)), before = structuredClone(doc);
      expect(spendOratorDice(doc, move)).toBe(false);
      expect(doc).toEqual(before);
      doc.oratorDice = cost;
      expect(spendOratorDice(doc, move)).toBe(true);
      expect(doc).toMatchObject({ oratorDice: 0, voiceOfReasonUsed: true });
    });
  }

  it('rejects unlearned moves and keeps warning-only repeat uses separate from Duelist', () => {
    const raw = pilot(2, 3);
    raw.talents.push({ id: 't_duelist', rank: 3, data: { id: 't_duelist', name: 'Duelist', ranks: [{}, {}, {}] } });
    raw.counters.counter_data.push({ id: 'ctr_duelist', val: 2 });
    const doc = build(raw);
    expect(spendOratorDice(doc, 'Demoralize')).toBe(false);
    expect(doc.voiceOfReasonUsed).toBeFalsy();
    expect(spendOratorDice(doc, 'Encourage')).toBe(true);
    expect(spendOratorDice(doc, 'Investigate')).toBe(true);
    expect(doc).toMatchObject({ oratorDice: 0, voiceOfReasonUsed: true, blademasterDice: 2 });
    expect(doc.unstoppableUsed).toBeFalsy();
  });

  it('preserves a spent pool on backup and matching reimport until reset, replacement or rank loss', () => {
    const doc = build(pilot(3, 3));
    spendOratorDice(doc, 'Demoralize');
    const restored = decodeDocument(JSON.stringify(doc))!;
    expect(restored).toMatchObject({ oratorDice: 0, voiceOfReasonUsed: true });
    expect(reimport(build(pilot(2)), restored)).toMatchObject({ oratorDice: 0, voiceOfReasonUsed: true });
    const first = reimport(build(pilot(1)), restored);
    expect(first.oratorDice).toBeUndefined();
    expect(first.voiceOfReasonUsed).toBeFalsy();
    const replacement = { ...build(pilot(3, 1)), sourceId: 'different' };
    for (const next of [reimport(build(pilot(3, 1)), restored, true), reimport(replacement, restored)]) {
      expect(next.oratorDice).toBe(1);
      expect(next.voiceOfReasonUsed).toBeFalsy();
    }
  });
});
