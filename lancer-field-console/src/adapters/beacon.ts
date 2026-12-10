import { initRelay, type Dispatch, type Character, type JSONObject, type Settings } from '@roll20-official/beacon-sdk';
import { decodeDocument } from './storage';
import { diceBreakdown, describeDice, parseExpression, type RollRequest, type RollResult } from '../domain/rolls';
import { renderRollCard } from '../domain/chat';
import { resolveDamageRoll } from '../domain/damage';
import type { SheetDocument } from '../domain/types';

export interface HostEvents {
  load: (document: SheetDocument | null) => void;
  permissions: (editable: boolean, gm: boolean) => void;
  error: (message: string) => void;
}
export async function connectBeacon(events: HostEvents) {
  let characterId = '';
  let owned = false, gm = false;
  let dispatch: Dispatch;
  const seen = new Set<string>();
  function receive(character: Partial<Character>) {
    const a = character.attributes;
    if (!a || !Object.hasOwn(a, 'lancerSheet')) return;
    const revision = String(a.lancerRevision || '');
    if (seen.has(revision)) return;
    try { events.load(decodeDocument(a.lancerSheet)); } catch (e) { events.error(String(e)); }
  }
  function permissions(s: Partial<Settings>) {
    if (s.owned !== undefined) owned = s.owned;
    if (s.gm !== undefined) gm = s.gm;
    events.permissions(owned || gm, gm);
  }
  const resourceProperty = (key: string, pilot = false) => ({
    description: `${pilot ? 'Pilot ' : ''}${key} resource`, tokenBarValue: true,
    get: ({ character }: { character: Character }) => {
      const d = decodeDocument(character.attributes.lancerSheet);
      const a = pilot ? d?.actors.find(a => a.kind === 'pilot') : d?.actors.at(-1);
      const r = a && d?.state[a.id].resources[key];
      return r ? { current: r.current, ...(r.max === undefined ? {} : { max: r.max }) } : { current: 0 };
    },
    set: async ({ character, dispatch: send }: { character: Character; dispatch: Dispatch }, value: string) => {
      if (!(owned || gm)) throw new Error('You do not have permission to edit this character.');
      const d = decodeDocument(character.attributes.lancerSheet);
      const a = pilot ? d?.actors.find(a => a.kind === 'pilot') : d?.actors.at(-1);
      if (!d || !a || !d.state[a.id].resources[key]) return;
      const r = d.state[a.id].resources[key], trimmed = value.trim();
      if (!/^[+-]?\d+$/.test(trimmed)) throw new Error('Token resource must be an integer.');
      const n = Number(trimmed);
      r.current = Math.max(0, /^[+-]/.test(trimmed) ? r.current + n : n);
      await send.update({ character: { id: character.id, attributes: { lancerSheet: JSON.stringify(d), lancerRevision: crypto.randomUUID() } } });
    },
  });
  dispatch = await initRelay({
    handlers: {
      onInit: (e) => { characterId = e.character.id; permissions(e.settings); receive(e.character); if (!e.character.attributes.lancerSheet) events.load(null); },
      onChange: (e) => { if (e.character.id === characterId) receive(e.character); },
      onSettingsChange: e => permissions(e.settings),
      onSharedSettingsChange: () => {},
      onTranslationsRequest: () => ({}),
    }, actions: {}, computed: {
      hp: resourceProperty('hp'), heat: resourceProperty('heat'), structure: resourceProperty('structure'), stress: resourceProperty('stress'), pilot_hp: resourceProperty('hp', true),
    },
  });
  return {
    async save(document: SheetDocument) {
      if (!(owned || gm)) throw new Error('You do not have permission to edit this character.');
      const revision = crypto.randomUUID(); seen.add(revision);
      if (seen.size > 100) seen.delete(seen.values().next().value!);
      // Keep this app's attributes atomic; dispatch.update merges without deleting unrelated attributes.
      const attributes: JSONObject = { lancerSheet: JSON.stringify(document), lancerRevision: revision };
      await dispatch.update({ character: { id: characterId, name: document.callsign || document.name, attributes } });
    },
    async roll(request: RollRequest): Promise<RollResult> {
      if (!(owned || gm)) throw new Error('You do not have permission to roll for this character.');
      parseExpression(request.expression);
      const response = await dispatch.roll({ rolls: { result: request.expression } });
      const result = response?.results?.result;
      const total = result?.results?.result;
      if (!Number.isFinite(total)) throw new Error('Roll20 returned no roll total.');
      if (typeof response.messageId !== 'string' || !response.messageId.trim()) throw new Error('Roll20 returned no roll message ID. No chat card was posted.');
      const dice = diceBreakdown(request.expression, result.results.rolls);
      // Posting under the original roll ID lets Roll20 animate its 3D dice.
      await dispatch.post({ characterId, messageId: response.messageId, content: renderRollCard(request, total, dice), options: request.whisper ? { whisper: 'gm' } : {} });
      return { ...request, total, dice, detail: describeDice(dice), offline: false, outcome: resolveDamageRoll(request.damageContext, dice, total) };
    },
  };
}
