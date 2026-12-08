import { ARRAY_KEYS, rowFactories, v3Defaults } from '@/stores/sheetStore.js'
import { stripRow } from './exporter.js'
import { TOP, SENTENCE, LISTS } from './fieldLabels.js'

// Deciding what an import writes (ddd-c3e4). The player picks groups; this module plans
// the values those groups bring in. importer.js assigns them. No Vue here.

export const SECTIONS = Object.freeze(
  [
    { id: 'identity', label: 'Identity' },
    { id: 'advancement', label: 'Advancement' },
    { id: 'vitals', label: 'Vitals' },
    { id: 'gear', label: 'Gear' },
    { id: 'abilities', label: 'Abilities and skills' },
    { id: 'notes', label: 'Background and notes' }
  ].map((s) => Object.freeze(s))
)

export const ALL_SECTION_IDS = SECTIONS.map((s) => s.id)

// Fields owned whole by one group. `name` stands for meta.name.
const WHOLE = {
  identity: ['name', 'sentence', 'genre', 'subgenre', 'portraitUrl'],
  advancement: ['tier', 'effort', 'xp', 'storyXp', 'resourcePoints', 'rank', 'advancement', 'cypherLimit'],
  vitals: ['rules', 'stress', 'wearingArmor', 'armor', 'armorModifiers'],
  gear: ['equipment', 'cyphers', 'artifacts', 'currencies'],
  abilities: ['abilities', 'skills', 'attacks', 'powerShifts', 'arcs'],
  notes: ['background', 'notes']
}

// Fields whose structure is setup, owned by Advancement, and whose current values are
// play, owned by Vitals. Maximums and Edge travel with Advancement (owner, 2026-12-07).
const SPLIT = ['pools', 'wounds', 'shield', 'luck', 'recovery', 'damageTrack']

const POOL_KEYS = ['might', 'speed', 'intellect']
const TIER_KEYS = ['minor', 'moderate', 'major']

const plain = (value) => (value !== null && typeof value === 'object' ? JSON.parse(JSON.stringify(value)) : value)

// The document's value for a store field, as a full import writes it.
const docValue = (doc, key) => {
  if (key === 'name') return doc.name
  if (ARRAY_KEYS.includes(key)) {
    // The factory sits under the document so the DOCUMENT still wins every key it
    // carries. It is there to supply stressCost for a version 2 ability row, which has
    // no such key and would otherwise export as undefined.
    return doc[key].map((row) => ({ ...rowFactories[key](), ...plain(row) }))
  }
  // The five schemaVersion 3 keys fall back to their defaults on EVERY import, not only
  // when the document carries them (ddd-xrug). A version 2 document carries none of them,
  // and a replace must reset them rather than leave the previous character's damage
  // track and Luck Pool sitting in the store (beacon-mapping §5 step 4).
  const v3 = v3Defaults()
  if (key in v3 && doc[key] === undefined) return v3[key]
  return plain(doc[key])
}

const clamp = (counter) => {
  if (typeof counter.max === 'number' && typeof counter.current === 'number') {
    counter.current = Math.min(Math.max(counter.current, 0), counter.max)
  }
}

// Each counter in a copy of `structure` takes `current` from the same counter in
// `currents`, keeps its own when there is none, then clamps to [0, max].
const mergeCounters = (structure, currents, keys) => {
  if (structure === null) return null
  const out = plain(structure)
  for (const k of keys) {
    if (!out[k]) continue
    const source = currents?.[k]
    if (source && typeof source.current === 'number') out[k].current = source.current
    clamp(out[k])
  }
  return out
}

const mergeLuck = (structure, currents) => {
  if (structure === null) return null
  const out = plain(structure)
  if (currents && typeof currents.current === 'number') out.current = currents.current
  clamp(out)
  return out
}

// The n-th slot of a kind in the structure takes `used` from the n-th slot of that kind
// in `currents`. Matched by kind occurrence, not index: addSlot inserts a new action slot
// after the last action slot, so index matching would shift every later slot's roll. A
// used slot with no counterpart in the structure goes with the slot.
const mergeRecovery = (structure, currents) => {
  const out = plain(structure)
  const byKind = {}
  for (const slot of currents?.slots ?? []) (byKind[slot.kind] ??= []).push(slot)
  const seen = {}
  for (const slot of out.slots) {
    const n = seen[slot.kind] ?? 0
    seen[slot.kind] = n + 1
    const match = byKind[slot.kind]?.[n]
    if (match) slot.used = match.used
  }
  return out
}

// Roles reversed: a damage track's existence follows Vitals, beside rules.damageTrack.
// hurt is not cleared when hurtAvailable turns false; Stress plus worn armor also grants
// the Hurt row, so a marked Hurt can be legitimate without it.
const mergeDamageTrack = (advancementSource, vitalsSource) => {
  if (vitalsSource === null) return null
  const out = plain(vitalsSource)
  if (advancementSource !== null) out.hurtAvailable = advancementSource.hurtAvailable
  return out
}

const mergeSplit = (key, structure, currents) => {
  switch (key) {
    case 'pools': return mergeCounters(structure, currents, POOL_KEYS)
    case 'wounds':
    case 'shield': return mergeCounters(structure, currents, TIER_KEYS)
    case 'luck': return mergeLuck(structure, currents)
    case 'recovery': return mergeRecovery(structure, currents)
    case 'damageTrack': return mergeDamageTrack(structure, currents)
  }
}

// The values an import writes for the chosen groups, keyed by store field, with `name`
// standing for meta.name. Only fields the selection writes appear. Rows carry no _id.
export const planImport = (doc, { sheet }, sections) => {
  const unknown = sections.filter((id) => !ALL_SECTION_IDS.includes(id))
  if (unknown.length) throw new Error(`Unknown import section: ${unknown.join(', ')}`)
  const chosen = new Set(sections)
  const plan = {}
  for (const id of ALL_SECTION_IDS) {
    if (!chosen.has(id)) continue
    for (const key of WHOLE[id]) plan[key] = docValue(doc, key)
  }
  const adv = chosen.has('advancement')
  const vit = chosen.has('vitals')
  for (const key of SPLIT) {
    if (!adv && !vit) continue
    if (adv && vit) {
      plan[key] = docValue(doc, key)
      continue
    }
    const structure = adv ? docValue(doc, key) : plain(sheet[key])
    const currents = vit ? docValue(doc, key) : plain(sheet[key])
    plan[key] = mergeSplit(key, structure, currents)
  }
  return plan
}

// Play has left a mark: Vitals would overwrite something the player did at the table.
export const vitalsMarked = (sheet) => {
  const counters = (obj, keys) => (obj ? keys.map((k) => obj[k]).filter(Boolean) : [])
  if (counters(sheet.pools, POOL_KEYS).some((p) => p.current < p.max)) return true
  if (counters(sheet.wounds, TIER_KEYS).some((w) => w.current > 0)) return true
  if (counters(sheet.shield, TIER_KEYS).some((w) => w.current > 0)) return true
  if (sheet.luck && sheet.luck.current < sheet.luck.max) return true
  if (sheet.damageTrack && (sheet.damageTrack.step !== 'hale' || sheet.damageTrack.hurt === true)) return true
  if (sheet.stress && (sheet.stress.points > 0 || sheet.stress.supernaturalLevels > 0)) return true
  if ((sheet.recovery?.slots ?? []).some((s) => s.used === true)) return true
  // Worn armor is play state owned by the Stress column (DamageTrack.vue), and a
  // version 2 import resets it to false.
  if (sheet.wearingArmor === true) return true
  return false
}

export const defaultSections = (sheet) =>
  vitalsMarked(sheet) ? ALL_SECTION_IDS.filter((id) => id !== 'vitals') : [...ALL_SECTION_IDS]

/* ---------------------------------------------------------------------------------------
 * What each group would change on this sheet, as lines for the confirmation step.
 * ------------------------------------------------------------------------------------- */

const OWNER = Object.fromEntries(Object.entries(WHOLE).flatMap(([id, keys]) => keys.map((k) => [k, id])))

// Summary order: who the character is, then setup, then play, then lists and prose.
export const FIELD_ORDER = [
  'name', 'sentence', 'genre', 'subgenre', 'portraitUrl',
  'tier', 'effort', 'xp', 'storyXp', 'resourcePoints', 'rank', 'cypherLimit', 'advancement',
  'pools', 'wounds', 'shield', 'luck', 'recovery', 'damageTrack',
  'rules', 'stress', 'wearingArmor', 'armor', 'armorModifiers',
  'equipment', 'cyphers', 'artifacts', 'currencies',
  'abilities', 'skills', 'attacks', 'powerShifts', 'arcs',
  'background', 'notes'
]

// Long or structured values say only that they changed.
const CHANGED_ONLY = new Set(['portraitUrl', 'advancement', 'background', 'notes', 'armorModifiers'])

const POOL_NAMES = { might: 'Might', speed: 'Speed', intellect: 'Intellect' }
const TIER_NAMES = { minor: 'Minor', moderate: 'Moderate', major: 'Major' }

const show = (v) => (v === '' || v === null || v === undefined ? 'blank' : String(v))
const yesNo = (v) => (v ? 'yes' : 'no')
const onOff = (v) => (v ? 'on' : 'off')
const arrow = (label, a, b, f = show) => `${label}: ${f(a)} → ${f(b)}`

// Deep equality where key order does not matter but a key's presence does.
const same = (a, b) => {
  if (a === b) return true
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false
  if (Array.isArray(a) !== Array.isArray(b)) return false
  const ka = Object.keys(a)
  if (ka.length !== Object.keys(b).length) return false
  return ka.every((k) => Object.prototype.hasOwnProperty.call(b, k) && same(a[k], b[k]))
}

const without = (obj, key) => {
  const { [key]: _drop, ...rest } = obj
  return rest
}

// Counters split into their structure (Advancement) and their current values (Vitals).
const counterHalves = (value, keys) => ({
  advancement: value && Object.fromEntries(keys.filter((k) => value[k]).map((k) => [k, without(value[k], 'current')])),
  vitals: value && Object.fromEntries(keys.filter((k) => value[k]).map((k) => [k, value[k].current]))
})

// A used recovery roll is identified by its kind and its occurrence of that kind, the
// same matching the merge uses, so inserting a slot of another kind moves nothing.
const usedRolls = (slots) => {
  const seen = {}
  const used = []
  for (const slot of slots ?? []) {
    const n = seen[slot.kind] ?? 0
    seen[slot.kind] = n + 1
    if (slot.used === true) used.push(`${slot.kind}#${n}`)
  }
  return used
}

const recoveryHalves = (value) => ({
  advancement: { ...without(value, 'slots'), slots: (value.slots ?? []).map((s) => without(s, 'used')) },
  vitals: usedRolls(value.slots)
})

// Each field's changes as { owner, line }. `halves` names what each owning group holds,
// so a change no specific line covers still produces a catch-all line for its owner.
const describeField = (key, cur, next) => {
  const lines = []
  let halves
  const emit = (owner, line) => lines.push({ owner, line })

  if (ARRAY_KEYS.includes(key)) {
    const owner = OWNER[key]
    const curRows = cur.map(stripRow)
    if (curRows.length !== next.length) emit(owner, arrow(LISTS[key], curRows.length, next.length))
    else if (!curRows.every((row, i) => same(row, next[i]))) emit(owner, `${LISTS[key]}: ${next.length}, some changed`)
    halves = { [owner]: [curRows, next] }
  } else if (key === 'pools' || key === 'wounds' || (key === 'shield' && cur !== null && next !== null)) {
    const keys = key === 'pools' ? POOL_KEYS : TIER_KEYS
    for (const k of keys) {
      const a = cur?.[k]
      const b = next?.[k]
      if (!a || !b) continue
      if (key === 'pools') {
        const name = POOL_NAMES[k]
        if (a.max !== b.max) emit('advancement', arrow(`${name} max`, a.max, b.max))
        if (a.edge !== b.edge) emit('advancement', arrow(`${name} Edge`, a.edge, b.edge))
        if (a.current !== b.current) emit('vitals', arrow(name, a.current, b.current))
      } else {
        // "Minor wound boxes" and "Minor wounds"; "Shield minor boxes" and "Shield minor wounds".
        const boxes = key === 'wounds' ? `${TIER_NAMES[k]} wound boxes` : `Shield ${k} boxes`
        const marked = key === 'wounds' ? `${TIER_NAMES[k]} wounds` : `Shield ${k} wounds`
        if (a.max !== b.max) emit('advancement', arrow(boxes, a.max, b.max))
        if (a.current !== b.current) emit('vitals', arrow(marked, a.current, b.current))
      }
    }
    const c = counterHalves(cur, keys)
    const n = counterHalves(next, keys)
    halves = { advancement: [c.advancement, n.advancement], vitals: [c.vitals, n.vitals] }
  } else if (key === 'shield' || key === 'luck' || key === 'damageTrack' || key === 'stress') {
    // A null transition is one change, owned by whoever decides the object exists.
    const owner = key === 'damageTrack' || key === 'stress' ? 'vitals' : 'advancement'
    if (cur === null && next === null) {
      halves = {}
    } else if (cur === null || next === null) {
      emit(owner, `${TOP[key]}: ${cur === null ? 'added' : 'removed'}`)
      halves = { [owner]: [cur, next] }
    } else if (key === 'luck') {
      if (cur.max !== next.max) emit('advancement', arrow('Luck max', cur.max, next.max))
      if (cur.edge !== next.edge) emit('advancement', arrow('Luck Edge', cur.edge, next.edge))
      if (cur.name !== next.name) emit('advancement', 'Luck name: changed')
      if (cur.description !== next.description) emit('advancement', 'Luck description: changed')
      if (cur.current !== next.current) emit('vitals', arrow('Luck', cur.current, next.current))
      halves = {
        advancement: [without(cur, 'current'), without(next, 'current')],
        vitals: [cur.current, next.current]
      }
    } else if (key === 'damageTrack') {
      if (cur.step !== next.step) emit('vitals', arrow(TOP.damageTrack, cur.step, next.step))
      if (cur.hurt !== next.hurt) emit('vitals', arrow('Hurt', cur.hurt, next.hurt, yesNo))
      if (cur.hurtAvailable !== next.hurtAvailable) {
        emit('advancement', arrow('Hurt step available', cur.hurtAvailable, next.hurtAvailable, yesNo))
      }
      halves = {
        vitals: [without(cur, 'hurtAvailable'), without(next, 'hurtAvailable')],
        advancement: [cur.hurtAvailable, next.hurtAvailable]
      }
    } else {
      if (cur.points !== next.points) emit('vitals', arrow(TOP.stress, cur.points, next.points))
      if (cur.supernaturalLevels !== next.supernaturalLevels) {
        emit('vitals', arrow('Supernatural levels', cur.supernaturalLevels, next.supernaturalLevels))
      }
      halves = { vitals: [cur, next] }
    }
  } else if (key === 'recovery') {
    const c = recoveryHalves(cur)
    const n = recoveryHalves(next)
    if (cur.bonus !== next.bonus) emit('advancement', arrow('Recovery bonus', cur.bonus, next.bonus))
    const curSlots = cur.slots ?? []
    const nextSlots = next.slots ?? []
    if (curSlots.length !== nextSlots.length) emit('advancement', arrow('Recovery boxes', curSlots.length, nextSlots.length))
    else if (!same(c.advancement.slots, n.advancement.slots)) emit('advancement', `Recovery boxes: ${nextSlots.length}, some changed`)
    if (c.vitals.length !== n.vitals.length) emit('vitals', arrow('Recovery rolls used', c.vitals.length, n.vitals.length))
    else if (!same(c.vitals, n.vitals)) emit('vitals', `Recovery rolls used: ${n.vitals.length}, different boxes`)
    halves = { advancement: [c.advancement, n.advancement], vitals: [c.vitals, n.vitals] }
  } else {
    const owner = OWNER[key]
    if (key === 'sentence') {
      for (const k of Object.keys(SENTENCE)) {
        if (cur?.[k] !== next?.[k]) emit(owner, arrow(SENTENCE[k], cur?.[k], next?.[k]))
      }
    } else if (key === 'rules') {
      if (cur?.damageTrack !== next?.damageTrack) emit(owner, arrow('Damage track rule', cur?.damageTrack, next?.damageTrack, onOff))
      if (cur?.stress !== next?.stress) emit(owner, arrow('Stress rule', cur?.stress, next?.stress, onOff))
    } else if (key === 'wearingArmor') {
      if (cur !== next) emit(owner, arrow(TOP.wearingArmor, cur, next, yesNo))
    } else if (CHANGED_ONLY.has(key)) {
      if (!same(cur, next)) emit(owner, `${TOP[key]}: changed`)
    } else if (!same(cur, next)) {
      emit(owner, arrow(TOP[key], cur, next))
    }
    halves = { [owner]: [cur, next] }
  }

  // The catch-all: a group whose half differs and has no line still gets one, so "No
  // changes" never sits over a value the import would overwrite.
  for (const [owner, [a, b]] of Object.entries(halves)) {
    if (!same(a, b) && !lines.some((l) => l.owner === owner)) emit(owner, `${TOP[key]}: changed`)
  }
  return lines
}

const currentValue = ({ sheet, meta }, key) => {
  if (key === 'name') return meta.name
  if (ARRAY_KEYS.includes(key)) return sheet[key]
  return plain(sheet[key])
}

// For each group, what bringing it in would change, assuming that group is checked. The
// plan is made for selection ∪ {group}, so the lines describe what apply would write.
// A group reports the values it owns, plus side effects on its partner's half of a split
// field when the partner is not selected: a clamped current, a removed Pool, a discarded
// roll. Only Advancement and Vitals share split fields, so only they cause side effects.
const SPLIT_PARTNER = { advancement: 'vitals', vitals: 'advancement' }

export const summarizeImport = (doc, stores, sections) => {
  const selected = new Set(sections)
  const out = {}
  for (const id of ALL_SECTION_IDS) {
    const plan = planImport(doc, stores, [...new Set([...sections, id])])
    const partner = SPLIT_PARTNER[id]
    const lines = []
    for (const key of FIELD_ORDER) {
      if (!(key in plan)) continue
      for (const { owner, line } of describeField(key, currentValue(stores, key), plan[key])) {
        if (owner === id || (owner === partner && !selected.has(owner))) lines.push(line)
      }
    }
    out[id] = lines
  }
  return out
}
