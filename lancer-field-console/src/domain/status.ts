import type { Kind, Resource } from './types';

export type StatusTone = 'good' | 'warning' | 'danger' | 'inactive' | 'info';
export interface ActorStatus { label: string; tone: StatusTone; details: string[] }
const normalize = (value: string) => value.toLowerCase().replace(/[\s_-]+/g, '');

// A read-only summary of tracked state, not an automatic damage/condition resolver.
export function actorStatus(kind: Kind, resources: Record<string, Resource>, conditions: string[]): ActorStatus {
  const active = new Set(conditions.map(normalize));
  const has = (...names: string[]) => names.some(name => active.has(normalize(name)));
  const current = (key: string) => Number.isFinite(resources[key]?.current) ? resources[key].current : undefined;
  const maximum = (key: string) => Number.isFinite(resources[key]?.max) ? resources[key].max : undefined;
  const depleted = (key: string) => current(key) !== undefined && current(key)! <= 0 && maximum(key) !== 0;
  const lost = (key: string) => current(key) !== undefined && maximum(key) !== undefined && current(key)! < maximum(key)!;
  const critical = (key: string) => current(key) === 1 && (maximum(key) ?? 0) > 1;
  const mech = kind !== 'pilot';
  const heatCap = maximum('heat');
  const overheating = mech && heatCap !== undefined && heatCap > 0 && (current('heat') ?? 0) > heatCap;
  const dangerZone = mech && heatCap !== undefined && heatCap > 0 && (current('heat') ?? 0) >= heatCap / 2;
  const details = (mech ? ['hp', 'structure', 'stress', 'heat'] : ['hp']).flatMap(key => current(key) === undefined ? [] : [`${key === 'hp' ? 'HP' : key[0].toUpperCase() + key.slice(1)}: ${current(key)}${maximum(key) === undefined ? '' : `/${maximum(key)}`}`]);
  if (conditions.length) details.push(`Conditions: ${[...new Set(conditions)].join(', ')}`);
  const result = (label: string, tone: StatusTone, reason: string): ActorStatus => ({ label, tone, details: [reason, ...details] });

  if (has('Dead')) return result('Dead', 'danger', 'Death is marked on this character.');
  if (has('Destroyed') || mech && (depleted('structure') || kind === 'npc' && maximum('structure') === 1 && depleted('hp')))
    return result('Destroyed', 'danger', 'Destroyed by tracked Structure/HP or an explicit Destroyed condition. Feature exceptions remain manual.');
  if (mech && (has('Meltdown', 'Reactor Meltdown', 'Meltdown Pending') || depleted('stress')))
    return result('Meltdown pending', 'danger', 'Reactor meltdown is pending. At 0 Stress it occurs at the end of the next turn; resolve timing and any feature exceptions manually.');
  if (mech && has('Shut Down', 'Shutdown')) return result('Shut down', 'inactive', 'Shut Down is marked; the mech remains Stunned until it boots up.');
  if (!mech && has('Down and Out')) return result('Down and out', 'danger', 'Down and Out is marked on this pilot.');
  if (has('Stunned')) return result('Stunned', 'danger', 'Stunned is marked; actions and movement are restricted.');
  if (depleted('hp')) return mech
    ? result('Structure damage', 'danger', 'HP is depleted. Resolve Structure loss and its result; HP alone does not establish destruction for a mech with multiple Structure. The counter may already include this loss.')
    : result('Down', 'danger', 'HP is depleted. Resolve pilot survival; death is not inferred from HP alone.');
  if (overheating) return result('Overheating', 'danger', kind === 'npc' && maximum('stress') === 1
    ? 'Heat exceeds capacity. A standard one-Stress NPC becomes Exposed instead of making an overheating check; resolve this manually.'
    : 'Heat exceeds capacity. Resolve Stress loss and overheating manually.');
  if (has('Exposed')) return result('Exposed', 'danger', 'Exposed is marked; incoming kinetic, explosive and energy damage is increased.');
  if (has('Shredded')) return result('Shredded', 'danger', 'Shredded is marked; Armor and Resistance do not apply.');
  if (mech && critical('structure')) return result('Structure critical', 'danger', 'Only 1 Structure remains, below this character’s maximum.');
  if (mech && critical('stress')) return result('Stress critical', 'danger', 'Only 1 Stress remains, below this character’s maximum. This alone does not mean meltdown.');
  for (const label of ['Jammed', 'Immobilized', 'Impaired', 'Slowed', 'Prone', 'Lock On', 'Engaged']) {
    if (has(label, ...(label === 'Slowed' ? ['Slow'] : []))) return result(label, 'warning', `${label} is active. See Conditions & Status for its rules.`);
  }
  if (dangerZone || mech && has('Danger Zone')) return result('Danger Zone', 'warning', 'Heat is at least half capacity, or Danger Zone is marked.');
  if ((current('burn') ?? 0) > 0) return result('Burning', 'warning', `Burn: ${current('burn')}. Resolve ongoing burn manually.`);
  if (lost('hp') || mech && (lost('structure') || lost('stress'))) return result('Damaged', 'warning', 'HP, Structure or Stress is below its tracked maximum.');
  if (conditions.some(c => !['hidden', 'invisible'].includes(normalize(c)))) return result('Status active', 'warning', 'Additional conditions are marked; review them before acting.');
  if (current('hp') === undefined || mech && (current('structure') === undefined || current('stress') === undefined)) return result('Status unknown', 'inactive', 'Some required resource values are missing.');
  if (has('Hidden', 'Invisible')) return result(has('Hidden') && has('Invisible') ? 'Concealed' : has('Invisible') ? 'Invisible' : 'Hidden', 'info', 'Concealment is active; no higher-priority tracked status applies.');
  return result('Operational', 'good', 'No damage or restrictive status is currently tracked.');
}
