import { describe, expect, it } from 'vitest';
import { conditionOptions, conditionRules } from '../src/domain/conditionRules';

describe('condition rules', () => {
  it('provides rules for every existing condition option', () => {
    for (const name of conditionOptions) {
      expect(conditionRules(name).label).toBe(name);
      expect(conditionRules(name).description).not.toContain('No rules description');
    }
  });
  it('recognizes imported status IDs and standard names without changing their labels', () => {
    for (const [id, name] of [['slow', 'Slowed'], ['lockon', 'Lock On'], ['dangerzone', 'Danger Zone'], ['shut-down', 'Shut Down'], ['downandout', 'Down and Out']]) {
      expect(conditionRules(id).description).toBe(conditionRules(name).description);
      expect(conditionRules(id).label).toBe(id);
    }
    expect(conditionRules(' LOCK_ON ').description).toBe(conditionRules('Lock On').description);
  });
  it('does not invent rules or interpolate custom names into HTML', () => {
    expect(conditionRules('<img src=x onerror=alert(1)>').description).toContain('custom condition');
    expect(conditionRules('<img src=x onerror=alert(1)>').description).not.toContain('<img');
  });
});
