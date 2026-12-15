import { describe, expect, it } from 'vitest';
import { decodeDocument } from '../src/adapters/storage';
import { npcExample, pilotExample } from '../src/data/examples';
import { importCharacter, reimport } from '../src/domain/importer';
import { normalizeMeltdown } from '../src/domain/status';

const sheet = (example = pilotExample) => importCharacter(example.data, [], { mechIndex: 0, loadoutIndex: 0, choices: {} }).document!;

describe('actor meltdown state', () => {
  it('round-trips countdowns in shared sheet data and restores backups without carrying over pilot data', () => {
    const doc = sheet(), [pilot, mech] = doc.actors;
    expect(decodeDocument(doc)!.state[mech.id].meltdown).toBeUndefined();
    doc.state[pilot.id].meltdown = { kind: 'irreversible' };
    for (const turns of [6, 3, 0]) {
      doc.state[mech.id].meltdown = { kind: 'preventable', turns };
      const backup = decodeDocument(JSON.stringify(doc))!;
      expect(backup.state[pilot.id].meltdown).toBeUndefined();
      expect(reimport(backup, sheet(), true).state[mech.id].meltdown).toEqual({ kind: 'preventable', turns });
    }
    expect(doc.state[pilot.id].meltdown).toBeDefined();
  });
  it('preserves independent state only on matching source and actor reimports', () => {
    const doc = sheet(), id = doc.actors[1].id;
    doc.state[id].meltdown = { kind: 'irreversible' };
    const next = sheet();
    const tracker = reimport(next, doc).state[id].meltdown;
    expect(tracker).toEqual({ kind: 'irreversible' });
    expect(tracker).not.toBe(doc.state[id].meltdown);
    expect(reimport(next, doc, true).state[id].meltdown).toBeUndefined();
    expect(reimport(next, { ...doc, sourceId: 'other' }).state[id].meltdown).toBeUndefined();
    expect(reimport(next, { ...doc, state: { other: doc.state[id] } }).state[id].meltdown).toBeUndefined();
  });
  it('supports NPC reactors with multiple Stress and ignores incompatible trackers', () => {
    const doc = sheet(npcExample), id = doc.actors[0].id, state = doc.state[id];
    state.meltdown = { kind: 'preventable', turns: 2 };
    expect(decodeDocument(doc)!.state[id].meltdown).toBeUndefined();
    state.resources.stress = { current: 2, max: 3 };
    expect(decodeDocument(doc)!.state[id].meltdown).toEqual(state.meltdown);
    expect(reimport(sheet(npcExample), doc).state[id].meltdown).toBeUndefined();
    delete state.resources.heat.max;
    expect(decodeDocument(doc)!.state[id].meltdown).toBeUndefined();
  });
  it('ignores invalid timers and never retains unrelated fields from backups', () => {
    const doc = sheet(), id = doc.actors[1].id;
    for (const turns of [-1, 7, 2.5, '3', null, NaN, undefined]) {
      Object.assign(doc.state[id], { meltdown: { kind: 'preventable', turns } });
      expect(decodeDocument(doc)!.state[id].meltdown).toBeUndefined();
      expect(reimport(sheet(), doc).state[id].meltdown).toBeUndefined();
    }
    expect(normalizeMeltdown({ kind: 'other', turns: 3 })).toBeUndefined();
    expect(normalizeMeltdown({ kind: 'irreversible', turns: 4 })).toEqual({ kind: 'irreversible' });
    expect(normalizeMeltdown({ kind: 'preventable', turns: 1, roll: 6 })).toEqual({ kind: 'preventable', turns: 1 });
  });
});
