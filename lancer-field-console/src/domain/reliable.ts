import { displayedTags, tagReference } from './tags';
import type { Equipment } from './types';

export interface Reliable {
  minimum: number;
  damageType: string;
  multipleParts: boolean;
}

// Use the effective, tier-resolved tags, including custom overrides and legacy saves.
export function weaponReliable(item: Equipment): Reliable | undefined {
  let minimum = 0;
  for (const [index, badge] of displayedTags(item).entries()) {
    if (badge.id !== 'tg_reliable') continue;
    const tag = tagReference(badge.label);
    const value = tag.id === 'tg_reliable' && tag.val !== undefined ? tag.val : tagReference(item.tags[index]).val;
    if (/^\d+$/.test(value) && Number.isSafeInteger(Number(value))) minimum = Math.max(minimum, Number(value));
  }
  if (!minimum) return;
  // Each imported component rolls separately. A choice of alternate values for
  // one component (e.g. Bristlecrown) still has just one base damage entry.
  const multipleParts = item.damage.length > 1;
  return { minimum, multipleParts, damageType: multipleParts ? '' : item.damage[0]?.type || '' };
}

export function reliableResult(rolled: number, attack?: Reliable, damage?: Reliable) {
  if (attack) {
    const { minimum, damageType } = attack;
    const amount = damageType ? `${minimum} ${damageType}` : String(minimum);
    return { total: rolled, reliableNote: `Reliable ${minimum} · Deals ${amount} damage on a miss.` };
  }
  if (damage) {
    const { minimum, multipleParts } = damage;
    if (multipleParts) return { total: rolled, reliableNote: `Reliable ${minimum} · Apply the minimum once to combined damage manually.` };
    if (rolled < minimum) return { total: minimum, reliableNote: `Reliable ${minimum} · Increased damage from ${rolled} to ${minimum}.` };
  }
  return { total: rolled };
}
