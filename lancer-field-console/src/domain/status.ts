import { record, type Kind, type Meltdown, type Resource } from './types';

export type StatusTone = 'good' | 'warning' | 'danger' | 'inactive' | 'info';
export interface ActorStatus { label: string; tone: StatusTone; details: string[] }
const normalize = (value: string) => value.toLowerCase().replace(/[\s_-]+/g, '');

export function heatLevel(heat: Resource | undefined): 'normal' | 'danger-zone' | 'at-cap' | 'overheating' {
  if (!heat || !Number.isFinite(heat.current) || heat.max === undefined || heat.max <= 0 || !Number.isFinite(heat.max)) return 'normal';
  if (heat.current > heat.max) return 'overheating';
  if (heat.current === heat.max) return 'at-cap';
  return heat.current >= heat.max / 2 ? 'danger-zone' : 'normal';
}

export function supportsMeltdown(kind: Kind, resources: Record<string, Resource>): boolean {
  return kind === 'mech' || (kind === 'npc' && (resources.heat?.max ?? 0) > 0 && (resources.stress?.max ?? 0) > 1);
}

export function normalizeMeltdown(value: unknown): Meltdown | undefined {
  const { kind, turns } = record(value);
  if (kind === 'irreversible') return { kind };
  if (kind === 'preventable' && Number.isInteger(turns) && turns >= 0 && turns <= 6) return { kind, turns };
}

// A read-only summary of tracked state, not an automatic damage/condition resolver.
export function actorStatus(kind: Kind, resources: Record<string, Resource>, conditions: string[], meltdown?: Meltdown): ActorStatus {
  const active = new Set(conditions.map(normalize));
  const has = (...names: string[]) => names.some(name => active.has(normalize(name)));
  const current = (key: string) => Number.isFinite(resources[key]?.current) ? resources[key].current : undefined;
  const maximum = (key: string) => Number.isFinite(resources[key]?.max) ? resources[key].max : undefined;
  const depleted = (key: string) => current(key) !== undefined && current(key)! <= 0 && maximum(key) !== 0;
  const lost = (key: string) => current(key) !== undefined && maximum(key) !== undefined && current(key)! < maximum(key)!;
  const critical = (key: string) => current(key) === 1 && (maximum(key) ?? 0) > 1;
  const mech = kind !== 'pilot';
  const heat = mech ? heatLevel(resources.heat) : 'normal';
  const details = (mech ? ['hp', 'structure', 'stress', 'heat'] : ['hp']).flatMap(key => current(key) === undefined ? [] : [`${key === 'hp' ? 'HP' : key[0].toUpperCase() + key.slice(1)}: ${current(key)}${maximum(key) === undefined ? '' : `/${maximum(key)}`}`]);
  if (conditions.length) details.push(`Conditions: ${[...new Set(conditions)].join(', ')}`);
  if (kind === 'npc' && (maximum('heat') ?? 0) <= 0) details.push('For NPCs without a Heat Cap, apply incoming Heat as Energy damage manually.');
  const result = (label: string, tone: StatusTone, reason: string): ActorStatus => ({ label, tone, details: [reason, ...details] });

  if (has('Dead')) return result('Dead', 'danger', 'Death is marked on this character.');
  if (has('Destroyed') || mech && (depleted('structure') || kind === 'npc' && maximum('structure') === 1 && depleted('hp')))
    return result('Destroyed', 'danger', 'Destroyed by tracked Structure/HP or an explicit Destroyed condition. Feature exceptions remain manual.');
  if (supportsMeltdown(kind, resources)) {
    if (meltdown?.kind === 'preventable' && meltdown.turns === 0)
      return result('Reactor meltdown', 'danger', 'The countdown has reached zero. Resolve the meltdown manually.');
    if (depleted('stress') || meltdown?.kind === 'irreversible')
      return result('Meltdown pending', 'danger', `${depleted('stress') ? '0 Stress' : 'Irreversible meltdown'}. Resolve the reactor meltdown at the end of this mech’s next turn.`);
    if (meltdown?.kind === 'preventable')
      return result('Meltdown pending', 'danger', `${meltdown.turns} turn${meltdown.turns === 1 ? '' : 's'} remaining. Advance the countdown manually. A successful Engineering retry prevents the meltdown.`);
  }
  if (mech && has('Meltdown', 'Reactor Meltdown', 'Meltdown Pending'))
    return result('Meltdown pending', 'danger', 'Reactor meltdown is marked. Resolve timing manually.');
  if (mech && has('Shut Down', 'Shutdown')) return result('Shut down', 'inactive', 'Shut Down is marked; the mech remains Stunned until it boots up.');
  if (!mech && has('Down and Out')) return result('Down and out', 'danger', 'Down and Out is marked on this pilot.');
  if (has('Stunned')) return result('Stunned', 'danger', 'Stunned is marked; actions and movement are restricted.');
  if (depleted('hp')) return mech
    ? result('Structure damage', 'danger', 'HP is depleted. Resolve Structure loss and its result; HP alone does not establish destruction for a mech with multiple Structure. The counter may already include this loss.')
    : result('Down', 'danger', 'HP is depleted. Resolve pilot survival; death is not inferred from HP alone.');
  if (heat === 'overheating') return result('Overheating', 'danger', kind === 'npc' && maximum('stress') === 1
    ? 'This NPC becomes Exposed. Keep its Stress and mark Exposed manually until it Stabilizes.'
    : 'Heat exceeds capacity. Mark one Stress loss, carry over excess Heat, then make an Overheating check.');
  if (has('Exposed')) return result('Exposed', 'danger', 'Exposed is marked; incoming kinetic, explosive and energy damage is increased.');
  if (has('Shredded')) return result('Shredded', 'danger', 'Shredded is marked; Armor and Resistance do not apply.');
  if (mech && critical('structure')) return result('Structure critical', 'danger', 'Only 1 Structure remains, below this character’s maximum.');
  if (mech && critical('stress')) return result('Stress critical', 'danger', 'Only 1 Stress remains, below this character’s maximum. This alone does not mean meltdown.');
  for (const label of ['Jammed', 'Immobilized', 'Impaired', 'Slowed', 'Prone', 'Lock On', 'Engaged']) {
    if (has(label, ...(label === 'Slowed' ? ['Slow'] : []))) return result(label, 'warning', `${label} is active. See Conditions & Status for its rules.`);
  }
  if (heat === 'at-cap') return result('Danger Zone', 'warning', 'Heat is exactly at capacity. Only exceeding the cap causes overheating.');
  if (heat === 'danger-zone' || mech && has('Danger Zone')) return result('Danger Zone', 'warning', 'Heat is at least half capacity, or Danger Zone is marked.');
  if ((current('burn') ?? 0) > 0) return result('Burning', 'warning', `Burn: ${current('burn')}. Resolve ongoing burn manually.`);
  if (lost('hp') || mech && (lost('structure') || lost('stress'))) return result('Damaged', 'warning', 'HP, Structure or Stress is below its tracked maximum.');
  if (conditions.some(c => !['hidden', 'invisible'].includes(normalize(c)))) return result('Status active', 'warning', 'Additional conditions are marked; review them before acting.');
  if (current('hp') === undefined || mech && (current('structure') === undefined || current('stress') === undefined)) return result('Status unknown', 'inactive', 'Some required resource values are missing.');
  if (has('Hidden', 'Invisible')) return result(has('Hidden') && has('Invisible') ? 'Concealed' : has('Invisible') ? 'Invisible' : 'Hidden', 'info', 'Concealment is active; no higher-priority tracked status applies.');
  return result('Operational', 'good', 'No damage or restrictive status is currently tracked.');
}
