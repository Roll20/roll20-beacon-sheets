import { describe, expect, it } from 'vitest';
import { baseActions } from '../src/domain/combat';
import { actionRules, techDescription } from '../src/domain/actionRules';
import { missingRule } from '../src/domain/tags';

describe('combat action rules', () => {
  it.each(['pilot', 'mech', 'npc'] as const)('provides rules for every %s action, including More actions', kind => {
    for (const action of baseActions(kind)) {
      const badge = actionRules(action, kind);
      expect(badge.label).toBe(action.name);
      expect(badge.description).not.toContain(missingRule);
      expect(badge.description).not.toContain('undefined');
      expect(badge.description).toContain(action.cost === 2 ? 'Full action' : 'Quick action');
    }
  });
  const rule = (kind: 'pilot' | 'mech' | 'npc', id: string) => actionRules(baseActions(kind).find(a => a.id === id)!, kind).description;
  it('keeps pilot Search and Reload distinct from mech actions', () => {
    expect(rule('pilot', 'search')).toContain('RANGE 5');
    expect(rule('mech', 'search')).toContain('SENSORS');
    expect(rule('pilot', 'reload')).toContain('Pilot Weapon');
  });
  it('describes the selected tech option with the correct effects for the actor', () => {
    expect(techDescription('Lock On', 'mech')).toContain('+1 Accuracy');
    expect(techDescription('Scan', 'mech')).toContain('one hidden fact');
    expect(techDescription('Bolster', 'mech')).toContain('+2 Accuracy');
    expect(techDescription('Invade', 'mech')).toMatch(/Tech Attack.*2 Heat.*Fragment Signal.*Impaired and Slowed/);
    expect(techDescription('Invade', 'npc')).toMatch(/Systems.*2 Heat.*Impaired/);
    expect(techDescription('Invade', 'npc')).not.toMatch(/Fragment Signal|Slowed/);
  });
  it('labels utility actions correctly and includes triggers, heat and NPC Overwatch timing', () => {
    const overcharge = actionRules({ id: 'overcharge', name: 'Overcharge', cost: 0, payment: 'free' }, 'mech').description;
    expect(overcharge).toContain('<b>Free action</b>');
    expect(overcharge).toContain('1d6+4 heat');
    const brace = actionRules({ id: 'brace', name: 'Brace', cost: 0, payment: 'reaction' }, 'mech').description;
    expect(brace).toContain('<b>Reaction</b>');
    expect(brace).toContain('damage has been rolled');
    expect(brace).toContain('only take one quick action');
    const overwatch = { id: 'overwatch', name: 'Overwatch', cost: 0, payment: 'reaction' as const };
    expect(actionRules(overwatch, 'mech').description).toContain('1/round');
    expect(actionRules(overwatch, 'pilot').description).toContain('starts any movement');
    expect(actionRules(overwatch, 'npc').description).toContain('once between turns');
    expect(actionRules(overwatch, 'npc').description).not.toContain('1/round');
  });
  it('uses NPC weapon, tech and Stabilize exceptions without player-only benefits', () => {
    expect(rule('npc', 'skirmish')).toContain('one Auxiliary, Main, or Heavy');
    expect(rule('npc', 'barrage')).toContain('up to two');
    expect(rule('npc', 'full-tech')).toContain('two different');
    expect(rule('mech', 'full-tech')).toContain('same option multiple times');
    expect(rule('npc', 'quick-tech')).not.toMatch(/Fragment Signal|SLOWED|Bolster|Scan/);
    expect(rule('npc', 'stabilize')).not.toMatch(/restore all HP|Clear a condition/);
    expect(rule('mech', 'stabilize')).toContain('restore all HP');
    expect(rule('npc', 'ram')).toContain('knock the target back 1 space');
  });
});
