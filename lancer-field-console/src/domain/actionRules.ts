import definitions from '../data/rules-actions.json';
import type { Actor, RulesBadge } from './types';
import type { CombatAction } from './combat';
import { missingRule } from './tags';

const rules = new Map(definitions.map(rule => [rule.id,
  `${rule.frequency ? `<p><b>Frequency:</b> ${rule.frequency}</p>` : ''}${rule.trigger ? `<p><b>Trigger:</b> ${rule.trigger}</p>` : ''}${rule.detail}`]));

// Core book pp. 69–70 and 280. These also describe each half of Full Tech.
export function techDescription(option: string, kind: Actor['kind']): string {
  switch (option) {
    case 'Lock On':
      return 'Apply Lock On to a character within Sensors and line of sight. An attacker can consume it for +1 Accuracy on one attack against that character.';
    case 'Scan':
      return 'Scan a character or object within Sensors and line of sight. Ask the GM for a full readout (weapons, systems and stats including HP), one hidden fact, or public information. Results are current at the time of the scan.';
    case 'Bolster':
      return 'Bolster a character within Sensors. They gain +2 Accuracy on their next skill check or save by the end of their next turn. Multiple Bolsters do not stack.';
    case 'Invade':
      return kind === 'npc'
        ? 'Invade a character within Sensors. Roll Systems against E-Defense. On a hit, deal 2 Heat and inflict Impaired until the end of their next turn.'
        : 'Invade a character within Sensors and line of sight. Roll Tech Attack against E-Defense. On a hit, deal 2 Heat and choose an invasion. Fragment Signal inflicts Impaired and Slowed until the end of their next turn. A willing ally can be invaded automatically without an attack or Heat.';
    default:
      return '';
  }
}

// NPC exceptions summarized from the core book, pp. 280–281. These replace
// player-only mount and tech rules rather than presenting conflicting advice.
const npcRules: Record<string, string> = {
  boost: 'Move up to your Speed as an additional movement.',
  skirmish: 'Attack with one Auxiliary, Main, or Heavy weapon. NPCs do not receive the player mech’s additional Auxiliary attacks from mounts.',
  barrage: 'Attack with up to two Auxiliary, Main, or Heavy weapons, or one Superheavy weapon. The attacks may target the same character or different characters. NPCs do not receive additional Auxiliary attacks from mounts.',
  'quick-tech': `Choose Lock On, Invade, or a Quick Tech option in this NPC’s profile.<br>${techDescription('Lock On', 'npc')}<br>${techDescription('Invade', 'npc')}`,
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
