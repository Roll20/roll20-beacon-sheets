import { escapeHTML, type RollRequest } from './rolls';

export function renderRollCard(request: RollRequest, total: number): string {
  const theme = request.theme === 'light' ? 'light' : 'dark';
  const identity = request.callsign?.trim() || request.actor;
  const actor = identity === request.actor ? '' : `<span>${escapeHTML(request.actor)}</span>`;
  return `<div class="lancer-roll lancer-roll--${theme}">` +
    `<div class="lancer-roll-actor"><b>${escapeHTML(identity)}</b>${actor}</div>` +
    `<div class="lancer-roll-banner"><h3>${escapeHTML(request.title)}</h3></div>` +
    `<div class="lancer-roll-result"><strong>${total}</strong><span>Total</span></div>` +
    `<div class="lancer-roll-formula">${escapeHTML(request.expression)}</div></div>`;
}
