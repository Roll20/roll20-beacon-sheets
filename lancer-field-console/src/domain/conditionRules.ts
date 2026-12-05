import definitions from '../data/rules-conditions.json';
import type { RulesBadge } from './types';

export const conditionOptions = ['Impaired', 'Jammed', 'Slowed', 'Immobilized', 'Stunned', 'Exposed', 'Shredded', 'Prone', 'Hidden', 'Invisible', 'Lock On', 'Danger Zone'];
const normalize = (name: string) => name.toLowerCase().replace(/[\s_-]+/g, '');
const rules = new Map(definitions.flatMap(rule => [rule.id, rule.name].map(name => [normalize(name), rule] as const)));

export function conditionRules(name: string): RulesBadge {
  const rule = rules.get(normalize(name));
  return { id: rule?.id || `custom:${name}`, label: name,
    description: rule ? `<p><b>${rule.type}</b></p>${rule.effects}` : 'No rules description was supplied for this custom condition. Refer to the feature that applied it or ask your GM.' };
}
