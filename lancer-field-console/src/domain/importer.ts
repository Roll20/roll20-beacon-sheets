import { normalizeCombat } from './combat';
import { normalizeMeltdown, supportsMeltdown } from './status';
import { learnedDuelist, normalizeDuelist } from './duelist';
import { learnedOrator, normalizeOrator, startingOratorDice } from './orator';
import { savedTalentDice } from './talentDice';
import { canonical, parseJSON } from './packs';
import { calculateStats, combatData, numericStats } from './stats';
import { resolvePortrait } from './portraits';
import { readEquipmentActions } from './actions';
import { rulesBadge, tagReference } from './tags';
import { array, clone, number, record, text, tierValue, type Actor, type Equipment, type ImportOptions, type ImportResult, type Issue, type Json, type Pack, type SheetDocument } from './types';

export function readCharacter(raw: string): Json {
  const parsed = parseJSON(raw);
  const data = record(parsed?.EXPORT_TYPE ? parsed.data : parsed);
  if (!text(data.id)) throw new Error('Export has no character ID. Use an individual native COMP/CON v3 export.');
  if (data.itemType !== 'pilot' && data.npcType !== 'unit') throw new Error('Choose a native v3 pilot or standard NPC unit export. Legacy v2, rosters, encounters, Eidolons, and backups are not supported.');
  if (data.itemType === 'pilot' && (!Array.isArray(data.mechs) || !Number.isInteger(data.level) || data.level < 0)) throw new Error('Pilot export needs mechs and a valid license level.');
  if (data.npcType === 'unit' && (!data.class || ![1, 2, 3].includes(data.tier))) throw new Error('NPC export needs a class and tier 1, 2, or 3.');
  return data;
}

export function importCharacter(raw: Json, packs: Pack[], options: ImportOptions): ImportResult {
  const issues: Issue[] = [];
  let changedDefinitions = false;
  const index = new Map<string, { source: string; data: Json }[]>();
  for (const pack of packs) for (const e of pack.entries) {
    const key = `${e.category}:${e.data.id}`;
    index.set(key, [...(index.get(key) || []), { source: `${pack.name} @ ${pack.version}`, data: e.data }]);
  }
  const resolve = (category: string, value: any, label?: string): { data: Json; source: string } => {
    const v = typeof value === 'string' ? { id: value } : record(value);
    const embedded = record(v.data || (v.name ? v : undefined));
    const id = text(v.id || embedded.id);
    if (!id) { issues.push({ severity: 'error', message: `Missing ${category} ID (${label || 'unknown item'}).` }); return { data: {}, source: '' }; }
    const key = `${category}:${id}`;
    const candidates = [...(index.get(key) || [])];
    if (Object.keys(embedded).length) candidates.unshift({ data: embedded, source: 'Export snapshot' });
    const unique = candidates.filter((x, i) => candidates.findIndex(y => canonical(x.data) === canonical(y.data)) === i);
    if (!unique.length) {
      issues.push({ severity: 'error', message: `Missing ${category}: ${id}. Add its LCP file.`, key });
      return { data: { id, name: id }, source: 'Missing' };
    }
    let selected = unique[0];
    if (unique.length > 1) {
      const choice = unique.find(c => c.source === options.choices[key]);
      if (!choice) issues.push({ severity: 'error', message: `Different definitions for ${label || id}. Choose a source.`, key, choices: unique.map(x => x.source) });
      else {
        selected = choice;
        if (category !== 'tags' && choice.source !== 'Export snapshot') changedDefinitions = true;
      }
    }
    return clone(selected);
  };
  const rules: Equipment[] = [];
  const details: SheetDocument['details'] = [];
  const triggers: SheetDocument['triggers'] = [];
  const actors: Actor[] = [];
  const tier = raw.npcType === 'unit' ? number(raw.tier, 1) : 1;
  const equipment = (category: string, saved: any, key: string, mount = ''): Equipment => {
    const save = typeof saved === 'string' ? { id: saved } : record(saved);
    const { data, source } = resolve(category, save);
    const profile = array(data.profiles)[number(save.selectedProfile)];
    const d = profile ? { ...data, ...profile, name: `${data.name} / ${profile.name}` } : data;
    const tags = array(save.customTags || d.tags).map(t => typeof t === 'string' ? t : `${text(t.name || t.id).replace(/^tg_/, '').replaceAll('_', ' ')}${t.val !== undefined ? ` ${tierValue(t.val, tier)}` : ''}`);
    const tagDetails = array(save.customTags || d.tags).map(value => {
      const ref = tagReference(value);
      const inline = record(ref.data || ref);
      const embedded = text(inline.description) ? { id: ref.id, name: inline.name, description: inline.description } : undefined;
      const definition = embedded || index.has(`tags:${ref.id}`)
        ? resolve('tags', { id: ref.id, ...(embedded ? { data: embedded } : {}) }, text(ref.name || ref.id)).data
        : undefined;
      return rulesBadge(ref, definition, tier);
    });
    const limitTag = array(d.tags).find(t => t.id === 'tg_limited');
    const damage = array(d.damage).map(d => ({ type: text(save.customDamageType || d.type), expression: String(tierValue(d.val, tier) ?? '') + (d.bonus ? `+${tierValue(d.bonus, tier)}` : '') }));
    const descriptionParts: string[] = [];
    const append = (label: string, value: any) => {
      if (typeof value === 'string' && value) descriptionParts.push(`${label ? `<b>${label}</b><br>` : ''}${value}`);
      else if (value && typeof value === 'object') {
        const line = text(value.detail || value.effect || value.description || value.terse);
        if (line) descriptionParts.push(`${label ? `<b>${label}</b><br>` : ''}${line}`);
      }
    };
    append('', save.customEffect || d.effect || d.description || d.detail);
    append('Notes', save.note);
    for (const k of ['on_attack', 'on_hit', 'on_crit', 'on_miss']) append(k.replaceAll('_', ' ').toUpperCase(), d[k]);
    const actions = readEquipmentActions(d);
    if (save.mod) {
      const mod = resolve('mods', save.mod);
      append(`Mod: ${text(mod.data.name)}`, mod.data);
      d.modData = mod.data;
      actions.push(...readEquipmentActions(mod.data).map(a => ({ ...a, name: `Mod: ${text(mod.data.name)} / ${a.name}` })));
    }
    return {
      key: text(save.instanceId) || key, id: text(save.id || data.id), name: text(save.flavorName || d.name || data.id), category, mount,
      description: descriptionParts.join('<br><br>'), tags, tagDetails, damage, actions,
      range: array(save.customRange || d.range).map(r => `${r.type} ${tierValue(r.val, tier)}`).join(' · '),
      attackBonus: d.attack_bonus !== undefined ? number(tierValue(d.attack_bonus, tier)) : undefined,
      accuracy: number(tierValue(d.accuracy, tier)) + (tags.some(t => /^accurate\b/i.test(t)) ? 1 : 0) - (tags.some(t => /^inaccurate\b/i.test(t)) ? 1 : 0),
      noAttack: Boolean(d.no_attack), limited: number(save.maxUses || save.maxUseOverride || tierValue(limitTag?.val, tier)) || undefined,
      loading: tags.some(t => /^loading\b/i.test(t)), source, data: d,
    };
  };
  const savesByKey = new Map<string, Json>();
  const makeItem = (category: string, save: any, key: string, mount = '') => {
    const item = equipment(category, save, key, mount);
    savesByKey.set(item.key, record(save));
    return item;
  };
  const makeActor = (kind: Actor['kind'], save: Json, base: Json, items: Equipment[], extraContent: Json[], snapshotAllowed = true): Actor => {
    const stats = calculateStats(kind, save, base, raw, [...extraContent, ...items.flatMap(i => [i.data, ...array(i.data.traits), ...(i.data.modData ? [i.data.modData] : [])])], tier, snapshotAllowed && !changedDefinitions, issues);
    const combat = combatData(save);
    const current = numericStats(record(record(combat.stats).current));
    const resources: Actor['initialResources'] = {};
    const keys = kind === 'pilot' ? ['hp', 'overshield', 'burn'] : ['hp', 'heat', 'structure', 'stress', ...(kind === 'mech' ? ['repairCapacity', 'corePower', 'overcharge'] : []), 'overshield', 'burn'];
    for (const k of keys) {
      const max = k === 'heat' ? stats.stats.heatcap : k === 'corePower' ? 1 : ['burn', 'overshield'].includes(k) ? undefined : k === 'overcharge' ? 3 : stats.stats[k];
      const fresh = ['heat', 'burn', 'overshield', 'overcharge'].includes(k) ? 0 : max || 0;
      resources[k] = { current: snapshotAllowed ? k === 'corePower' ? (combat.corePower === false ? 0 : 1) : number(current[k], fresh) : fresh, ...(max === undefined ? {} : { max }) };
    }
    const initialItems: Actor['initialItems'] = {};
    for (const item of items) {
      const s = savesByKey.get(item.key) || {};
      const savedUses = s.currentUses ?? s.uses;
      // COMP/CON Uses/currentUses stores charges spent, not charges remaining.
      initialItems[item.key] = { uses: number(savedUses), loaded: !Boolean(s.isUsed || item.data.isUsed), destroyed: Boolean(s.destroyed) };
      if (item.limited && !s.maxUses && kind !== 'npc') item.limited += number(stats.stats.limitedBonus);
    }
    return {
      id: text(save.instanceId || save.id), kind, name: text(save.name || raw.callsign), subtitle: text(base.name || raw.background),
      portrait: resolvePortrait(save, base), stats: stats.stats, statSource: stats.source,
      equipment: items, initialResources: resources, initialItems,
      initialConditions: array(combat.statuses).map(s => text(s.status || s)).filter(Boolean), notes: text(save.notes || save.note),
    };
  };
  try {
    if (raw.itemType === 'pilot') {
      details.push({ name: 'Pilot', value: text(raw.name) }, { name: 'Player', value: text(raw.player_name) }, { name: 'Background', value: text(raw.background) });
      for (const [i, s] of array(raw.skills).entries()) {
        const data = s.custom ? { name: s.id, description: s.custom_desc } : resolve('skills', s).data;
        triggers.push({ name: text(data.name || `Trigger ${i + 1}`), bonus: number(s.rank) * 2, description: text(data.description || data.detail) });
      }
      const bonuses: Json[] = [];
      for (const [i, t] of array(raw.talents).entries()) {
        const item = equipment('talents', t, `talent:${i}`);
        item.mount = `Rank ${number(t.rank)}`;
        const ranks = array(item.data.ranks).slice(0, number(t.rank));
        item.actions!.push(...ranks.flatMap((rank, n) => readEquipmentActions(rank).map(a => ({ ...a, name: `Rank ${n + 1} / ${a.name}` }))));
        item.description = ranks.map((r, n) => `<b>${n + 1} / ${text(r.name)}</b><br>${text(r.description || r.effect)}`).join('<br><br>');
        bonuses.push(item.data, ...ranks); rules.push(item);
      }
      for (const [i, b] of array(raw.core_bonuses).entries()) { const item = equipment('core_bonuses', b, `core:${i}`); bonuses.push(item.data); rules.push(item); }
      for (const l of array(raw.licenses)) details.push({ name: 'License', value: `${text(l.data?.name || l.name || l.id)} · ${number(l.rank)}` });
      const pilotLoadout = array(raw.loadouts)[number(raw.active_index)] || record(raw.loadout);
      const pi: Equipment[] = [];
      for (const group of ['armor', 'weapons', 'gear']) array(pilotLoadout[group]).forEach((s, i) => { if (s) pi.push(makeItem('pilot_gear', s, `pilot:${group}:${i}`, group)); });
      actors.push(makeActor('pilot', raw, {}, pi, bonuses));
      if (array(raw.mechs).length) {
        const mech = raw.mechs[options.mechIndex];
        if (!mech) throw new Error('Select a valid mech.');
        const frame = resolve('frames', { id: mech.frame, data: mech.frameData });
        const loadout = array(mech.loadouts)[options.loadoutIndex];
        if (!loadout) throw new Error('Select a valid mech loadout.');
        const mi: Equipment[] = [];
        for (const group of ['systems', 'integratedSystems']) array(loadout[group]).forEach((s, i) => mi.push(makeItem('systems', s, `${mech.id}:${loadout.id}:${group}:${i}`, 'Systems')));
        const mounts = [...array(loadout.mounts), ...array(loadout.bonus_mounts), ...['improved_armament', 'integratedWeapon', 'superheavy_mounting'].map(k => loadout[k]).filter(Boolean)];
        // COMP/CON serializes these three placeholders even when the mech has
        // not acquired them. Preserve occupied legacy entries, but only display
        // empty special mounts when their enabling feature is present.
        const coreIds = new Set(array(raw.core_bonuses).map(b => typeof b === 'string' ? b : text(b.id || b.data?.id)));
        const fewerThanThreeMounts = array(loadout.mounts).length < 3;
        const featureDefinitions = [...bonuses, frame.data, ...array(frame.data.traits), record(frame.data.core_system), ...mi.map(item => item.data)];
        const specialMountEnabled = new Map([
          [loadout.improved_armament, coreIds.has('cb_improved_armament') && fewerThanThreeMounts],
          [loadout.integratedWeapon, coreIds.has('cb_integrated_weapon')],
          [loadout.superheavy_mounting, fewerThanThreeMounts && (coreIds.has('cb_superheavy_mounting') || featureDefinitions.some(d => array(d.bonuses).some(b => b.id === 'superheavy_mounting')))],
        ]);
        mounts.forEach((m, n) => array(m.bonus_effects).forEach((b, i) => {
          const item = equipment('core_bonuses', b, `mount:${n}:bonus:${i}`);
          item.mount = `${text(m.mount_type)} mount ${n + 1} bonus`;
          item.description += '<br><br>Apply this mount bonus using the roll modifiers when appropriate.';
          rules.push(item);
        }));
        const mountGroups: NonNullable<Actor['mounts']> = mounts.map((m, n) => {
          const label = `${text(m.mount_type)} mount ${n + 1}`.trim();
          const equipmentKeys: string[] = [];
          [...array(m.slots), ...array(m.extra)].forEach((s, i) => {
            if (!s.weapon?.id) return;
            const item = makeItem('weapons', s.weapon, `${mech.id}:${loadout.id}:mount:${n}:${i}`, label);
            mi.push(item); equipmentKeys.push(item.key);
          });
          return { id: `${mech.id}:${loadout.id}:mount:${n}`, label, equipmentKeys };
        }).filter((group, n) => group.equipmentKeys.length > 0 || !specialMountEnabled.has(mounts[n]) || specialMountEnabled.get(mounts[n]));
        array(loadout.integratedMounts).forEach((m, i) => {
          const equipmentKeys: string[] = [];
          if (m.weapon?.id) {
            const item = makeItem('weapons', m.weapon, `${mech.id}:${loadout.id}:integrated:${i}`, 'Integrated');
            mi.push(item); equipmentKeys.push(item.key);
          }
          mountGroups.push({ id: `${mech.id}:${loadout.id}:integrated:${i}`, label: `Integrated mount ${i + 1}`, equipmentKeys });
        });
        const traits = array(frame.data.traits).map((t, i) => ({ id: `${frame.data.id}:trait:${i}`, ...t }));
        traits.forEach((t, i) => rules.push(equipment('traits', t, `frame:trait:${i}`)));
        const core = record(frame.data.core_system);
        if (Object.keys(core).length) rules.push(equipment('core_system', { id: `${frame.data.id}:core`, name: core.name || 'Core system', description: `${text(core.passive_name)}<br>${text(core.passive_effect)}<br><br><b>${text(core.active_name)}</b><br>${text(core.active_effect)}`, ...core }, 'frame:core'));
        const actor = makeActor('mech', mech, frame.data, mi, [...bonuses, ...traits, core], options.loadoutIndex === number(mech.active_loadout_index));
        actor.subtitle = `${text(frame.data.name)} · ${text(loadout.name)}`;
        actor.manufacturer = text(frame.data.source);
        actor.mounts = mountGroups;
        actors.push(actor);
      }
    } else if (raw.npcType === 'unit') {
      const cls = resolve('npc_classes', raw.class);
      const templates = array(raw.templates).map(t => resolve('npc_templates', t).data);
      const refs = [...array(raw.features)];
      if (!raw.is_instance) for (const owner of [cls.data, ...templates]) {
        const baseIds = [...array(owner.base_features), ...packs.flatMap(p => p.entries.filter(e => e.category === 'npc_features' && e.data.origin === owner.id && e.data.base).map(e => e.data.id))];
        for (const id of baseIds) if (!refs.some(r => (typeof r === 'string' ? r : r.id) === id)) refs.push({ id });
      }
      const items = refs.map((r, i) => makeItem('npc_features', r, `${raw.id}:feature:${i}`, 'Features'));
      const actor = makeActor('npc', raw, cls.data, items, templates);
      actor.subtitle = `${text(cls.data.name)} · Tier ${tier}`;
      actors.push(actor);
      details.push({ name: 'Class', value: text(cls.data.name) }, { name: 'Tier', value: String(tier) }, { name: 'Role', value: text(cls.data.role) }, ...templates.map(t => ({ name: 'Template', value: text(t.name) })));
      templates.forEach((t, i) => rules.push(equipment('npc_templates', t, `template:${i}`)));
    } else throw new Error('Unsupported export type.');
  } catch (e) { issues.push({ severity: 'error', message: e instanceof Error ? e.message : String(e) }); }
  for (const actor of actors) {
    const keys = new Set<string>();
    for (const item of actor.equipment) { if (keys.has(item.key)) issues.push({ severity: 'error', message: `Duplicate equipment instance ${item.key}. Re-export this character from COMP/CON.` }); keys.add(item.key); }
  }
  const uniqueIssues = issues.filter((x, i) => issues.findIndex(y => x.message === y.message) === i);
  if (uniqueIssues.some(i => i.severity === 'error')) return { issues: uniqueIssues };
  const document: SheetDocument = {
    schemaVersion: 1, sourceId: text(raw.instanceId || raw.id), importedAt: new Date().toISOString(), name: text(raw.name), callsign: text(raw.callsign || raw.name), level: number(raw.level || raw.tier),
    kind: raw.itemType === 'pilot' ? 'pilot' : 'npc', actors, details, triggers, rules,
    packs: packs.map(p => ({ name: p.name, version: p.version })), warnings: uniqueIssues.map(i => i.message),
    state: Object.fromEntries(actors.map(a => [a.id, { resources: clone(a.initialResources), items: clone(a.initialItems), conditions: [...a.initialConditions], notes: a.notes }])),
  };
  const mech = raw.mechs?.[options.mechIndex];
  if (learnedDuelist(document)) document.blademasterDice = savedTalentDice('ctr_duelist', raw, mech) ?? 0;
  const orator = learnedOrator(document);
  if (orator) document.oratorDice = savedTalentDice('ctr_voice_of_reason', raw, mech) ?? startingOratorDice(orator);
  return { document, issues: uniqueIssues };
}

export function reimport(next: SheetDocument, previous: SheetDocument | null, reset = false): SheetDocument {
  const result = clone(next);
  if (!previous || reset || next.sourceId !== previous.sourceId) return result;
  if (learnedDuelist(previous) && learnedDuelist(result)) {
    result.blademasterDice = previous.blademasterDice ?? result.blademasterDice;
    result.unstoppableUsed = previous.unstoppableUsed;
    normalizeDuelist(result);
  }
  if (previous.combatActions) result.combatActions = normalizeCombat(previous.combatActions);
  if (previous.ruleItems) result.ruleItems = Object.fromEntries(result.rules.filter(item => previous.ruleItems?.[item.key]).map(item => [item.key, clone(previous.ruleItems![item.key])]));
  if (learnedOrator(previous) && learnedOrator(result)) {
    result.oratorDice = previous.oratorDice ?? result.oratorDice;
    result.voiceOfReasonUsed = previous.voiceOfReasonUsed;
    normalizeOrator(result);
  }
  for (const actor of result.actors) {
    const old = previous.state[actor.id];
    const state = result.state[actor.id];
    if (!old) continue;
    if (supportsMeltdown(actor.kind, state.resources)) state.meltdown = normalizeMeltdown(old.meltdown);
    if (old.portraitCrop?.source === actor.portrait) state.portraitCrop = clone(old.portraitCrop);
    for (const [key, resource] of Object.entries(state.resources)) if (old.resources[key]) resource.current = old.resources[key].current;
    for (const key of Object.keys(state.items)) if (old.items[key]) state.items[key] = clone(old.items[key]);
    state.conditions = [...old.conditions]; state.notes = old.notes;
  }
  return result;
}
