import definitions from '../data/rules-actions.json';
import type { Actor, RulesBadge } from './types';
import type { CombatAction } from './combat';
import { missingRule } from './tags';

const rules = new Map(definitions.map(rule => [rule.id,
  `${rule.frequency ? `<p><b>Frequency:</b> ${rule.frequency}</p>` : ''}${rule.trigger ? `<p><b>Trigger:</b> ${rule.trigger}</p>` : ''}${rule.detail}`]));
// NPC exceptions summarized from the core book, pp. 280–281. These replace
// player-only mount and tech rules rather than presenting conflicting advice.
const npcRules: Record<string, string> = {
  boost: 'Move up to your Speed as an additional movement.',
  skirmish: 'Attack with one Auxiliary, Main, or Heavy weapon. NPCs do not receive the player mech’s additional Auxiliary attacks from mounts.',
  barrage: 'Attack with up to two Auxiliary, Main, or Heavy weapons, or one Superheavy weapon. The attacks may target the same character or different characters. NPCs do not receive additional Auxiliary attacks from mounts.',
  'quick-tech': 'Choose Lock On, Invade, or a Quick Tech option in this NPC’s profile.<br><b>Lock On:</b> Choose a character within Sensors and line of sight; they gain Lock On.<br><b>Invade:</b> Make a Systems tech attack against E-Defense within Sensors. On a hit, deal 2 heat and inflict Impaired until the end of the target’s next turn.',
  'full-tech': 'Use a Full Tech option, or take two different Quick Tech actions. Unlike player mechs, NPCs must choose different options.',
};

export function actionRules(action: CombatAction, kind: Actor['kind']): RulesBadge {
  const id = `act_${action.id.replaceAll('-', '_')}`;
  let description = rules.get(id);
  if (kind === 'pilot') description = rules.get(`${id}_pilot`) || description;
  if (kind === 'npc') {
    description = npcRules[action.id] || rules.get(`${id}_npc`) || description;
    if (action.id === 'ram') description += '<br>You may also knock the target back 1 space.';
    if (action.id === 'grapple') description += `<br>${rules.get('act_grapple')}`;
  }
  const timing = action.payment === 'reaction' ? 'Reaction' : action.payment === 'free' ? 'Free action' : action.cost === 2 ? 'Full action' : 'Quick action';
  return { id: `${kind}:${action.id}`, label: action.name,
    description: `<p><b>${timing}</b></p>${description || missingRule}` };
}
