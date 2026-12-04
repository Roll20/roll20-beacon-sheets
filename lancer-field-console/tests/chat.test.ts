import { describe, expect, it } from 'vitest';
import { diceBreakdown, previewRoll } from '../src/domain/rolls';
import { renderRollCard } from '../src/domain/chat';

const group = (sides: number, results: number[], dice = results.length) => ({ sides, dice, results });
const request = (expression: string) => ({ expression, actor: 'Test', title: 'Check', whisper: false });

describe('individual roll values', () => {
  it('groups checks and accuracy/difficulty in expression order with separate modifiers', () => {
    const accuracy = diceBreakdown('1d20+3+2d6kh1', [group(20, [14]), group(6, [2, 5])]);
    expect(accuracy.modifiers).toEqual([3]);
    expect(accuracy.groups.map(g => g.label)).toEqual(['+1d20', '+2d6kh1']);
    expect(accuracy.groups[1].faces).toEqual([{ value: 2, discarded: true }, { value: 5, discarded: false }]);
    expect(diceBreakdown('1d20+0-2d6kh1', [group(20, [14]), group(6, [2, 5])]).groups[1].label).toBe('−2d6kh1');
    expect(accuracy.unavailable).toBe(false);
  });
  it('keeps the highest critical dice, resolving ties by original position', () => {
    const result = diceBreakdown('4d6kh2+4', [group(6, [6, 2, 6, 6])]);
    expect(result.groups[0].faces.map(f => f.discarded)).toEqual([false, true, false, true]);
    expect(result.modifiers).toEqual([4]);
  });
  it('shows final overkill values but does not invent reroll history or selection', () => {
    const final = diceBreakdown('2d6r1kh1', [group(6, [3, 6])]);
    expect(final.groups[0].faces).toEqual([{ value: 3, discarded: true }, { value: 6, discarded: false }]);
    expect(final.groups[0].note).toContain('history unavailable');
    const withExtraValues = diceBreakdown('2d6r1kh1', [group(6, [1, 3, 6], 2)]);
    expect(withExtraValues.groups[0].faces).toEqual([{ value: 1 }, { value: 3 }, { value: 6 }]);
    expect(withExtraValues.groups[0].note).toContain('not identified');
    expect(diceBreakdown('2d6r1kh1', [group(6, [1, 6])]).groups[0].faces.every(f => f.discarded === undefined)).toBe(true);
  });
  it('handles fixed damage, missing groups and malformed metadata without manufacturing faces', () => {
    expect(diceBreakdown('7', undefined)).toEqual({ groups: [], modifiers: [7], unavailable: false });
    for (const payload of [undefined, [], [group(20, [NaN])], [group(20, [21])], [group(20, [0])], [group(20, [1.2])], [{ sides: 20, dice: 1, results: ['14'] }], { dice: [14] }]) {
      expect(diceBreakdown('1d20+3', payload)).toEqual({ groups: [], modifiers: [3], unavailable: true });
    }
    const partial = diceBreakdown('1d20+2d6kh1', [group(20, [12])]);
    expect(partial.unavailable).toBe(true);
    expect(partial.groups[0]).toMatchObject({ label: 'Reported 1d20', faces: [{ value: 12 }] });
    const retainedOnly = diceBreakdown('4d6kh2', [group(6, [5, 6], 4)]);
    expect(retainedOnly.groups[0].faces).toEqual([{ value: 5 }, { value: 6 }]);
    expect(retainedOnly.groups[0].note).toContain('not identified');
  });
  it('does not attach signs or keep rules to differently ordered host groups', () => {
    const dice = diceBreakdown('1d20-2d6kh1', [group(6, [2, 5]), group(20, [14])]);
    expect(dice.groups.map(g => g.label)).toEqual(['Reported 2d6', 'Reported 1d20']);
    expect(dice.groups.every(g => g.faces.every(f => f.discarded === undefined))).toBe(true);
  });
  it('provides equivalent preview details from the actual locally generated values', () => {
    const values = [.65, .1, .8]; let i = 0;
    const preview = previewRoll(request('1d20+3+2d6kh1'), () => values[i++]);
    expect(preview.total).toBe(22);
    expect(preview.dice).toEqual(diceBreakdown(preview.expression, [group(20, [14]), group(6, [1, 5])]));
    expect(preview.detail).toContain('1 (discarded)');
    const rerolls = [0, 0, .5]; i = 0;
    const overkill = previewRoll(request('1d6r1'), () => rerolls[i++]);
    expect(overkill.dice!.groups[0].faces).toEqual([{ value: 4 }]);
    expect(overkill.total).toBe(4);
  });
  it('renders accessible dice chips and modifiers without raw JSON or HTML injection', () => {
    const req = { ...request('2d6kh1+3'), title: '<script>bad</script>', actor: '<actor>', callsign: '<callsign>', theme: 'light' as const };
    const dice = diceBreakdown(req.expression, [group(6, [2, 5])]);
    const html = renderRollCard(req, 8, dice);
    expect(html).toContain('aria-label="d6: 2, discarded"');
    expect(html).toContain('lancer-die--discarded');
    expect(html).toContain('aria-label="d6: 5"');
    expect(html).toContain('Modifier +3');
    expect(html).toContain('lancer-roll--light');
    expect(html).toContain('&lt;script&gt;bad&lt;/script&gt;');
    expect(html).not.toContain('<script>');
    expect(html).not.toMatch(/"results"|"sides"/);
    dice.groups[0].label = '<img onerror=bad>'; dice.groups[0].note = '<svg onload=bad>';
    expect(renderRollCard(req, 8, dice)).not.toMatch(/<img|<svg/);
    expect(renderRollCard(request('1d20'), 14)).toContain('Individual dice unavailable');
    expect(renderRollCard(request('7'), 7)).not.toContain('Individual dice unavailable');
  });
});
