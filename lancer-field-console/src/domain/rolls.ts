export interface RollRequest { title: string; expression: string; actor: string; callsign?: string; whisper: boolean; theme?: 'dark' | 'light' }
export interface RollResult extends RollRequest { total: number; detail: string; offline: boolean }
interface Term { sign: number; count: number; sides: number; keep?: number; reroll: boolean; flat?: number }

export function parseExpression(input: string): Term[] {
  const expression = input.toLowerCase().replace(/\s/g, '');
  if (!expression || expression.length > 200 || !/^[\dd+\-khr]+$/.test(expression)) throw new Error('Unsupported roll expression. Use dice and flat modifiers, e.g. 2d6+3.');
  const pieces = expression.match(/[+-]?[^+-]+/g) || [];
  if (pieces.join('') !== expression || pieces.length > 20) throw new Error('Invalid roll expression.');
  return pieces.map(piece => {
    const sign = piece.startsWith('-') ? -1 : 1;
    const term = piece.replace(/^[+-]/, '');
    if (/^\d+$/.test(term)) { const flat = Number(term); if (flat > 100000) throw new Error('Modifier is too large.'); return { sign, count: 0, sides: 0, reroll: false, flat }; }
    const m = term.match(/^(\d*)d(\d+)(r1)?(?:kh(\d+))?$/);
    if (!m) throw new Error(`Unsupported dice term: ${piece}`);
    const count = Number(m[1] || 1), sides = Number(m[2]), keep = m[4] ? Number(m[4]) : undefined;
    if (count < 1 || count > 100 || sides < 2 || sides > 1000 || (keep !== undefined && (keep < 1 || keep > count))) throw new Error('Dice count, sides, or keep count is out of range.');
    return { sign, count, sides, keep, reroll: Boolean(m[3]) };
  });
}

export function checkExpression(bonus: number, accuracy: number, difficulty: number): string {
  if (![bonus, accuracy, difficulty].every(Number.isFinite)) throw new Error('Roll modifiers must be numbers.');
  const net = Math.trunc(accuracy) - Math.trunc(difficulty);
  if (Math.abs(net) > 20) throw new Error('Accuracy/difficulty must be between 0 and 20.');
  return `1d20${bonus >= 0 ? '+' : ''}${Math.trunc(bonus)}${net ? `${net > 0 ? '+' : '-'}${Math.abs(net)}d6kh1` : ''}`;
}

export function damageExpression(expression: string, critical = false, overkill = false): string {
  return parseExpression(expression).map((t, i) => `${t.sign < 0 ? '-' : i ? '+' : ''}${t.flat !== undefined ? t.flat : `${t.count * (critical ? 2 : 1)}d${t.sides}${overkill || t.reroll ? 'r1' : ''}${critical ? `kh${t.keep || t.count}` : t.keep ? `kh${t.keep}` : ''}`}`).join('');
}

export function previewRoll(request: RollRequest, random = Math.random): RollResult {
  let total = 0;
  const details: string[] = [];
  for (const t of parseExpression(request.expression)) {
    if (t.flat !== undefined) { total += t.sign * t.flat; continue; }
    const dice: number[] = [];
    for (let i = 0; i < t.count; i++) {
      let v = 1, attempts = 0;
      do { v = Math.floor(random() * t.sides) + 1; attempts++; } while (t.reroll && v === 1 && attempts < 100);
      if (t.reroll && v === 1) throw new Error('Preview reroll limit reached.');
      dice.push(v);
    }
    const kept = [...dice].sort((a, b) => b - a).slice(0, t.keep || t.count);
    total += t.sign * kept.reduce((a, b) => a + b, 0);
    details.push(`[${dice.join(', ')}]${t.keep ? ` keep ${kept.join(', ')}` : ''}`);
  }
  return { ...request, total, detail: details.join(' · '), offline: true };
}

export function escapeHTML(value: string): string { return value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!)); }
