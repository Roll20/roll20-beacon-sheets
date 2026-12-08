import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { v4 as uuidv4 } from 'uuid'
import { arrayToObject, objectToArray } from '@/utility/objectify'
import { decodeStoredArray, ARRAY_MARKER } from '@/utility/storedArray.js'
import { clampInt } from '@/utility/clamp.js'
// Import cycle (relay.js → handlers.js → drop.js → stores → relay.js): read relay bindings only inside functions, never at module top level.
import { dispatchRef } from '@/relay/relay.js'
import { post } from '@/utility/post.js'
import { createRollTemplate } from '@/rollTemplates/index.js'
import { interpretStatRoll, interpretGuidedRoll, easedSteps, effortCost, rawEffortCost, stressLevels, woundSteps, SITUATIONAL_HINDRANCE_MAX } from '@/dice/rolls.js'
import { guidedRollTemplateData } from '@/rollTemplates/guidedCard.js'
import { recoveryRollTemplateData } from '@/rollTemplates/recoveryCard.js'
import { itemCardTemplateData } from '@/rollTemplates/itemCard.js'
import { encodeRerollArgs } from '@/rollTemplates/reroll.js'
// Contract data, locked to the v3 schema by components/__tests__/contract-enums.test.js,
// which is where every stored enum already lives. enums.js imports nothing, so there is no
// cycle back into the stores.
import { DAMAGE_TRACK_STEPS } from '@/components/enums.js'

// The nine contract arrays, in schema order.
export const ARRAY_KEYS = [
  'skills', 'abilities', 'attacks', 'equipment', 'cyphers',
  'artifacts', 'powerShifts', 'currencies', 'arcs'
]

// Default rows are schema-valid (every `name` has minLength 1), no _id —
// callers stamp one at creation (beacon-mapping §3.2).
export const rowFactories = {
  skills: () => ({ name: 'New skill', rating: 'practiced', pool: null, asset: 0, isProficiency: false, source: '', description: '' }),
  abilities: () => ({ name: 'New ability', cost: null, pools: [], enabler: false, activation: '', source: '', description: '', stressCost: null }),
  attacks: () => ({ name: 'New attack', pool: 'might', weaponClass: 'light', damage: 0, skillRating: 'practiced', range: null, modifier: null, notes: '' }),
  equipment: () => ({ name: 'New equipment', level: null, quantity: 1, notes: '' }),
  cyphers: () => ({ name: 'New cypher', displayName: '', level: null, cypherKind: null, power: null, activated: false, description: '' }),
  artifacts: () => ({ name: 'New artifact', level: null, depletion: null, form: '', description: '' }),
  powerShifts: () => ({ name: 'New power shift', shifts: 1, description: '' }),
  currencies: () => ({ name: 'New currency', amount: 0 }),
  arcs: () => ({ name: 'New arc', description: '', steps: [] })
}

// The recovery track's standard four boxes, in book order (order is positional
// rest duration — beacon-mapping §3.3). A factory, not a shared constant: slot
// objects are mutated in place by the checkboxes.
export const STANDARD_SLOT_KINDS = ['action', 'tenMinutes', 'oneHour', 'tenHours']
export const defaultRecoverySlots = () =>
  STANDARD_SLOT_KINDS.map((kind) => ({ kind, used: false, note: '' }))

// How long a dropped row stays highlighted (spec ⑥ §4.4, "about two seconds").
export const DROP_HIGHLIGHT_MS = 2000

// What burning a Stress level costs (Magnus, page 128, spec §6.4). It is the price of
// exactly ONE derived level, which is why a single deduction produces both of the
// burn's effects: the task eases a step and the level that would have hindered it is
// gone. Named because four places charge or return it and they must never disagree.
const STRESS_BURN_COST = 3

// The pool an initiative task rolls against (ddd-gouw). Initiative is a Speed task in
// every Cypher edition the sheet carries, so this is the book's answer and not a
// preference — but it is named rather than inlined because rollInitiative tests it
// against the live pools graph, and a literal in both places could be changed one at a
// time. It is NOT a stored field: nothing about initiative reaches the document.
const INITIATIVE_POOL = 'speed'

// What a damage track starts at when a control creates one from nothing. A factory, not a
// shared constant: the pips mutate the object in place. It lives here, beside the other
// document-shape factories, because TWO controls start a track from nothing — the rule
// checkbox in StatusRow and the first pip click in DamageTrack — and a second literal of the
// same three values is a second chance for them to drift (ddd-iohk). WHOLE: not one member is
// nullable, the export validator refuses a partial object with an error naming the missing
// member, and healDamageTrack nulls a malformed one on the way back in.
export const damageTrackSeed = () => ({ step: 'hale', hurtAvailable: false, hurt: false })

// What a Stress object starts at, for the same reason and with the same hazard: the rule
// checkbox in StatusRow and the first plus click in StressTrack both start one from nothing,
// and healStress nulls a partial object outright on the way back in (ddd-iohk).
export const stressSeed = () => ({ points: 0, supernaturalLevels: 0 })

// The five schemaVersion 3 root fields at their defaults (ddd-xrug, spec §7). A factory,
// not a shared constant: rules is an object the checkboxes mutate in place.
//
// These six values ARE the export predicate. A document holding all of them, with every
// ability row's stressCost null, carries nothing version 3 can express, so exporter.js
// emits version 2 and omits them. Changing a default here changes which version every
// existing character exports as, so change both together or the round-trip law on one
// corpus or the other goes red immediately.
export const v3Defaults = () => ({
  rules: { damageTrack: false, stress: false },
  damageTrack: null,
  luck: null,
  stress: null,
  wearingArmor: false
})

const sheetStore = () => {
  // Scalars and nested objects: schema paths verbatim (beacon-mapping §2).
  // Defaults mirror fixtures/valid/blank-tier1.json — pools 10/10/10 and
  // cypherLimit 2 are neutral seeds, wounds 3/3/3 is the book default.
  const blankSentence = () => ({
    descriptor: '', secondDescriptor: '', type: '', focus: '', secondFocus: '', species: ''
  })
  const sentence = ref(blankSentence())
  const tier = ref(1)
  const effort = ref(1)
  const xp = ref(0)
  const storyXp = ref(0)
  const resourcePoints = ref(0)
  const rank = ref(null)
  const advancement = ref({ stats: false, effort: false, edge: false, skill: false, other: false })
  const pools = ref({
    might: { current: 10, max: 10, edge: 0 },
    speed: { current: 10, max: 10, edge: 0 },
    intellect: { current: 10, max: 10, edge: 0 }
  })
  const recovery = ref({ bonus: 1, slots: defaultRecoverySlots() })
  const wounds = ref({
    minor: { current: 0, max: 3 },
    moderate: { current: 0, max: 3 },
    major: { current: 0, max: 3 }
  })
  const shield = ref(null)
  const armor = ref(0)
  const armorModifiers = ref('')
  const cypherLimit = ref(2)
  const genre = ref('')
  const subgenre = ref('')
  const portraitUrl = ref('')

  // schemaVersion 3 (ddd-xrug). Carried and persisted whether or not the sheet renders
  // them: phase 1 renders rules and damageTrack only, and dropping luck, stress or
  // wearingArmor here would mean an import followed by an export deleted a player's Luck
  // Pool (spec §2).
  const v3 = v3Defaults()
  const rules = ref(v3.rules)
  const damageTrack = ref(v3.damageTrack)
  const luck = ref(v3.luck)
  const stress = ref(v3.stress)
  const wearingArmor = ref(v3.wearingArmor)

  const skills = ref([])
  const abilities = ref([])
  const attacks = ref([])
  const equipment = ref([])
  const cyphers = ref([])
  const artifacts = ref([])
  const powerShifts = ref([])
  const currencies = ref([])
  const arcs = ref([])

  const background = ref('')
  const notes = ref('')

  // Sheet-local state: outside the contract (beacon-mapping §4).
  // ui is a PRESENTATION branch, not a contract path: dehydrate() ships it alongside
  // the contract paths and hydrate() merges it back, so the two segment keys,
  // guidedRoll and theme persist per character without touching
  // cypher-character.schema.json or the exported document (exporter.js never reads
  // ui). Spec amendment 6; spec ⑦ §2.3 for the activeTab -> two-key replacement.
  const ui = ref({
    characterSegment: 'skills',
    kitSegment: 'attacks',
    guidedRoll: false,
    theme: 'base',
    // Item cards only. Roll cards stay public whatever this says — a sheet whose
    // rolls could go silent would be a different feature (item-contents spec §5).
    whisperItemCards: false
    // settingsSeen (ddd-wqx6) is deliberately NOT defaulted here. App adds it the first
    // time a brand-new character opens, and adding it is what changes the dehydrated
    // document so the relay persists a ui branch. A default would change every existing
    // character's payload, which appStore.dehydrate.test.js forbids (NPC spec §5.2).
  })

  // A WHITELIST, not a spread. spec ⑦ §5 drops ui.activeTab rather than mapping it,
  // and `{...ui.value, ...s.ui}` would defeat that: a pre-bead-2 character's stored
  // activeTab would merge straight back in, and since dehydrate() ships ui wholesale
  // it would be re-persisted forever. Unknown keys from a future sheet version are
  // dropped for the same reason — this branch is owned here, not by the payload.
  const UI_KEYS = ['characterSegment', 'kitSegment', 'guidedRoll', 'theme', 'whisperItemCards', 'settingsSeen']

  // Whether the last hydrated document carried a ui branch (ddd-wqx6). Not persisted.
  // Written by the app store's hydrateStore, which also sees the no-attributes case that
  // hydrate() never receives. Defaults true so a store nothing has hydrated, as in
  // tests, reads as an existing character.
  const hasStoredUi = ref(true)

  const arrays = { skills, abilities, attacks, equipment, cyphers, artifacts, powerShifts, currencies, arcs }

  const addRow = (key) => {
    arrays[key].value.push({ _id: uuidv4(), ...rowFactories[key]() })
  }
  const removeRow = (key, id) => {
    const i = arrays[key].value.findIndex((r) => r._id === id)
    if (i >= 0) arrays[key].value.splice(i, 1)
  }

  // Compendium drop (spec ⑥ decision 8). The only write path a drop has: a fresh _id, the
  // row factory, then the payload's item over the top.
  //
  // The factory is what makes the row COMPLETE (ddd-xrug). A drop payload is authored
  // against contract version 2, whose ability branch has no stressCost and forbids extra
  // keys, so a valid ability drop cannot carry one. Spread only the item and the row is
  // short a key the v3 schema requires, and the player's next export is refused.
  //
  // The order is what keeps the page authoritative, and it costs nothing: the payload
  // schema requires every key of its item shape, so a valid payload wins all of them and
  // the factory reaches only the keys that shape does not have.
  //
  // structuredClone so the store shares no object with the parsed payload (§5 "Row copy").
  const addDroppedRow = (list, item) => {
    const _id = uuidv4()
    arrays[list].value.push({ _id, ...rowFactories[list](), ...structuredClone(item) })
    return _id
  }

  // Drop feedback. TRANSIENT, like rollerStat: never in dehydrate(), never exported.
  // Each notice and each announcement carries a sequence number, so the same words
  // twice are still two changes that DropNotice renders and a screen reader announces.
  const dropNotice = ref(null)
  const dropAnnouncement = ref({ seq: 0, text: '' })
  const dropHighlightId = ref(null)
  let noticeSeq = 0
  const showDropNotice = (message) => {
    noticeSeq += 1
    dropNotice.value = { seq: noticeSeq, message }
  }
  const dismissDropNotice = () => {
    dropNotice.value = null
  }
  const announceDrop = (text) => {
    dropAnnouncement.value = { seq: dropAnnouncement.value.seq + 1, text }
  }
  // The timer clears only the id it set, so an older drop's timer cannot remove a newer
  // drop's highlight (§5 "Rapid drops").
  const highlightDroppedRow = (id) => {
    dropHighlightId.value = id
    setTimeout(() => {
      if (dropHighlightId.value === id) dropHighlightId.value = null
    }, DROP_HIGHLIGHT_MS)
  }

  // Post one row's contents to chat (item-contents spec §4.1). The per-list field
  // wording lives in the segment's `contents` descriptor; the shared projection rules
  // live in itemCard.js. This is the seam between them and owns neither.
  const postItem = (list, contents) =>
    post(createRollTemplate({ itemCard: itemCardTemplateData(list, contents) }), {
      whisper: ui.value.whisperItemCards
    })

  // Quick roll: 1d20 on a stat. Reports the ladder; NEVER deducts pool points.

  const rollStat = async (statName) => {
    const { results, messageId } = await dispatchRef.value.roll({ rolls: { [statName]: '1d20' } })
    const die = results[statName].results.rolls[0].results[0]
    const stat = statName.charAt(0).toUpperCase() + statName.slice(1)
    return post(createRollTemplate({
      statRoll: { stat, ...interpretStatRoll(die) },
      reroll: encodeRerollArgs({ k: 'stat', key: statName, stat, dice: [die] })
    }), { messageId })
  }

  // Recovery roll (ddd-5v9; tier inference dropped by ddd-4uhf): recoveries
  // can be used in ANY order — owner ruling — so the card never guesses which
  // slot is being spent. 1d6 + bonus; the card carries the full three-tier
  // wound-removal summary instead. The rollStat shape, not rollGuided's:
  // nothing is mutated — the slot checkboxes stay player-owned manual state —
  // and the bonus is snapshotted BEFORE the await so a mid-flight edit cannot
  // rewrite the card.
  //
  // ddd-xrug.1: the Lucky descriptor refreshes the Luck Pool alongside a recovery, and
  // the card carries that rule rather than applying it, because this function learns no
  // number — the player distributes the points. See recoveryCard.js, and ddd-aqh3 for
  // the bead that would give the line a figure to report.
  //
  // Snapshotted BESIDE the bonus and for the same reason: the card describes the
  // character who rolled, so a hydrate that renames or removes the Pool mid-flight
  // cannot reword a card for a recovery already made. Both fields come from ONE read of
  // the live object, so a hydrate replacing it cannot pair one document's name with
  // another's maximum, and null for a character with no Luck Pool — which is every
  // current-edition one, and the card renders it as no line at all.
  const rollRecovery = async () => {
    const bonus = recovery.value.bonus
    const liveLuck = luck.value
    const luckSnapshot = liveLuck ? { name: liveLuck.name, max: liveLuck.max } : null
    const { results, messageId } = await dispatchRef.value.roll({ rolls: { recovery: '1d6' } })
    const die = results.recovery.results.rolls[0].results[0]
    return post(createRollTemplate({
      recoveryRoll: recoveryRollTemplateData({ die, bonus, luck: luckSnapshot }),
      reroll: encodeRerollArgs({ k: 'recovery', bonus, luck: luckSnapshot, dice: [die] })
    }), { messageId })
  }

  // Guided roller (spec ③ + ddd-669y). rollerStat / rollerSkillId /
  // rollerSession are transient UI state — deliberately NOT in dehydrate():
  // a half-open roller must never persist or export.
  //
  // rollerStat alone can no longer express "open": a poolless skill's entry
  // (ddd-669y) opens the roller with NO stat chosen, so the open predicate is
  // rollerOpen and every "an open roller owns the session" guard reads it.
  // rollerSession is the modal's remount key — bumped once per OPEN, stable
  // within one, because the modal's own pool select now writes rollerStat
  // mid-open and a rollerStat-keyed modal would remount and wipe its state on
  // every pool change.
  const rollerStat = ref(null)
  const rollerSkillId = ref(null)
  // ddd-keb3: the same transient shape for the per-attack entry. Mutually exclusive
  // with rollerSkillId in practice — each entry point refuses while the other's
  // roller is open — and part of the open predicate for the same reason skillId is:
  // an attack whose pool is illegal opens with NO stat.
  const rollerAttackId = ref(null)
  // ddd-gouw: a fourth way in, and the same transient shape. A BOOLEAN rather than an id
  // because the contract carries no initiative anywhere — the only mention in the whole
  // schema is a note on an ability's `activation` string — so there is no row to point at
  // and nothing is stored, exported or validated for this.
  //
  // In the open predicate for the reason rollerSkillId is: hydrate never validates the
  // pools graph, so a document with no `speed` opens with NO stat, and rollerStat alone
  // could then not express "open". The modal would not mount AND the other entry points
  // would fall straight through it into a quick roll.
  const rollerInitiative = ref(false)
  const rollerSession = ref(0)
  const rollerOpen = computed(() =>
    rollerStat.value !== null || rollerSkillId.value !== null ||
    rollerAttackId.value !== null || rollerInitiative.value
  )

  const rollIntent = (statName) => {
    // An open roller owns the session UNCONDITIONALLY (4th audit F2): the
    // guard sits above the toggle branch, so even a hydrate flipping the
    // toggle off mid-open cannot let an intent fall through to a free quick
    // roll behind the modal — and the session-keyed modal never sees a
    // truthy→truthy stat swap that would reuse stale transient state (3rd
    // audit F8).
    if (rollerOpen.value) return
    if (ui.value.guidedRoll) {
      rollerSession.value += 1
      rollerStat.value = statName
      return
    }
    return rollStat(statName)
  }

  // Per-skill entry (ddd-669y): opens the guided roller REGARDLESS of the
  // ui.guidedRoll setting — an explicit per-row button is its own opt-in, the
  // setting only governs what a bare pool click means. The skill's pool
  // preselects when it has one (changeable in the modal — owner ruling);
  // poolless skills open with no stat and the modal gates Roll until one is
  // picked. Proficiencies never roll (MCG §3.6): the row hides the button,
  // and this guard holds when a stale id arrives anyway.
  const rollSkill = (skillId) => {
    if (rollerOpen.value) return
    const row = skills.value.find((r) => r._id === skillId)
    if (!row || row.isProficiency) return
    rollerSession.value += 1
    rollerSkillId.value = skillId
    // Only a LEGAL pool preselects (audit P2): hydrate preserves out-of-enum
    // pool values by design (ddd-9ir), and handing one to rollerStat would
    // enable Roll against a pool that does not exist — rollGuided then throws,
    // and a prototype key like __proto__ would even resolve to an inherited
    // object. Object.hasOwn against the live pools graph, the poolLabel shape;
    // an unknown pool opens on the sentinel and the player picks.
    rollerStat.value = typeof row.pool === 'string' && Object.hasOwn(pools.value, row.pool) ? row.pool : null
  }

  // Per-attack entry (ddd-keb3). rollSkill's shape: an explicit per-row button is
  // its own opt-in, so it ignores ui.guidedRoll, and an open roller owns the
  // session. Unlike skills there is no exclusion — every attack rolls.
  //
  // attack.pool has NO null branch in the schema, so null, '' or a stray value is
  // ILLEGAL data rather than a legal absence (ddd-644, where it was invisible: a
  // blank select and a dropped card field). It opens on the sentinel with Roll
  // gated, and the modal says why.
  const rollAttack = (attackId) => {
    if (rollerOpen.value) return
    const row = attacks.value.find((r) => r._id === attackId)
    if (!row) return
    rollerSession.value += 1
    rollerAttackId.value = attackId
    rollerStat.value = typeof row.pool === 'string' && Object.hasOwn(pools.value, row.pool) ? row.pool : null
  }

  // Initiative entry (ddd-gouw). Initiative is a Speed task, so the ROLL was always
  // possible from the Speed pool's own d20 — what was missing is that the player had to
  // know that, cross to the other side of the sheet mid-combat, and read a chat card
  // headed "Speed Roll" that never said initiative. rollSkill's shape: an explicit button
  // is its own opt-in, so it ignores ui.guidedRoll, and an open roller owns the session.
  //
  // The pool PRESELECTS and stays changeable in the modal (the pool-changeable ruling),
  // and only when it legally exists — the rollSkill rule, because hydrate applies no enum
  // validation to the pools graph and a stat naming no real pool makes rollGuided throw.
  // No skill preselects: skill names are free text, so matching on the word "initiative"
  // would pick a skill the player never chose (owner, 2026-10-29). They pick from the
  // roller's own list, as they do for any other task.
  const rollInitiative = () => {
    if (rollerOpen.value) return
    rollerSession.value += 1
    rollerInitiative.value = true
    rollerStat.value = Object.hasOwn(pools.value, INITIATIVE_POOL) ? INITIATIVE_POOL : null
  }

  // The roller owns pool costs (spec ① decision). Concurrency policy (audit
  // passes 2–3): the spend is RESERVED synchronously at commit — no await
  // sits between the affordability check and the deduction, so the check can
  // never go stale and the card reports reservation-time truth. Affordability
  // is checked against min(current, max): PoolCard clamps its fields
  // independently, so current > max sheets exist and must not fund Effort
  // with phantom points (3rd audit F2). Since ddd-xrug.1 that domain is widened
  // by the Luck allocated to this action, and the reservation takes only the stat
  // Pool's SHARE of the cost — still never negative, on BOTH branches of the split
  // and for two different reasons. Where the cost exceeds the allocation, poolCost
  // is cost − luckAllocated and the refusal above has already established
  // cost ≤ available + luckAllocated, so poolCost ≤ available. Where it does not,
  // poolCost is 0 and the subtraction moves nothing — which is the branch that keeps
  // the property true of a corrupt sheet whose `available` is itself negative, where
  // poolCost ≤ available is FALSE and nothing is written anyway. The refund and the
  // re-deduction move that same share, and Luck's own two helpers move Luck's.
  // The refund is an exact reversal, but an upward edit of that same
  // object mid-flight can leave current above max afterward — tolerated,
  // like any hand-edited overfull pool. If a mid-flight hydrate replaced
  // the pools graph, the refund is SKIPPED — the newer write wins, like any
  // sheet field (3rd audit F5). Promise.race cannot cancel a Beacon
  // dispatch, so a timeout refunds AND stays subscribed: dice (or an
  // auto-success card) settling late re-deduct and finish, keeping "dice
  // rolled ⇔ points spent" eventually consistent (3rd audit F1). A natural
  // 20 refunds the spend (book rule, 3rd audit F3); a failed post after real
  // dice undoes nothing — the dice hit the table. A burned Stress level (ddd-xrug)
  // rides this same reservation and parts company on two of the six paths: a natural
  // 20 never returns it, so the late-settlement re-deduction is unconditional where
  // the pool's is gated. Luck (ddd-xrug.1) rides it too and does the OPPOSITE — its
  // points are Effort points, so it follows the pool on every row, the natural 20
  // included. The full matrix sits beside the six helpers below.
  // (Known, out of scope: the
  // spec ② relay debounce can persist a stale pre-hydrate snapshot — a
  // sheet-wide pre-existing race tracked as ddd-ej2; these writes ride that
  // path by design, like every other field.)
  const ROLL_TIMEOUT_MS = 15000
  const TIMEOUT_ERROR = new Error('dispatch timeout')
  const withTimeout = (promise, ms = ROLL_TIMEOUT_MS) => {
    let timer
    return Promise.race([
      promise,
      new Promise((_, reject) => { timer = setTimeout(() => reject(TIMEOUT_ERROR), ms) })
    ]).finally(() => clearTimeout(timer))
  }

  // ddd-bwb8. The most steps wounds can hinder a roll by, read by the roller and by
  // rollGuided so the two share one answer. 0 under the damage-track rule, which replaces
  // the wound boxes on the sheet and leaves whatever they held where nobody can clear it.
  const woundHindranceMax = computed(() => (rules.value.damageTrack ? 0 : woundSteps(wounds.value)))

  const rollGuided = async ({ stat, skillId = null, attackId = null, initiative = false, assets = 0, effortLevels = 0, damageEffortLevels = 0, difficulty = null, stressHindrance = 0, situationalHindrance = 0, woundHindrance = 0, armorHindered = false, burnStress = false, luckSpend = 0 }) => {
    // Resolution-boundary clamps (the modal mirrors both, but no caller may
    // exceed them): Effort ≤ the character's Effort stat; difficulty 0–10.
    // Policy: silent normalization — the card is built from the clamped
    // values, so chat always shows what was actually charged.
    //
    // ddd-keb3: attack Effort and damage Effort are ONE ladder capped at the
    // Effort stat (owner ruling, book). Attack Effort is taken first and damage
    // Effort gets what is left, so an over-ask normalizes downward instead of
    // charging for levels the character cannot apply.
    const levels = Math.min(Math.max(effortLevels, 0), effort.value)
    const damageLevels = attackId === null
      ? 0
      : Math.min(Math.max(damageEffortLevels, 0), Math.max(effort.value - levels, 0))
    const diff = difficulty === null ? null : Math.min(Math.max(Math.floor(difficulty) || 0, 0), 10)

    // ---- Old Gods of Appalachia: the Luck Pool (ddd-xrug.1, spec §4) ----
    //
    // "When spending points from any other Pool, you can take one, some, or all of the
    // points from your Luck Pool first" (the Lucky descriptor). THREE names, one concept,
    // on purpose, exactly as the Stress burn below keeps burnStress / burn / burnedStress
    // apart: `luckSpend` is the allocation a caller ASKED for, `luckAllocated` is the
    // store's resolved answer, and `luckCharged` further down is what Luck actually paid.
    // Keeping them distinct is what makes an over-ask impossible to deduct. Do not unify.
    //
    // The OBJECT is captured by reference here, like stressObj below, and both deductions
    // are made through it: everything from this clamp to the two deductions is
    // synchronous, so a concurrent hydrate can neither make them land on different
    // documents nor make the clamp disagree with the charge.
    const luckObj = luck.value
    // The affordability domain the stat Pool already uses, min(current, max), plus the
    // floor the stat Pool does not need: `luck` is a stored object hydrate heals only to
    // the schema's types, so 9 of 3 must read 3, and −4 of 3 must read 0 — without the
    // Math.max a corrupt stored value would SUBTRACT from what the action can be paid
    // with and hand the stat Pool a bill larger than the cost. The modal's own
    // luckAvailable (RollerModal.vue) computes the same min/max domain, and neither side
    // may restate THAT differently. The integer guard below is this side's alone, and the
    // paragraph introducing it says why. The modal carries one gate this cannot need — a
    // stat naming no real pool — because this function THROWS `rollGuided: unknown pool`
    // below, above every deduction, where the modal has no refusal to fall back on and its
    // ceiling of 0 is the whole guard.
    //
    // luck.edge enters nothing, here or anywhere: Edge is subtracted once, from the STAT
    // Pool's own edge, before the split (spec §3.3).
    //
    // Number.isInteger on BOTH numbers this expression reads, STORE-SIDE ONLY. The
    // asymmetry is named here rather than denied: the modal's own luckAvailable carries no
    // integer guard at all, which makes Luck the one resource in this reservation guarded
    // on a single side. Its Stress twin really is mirrored — the burn's Number.isInteger a
    // few lines below has its counterpart in the modal's hindranceCeiling, which puts the
    // same unvalidated `points` through stressLevels.
    //
    // The guard is here because every clamp in this expression propagates a NaN rather than
    // stopping it — Math.min and Math.max both do — so a NaN on either field would run
    // through luckAllocated and luckCharged into `poolCost`, be subtracted from the STAT
    // Pool, and be written to the stored document. `luck` is a stored object, which is the
    // same reason the Stress guard exists.
    //
    // One side is enough, and the modal must NOT gain a second copy. The path is
    // unreachable from production: healLuck nulls the whole object unless current, max and
    // edge are all integers, LuckPool.vue normalizes every field through clampInt, and the
    // import path only ever writes a document the generated validator accepted. Forced
    // anyway, nothing is mischarged — a guard reading 0 puts the reservation on exactly the
    // path a null Luck Pool already takes, where Luck is never touched and the stat Pool is
    // charged either the whole real cost or nothing at all. Adding the guard to the modal
    // would be a behaviour change on an unreachable path made to keep a comment true,
    // which is backwards.
    const luckAvailable = luckObj === null ||
      !Number.isInteger(luckObj.current) || !Number.isInteger(luckObj.max)
      ? 0
      : Math.max(0, Math.min(luckObj.current, Math.max(luckObj.max, 0)))
    // Normalized by clampInt's own convention (utility/clamp.js), the project's shared
    // numeric rule, and THEN bounded: Infinity survives the floor and is stopped by the
    // bound, so both steps are load-bearing. The contract requires integers on all three
    // Luck number fields, and a fractional or NaN charge would reach the stored document.
    const luckAllocated = Math.min(clampInt(luckSpend), luckAvailable)

    // Resolved ABOVE the unknown-pool throw below (round-1 plan audit): a stale
    // attack id arriving with an unusable stat must return this structured refusal,
    // which the modal explains in its own words, rather than throwing into the
    // generic "Roll failed" path. Nothing has been reserved at this point.
    const attackRow = attackId === null ? null : (attacks.value.find((r) => r._id === attackId) ?? null)
    if (attackId !== null && !attackRow) return { ok: false, reason: 'attack-missing' }

    // ddd-wc3. Same class as the modal's lookup, one layer down and worse: an
    // ABSENT stat throws on pool.edge below, but a PROTOTYPE key returns a truthy
    // Function and the whole roll goes quietly NaN — two failure modes for one
    // bad input, and the quiet one is the resolution boundary charging Effort
    // against a pool that does not exist. Loud is right HERE (the modal keeps its
    // zero fallback, because a modal that cannot render is worse than one showing
    // an empty pool): this throws above every deduction, so the modal's
    // defence-in-depth catch reports "Roll failed — no points spent" truthfully.
    if (!Object.hasOwn(pools.value, stat)) throw new Error(`rollGuided: unknown pool ${stat}`)

    // Snapshot everything the card will render: after the awaits below, live
    // objects may have been replaced or edited.
    const pool = pools.value[stat]
    const edge = pool.edge
    const poolMax = pool.max
    // The damage-track rule is snapshotted like every other figure the card renders
    // (ddd-xrug). Read live inside cardFor it would let a table toggling the rule
    // mid-roll strip the nudge off a spend that really did empty a Pool, or add one
    // to a roll made under the other rules. The card reports commit-time truth.
    const trackOn = rules.value.damageTrack
    // The Stress rule is snapshotted for the same reason, and used the same way: a table
    // toggling it mid-roll must not rewrite a card for a spend already made.
    const stressRule = rules.value.stress
    const available = Math.min(pool.current, Math.max(poolMax, 0))
    // Attack mode ignores skillId — the attack row's own skillRating is its
    // training term, and the modal shows no skill picker.
    const row = attackId !== null || skillId === null ? null : (skills.value.find((r) => r._id === skillId) ?? null)
    const skill = row ? { name: row.name, rating: row.rating } : null
    // The attack is snapshotted like everything else the card renders: after the
    // awaits below the row may have been renamed, re-pointed or replaced by a
    // hydrate, and the card must report commit-time truth. The modifier is copied
    // rather than referenced for the same reason — it is a nested object the
    // editor mutates in place.
    const attack = attackRow
      ? {
          name: attackRow.name,
          skillRating: attackRow.skillRating,
          weaponClass: attackRow.weaponClass,
          modifier: attackRow.modifier && typeof attackRow.modifier === 'object'
            ? { ...attackRow.modifier }
            : attackRow.modifier,
          damage: attackRow.damage
        }
      : null
    // ---- The Magnus Archives: Stress (ddd-xrug, spec §6) ----
    //
    // THREE names, one concept, on purpose. `burnStress` is what a caller ASKED for and
    // may be refused; `burn` is the store's resolved answer; `burnedStress` is what
    // easedSteps and the card are TOLD happened. Keeping them distinct is what makes a
    // refused request impossible to print as a spent level. Do not unify them.
    //
    // The stress OBJECT is snapshotted like the pool: the refunds below are guarded by
    // its identity, so they need the object this roll actually charged, not whatever a
    // concurrent hydrate has put in its place.
    const stressObj = stress.value
    // Refused silently — the existing normalization policy — when the rule is off, when
    // there is no object to charge, or when the stored points cannot pay a whole level.
    // The card is built from what was actually charged, so an unhonoured request leaves
    // no trace. `points` is a stored value hydrate never validates, hence Number.isInteger
    // here as well as inside stressLevels.
    const burn = burnStress === true && stressRule && stressObj !== null &&
      Number.isInteger(stressObj.points) && stressObj.points >= STRESS_BURN_COST
    // The ceiling is a LEVEL count, and the burn is subtracted from the level rather than
    // its 3 points from the points: stressLevels is the guard that keeps an unvalidated
    // stored value out of the arithmetic (an inline Math.floor('9' / 3) reads 3, and
    // Math.floor('x' / 3) reaches easedSteps as NaN, where interpretGuidedRoll calls every
    // roll — natural 20 included — a failure after the Effort has left the pool), and
    // doing the subtraction in points would hand it a coerced number instead.
    //
    // Gated on the rule, so the ceiling is 0 while it is off. The modal only renders the
    // stepper under the rule, which makes this read as redundant — it is not. This is the
    // resolution boundary, where the standing policy is that the modal mirrors the clamps
    // and no caller may exceed them, and `rules.stress` false beside a live `stress`
    // object is schema-legal data (exporter.test.js:145).
    const hindranceCeiling = stressRule
      ? Math.max(0, stressLevels(stressObj?.points) - (burn ? 1 : 0))
      : 0
    // Clamped like `levels` above. The inner Math.max is defence in depth only: easedSteps
    // and easesLine both clamp a negative themselves, so no test here can tell the two
    // spellings apart — that proof lives in rolls.test.js and guidedCard.test.js, which
    // own the clamp. The Math.min is this layer's own rule and is proven here.
    const hindrance = Math.min(Math.max(stressHindrance, 0), hindranceCeiling)
    // ddd-hcn3, the situational hindrance, clamped at THIS boundary like every other
    // input: the modal mirrors the bound and no caller may exceed it. Unlike the Stress
    // ceiling above, this one does not move with the document — it is the sheet's own
    // bound on a GM's call, so the ceiling is the same number on every roll.
    //
    // Math.floor() || 0 spelt exactly like `diff` above, and for the same reason: a clamp
    // on magnitude alone is not a clamp on TYPE. 2.5 would survive a bare Math.min/max and
    // post "Hindered 2.5: situation −2.5", and NaN would survive as NaN, where
    // interpretGuidedRoll's `base.beats >= effective` is false for every comparison —
    // the every-roll-a-failure shape this file warns about in four other places. The modal
    // can reach neither, its ref being an integer bounded by its own stepper, so this
    // guards the direct caller the comment above promises to guard (2026-10-29 review).
    const situational = Math.min(Math.max(Math.floor(situationalHindrance) || 0, 0), SITUATIONAL_HINDRANCE_MAX)
    const woundsHinder = Math.min(clampInt(woundHindrance), woundHindranceMax.value)
    // Worn armor hinders Speed-based tasks (Magnus). Gated on the rule too: the toggle
    // lives in the Stress column and the book rule comes with it.
    const armor = armorHindered === true && stressRule && wearingArmor.value === true && stat === 'speed'
    const eased = easedSteps({
      skillRating: attack ? attack.skillRating : (skill?.rating ?? null),
      weaponClass: attack?.weaponClass ?? null,
      modifier: attack?.modifier ?? null,
      assets,
      effortLevels: levels,
      stressHindrance: hindrance,
      situationalHindrance: situational,
      woundHindrance: woundsHinder,
      armorHindered: armor,
      burnedStress: burn
    })
    // The impaired damage-track surcharge (ddd-khaj): one extra point PER LEVEL of Effort.
    // Gated on the FLAG, not on the object — the column is hidden while the flag is false
    // and charging for an invisible state would be a mystery. A direct comparison, never a
    // map lookup: all three cost functions propagate NaN (maxAffordableEffort included,
    // because Math.min and Math.max both do), and there is no benign fallback downstream
    // — a NaN cost is deducted from the pool and written to the stored document.
    const surcharge = trackOn && damageTrack.value?.step === 'impaired' ? 1 : 0
    // One ladder for the whole action, Edge subtracted once (book): two levels
    // split between hitting and damage cost 5, not 3 + 3.
    const rawCost = rawEffortCost(levels + damageLevels, surcharge)
    const cost = effortCost(levels + damageLevels, edge, surcharge)
    // The card needs the TOTAL surcharge, never the per-level rate, and takes the base as
    // rawCost - surchargeTotal. Derived by difference from the one function that owns the
    // ladder, so the printed decomposition can never disagree with what the pool paid —
    // including rawEffortCost's own `levels <= 0` branch, where both figures are 0.
    const surchargeTotal = rawCost - rawEffortCost(levels + damageLevels)
    // What this action can be PAID WITH: the stat Pool's affordable points plus the Luck
    // put toward it (ddd-xrug.1). Raising this refusal and splitting the reservation below
    // are ONE change: this alone would charge a whole cost to a Pool that cannot cover it
    // and drive current negative, and the split alone would leave a modal promising Effort
    // this refuses.
    if (cost > available + luckAllocated) return { ok: false, reason: 'insufficient-pool' }

    // The split, in the book's own order — Luck first, the Pool for what is left — with
    // `poolCost + luckCharged === cost` as the invariant every path below depends on.
    // Math.min, because the allocation is a CEILING on what Luck may contribute and not a
    // promise to spend it: a cost of 1 with 3 allocated takes 1. Deducting the allocation
    // instead would take 3 points of Luck to pay a cost of 1.
    const luckCharged = Math.min(luckAllocated, cost)
    const poolCost = cost - luckCharged

    // Reserve — synchronous with the check above; nothing can interleave. The before and
    // after figures bracket the one subtraction, so the pair below can only ever describe
    // this reservation's own effect on the Pool.
    const poolBefore = pool.current
    pool.current -= poolCost
    const poolAfter = pool.current
    // The Luck half of the SAME reservation, in the same synchronous window and through
    // the object captured at the boundary, so the two deductions can never land on
    // different documents. Gated on the CHARGE rather than on `luckObj !== null`, which
    // buys two things: a positive charge implies a positive allocation, which implies a
    // live object with points in it, so the dereference is safe without naming null at
    // all; and a roll that allocated nothing leaves the object untouched instead of
    // writing the same value back into a reactive field the relay would then persist.
    if (luckCharged > 0) luckObj.current -= luckCharged
    // The burn is spent in the SAME synchronous window and BELOW every refusal above: an
    // insufficient-pool or attack-missing return must leave the points untouched.
    if (burn) stressObj.points -= STRESS_BURN_COST
    // Did THIS reservation empty the stat Pool (ddd-xrug)? The card turns the answer into
    // an INSTRUCTION — move one step down the damage track — so it is about what left the
    // Pool and never about what the action cost.
    //
    // `poolCost`, not `cost` (ddd-xrug.1): Luck may have paid the whole cost, and such a
    // roll leaves the Pool exactly as it found it. `cost > 0 && poolAfter === 0` was
    // correct only while `cost > available` refused first, which made a nonzero cost
    // against an empty Pool unreachable and so made `poolAfter === 0` mean this spend did
    // it; widening that refusal by `luckAllocated` removed the guarantee, and the old
    // spelling then told an Old Gods player to take a step they do not owe on an honoured
    // roll. A zero-cost roll stays silent through the same term, since poolCost ≤ cost.
    //
    // `poolBefore > 0` does not change the VALUE here and is not where the fix lives: the
    // subtraction a line above is exact, so `poolAfter === 0` beside a positive `poolCost`
    // already means the Pool held exactly that share. It is written so both deduction sites
    // ask the same question — above 0 before, 0 after — and because at the OTHER site that
    // term is the load-bearing one: redeductPool floors at 0, so a before-less
    // `poolCost > 0 && current === 0` would fire there for a Pool a concurrent hydrate had
    // already emptied. Keeping it here is also what leaves this site correct if it ever
    // gains that floor.
    //
    // Luck is absent from this answer on purpose, and that absence is the whole of the
    // book's exemption: a Luck Pool at 0 does not count against the damage track. The
    // exemption is only that. It does not suppress a line the stat Pool earned — a roll
    // that empties both prints one line, for the Pool — because read wider it would hand a
    // free step down the track to anyone who spent a single point of Luck.
    //
    // Computed ONCE, here, from the reservation-time pair, and reused by every card on
    // every path below. The refunded on-time path re-reads its Pool figures from whatever
    // object is live, so a hydrate that swapped the pools graph mid-flight leaves a card
    // whose numbers describe the newer document and whose nudge describes the one this
    // roll actually drew from. That residual is deliberate, and it is the same window
    // where refund() is skipped on object identity. Do NOT 'fix' it into a live read: the
    // nudge is an instruction about what THIS roll took out of the Pool, and the live
    // object no longer carries that history.
    const emptiedByReservation = poolCost > 0 && poolBefore > 0 && poolAfter === 0
    // SIX helpers, not three extended ones, because a refund and a re-deduction follow
    // opposite rules and the three resources do not agree about which paths do which.
    //
    // A refund is guarded by object IDENTITY: a concurrent hydrate replaced the object, so
    // the newer write wins and crediting a stranger is worse than skipping (3rd audit F5).
    //
    // `poolCost`, never `cost`: only the stat Pool's SHARE ever left it, and crediting the
    // whole cost back would mint the points Luck paid — on a cost of 3 with 2 from Luck,
    // Might 16 of 13 beside Luck 0 of 3, permanently, on a natural 20.
    const refundPool = () => { if (pools.value[stat] === pool) pool.current += poolCost }
    // Luck's own refund. The PRESENCE of the charge test is what makes this safe for the
    // ordinary no-Luck roll, and its position is incidental — neither operand dereferences
    // anything, `luck.value !== luckObj` compares two possibly-null values and cannot
    // throw, so the two tests may be written in either order. Do not remove it: the default
    // `luck` is null, so for a character with no Luck Pool `luckObj` and `luck.value` are
    // both null, identity SUCCEEDS, and an identity-ONLY guard would reach `luckObj.current`
    // below and dereference null on every natural 20 rolled by a current-edition character
    // — the common case, not an edge one. The identity half is the pool's rule verbatim.
    // `luckCharged`, never `luckAllocated` or `luckSpend`: the allocation is a ceiling, and
    // returning it would hand back points the roll never took.
    const refundLuck = () => {
      if (luckCharged <= 0 || luck.value !== luckObj) return
      luckObj.current += luckCharged
    }
    const refundStress = () => {
      if (burn && stress.value === stressObj) stressObj.points += STRESS_BURN_COST
    }
    // A re-deduction is NOT guarded: late settlement means the roll really happened, so
    // the charge lands on whatever object is live, floored at 0. An identity guard here
    // would make a completed roll free after a timeout plus a hydrate.
    //
    // SIX paths, not four, because the two posting paths fail differently:
    //
    //   path                              pool        luck        stress
    //   auto-success post failure         refund      refund      refund
    //   dice dispatch failure             refund      refund      refund
    //   dice card-post failure            nothing     nothing     nothing
    //   on-time natural 20                refund      REFUND      nothing
    //   late settlement, no natural 20    re-deduct   re-deduct   re-deduct
    //   late settlement, late die 20      nothing     nothing     re-deduct
    //
    // LUCK FOLLOWS THE POOL'S COLUMN, every row. Nothing about it is inferable from the
    // Stress column, which is why it is spelled out here: Luck's points ARE Effort points,
    // the book's natural-20 rule refunds the Effort, and part of that Effort came out of
    // Luck, so row 4 — the one row where the two resources visibly disagree — puts those
    // points back where they were taken from. A burned Stress level is a different kind of
    // thing: the burn happened, and no refund rule reaches it. Reading row 4 the Stress way
    // is the expensive mistake, because it eats a player's Luck silently on the single roll
    // they watch most closely.
    //
    // Row 3 is the one most easily got wrong in the other direction: once the dice have
    // landed the spend stands whatever happens to the card. Row 4 is why the shared
    // refund cannot carry Stress, and row 6 is that same asymmetry on the timeout path —
    // the timeout refunded all three, and only the pool and Luck have a natural-20 refund
    // to net against.
    const redeductPool = () => {
      const live = pools.value[stat]
      // `poolCost`, matching the refund: the share this roll took is the share it owes.
      live.current = Math.max(0, live.current - poolCost) // pool floor 0, whatever happened meanwhile
    }
    // The mirror image of refundLuck: UNGUARDED on identity, exactly like the pool's, so
    // Luck's share lands on whatever object is live, floored at 0 against that object's own
    // value. Returns early when nothing was charged or a hydrate nulled the object — the
    // first of those matters on its own, because `Math.max(0, …)` applied to a roll Luck
    // never paid for would silently REPAIR a corrupt stored negative, and the floor is a
    // floor on the charge, not a correction to the document.
    const redeductLuck = () => {
      const live = luck.value
      if (luckCharged <= 0 || !live) return
      live.current = Math.max(0, live.current - luckCharged)
    }
    const redeductStress = () => {
      const live = stress.value
      // Nothing to charge when a hydrate nulled it — the burn still happened, and
      // stressLine prints the level alone rather than dereferencing the absent figures.
      if (!burn || !live) return
      live.points = Math.max(0, live.points - STRESS_BURN_COST)
    }
    // The card's Stress figures, points and level always from ONE read so they can never
    // disagree. null unless a level was burned, and null when no live object is left.
    const stressPair = () => {
      const live = stress.value
      return burn && live ? { points: live.points, levels: stressLevels(live.points) } : null
    }
    // Reservation-time pair, the pool's own pairing rule (4th audit F3): every card but
    // the late dice one reports this, and that one takes a fresh pair after its own
    // re-deduction, because a reservation-time snapshot there would print points a
    // concurrent edit has already changed.
    const stressAfter = stressPair()
    // The card's Luck figures, current and max always from ONE read of the live object so
    // the two can never come from different snapshots — the pool's own pairing rule (4th
    // audit F3), which `live.current` beside `luckObj.max` would break by reporting a
    // replacement's points against the reservation's maximum. null unless Luck really paid,
    // and null when a hydrate left no live object to report, which luckLine prints as the
    // charge alone rather than dereferencing.
    const luckPair = () => {
      const live = luck.value
      return luckCharged > 0 && live ? { current: live.current, max: live.max } : null
    }
    // Reservation-time pair, like the Stress one: every card but the refunded and late ones
    // reports this, and those take their own fresh pair after the operation that moved Luck.
    const luckAfter = luckPair()

    const statLabel = stat.charAt(0).toUpperCase() + stat.slice(1)
    // The Pool's STORED name, snapshotted here like every other figure the card renders: a
    // player who renamed Luck to Fortune must not read "Luck" in chat, and a rename landing
    // mid-roll must not reword a card for a spend already made. `undefined` when there is no
    // Luck object, which lets the builders' own default stand — and nothing reads it at all
    // unless luckCharged is positive, which implies a live object.
    //
    // A BLANK name takes that same `undefined` route (ddd-rcp0). The contract sets no
    // minimum length, so an empty name imports cleanly and the card the whole table reads
    // printed `Spent 3 — 1 Might, 2 ` with nothing after it. A default parameter only
    // answers `undefined`, so the empty string walked straight past the builders' own
    // 'Luck' default and had to be turned back into an absence here. Trimmed to DECIDE,
    // never to display: whitespace alone is the same blank gap in chat, while a padded name
    // with real characters in it is the author's own and posts as stored.
    const luckLabel = luckObj?.name?.trim() ? luckObj.name : undefined
    // Card pool figures always come as a PAIR from the same snapshot (4th
    // audit F3): reservation-time by default, live-time whenever a branch
    // reports the live current — never reservation-max with live-current.
    //
    // `emptied` joins them for the same reason and is never inferred from shownAfter:
    // each branch answers "was it above 0 before this deduction and 0 after" for
    // itself, so a branch that forgets defaults to no nudge rather than a wrong one.
    //
    // The card's inputs are built once and feed both the card and its Reroll button
    // (ddd-fogl), so a reroll rebuilds from exactly what this card printed. An automatic
    // success has no die to reroll, and the template leaves its button off.
    const cardFor = (interp, { refunded = false, shownAfter = poolAfter, shownMax = poolMax, emptied = false, shownStress = stressAfter, shownLuck = luckAfter } = {}) => {
      const card = {
        statLabel, skill, attack, initiative, assets, effortLevels: levels, damageEffortLevels: damageLevels,
        cost, rawCost, edge, poolAfter: shownAfter, poolMax: shownMax, refunded,
        damageTrack: trackOn, emptied, surchargeTotal, stressRule,
        stressHindrance: hindrance, situationalHindrance: situational, woundHindrance: woundsHinder, armorHindered: armor, burnedStress: burn,
        stressAfter: shownStress,
        // `poolCost`, never `cost`: the stat Pool's share is what left the Pool, and a
        // card claiming the whole cost is the defect these four inputs exist to fix.
        poolCost, luckCharged, luckAfter: shownLuck, luckLabel
      }
      return createRollTemplate({
        guidedRoll: guidedRollTemplateData({ ...card, interp }),
        reroll: encodeRerollArgs({ k: 'guided', key: stat, eased: interp.eased, difficulty: interp.difficulty, card, dice: [interp.die] })
      })
    }

    if (diff !== null && Math.max(0, diff - eased) === 0) {
      const interp = { die: null, beats: null, special: null, eased, difficulty: diff, effective: 0, success: true, autoSuccess: true }
      let posting
      try {
        // Inside try: a SYNCHRONOUS throw from post() must refund like any
        // other failure — never escape with the reservation held (5th audit F3).
        posting = post(cardFor(interp, { emptied: emptiedByReservation }))
        await withTimeout(posting)
      } catch (err) {
        refundPool()
        refundLuck() // matrix row 1
        refundStress()
        // The card may still land after a timeout refund — spend re-applies.
        // Accepted exception (5th audit F2): the card's HTML left with the
        // post at reservation time; late settlement re-deducts the pool but
        // cannot rewrite an already-submitted card — its figures stay the
        // (internally consistent) reservation-time pair.
        // Outer .catch for the same reason as the dice path below: a sync
        // throw from either re-deduction rejects the .then-returned promise.
        // No dice on this path, so there is no natural 20 to net against: all three
        // resources re-deduct unconditionally (matrix row 5).
        if (err === TIMEOUT_ERROR) posting.then(() => { redeductPool(); redeductLuck(); redeductStress() }, () => {}).catch(() => {})
        return { ok: false, reason: 'post-failed' }
      }
      return { ok: true }
    }

    // On-time finish: a natural 20 refunds the spend BEFORE the card is
    // built. Non-refunded cards keep reporting reservation-time truth
    // (documented policy); the nat-20 card reports the pool after its refund.
    const finishRoll = (die, messageId) => {
      const refunded = die === 20 && cost > 0
      // The pool and Luck, never Stress (matrix row 4). The book's refund rule is about
      // Effort points: Luck's share of this cost WAS Effort points and comes back, while
      // the burned level has no equivalent — which is why the shared helper cannot carry
      // Stress, and why Luck cannot be left out of the pair.
      if (refunded) { refundPool(); refundLuck() }
      const live = pools.value[stat]
      // Pool figures AND the Luck pair, both taken after the two refunds above, because
      // both resources were just credited: a reservation-time Luck pair here would report
      // points refundLuck has already given back as still spent. Each is read from whatever
      // object is live — a mid-flight hydrate makes that resource's refund a no-op, and the
      // newer document is what the card should describe.
      //
      // The Stress pair stays the reservation-time one even here, because nothing on this
      // path changed the Stress — the only branch that takes a fresh one is the one that
      // re-deducts.
      const shown = refunded
        ? { shownAfter: live.current, shownMax: live.max, shownLuck: luckPair() }
        : {}
      return post(cardFor(interpretGuidedRoll({ die, eased, difficulty: diff }),
        { refunded, ...shown, emptied: emptiedByReservation }), { messageId })
    }

    let rolling
    let die
    let messageId
    try {
      // Inside try: a synchronous throw refunds too (5th audit F3). A sync
      // throw can never be TIMEOUT_ERROR, so the late-settlement branch
      // below only runs with `rolling` defined.
      rolling = dispatchRef.value.roll({ rolls: { [stat]: '1d20' } })
      const settled = await withTimeout(rolling)
      die = settled.results[stat].results.rolls[0].results[0]
      messageId = settled.messageId
    } catch (err) {
      refundPool()
      refundLuck() // matrix row 2
      refundStress()
      if (err === TIMEOUT_ERROR) {
        // Dice may still land after the timeout refund. Re-deduct and post
        // then — except a late natural 20, which nets to zero: the timeout
        // already refunded, so the pool is never touched again.
        rolling.then(({ results, messageId: lateMessageId }) => {
          const lateDie = results[stat].results.rolls[0].results[0]
          const refunded = lateDie === 20 && cost > 0
          // Read BEFORE the re-deduction (ddd-xrug). redeductPool floors at 0, so a
          // live pool a concurrent hydrate already emptied shows 0 after a
          // re-deduction that took nothing — no line for that one.
          const liveBefore = pools.value[stat].current
          // Luck shares the pool's gate, not Stress's (matrix rows 5 and 6): the timeout
          // refunded Luck too, so a late natural 20 nets to zero for it as well.
          if (!refunded) { redeductPool(); redeductLuck() }
          // UNCONDITIONAL, unlike the pool's (matrix row 6). For the pool a timeout refund
          // plus a natural-20 refund net to zero, so the gate is right there; Stress has no
          // natural-20 refund to net against, and the same skip would leave the burned level
          // RETURNED — contradicting the rule one branch up.
          redeductStress()
          const live = pools.value[stat] // settlement-time pair (4th audit F3)
          return post(cardFor(interpretGuidedRoll({ die: lateDie, eased, difficulty: diff }),
            {
              refunded, shownAfter: live.current, shownMax: live.max,
              emptied: liveBefore > 0 && live.current === 0,
              // Both resources take a FRESH pair here, after their own re-deduction above:
              // a reservation-time pair on this branch would print figures a concurrent
              // edit, a replacement or this very re-deduction has already changed.
              shownStress: stressPair(), shownLuck: luckPair()
            }), { messageId: lateMessageId })
        }, () => {}).catch(() => {})
        // ^ outer catch, not inner: a SYNCHRONOUS throw from post() rejects
        // the .then-returned promise, which an inner .catch on post's own
        // promise would never see (7th audit F4).
      }
      return { ok: false, reason: 'dispatch-failed' }
    }
    try {
      await withTimeout(finishRoll(die, messageId))
    } catch {
      // Card lost but dice hit the table — the spend (or nat-20 refund) stands.
    }
    return { ok: true }
  }

  // Persistence: contract paths at the attributes root + the ui branch.
  const dehydrate = () => ({
    sentence: sentence.value,
    tier: tier.value,
    effort: effort.value,
    xp: xp.value,
    storyXp: storyXp.value,
    resourcePoints: resourcePoints.value,
    rank: rank.value,
    advancement: advancement.value,
    pools: pools.value,
    recovery: recovery.value,
    wounds: wounds.value,
    shield: shield.value,
    armor: armor.value,
    armorModifiers: armorModifiers.value,
    cypherLimit: cypherLimit.value,
    genre: genre.value,
    subgenre: subgenre.value,
    ...Object.fromEntries(ARRAY_KEYS.map((k) => [k, arrayToObject(arrays[k].value)])),
    background: background.value,
    notes: notes.value,
    portraitUrl: portraitUrl.value,
    rules: rules.value,
    damageTrack: damageTrack.value,
    luck: luck.value,
    stress: stress.value,
    wearingArmor: wearingArmor.value,
    ui: ui.value
  })

  // Beacon persistence hardening: Firebase-backed storage drops null-valued
  // keys on write and can hand nested arrays back as numeric-keyed objects,
  // and the VTT host hands them back as '$__$<json>' marker STRINGS in the
  // onInit payload (sandbox ground truth, ddd-bt6). Restore each row to its
  // schema shape — missing fields fall back to the row factory's defaults
  // (which carry the schema's nulls), nested arrays are decoded from any of the three
  // readback shapes by storedArray.js. A complete row passes through unchanged, so
  // import/round-trip behavior is unaffected.
  // ddd-64k3. Twelve nullable fields live INSIDE a row, and normalizeRow's
  // `{ ...defaults, ...row }` below lets the layer's value overwrite the factory's null
  // for every one of them. ddd-wbc established what the layer sends: Firebase drops a
  // null-valued key on write and Roll20's attribute layer hands it back as an EMPTY
  // STRING. So that '' survived hydrate, the export validator refused the document, and
  // there was nothing the player could do on the sheet to repair it — the fields it hits
  // are the ones a player legitimately leaves alone.
  //
  // The heal is that documented readback and NOTHING MORE. '' becomes null; every other
  // stored value passes through untouched.
  //
  // It deliberately does not validate the value against the schema, which is what this
  // fix did first and was wrong. Five of the twelve are enums, and each renders a stored
  // out-of-enum value in a disabled <option> that says what is wrong with it
  // (strayOptions — ddd-9ir, ddd-4s3, ddd-fwr), so the player can see it and fix it.
  // Nulling it is the silent write ddd-9ir rejected. For the two objects it is worse:
  // modifier.direction and depletion.die carry stray options of their own, so nulling the
  // container over one bad member would take the sibling with it, and a depletion die of
  // '1d7' would lose its `chance` as well.
  //
  // An out-of-enum value does still fail the export, and that is DECIDED, not left open.
  // OWNER RULING 2026-10-29: keep showing it. The row keeps displaying the bad value with
  // its warning and the export keeps refusing it, because a refusal naming the field is
  // worth more to the player than a silent blank — and because two of these fields come in
  // pairs, so blanking the container would take the good half with it. This re-affirms
  // ddd-9ir rather than adding to it. Do not widen this heal into a validator; three tests
  // in sheetStore.test.js go red if you do.
  //
  // abilities.stressCost is the twelfth and keeps its own line below rather than joining
  // this list: it shipped with ddd-xrug as a full integer check, it is a number field with
  // no stray option of its own, and narrowing it is not this bead's call.
  //
  // The list was found by enumerating every row field the v3 schema lets be null and
  // diffing that against this table. That is the check to repeat when a field is added:
  // the bead named ten, the schema says twelve, and attacks.weaponClass was the one
  // everybody missed because its factory default is 'light' rather than null, so the
  // absent-key path restores a real value and the field reads as safe.
  const ROW_NULLABLE = {
    skills: ['pool'],
    abilities: ['cost'],
    attacks: ['weaponClass', 'range', 'modifier'],
    equipment: ['level'],
    cyphers: ['level', 'cypherKind', 'power'],
    artifacts: ['level', 'depletion']
  }

  // Three of the twelve are objects, and they take two repairs the nine scalars do not.
  // Both are the same distinction as the '' heal: repair what the player cannot see or
  // cannot reach, leave alone what a row already shows them.
  //
  // A NON-OBJECT container nulls. No editor can render `cost: 5` or `modifier: 5`, and two
  // of them CRASH on it: AbilityCost's mode getter reads any non-null cost as fixed, so
  // editing points threw `TypeError: Cannot create property 'points' on number`, and
  // AttacksSegment's `v-if="row.modifier"` is truthy for 5 while its steps input assigns
  // into `row.modifier.steps`. Both reproduced, not inferred. depletion's 'automatic' is
  // the one legal non-object and is exempt.
  //
  // An UNKNOWN KEY is dropped. additionalProperties is false on all three objects and the
  // exporter copies rows verbatim, so one extra key blocks the export — and unlike a stray
  // enum member it is rendered nowhere, so the player cannot remove it from the sheet.
  // This FILTERS keys and never rebuilds from the enum: every known member keeps whatever
  // it holds, including a depletion die of '1d7' or a modifier with no direction at all.
  // That is deliberate — ddd-44o found a rebuild-from-the-enum silently deleting a stray
  // value, the one member of the ddd-9ir class that lost data.
  //
  // One consequence to know before editing either: the loop runs BEFORE the dropped-points
  // repair below, so by the time that line reads out.cost it is a plain object or null.
  // Its isPlainObject guard is therefore unreachable and carries no test — measured, by
  // reverting it to the old `typeof` check and watching the suite stay green. It stays
  // because a repair should not depend on reading a loop twenty lines above it, and
  // because `cost: []` reaching that line is what used to spread an array into
  // `{ 0: .., points: null }`.
  const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
  const ROW_OBJECT_MEMBERS = {
    cost: ['points', 'plus', 'variable'],
    modifier: ['steps', 'direction'],
    depletion: ['chance', 'die']
  }
  // Object.hasOwn, never `k in v`: the same rule enumLabel follows in enums.js, and for the
  // same reason (ddd-9ir / ddd-5vb). A stored `{"__proto__": {points: 7, plus: true,
  // variable: false}}` has ONE own key, the one this filter exists to strip — but plainClone
  // assigns keys by bracket, and `out['__proto__'] = obj` SETS the prototype rather than
  // creating a property. So `in` finds all three members on the chain, reads them, and
  // writes them back as real own properties: the filter would invent a valid cost out of
  // the junk it was asked to remove, and export it. Measured, with a test.
  const pickKnown = (v, keys) => {
    const out = {}
    for (const k of keys) if (Object.hasOwn(v, k)) out[k] = v[k]
    return out
  }

  const normalizeRow = (key, row) => {
    const defaults = rowFactories[key]()
    const out = { ...defaults, ...row }
    for (const [field, dv] of Object.entries(defaults)) {
      const v = out[field]
      if (!Array.isArray(dv)) continue
      if ((typeof v === 'string' && v.startsWith(ARRAY_MARKER)) || (v && typeof v === 'object')) {
        out[field] = decodeStoredArray(v, dv)
      }
    }
    for (const field of ROW_NULLABLE[key] ?? []) {
      const v = out[field]
      if (v === '') {
        out[field] = null
        continue
      }
      const members = ROW_OBJECT_MEMBERS[field]
      if (!members || v === null) continue
      if (field === 'depletion' && v === 'automatic') continue
      out[field] = isPlainObject(v) ? pickKnown(v, members) : null
    }
    // ability cost is the one nested object with a nullable required member:
    // a dropped cost.points must come back as null, not stay absent. The '' heal above
    // runs first, so `out.cost &&` is no longer the hole it was: an '' cost is null by
    // the time this line reads it. That hole was the ddd-64k3 bug for this field, and it
    // is why a reader who found this repair concluded the whole field was handled.
    if (key === 'abilities' && isPlainObject(out.cost) && out.cost.points === undefined) {
      out.cost = { ...out.cost, points: null }
    }
    // stressCost is a nullable SCALAR inside a row, where `{ ...defaults, ...row }`
    // preserves an incoming '' (ddd-wbc: Roll20 materializes the Firebase-dropped null as
    // an empty string). An absent key already takes the factory's null above.
    if (key === 'abilities' && out.stressCost !== null && !Number.isInteger(out.stressCost)) {
      out.stressCost = null
    }
    return out
  }

  // recovery.slots is the one nested array OUTSIDE the row path (beacon-mapping
  // §3.3), so it needs the same Firebase-readback decoding normalizeRow gives
  // row-nested arrays — plus the schemaVersion-1 migration: attributes written
  // by the v1 sheet carry `used` (four booleans) instead of `slots`. Policy
  // (beacon-mapping §5): hydrate HEALS persisted state — no validator runs
  // here, and an unrecoverable slots value must fall back to the standard four
  // rather than brick the export; strict rejection is the importer's job, not
  // hydrate's.
  const normalizeRecovery = (r) => {
    if (!r || typeof r !== 'object') return undefined
    const bonus = typeof r.bonus === 'number' ? r.bonus : 1
    let slots = decodeStoredArray(r.slots, [])
      .filter((s) => s && typeof s === 'object')
      .map((s) => {
        const { kind = 'action', used = false, note = '' } = s
        return { kind, used, note }
      })
    if (!slots.length && r.used && typeof r.used === 'object') {
      // v1 shape: the four booleans map to the four standard slots, in order.
      slots = STANDARD_SLOT_KINDS.map((kind) => ({ kind, used: r.used[kind] === true, note: '' }))
    }
    return { bonus, slots: slots.length ? slots : defaultRecoverySlots() }
  }

  // ddd-xrug. damageTrack, luck and stress are three more nullable objects in the ddd-wbc
  // family, and they get a STRICTER heal than shield's. A plain-object check alone accepts
  // a PARTIAL object, so `luck: { current: 1 }` would survive hydrate and reach the export
  // validator with no way for the player to repair it from the sheet. (It was stricter in
  // two ways until ddd-zwp3: shield read `typeof s.shield === 'object'`, which also says
  // yes to an array. shield uses this same isPlainObject now.)
  //
  // So each is healed by SHAPE: every member present and of the right type, or null. And
  // rebuilt member by member rather than passed through, so an extra key cannot reach an
  // additionalProperties: false export either.
  //
  // `!Array.isArray(v)` inside isPlainObject is unreachable at the four SHAPE-CHECKED call
  // sites below. With the shape checks in place an array already fails every one of them:
  // an array has no `step`, `current` or `points` when it came from JSON, and the rules
  // branch rebuilds an array into a value identical to the default anyway. It was kept
  // anyway, as defence in depth for the fourth heal someone writes, because a shared helper
  // named isPlainObject that says yes to an array is a trap, and it costs one token.
  //
  // ddd-zwp3 is that fourth heal, and the clause is now load-bearing: hydrate's shield,
  // advancement, pools and wounds have no shape check, so the array clause is the whole fix
  // at those four sites and their test goes red without it. The sentence this paragraph
  // used to end with, that no test can be written that fails without the clause, was true
  // when it was written and is now false.
  //
  // Nulling a partial object does lose it, and that is still the right trade. hydrate
  // HEALS persisted state, and a partial object cannot have come from this sheet's own
  // dehydrate(). Neither dehydrate nor hydrate runs a validator, so no save is at stake
  // here. The real choice is between silently dropping the field and an export refusal
  // that names the missing member AND where to rebuild it: useImportExport.js validates
  // the export, and fieldLabels.js labels a `/luck/max` error by field and places it in
  // the Luck Pool panel. All three of these objects have an editor behind them now —
  // phase 2 took the broad `luck` entry out of NO_EDITOR_PATTERNS and phase 3 took
  // `stress` and `wearingArmor` — so the refusal sends the player somewhere real. While
  // phase 1 suppressed all three it would have named a dead end, which is the stronger
  // version of this argument and no longer the one that applies.
  //
  // The stronger reason to null is that not one member of the three is nullable. They are
  // one enum string, two booleans, five integers and two strings, every one required. So
  // the only documented way a stored value loses a key, Firebase dropping a null on write,
  // cannot produce a partial object here. The partial branch guards an undocumented
  // corruption mode rather than a known one. shield sets the precedent by nulling.
  const int = (v) => Number.isInteger(v)
  const healDamageTrack = (v) =>
    isPlainObject(v) && DAMAGE_TRACK_STEPS.includes(v.step) &&
    typeof v.hurtAvailable === 'boolean' && typeof v.hurt === 'boolean'
      ? { step: v.step, hurtAvailable: v.hurtAvailable, hurt: v.hurt }
      : null
  const healLuck = (v) =>
    isPlainObject(v) && int(v.current) && int(v.max) && int(v.edge) &&
    typeof v.name === 'string' && typeof v.description === 'string'
      ? { current: v.current, max: v.max, edge: v.edge, name: v.name, description: v.description }
      : null
  const healStress = (v) =>
    isPlainObject(v) && int(v.points) && int(v.supernaturalLevels)
      ? { points: v.points, supernaturalLevels: v.supernaturalLevels }
      : null

  // ddd-7ub. Deep copy of a contract document: plain objects and arrays rebuilt,
  // everything else passed through. Deliberately not JSON.parse(JSON.stringify(...)),
  // which would DROP undefined-valued keys — normalizeRow distinguishes a present
  // `cost.points: undefined` from an absent one — and not structuredClone, which
  // refuses Proxies. The contract document is finite and acyclic by schema, so the
  // recursion needs no cycle guard.
  const plainClone = (value) => {
    if (Array.isArray(value)) return value.map(plainClone)
    if (value === null || typeof value !== 'object') return value
    const out = {}
    for (const key of Object.keys(value)) out[key] = plainClone(value[key])
    return out
  }

  const hydrate = (snapshot) => {
    if (!snapshot) return
    // ddd-7ub. The snapshot arriving here is the SAME object the Beacon SDK holds in
    // dispatch.characters[id].attributes, and the SDK's actionHandler merges host
    // changes into it with lodash/merge, which MUTATES its destination in place
    // (actionHandler.js:57). Assigning s.pools — or advancement/wounds/shield, or any
    // nested object inside a row — straight into a ref therefore hands the host a
    // write path into store state that never passes through the Vue proxy: reads see
    // the new data but reactive effects may not fire, so the sheet can show stale
    // values until something unrelated triggers a render. It also lets a test pass by
    // aliasing rather than through the code path under test (the ddd-6qe integration
    // guard had to deep-clone its fake cache to avoid exactly that false green).
    //
    // Cloned ONCE here rather than per key on purpose: a per-key clone list is a thing
    // to keep in step, and the next ref assigned from the snapshot would re-grow the
    // bug silently. Everything below this line is the store's own.
    //
    // NOT structuredClone: it throws DataCloneError on a Proxy, and dehydrate() hands
    // back the store's own reactive objects, so every import → dehydrate → hydrate
    // round trip would fail. plainClone reads through a proxy and rebuilds plain data.
    const s = plainClone(snapshot)
    // Merge over the blank sentence: pre-v2 attributes carry only four keys, and
    // a clobbering assignment would export a schema-invalid document.
    if (s.sentence) sentence.value = { ...blankSentence(), ...s.sentence }
    tier.value = s.tier ?? tier.value
    effort.value = s.effort ?? effort.value
    xp.value = s.xp ?? xp.value
    storyXp.value = s.storyXp ?? storyXp.value
    resourcePoints.value = s.resourcePoints ?? resourcePoints.value
    // rank/shield: null is the only legal absent state, and Firebase drops
    // null-valued keys on write. The dropped null does NOT come back as a
    // missing key — Roll20's attribute layer materializes it as an EMPTY
    // STRING (ddd-wbc, live-verified), so the heal must be type-checked:
    // `?? null` would pass '' into the store and the export validator.
    //
    // ddd-zwp3. The four lines after rank are the same rule. shield used to read
    // `typeof s.shield === 'object'`, which says yes to an ARRAY, and advancement, pools,
    // wounds and armorModifiers took the stored value with a bare `??`, which catches only
    // null and undefined. Every one of those values reaches the export validator and is
    // refused there, as object for the first four and as string for armorModifiers. Run
    // against the real validator, not inferred. isPlainObject is the predicate the v3 heals
    // below already use. `''` stays legal at armorModifiers, because for a required string
    // field the empty string IS the absent value.
    //
    // The four keep the STORED value rather than nulling, because none of them is nullable:
    // three required objects and one required string, so the value the store already holds
    // is the only legal fallback. Only shield and rank null.
    //
    // A type check, not a shape check. A partial object at any of the four would still
    // reach the export validator, and the ddd-xrug block below carries the reasoning for
    // leaving that alone: Firebase dropping a null is the one documented way a stored value
    // loses a key, and not one member of these four is nullable, so a partial cannot arrive
    // that way.
    rank.value = Number.isInteger(s.rank) ? s.rank : null
    advancement.value = isPlainObject(s.advancement) ? s.advancement : advancement.value
    pools.value = isPlainObject(s.pools) ? s.pools : pools.value
    recovery.value = normalizeRecovery(s.recovery) ?? recovery.value
    wounds.value = isPlainObject(s.wounds) ? s.wounds : wounds.value
    shield.value = isPlainObject(s.shield) ? s.shield : null
    armor.value = s.armor ?? armor.value
    armorModifiers.value = typeof s.armorModifiers === 'string' ? s.armorModifiers : armorModifiers.value
    cypherLimit.value = s.cypherLimit ?? cypherLimit.value
    genre.value = s.genre ?? genre.value
    subgenre.value = s.subgenre ?? subgenre.value
    portraitUrl.value = s.portraitUrl ?? portraitUrl.value
    damageTrack.value = healDamageTrack(s.damageTrack)
    luck.value = healLuck(s.luck)
    stress.value = healStress(s.stress)
    // rules and wearingArmor are not nullable, so they cannot arrive as the empty string a
    // stored null does, and ?? against the default is right for the ABSENT case, matching
    // advancement. But ?? also passes a malformed non-null value straight into the export
    // validator, so both get a type check too. `=== true` rather than Boolean(...): the
    // schema requires a real boolean, 'false' is truthy, and reading the string 'false' as
    // true is a worse answer than reading it as false.
    rules.value = isPlainObject(s.rules)
      ? { damageTrack: s.rules.damageTrack === true, stress: s.rules.stress === true }
      : v3Defaults().rules
    wearingArmor.value = s.wearingArmor === true
    ARRAY_KEYS.forEach((k) => {
      if (s[k]) arrays[k].value = objectToArray(s[k]).map((row) => normalizeRow(k, row))
    })
    background.value = s.background ?? background.value
    notes.value = s.notes ?? notes.value
    const incoming = s.ui ?? {}
    const nextUi = { ...ui.value }
    for (const k of UI_KEYS) if (incoming[k] !== undefined) nextUi[k] = incoming[k]
    ui.value = nextUi
  }

  return {
    sentence, tier, effort, xp, storyXp, resourcePoints, rank,
    advancement, pools, recovery, wounds, shield, armor, armorModifiers, cypherLimit,
    genre, subgenre, portraitUrl,
    rules, damageTrack, luck, stress, wearingArmor,
    skills, abilities, attacks, equipment, cyphers, artifacts, powerShifts, currencies, arcs,
    background, notes, ui, hasStoredUi,
    addRow, removeRow,
    addDroppedRow, dropNotice, dropAnnouncement, dropHighlightId,
    showDropNotice, dismissDropNotice, announceDrop, highlightDroppedRow,
    postItem, rollStat, rollerStat, rollerSkillId, rollerAttackId, rollerInitiative,
    rollerSession, rollerOpen,
    rollIntent, rollSkill, rollAttack, rollInitiative, woundHindranceMax, rollGuided, rollRecovery, dehydrate, hydrate
  }
}

export const useSheetStore = defineStore('sheet', sheetStore)
