import { duelistActions } from './duelist';
import { oratorActions, oratorRank } from './orator';
import { array, record, text, type Equipment, type EquipmentAction, type Json } from './types';

export function activationLabel(value: unknown): string {
  const label = text(value).trim().replaceAll('_', ' ').replace(/\s+/g, ' ');
  const labels: Record<string, string> = {
    reaction: 'Reaction', quick: 'Quick Action', 'quick action': 'Quick Action',
    full: 'Full Action', 'full action': 'Full Action', free: 'Free Action', 'free action': 'Free Action',
    protocol: 'Protocol', 'quick tech': 'Quick Tech', 'full tech': 'Full Tech',
    move: 'Move', 'standard move': 'Standard Move', passive: 'Passive',
  };
  return labels[label.toLowerCase()] || label;
}

export function readEquipmentActions(data: Json): EquipmentAction[] {
  const activation = activationLabel(data.activation || (text(data.type).toLowerCase() === 'reaction' ? 'Reaction' : ''));
  const children = array(data.actions).map(record).filter(a => Object.keys(a).length);
  // Older NPC definitions place timing on the feature itself. Its effect is
  // already in the card's general description, so do not duplicate it here.
  const actions: EquipmentAction[] = !children.length && (activation || text(data.trigger) || text(data.frequency))
    ? [{ name: text(data.name), activation, trigger: text(data.trigger), frequency: text(data.frequency), description: '' }]
    : [];
  function append(action: Json, parent: string, depth: number) {
    const ownName = text(action.name || data.name || 'Action');
    const name = parent ? `${parent} / ${ownName}` : ownName;
    actions.push({ name, activation: activationLabel(action.activation) || activation,
      frequency: text(action.frequency ?? data.frequency), trigger: text(action.trigger ?? data.trigger),
      description: text(action.detail || action.effect || action.description || action.terse) });
    // Keep nested options associated with their parent; cap recursion on untrusted input.
    if (depth < 10) for (const sub of array(action.sub_actions).map(record).filter(a => Object.keys(a).length)) append(sub, name, depth + 1);
  }
  for (const child of children) append(child, '', 0);
  return actions;
}

export function displayedActions(item: Equipment): EquipmentAction[] {
  const rank = oratorRank(item);
  if (rank) {
    const actions = item.actions?.length ? item.actions : array(item.data?.ranks).slice(0, rank)
      .flatMap((data, index) => readEquipmentActions(record(data)).map(a => ({ ...a, name: `Rank ${index + 1} / ${a.name}` })));
    return oratorActions(item, actions);
  }
  if (item.actions) return duelistActions(item, item.actions);
  // Existing schema-v1 saves retain their raw definitions and flattened action
  // effects. Recover timing metadata without repeating those effects.
  return duelistActions(item, readEquipmentActions(record(item.data)).map(action => ({ ...action, description: '' })));
}
