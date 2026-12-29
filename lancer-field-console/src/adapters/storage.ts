import { normalizeCombat } from '../domain/combat';
import { corePowerCards } from '../domain/corePowers';
import { restoreSpinProfiles } from '../domain/spinUp';
import { normalizeDuelist } from '../domain/duelist';
import { normalizeOrator } from '../domain/orator';
import { normalizeMeltdown, supportsMeltdown } from '../domain/status';
import { clone, record, type SheetDocument } from '../domain/types';
import { parseJSON } from '../domain/packs';

export function decodeDocument(value: unknown): SheetDocument | null {
  if (value === undefined || value === null || value === '') return null;
  const d = typeof value === 'string' ? parseJSON(value) : value;
  if (d?.schemaVersion !== 1 || !Array.isArray(d.actors) || !d.actors.length || !Object.keys(record(d.state)).length || typeof d.sourceId !== 'string' || !Array.isArray(d.details) || !Array.isArray(d.triggers) || !Array.isArray(d.rules) || !Array.isArray(d.packs) || !Array.isArray(d.warnings)) throw new Error('Saved sheet data is invalid or from an unsupported version.');
  for (const a of d.actors) {
    if (!a.id || !d.state[a.id]?.resources || !d.state[a.id]?.items || !Array.isArray(a.equipment) || !Array.isArray(d.state[a.id].conditions)) throw new Error('Saved sheet is missing combat state.');
    for (const r of Object.values(d.state[a.id].resources) as any[]) if (!Number.isFinite(r.current) || (r.max !== undefined && !Number.isFinite(r.max))) throw new Error('Saved sheet has invalid resource values.');
  }
  const result = clone(d);
  for (const actor of result.actors) {
    if (actor.kind === 'mech') actor.equipment.forEach(restoreSpinProfiles);
    const state = result.state[actor.id];
    const meltdown = supportsMeltdown(actor.kind, state.resources) && normalizeMeltdown(state.meltdown);
    if (meltdown) state.meltdown = meltdown;
    else delete state.meltdown;
  }
  result.rules = result.rules.flatMap(corePowerCards);
  normalizeDuelist(result);
  normalizeOrator(result);
  if (result.combatActions !== undefined) result.combatActions = normalizeCombat(result.combatActions);
  return result;
}

export interface StorageLike { getItem(key: string): string | null; setItem(key: string, value: string): void }
export class OfflineStorage {
  constructor(private storage: StorageLike, private key = 'lancer-beacon.v1') {}
  load() { return decodeDocument(this.storage.getItem(this.key)); }
  save(document: SheetDocument) { this.storage.setItem(this.key, JSON.stringify(document)); }
}
