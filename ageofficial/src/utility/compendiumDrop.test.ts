import { describe, expect, it } from 'vitest';
import { spellDegree, spellDescription } from './compendiumDrop';

describe('spellDegree', () => {
  it('extracts the bare degree from a full requirement string', () => {
    expect(spellDegree(undefined, 'Lightning Arcana (Master)')).toBe('Master');
    expect(spellDegree('expert', 'Fire Arcana (Master)')).toBe('Expert');
  });
  it('returns an empty string when there is no degree', () => {
    expect(spellDegree(undefined, '')).toBe('');
  });
});

describe('spellDescription', () => {
  it('drops stat rows and inline styles but keeps the paragraphs', () => {
    const html =
      '<table><tbody><tr><td>MP Cost:</td><td>8</td></tr><tr><th>Target Number</th><td>17</td></tr></tbody></table>' +
      '<p style="color: red">Lightning leaps.</p><p>It chains.</p>';
    expect(spellDescription(html)).toBe('<p>Lightning leaps.</p><p>It chains.</p>');
  });
  it('matches labels written with non-breaking spaces and drops the title row', () => {
    const html =
      '<table><tbody><tr><td>Chain Lightning</td><td>&nbsp;</td></tr>' +
      '<tr><td>Spell&nbsp;Type:</td><td>Attack</td></tr><tr><td>MP\u00a0Cost:</td><td>12</td></tr></tbody></table>' +
      '<p>It chains.</p>';
    expect(spellDescription(html, 'Chain Lightning')).toBe('<p>It chains.</p>');
  });
  it('keeps tables that are not spell stats', () => {
    const html = '<table><tr><td>1-2</td><td>Spark</td></tr></table>';
    expect(spellDescription(html)).toBe(html);
  });
});
