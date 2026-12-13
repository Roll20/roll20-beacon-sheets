import { describe, expect, it } from 'vitest';
import { structureCheck, resolveDamageRoll, type DamageRollContext } from '../src/domain/damage';
import { diceBreakdown, previewRoll } from '../src/domain/rolls';
import { renderRollCard } from '../src/domain/chat';

const context = (remaining: number, maximum = 4): DamageRollContext => ({ kind: 'structure', remaining, maximum, dice: maximum - remaining });
const outcome = (remaining: number, values: number[], maximum = 4) => resolveDamageRoll(context(remaining, maximum), diceBreakdown(`${values.length}d6`, [{ sides: 6, dice: values.length, results: values }]), values.reduce((a, b) => a + b, 0))!;

describe('damage rules and rolls', () => {
  it('resolves Custom Paint Job on a single unmodified 6 in preview and chat', () => {
    const request = { actor: 'Mech', title: 'Custom Paint Job', expression: '1d6', whisper: false, damageContext: { kind: 'paint' as const } };
    for (const face of [1, 5, 6]) {
      const result = previewRoll(request, () => (face - 0.5) / 6);
      const title = face === 6 ? 'Scratched Paint' : 'No Effect';
      expect(result.outcome).toMatchObject({ value: face, title });
      const html = renderRollCard(request, face, result.dice);
      expect(html).toContain(title);
      expect(html).toContain('Once per Full Repair');
    }
    expect(renderRollCard(request, 6)).toContain('Outcome unavailable');
  });
  it('rolls total missing Structure and exposes the count even when no roll is allowed', () => {
    for (let current = 0; current <= 4; current++) {
      const check = structureCheck({ current, max: 4 });
      expect(check.dice).toBe(4 - current);
      if (current > 0 && current < 4) expect(check.context).toEqual(context(current));
      else expect(check.context).toBeUndefined();
    }
    expect(structureCheck({ current: 4, max: 4 }).error).toContain('No Structure loss');
  });
  it('uses NPC maxima and avoids rolls for a terminal loss', () => {
    expect(structureCheck({ current: 1, max: 2 }).context).toEqual(context(1, 2));
    expect(outcome(1, [5], 2).title).toBe('Glancing Blow');
    expect(structureCheck({ current: 0, max: 4 }).error).toContain('Destroyed');
    expect(structureCheck({ current: 1, max: 1 })).toMatchObject({ dice: 0, error: expect.stringContaining('No Structure loss') });
    expect(structureCheck({ current: 0, max: 1 })).toMatchObject({ dice: 1, error: expect.stringContaining('Destroyed') });
    expect(structureCheck({ current: 1, max: 4 }).context).toEqual(context(1));
  });
  it('does not guess missing, invalid or oversized Structure pools', () => {
    for (const resource of [undefined, { current: 2 }, { current: 2.5, max: 4 }, { current: 5, max: 4 }, { current: -1, max: 4 }, { current: 1, max: 0 }]) expect(structureCheck(resource).error).toContain('Correct');
    expect(structureCheck({ current: 2, max: 102 }).context?.dice).toBe(100);
    expect(structureCheck({ current: 1, max: 102 }).error).toContain('100 dice');
  });
  it('uses lowest rather than sum and recognizes glancing blows and trauma', () => {
    expect(outcome(2, [6, 5])).toMatchObject({ value: 5, title: 'Glancing Blow', lowest: 5 });
    for (const die of [2, 3, 4]) expect(outcome(2, [6, die])).toMatchObject({ value: die, title: 'System Trauma', followUp: 'trauma' });
  });
  it('resolves Direct Hit against Structure remaining after the loss', () => {
    expect(outcome(3, [1])).toMatchObject({ title: 'Direct Hit', description: expect.stringContaining('Stunned') });
    expect(outcome(3, [1]).followUp).toBeUndefined();
    expect(outcome(2, [6, 1])).toMatchObject({ title: 'Direct Hit', followUp: 'hull' });
    expect(outcome(1, [6, 1, 3]).title).toBe('Mech Destroyed');
  });
  it('detects multiple ones before applying the remaining-Structure branch', () => {
    expect(outcome(2, [1, 1])).toMatchObject({ title: 'Crushing Hit', value: 1 });
    expect(outcome(3, [1, 6, 1], 6).title).toBe('Crushing Hit');
    expect(outcome(2, [1, 1]).followUp).toBeUndefined();
  });
  it('interprets Trauma categories, Hull checks and every pilot survival face', () => {
    for (let value = 1; value <= 6; value++) {
      const dice = diceBreakdown('1d6', [{ sides: 6, dice: 1, results: [value] }]);
      expect(resolveDamageRoll({ kind: 'trauma', remaining: 2, maximum: 4 }, dice, value)?.title).toBe(value <= 3 ? 'Destroy Mount Weapons' : 'Destroy a System');
      expect(resolveDamageRoll({ kind: 'survival' }, dice, value)?.title).toBe(value === 1 ? 'Pilot Death' : value === 6 ? 'Close Call' : 'Down and Out');
    }
    expect(resolveDamageRoll({ kind: 'hull', remaining: 2, maximum: 4 }, undefined, 10)?.title).toBe('Hull Check Passed');
    expect(resolveDamageRoll({ kind: 'hull', remaining: 2, maximum: 4 }, undefined, 9)?.title).toBe('Mech Destroyed');
  });
  it('refuses partial, inconsistent or unavailable dice instead of inferring a consequence', () => {
    for (const payload of [undefined, [], [{ sides: 6, dice: 2, results: [1] }], [{ sides: 6, dice: 2, results: [1, 1, 6] }], [{ sides: 20, dice: 2, results: [1, 1] }]]) {
      expect(resolveDamageRoll(context(2), diceBreakdown('2d6', payload), 2)?.title).toBe('Outcome unavailable');
    }
    expect(resolveDamageRoll(context(2), diceBreakdown('2d6', [{ sides: 6, dice: 2, results: [1, 1] }]), 8)?.value).toBeUndefined();
  });
  it('previews exactly one pool and preserves its raw total alongside its interpretation', () => {
    const result = previewRoll({ actor: 'Mech', title: 'Structure', expression: '2d6', whisper: false, damageContext: context(2) }, () => 0);
    expect(result.total).toBe(2);
    expect(result.outcome).toMatchObject({ title: 'Crushing Hit', value: 1 });
    expect(result.dice?.groups[0].faces).toHaveLength(2);
  });
  it('renders consequence, all dice and context in chat without a misleading summed total', () => {
    const request = { actor: '<Mech>', title: 'Structure', expression: '2d6', whisper: false, damageContext: context(2) };
    const dice = diceBreakdown('2d6', [{ sides: 6, dice: 2, results: [2, 5] }]);
    const html = renderRollCard(request, 7, dice);
    expect(html).toContain('<strong>2</strong><span>Lowest die</span>');
    expect(html).toContain('System Trauma');
    expect(html).toContain('2/4 Structure after loss');
    expect(html).toContain('d6: 2, lowest');
    expect(html).toContain('d6: 5');
    expect(html).not.toContain('<strong>7</strong>');
    expect(html).toContain('&lt;Mech&gt;');
    const missing = renderRollCard(request, 7);
    expect(missing).toContain('Outcome unavailable');
    expect(missing).not.toContain('<strong>7</strong>');
  });
});
