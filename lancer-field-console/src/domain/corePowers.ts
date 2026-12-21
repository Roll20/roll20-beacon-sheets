import { readEquipmentActions } from './actions';
import { array, record, text, type Equipment, type EquipmentAction } from './types';

function effectText(value: unknown): string {
  const effect = record(value);
  return text(effect.detail || effect.effect || effect.description || value).trim();
}

// Core systems have their own activation and may also grant separately timed
// actions. The parent timing must not be inherited by those actions.
function addActivation(actions: EquipmentAction[], item: Equipment, name: string) {
  const { activation, trigger, frequency } = item.data;
  const [parent] = readEquipmentActions({ name, activation, trigger, frequency });
  if (!parent) return;
  const same = actions.find(action => action.name === name && (!action.activation || action.activation === parent.activation));
  if (same) {
    same.activation ||= parent.activation;
    same.trigger ||= parent.trigger;
    same.frequency ||= parent.frequency;
  } else if (parent.activation || !actions.length) actions.unshift(parent);
}

// Use the same conversion for fresh imports and older saves which still have
// the original frame definition in a single unlabelled core-system card.
export function corePowerCards(item: Equipment): Equipment[] {
  if (item?.category !== 'core_system' || item.mount) return [item];
  const core = record(item.data);
  const cards: Equipment[] = [];
  for (const side of ['active', 'passive'] as const) {
    const active = side === 'active';
    const title = text(core[`${side}_name`]).trim();
    const children = array(core[`${side}_actions`]);
    let description = effectText(core[`${side}_effect`]) ||
      array(core[`${side}_effects`]).map(effectText).filter(Boolean).join('<br><br>');
    if (!title && !description && !children.length) continue;

    const name = title || item.name;
    const actions = readEquipmentActions({ name, actions: active ? [...array(core.actions), ...children] : children });
    // Some frames put the whole rule inside a single granted action.
    if (!description && actions.length === 1) description = actions[0].description;
    if (active) addActivation(actions, item, name);
    for (const action of actions) {
      if (description.includes(action.description)) action.description = '';
      if (action.activation.toLowerCase() === 'none') action.activation = 'Passive';
    }
    if (active) {
      cards.push({ ...item, name, description, actions, mount: 'Active Core Power' });
    } else {
      // Only the active power owns the core's top-level metadata and use pool.
      const id = `${item.id}:passive`;
      cards.push({
        id, key: `${item.key}:passive`, name, description, actions, mount: 'Passive Core Power',
        category: item.category, source: item.source, data: { id, name, actions: children },
        tags: [], damage: [], range: '', accuracy: 0, noAttack: true, loading: false,
      });
    }
  }
  return cards.length ? cards : [item];
}
