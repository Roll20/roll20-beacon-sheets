import { displayedActions } from './actions';
import { isCustomPaintJob } from './equipment';
import { oratorMove } from './orator';
import { record, type Equipment, type ItemState } from './types';

export interface UsePool { key: string; label: string; capacity: number }

// Only explicit frequencies are interpreted, never arbitrary rules prose.
export function parseFrequency(value: unknown): { capacity: number; period: string } | undefined {
  if (typeof value !== 'string') return;
  const match = value.trim().toLowerCase().match(/^(\d+|once|twice)\s*(?:\/\s*|per\s+|a\s+|each\s+)(turn|round|scene|combat|encounter|mission|rest|full\s+repair)s?$/);
  if (!match) return;
  const capacity = match[1] === 'once' ? 1 : match[1] === 'twice' ? 2 : Number(match[1]);
  if (!Number.isSafeInteger(capacity) || capacity <= 0) return;
  return { capacity, period: match[2].replace(/\s+/g, ' ') };
}

export function equipmentUsePools(item: Equipment): UsePool[] {
  const pools: UsePool[] = [];
  if (Number.isSafeInteger(item.limited) && item.limited! > 0) pools.push({ key: 'limited', label: 'Limited', capacity: item.limited! });
  const root = parseFrequency(item.data?.frequency) ?? (isCustomPaintJob(item) ? { capacity: 1, period: 'full repair' } : undefined);
  const add = (name: string, frequency: ReturnType<typeof parseFrequency>) => {
    if (!frequency) return;
    const timing = `${frequency.capacity}/${frequency.period}`;
    const key = `frequency:${JSON.stringify([name, timing])}`;
    if (!pools.some(pool => pool.key === key)) pools.push({ key, label: `${name ? `${name} · ` : ''}${timing}`, capacity: frequency.capacity });
  };
  add('', root);
  for (const action of displayedActions(item)) {
    if (oratorMove(item, action)) continue; // All Voice of Reason options share one checkbox.
    const frequency = parseFrequency(action.frequency);
    // The parent frequency is a shared restriction, including when inherited
    // by several alternative actions. Do not give each option extra uses.
    if (root && frequency?.capacity === root.capacity && frequency.period === root.period) continue;
    add(action.name === item.name ? '' : action.name, frequency);
  }
  return pools;
}

export function spentUses(state: ItemState | undefined, pool: UsePool): number {
  const value = pool.key === 'limited' ? state?.uses : record(state?.frequencyUses)[pool.key];
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : 0;
}

export function normalizeFrequencyUses(value: unknown): Record<string, number> {
  return Object.fromEntries(Object.entries(record(value)).filter(([key, count]) => key.startsWith('frequency:') && typeof count === 'number' && Number.isFinite(count)).map(([key, count]) => [key, Math.max(0, Math.trunc(count))]));
}
