import { validPool } from './talentDice';
import type { Equipment, EquipmentAction, SheetDocument } from './types';

const moves = {
  Encourage: { cost: 1, hint: 'An ally in sight can make a Systems check with +1 Accuracy to end a condition they did not inflict on themselves.' },
  Investigate: { cost: 2, hint: 'Choose a hostile character in sight. The next time you or an ally attacks them, roll twice and keep the higher result.' },
  'Cast Doubt': { cost: 2, hint: 'Choose a hostile character in sight. Until the end of their next turn, their allies’ systems and traits cannot target or benefit them.' },
  Demoralize: { cost: 3, hint: 'A hostile character in sight cannot move, attack, force saves or take tech actions through their next turn. They then become immune for the scene.' },
} as const;
export type OratorMove = keyof typeof moves;
const options = Object.keys(moves) as OratorMove[];
export function isOratorMove(value: unknown): value is OratorMove {
  return typeof value === 'string' && Object.hasOwn(moves, value);
}
export const oratorCost = (move: OratorMove) => moves[move].cost;
export const oratorHint = (move: OratorMove) => moves[move].hint;

export function oratorRank(item: Equipment) {
  if (item?.category !== 'talents' || item.id !== 'mf_orator') return 0;
  return item.mount === 'Rank 3' ? 3 : item.mount === 'Rank 2' ? 2 : 0;
}

export function learnedOrator(doc: SheetDocument) {
  return doc.kind === 'pilot' ? doc.rules.find(oratorRank) : undefined;
}

export const startingOratorDice = (item: Equipment) => oratorRank(item) === 3 ? 2 : 1;

function moveName(action: EquipmentAction) {
  const name = action.name.replace(/^Rank [23]\s*\/\s*/i, '').replace(/^Voice of Reason:\s*/i, '').trim();
  return options.find(move => move.toLowerCase() === name.toLowerCase());
}

export function oratorMove(item: Equipment, action: EquipmentAction): OratorMove | undefined {
  const rank = oratorRank(item);
  if (!rank) return;
  const move = moveName(action);
  if (move !== 'Demoralize' || rank === 3) return move;
}

// Supply missing options on older saves, keeping the imported text and the
// separate Convincing Rhetoric reaction when present.
export function oratorActions(item: Equipment, actions: EquipmentAction[]): EquipmentAction[] {
  const rank = oratorRank(item);
  if (!rank) return actions;
  const result = actions.filter(action => !moveName(action));
  for (const move of options) {
    if (move === 'Demoralize' && rank < 3) continue;
    const source = actions.find(action => moveName(action) === move);
    result.push({ name: `Voice of Reason: ${move}`, activation: 'Free Action', frequency: '1/round',
      trigger: source?.trigger || '', description: source?.description || oratorHint(move) });
  }
  return result;
}

export function normalizeOrator(doc: SheetDocument) {
  const talent = learnedOrator(doc);
  if (!talent) {
    delete doc.oratorDice;
    delete doc.voiceOfReasonUsed;
    return;
  }
  if (!validPool(doc.oratorDice)) doc.oratorDice = startingOratorDice(talent);
  if (doc.voiceOfReasonUsed !== true) delete doc.voiceOfReasonUsed;

  // Previous sheets tracked each option separately. Consume these old flags
  // once so clearing the shared checkbox survives the next load.
  const counts = doc.ruleItems?.[talent.key]?.frequencyUses;
  if (!counts || typeof counts !== 'object') return;
  for (const move of options) {
    const rank = move === 'Demoralize' ? 3 : 2;
    for (const name of [move, `Rank ${rank} / ${move}`]) {
      const key = `frequency:${JSON.stringify([name, '1/round'])}`;
      if (Number.isInteger(counts[key]) && counts[key] > 0) doc.voiceOfReasonUsed = true;
      delete counts[key];
    }
  }
}

export function canSpendOratorDice(doc: SheetDocument, move: OratorMove): doc is SheetDocument & { oratorDice: number } {
  const talent = learnedOrator(doc);
  return !!talent && isOratorMove(move) && (move !== 'Demoralize' || oratorRank(talent) === 3)
    && validPool(doc.oratorDice) && doc.oratorDice >= oratorCost(move);
}

export function spendOratorDice(doc: SheetDocument, move: OratorMove): boolean {
  if (!canSpendOratorDice(doc, move)) return false;
  doc.oratorDice -= oratorCost(move);
  doc.voiceOfReasonUsed = true;
  return true;
}
