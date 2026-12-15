import { describe, expect, it } from 'vitest';
import { LocalAttackHistory, criticalEligible, damageChoice, damageSummary, isCriticalAttack } from '../src/domain/critical';
import { checkExpression, damageExpression, previewRoll } from '../src/domain/rolls';
import { renderRollCard } from '../src/domain/chat';
import { pilotExample, npcExample } from '../src/data/examples';
import { importCharacter, readCharacter } from '../src/domain/importer';

const document = (raw = pilotExample) => importCharacter(readCharacter(JSON.stringify(raw)), [], { mechIndex: 0, loadoutIndex: 0, choices: {} }).document!;
const weapon = () => document().actors[1].equipment.find(i => i.data.type === 'Rifle')!;
const history = () => { const store = new LocalAttackHistory(); store.reset('source/turn1/action1'); return store; };

describe('automatic critical damage', () => {
  it('uses the final total including modifiers, Accuracy and Difficulty', () => {
    const store = history(), ticket = store.begin('mech', weapon());
    for (const [total, expected] of [[19, false], [20, true], [27, true], [Infinity, false]] as const) expect(isCriticalAttack(ticket.context, total)).toBe(expected);
    const roll = (accuracy: number, difficulty: number, values: number[]) => {
      const result = previewRoll({ actor: 'Mech', title: 'Attack', expression: checkExpression(0, accuracy, difficulty), whisper: false, attackContext: ticket.context }, () => values.shift()!);
      return isCriticalAttack(result.attackContext, result.total);
    };
    expect(roll(1, 0, [0.85, 0.2])).toBe(true); // d20 18 + d6 2
    expect(roll(0, 1, [0.99, 0])).toBe(false); // natural 20 - 1
    expect(isCriticalAttack(undefined, 25)).toBe(false);
  });
  it('classifies physical weapons for pilots, mechs and NPCs without treating Smart as tech', () => {
    const doc = document(), rifle = weapon();
    expect(criticalEligible(doc.actors[0].equipment[0])).toBe(true);
    expect(criticalEligible({ ...rifle, tags: ['Smart'] })).toBe(true);
    expect(criticalEligible(document(npcExample).actors[0].equipment[0])).toBe(true);
    for (const item of [{ ...rifle, data: { type: 'Tech' } }, { ...rifle, noAttack: true }, { ...rifle, category: 'systems', data: { type: 'System' } }, { ...rifle, data: {} }]) expect(criticalEligible(item)).toBe(false);
  });
  it('defaults to the latest attack but can select an earlier target, independently per weapon', () => {
    const store = history(), item = weapon();
    const first = store.begin('mech', item); store.complete(first, 23);
    const second = store.begin('mech', item); store.complete(second, 12);
    expect(damageChoice(store.get('mech', item.key)).critical).toBe(false);
    store.select('mech', item.key, first.context.sequence);
    expect(damageChoice(store.get('mech', item.key))).toMatchObject({ critical: true, attack: { ordinal: 1, total: 23 } });
    const other = store.begin('mech', { ...item, key: 'auxiliary' }); store.complete(other, 8);
    expect(damageChoice(store.get('mech', item.key)).critical).toBe(true);
    expect(damageChoice(store.get('mech', 'auxiliary')).critical).toBe(false);
    expect(damageChoice(store.get('pilot', item.key)).critical).toBe(false);
  });
  it('supports Normal/Critical overrides with or without an attack and resets on the next attack', () => {
    const store = history(), item = weapon();
    store.mode('mech', item.key, 'critical');
    expect(damageChoice(store.get('mech', item.key))).toEqual({ critical: true, mode: 'critical' });
    const ticket = store.begin('mech', item); store.complete(ticket, 22);
    store.mode('mech', item.key, 'normal');
    expect(damageChoice(store.get('mech', item.key))).toMatchObject({ critical: false, mode: 'normal', attack: { total: 22 } });
    store.begin('mech', item);
    expect(damageChoice(store.get('mech', item.key))).toEqual({ critical: false, mode: 'auto' });
  });
  it('clears automatic selection on failed attacks while allowing deliberate earlier selection', () => {
    const store = history(), item = weapon();
    const first = store.begin('mech', item); store.complete(first, 22);
    const failed = store.begin('mech', item); store.fail(failed);
    expect(damageChoice(store.get('mech', item.key))).toEqual({ critical: false, mode: 'auto' });
    expect(store.get('mech', item.key).failed).toBe(true);
    store.select('mech', item.key, 9999);
    expect(store.get('mech', item.key).selected).toBeUndefined();
    store.select('mech', item.key, first.context.sequence);
    expect(damageChoice(store.get('mech', item.key)).critical).toBe(true);
  });
  it('drops late results after context resets, and cannot restore them by returning to the old scope', () => {
    const store = history(), item = weapon(), ticket = store.begin('mech', item);
    store.reset('different action'); store.complete(ticket, 30);
    store.reset(ticket.context.scope); store.complete(ticket, 30);
    expect(store.get('mech', item.key).rolls).toHaveLength(0);
    const inFlight = store.begin('mech', item);
    store.mode('mech', item.key, 'critical');
    expect(store.get('mech', item.key).mode).toBe('auto');
    store.complete(inFlight, 21);
    expect(store.get('mech', item.key).rolls).toHaveLength(1);
  });
  it('bounds history and keeps damage context immutable across later selections', () => {
    const store = history(), item = weapon();
    for (let i = 0; i < 25; i++) { const ticket = store.begin('mech', item); store.complete(ticket, 20 + i); }
    const state = store.get('mech', item.key), choice = damageChoice(state);
    expect(state.rolls).toHaveLength(20); expect(state.rolls[0].ordinal).toBe(6);
    state.rolls.at(-1)!.total = 10;
    expect(choice.attack?.total).toBe(44);
    expect(damageSummary(choice)).toContain('Attack 25: 44');
    store.reset(); expect(store.get('mech', item.key).rolls).toHaveLength(0);
  });
  it('preserves flat damage, mixed entries, and critical Overkill behavior', () => {
    expect(damageExpression('2d6+4', true)).toBe('4d6kh2+4');
    expect(damageExpression('7', true)).toBe('7');
    expect(damageExpression('1d6+2', true, true)).toBe('2d6r1kh1+2');
    expect(damageExpression('1d6+1d3+2', true)).toBe('2d6kh1+2d3kh1+2');
  });
  it('labels attacks and linked damage in chat without changing reported totals', () => {
    const store = history(), item = weapon(), ticket = store.begin('mech', item);
    const request = { actor: 'Mech', title: '<Rifle>', expression: '1d20+2', whisper: false, attackContext: ticket.context };
    expect(renderRollCard(request, 20)).toContain('Critical if hit');
    expect(renderRollCard(request, 19)).not.toContain('Critical if hit');
    expect(renderRollCard({ ...request, attackContext: undefined }, 22)).not.toContain('Critical if hit');
    store.complete(ticket, 20); store.mode('mech', item.key, 'normal');
    const html = renderRollCard({ actor: 'Mech', title: '<Rifle>', expression: '1d6', whisper: false, weaponDamage: damageChoice(store.get('mech', item.key)) }, 5);
    expect(html).toContain('Normal damage · manual override · Attack 1: 20');
    expect(html).toContain('<strong>5</strong>'); expect(html).toContain('&lt;Rifle&gt;');
  });
});
