import { array, record, type Equipment, type EquipmentAction, type Json, type SheetDocument } from './types';

export function duelistRank(item: Equipment) {
  if (item?.category !== 'talents' || item.id !== 't_duelist') return 0;
  return item.mount === 'Rank 3' ? 3 : item.mount === 'Rank 2' ? 2 : 0;
}

export function learnedDuelist(doc: SheetDocument) {
  return doc.kind === 'pilot' ? doc.rules.find(duelistRank) : undefined;
}

export function validPool(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 3;
}

export function importedDice(pilot: Json, mech?: Json): number {
  for (const owner of [pilot, mech]) {
    const saved = array(record(owner?.counters).counter_data).find(c => c?.id === 'ctr_duelist' && validPool(c.val));
    if (saved) return saved.val;
  }
  return 0;
}

export function normalizeDuelist(doc: SheetDocument) {
  const talent = learnedDuelist(doc);
  if (talent) {
    if (!validPool(doc.blademasterDice)) doc.blademasterDice = 0;
  } else delete doc.blademasterDice;
  if (!talent || duelistRank(talent) !== 3 || doc.unstoppableUsed !== true) delete doc.unstoppableUsed;
}

const moves = {
  Parry: ['Reaction', 'When hit by a melee attack, spend one die for Resistance to its damage, heat and burn.'],
  Deflect: ['Reaction', 'When hit by a ranged attack, spend and roll one or more dice. Any 5 or 6 grants Resistance to its damage, heat and burn.'],
  Feint: ['Free Action', 'Spend one die to bypass engagement and reactions from one adjacent character until your next turn starts.'],
  Trip: ['Quick Action', 'Spend one die. An adjacent target makes an Agility save or falls Prone. You may pass through its space this turn.'],
  Ram: ['Free Action', 'Once per round after a melee hit on your turn, spend one die to Ram that target for free.'],
  Grapple: ['Free Action', 'Once per round after a melee hit on your turn, spend one die to Grapple that target for free.'],
} as const;
export type DuelistMove = keyof typeof moves;
export const unstoppable = (move?: DuelistMove) => move === 'Ram' || move === 'Grapple';

export function duelistMove(item: Equipment, action: EquipmentAction): DuelistMove | undefined {
  const rank = duelistRank(item);
  if (!rank) return;
  const name = action.name.replace(/^Rank [23]\s*\/\s*/i, '').replace(/^(Blademaster|Unstoppable):\s*/i, '').trim();
  return (Object.keys(moves) as DuelistMove[]).find(move => name.toLowerCase() === move.toLowerCase() && (!unstoppable(move) || rank === 3));
}

// Older imports can lack rank actions. Unstoppable is exported as a passive.
export function duelistActions(item: Equipment, actions: EquipmentAction[]): EquipmentAction[] {
  const rank = duelistRank(item);
  if (!rank) return actions;
  const result = actions.filter(action => !duelistMove(item, action));
  for (const move of Object.keys(moves) as DuelistMove[]) {
    if (unstoppable(move) && rank < 3) continue;
    const source = actions.find(action => duelistMove(item, action) === move);
    const [activation, description] = moves[move];
    result.push({ name: `${unstoppable(move) ? 'Unstoppable' : 'Blademaster'}: ${move}`, activation,
      description: source?.description || description, trigger: source?.trigger || '', frequency: source?.frequency || '' });
  }
  return result;
}
