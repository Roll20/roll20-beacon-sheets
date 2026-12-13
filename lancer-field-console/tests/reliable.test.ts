import { describe, expect, it } from 'vitest';
import { npcExample, pilotExample } from '../src/data/examples';
import { importCharacter, readCharacter } from '../src/domain/importer';
import { damageChoice, emptyAttackHistory, LocalAttackHistory } from '../src/domain/critical';
import { weaponReliable } from '../src/domain/reliable';
import { damageExpression, previewRoll } from '../src/domain/rolls';
import { renderRollCard } from '../src/domain/chat';
import type { Equipment, Json } from '../src/domain/types';

const actors = (raw: Json) => importCharacter(raw, [], { mechIndex: 0, loadoutIndex: 0, choices: {} }).document!.actors;
const rifle = () => actors(readCharacter(JSON.stringify(pilotExample)))[1].equipment.find(i => i.data.type === 'Rifle')!;
const base = { title: 'Rifle', actor: 'Mech', whisper: false };
function damage(item: Equipment, expression: string, faces: number[], critical = false, overkill = false) {
  const weaponDamage = damageChoice({ ...emptyAttackHistory(), mode: critical ? 'critical' : 'normal' }, item);
  return previewRoll({ ...base, expression: damageExpression(expression, critical, overkill), weaponDamage }, () => (faces.shift()! - 0.5) / 6);
}

describe('Reliable damage', () => {
  it('keeps actual dice and only raises damage below the minimum', () => {
    const item = rifle();
    for (const face of [1, 2, 6]) {
      const result = damage(item, '1d6', [face]);
      expect(result.total).toBe(Math.max(face, 2));
      expect(result.dice.groups[0].faces).toEqual([{ value: face }]);
      expect(result.reliableNote).toBe(face === 1 ? 'Reliable 2 · Increased damage from 1 to 2.' : undefined);
    }
    expect(damage(item, '1', []).total).toBe(2);
    expect(damage(item, '1d6+4', [1]).total).toBe(5);
    expect(damage(item, '1d6-2', [3]).total).toBe(2);
  });
  it('applies the minimum once after critical dice and Overkill rerolls', () => {
    const item = rifle();
    const result = damage(item, '1d6', [1, 1], true);
    expect(result.total).toBe(2);
    expect(result.expression).toBe('2d6kh1');
    expect(result.dice.groups[0].faces[1]).toEqual({ value: 1, discarded: true });
    expect(damage(item, '1d6', [1, 4, 5], true, true).total).toBe(5);
    expect(damage(item, '1d6-1', [1, 2], false, true).total).toBe(2);
  });
  it('reminds on attacks without changing the attack result and escapes imported damage types', () => {
    const item = rifle();
    item.damage[0].type = '<Kinetic>';
    const attackContext = new LocalAttackHistory().begin('mech', item).context;
    const request = { ...base, expression: '1d20', attackContext };
    expect(previewRoll(request, () => 0)).toMatchObject({ total: 1, reliableNote: 'Reliable 2 · Deals 2 <Kinetic> damage on a miss.' });
    expect(renderRollCard(request, 1)).toContain('Deals 2 &lt;Kinetic&gt; damage on a miss.');
    expect(renderRollCard({ ...base, expression: '1d6', weaponDamage: damageChoice(emptyAttackHistory(), item) }, 1)).toContain('Increased damage from 1 to 2');
  });
  it('uses pilot tags, NPC tier, custom replacements and legacy labels', () => {
    const pilot = readCharacter(JSON.stringify(pilotExample));
    pilot.loadouts[0].weapons[0].data.tags = [{ id: 'tg_reliable', val: 3 }];
    expect(damage(actors(pilot)[0].equipment[0], '1', []).total).toBe(3);
    const npc = readCharacter(JSON.stringify(npcExample));
    npc.tier = 2;
    npc.features[0].data.tags = [{ id: 'tg_reliable', val: [2, 4, 6] }];
    expect(damage(actors(npc)[0].equipment[0], '1', []).total).toBe(4);
    npc.features[0].customTags = ['Reliable 3'];
    const item = actors(npc)[0].equipment[0];
    expect(weaponReliable(item)?.minimum).toBe(3);
    delete item.tagDetails;
    expect(weaponReliable(item)?.minimum).toBe(3);
    item.tags = ['Highly reliable 7', 'Unreliable 2', 'Reliable 0', 'Reliable 2.5', 'Reliable -1'];
    expect(weaponReliable(item)).toBeUndefined();
    expect(damage(item, '1', []).total).toBe(1);
  });
  it('leaves separate damage components for manual resolution', () => {
    const item = rifle();
    item.damage.push({ type: 'Energy', expression: '1' });
    const result = damage(item, '1d6', [1]);
    expect(result.total).toBe(1);
    expect(result.reliableNote).toContain('once to combined damage');
  });
});
