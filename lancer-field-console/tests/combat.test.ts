import { describe, expect, it } from 'vitest';
import { actionBudget, actionWarnings, baseActions, freshCombat, importedAction, nextTurn, normalizeCombat, recordAction, spentActions, techOptions, weaponWarnings } from '../src/domain/combat';
import { pilotExample, npcExample } from '../src/data/examples';
import { importCharacter, readCharacter, reimport } from '../src/domain/importer';
import { decodeDocument } from '../src/adapters/storage';
import { clone } from '../src/domain/types';

const options = { mechIndex: 0, loadoutIndex: 0, choices: {} };
const pilotDoc = () => importCharacter(readCharacter(JSON.stringify(pilotExample)), [], options).document!;
const npcDoc = () => importCharacter(readCharacter(JSON.stringify(npcExample)), [], options).document!;
const find = (id: string) => baseActions('mech').find(a => a.id === id)!;

describe('combat action tracking', () => {
  it('tracks quick/full budgets and warns without rejecting repeats or overspending', () => {
    const actor = pilotDoc().actors[1], boost = find('boost');
    const once = recordAction(freshCombat(), actor, boost, 'standard');
    expect(spentActions(once)).toBe(1);
    expect(actionWarnings(once, actor, boost, 'standard')).toContain('Boost already used this turn.');
    expect(actionWarnings(once, actor, find('barrage'), 'standard')).toContain('Not enough standard actions remaining.');
    const twice = recordAction(once, actor, boost, 'standard');
    expect(spentActions(recordAction(twice, actor, boost, 'standard'))).toBe(3);
  });
  it('shares a player pool across pilot and mech without spending for damage or rolls', () => {
    const doc = pilotDoc(), state = recordAction(freshCombat(), doc.actors[1], find('boost'), 'standard');
    doc.combatActions = state;
    expect(actionWarnings(state, doc.actors[0], baseActions('pilot').find(a => a.id === 'fight')!, 'standard')).toContain('Not enough standard actions remaining.');
    expect(doc.combatActions.entries).toHaveLength(1);
    expect(doc.state).toEqual(pilotDoc().state);
  });
  it('grants repeated quick actions via Overcharge without reopening ordinary actions', () => {
    const actor = pilotDoc().actors[1], boost = find('boost');
    const state = recordAction(freshCombat(), actor, boost, 'standard'); state.freeActions = 1;
    expect(actionWarnings(state, actor, boost, 'overcharge')).toEqual([]);
    const next = recordAction(state, actor, boost, 'overcharge');
    expect(next.freeActions).toBe(0); expect(spentActions(next)).toBe(1);
    expect(actionWarnings(next, actor, boost, 'overcharge')).toContain('No Overcharge action available.');
    expect(actionWarnings(state, actor, find('barrage'), 'overcharge').join(' ')).toContain('not a full action');
  });
  it('offers NPC and pilot actions separately, including NPC Full Tech differences', () => {
    const npc = npcDoc().actors[0], mech = pilotDoc().actors[1];
    expect(baseActions('npc').map(a => a.id)).not.toContain('boot-up');
    expect(baseActions('pilot').map(a => a.id)).toContain('fight');
    expect(baseActions('pilot').map(a => a.id)).not.toContain('skirmish');
    expect(techOptions(npc)).toEqual(['Lock On', 'Invade']);
    expect(actionWarnings(freshCombat(), npc, find('full-tech'), 'standard', ['Invade', 'Invade']).join(' ')).toContain('two different');
    expect(actionWarnings(freshCombat(), mech, find('full-tech'), 'standard', ['Invade', 'Invade'])).toEqual([]);
  });
  it('allows different Quick Tech options, but warns when an option repeats', () => {
    const actor = pilotDoc().actors[1];
    const state = recordAction(freshCombat(), actor, find('quick-tech'), 'standard', [], ['Lock On']);
    expect(actionWarnings(state, actor, find('quick-tech'), 'standard', ['Invade'])).toEqual([]);
    expect(actionWarnings(state, actor, find('quick-tech'), 'standard', ['Lock On']).join(' ')).toContain('already used');
    const invaded = recordAction(freshCombat(), actor, find('quick-tech'), 'standard', [], ['Invade']);
    const invasion = importedAction(actor.equipment[0], { name: 'Custom invasion', activation: 'Invade', frequency: '', trigger: '', description: '' }, 0);
    expect(actionWarnings(invaded, actor, invasion, 'standard').join(' ')).toContain('already used');
  });
  it('separates reaction allowance from individual uses and refreshes on own turns', () => {
    const actor = npcDoc().actors[0], overwatch = { id: 'overwatch', name: 'Overwatch', cost: 0, frequency: '1/round' };
    const state = recordAction(freshCombat(), actor, overwatch, 'reaction');
    expect(actionWarnings(state, actor, overwatch, 'reaction').join(' ')).toContain('current character’s turn');
    state.reactionUsed = false;
    expect(actionWarnings(state, actor, overwatch, 'reaction').join(' ')).toContain('recorded reaction uses');
    const next = nextTurn(state);
    expect(next).not.toHaveProperty('activation'); expect(next).not.toHaveProperty('round');
    expect(actionWarnings(next, actor, overwatch, 'reaction')).toEqual([]);
  });
  it('carries Brace restrictions into exactly the following turn', () => {
    const actor = pilotDoc().actors[1];
    const state = recordAction(freshCombat(), actor, { id: 'brace', name: 'Brace', cost: 0 }, 'reaction');
    expect(actionBudget(state)).toBe(2);
    const next = nextTurn(state); expect(actionBudget(next)).toBe(1);
    expect(actionWarnings(next, actor, find('boost'), 'free').join(' ')).toContain('Brace restricts');
    expect(actionBudget(nextTurn(next))).toBe(2);
  });
  it('reserves a prepared action and prevents silently duplicating its ordinary action', () => {
    const actor = pilotDoc().actors[1], action = { ...find('skirmish'), id: 'prepare:skirmish', repeatKey: 'skirmish', name: 'Prepare Skirmish' };
    const state = recordAction(freshCombat(), actor, action, 'standard');
    expect(state.prepared?.id).toBe('prepare:skirmish');
    expect(actionWarnings(state, actor, find('skirmish'), 'standard').join(' ')).toContain('already used');
    expect(nextTurn(state).prepared).toBeUndefined();
  });
  it('checks mount follow-ups and Superheavy restrictions without inventing NPC mounts', () => {
    const doc = pilotDoc(), mech = clone(doc.actors[1]);
    const weapons = mech.equipment.filter(i => i.category === 'weapons');
    const rifle = weapons[0], aux = clone(rifle); aux.key = 'aux'; aux.name = 'Aux'; aux.data.mount = 'Auxiliary';
    mech.equipment.push(aux); mech.mounts = [{ id: 'flex', label: 'Flex mount 1', equipmentKeys: [rifle.key, aux.key] }];
    const selection = [{ key: rifle.key, auxiliary: false }, { key: aux.key, auxiliary: true }];
    expect(weaponWarnings(mech, find('skirmish'), selection, doc.state[mech.id].items, freshCombat())).toEqual(['Auxiliary follow-ups do not deal bonus damage; apply damage modifiers manually.']);
    const npc = { ...mech, kind: 'npc' as const };
    expect(weaponWarnings(npc, find('skirmish'), selection, {}, freshCombat()).join(' ')).toContain('do not receive');
    rifle.data.mount = 'Superheavy';
    expect(weaponWarnings(mech, find('skirmish'), [selection[0]], {}, freshCombat()).join(' ')).toContain('Superheavy weapons require Barrage');
    expect(weaponWarnings(mech, find('barrage'), [selection[0]], {}, freshCombat())).toEqual([]);
    expect(weaponWarnings(mech, find('barrage'), [{ key: 'missing', auxiliary: false }], {}, freshCombat()).join(' ')).toContain('no longer');
  });
  it('retains warnings for unloaded, limited and destroyed equipment', () => {
    const actor = pilotDoc().actors[1], item = actor.equipment.find(i => i.category === 'weapons')!;
    item.loading = true; item.limited = 1;
    const warnings = weaponWarnings(actor, find('skirmish'), [{ key: item.key, auxiliary: false }], { [item.key]: { uses: 1, loaded: false, destroyed: true } }, freshCombat());
    expect(warnings.join(' ')).toMatch(/destroyed.*unloaded.*no limited uses/);
  });
  it('recovers imported reaction timing and groups system activations by item', () => {
    const item = npcDoc().actors[0].equipment[0];
    const a = importedAction(item, { name: 'Intercept', activation: 'Reaction', frequency: '2/round', trigger: '', description: '' }, 0);
    expect(a.payment).toBe('reaction'); expect(a.frequency).toBe('2/round');
    const b = importedAction(item, { name: 'Deploy', activation: 'Quick Action', frequency: '', trigger: '', description: '' }, 1);
    const c = importedAction(item, { name: 'Retract', activation: 'Quick Action', frequency: '', trigger: '', description: '' }, 2);
    const actor = npcDoc().actors[0], state = recordAction(freshCombat(), actor, b, 'standard');
    expect(actionWarnings(state, actor, c, 'standard').join(' ')).toContain('already used');
  });
  it('persists through backup and matching reimport, resets on replacement or explicit reset', () => {
    const doc = pilotDoc(); doc.combatActions = recordAction(freshCombat(), doc.actors[1], find('boost'), 'standard');
    expect(decodeDocument(JSON.stringify(doc))?.combatActions).toEqual(doc.combatActions);
    expect(reimport(pilotDoc(), doc).combatActions).toEqual(doc.combatActions);
    expect(reimport(pilotDoc(), doc, true).combatActions).toBeUndefined();
    expect(reimport(npcDoc(), doc).combatActions).toBeUndefined();
    expect(decodeDocument(JSON.stringify(pilotDoc()))?.combatActions).toBeUndefined();
  });
  it('normalizes corrupt optional tracking data without changing sheet resources', () => {
    const doc = pilotDoc(); (doc as any).combatActions = { version: 1, turn: -5, round: 'oops', freeActions: Infinity, entries: [{ action: null }], reactionUses: { Overwatch: -1 } };
    const restored = decodeDocument(JSON.stringify(doc))!;
    expect(restored.combatActions?.turn).toBe(1); expect(restored.combatActions?.entries).toEqual([]);
    expect(restored.state).toEqual(doc.state);
    expect(normalizeCombat({ version: 42 })).toEqual(freshCombat());
  });
  it('loads legacy counters without losing actions, conditions, resources or Brace timing', () => {
    const doc = pilotDoc(), actor = doc.actors[1];
    const state = recordAction({ ...freshCombat(), turn: 17 }, actor, { id: 'brace', name: 'Brace', cost: 0 }, 'reaction');
    doc.state[actor.id].conditions.push('Impaired');
    doc.state[actor.id].resources.hp.current = 1;
    doc.combatActions = { ...state, round: 9, activation: 4 } as typeof state;
    const restored = decodeDocument(JSON.stringify(doc))!;
    expect(restored.combatActions).toEqual(state);
    expect(restored.state).toEqual(doc.state);
    expect(actionBudget(nextTurn(restored.combatActions!))).toBe(1);
    expect(actionBudget(nextTurn(nextTurn(restored.combatActions!)))).toBe(2);
  });
  it('imports an NPC activation snapshot and computes numeric activation bonuses without one', () => {
    const raw = readCharacter(JSON.stringify(npcExample));
    raw.combat_data = { stats: { max: { hp: 20, activations: 3 } } };
    expect(importCharacter(raw, [], options).document!.actors[0].stats.activations).toBe(3);
    delete raw.combat_data;
    raw.templates = [{ id: 'activation-demo', data: { id: 'activation-demo', name: 'Two turns', bonuses: [{ id: 'activations', val: 1 }] } }];
    expect(importCharacter(raw, [], options).document!.actors[0].stats.activations).toBe(2);
  });
});
