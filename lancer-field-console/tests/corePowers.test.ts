import { describe, expect, it } from 'vitest';
import { decodeDocument } from '../src/adapters/storage';
import { pilotExample } from '../src/data/examples';
import { displayedActions } from '../src/domain/actions';
import { equipmentClassification } from '../src/domain/equipment';
import { importCharacter, reimport } from '../src/domain/importer';
import { equipmentUsePools, spentUses } from '../src/domain/uses';
import type { Json, SheetDocument } from '../src/domain/types';

function build(core: Json) {
  const pilot = structuredClone(pilotExample.data);
  pilot.mechs[0].frameData.core_system = core;
  return importCharacter(pilot, [], { mechIndex: 0, loadoutIndex: 0, choices: {} }).document!;
}
const cards = (doc: SheetDocument) => doc.rules.filter(item => item.category === 'core_system');
const paired = {
  name: 'Module', description: 'Flavor only', activation: 'Protocol', frequency: '1/scene',
  active_name: 'Channel', active_effect: 'Hold the <b>channel</b> open.',
  active_actions: [{ name: 'Send', activation: 'Free', detail: 'Send a signal.' }],
  passive_name: 'Receiver', passive_effect: 'Detect transmission.',
};

describe('frame core powers', () => {
  it('splits powers by name and rules, retaining both the activation and separately timed actions', () => {
    const [active, passive] = cards(build(paired));
    expect([active, passive].map(equipmentClassification)).toEqual(['Active Core Power', 'Passive Core Power']);
    expect(active).toMatchObject({ key: 'frame:core', name: paired.active_name, description: paired.active_effect });
    expect(displayedActions(active)).toMatchObject([
      { name: 'Channel', activation: 'Protocol', frequency: '1/scene' },
      { name: 'Send', activation: 'Free Action', frequency: '', description: 'Send a signal.' },
    ]);
    expect(passive).toMatchObject({ name: paired.passive_name, description: paired.passive_effect });
    expect(passive.key).not.toBe(active.key);
    expect(displayedActions(passive)).toEqual([]);
    expect(equipmentUsePools(active)).toHaveLength(1);
    expect(equipmentUsePools(passive)).toEqual([]);
  });

  it('reads action-only powers once, including actions granted by a passive', () => {
    const [active, passive] = cards(build({
      name: 'Array', description: 'Flavor only', active_name: 'Overdrive', passive_name: 'Watch',
      active_actions: [{ name: 'Pulse', activation: 'Quick', detail: 'Emit a pulse.' }],
      passive_actions: [{ name: 'Monitor', activation: 'Reaction', trigger: 'On a signal.', detail: 'Log the event.', frequency: '1/round' }],
    }));
    expect(active.description).toBe('Emit a pulse.');
    expect(displayedActions(active)).toMatchObject([{ name: 'Pulse', activation: 'Quick Action', description: '' }]);
    expect(passive.description).toBe('Log the event.');
    expect(displayedActions(passive)).toMatchObject([{ name: 'Monitor', activation: 'Reaction', trigger: 'On a signal.', description: '' }]);
    expect(equipmentUsePools(passive).map(pool => pool.label)).toEqual(['Monitor · 1/round']);
  });

  it('avoids duplicating matching action text and has no placeholder passive for active-only systems', () => {
    const activeOnly = cards(build({
      name: 'Hull kit', description: 'Flavor only', active_name: 'Shield', activation: 'Quick',
      active_effect: 'Choose an ally. They gain cover.', active_effects: [{ detail: 'Extra metadata.' }],
      active_actions: [{ name: 'Shield', activation: 'Quick', detail: 'They gain cover.' }],
    }));
    expect(activeOnly).toHaveLength(1);
    expect(activeOnly[0].description).toBe('Choose an ally. They gain cover.');
    expect(displayedActions(activeOnly[0])).toMatchObject([{ name: 'Shield', activation: 'Quick Action', description: '' }]);
  });

  it('uses structured effects when singular effects are missing and retains generic legacy core systems', () => {
    const [active, passive] = cards(build({
      name: 'Module', description: 'Flavor only', active_name: 'Jump', passive_name: 'Glide',
      active_effects: [{ detail: 'Go up.' }, { effect: 'Land.' }], passive_effects: [{ detail: 'Hover.' }],
    }));
    expect(active.description).toBe('Go up.<br><br>Land.');
    expect(passive.description).toBe('Hover.');
    expect(cards(build({ name: 'Unsplit', description: 'Single effect.' }))).toMatchObject([{ name: 'Unsplit', description: 'Single effect.' }]);
  });

  it('upgrades old single-card saves once and preserves tracked uses and Core Power on reimport', () => {
    const doc = build(paired);
    const [active, passive] = cards(doc);
    doc.rules = doc.rules.filter(item => item !== passive);
    Object.assign(active, { mount: '', name: paired.name, description: paired.description, actions: [] });
    const pool = equipmentUsePools(active)[0];
    doc.ruleItems = { [active.key]: { loaded: true, uses: 0, destroyed: false, frequencyUses: { [pool.key]: 1 } } };
    doc.state[doc.actors[1].id].resources.corePower.current = 0;
    const restored = decodeDocument(JSON.stringify(doc))!;
    for (const next of [restored, decodeDocument(restored)!, reimport(build(paired), restored)]) {
      const powers = cards(next);
      expect(powers.map(power => power.name)).toEqual(['Channel', 'Receiver']);
      expect(powers[0].description).toBe(paired.active_effect);
      expect(spentUses(next.ruleItems?.[powers[0].key], equipmentUsePools(powers[0])[0])).toBe(1);
      expect(next.state[next.actors[1].id].resources.corePower.current).toBe(0);
    }
  });
});
