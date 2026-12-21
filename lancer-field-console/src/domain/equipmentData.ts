import { readEquipmentActions } from './actions';
import { rulesBadge, tagReference } from './tags';
import { array, number, text, tierValue, type Equipment, type Json, type RulesBadge } from './types';

// Project a resolved definition into the fields used by the card and roller.
// Use this same path for both profiles so changing mode never layers one over the other.
export function buildEquipment(
  identity: Pick<Equipment, 'key' | 'id' | 'category' | 'mount' | 'source'>,
  d: Json, save: Json, tier = 1,
  resolveTag: (value: unknown) => RulesBadge = value => rulesBadge(tagReference(value), undefined, tier),
): Equipment {
  const tags = array(save.customTags || d.tags).map(t => typeof t === 'string' ? t : `${text(t.name || t.id).replace(/^tg_/, '').replaceAll('_', ' ')}${t.val !== undefined ? ` ${tierValue(t.val, tier)}` : ''}`);
  const tagDetails = array(save.customTags || d.tags).map(resolveTag);
  const limitTag = array(d.tags).find(t => t.id === 'tg_limited');
  const damage = array(d.damage).map(d => ({ type: text(save.customDamageType || d.type), expression: String(tierValue(d.val, tier) ?? '') + (d.bonus ? `+${tierValue(d.bonus, tier)}` : '') }));
  const descriptionParts: string[] = [];
  const append = (label: string, value: any) => {
    if (typeof value === 'string' && value) descriptionParts.push(`${label ? `<b>${label}</b><br>` : ''}${value}`);
    else if (value && typeof value === 'object') {
      const line = text(value.detail || value.effect || value.description || value.terse);
      if (line) descriptionParts.push(`${label ? `<b>${label}</b><br>` : ''}${line}`);
    }
  };
  append('', save.customEffect || d.effect || d.description || d.detail);
  append('Notes', save.note);
  for (const k of ['on_attack', 'on_hit', 'on_crit', 'on_miss']) append(k.replaceAll('_', ' ').toUpperCase(), d[k]);
  const actions = readEquipmentActions(d);
  if (d.modData) {
    append(`Mod: ${text(d.modData.name)}`, d.modData);
    actions.push(...readEquipmentActions(d.modData).map(a => ({ ...a, name: `Mod: ${text(d.modData.name)} / ${a.name}` })));
  }
  return {
    ...identity, name: text(save.flavorName || d.name || identity.id),
    description: descriptionParts.join('<br><br>'), tags, tagDetails, damage, actions,
    range: array(save.customRange || d.range).map(r => `${r.type} ${tierValue(r.val, tier)}`).join(' · '),
    attackBonus: d.attack_bonus !== undefined ? number(tierValue(d.attack_bonus, tier)) : undefined,
    accuracy: number(tierValue(d.accuracy, tier)) + (tags.some(t => /^accurate\b/i.test(t)) ? 1 : 0) - (tags.some(t => /^inaccurate\b/i.test(t)) ? 1 : 0),
    noAttack: Boolean(d.no_attack), limited: number(save.maxUses || save.maxUseOverride || tierValue(limitTag?.val, tier)) || undefined,
    loading: tags.some(t => /^loading\b/i.test(t)), data: d,
  };
}
