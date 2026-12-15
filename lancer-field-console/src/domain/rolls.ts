import { resolveDamageRoll, type OutcomeContext, type DamageOutcome } from './damage';
import type { Equipment } from './types';
import type { AttackContext, DamageContext } from './critical';
import { reliableResult } from './reliable';
export interface AccuracySource { label: string; value: number }
export interface RollAccuracy { sources: AccuracySource[]; accuracy: number; difficulty: number; net: number }
export interface RollRequest { title: string; expression: string; actor: string; callsign?: string; whisper: boolean; theme?: 'dark' | 'light'; damageContext?: OutcomeContext; accuracyContext?: RollAccuracy; attackContext?: AttackContext; weaponDamage?: DamageContext }
export interface DieFace { value: number; discarded?: boolean }
export interface DiceGroup { label: string; sides: number; faces: DieFace[]; note?: string }
export interface DiceBreakdown { groups: DiceGroup[]; modifiers: number[]; unavailable: boolean }
export interface RollResult extends RollRequest { total: number; detail: string; offline: boolean; dice: DiceBreakdown; outcome?: DamageOutcome; reliableNote?: string }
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

// Sources and the expression are calculated together; negative contributions
// count as Difficulty without hiding positive sources that they cancel.
export function sourcedCheck(bonus: number, sources: AccuracySource[], difficulty: number): { expression: string; accuracyContext: RollAccuracy } {
  if (!Number.isFinite(difficulty) || sources.some(s => !Number.isFinite(s.value))) throw new Error('Roll modifiers must be numbers.');
  const normalized = sources.map(s => ({ label: s.label, value: Math.trunc(s.value) })).filter(s => s.value !== 0);
  const accuracy = normalized.reduce((sum, s) => sum + Math.max(0, s.value), Math.max(0, -Math.trunc(difficulty)));
  const negative = normalized.reduce((sum, s) => sum + Math.max(0, -s.value), Math.max(0, Math.trunc(difficulty)));
  const positive = normalized.filter(s => s.value > 0);
  if (difficulty < 0) positive.push({ label: 'Negative Difficulty control', value: -Math.trunc(difficulty) });
  return { expression: checkExpression(bonus, accuracy, negative), accuracyContext: { sources: positive, accuracy, difficulty: negative, net: accuracy - negative } };
}

export function weaponAccuracySources(item: Equipment): AccuracySource[] {
  const accurate = item.tags.some(t => /^accurate\b/i.test(t)) ? 1 : 0;
  const inaccurate = item.tags.some(t => /^inaccurate\b/i.test(t)) ? 1 : 0;
  return [{ label: 'Accurate', value: accurate }, { label: 'Inaccurate', value: -inaccurate },
    { label: `${item.name} Accuracy`, value: item.accuracy - accurate + inaccurate }].filter(s => s.value !== 0);
}

export function accuracySummary(context: RollAccuracy): string {
  const net = context.net;
  return `${context.accuracy} Accuracy − ${context.difficulty} Difficulty → ${net === 0 ? 'no Accuracy/Difficulty dice' : `${Math.abs(net)} ${net > 0 ? 'Accuracy' : 'Difficulty'} ${Math.abs(net) === 1 ? 'die' : 'dice'}, ${net > 0 ? 'add' : 'subtract'} highest`}`;
}

export function damageExpression(expression: string, critical = false, overkill = false): string {
  return parseExpression(expression).map((t, i) => `${t.sign < 0 ? '-' : i ? '+' : ''}${t.flat !== undefined ? t.flat : `${t.count * (critical ? 2 : 1)}d${t.sides}${overkill || t.reroll ? 'r1' : ''}${critical ? `kh${t.keep || t.count}` : t.keep ? `kh${t.keep}` : ''}`}`).join('');
}

export function resolveRoll(request: RollRequest, rolled: number, dice: DiceBreakdown, offline: boolean): RollResult {
  const damage = reliableResult(rolled, request.attackContext?.reliable, request.weaponDamage?.reliable);
  return { ...request, ...damage, dice, detail: describeDice(dice), offline, outcome: resolveDamageRoll(request.damageContext, dice, rolled) };
}

export function previewRoll(request: RollRequest, random = Math.random): RollResult {
  let total = 0;
  const groups: { sides: number; dice: number; results: number[] }[] = [];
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
    groups.push({ sides: t.sides, dice: t.count, results: dice });
  }
  const dice = diceBreakdown(request.expression, groups);
  return resolveRoll(request, total, dice, true);
}

// Accept only Beacon's documented grouped results. Do not infer missing faces
// from the total, flattened arrays, or undocumented reroll-history payloads.
export function diceBreakdown(expression: string, payload: unknown): DiceBreakdown {
  const terms = parseExpression(expression);
  const diceTerms = terms.filter(t => t.flat === undefined);
  const modifiers = terms.filter(t => t.flat !== undefined).map(t => t.sign * t.flat!);
  if (!diceTerms.length) return { groups: [], modifiers, unavailable: false };
  if (!Array.isArray(payload) || !payload.length || payload.length > 20) return { groups: [], modifiers, unavailable: true };
  const valid = (g: any): g is { sides: number; dice: number; results: number[] } => !!g &&
    Number.isInteger(g.sides) && g.sides >= 2 && g.sides <= 1000 &&
    Number.isInteger(g.dice) && g.dice >= 1 && g.dice <= 100 &&
    Array.isArray(g.results) && g.results.length > 0 && g.results.length <= 10000 &&
    g.results.every((n: unknown) => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= g.sides);
  // Require a complete structural match before assigning signs or keep rules.
  const aligned = payload.length === diceTerms.length && payload.every((g, i) => valid(g) && g.sides === diceTerms[i].sides && g.dice === diceTerms[i].count);
  const groups: DiceGroup[] = [];
  let unavailable = !aligned;
  payload.forEach((g, i) => {
    if (!valid(g)) { unavailable = true; return; }
    const term = aligned ? diceTerms[i] : undefined;
    const complete = !!term && g.results.length === term.count && (!term.reroll || !g.results.includes(1));
    let kept: Set<number> | undefined;
    if (complete && term.keep !== undefined) {
      kept = new Set(g.results.map((value, index) => ({ value, index })).sort((a, b) => b.value - a.value || a.index - b.index).slice(0, term.keep).map(d => d.index));
    }
    const label = term ? `${term.sign < 0 ? '−' : '+'}${term.count}d${term.sides}${term.reroll ? 'r1' : ''}${term.keep !== undefined ? `kh${term.keep}` : ''}` : `Reported ${g.dice}d${g.sides}`;
    groups.push({ label, sides: g.sides, faces: g.results.map((value, index) => ({ value, ...(kept ? { discarded: !kept.has(index) } : {}) })),
      ...(!complete ? { note: 'Reported values; kept and rerolled dice are not identified.' } : term.reroll ? { note: 'Final dice; reroll history unavailable.' } : {}) });
  });
  return { groups, modifiers, unavailable };
}

export function describeDice(dice: DiceBreakdown): string {
  return [...dice.groups.map(g => `${g.label}: ${g.faces.map(f => `${f.value}${f.discarded ? ' (discarded)' : ''}`).join(', ')}${g.note ? ` — ${g.note}` : ''}`),
    ...dice.modifiers.map(n => `Modifier ${n >= 0 ? '+' : '−'}${Math.abs(n)}`),
    ...(dice.unavailable ? ['Individual dice unavailable for some or all of this roll.'] : [])].join(' · ');
}

export function escapeHTML(value: string): string { return value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!)); }
