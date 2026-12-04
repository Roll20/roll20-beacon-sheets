import { diceBreakdown, escapeHTML, type DiceBreakdown, type RollRequest } from './rolls';

export function renderRollCard(request: RollRequest, total: number, dice: DiceBreakdown = diceBreakdown(request.expression, undefined)): string {
  const theme = request.theme === 'light' ? 'light' : 'dark';
  const identity = request.callsign?.trim() || request.actor;
  const actor = identity === request.actor ? '' : `<span>${escapeHTML(request.actor)}</span>`;
  const groups = dice.groups.map(g => `<div class="lancer-dice-group"><span class="lancer-dice-label">${escapeHTML(g.label)}</span><div class="lancer-dice-faces">` +
    g.faces.map(f => `<span class="lancer-die${f.discarded ? ' lancer-die--discarded' : ''}" aria-label="${escapeHTML(`d${g.sides}: ${f.value}${f.discarded ? ', discarded' : ''}`)}"><span class="lancer-die-value">${escapeHTML(String(f.value))}</span>${f.discarded ? '<small>discarded</small>' : ''}</span>`).join('') +
    `</div>${g.note ? `<span class="lancer-dice-note">${escapeHTML(g.note)}</span>` : ''}</div>`).join('');
  const modifiers = dice.modifiers.map(n => `<span class="lancer-dice-modifier">Modifier ${n >= 0 ? '+' : '−'}${escapeHTML(String(Math.abs(n)))}</span>`).join('');
  const breakdown = `<div class="lancer-roll-dice" role="group" aria-label="Dice breakdown">${groups}${modifiers}${dice.unavailable ? '<span class="lancer-dice-note">Individual dice unavailable for some or all of this roll.</span>' : ''}</div>`;
  return `<div class="lancer-roll lancer-roll--${theme}">` +
    `<div class="lancer-roll-actor"><b>${escapeHTML(identity)}</b>${actor}</div>` +
    `<div class="lancer-roll-banner"><h3>${escapeHTML(request.title)}</h3></div>` +
    `<div class="lancer-roll-result"><strong>${total}</strong><span>Total</span></div>` + breakdown +
    `<div class="lancer-roll-formula">${escapeHTML(request.expression)}</div></div>`;
}
