import { describe, it, expect } from 'vitest';
import { checkExpression, damageExpression, parseExpression, previewRoll, escapeHTML } from '../src/domain/rolls';
describe('LANCER rolls', () => {
  it('cancels accuracy and difficulty, then keeps only the highest d6', () => {
    expect(checkExpression(3, 3, 1)).toBe('1d20+3+2d6kh1');
    expect(checkExpression(0, 1, 3)).toBe('1d20+0-2d6kh1');
    const values = [.45, 0, .99]; let i = 0;
    const r = previewRoll({ actor: 'Test', title: 'Attack', whisper: false, expression: '1d20+3+2d6kh1' }, () => values[i++]);
    expect(r.total).toBe(19); expect(r.offline).toBe(true);
  });
  it('critical damage doubles dice and keeps the original number, not flat damage', () => {
    expect(damageExpression('2d6+4', true)).toBe('4d6kh2+4');
    expect(damageExpression('6', true)).toBe('6');
  });
  it('supports overkill and deterministic NPC damage', () => {
    expect(damageExpression('1d6+2', false, true)).toBe('1d6r1+2');
    expect(previewRoll({ actor: 'NPC', title: 'Hit', expression: '7', whisper: true }).total).toBe(7);
  });
  it('rejects commands, attribute references, malformed dice and extreme rolls', () => {
    for (const s of ['@{hp}', '/w gm', '1d20;alert(1)', '1d6++2', '10000d6', '1d1', '1d6kh9']) expect(() => parseExpression(s)).toThrow();
    expect(escapeHTML('<img src=x onerror="bad">')).toBe('&lt;img src=x onerror=&quot;bad&quot;&gt;');
  });
});
