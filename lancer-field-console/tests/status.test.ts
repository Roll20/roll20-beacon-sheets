import { describe, expect, it } from 'vitest';
import { actorStatus, heatLevel } from '../src/domain/status';
import { effectiveConditions, freshCombat } from '../src/domain/combat';
import { importCharacter } from '../src/domain/importer';
import { pilotExample } from '../src/data/examples';
import type { Resource } from '../src/domain/types';

const healthy = (): Record<string, Resource> => ({ hp: { current: 12, max: 12 }, structure: { current: 4, max: 4 }, stress: { current: 4, max: 4 }, heat: { current: 0, max: 6 } });
describe('tracked actor status', () => {
  it('distinguishes pending Structure damage, destruction and pending meltdown', () => {
    const r = healthy(); r.hp.current = 0;
    expect(actorStatus('mech', r, []).label).toBe('Structure damage');
    r.structure.current = 0;
    expect(actorStatus('mech', r, ['Stunned']).label).toBe('Destroyed');
    r.structure.current = 3; r.hp.current = 12; r.stress.current = 0;
    expect(actorStatus('mech', r, ['Shut Down']).label).toBe('Meltdown pending');
    expect(actorStatus('mech', r, ['Destroyed']).label).toBe('Destroyed');
    expect(actorStatus('mech', healthy(), ['Reactor Meltdown']).label).toBe('Meltdown pending');
  });
  it('prioritizes severe conditions and includes all conditions and resources in details', () => {
    const r = healthy();
    expect(actorStatus('mech', r, ['Stunned', 'shut-down', 'Impaired'])).toMatchObject({ label: 'Shut down', tone: 'inactive' });
    expect(actorStatus('mech', r, ['Stunned', 'Exposed']).label).toBe('Stunned');
    expect(actorStatus('mech', r, ['Jammed', 'Exposed'])).toMatchObject({ label: 'Exposed', tone: 'danger' });
    const result = actorStatus('mech', r, ['Impaired', 'Shredded']);
    expect(result.label).toBe('Shredded');
    expect(result.details.join(' ')).toContain('Impaired, Shredded');
    expect(result.details).toContain('Structure: 4/4');
  });
  it('distinguishes damage from critical reserves without flagging healthy one-Structure NPCs', () => {
    const r = healthy(); r.structure.current = 3;
    expect(actorStatus('mech', r, [])).toMatchObject({ label: 'Damaged', tone: 'warning' });
    r.structure.current = 1;
    expect(actorStatus('mech', r, []).label).toBe('Structure critical');
    r.structure.current = 4; r.stress.current = 1;
    expect(actorStatus('mech', r, []).label).toBe('Stress critical');
    r.structure = { current: 1, max: 1 }; r.stress = { current: 1, max: 1 };
    expect(actorStatus('npc', r, []).label).toBe('Operational');
    r.hp.current = 0;
    expect(actorStatus('npc', r, []).label).toBe('Destroyed');
    r.structure = { current: 2, max: 2 };
    expect(actorStatus('npc', r, []).label).toBe('Structure damage');
  });
  it('respects heat thresholds, NPC overheating and absent heat capacity', () => {
    const r = healthy(); r.heat.current = 3;
    expect(actorStatus('mech', r, []).label).toBe('Danger Zone');
    r.heat.current = 6;
    expect(actorStatus('mech', r, []).label).toBe('Danger Zone');
    r.heat.current = 7;
    expect(actorStatus('mech', r, []).label).toBe('Overheating');
    r.stress = { current: 1, max: 1 };
    expect(actorStatus('npc', r, []).details[0]).toContain('becomes Exposed');
    r.stress.current = 0;
    expect(actorStatus('npc', r, []).label).toBe('Overheating');
    r.heat = { current: 0, max: 0 };
    expect(actorStatus('npc', r, []).label).not.toBe('Danger Zone');
    expect(actorStatus('npc', r, []).details.join(' ')).toContain('Energy damage');
  });
  it('uses the same inclusive Danger Zone and exclusive overheat thresholds as the Heat counter', () => {
    expect([0, 2, 3, 4, 5, 6].map(current => heatLevel({ current, max: 5 })))
      .toEqual(['normal', 'normal', 'danger-zone', 'danger-zone', 'at-cap', 'overheating']);
    expect(heatLevel({ current: 3, max: 6 })).toBe('danger-zone');
    expect(heatLevel({ current: 6, max: 6 })).toBe('at-cap');
    expect(heatLevel(undefined)).toBe('normal');
    expect(heatLevel({ current: 1, max: 0 })).toBe('normal');
    expect(heatLevel({ current: 1 })).toBe('normal');
  });
  it('reflects tracked timing and respects independent status sources', () => {
    const r = healthy(), timer = { kind: 'preventable' as const, turns: 3 };
    const pending = actorStatus('mech', r, ['Shut Down'], timer);
    expect(pending).toMatchObject({ label: 'Meltdown pending', tone: 'danger' });
    expect(pending.details[0]).toContain('3 turns remaining');
    expect(actorStatus('npc', r, [], { ...timer, turns: 1 }).details[0]).toContain('1 turn remaining');
    expect(actorStatus('mech', r, [], { ...timer, turns: 0 }).label).toBe('Reactor meltdown');
    expect(actorStatus('mech', r, [], { kind: 'irreversible' }).details[0]).toContain('Irreversible meltdown');
    expect(actorStatus('mech', r, ['Destroyed'], timer).label).toBe('Destroyed');
    expect(actorStatus('mech', r, ['Meltdown pending']).label).toBe('Meltdown pending');
    expect(actorStatus('pilot', r, [], timer).label).toBe('Operational');
    r.stress.current = 0;
    expect(actorStatus('mech', r, [], timer).details[0]).toContain('0 Stress');
    expect(actorStatus('mech', r, []).label).toBe('Meltdown pending');
    expect(timer.turns).toBe(3);
  });
  it('includes automatic Immobilized from Steady Aim without altering tracked state', () => {
    const actor = importCharacter(pilotExample.data, [], { mechIndex: 0, loadoutIndex: 0, choices: {} }).document!.actors[1];
    const state = { ...freshCombat(), steadyAim: { [actor.id]: { entryId: 1 } } };
    const r = healthy(), before = JSON.stringify(r);
    expect(actorStatus('mech', r, effectiveConditions([], state, actor))).toMatchObject({ label: 'Immobilized', tone: 'warning' });
    expect(JSON.stringify(r)).toBe(before);
    expect(actorStatus('mech', r, []).label).toBe('Operational');
  });
  it('handles restrictive, positive, custom and cleared conditions', () => {
    for (const name of ['Jammed', 'Immobilized', 'Impaired', 'Slowed', 'Prone', 'Lock On', 'Engaged']) expect(actorStatus('mech', healthy(), [name])).toMatchObject({ label: name, tone: 'warning' });
    expect(actorStatus('mech', healthy(), ['slow']).label).toBe('Slowed');
    expect(actorStatus('mech', healthy(), ['Hidden', 'Invisible'])).toMatchObject({ label: 'Concealed', tone: 'info' });
    expect(actorStatus('mech', healthy(), ['Invisible']).label).toBe('Invisible');
    expect(actorStatus('mech', healthy(), ['Custom effect']).label).toBe('Status active');
    expect(actorStatus('mech', healthy(), [])).toMatchObject({ label: 'Operational', tone: 'good' });
  });
  it('keeps pilot survival separate from mech resources and handles missing data', () => {
    const r = healthy(); r.hp.current = 0; r.structure.current = 0; r.stress.current = 0;
    expect(actorStatus('pilot', r, []).label).toBe('Down');
    expect(actorStatus('pilot', r, ['Down and Out']).label).toBe('Down and out');
    expect(actorStatus('pilot', r, ['Dead']).label).toBe('Dead');
    expect(actorStatus('mech', {}, []).label).toBe('Status unknown');
  });
});
