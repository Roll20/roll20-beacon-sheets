import { array, number, record, tierValue, type Json, type Issue } from './types';

const aliases: Record<string, string> = { evade: 'evasion', agility: 'agi', systems: 'sys', engineering: 'eng', sensor: 'sensorRange', sensors: 'sensorRange', sensor_range: 'sensorRange', save: 'saveTarget', repcap: 'repairCapacity', attack: 'attackBonus', tech_attack: 'techAttack', heat_cap: 'heatcap', sp: 'sp', limited_bonus: 'limitedBonus' };
export const statKey = (key: string): string => aliases[key] || key;
export function numericStats(raw: Json, tier = 1): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw)) {
    const value = tierValue(v, tier);
    if (Number.isFinite(Number(value)) && value !== null && value !== '' && !Array.isArray(value)) out[statKey(k)] = Number(value);
    if ((k === 'sizes' || k === 'size') && Array.isArray(value) && value.length) out.size = number(value[0], 1);
  }
  return out;
}

export function combatData(raw: Json): Json { return Object.keys(record(raw.combat_data)).length ? record(raw.combat_data) : raw; }

function applyBonuses(base: Record<string, number>, content: Json[], kind: string, tier: number, issues: Issue[]): Record<string, number> {
  const result = { ...base };
  for (const entry of content) for (const b of array(entry.bonuses)) {
    const id = String(b.id || '');
    if (kind === 'pilot' && !id.startsWith('pilot_') && !['attack', 'tech_attack', 'limited_bonus'].includes(id)) continue;
    if (kind !== 'pilot' && id.startsWith('pilot_')) continue;
    const key = statKey(id.replace(/^pilot_/, ''));
    if (!(key in base)) continue;
    const value = tierValue(b.val, tier);
    if (b.condition || b.weapon_types || b.weapon_sizes || b.damage_types || b.range_types || !Number.isFinite(Number(value)) || typeof value === 'boolean') {
      issues.push({ severity: 'warning', message: `${entry.name || entry.id}: ${id} needs manual verification; conditional or expression bonuses are not calculated.` });
      continue;
    }
    const n = number(value);
    result[key] = b.replace || b.overwrite || b.override ? n : result[key] + n;
  }
  if (kind === 'mech') result.armor = Math.min(4, result.armor);
  return result;
}

export function calculateStats(kind: string, raw: Json, baseData: Json, pilot: Json, content: Json[], tier: number, snapshotAllowed: boolean, issues: Issue[]): { stats: Record<string, number>; source: string } {
  const hase = array(pilot.mechSkills).map(x => number(x));
  const [hull = 0, agi = 0, sys = 0, eng = 0] = hase;
  const grit = Math.ceil(number(pilot.level) / 2);
  const f = numericStats(record(baseData.stats), tier);
  let base: Record<string, number>;
  if (kind === 'pilot') base = { hp: 6 + grit, armor: 0, speed: 4, evasion: 10, edef: 10, attackBonus: grit, techAttack: 0, grit, hull, agi, sys, eng, limitedBonus: Math.floor(eng / 2) };
  else if (kind === 'mech') base = { ...f, hp: number(f.hp) + grit + 2 * hull, armor: number(f.armor), speed: number(f.speed) + Math.floor(agi / 2), evasion: number(f.evasion) + agi, edef: number(f.edef) + sys, heatcap: number(f.heatcap ?? f.heat) + eng, repairCapacity: number(f.repairCapacity) + Math.floor(hull / 2), sp: number(f.sp) + grit + Math.floor(sys / 2), attackBonus: grit, techAttack: number(f.techAttack) + sys, saveTarget: number(f.saveTarget, 10) + grit, structure: number(f.structure, 4), stress: number(f.stress, 4), hull, agi, sys, eng, size: number(f.size, 1), limitedBonus: Math.floor(eng / 2) };
  else base = { ...f, activations: number(f.activations, 1), structure: number(f.structure, 1), stress: number(f.stress, 1), size: number(f.size, 1), attackBonus: number(f.attackBonus), techAttack: number(f.techAttack, number(f.sys)), limitedBonus: 0 };
  const snapshot = numericStats(record(record(combatData(raw).stats).max));
  if (snapshotAllowed && number(snapshot.hp) > 0) return { stats: { ...base, ...snapshot }, source: 'COMP/CON exported stat snapshot' };
  const stats = applyBonuses(base, content, kind, tier, issues);
  issues.push({ severity: 'warning', message: `${raw.name || kind}: using calculated base statistics and numeric bonuses; verify these against COMP/CON before play.` });
  return { stats, source: 'Calculated base + unconditional numeric bonuses' };
}
