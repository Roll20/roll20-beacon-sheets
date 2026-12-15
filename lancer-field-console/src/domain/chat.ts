import { accuracySummary, diceBreakdown, escapeHTML, resolveRoll, type DiceBreakdown, type RollRequest, type RollResult } from './rolls';
import { damageContextLabel } from './damage';
import { damageSummary, isCriticalAttack } from './critical';

export function renderRollCard(request: RollRequest, total: number, dice: DiceBreakdown = diceBreakdown(request.expression, undefined)): string {
  return renderRollResult(resolveRoll(request, total, dice, false));
}

export function renderRollResult(request: RollResult): string {
  const { dice, outcome, total, reliableNote } = request;
  const theme = request.theme === 'light' ? 'light' : 'dark';
  const identity = request.callsign?.trim() || request.actor;
  const actor = identity === request.actor ? '' : `<span>${escapeHTML(request.actor)}</span>`;
  const groups = dice.groups.map(g => `<div class="lancer-dice-group"><span class="lancer-dice-label">${escapeHTML(g.label)}</span><div class="lancer-dice-faces">` +
    g.faces.map(f => `<span class="lancer-die${f.discarded ? ' lancer-die--discarded' : ''}${outcome?.lowest === f.value ? ' lancer-die--lowest' : ''}" aria-label="${escapeHTML(`d${g.sides}: ${f.value}${f.discarded ? ', discarded' : ''}${outcome?.lowest === f.value ? ', lowest' : ''}`)}"><span class="lancer-die-value">${escapeHTML(String(f.value))}</span>${f.discarded ? '<small>discarded</small>' : outcome?.lowest === f.value ? '<small>lowest</small>' : ''}</span>`).join('') +
    `</div>${g.note ? `<span class="lancer-dice-note">${escapeHTML(g.note)}</span>` : ''}</div>`).join('');
  const modifiers = dice.modifiers.map(n => `<span class="lancer-dice-modifier">Modifier ${n >= 0 ? '+' : '−'}${escapeHTML(String(Math.abs(n)))}</span>`).join('');
  const breakdown = `<div class="lancer-roll-dice" role="group" aria-label="Dice breakdown">${groups}${modifiers}${dice.unavailable ? '<span class="lancer-dice-note">Individual dice unavailable for some or all of this roll.</span>' : ''}</div>`;
  const accuracy = request.accuracyContext;
  const sources = accuracy?.sources.length ? `<div class="lancer-roll-accuracy"><p><b>Accuracy:</b> ${accuracy.sources.map(s => `${escapeHTML(s.label)} +${escapeHTML(String(s.value))}`).join(' · ')}</p><p><b>After Difficulty:</b> ${escapeHTML(accuracySummary(accuracy))}</p></div>` : '';
  const critical = isCriticalAttack(request.attackContext, total) ? '<div class="lancer-roll-critical">Critical if hit</div>' : '';
  const damage = request.weaponDamage ? `<div class="lancer-roll-damage-context">${escapeHTML(damageSummary(request.weaponDamage))}</div>` : '';
  return `<div class="lancer-roll lancer-roll--${theme}">` +
    `<div class="lancer-roll-actor"><b>${escapeHTML(identity)}</b>${actor}</div>` +
    `<div class="lancer-roll-banner"><h3>${escapeHTML(request.title)}</h3></div>` +
    `<div class="lancer-roll-result"><strong>${outcome ? outcome.value ?? '—' : total}</strong><span>${escapeHTML(outcome?.label || (request.weaponDamage?.reliable ? 'Damage' : 'Total'))}</span></div>` + critical + breakdown +
    (reliableNote ? `<div class="lancer-roll-damage-context">${escapeHTML(reliableNote)}</div>` : '') + sources + damage +
    (outcome ? `<div class="lancer-damage-outcome"><b>${escapeHTML(outcome.title)}</b><p>${escapeHTML(outcome.description)}</p><small>${escapeHTML(damageContextLabel(request.damageContext!))} · Apply changes manually.</small></div>` : '') +
    `<div class="lancer-roll-formula">${escapeHTML(request.expression)}</div></div>`;
}
