import glossary from '../data/rules-tags.json';
import { record, text, tierValue, type Equipment, type Json, type RulesBadge } from './types';

const definitions = new Map(glossary.map(tag => [tag.id, tag]));
const normalize = (s: string) => s.toLowerCase().replace(/^tg_/, '').replaceAll('_', ' ').replace(/\s+/g, ' ').trim();
const aliases = glossary.flatMap(tag => [...new Set([normalize(tag.id), normalize(tag.name.replace('{VAL}', ''))])].map(alias => ({ alias, id: tag.id }))).sort((a, b) => b.alias.length - a.alias.length);
const escapeHTML = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
export const missingRule = 'No rules description was supplied for this badge. Consult its source content.';

export function tagReference(value: unknown): Json {
  if (typeof value !== 'string') return record(value);
  if (definitions.has(value)) return { id: value };
  const label = normalize(value);
  for (const { alias, id } of aliases) {
    if (label === alias) return { id };
    if (label.startsWith(`${alias} `)) {
      const val = label.slice(alias.length + 1);
      if (/^-?\d+(?:\.\d+)?\+?$/.test(val)) return { id, val };
    }
  }
  return { id: value, name: value };
}

export function rulesBadge(reference: Json, definition?: Json, tier = 1): RulesBadge {
  const id = text(reference.id);
  const builtin = definitions.get(id);
  const rule = definition || builtin || {};
  const name = text(rule.name || reference.name || id).replace(/^tg_/, '').replaceAll('_', ' ');
  const suppliedValue = text(tierValue(reference.val, tier));
  // COMP/CON defaults built-in parameterized tags (e.g. Accurate) to 1.
  const value = suppliedValue || (builtin && name.includes('{VAL}') ? '1' : 'X');
  return { id,
    label: name.includes('{VAL}') ? name.replaceAll('{VAL}', value) : `${name}${suppliedValue ? ` ${suppliedValue}` : ''}`,
    description: text(rule.description).replaceAll('{VAL}', escapeHTML(value)) || missingRule };
}

export function displayedTags(item: Equipment): RulesBadge[] {
  if (Array.isArray(item.tagDetails)) return item.tagDetails;
  // Old saves may have custom tags that differ from item.data.tags. Resolve only
  // the actual displayed label, and never guess a rule from a similar raw tag.
  return item.tags.map(label => ({ ...rulesBadge(tagReference(label)), label }));
}

export function actionBadge(label: string): RulesBadge {
  return { ...rulesBadge(tagReference(label)), label };
}
