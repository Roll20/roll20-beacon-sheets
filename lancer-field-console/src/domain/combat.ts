import { array, clone, number, record, text, type Actor, type Equipment, type EquipmentAction, type ItemState } from './types';
import { equipmentClassification, mechEquipmentSections } from './equipment';
import { spinEffect, spinKey, spinSlowed } from './spinUp';
import { isOratorMove, oratorHint, oratorMove, type OratorMove } from './orator';

export type ActionPayment = 'standard' | 'free' | 'overcharge' | 'reaction' | 'protocol';
export type TalentSpend = { kind: 'deflect'; dice: number } | { kind: 'orator'; move: OratorMove };
export interface CombatAction {
  id: string; name: string; cost: number; repeatKey?: string; payment?: ActionPayment;
  weapons?: boolean; tech?: boolean; frequency?: string; itemKey?: string; detail?: string;
  effect?: 'steady-aim' | 'spin-up' | 'cease-spin';
  orator?: OratorMove;
}
export interface WeaponChoice { key: string; auxiliary: boolean }
export interface CombatEntry {
  id: number; actorId: string; action: CombatAction; payment: ActionPayment; cost: number;
  weapons: WeaponChoice[]; options: string[]; warnings: string[];
}
export interface CombatTracker {
  // Internal sequence for effect timing; not a combat turn number.
  version: 1; turn: number; active: boolean;
  moved: boolean; overcharges: number; freeActions: number; reactionUsed: boolean;
  reactionUses: Record<string, number>; entries: CombatEntry[]; activeEntry?: number;
  bracedUntil?: number; prepared?: CombatAction; nextId: number;
  steadyAim?: Record<string, { entryId: number }>;
  spinModes?: Record<string, boolean>;
}
export const freshCombat = (): CombatTracker => ({ version: 1, turn: 1, active: true,
  moved: false, overcharges: 0, freeActions: 0, reactionUsed: false, reactionUses: {}, entries: [], nextId: 1 });

// Only plain, bounded data is persisted; old schema-v1 saves need no migration.
export function normalizeCombat(value: unknown): CombatTracker {
  const v = record(value), state = freshCombat();
  if (v.version !== 1) return state;
  const count = (v: unknown, fallback = 0) => Math.max(0, Math.min(1_000_000, Math.trunc(number(v, fallback))));
  const payments: ActionPayment[] = ['standard', 'free', 'overcharge', 'reaction', 'protocol'];
  const action = (value: unknown): CombatAction => {
    const a = record(value);
    return { id: text(a.id).slice(0, 500), name: text(a.name).slice(0, 300), cost: Math.min(2, count(a.cost)),
      ...(isOratorMove(a.orator) ? { orator: a.orator } : {}),
      repeatKey: text(a.repeatKey).slice(0, 500) || undefined, payment: payments.includes(a.payment) ? a.payment : undefined,
      weapons: a.weapons === true, tech: a.tech === true, frequency: text(a.frequency).slice(0, 200), itemKey: text(a.itemKey).slice(0, 500), detail: text(a.detail).slice(0, 2000),
      ...(['steady-aim', 'spin-up', 'cease-spin'].includes(a.effect) ? { effect: a.effect } : {}) };
  };
  // Legacy round/activation totals are ignored; preserve timing and action state.
  state.turn = Math.max(1, count(v.turn, 1));
  state.active = v.active !== false; state.moved = v.moved === true; state.reactionUsed = v.reactionUsed === true;
  state.overcharges = count(v.overcharges); state.freeActions = count(v.freeActions);
  state.reactionUses = Object.fromEntries(Object.entries(record(v.reactionUses)).slice(0, 200).map(([key, val]) => [key, count(val)]));
  state.entries = array(v.entries).slice(-200).map(record).filter(e => text(e.action?.id) && text(e.actorId) && payments.includes(e.payment)).map(e => ({
    id: count(e.id), actorId: text(e.actorId), action: action(e.action), payment: e.payment, cost: Math.min(2, count(e.cost)),
    weapons: array(e.weapons).slice(0, 50).map(record).filter(w => text(w.key)).map(w => ({ key: text(w.key), auxiliary: w.auxiliary === true })),
    options: array(e.options).filter(o => typeof o === 'string').slice(0, 2), warnings: array(e.warnings).filter(w => typeof w === 'string').slice(0, 30),
  }));
  state.nextId = Math.max(count(v.nextId, 1), ...state.entries.map(e => e.id + 1));
  if (state.entries.some(e => e.id === v.activeEntry)) state.activeEntry = v.activeEntry;
  if (v.bracedUntil !== undefined) state.bracedUntil = count(v.bracedUntil);
  if (text(v.prepared?.id)) state.prepared = action(v.prepared);
  const aim = Object.entries(record(v.steadyAim)).slice(0, 50).filter(([id, effect]) => id.length > 0 && id.length <= 500 && Number.isSafeInteger(effect?.entryId) && effect.entryId > 0);
  if (aim.length) state.steadyAim = Object.fromEntries(aim.map(([id, effect]) => [id, { entryId: effect.entryId }]));
  const modes = Object.entries(record(v.spinModes)).filter(([key, value]) => key.startsWith('[') && key.length <= 2000 && typeof value === 'boolean').slice(0, 100);
  if (modes.length) state.spinModes = Object.fromEntries(modes);
  return state;
}

const quick = (name: string): CombatAction => ({ id: name.toLowerCase().replaceAll(' ', '-'), name, cost: 1 });
const full = (name: string): CombatAction => ({ ...quick(name), cost: 2 });
export function baseActions(kind: Actor['kind']): CombatAction[] {
  if (kind === 'pilot') return [quick('Boost'), quick('Hide'), quick('Search'), quick('Reload'), quick('Prepare'), full('Fight'), full('Jockey'), full('Disengage'), full('Skill Check'), full('Mount'), full('Dismount')].map(a => ({ ...a, weapons: a.id === 'fight' }));
  const actions = [quick('Boost'), { ...quick('Skirmish'), weapons: true }, { ...quick('Quick Tech'), tech: true }, quick('Hide'), quick('Ram'), quick('Grapple'), quick('Search'), quick('Prepare'),
    { ...full('Barrage'), weapons: true }, full('Stabilize'), { ...full('Full Tech'), tech: true }, full('Disengage'), full('Improvised Attack')];
  if (kind === 'mech') actions.push(full('Skill Check'), quick('Shut Down'), full('Boot Up'), full('Mount'), full('Dismount'), quick('Eject'), quick('Self-Destruct'));
  return actions;
}
export function importedAction(item: Equipment, action: EquipmentAction, index: number): CombatAction {
  const spin = spinEffect(item, action);
  if (spin) return {
    id: `item:${item.key}:${spin}`, name: action.name, itemKey: item.key, effect: spin,
    payment: spin === 'spin-up' ? 'standard' : 'protocol', cost: spin === 'spin-up' ? 1 : 0,
    detail: spin === 'spin-up' ? 'Switch to Spin-Up Mode. Firing the weapon takes a separate action.' : 'Return this weapon to its standard profile.',
  };
  const orator = oratorMove(item, action);
  if (orator) return {
    id: `item:${item.key}:${index}`, name: action.name, cost: 0, payment: 'free', itemKey: item.key,
    orator, frequency: '1/round', detail: oratorHint(orator),
  };
  const activation = action.activation.toLowerCase();
  const payment: ActionPayment = activation === 'reaction' ? 'reaction' : activation === 'protocol' ? 'protocol' : activation === 'free action' ? 'free' : 'standard';
  const steadyAim = item.id === 't_crack_shot' && activation === 'protocol' && /^(?:rank \d+\s*\/\s*)?steady aim$/i.test(action.name.trim());
  return { id: `item:${item.key}:${index}`, name: action.name || item.name, cost: /full/.test(activation) ? 2 : payment === 'standard' ? 1 : 0,
    payment, repeatKey: activation === 'invade' ? 'quick-tech:Invade' : `activate:${item.key}`,
    frequency: action.frequency, itemKey: item.key,
    ...(steadyAim ? { effect: 'steady-aim' as const } : {}),
    detail: steadyAim ? 'Protocol: on a mech, automatically applies Immobilized and +1 Accuracy on Rifle attacks until Start Turn. Other costs and exceptions remain manual.' : activation ? `Imported timing: ${action.activation}. Resolve its trigger, frequency, costs and effects manually.` : 'No activation timing was exported. Choose the action cost and resolve effects manually.' };
}
export const techOptions = (actor: Actor) => actor.kind === 'npc' ? ['Lock On', 'Invade'] : ['Lock On', 'Scan', 'Bolster', 'Invade'];
export const weaponItems = (actor: Actor) => actor.equipment.filter(i => i.category === 'weapons' || (i.category === 'pilot_gear' && /weapon/i.test(text(i.data.type))) || /weapon/i.test(text(i.data.type)) || i.damage.length > 0);
export const actionBudget = (state: CombatTracker) => state.bracedUntil === state.turn ? 1 : 2;
export const spentActions = (state: CombatTracker) => state.entries.reduce((n, e) => n + e.cost, 0);
export const steadyAimActive = (state: CombatTracker | undefined, actor: Actor) => actor.kind === 'mech' && !!state?.steadyAim?.[actor.id];
export function effectiveConditions(manual: string[], state: CombatTracker | undefined, actor: Actor): string[] {
  const conditions = [...manual];
  if (steadyAimActive(state, actor) && !manual.some(c => c.toLowerCase() === 'immobilized')) conditions.push('Immobilized');
  if (spinSlowed(actor, state) && !manual.some(c => c.toLowerCase() === 'slowed')) conditions.push('Slowed');
  return conditions;
}
export const steadyAimAccuracy = (state: CombatTracker | undefined, actor: Actor, item: Equipment) => steadyAimActive(state, actor) && item.category === 'weapons' && text(item.data.type).trim().toLowerCase() === 'rifle' ? 1 : 0;
export function endSteadyAim(previous: CombatTracker, actorId: string): CombatTracker {
  const state = clone(previous);
  if (state.steadyAim) delete state.steadyAim[actorId];
  return normalizeCombat(state);
}
export function actionWarnings(state: CombatTracker, actor: Actor, action: CombatAction, payment: ActionPayment, options: string[] = [], conditions: string[] = []): string[] {
  const warnings: string[] = [];
  const cost = payment === 'standard' ? action.cost : 0;
  if (cost + spentActions(state) > actionBudget(state)) warnings.push('Not enough standard actions remaining.');
  if (cost && !state.active) warnings.push('Outside your active turn. Start your turn or choose the appropriate exception.');
  const key = action.repeatKey || action.id;
  if (cost && state.entries.some(e => e.cost > 0 && ((e.action.repeatKey || e.action.id) === key || key.startsWith('quick-tech:') && e.options.includes(key.slice('quick-tech:'.length)))) && (!action.tech || action.cost === 2)) warnings.push(`${action.name} already used this turn.`);
  if (action.tech) {
    if (action.cost === 2 && actor.kind === 'npc' && options.length === 2 && options[0] === options[1]) warnings.push('NPC Full Tech normally requires two different Quick Tech options.');
    if (cost === 1 && options.some(option => state.entries.some(e => e.cost > 0 && (e.options.includes(option) || e.action.repeatKey === `quick-tech:${option}`)))) warnings.push('This Quick Tech option was already used this turn.');
  }
  if (payment === 'overcharge' && !state.freeActions) warnings.push('No Overcharge action available.');
  if (payment === 'overcharge' && (action.cost !== 1 || actor.kind !== 'mech')) warnings.push('Ordinary Overcharge grants a mech quick action, not a full action or pilot/NPC action.');
  if (payment === 'free' && !action.orator) warnings.push('A feature or GM ruling must grant this free action; its conditions are not evaluated automatically.');
  if (payment === 'free' || payment === 'overcharge' || payment === 'protocol') if (!state.active) warnings.push('Free actions and protocols normally require your own turn.');
  if (payment === 'protocol' && (state.moved || state.entries.some(e => e.payment !== 'protocol'))) warnings.push('Protocols must be used at the start of your turn.');
  if (payment === 'protocol' && state.entries.some(e => e.action.id === action.id)) warnings.push('This protocol was already used this turn.');
  if (payment === 'reaction') {
    if (state.reactionUsed) warnings.push('A reaction is already marked for the current character’s turn. Use “Other character’s turn” when the turn changes.');
    const limit = /^(\d+)\s*\/\s*(round|turn)$/i.exec(action.frequency || '1/round');
    if (limit && (state.reactionUses[action.id] || 0) >= Number(limit[1])) warnings.push(`${action.name}: recorded reaction uses reach ${action.frequency || '1/round'}. Feature exceptions remain manual.`);
  }
  if (state.bracedUntil !== undefined && state.turn <= state.bracedUntil && (payment === 'reaction' || state.turn === state.bracedUntil && (cost > 1 || payment !== 'standard'))) warnings.push('Brace restricts this action until the end of your next turn.');
  if (state.prepared) warnings.push('A prepared action is being held. Resolve or drop it before taking other actions.');
  if (conditions.some(c => /^(stunned|shut down)$/i.test(c)) && action.id !== 'boot-up') warnings.push('Current status normally prevents acting.');
  if (action.id === 'boost' && conditions.some(c => /^(slowed|immobilized)$/i.test(c))) warnings.push('Current condition prevents Boost.');
  if (action.frequency && payment !== 'reaction' && !action.orator) warnings.push(`Verify frequency: ${action.frequency}. Uses and feature effects remain manual.`);
  return warnings;
}
export const requiresBarrage = (item: Equipment) => /superheavy/i.test(equipmentClassification(item)) && item.data.skirmish !== true;
export function weaponWarnings(actor: Actor, action: CombatAction, choices: WeaponChoice[], items: Record<string, ItemState>, state: CombatTracker): string[] {
  const warnings: string[] = [], byKey = new Map(actor.equipment.map(i => [i.key, i]));
  const primary = choices.filter(c => !c.auxiliary), auxiliary = choices.filter(c => c.auxiliary);
  const superheavy = primary.some(c => { const item = byKey.get(c.key); return item && /superheavy/i.test(equipmentClassification(item)); });
  if (action.id.replace(/^prepare:|^triggered:/g, '') === 'barrage') {
    if (primary.length < 1 || primary.length > 2 || superheavy && primary.length !== 1) warnings.push('Barrage uses up to two primary weapons, or one Superheavy.');
  } else if (primary.length !== 1 || primary.some(c => { const item = byKey.get(c.key); return item && requiresBarrage(item); })) warnings.push('Choose one primary weapon; Superheavy weapons require Barrage.');
  const mounts = mechEquipmentSections(actor).mounts;
  const usedMounts = new Set<string>();
  for (const choice of auxiliary) {
    const item = byKey.get(choice.key);
    if (!item) continue;
    const mount = mounts.find(m => m.items.some(i => i.key === choice.key));
    if (actor.kind !== 'mech') warnings.push('NPCs and pilots do not receive player-mech auxiliary mount follow-ups.');
    else if (!/auxiliary/i.test(equipmentClassification(item)) || !mount || !primary.some(p => mount.items.some(i => i.key === p.key))) warnings.push(`${item.name}: auxiliary follow-up requires a different weapon on a primary weapon’s mount.`);
    else if (usedMounts.has(mount.id)) warnings.push('Only one auxiliary follow-up per fired mount.');
    if (mount) usedMounts.add(mount.id);
  }
  for (const choice of choices) {
    const item = byKey.get(choice.key);
    if (!item) { warnings.push('A selected weapon is no longer in this loadout.'); continue; }
    if (items[item.key]?.destroyed) warnings.push(`${item.name} is marked destroyed.`);
    if (item.loading && items[item.key]?.loaded === false) warnings.push(`${item.name} is unloaded.`);
    if (item.limited && (items[item.key]?.uses || 0) >= item.limited) warnings.push(`${item.name} has no limited uses remaining.`);
    if (item.tags.some(t => /^ordnance\b/i.test(t)) && (state.moved || state.entries.some(e => e.payment !== 'protocol'))) warnings.push(`${item.name}: verify Ordnance timing before firing.`);
  }
  if (auxiliary.length) warnings.push('Auxiliary follow-ups do not deal bonus damage; apply damage modifiers manually.');
  return [...new Set(warnings)];
}

export function recordAction(previous: CombatTracker, actor: Actor, action: CombatAction, payment: ActionPayment, weapons: WeaponChoice[] = [], options: string[] = [], warnings: string[] = []): CombatTracker {
  const state = clone(previous);
  const entry: CombatEntry = { id: state.nextId++, actorId: actor.id, action: clone(action), payment, cost: payment === 'standard' ? action.cost : 0, weapons: clone(weapons), options: [...options], warnings: [...warnings] };
  state.entries.push(entry);
  if (actor.kind === 'mech' && action.effect === 'steady-aim' && payment === 'protocol') state.steadyAim = { ...state.steadyAim, [actor.id]: { entryId: entry.id } };
  if (actor.kind === 'mech' && (action.effect === 'spin-up' || action.effect === 'cease-spin')) {
    const weapon = actor.equipment.find(item => item.key === action.itemKey && item.spinMode);
    if (weapon) state.spinModes = { ...state.spinModes, [spinKey(actor, weapon)]: action.effect === 'spin-up' };
  }
  if (payment === 'overcharge') state.freeActions = Math.max(0, state.freeActions - 1);
  if (payment === 'reaction') { state.reactionUsed = true; state.reactionUses[action.id] = (state.reactionUses[action.id] || 0) + 1; }
  if (action.id === 'brace') state.bracedUntil = state.turn + 1;
  if (action.id.startsWith('prepare:')) state.prepared = clone(action);
  state.activeEntry = entry.id;
  return normalizeCombat(state);
}
export function nextTurn(previous: CombatTracker): CombatTracker {
  const state = freshCombat(); state.turn = previous.turn + 1; state.nextId = previous.nextId;
  if (previous.spinModes) state.spinModes = { ...previous.spinModes };
  if (previous.bracedUntil !== undefined && previous.bracedUntil >= state.turn) state.bracedUntil = previous.bracedUntil;
  return state;
}
