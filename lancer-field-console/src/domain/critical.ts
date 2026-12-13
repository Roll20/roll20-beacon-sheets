import type { Equipment } from './types';
import { weaponReliable, type Reliable } from './reliable';

export type DamageMode = 'auto' | 'normal' | 'critical';
export interface AttackContext { actorId: string; weaponKey: string; scope: string; sequence: number; eligible: boolean; reliable?: Reliable }
export interface AttackResult { id: number; ordinal: number; total: number; critical: boolean }
export interface WeaponAttackHistory { mode: DamageMode; rolls: AttackResult[]; selected?: number; pending?: number; failed?: boolean; ordinal: number }
export interface DamageContext { mode: DamageMode; critical: boolean; attack?: AttackResult; reliable?: Reliable }
export interface AttackTicket { context: AttackContext; generation: number; ordinal: number }

export function criticalEligible(item: Equipment): boolean {
  if (item.noAttack) return false;
  const type = String(item.data.type || '').trim().toLowerCase();
  if (type === 'tech') return false;
  if (item.category === 'weapons') return ['rifle', 'cannon', 'launcher', 'nexus', 'cqb', 'melee', 'weapon'].includes(type);
  if (item.category === 'pilot_gear') return type === 'weapon' || item.mount === 'weapons';
  if (item.category === 'npc_features') return type === 'weapon' || (!type && !!item.data.weapon_type && !/tech/i.test(String(item.data.weapon_type)));
  return false;
}
export const isCriticalAttack = (context: AttackContext | undefined, total: number) => !!context?.eligible && Number.isFinite(total) && total >= 20;
export const emptyAttackHistory = (): WeaponAttackHistory => ({ mode: 'auto', rolls: [], ordinal: 0 });
export function damageChoice(state: WeaponAttackHistory, item?: Equipment): DamageContext {
  const attack = state.rolls.find(r => r.id === state.selected);
  return { mode: state.mode, critical: state.mode === 'critical' || (state.mode === 'auto' && !!attack?.critical),
    reliable: item && weaponReliable(item), ...(attack ? { attack: { ...attack } } : {}) };
}
export function damageSummary(context: DamageContext): string {
  const result = context.critical ? 'Critical damage' : 'Normal damage';
  return `${result} · ${context.mode === 'auto' ? 'automatic' : 'manual override'} · ${context.attack ? `Attack ${context.attack.ordinal}: ${context.attack.total}` : 'no attack selected'}`;
}

// Client-local only. Never serialize this into the shared SheetDocument.
export class LocalAttackHistory {
  scope = '';
  generation = 0;
  sequence = 0;
  weapons: Record<string, WeaponAttackHistory> = {};
  key(actorId: string, weaponKey: string) { return JSON.stringify([actorId, weaponKey]); }
  reset(scope = this.scope) { this.scope = scope; this.generation++; this.weapons = {}; }
  get(actorId: string, weaponKey: string): WeaponAttackHistory { return this.weapons[this.key(actorId, weaponKey)] || emptyAttackHistory(); }
  begin(actorId: string, item: Equipment): AttackTicket {
    const key = this.key(actorId, item.key), previous = this.get(actorId, item.key), sequence = ++this.sequence;
    this.weapons[key] = { mode: 'auto', rolls: previous.rolls, ordinal: previous.ordinal + 1, pending: sequence };
    return { context: { actorId, weaponKey: item.key, scope: this.scope, sequence, eligible: criticalEligible(item), reliable: weaponReliable(item) }, generation: this.generation, ordinal: previous.ordinal + 1 };
  }
  current(ticket: AttackTicket) {
    const c = ticket.context;
    return ticket.generation === this.generation && c.scope === this.scope && this.get(c.actorId, c.weaponKey).pending === c.sequence;
  }
  complete(ticket: AttackTicket, total: number) {
    if (!this.current(ticket)) return;
    if (!Number.isFinite(total)) { this.fail(ticket); return; }
    const c = ticket.context, state = this.get(c.actorId, c.weaponKey);
    state.rolls = [...state.rolls, { id: c.sequence, ordinal: ticket.ordinal, total, critical: isCriticalAttack(c, total) }].slice(-20);
    state.selected = c.sequence; delete state.pending;
  }
  fail(ticket: AttackTicket) {
    if (!this.current(ticket)) return;
    const state = this.get(ticket.context.actorId, ticket.context.weaponKey);
    delete state.pending; delete state.selected; state.failed = true;
  }
  mode(actorId: string, weaponKey: string, mode: DamageMode) {
    if (!['auto', 'normal', 'critical'].includes(mode)) return;
    const key = this.key(actorId, weaponKey), state = this.weapons[key] ??= emptyAttackHistory();
    if (!state.pending) state.mode = mode;
  }
  select(actorId: string, weaponKey: string, selected?: number) {
    const state = this.get(actorId, weaponKey);
    if (state.pending || (selected !== undefined && !state.rolls.some(r => r.id === selected))) return;
    state.selected = selected; state.mode = 'auto';
  }
}
