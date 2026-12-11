import { beforeEach, describe, it, expect, vi } from 'vitest';
import { pilotExample } from '../src/data/examples';
import { readCharacter, importCharacter } from '../src/domain/importer';
import { sourcedCheck } from '../src/domain/rolls';
import { LocalAttackHistory, damageChoice } from '../src/domain/critical';
const harness = vi.hoisted(() => ({ config: null as any, dispatch: { update: vi.fn(), roll: vi.fn(), post: vi.fn() } }));
vi.mock('@roll20-official/beacon-sdk', () => ({ initRelay: async (config: any) => {
  harness.config = config;
  config.handlers.onInit({ character: { id: 'roll20-id', attributes: {} }, settings: { owned: true, gm: false } });
  return harness.dispatch;
} }));
import { connectBeacon } from '../src/adapters/beacon';
const doc = () => importCharacter(readCharacter(JSON.stringify(pilotExample)), [], { mechIndex: 0, loadoutIndex: 0, choices: {} }).document!;
describe('Beacon boundary (mock host, not live Roll20)', () => {
  beforeEach(() => vi.clearAllMocks());
  it.each([false, true])('posts linked critical attacks and damage once without sharing selector state (whisper %s)', async whisper => {
    const adapter = await connectBeacon({ load: vi.fn(), permissions: vi.fn(), error: vi.fn() });
    const store = new LocalAttackHistory(), item = doc().actors[1].equipment.find(i => i.data.type === 'Rifle')!;
    store.reset('action'); const ticket = store.begin('mech', item);
    harness.dispatch.roll.mockResolvedValueOnce({ messageId: 'crit-attack', results: { result: { results: { result: 20, rolls: [{ sides: 20, dice: 1, results: [20] }] } } } });
    const result = await adapter.roll({ actor: 'Mech', title: 'Rifle', expression: '1d20', whisper, attackContext: ticket.context });
    store.complete(ticket, result.total);
    expect(harness.dispatch.post.mock.lastCall![0].content).toContain('Critical if hit');
    expect(harness.dispatch.post.mock.lastCall![0].messageId).toBe('crit-attack');
    harness.dispatch.roll.mockResolvedValueOnce({ messageId: 'crit-damage', results: { result: { results: { result: 5, rolls: [{ sides: 6, dice: 2, results: [2, 5] }] } } } });
    await adapter.roll({ actor: 'Mech', title: 'Rifle damage', expression: '2d6kh1', whisper, weaponDamage: damageChoice(store.get('mech', item.key)) });
    const post = harness.dispatch.post.mock.lastCall![0];
    expect(post.content).toContain('Critical damage · automatic · Attack 1: 20');
    expect(post.messageId).toBe('crit-damage'); expect(post.options).toEqual(whisper ? { whisper: 'gm' } : {});
    expect(harness.dispatch.roll).toHaveBeenCalledTimes(2); expect(harness.dispatch.post).toHaveBeenCalledTimes(2);
    expect(harness.dispatch.update).not.toHaveBeenCalled();
  });
  it.each([false, true])('posts Accuracy sources under the original roll ID (whisper %s)', async whisper => {
    const adapter = await connectBeacon({ load: vi.fn(), permissions: vi.fn(), error: vi.fn() });
    harness.dispatch.roll.mockResolvedValue({ messageId: 'aim-roll', results: { result: { results: { result: 15, rolls: [{ sides: 20, dice: 1, results: [10] }, { sides: 6, dice: 1, results: [5] }] } } } });
    const prepared = sourcedCheck(0, [{ label: 'Steady Aim', value: 1 }], 0);
    const result = await adapter.roll({ actor: 'Mech', title: 'Rifle', whisper, ...prepared });
    expect(harness.dispatch.roll).toHaveBeenCalledExactlyOnceWith({ rolls: { result: '1d20+0+1d6kh1' } });
    expect(harness.dispatch.post).toHaveBeenCalledTimes(1);
    const post = harness.dispatch.post.mock.lastCall![0];
    expect(post.messageId).toBe('aim-roll');
    expect(post.options).toEqual(whisper ? { whisper: 'gm' } : {});
    expect(post.content).toContain('Steady Aim +1');
    expect(post.content).toContain('d6: 5');
    expect(result.accuracyContext).toEqual(prepared.accuracyContext);
    expect(harness.dispatch.update).not.toHaveBeenCalled();
  });
  it('persists one atomic attribute without replacing unrelated host data and ignores its echo', async () => {
    const events = { load: vi.fn(), permissions: vi.fn(), error: vi.fn() }; const adapter = await connectBeacon(events);
    await adapter.save(doc());
    const payload = harness.dispatch.update.mock.lastCall![0];
    expect(payload.character.id).toBe('roll20-id'); expect(JSON.parse(payload.character.attributes.lancerSheet).callsign).toBe('KESTREL');
    harness.config.handlers.onChange({ character: payload.character });
    expect(events.load).toHaveBeenCalledTimes(1);
    harness.config.handlers.onChange({ character: { id: 'roll20-id', attributes: { ...payload.character.attributes, lancerRevision: 'another-browser' } } });
    expect(events.load).toHaveBeenCalledTimes(2);
  });
  it('honors read-only permission changes', async () => {
    const adapter = await connectBeacon({ load: vi.fn(), permissions: vi.fn(), error: vi.fn() });
    harness.config.handlers.onSettingsChange({ settings: { owned: false } });
    await expect(adapter.save(doc())).rejects.toThrow(/permission/);
    await expect(adapter.roll({ actor: 'x', title: 'x', expression: '1d20', whisper: false })).rejects.toThrow(/permission/);
  });
  it('sends dice through Beacon, escapes chat text, and whispers GM when requested', async () => {
    const adapter = await connectBeacon({ load: vi.fn(), permissions: vi.fn(), error: vi.fn() });
    harness.dispatch.roll.mockResolvedValue({ messageId: 'original-roll-id', results: { result: { expression: '1d20+3', rollName: 'result', results: { result: 17, rolls: [{ sides: 20, dice: 1, results: [14] }] } } } });
    const result = await adapter.roll({ actor: '<actor>', callsign: '<callsign>', title: '<script>bad</script>', expression: '1d20+3', whisper: true });
    expect(harness.dispatch.roll).toHaveBeenLastCalledWith({ rolls: { result: '1d20+3' } });
    const post = harness.dispatch.post.mock.lastCall![0]; expect(post.options.whisper).toBe('gm'); expect(post.content).not.toContain('<script>');
    expect(post.messageId).toBe('original-roll-id');
    expect(harness.dispatch.roll).toHaveBeenCalledTimes(1);
    expect(harness.dispatch.post).toHaveBeenCalledTimes(1);
    expect(post.content).toContain('&lt;actor&gt;');
    expect(post.content).toContain('<b>&lt;callsign&gt;</b>');
    expect(post.content).toContain('lancer-roll-banner');
    expect(post.content).toContain('&lt;script&gt;bad&lt;/script&gt;');
    expect(post.content).toContain('<strong>17</strong>');
    expect(post.content).toContain('<div class="lancer-roll-formula">1d20+3</div>');
    expect(post.content).toContain('lancer-roll--dark');
    expect(post.content).not.toMatch(/"sides"|"results"/);
    expect(post.content).toContain('aria-label="d20: 14"');
    expect(post.content).toContain('Modifier +3');
    expect(result.detail).toBe('+1d20: 14 · Modifier +3');
    expect(result.offline).toBe(false); expect(result.total).toBe(17);
    await adapter.roll({ actor: 'Pilot', title: 'Check', expression: '1d20+3', whisper: false, theme: 'light' });
    expect(harness.dispatch.post.mock.lastCall![0].content).toContain('lancer-roll--light');
    expect(harness.dispatch.post.mock.lastCall![0].content).toContain('<div class="lancer-roll-actor"><b>Pilot</b></div>');
    expect(harness.dispatch.post.mock.lastCall![0].options).toEqual({});
    expect(harness.dispatch.post.mock.lastCall![0].messageId).toBe('original-roll-id');
  });
  it('preserves the host total when dice metadata is missing or disagrees', async () => {
    const adapter = await connectBeacon({ load: vi.fn(), permissions: vi.fn(), error: vi.fn() });
    harness.dispatch.roll.mockResolvedValue({ messageId: 'host-roll', results: { result: { results: { result: 18, rolls: [{ sides: 20, dice: 1, results: [14] }] } } } });
    const request = { actor: 'Pilot', title: 'Check', expression: '1d20+3', whisper: false };
    expect((await adapter.roll(request)).total).toBe(18);
    expect(harness.dispatch.post.mock.lastCall![0].content).toContain('<strong>18</strong>');
    harness.dispatch.roll.mockResolvedValue({ messageId: 'missing-faces', results: { result: { results: { result: 17 } } } });
    expect((await adapter.roll(request)).detail).toContain('Individual dice unavailable');
    expect(harness.dispatch.post.mock.lastCall![0].content).toContain('<strong>17</strong>');
  });
  it('posts one interpreted Structure result under the original 3D dice ID without changing resources', async () => {
    const adapter = await connectBeacon({ load: vi.fn(), permissions: vi.fn(), error: vi.fn() });
    harness.dispatch.roll.mockResolvedValue({ messageId: 'structure-dice', results: { result: { results: { result: 2, rolls: [{ sides: 6, dice: 2, results: [1, 1] }] } } } });
    const damageContext = { kind: 'structure' as const, remaining: 2, maximum: 4, dice: 2 };
    const result = await adapter.roll({ actor: 'Mech', title: 'Structure Damage', expression: '2d6', whisper: true, damageContext });
    expect(result.total).toBe(2); expect(result.outcome?.title).toBe('Crushing Hit');
    expect(harness.dispatch.roll).toHaveBeenCalledTimes(1);
    expect(harness.dispatch.roll).toHaveBeenCalledWith({ rolls: { result: '2d6' } });
    expect(harness.dispatch.post).toHaveBeenCalledTimes(1);
    const post = harness.dispatch.post.mock.lastCall![0];
    expect(post.messageId).toBe('structure-dice'); expect(post.options).toEqual({ whisper: 'gm' });
    expect(post.content).toContain('Crushing Hit'); expect(post.content).toContain('Lowest die');
    expect(harness.dispatch.update).not.toHaveBeenCalled();
  });
  it('does not guess or reroll Structure results when the host omits dice faces', async () => {
    const adapter = await connectBeacon({ load: vi.fn(), permissions: vi.fn(), error: vi.fn() });
    harness.dispatch.roll.mockResolvedValue({ messageId: 'missing-structure', results: { result: { results: { result: 2 } } } });
    const result = await adapter.roll({ actor: 'Mech', title: 'Structure Damage', expression: '2d6', whisper: false, damageContext: { kind: 'structure', remaining: 2, maximum: 4, dice: 2 } });
    expect(result.outcome?.title).toBe('Outcome unavailable');
    expect(harness.dispatch.post.mock.lastCall![0].content).not.toContain('Crushing Hit');
    expect(harness.dispatch.roll).toHaveBeenCalledTimes(1);
    expect(harness.dispatch.post).toHaveBeenCalledTimes(1);
    expect(harness.dispatch.update).not.toHaveBeenCalled();
  });
  it('does not post or reroll on invalid totals or message IDs', async () => {
    const adapter = await connectBeacon({ load: vi.fn(), permissions: vi.fn(), error: vi.fn() });
    for (const response of [null, { messageId: 'id', results: { result: { results: { result: Infinity } } } }, { results: { result: { results: { result: 14 } } } }, { messageId: ' ', results: { result: { results: { result: 14 } } } }]) {
      harness.dispatch.roll.mockClear(); harness.dispatch.post.mockClear();
      harness.dispatch.roll.mockResolvedValue(response);
      await expect(adapter.roll({ actor: 'Pilot', title: 'Check', expression: '1d20', whisper: false })).rejects.toThrow(/Roll20 returned/);
      expect(harness.dispatch.roll).toHaveBeenCalledTimes(1);
      expect(harness.dispatch.post).not.toHaveBeenCalled();
    }
  });
  it('does not reroll if posting the linked chat card fails', async () => {
    const adapter = await connectBeacon({ load: vi.fn(), permissions: vi.fn(), error: vi.fn() });
    harness.dispatch.roll.mockResolvedValue({ messageId: 'id', results: { result: { results: { result: 7 } } } });
    harness.dispatch.post.mockRejectedValueOnce(new Error('Post failed'));
    await expect(adapter.roll({ actor: 'NPC', title: 'Damage', expression: '7', whisper: true })).rejects.toThrow('Post failed');
    expect(harness.dispatch.roll).toHaveBeenCalledTimes(1);
    expect(harness.dispatch.post).toHaveBeenCalledTimes(1);
  });
  it('maps token HP to the selected mech and pilot_hp to the pilot', async () => {
    await connectBeacon({ load: vi.fn(), permissions: vi.fn(), error: vi.fn() });
    const character = { id: 'roll20-id', attributes: { lancerSheet: JSON.stringify(doc()) } };
    expect(harness.config.computed.hp.get({ character })).toEqual({ current: 14, max: 14 });
    expect(harness.config.computed.pilot_hp.get({ character })).toEqual({ current: 6, max: 6 });
    await harness.config.computed.hp.set({ character, dispatch: harness.dispatch }, '-3');
    const updated = JSON.parse(harness.dispatch.update.mock.lastCall![0].character.attributes.lancerSheet);
    expect(updated.state['example-mech-wayfarer'].resources.hp.current).toBe(11);
  });
});
