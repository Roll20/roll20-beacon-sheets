import { record, text, type Actor, type Equipment } from './types';

const readable = (value: unknown) => {
  const label = text(value).trim().replaceAll('_', ' ').replace(/\s+/g, ' ');
  const known: Record<string, string> = { weapon: 'Weapon', system: 'System', reaction: 'Reaction', trait: 'Trait', tech: 'Tech', armor: 'Armor', gear: 'Gear', auxiliary: 'Auxiliary', main: 'Main', heavy: 'Heavy', superheavy: 'Superheavy', rifle: 'Rifle', cannon: 'Cannon', launcher: 'Launcher', nexus: 'Nexus', melee: 'Melee', cqb: 'CQB' };
  return Object.hasOwn(known, label.toLowerCase()) ? known[label.toLowerCase()] : label;
};

export function equipmentClassification(item: Equipment): string {
  const data = record(item.data), type = readable(data.type);
  if (item.category === 'npc_features') {
    if (type === 'Weapon' || (!type && text(data.weapon_type))) return readable(data.weapon_type) || 'Weapon';
    return type || 'Feature';
  }
  if (item.category === 'weapons') return [readable(data.mount), type || 'Weapon'].filter(Boolean).join(' ');
  if (item.category === 'systems') return 'System';
  if (item.category === 'pilot_gear') return type || ({ armor: 'Armor', weapons: 'Weapon', gear: 'Gear' }[item.mount] || 'Pilot equipment');
  // Preserve rank/mount-bonus context on the separate rules cards.
  return item.mount || readable(item.category) || 'Equipment';
}

export interface MountSection { id: string; label: string; items: Equipment[] }
export function mechEquipmentSections(actor: Actor): { mounts: MountSection[]; systems: Equipment[]; unassigned: Equipment[] } {
  const mounts: MountSection[] = [], assigned = new Set<string>();
  const byKey = new Map(actor.equipment.map(item => [item.key, item]));
  if (Array.isArray(actor.mounts)) {
    for (const [i, value] of actor.mounts.entries()) {
      const mount = record(value);
      if (!Array.isArray(mount.equipmentKeys)) continue;
      const items: Equipment[] = [];
      for (const key of mount.equipmentKeys) {
        const item = byKey.get(key);
        if (item?.category === 'weapons' && !assigned.has(item.key)) { items.push(item); assigned.add(item.key); }
      }
      mounts.push({ id: `${text(mount.id) || 'mount'}:${i}`, label: text(mount.label) || `Mount ${i + 1}`, items });
    }
  } else {
    // Old saves retain occupied mount labels, but not empty mount definitions.
    const groups = new Map<string, MountSection>();
    for (const item of actor.equipment) {
      if (item.category !== 'weapons') continue;
      const label = item.mount === 'Integrated' ? 'Integrated weapons' : item.mount;
      if (!label || (!/^.+ mount \d+$/i.test(label) && label !== 'Integrated weapons')) continue;
      let group = groups.get(label);
      if (!group) { group = { id: `legacy:${label}`, label, items: [] }; groups.set(label, group); mounts.push(group); }
      group.items.push(item); assigned.add(item.key);
    }
  }
  return { mounts, systems: actor.equipment.filter(item => item.category === 'systems'),
    unassigned: actor.equipment.filter(item => item.category !== 'systems' && !assigned.has(item.key)) };
}
