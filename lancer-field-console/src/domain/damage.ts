import type { DiceBreakdown } from './rolls';
import type { Resource } from './types';

export type DamageRollContext =
  | { kind: 'structure'; remaining: number; maximum: number; dice: number }
  | { kind: 'trauma' | 'hull'; remaining: number; maximum: number }
  | { kind: 'survival' };
export type OutcomeContext = DamageRollContext | { kind: 'deflect'; dice: number } | { kind: 'paint' };
export interface DamageOutcome {
  title: string; description: string; label: string; value?: number;
  followUp?: 'trauma' | 'hull'; lowest?: number;
}
export const damageProcedure = 'At 0 HP, lose 1 Structure. If none remains, the mech is destroyed. Otherwise make a Structure damage check. If it survives, refill HP to maximum, then apply leftover damage. Overflow can cause further Structure losses; resolve each separately.';
export const traumaRules = 'Roll 1d6: 1–3 destroys all weapons on one eligible mount of your choice; 4–6 destroys one eligible system of your choice. Limited weapons and systems with no charges left cannot be chosen. If no eligible choice exists in the rolled category, use the other category. If neither has an eligible choice, resolve a Direct Hit instead. Apply equipment-specific exceptions manually.';
export const structureRules = [
  { roll: '5–6', title: 'Glancing Blow', description: 'Impaired until the end of your next turn.' },
  { roll: '2–4', title: 'System Trauma', description: 'Roll 1d6: 1–3 destroys weapons on one mount; 4–6 destroys one system.' },
  { roll: '1', title: 'Direct Hit', description: '3+ Structure remaining: Stunned until the end of your next turn. 2 remaining: Hull check (10+); success means Stunned until the end of your next turn, failure destroys the mech. 1 remaining: destroyed.' },
  { roll: '2+ ones', title: 'Crushing Hit', description: 'The mech is destroyed, regardless of remaining Structure. The pilot can still exit normally.' },
];
export const survivalRules = [
  { roll: '6', title: 'Close Call', description: 'The pilot returns to 1 HP.' },
  { roll: '2–5', title: 'Down and Out', description: 'Remain at 0 HP, unable to act. In mech combat, the pilot is Stunned with Evasion 5. Any further damage kills them. The player may choose death instead.' },
  { roll: '1', title: 'Pilot Death', description: 'The pilot dies immediately.' },
];

export function structureCheck(resource: Resource | undefined) {
  const current = resource?.current, maximum = resource?.max;
  if (!Number.isSafeInteger(current) || !Number.isSafeInteger(maximum) || maximum! < 1 || current! < 0 || current! > maximum!) return { error: 'Correct the tracked Structure and its maximum before rolling.' };
  const remaining = current!;
  const dice = maximum! - remaining;
  if (remaining === 0) return { remaining, maximum: maximum!, dice, error: 'Destroyed — no Structure roll required.' };
  if (!dice) return { remaining, maximum: maximum!, dice, error: 'No Structure loss is marked. Reduce the Structure counter before rolling.' };
  if (dice > 100) return { remaining, maximum: maximum!, dice, error: 'This pool exceeds the supported 100 dice. Resolve it manually.' };
  return { remaining, maximum: maximum!, dice, context: { kind: 'structure', remaining, maximum: maximum!, dice } as DamageRollContext & { kind: 'structure' } };
}

export function damageContextLabel(context: OutcomeContext): string {
  if (context.kind === 'paint') return 'Once per Full Repair';
  if (context.kind === 'deflect') return `${context.dice}d6 spent · Any 5+ succeeds`;
  return context.kind === 'survival' ? 'Pilot survival · 0 HP' : `${context.remaining}/${context.maximum} Structure after loss`;
}

export function resolveDamageRoll(context: OutcomeContext | undefined, dice: DiceBreakdown | undefined, total: number): DamageOutcome | undefined {
  if (!context) return;
  const unavailable: DamageOutcome = { title: 'Outcome unavailable', label: 'Unresolved', description: 'Complete, consistent individual dice were not returned. Resolve the result manually; no automatic reroll was made.' };
  if ('remaining' in context && (!Number.isSafeInteger(context.remaining) || !Number.isSafeInteger(context.maximum) || context.remaining < 1 || context.maximum <= context.remaining)) return unavailable;
  if (context.kind === 'hull') {
    if (context.remaining !== 2 || !Number.isFinite(total)) return unavailable;
    return { value: total, label: 'Hull check · 10+', title: total >= 10 ? 'Hull Check Passed' : 'Mech Destroyed', description: total >= 10 ? 'The mech is Stunned until the end of your next turn.' : 'The Hull check failed. The mech is destroyed.' };
  }
  const count = context.kind === 'structure' || context.kind === 'deflect' ? context.dice : 1;
  if (!Number.isSafeInteger(count) || count < 1 || count > 100 || (context.kind === 'structure' && count !== context.maximum - context.remaining)) return unavailable;
  if (!dice || dice.unavailable || dice.modifiers.length || dice.groups.length !== 1) return unavailable;
  const group = dice.groups[0], faces = group.faces.map(f => f.value);
  if (group.sides !== 6 || group.note || faces.length !== count || group.faces.some(f => f.discarded) || faces.some(v => !Number.isInteger(v) || v < 1 || v > 6) || faces.reduce((a, b) => a + b, 0) !== total) return unavailable;
  if (context.kind === 'deflect') {
    if (count > 3) return unavailable;
    const highest = { value: Math.max(...faces), label: 'Highest die · 5+' };
    return highest.value >= 5
      ? { ...highest, title: 'Success — Resistance', description: 'Gain Resistance to all damage, heat and burn from the triggering attack.' }
      : { ...highest, title: 'Failed — No Resistance', description: 'No die reached 5. Deflect grants no Resistance to this attack.' };
  }
  const value = Math.min(...faces);
  if (context.kind === 'paint') {
    const label = '6 succeeds';
    return value === 6
      ? { value, label, title: 'Scratched Paint', description: 'Ignore the triggering damage and return to 1 HP.' }
      : { value, label, title: 'No Effect', description: 'Resolve Structure damage normally.' };
  }
  if (context.kind === 'survival') {
    const rule = survivalRules[value === 6 ? 0 : value === 1 ? 2 : 1];
    return { value, label: 'Survival die', title: rule.title, description: rule.description };
  }
  if (context.kind === 'trauma') return { value, label: 'Trauma die', title: value <= 3 ? 'Destroy Mount Weapons' : 'Destroy a System', description: `${value <= 3 ? 'Destroy all weapons on one eligible mount of your choice.' : 'Destroy one eligible system of your choice.'} Exhausted Limited equipment is ineligible. If this category has no eligible choices, use the other category. If neither does, resolve a Direct Hit.` };
  const result = { value, label: 'Lowest die', lowest: value };
  if (faces.filter(v => v === 1).length >= 2) return { ...result, title: 'Crushing Hit', description: structureRules[3].description };
  if (value >= 5) return { ...result, title: 'Glancing Blow', description: structureRules[0].description };
  if (value >= 2) return { ...result, title: 'System Trauma', description: 'Roll 1d6 to determine what is damaged: 1–3, all weapons on one eligible mount; 4–6, one eligible system. See the full rules for equipment exceptions.', followUp: 'trauma' };
  if (context.remaining >= 3) return { ...result, title: 'Direct Hit', description: 'The mech is Stunned until the end of your next turn.' };
  if (context.remaining === 2) return { ...result, title: 'Direct Hit', description: 'Make a Hull check (10+). Success: Stunned until the end of your next turn. Failure: the mech is destroyed.', followUp: 'hull' };
  return { ...result, title: 'Mech Destroyed', description: 'A Direct Hit with 1 Structure remaining destroys the mech.' };
}
