<script setup lang="ts">
import { computed, onMounted, ref, watch, nextTick, provide, reactive } from 'vue';
import EquipmentCard from './components/EquipmentCard.vue';
import CoreSystemCard from './components/CoreSystemCard.vue';
import DuelistPanel from './components/DuelistPanel.vue';
import { duelistRank, learnedDuelist } from './domain/duelist';
import OratorPanel from './components/OratorPanel.vue';
import { learnedOrator, spendOratorDice, startingOratorDice } from './domain/orator';
import { validPool } from './domain/talentDice';
import ManufacturerMark from './components/ManufacturerMark.vue';
import ActorStatusPill from './components/ActorStatusPill.vue';
import { heatLevel, normalizeMeltdown, supportsMeltdown } from './domain/status';
import EquipmentLoadout from './components/EquipmentLoadout.vue';
import { damageOptions } from './domain/equipment';
import { profiledActor, spinSlowed } from './domain/spinUp';
import CombatConsole from './components/CombatConsole.vue';
import { spinPanelKey } from './components/spinPanel';
import DamageConsole from './components/DamageConsole.vue';
import type { DamageRollContext, OutcomeContext } from './domain/damage';
import { LocalAttackHistory, damageChoice, damageSummary, emptyAttackHistory, isCriticalAttack, type AttackContext, type DamageContext } from './domain/critical';
import { criticalControlsKey } from './components/criticalControls';
import ConditionButton from './components/ConditionButton.vue';
import { conditionOptions } from './domain/conditionRules';
import { effectiveConditions, steadyAimActive, steadyAimAccuracy, type CombatTracker, type TalentSpend } from './domain/combat';
import type { EquipmentAction, Meltdown } from './domain/types';
import CollapsibleSection from './components/CollapsibleSection.vue';
import type { SectionScope } from './components/sectionPreferences';
import PortraitEditor from './components/PortraitEditor.vue';
import Credits from './components/Credits.vue';
import { readCharacter, importCharacter, reimport } from './domain/importer';
import { readPack } from './domain/packs';
import { clone, number, type Equipment, type ItemState, type Json, type Pack, type SheetDocument, type PortraitCrop } from './domain/types';
import { normalizePortraitCrop } from './domain/portraits';
import { normalizeFrequencyUses } from './domain/uses';
import { sourcedCheck, weaponAccuracySources, accuracySummary, damageExpression, previewRoll, type AccuracySource, type RollAccuracy, type RollRequest, type RollResult } from './domain/rolls';
import { OfflineStorage, decodeDocument } from './adapters/storage';
import { connectBeacon } from './adapters/beacon';
import { pilotExample, npcExample } from './data/examples';

const offline = __OFFLINE__;
const combatConsole = ref<InstanceType<typeof CombatConsole>>();
provide(spinPanelKey, computed(() => combatConsole.value?.spinPanel));
const theme = ref('dark');
const document = ref<SheetDocument | null>(null), actorId = ref(''), view = ref('Character');
const editable = ref(offline), gm = ref(offline), ready = ref(offline);
const saveStatus = ref(offline ? 'Saved on this browser' : 'Connecting to Roll20…'), error = ref('');
const importOpen = ref(false), rawText = ref(''), raw = ref<Json | null>(null), packs = ref<Pack[]>([]), busy = ref(false);
const backup = ref<SheetDocument | null>(null);
const mechIndex = ref(0), loadoutIndex = ref(0), choices = ref<Record<string, string>>({}), reset = ref(false), acknowledge = ref(false), replace = ref(false);
const accuracy = ref(0), difficulty = ref(0), modifier = ref(0), overkill = ref(false), whisper = ref(false);
const rolls = ref<RollResult[]>([]), rolling = ref(false), newCondition = ref('');
let offlineStorage: OfflineStorage;
let host: Awaited<ReturnType<typeof connectBeacon>> | undefined;
let saving: Promise<void> = Promise.resolve();
let saveCounter = 0;
const actor = computed(() => document.value?.actors.find(a => a.id === actorId.value) || document.value?.actors.at(-1));
const equippedActor = computed(() => actor.value && profiledActor(actor.value, document.value?.combatActions));
const corePowers = computed(() => document.value?.rules.filter(item => item.category === 'core_system') ?? []);
const otherRules = computed(() => document.value?.rules.filter(item => item.category !== 'core_system') ?? []);
const spinning = computed(() => actor.value && spinSlowed(actor.value, document.value?.combatActions));
const manufacturer = computed(() => (actor.value?.kind === 'pilot' ? document.value?.actors.find(a => a.kind === 'mech') : actor.value)?.manufacturer);
const sectionScope = computed<SectionScope>(() => [document.value?.sourceId || '', actor.value?.id || '', view.value]);
const combat = computed(() => actor.value ? document.value?.state[actor.value.id] : undefined);
const heat = computed(() => heatLevel(combat.value?.resources.heat));
const heatLabels = { normal: 'CAPACITY', 'danger-zone': 'DANGER ZONE', 'at-cap': 'AT CAP', overheating: 'OVERHEATING' };
const conditions = computed(() => actor.value && combat.value ? effectiveConditions(combat.value.conditions, document.value?.combatActions, actor.value) : []);
const aiming = computed(() => !!actor.value && steadyAimActive(document.value?.combatActions, actor.value));
const attackHistory = reactive(new LocalAttackHistory());
const attackScope = computed(() => JSON.stringify([document.value?.sourceId, document.value?.importedAt, document.value?.combatActions?.turn ?? 1, document.value?.combatActions?.activeEntry ?? null, document.value?.combatActions?.spinModes]));
watch(attackScope, scope => attackHistory.reset(scope), { immediate: true, flush: 'sync' });
provide(criticalControlsKey, {
  state: item => actor.value ? attackHistory.get(actor.value.id, item.key) : emptyAttackHistory(),
  mode: (item, mode) => { if (actor.value && editable.value && !rolling.value) attackHistory.mode(actor.value.id, item.key, mode); },
  select: (item, id) => { if (actor.value && editable.value && !rolling.value) attackHistory.select(actor.value.id, item.key, id); },
});
const preview = computed(() => backup.value ? { document: backup.value, issues: [] } : raw.value ? importCharacter(raw.value, packs.value, { mechIndex: mechIndex.value, loadoutIndex: loadoutIndex.value, choices: choices.value }) : null);
const warnings = computed(() => preview.value?.issues.filter(i => i.severity === 'warning') || []);
const replacing = computed(() => document.value && preview.value?.document && document.value.sourceId !== preview.value.document.sourceId);
const canImport = computed(() => editable.value && !!preview.value?.document && (!warnings.value.length || acknowledge.value) && (!replacing.value || replace.value));
const statLabels: Record<string, string> = { hp: 'HP', heat: 'Heat', heatcap: 'Heat cap', structure: 'Structure', stress: 'Stress', repairCapacity: 'Repairs', corePower: 'Core power', overcharge: 'Overcharge', overshield: 'Overshield', burn: 'Burn', armor: 'Armor', evasion: 'Evasion', edef: 'E-defense', speed: 'Speed', sensorRange: 'Sensors', saveTarget: 'Save target', attackBonus: 'Attack', techAttack: 'Tech attack', hull: 'Hull', agi: 'Agility', sys: 'Systems', eng: 'Engineering', sp: 'System points', size: 'Size', grit: 'Grit' };
const statList = computed(() => {
  const active = actor.value, resources = combat.value?.resources;
  if (!active || !resources) return [];
  const cells: { key: string; value?: number; max?: number }[] = [];
  const { hp, heat } = resources;
  if (hp || active.stats.hp !== undefined) {
    cells.push({ key: 'hp', value: hp?.current, max: hp?.max ?? active.stats.hp });
  }
  const cap = heat?.max ?? active.stats.heatcap;
  if (active.kind !== 'pilot' && cap > 0) {
    cells.push({ key: 'heat', value: heat?.current, max: cap });
  }
  for (const key of ['armor', 'evasion', 'edef', 'speed', 'sensorRange', 'saveTarget', 'size', 'sp']) {
    if (active.stats[key] !== undefined) cells.push({ key, value: active.stats[key] });
  }
  return cells;
});
function load(value: SheetDocument | null) { document.value = value; actorId.value = value?.actors.at(-1)?.id || ''; }
function report(e: unknown) { error.value = e instanceof Error ? e.message : String(e); }
watch(importOpen, async open => { if (open) { await nextTick(); window.document.querySelector<HTMLButtonElement>('.import-modal header button')?.focus(); } });
function modalKeys(event: KeyboardEvent) {
  if (event.key === 'Escape') { importOpen.value = false; return; }
  if (event.key !== 'Tab') return;
  const controls = [...window.document.querySelectorAll<HTMLElement>('.import-modal button:not(:disabled), .import-modal input:not(:disabled), .import-modal select, .import-modal textarea, .import-modal summary')].filter(e => e.offsetParent !== null);
  const current = window.document.activeElement;
  if (event.shiftKey && current === controls[0]) { event.preventDefault(); controls.at(-1)?.focus(); }
  if (!event.shiftKey && current === controls.at(-1)) { event.preventDefault(); controls[0]?.focus(); }
}
onMounted(async () => {
  try {
    theme.value = localStorage.getItem('lancer-beacon.theme') || 'dark';
    if (offline) { offlineStorage = new OfflineStorage(localStorage); load(offlineStorage.load()); }
    else {
      host = await connectBeacon({ load, permissions: (edit, isGM) => { editable.value = edit; gm.value = isGM; }, error: report });
      ready.value = true; saveStatus.value = 'Connected to Roll20';
    }
  } catch (e) { report(e); saveStatus.value = 'Connection/storage error'; }
});
function toggleTheme() { theme.value = theme.value === 'dark' ? 'light' : 'dark'; try { localStorage.setItem('lancer-beacon.theme', theme.value); } catch {} }
function save() {
  if (!document.value || !editable.value) return;
  const snapshot = clone(document.value), generation = ++saveCounter;
  saveStatus.value = 'Saving…';
  saving = saving.catch(() => {}).then(async () => {
    try {
      if (offline) offlineStorage.save(snapshot); else { if (!host) throw new Error('Roll20 is not connected.'); await host.save(snapshot); }
      if (generation === saveCounter) saveStatus.value = offline ? 'Saved on this browser' : 'Saved to Roll20';
    } catch (e) { report(e); saveStatus.value = 'Save failed — retry'; }
  });
}
function parseRaw() {
  try {
    backup.value = null;
    const value = readCharacter(rawText.value); raw.value = value; choices.value = {}; reset.value = false; acknowledge.value = false; replace.value = false;
    mechIndex.value = Math.max(0, (value.mechs || []).findIndex((m: Json) => m.id === value.favorite_mech));
    loadoutIndex.value = number(value.mechs?.[mechIndex.value]?.active_loadout_index);
    error.value = '';
  } catch (e) { raw.value = null; report(e); }
}
async function readExport(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]; if (!file) return;
  try { if (file.size > 20_000_000) throw new Error('Character export exceeds 20 MB.'); rawText.value = await file.text(); parseRaw(); } catch (e) { report(e); }
}
async function readBackup(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]; if (!file) return;
  try {
    if (file.size > 20_000_000) throw new Error('Backup exceeds 20 MB.');
    const value = decodeDocument(await file.text());
    if (!value) throw new Error('Backup is empty.');
    backup.value = value; raw.value = null; reset.value = true; acknowledge.value = false; replace.value = false; error.value = '';
  } catch (e) { backup.value = null; report(e); }
}
async function addPacks(event: Event) {
  busy.value = true;
  try {
    const next = await Promise.all([...((event.target as HTMLInputElement).files || [])].map(async f => readPack(await f.arrayBuffer())));
    const combined = [...packs.value, ...next];
    const ids = combined.map(p => `${p.name}@${p.version}`);
    if (new Set(ids).size !== ids.length) throw new Error('That pack version is already loaded. Remove it before loading it again.');
    packs.value = combined; choices.value = {}; acknowledge.value = false;
  } catch (e) { report(e); } finally { busy.value = false; }
}
function sample(npc = false) { importOpen.value = true; rawText.value = JSON.stringify(npc ? npcExample : pilotExample, null, 2); parseRaw(); }
function commit() {
  if (!canImport.value || !preview.value?.document) return;
  attackHistory.reset();
  load(reimport(preview.value.document, document.value, reset.value)); save(); importOpen.value = false; raw.value = null; backup.value = null; rawText.value = ''; error.value = ''; rolls.value = [];
}
function resource(key: string, value: number) {
  if (!combat.value || !editable.value || !Number.isFinite(value)) return;
  combat.value.resources[key].current = Math.max(0, Math.trunc(value)); save();
}
function updateMeltdown(value?: Meltdown) {
  const state = combat.value;
  if (!state || !actor.value || !editable.value || rolling.value || !supportsMeltdown(actor.value.kind, state.resources)) return;
  if (value) {
    const next = normalizeMeltdown(value);
    if (!next || (next.kind === 'preventable' && !state.resources.stress?.current)) return;
    state.meltdown = next;
  } else delete state.meltdown;
  save();
}
async function rollCountdown() {
  if (gm.value) return roll('Meltdown Countdown', '1d6');
}
function savePortrait(crop: PortraitCrop) {
  if (!actor.value || !combat.value || !editable.value || crop.source !== actor.value.portrait) return;
  combat.value.portraitCrop = normalizePortraitCrop(crop, actor.value.portrait); save();
}
function itemState(key: string, field: keyof ItemState, value: ItemState[keyof ItemState], rule = false) {
  if (!combat.value || !document.value || !editable.value) return;
  const items = rule ? (document.value.ruleItems ??= {}) : combat.value.items;
  const state = items[key] ??= { uses: 0, loaded: true, destroyed: false };
  if (field === 'uses') { if (typeof value !== 'number' || !Number.isFinite(value)) return; state.uses = Math.max(0, Math.trunc(value)); }
  else if (field === 'frequencyUses') state.frequencyUses = normalizeFrequencyUses(value);
  else state[field] = Boolean(value);
  save();
}
function ruleState(key: string, field: keyof ItemState, value: ItemState[keyof ItemState]) {
  itemState(key, field, value, true);
}
function condition(name: string) {
  if (!combat.value || !editable.value || !name.trim()) return;
  const i = combat.value.conditions.indexOf(name); if (i >= 0) combat.value.conditions.splice(i, 1); else combat.value.conditions.push(name.slice(0, 80)); newCondition.value = ''; save();
}
async function roll(title: string, expression: string, damageContext?: OutcomeContext, accuracyContext?: RollAccuracy, attackContext?: AttackContext, weaponDamage?: DamageContext) {
  if (!actor.value || !editable.value || rolling.value) return;
  rolling.value = true;
  try {
    const request: RollRequest = { title, expression, actor: actor.value.name, callsign: document.value?.callsign, whisper: whisper.value, theme: theme.value === 'light' ? 'light' : 'dark', damageContext, accuracyContext, attackContext, weaponDamage };
    const result = offline ? previewRoll(request) : await host!.roll(request);
    rolls.value = [result, ...rolls.value].slice(0, 20); error.value = '';
    return result;
  } catch (e) {
    report(e);
    if (damageContext?.kind === 'deflect') error.value += ` Deflect spent ${damageContext.dice}d6. Check chat before rolling again. Use + on Duelist to restore dice if needed.`;
  } finally { rolling.value = false; }
}
async function damageCheck(context: DamageRollContext) {
  if (!actor.value) return;
  try {
    const title = {
      structure: 'Structure Damage', trauma: 'System Trauma', hull: 'Direct Hit · Hull Check', survival: 'Pilot Survival',
      overheat: 'Overheating Check', engineering: context.kind === 'engineering' && context.retry ? 'Meltdown · Engineering Retry' : 'Meltdown · Engineering Check',
    }[context.kind];
    if (context.kind === 'hull') return await check(title, number(actor.value.stats.hull), [], context);
    if (context.kind === 'engineering') return await check(title, number(actor.value.stats.eng), [], context);
    return await roll(title, `${'dice' in context ? context.dice : 1}d6`, context);
  } catch (e) { report(e); }
}
async function check(title: string, bonus: number, sources: AccuracySource[] = [], damageContext?: DamageRollContext, attackContext?: AttackContext) {
  try {
    const prepared = sourcedCheck(bonus + number(modifier.value), [...sources, { label: 'Manual Accuracy', value: number(accuracy.value) }], number(difficulty.value));
    return await roll(title, prepared.expression, damageContext, prepared.accuracyContext, attackContext);
  } catch (e) { report(e); }
}
function adjustDuelist(value: number | boolean) {
  const doc = document.value;
  if (!editable.value || rolling.value || !doc) return;
  const item = learnedDuelist(doc);
  if (!item) return;
  if (typeof value === 'boolean' && duelistRank(item) === 3) doc.unstoppableUsed = value;
  else if (validPool(value)) doc.blademasterDice = value;
  else return;
  save();
}
function adjustOrator(value: number | boolean | 'reset') {
  const doc = document.value;
  if (!editable.value || rolling.value || !doc) return;
  const item = learnedOrator(doc);
  if (!item) return;
  if (value === 'reset') {
    doc.oratorDice = startingOratorDice(item);
    delete doc.voiceOfReasonUsed;
  } else if (typeof value === 'boolean') doc.voiceOfReasonUsed = value;
  else if (validPool(value)) doc.oratorDice = value;
  else return;
  save();
}
function updateCombatActions(state: CombatTracker, spend?: TalentSpend) {
  const doc = document.value;
  if (!editable.value || !doc || rolling.value) return;
  if (spend && actor.value?.kind !== 'mech') return;
  if (spend?.kind === 'orator' && !spendOratorDice(doc, spend.move)) return;
  if (spend?.kind === 'deflect') {
    const available = doc.blademasterDice ?? 0;
    if (!learnedDuelist(doc) || !validPool(spend.dice) || !spend.dice || available < spend.dice) return;
    doc.blademasterDice = available - spend.dice;
  }
  doc.combatActions = state;
  save();
  if (spend?.kind === 'deflect') void roll('Duelist // Deflect', `${spend.dice}d6`, spend);
}
async function chooseAttack(item: Equipment) {
  if (!editable.value || rolling.value) return;
  view.value = 'Combat'; await nextTick(); combatConsole.value?.selectAttack(item);
}
async function chooseFeature(item: Equipment, action: EquipmentAction, index: number, dice?: number) {
  if (!editable.value || rolling.value) return;
  view.value = 'Combat'; await nextTick(); combatConsole.value?.selectFeature(item, action, index, dice, true);
}
async function attack(item: Equipment) {
  const owner = actor.value;
  if (!owner || !editable.value || rolling.value) return;
  const ticket = attackHistory.begin(owner.id, item);
  const base = owner.kind === 'npc' ? (item.attackBonus || 0) + (owner.stats.attackBonus || 0) : item.attackBonus ?? owner.stats.attackBonus ?? 0;
  const result = await check(item.name, base, [...weaponAccuracySources(item), { label: 'Steady Aim', value: steadyAimAccuracy(document.value?.combatActions, owner, item) }], undefined, ticket.context);
  if (result) attackHistory.complete(ticket, result.total); else attackHistory.fail(ticket);
}
function damage(item: Equipment, index: number) {
  if (!actor.value || !editable.value || rolling.value) return;
  const option = damageOptions(item)[index];
  if (!option) return;
  const context = damageChoice(attackHistory.get(actor.value.id, item.key), item);
  try { void roll(`${item.name} · ${option.type}${context.critical ? ' · CRITICAL' : ''}`, damageExpression(option.expression, context.critical, overkill.value), undefined, undefined, undefined, context); } catch (e) { report(e); }
}
function exportBackup() {
  if (!document.value) return;
  const blob = new Blob([JSON.stringify(document.value, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob); const link = window.document.createElement('a'); link.href = url; link.download = `${document.value.callsign}-roll20-backup.json`; link.click(); URL.revokeObjectURL(url);
}
function correctStat(key: string, event: Event) {
  if (!actor.value || !editable.value) return;
  const value = Number((event.target as HTMLInputElement).value); if (!Number.isFinite(value)) return;
  actor.value.stats[key] = value; actor.value.statSource = 'Manual corrections to imported statistics';
  const resourceKey = key === 'heatcap' ? 'heat' : key;
  if (combat.value?.resources[resourceKey]) {
    combat.value.resources[resourceKey].max = value;
    if (!supportsMeltdown(actor.value.kind, combat.value.resources)) delete combat.value.meltdown;
  }
  save();
}
</script>

<template>
  <div class="console-shell" :class="`theme-${theme}`">
    <header class="topbar"><a href="#" class="brand" @click.prevent="view = 'Character'"><ManufacturerMark :manufacturer="manufacturer" /><span>LANCER<span class="brand-sub">FIELD CONSOLE</span></span></a><div class="connection"><i :class="{ online: !offline && ready }"></i>{{ offline ? 'OFFLINE PREVIEW' : ready ? 'ROLL20 CONNECTED' : 'CONNECTING' }}</div><button class="theme-toggle" @click="toggleTheme" :aria-label="`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`">{{ theme === 'dark' ? '☼' : '☾' }}</button><button class="primary" :disabled="!editable" @click="importOpen = true">↥ Import character</button></header>
    <div v-if="offline" class="preview-banner">LOCAL DEVELOPMENT <span>Rolls are previews. Characters save only in this browser.</span></div>
    <div v-if="error" class="error-banner" role="alert"><span>{{ error }}</span><button @click="error = ''" aria-label="Dismiss error">×</button></div>
    <div v-if="!editable && ready" class="preview-banner">READ ONLY <span>You do not have edit permission for this character.</span></div>

    <main v-if="!document" class="welcome">
      <div class="welcome-code">PILOT REGISTRY / CONNECTION READY</div><h1>Your next<br>deployment starts here.</h1><p>Bring your pilot, mech, or NPC from COMP/CON.<br>Keep your build. Take the field in Roll20.</p>
      <button class="primary" :disabled="!editable" @click="importOpen = true">↥ Import COMP/CON export</button>
      <div class="welcome-demos"><span>EXPLORE THE CONSOLE</span><button :disabled="!editable" @click="sample()">Pilot + mech example ↗</button><button :disabled="!editable" @click="sample(true)">NPC example ↗</button></div>
      <div class="welcome-grid"><div><b>01 / IMPORT</b><p>Native v3 character JSON and optional LCP content packs.</p></div><div><b>02 / REVIEW</b><p>Choose your mech and loadout. Resolve missing content.</p></div><div><b>03 / DEPLOY</b><p>Roll from your sheet and track the state of combat.</p></div></div>
    </main>

    <main v-else class="sheet-layout">
      <aside class="identity-panel">
        <div class="identity-eyebrow">{{ document.kind === 'npc' ? 'TACTICAL / NPC REGISTRY' : 'UNION / PILOT REGISTRY' }}</div>
        <PortraitEditor v-if="actor?.portrait" :key="actor.id + actor.portrait" :source="actor.portrait" :name="actor.name" :crop="combat?.portraitCrop" :editable="editable" @save="savePortrait" />
        <div v-else class="identity-emblem"><div class="emblem-grid"><span class="crosshair">⌖</span><span>{{ document.kind === 'npc' ? 'NPC' : 'GMS' }}</span><small>LICENSED FOR FIELD OPERATIONS</small></div></div>
        <div class="identity-name"><span>{{ document.kind === 'npc' ? 'DESIGNATION' : 'CALLSIGN' }}</span><h1>{{ document.callsign }}</h1><p>{{ document.name }}</p></div>
        <div class="license-level"><span>{{ document.kind === 'npc' ? 'TIER' : 'LICENSE LEVEL' }}</span><strong>{{ String(document.level).padStart(2, '0') }}</strong></div>
        <nav class="actor-nav" aria-label="Character selection"><button v-for="a in document.actors" :key="a.id" :class="{ selected: actor?.id === a.id }" @click="actorId = a.id"><span>{{ a.kind.toUpperCase() }}</span><b>{{ a.name }}</b><small>{{ a.subtitle }}</small></button></nav>
        <dl class="identity-details"><template v-for="(d, i) in document.details" :key="i"><dt>{{ d.name }}</dt><dd>{{ d.value || '—' }}</dd></template></dl>
        <div class="sidebar-bottom"><span>IMPORT {{ new Date(document.importedAt).toLocaleDateString() }}</span><button @click="exportBackup">↓ Save sheet backup</button><button v-if="offline" @click="sample(document.kind !== 'npc')">Open {{ document.kind === 'npc' ? 'pilot' : 'NPC' }} example</button></div>
      </aside>

      <section v-if="actor && combat" class="main-panel">
        <div class="sheet-heading"><div><div class="overline">{{ actor.kind.toUpperCase() }} / {{ actor.subtitle }}</div><h2>{{ actor.name }}</h2></div><ActorStatusPill :kind="actor.kind" :resources="combat.resources" :conditions="conditions" :meltdown="combat.meltdown" /></div>
        <div class="tabs"><button v-for="tab in ['Character', 'Combat', 'Import details']" :key="tab" :class="{ active: view === tab }" @click="view = tab">{{ tab }}</button><span class="save-state" role="status">{{ saveStatus }} <button v-if="saveStatus.includes('failed')" @click="save">Retry</button></span></div>

        <template v-if="view !== 'Import details'">
          <section class="stats-grid" aria-label="Statistics">
            <div v-for="stat in statList" :key="stat.key" class="stat-cell" :class="{ 'stat-resource': stat.max !== undefined }">
              <span>{{ statLabels[stat.key] }}</span>
              <strong :class="{ compact: stat.max !== undefined && Math.max(stat.value ?? 0, stat.max) >= 100 }">{{ stat.value ?? '—' }}<small v-if="stat.max !== undefined">/{{ stat.max }}</small></strong>
            </div>
          </section>
          <div class="roll-controls"><label>Accuracy <input v-model.number="accuracy" type="number" min="0" max="20"></label><label>Difficulty <input v-model.number="difficulty" type="number" min="0" max="20"></label><label>Modifier <input v-model.number="modifier" type="number" min="-100" max="100"></label><label><input v-model="overkill" type="checkbox"> Overkill</label><label v-if="document.kind === 'npc' || gm"><input v-model="whisper" type="checkbox"> Whisper GM</label></div>
          <p class="control-hint">Guided actions track action costs. Apply damage and situational effects manually.</p>

          <CombatConsole v-if="view === 'Combat'" ref="combatConsole" :scope="sectionScope" :actor="equippedActor ?? actor" :document="document" :items="combat.items" :conditions="conditions" :editable="editable && !rolling" @change="updateCombatActions" @attack="attack" @damage="damage" @check="check" />

          <div v-if="view === 'Combat'" class="combat-panel">
            <CollapsibleSection :scope="sectionScope" section-id="combat-state" title="COMBAT STATE" meta="MANUAL TRACKING">
            <div class="resource-grid">
              <div v-for="(r, key) in combat.resources" :key="key" class="resource" :class="key === 'heat' ? heat : { danger: key === 'hp' && r.current === 0 }">
                <label :for="`res-${key}`">{{ statLabels[key] || key }}</label>
                <div class="resource-input">
                  <button :disabled="!editable" :aria-label="`Decrease ${statLabels[key] || key}`" @click="resource(key, r.current - 1)">−</button>
                  <input :id="`res-${key}`" type="number" min="0" :value="r.current" :disabled="!editable" @change="resource(key, Number(($event.target as HTMLInputElement).value))">
                  <button :disabled="!editable" :aria-label="`Increase ${statLabels[key] || key}`" @click="resource(key, r.current + 1)">+</button>
                </div>
                <span v-if="r.max !== undefined">/ {{ r.max }} {{ key === 'heat' ? heatLabels[heat] : 'MAX' }}</span><span v-else>TRACKED</span>
              </div>
            </div>
            </CollapsibleSection>
            <DamageConsole :key="`${document.sourceId}:${actor.id}:${document.importedAt}`" :scope="sectionScope" :actor="actor" :resources="combat.resources"
              :editable="editable" :busy="rolling" :roll-check="damageCheck" :meltdown="combat.meltdown" :roll-countdown="gm ? rollCountdown : undefined"
              @meltdown="updateMeltdown" />
            <CollapsibleSection :scope="sectionScope" section-id="conditions" title="CONDITIONS &amp; STATUS"><div class="conditions"><ConditionButton v-for="c in [...new Set([...conditionOptions, ...combat.conditions])]" :key="c" :name="c" :applied="combat.conditions.includes(c)" :automatic-source="aiming && c === 'Immobilized' ? 'Steady Aim' : spinning && c === 'Slowed' ? 'Spin-Up' : undefined" :editable="editable" @toggle="condition(c)" /></div><form class="custom-condition" @submit.prevent="condition(newCondition)"><input v-model="newCondition" aria-label="Custom condition" placeholder="Add a custom condition" maxlength="80"><button :disabled="!editable || !newCondition.trim()">Add</button></form>
            </CollapsibleSection>
          </div>

          <CollapsibleSection :scope="sectionScope" section-id="checks" class="checks-section" :title="actor.kind === 'pilot' ? 'PILOT CHECKS' : 'MECH SKILLS & SAVES'" meta="ROLL D20"><div v-if="actor.kind === 'pilot'" class="check-grid"><button v-for="t in document.triggers" :key="t.name" :disabled="!editable || rolling" :title="t.description" @click="check(t.name, t.bonus)">{{ t.name }} <b>+{{ t.bonus }}</b></button></div><div v-else class="check-grid"><div v-for="k in ['hull', 'agi', 'sys', 'eng']" :key="k" class="hase"><span>{{ statLabels[k] }}</span><strong>{{ actor.stats[k] >= 0 ? '+' : '' }}{{ actor.stats[k] || 0 }}</strong><button :disabled="!editable || rolling" @click="check(`${statLabels[k]} check`, actor.stats[k] || 0)">Check</button><button :disabled="!editable || rolling" @click="check(`${statLabels[k]} save`, actor.stats[k] || 0)">Save</button></div></div><button v-if="actor.kind !== 'pilot'" class="tech-button" :disabled="!editable || rolling" @click="check('Tech attack', actor.stats.techAttack || 0)">⌘ Tech attack +{{ actor.stats.techAttack || 0 }}</button></CollapsibleSection>

          <EquipmentLoadout :scope="sectionScope" :actor="equippedActor ?? actor" :items="combat.items" :combat="view === 'Combat'" :editable="editable && !rolling" @paint="roll($event.name, '1d6', { kind: 'paint' })" @attack="chooseAttack" @damage="damage" @action="chooseFeature" @update="itemState">
            <template v-if="corePowers.length" #core>
              <CoreSystemCard :powers="corePowers" :items="document.ruleItems" :combat="view === 'Combat'" :editable="editable && !rolling" @action="chooseFeature" @attack="chooseAttack" @damage="damage" @update="ruleState" />
            </template>
          </EquipmentLoadout>
          <CollapsibleSection v-if="otherRules.length || (actor.kind === 'pilot' && corePowers.length)" :scope="sectionScope" section-id="rules" :title="actor.kind === 'pilot' && corePowers.length ? 'TALENTS, TRAITS & CORE SYSTEMS' : 'TALENTS & TRAITS'">
            <div class="equipment-grid">
              <CoreSystemCard v-if="actor.kind === 'pilot' && corePowers.length" :powers="corePowers" :items="document.ruleItems" :combat="view === 'Combat'" :editable="editable && !rolling" @action="chooseFeature" @attack="chooseAttack" @damage="damage" @update="ruleState" />
              <EquipmentCard v-for="item in otherRules" :key="item.key" :item="item" :state="document.ruleItems?.[item.key]" :combat="view === 'Combat'" :editable="editable && !rolling" @attack="chooseAttack" @damage="damage" @action="chooseFeature" @update="ruleState">
                <template #duelist>
                  <DuelistPanel :item="item" :dice="document.blademasterDice ?? 0" :used="!!document.unstoppableUsed"
                    :editable="editable && !rolling" :can-act="actor.kind === 'mech'" @dice="adjustDuelist" @used="adjustDuelist" @action="chooseFeature" />
                </template>
                <template #orator>
                  <OratorPanel :item="item" :dice="document.oratorDice ?? 0" :used="!!document.voiceOfReasonUsed"
                    :editable="editable && !rolling" :can-act="actor.kind === 'mech'" @dice="adjustOrator" @used="adjustOrator" @reset="adjustOrator('reset')" @action="chooseFeature" />
                </template>
              </EquipmentCard>
            </div>
          </CollapsibleSection>
          <CollapsibleSection :scope="sectionScope" section-id="notes" class="notes" title="FIELD NOTES"><textarea v-model="combat.notes" :disabled="!editable" aria-label="Field notes" placeholder="Objectives, reminders, and the things worth remembering…" @change="save"></textarea></CollapsibleSection>
          <CollapsibleSection v-if="rolls.length" :scope="sectionScope" section-id="rolls" class="roll-history" aria-live="polite" :title="offline ? 'PREVIEW ROLLS' : 'RECENT ROLLS'" :meta="offline ? 'NOT SENT TO ROLL20' : 'POSTED TO CHAT'"><div v-for="(r, i) in rolls" :key="i" class="roll-result"><div><b>{{ r.title }}</b><small>{{ r.actor }} · {{ r.expression }}{{ r.whisper ? ' · GM' : '' }}</small><small>{{ r.detail }}</small><small v-if="r.reliableNote">{{ r.reliableNote }}</small><small v-if="isCriticalAttack(r.attackContext, r.total)">Critical if hit</small><small v-if="r.weaponDamage">{{ damageSummary(r.weaponDamage) }}</small><template v-if="r.accuracyContext?.sources.length"><small>Accuracy: {{ r.accuracyContext.sources.map(s => `${s.label} +${s.value}`).join(' · ') }}</small><small>{{ accuracySummary(r.accuracyContext) }}</small></template><template v-if="r.outcome"><small>{{ r.outcome.label }} · {{ r.outcome.title }}</small><small>{{ r.outcome.description }}</small></template></div><strong>{{ r.outcome ? r.outcome.value ?? '—' : r.total }}</strong></div></CollapsibleSection>
        </template>

        <section v-else class="import-details"><h3>IMPORT RECORD</h3><p>{{ actor.statSource }}</p><p>{{ document.importedAt }}</p><div v-if="document.warnings.length" class="warning-box"><p v-for="w in document.warnings" :key="w">{{ w }}</p></div><h3>CONTENT PACKS</h3><p v-if="!document.packs.length">Resolved from the character export.</p><p v-for="p in document.packs" :key="p.name">{{ p.name }} · {{ p.version }}</p><details><summary>Correct statistics manually</summary><p>Use this for custom rules the importer cannot calculate. Reimporting replaces these corrections.</p><div class="correction-grid"><label v-for="(value, key) in actor.stats" :key="key">{{ statLabels[key] || key }}<input type="number" :value="value" :disabled="!editable" @change="correctStat(key, $event)"></label></div></details><p class="control-hint">This sheet is a play surface. Build and level characters in COMP/CON, then import again.</p></section>
      </section>
    </main>
    <footer>UNOFFICIAL LANCER SHEET <span>FIELD CONSOLE / 0.1</span></footer>
    <Credits />

    <div v-if="importOpen" class="modal-backdrop" @click.self="importOpen = false"><section class="import-modal" role="dialog" aria-modal="true" aria-labelledby="import-title" @keydown="modalKeys"><header><div><span class="overline">COMP/CON → ROLL20</span><h2 id="import-title">Import character</h2></div><button @click="importOpen = false" aria-label="Close import">×</button></header><p>Choose a native v3 pilot or standard NPC export. Add the LCPs it needs, then review before importing.</p><div class="file-inputs"><label class="upload-box">01 / CHARACTER JSON<input type="file" accept=".json,application/json" @change="readExport"></label><label class="upload-box">02 / CONTENT PACKS (OPTIONAL)<input type="file" accept=".lcp,.zip" multiple @change="addPacks"></label></div><div class="pack-list"><span v-for="(p, i) in packs" :key="`${p.name}@${p.version}`">{{ p.name }} {{ p.version }} <button :aria-label="`Remove ${p.name}`" @click="packs.splice(i, 1); choices = {}; acknowledge = false">×</button></span></div><details><summary>Paste JSON instead</summary><textarea v-model="rawText" aria-label="Character JSON" placeholder="Paste a COMP/CON v3 export"></textarea><button @click="parseRaw">Read pasted export</button></details><details><summary>Restore a Field Console backup</summary><p>Choose a backup previously saved by this sheet. Its tracked state will be restored after review.</p><input type="file" accept=".json" aria-label="Sheet backup file" @change="readBackup"></details><div class="sample-actions"><button @click="sample()">Try pilot example</button><button @click="sample(true)">Try NPC example</button></div>
      <div v-if="raw?.itemType === 'pilot' && raw.mechs.length" class="selection-row"><label>Mech<select v-model.number="mechIndex" @change="loadoutIndex = number(raw?.mechs[mechIndex]?.active_loadout_index); acknowledge = false"><option v-for="(m, i) in raw.mechs" :key="m.id" :value="i">{{ m.name }}</option></select></label><label>Loadout<select v-model.number="loadoutIndex" @change="acknowledge = false"><option v-for="(l, i) in raw.mechs[mechIndex]?.loadouts" :key="l.id" :value="i">{{ l.name }}</option></select></label></div>
      <div v-if="preview" class="import-review"><h3>{{ preview.document?.callsign || raw?.callsign || raw?.name }}</h3><p v-if="preview.document">{{ preview.document.actors.map(a => a.name).join(' + ') }} · {{ preview.document.actors.reduce((n, a) => n + a.equipment.length, 0) }} equipment entries</p><div v-for="issue in preview.issues" :key="issue.message" :class="issue.severity === 'error' ? 'error-box' : 'warning-box'"><p>{{ issue.message }}</p><select v-if="issue.choices && issue.key" v-model="choices[issue.key]" :aria-label="issue.message"><option value="">Choose a definition…</option><option v-for="c in issue.choices" :key="c">{{ c }}</option></select></div><label v-if="warnings.length" class="check-label"><input v-model="acknowledge" type="checkbox"> I will verify the flagged statistics before play.</label><label v-if="replacing" class="check-label"><input v-model="replace" type="checkbox"> Replace this sheet with a different character.</label><label v-if="document && !replacing" class="check-label"><input v-model="reset" type="checkbox"> Replace tracked resources with the export values (otherwise preserve them).</label></div><div v-if="error" class="error-box" role="alert">{{ error }}</div><div class="modal-actions"><span>{{ busy ? 'Reading content packs…' : 'Nothing changes until you import.' }}</span><button class="primary" :disabled="!canImport || busy" @click="commit">Import reviewed character</button></div></section></div>
  </div>
</template>
