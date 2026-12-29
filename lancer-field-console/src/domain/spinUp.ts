import { buildEquipment } from './equipmentData';
import { array, record, text, type Actor, type Equipment, type EquipmentAction, type Json } from './types';
import type { CombatTracker } from './combat';

// Match the profile pair, never a talent such as Ace's Spin Up Thrusters.
export function spinProfiles(profiles: Json[]) {
  const spinning = profiles.findIndex(p => /^spin[ -]?up(?: mode)?$/i.test(text(p?.name).trim()));
  if (spinning < 0) return;
  let standard = profiles.findIndex(p => /^(standard|normal|default)( mode)?$/i.test(text(p?.name).trim()));
  if (standard < 0 && profiles.length === 2 && profiles[1 - spinning]?.name) standard = 1 - spinning;
  if (standard >= 0) return { standard, spinning };
}

// Older saves retained the profile array but flattened the selected profile
// over the base weapon. Remove its overrides before building the other mode.
export function restoreSpinProfiles(item: Equipment) {
  if (item?.category !== 'weapons' || item.alternateProfile) return;
  const profiles = array(item.data?.profiles);
  const pair = spinProfiles(profiles);
  if (!pair) return;
  const fullName = text(item.data.name);
  const selected = [pair.standard, pair.spinning].find(i => fullName.endsWith(` / ${profiles[i].name}`));
  if (selected === undefined) return;
  const current = record(profiles[selected]);
  const target = profiles[selected === pair.standard ? pair.spinning : pair.standard];
  const base = { ...item.data };
  delete base.profiles;
  for (const key of Object.keys(current)) delete base[key];
  const name = fullName.slice(0, -text(current.name).length) + target.name;
  const { key, id, category, mount, source } = item;
  const identity = { key, id, category, mount, source };
  // Legacy sheets saved the rendered fields. Compare them with the selected
  // definition so only actual overrides follow the weapon into its other mode.
  const original = buildEquipment(identity, item.data, {});
  const save: Json = { flavorName: item.name === fullName ? undefined : item.name };
  if (item.damage?.[0]?.type !== original.damage[0]?.type) save.customDamageType = item.damage?.[0]?.type;
  if (JSON.stringify(item.tags) !== JSON.stringify(original.tags)) save.customTags = item.tags;
  const effect = text(current.effect);
  if (effect && item.actions && item.description !== original.description) {
    // Keep any notes or edited effect, excluding the old on-hit and mod text.
    const suffix = original.description.slice(effect.length);
    if (item.description.endsWith(suffix)) {
      const [rules, note] = item.description.slice(0, item.description.length - suffix.length).split('<br><br><b>Notes</b><br>');
      if (rules !== effect) save.customEffect = rules;
      save.note = note;
    }
  }
  const other = buildEquipment(identity, { ...base, ...target, name }, save);
  if (save.customTags && item.tagDetails) other.tagDetails = item.tagDetails;
  if (item.range !== original.range) other.range = item.range;
  item.spinMode = selected === pair.spinning ? 'spinning' : 'standard';
  other.spinMode = selected === pair.spinning ? 'standard' : 'spinning';
  item.alternateProfile = other;
}

export function spinEffect(item: Equipment, action: EquipmentAction) {
  if (item.category !== 'weapons') return;
  if (item.spinMode === 'standard' && /^spin[ -]?up\b/i.test(action.name)) return 'spin-up';
  if (item.spinMode === 'spinning' && /^(?:(?:cease|stop|end) spin[ -]?up|spin[ -]?down)\b/i.test(action.name)) return 'cease-spin';
}

// The same weapon may be equipped more than once and the pilot shares the
// combat tracker with the mech. Keep each mode tied to the original instance.
export const spinKey = (actor: Actor, item: Equipment) => JSON.stringify([actor.id, item.key, item.id]);

export function profiledActor(actor: Actor, state?: CombatTracker): Actor {
  if (actor.kind !== 'mech' || !state?.spinModes) return actor;
  const equipment = actor.equipment.map(item => {
    if (!item.alternateProfile) return item;
    const spinning = state.spinModes?.[spinKey(actor, item)];
    return spinning !== undefined && spinning !== (item.spinMode === 'spinning') ? item.alternateProfile : item;
  });
  return { ...actor, equipment };
}

export const slowsOnSpin = (item: Equipment) =>
  item.id === 'mw_assault_cannon' || item.id === 'mw_leviathan_heavy_assault_cannon';

export function spinSlowed(actor: Actor, state?: CombatTracker) {
  return actor.kind === 'mech' && profiledActor(actor, state).equipment.some(item => item.spinMode === 'spinning' && slowsOnSpin(item));
}
