import { describe, expect, it } from 'vitest';
import { SectionPreferences, type SectionScope } from '../src/components/sectionPreferences';

describe('local section preferences', () => {
  const scope: SectionScope = ['pilot:one', 'mech:one', 'Character'];
  it('persists across instances and isolates source, actor, view and section', () => {
    const values = new Map<string, string>();
    const storage = () => ({ getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); } });
    const preferences = new SectionPreferences(storage);
    expect(preferences.collapsed(scope, 'weapons')).toBe(false);
    preferences.setCollapsed(scope, 'weapons', true);
    const reopened = new SectionPreferences(storage);
    expect(reopened.collapsed(scope, 'weapons')).toBe(true);
    expect(reopened.collapsed(['pilot:two', scope[1], scope[2]], 'weapons')).toBe(false);
    expect(reopened.collapsed([scope[0], 'mech:two', scope[2]], 'weapons')).toBe(false);
    expect(reopened.collapsed([scope[0], scope[1], 'Combat'], 'weapons')).toBe(false);
    expect(reopened.collapsed(scope, 'systems')).toBe(false);
    reopened.setCollapsed(scope, 'weapons', false);
    expect(new SectionPreferences(storage).collapsed(scope, 'weapons')).toBe(false);
  });

  it('defaults to expanded on corrupt data and keeps choices when storage is blocked or full', () => {
    const corrupt = new SectionPreferences(() => ({ getItem: () => '{bad data}', setItem: () => { throw new Error('Quota exceeded'); } }));
    expect(corrupt.collapsed(scope, 'notes')).toBe(false);
    corrupt.setCollapsed(scope, 'notes', true);
    expect(corrupt.collapsed(scope, 'notes')).toBe(true);
    const blocked = new SectionPreferences(() => { throw new Error('Storage denied'); });
    expect(blocked.collapsed(scope, 'notes')).toBe(false);
    blocked.setCollapsed(scope, 'notes', true);
    expect(blocked.collapsed(scope, 'notes')).toBe(true);
    blocked.setCollapsed(scope, 'notes', false);
    expect(blocked.collapsed(scope, 'notes')).toBe(false);
  });
});
