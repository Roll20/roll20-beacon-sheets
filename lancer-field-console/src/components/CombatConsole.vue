<script setup lang="ts">
import { computed, nextTick, ref, useId, watch } from 'vue';
import type { Actor, Equipment, EquipmentAction, ItemState, SheetDocument } from '../domain/types';
import { clone } from '../domain/types';
import { actionBudget, actionWarnings, baseActions, importedAction, nextTurn, normalizeCombat, recordAction, requiresBarrage, spentActions, techOptions, weaponItems, weaponWarnings, steadyAimActive, endSteadyAim,
  type ActionPayment, type CombatAction, type CombatTracker, type TalentSpend, type WeaponChoice } from '../domain/combat';
import { displayedActions } from '../domain/actions';
import { duelistMove, unstoppable, type DuelistMove } from '../domain/duelist';
import { canSpendOratorDice, oratorCost } from '../domain/orator';
import { validPool } from '../domain/talentDice';
import { damageOptions, equipmentClassification } from '../domain/equipment';
import { displayedTags } from '../domain/tags';
import CollapsibleSection from './CollapsibleSection.vue';
import type { SectionScope } from './sectionPreferences';
import RulesBadge from './RulesBadge.vue';
import { actionRules, techDescription } from '../domain/actionRules';
import CriticalDamageControls from './CriticalDamageControls.vue';
import type { SpinPanel } from './spinPanel';

const props = defineProps<{ actor: Actor; document: SheetDocument; items: Record<string, ItemState>; conditions: string[]; scope: SectionScope; editable: boolean }>();
const emit = defineEmits<{ change: [state: CombatTracker, spend?: TalentSpend]; attack: [item: Equipment]; damage: [item: Equipment, index: number]; check: [name: string, bonus: number] }>();
const section = ref<InstanceType<typeof CollapsibleSection>>();
const selectionPanel = ref<HTMLElement>();
const state = computed(() => normalizeCombat(props.document.combatActions));
const aiming = computed(() => steadyAimActive(state.value, props.actor));
// The initial sequence is available for play before Start is pressed. Subsequent
// sequences represent explicit starts, and already persist with the character.
const turnStarted = computed(() => state.value.active && state.value.turn > 1);
const actions = computed(() => baseActions(props.actor.kind));
const weapons = computed(() => weaponItems(props.actor));
const allItems = computed(() => [...props.actor.equipment, ...(props.actor.kind === 'pilot' ? [] : props.document.rules)]);
const tech = computed(() => techOptions(props.actor));
const techId = useId();
const spent = computed(() => spentActions(state.value));
const budget = computed(() => actionBudget(state.value));
const remaining = computed(() => Math.max(0, budget.value - spent.value));
const activationMax = computed(() => Math.max(1, Math.trunc(props.actor.stats.activations || 1)));
const active = computed(() => state.value.entries.find(e => e.id === state.value.activeEntry && e.actorId === props.actor.id));
const spinWeapon = computed(() => {
  const action = active.value?.action;
  if (action?.effect !== 'spin-up' && action?.effect !== 'cease-spin') return;
  return weapons.value.find(item => item.key === action.itemKey);
});
type Draft = { action: CombatAction; payment: ActionPayment; weapons: WeaponChoice[]; options: string[]; preparing?: boolean; trigger: string; move?: DuelistMove; deflectDice?: number };
const draft = ref<Draft>();
const inlineWeapon = ref<string>();
const pool = computed(() => props.document.blademasterDice ?? 0);
const oratorCostLabel = computed(() => {
  const move = draft.value?.action.orator;
  if (!move) return '';
  const cost = oratorCost(move);
  return cost === 1 ? '1 die' : `${cost} dice`;
});
const history = ref<{ before: CombatTracker; after: string }[]>([]);
const notice = ref('');
const canUndo = computed(() => props.editable && !!history.value.length && history.value.at(-1)?.after === JSON.stringify(state.value));
const features = computed(() => allItems.value.flatMap(item => displayedActions(item).map((action, index) => ({ item, action, index }))).filter(f => f.action.activation.toLowerCase() !== 'passive'));
const primaryActions = (cost: number) => actions.value.filter(a => a.cost === cost).slice(0, cost === 1 ? 6 : 4);
const otherActions = computed(() => actions.value.filter(a => !primaryActions(a.cost).includes(a)));
const overchargeCost = computed(() => ['1', '1d3', '1d6', '1d6+4'][Math.min(3, Math.max(0, Math.trunc(props.document.state[props.actor.id]?.resources.overcharge?.current || 0)))]);
const selectedWarnings = computed(() => {
  const d = draft.value; if (!d) return [];
  return [...actionWarnings(state.value, props.actor, d.action, d.payment, d.options, props.conditions),
    ...(d.move && !pool.value ? ['No Blademaster dice available.'] : []),
    ...(unstoppable(d.move) && props.document.unstoppableUsed ? ['Unstoppable is marked used this round.'] : []),
    ...(d.action.orator && !canSpendOratorDice(props.document, d.action.orator) ? ['Not enough Orator dice.'] : []),
    ...(d.action.orator && props.document.voiceOfReasonUsed ? ['Voice of Reason is already marked used this round.'] : []),
    ...(d.action.weapons ? weaponWarnings(props.actor, d.action, d.weapons, props.items, state.value) : [])];
});
const ready = computed(() => {
  const d = draft.value;
  if (!d || (d.action.weapons && !d.weapons.length) || (d.preparing && !d.trigger.trim())) return false;
  if (d.move === 'Deflect') return validPool(d.deflectDice) && d.deflectDice > 0 && d.deflectDice <= pool.value;
  if (d.action.orator) return props.actor.kind === 'mech' && canSpendOratorDice(props.document, d.action.orator);
  return true;
});
const isSelected = (action: CombatAction) => !!draft.value && draft.value.action.id === action.id && !!(action.weapons || action.tech);
const costLabel = (action: CombatAction) => action.payment && action.payment !== 'standard' ? action.payment : action.cost === 2 ? 'Full action' : 'Quick action';
function warningsFor(action: CombatAction) { return actionWarnings(state.value, props.actor, action, action.payment || 'standard', [], props.conditions); }
function warningLabel(action: CombatAction) {
  const first = warningsFor(action)[0] || '';
  return first.includes('Not enough') ? '⚠ Budget spent' : first.includes('already used') ? '⚠ Already used' : first.includes('Outside') ? '⚠ Outside your turn' : first ? '⚠ Check restrictions' : costLabel(action);
}
function update(next: CombatTracker, message = '', spend?: TalentSpend) {
  if (!props.editable) return;
  const normalized = normalizeCombat(next);
  history.value.push({ before: clone(state.value), after: JSON.stringify(normalized) });
  history.value = history.value.slice(-12);
  notice.value = message; emit('change', normalized, spend);
}
function undo() { if (!canUndo.value) return; const previous = history.value.pop()!; draft.value = undefined; notice.value = 'Action tracking undone. Chat rolls and resource edits are unchanged.'; emit('change', previous.before); }
watch([() => props.document.sourceId, () => props.document.importedAt, () => props.actor.id, () => state.value.turn], () => {
  draft.value = undefined; inlineWeapon.value = undefined; notice.value = '';
});
watch(() => props.document.sourceId, () => { history.value = []; });
watch(() => draft.value?.payment, payment => { if (payment === 'standard' && draft.value && draft.value.action.cost < 1) draft.value.action.cost = 1; });
async function reveal() {
  section.value?.expand();
  await nextTick();
  if (draft.value) selectionPanel.value?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function choose(action: CombatAction, seed?: Equipment, inline = false) {
  if (!props.editable) return;
  inlineWeapon.value = inline ? action.itemKey : undefined;
  draft.value = { action: clone(action), payment: action.payment || 'standard',
    weapons: action.weapons ? (seed ? [seed] : weapons.value.slice(0, action.id === 'barrage' ? 2 : 1)).map(i => ({ key: i.key, auxiliary: false })) : [],
    options: action.tech ? [tech.value[0], ...(action.cost === 2 ? [tech.value[1]] : [])] : [], trigger: '' };
  if (action.id === 'prepare') prepareChoice('boost');
  notice.value = '';
  if (!inline) void reveal();
}
function useBase(action: CombatAction) {
  choose(action);
  if (!action.weapons && !action.tech && action.id !== 'prepare') commit();
}
function selectAttack(item: Equipment) {
  if (!props.editable) return;
  if (active.value?.weapons.some(w => w.key === item.key) && !state.value.prepared) { emit('attack', item); return; }
  const explicit = displayedActions(item);
  if (item.category === 'npc_features' && explicit.length === 1 && explicit[0].activation) { selectFeature(item, explicit[0], 0); return; }
  const action = actions.value.find(a => a.id === (props.actor.kind === 'pilot' ? 'fight' : requiresBarrage(item) ? 'barrage' : 'skirmish'))!;
  choose(action, item);
}
function selectFeature(item: Equipment, action: EquipmentAction, index: number, dice = 1, fromCard = false) {
  if (!props.editable) return;
  const move = duelistMove(item, action);
  if (move && (props.actor.kind !== 'mech' || (move === 'Deflect' && !pool.value))) return;
  const feature = importedAction(item, action, index);
  if (feature.orator && props.actor.kind !== 'mech') return;
  if (move) {
    feature.detail = action.trigger || (unstoppable(move) ? 'Once per round, immediately after resolving a melee hit on your turn against the same target.' : '');
    if (unstoppable(move)) feature.id = move.toLowerCase();
  }
  // Changing the profile never grants a free attack from the active action.
  if (feature.effect === 'spin-up' || feature.effect === 'cease-spin') {
    choose(feature, undefined, fromCard);
    return;
  }
  choose(feature);
  if (move && draft.value) {
    draft.value.move = move;
    if (move === 'Deflect') draft.value.deflectDice = dice;
    return;
  }
  // Some NPC reactions/systems attack using their own feature. Preserve that
  // context instead of charging a second Skirmish when its Attack button is used.
  if (draft.value && (item.damage.length || item.attackBonus !== undefined || /^(weapon|tech)$/i.test(String(item.data.type)))) draft.value.weapons = [{ key: item.key, auxiliary: false }];
}
const spinPanel = computed<SpinPanel | undefined>(() => {
  const key = inlineWeapon.value;
  const pending = draft.value;
  if (!key || (pending ? pending.action.itemKey : spinWeapon.value?.key) !== key) return;
  return {
    key, pending: !!pending, name: pending?.action.name ?? active.value!.action.name,
    warnings: pending ? selectedWarnings.value : active.value!.warnings, canUndo: canUndo.value,
    back: pending ? () => { draft.value = undefined; inlineWeapon.value = undefined; } : undo,
    confirm: pending ? commit : finish,
  };
});
defineExpose({ selectAttack, selectFeature, spinPanel });
function changeAttack(id: string) { const seed = draft.value?.weapons[0]?.key; choose(actions.value.find(a => a.id === id) || { id: 'overwatch', name: 'Overwatch', cost: 0, payment: 'reaction', weapons: true, frequency: '1/round' }, weapons.value.find(w => w.key === seed)); }
function prepareChoice(id: string) {
  const base = actions.value.find(a => a.id === id) || actions.value[0];
  const trigger = draft.value?.trigger || '';
  draft.value = { action: { ...base, id: `prepare:${base.id}`, name: `Prepare ${base.name}`, repeatKey: base.id, cost: 1 }, payment: 'standard', preparing: true, trigger,
    weapons: base.weapons && weapons.value[0] ? [{ key: weapons.value[0].key, auxiliary: false }] : [], options: base.tech ? [tech.value[0]] : [] };
}
function selectWeapon(key: string, event: Event) {
  const d = draft.value; if (!d) return;
  const role = (event.target as HTMLSelectElement).value;
  d.weapons = d.weapons.filter(w => w.key !== key);
  if (role) d.weapons.push({ key, auxiliary: role === 'auxiliary' });
}
function commit() {
  if (!props.editable || !draft.value || !ready.value) return;
  const d = draft.value, warnings = selectedWarnings.value;
  if (d.preparing) d.action.detail = `Trigger: ${d.trigger}`;
  const next = recordAction(state.value, props.actor, d.action, d.payment, d.weapons, d.options.slice(0, d.action.cost === 2 ? 2 : 1), warnings);
  draft.value = undefined;
  if (d.action.effect === 'spin-up' || d.action.effect === 'cease-spin') {
    update(next);
    return;
  }
  if (d.action.orator) {
    const move = d.action.orator;
    update(next, `${move} recorded. Voice of Reason marked used.`, { kind: 'orator', move });
    return;
  }
  if (d.move === 'Deflect' && d.deflectDice) {
    update(next, `Deflect · ${d.deflectDice}d6 spent. Apply Resistance manually on success.`, { kind: 'deflect', dice: d.deflectDice });
    return;
  }
  if (d.move) {
    update(next, `${d.move} recorded. Subtract one Blademaster die on the Duelist card.${unstoppable(d.move) ? ' Mark Unstoppable used.' : ''}`);
    return;
  }
  update(next, d.action.effect === 'steady-aim' && d.payment === 'protocol' && props.actor.kind === 'mech'
    ? `Steady Aim active: Immobilized and Rifle Accuracy applied until Start Turn.${warnings.length ? ' Review the recorded action warnings.' : ''}`
    : warnings.length ? 'Action recorded with warnings. Resolve exceptions and effects manually.' : 'Action recorded. Resolve effects and resource costs manually.');
}
function finish() { const next = clone(state.value); delete next.activeEntry; update(next); }
function move() {
  const next = clone(state.value); next.moved = !next.moved;
  const restricted = !next.active || next.bracedUntil === next.turn || props.conditions.some(c => /^(immobilized|stunned|shut down)$/i.test(c)) || !!next.prepared;
  update(next, restricted && next.moved ? 'Movement marked used; current turn, Brace, prepared action or condition restrictions need verification.' : 'Track movement distance and terrain on the map.');
}
function overcharge() {
  const next = recordAction(state.value, props.actor, { id: 'overcharge', name: 'Overcharge', cost: 0 }, 'free'); next.overcharges++; next.freeActions++; delete next.activeEntry;
  update(next, `${next.overcharges > 1 ? 'Overcharge already used this turn. ' : ''}${next.bracedUntil === next.turn || !next.active ? 'Current turn restrictions prevent ordinary Overcharge. ' : ''}One free quick action granted. Apply heat and advance the Overcharge resource tracker manually.`);
}
function reaction(name: string) { choose({ id: name.toLowerCase(), name, cost: 0, payment: 'reaction', frequency: '1/round', weapons: name === 'Overwatch' }); }
function advance() { if (!props.editable) return; draft.value = undefined; update(nextTurn(state.value), `Action and reaction uses refreshed.${state.value.steadyAim ? ' Steady Aim expired.' : ''} Resolve other start-of-turn effects and NPC Recharge manually.`); }
function otherTurn() { const next = clone(state.value); next.active = false; next.reactionUsed = false; update(next, 'Reaction allowance refreshed for another character’s turn. Individual reaction uses are unchanged.'); }
function endTurn() { const next = clone(state.value); next.active = false; if (next.bracedUntil === next.turn) delete next.bracedUntil; update(next, 'Turn ended. Resolve end-of-turn effects manually.'); }
function prepared(trigger: boolean) {
  const next = clone(state.value), action = next.prepared; if (!action) return;
  delete next.prepared;
  if (!trigger) { delete next.activeEntry; update(next, 'Prepared action dropped; its action cost is not refunded.'); return; }
  const entry = [...next.entries].reverse().find(e => e.action.id === action.id);
  const owner = props.document.actors.find(a => a.id === entry?.actorId) || props.actor;
  const resolved = { ...action, id: `triggered:${action.id}`, name: action.name.replace(/^Prepare /, ''), cost: 0, frequency: '1/round' };
  update(recordAction(next, owner, resolved, 'reaction', entry?.weapons || [], entry?.options || [], actionWarnings(next, owner, resolved, 'reaction')), `Prepared action triggered for ${owner.name} without spending another quick action. Select that actor to resolve its rolls.`);
}
function actionCheck() {
  const entry = active.value; if (!entry || !props.editable) return;
  const id = entry.action.id;
  const bonus = ['ram', 'grapple', 'improvised-attack'].includes(id) ? props.actor.kind === 'npc' ? props.actor.stats[id] ?? props.document.level : props.actor.stats.attackBonus || 0
    : entry.options.includes('Invade') ? props.actor.kind === 'npc' ? props.actor.stats.sys || 0 : props.actor.stats.techAttack || 0 : props.actor.stats.sys || 0;
  emit('check', entry.options.includes('Invade') ? 'Invade' : entry.action.name, bonus);
}
</script>

<template>
  <CollapsibleSection ref="section" :scope="scope" section-id="combat-actions" title="COMBAT ACTIONS">
    <template #header-actions>
      <button class="start-turn" :class="{ 'turn-started': turnStarted }" :disabled="!editable" @click="advance()">{{ turnStarted ? 'Turn Started' : actor.kind === 'npc' ? 'Start activation' : 'Start turn' }}</button>
    </template>
    <div class="combat-console">
      <div v-if="aiming" class="steady-aim-status" role="status"><span><b>Steady Aim active</b> · Immobilized · +1 Accuracy on Rifle attacks until Start Turn</span><button :disabled="!editable" @click="update(endSteadyAim(state, actor.id))">End Steady Aim</button></div>
      <div class="action-budget"><div><div class="budget-label"><b>{{ remaining }} QUICK AVAILABLE</b><span>{{ spent === 0 && budget === 2 ? 'or 1 Full' : spent > budget ? `${spent - budget} over budget` : 'Full unavailable' }}</span></div><div class="budget-pips" aria-hidden="true"><span v-for="n in budget" :key="n" :class="{ used: n <= spent }"></span></div><p class="action-hint">{{ actor.kind === 'npc' ? 'NPC action pool · no player mount follow-ups' : 'Shared pilot + mech action pool' }}</p></div><div><button :disabled="!editable" @click="move">Move · {{ state.moved ? 'marked used' : 'available' }}</button><p class="action-hint">Speed {{ actor.stats.speed }} · track distance manually</p></div></div>
      <div class="action-groups">
        <section v-for="cost in [1, 2]" :key="cost">
          <h4>{{ cost === 1 ? 'QUICK ACTIONS' : 'FULL ACTIONS' }}</h4>
          <div class="action-buttons">
            <RulesBadge v-for="action in primaryActions(cost)" :key="action.id" :badge="actionRules(action, actor.kind)">
              <template #trigger="{ bindings, helpBindings }">
                <div class="action-control">
                  <button v-bind="bindings" class="combat-action" :class="{ 'action-warning': warningsFor(action).length, 'action-selected': isSelected(action) }" :aria-pressed="action.weapons || action.tech ? isSelected(action) : undefined" :disabled="!editable" @click="useBase(action)"><strong>{{ action.name }}</strong><small>{{ warningLabel(action) }}</small></button>
                  <button v-bind="helpBindings" class="action-help"><span aria-hidden="true">ⓘ</span></button>
                </div>
              </template>
            </RulesBadge>
          </div>
        </section>
      </div>
      <details v-if="otherActions.length" class="feature-actions"><summary>More actions</summary><div class="feature-list">
        <RulesBadge v-for="action in otherActions" :key="action.id" :badge="actionRules(action, actor.kind)">
          <template #trigger="{ bindings, helpBindings }">
            <div class="action-control">
              <button v-bind="bindings" class="more-action" :disabled="!editable" @click="useBase(action)">{{ action.name }} <small>{{ costLabel(action) }}</small></button>
              <button v-bind="helpBindings" class="action-help"><span aria-hidden="true">ⓘ</span></button>
            </div>
          </template>
        </RulesBadge>
      </div></details>
      <div class="action-utilities">
        <RulesBadge v-if="actor.kind === 'mech'" :badge="actionRules({ id: 'overcharge', name: 'Overcharge', cost: 0, payment: 'free' }, actor.kind)">
          <template #trigger="{ bindings, helpBindings }">
            <div class="action-control overcharge-control">
              <button v-bind="bindings" class="utility-action primary" :disabled="!editable" @click="overcharge">Overcharge · {{ overchargeCost }} heat{{ state.overcharges ? ' · used' : '' }}</button>
              <button v-bind="helpBindings" class="action-help"><span aria-hidden="true">ⓘ</span></button>
            </div>
          </template>
        </RulesBadge>
        <button :disabled="!editable" @click="choose({ id: 'boost', name: 'Boost', cost: 1, payment: state.freeActions ? 'overcharge' : 'free' })">{{ state.freeActions ? `Overcharge action · ${state.freeActions} available` : 'Feature-granted Boost' }}</button>
        <template v-for="name in ['Overwatch', 'Brace']" :key="name">
          <RulesBadge v-if="name === 'Overwatch' || actor.kind === 'mech'" :badge="actionRules({ id: name.toLowerCase(), name, cost: 0, payment: 'reaction' }, actor.kind)">
            <template #trigger="{ bindings, helpBindings }">
              <div class="action-control reaction-control">
                <button v-bind="bindings" class="utility-action reaction-button" :disabled="!editable" @click="reaction(name)">{{ name }} · reaction</button>
                <button v-bind="helpBindings" class="action-help"><span aria-hidden="true">ⓘ</span></button>
              </div>
            </template>
          </RulesBadge>
        </template>
      </div>
      <details v-if="features.length" class="feature-actions"><summary>Imported feature actions ({{ features.length }})</summary><div class="feature-list"><button v-for="f in features" :key="`${f.item.key}:${f.index}`" :class="{ 'reaction-button': f.action.activation.toLowerCase() === 'reaction' }" :disabled="!editable || (!pool && duelistMove(f.item, f.action) === 'Deflect')" @click="selectFeature(f.item, f.action, f.index)">{{ f.action.name || f.item.name }} <small>{{ f.action.activation || 'Choose cost' }}{{ f.action.frequency ? ` · ${f.action.frequency}` : '' }}</small></button></div></details>
      <p v-if="notice" class="combat-notice" role="status">{{ notice }}</p>
      <div v-if="draft && !spinPanel" ref="selectionPanel" class="action-selection" aria-label="Guided action selection">
        <header><h3>{{ draft.action.name }}</h3><span>CHOOSE ACTION</span></header>
        <p v-if="draft.action.detail" class="action-hint">{{ draft.action.detail }}</p>
        <label v-if="draft.move === 'Deflect'">Blademaster dice to spend
          <select v-model.number="draft.deflectDice" :disabled="!editable || !pool">
            <option v-for="n in pool" :key="n" :value="n">{{ n }}d6</option>
          </select>
          {{ pool }} available · Any 5+ grants Resistance
        </label>
        <label v-if="draft.preparing">Prepared action <select :value="draft.action.id.replace('prepare:', '')" :disabled="!editable" @change="prepareChoice(($event.target as HTMLSelectElement).value)"><option v-for="a in actions.filter(a => a.cost === 1 && a.id !== 'prepare')" :key="a.id" :value="a.id">{{ a.name }}</option></select></label>
        <label v-else-if="draft.action.weapons">Attack action <select :value="draft.action.id" :disabled="!editable" @change="changeAttack(($event.target as HTMLSelectElement).value)"><option v-for="a in actions.filter(a => a.weapons)" :key="a.id" :value="a.id">{{ a.name }}</option><option value="overwatch">Overwatch</option></select></label>
        <label v-if="draft.preparing">Trigger <input v-model="draft.trigger" :disabled="!editable" maxlength="300" placeholder="When …, then …"></label>
        <div v-if="draft.action.weapons" class="weapon-choices"><div v-for="item in weapons" :key="item.key" class="weapon-choice"><div><strong>{{ item.name }}</strong><small>{{ equipmentClassification(item) }}{{ actor.kind === 'mech' && item.mount ? ` · ${item.mount}` : '' }}</small></div><select :aria-label="`${item.name} action role`" :disabled="!editable" :value="draft.weapons.find(w => w.key === item.key)?.auxiliary ? 'auxiliary' : draft.weapons.some(w => w.key === item.key) ? 'primary' : ''" @change="selectWeapon(item.key, $event)"><option value="">Not selected</option><option value="primary">Primary weapon</option><option v-if="actor.kind === 'mech'" value="auxiliary">Auxiliary follow-up</option></select></div><p v-if="!weapons.length">No weapon data is available in this loadout.</p></div>
        <div v-if="draft.action.tech" class="tech-options">
          <div v-for="n in (draft.action.cost === 2 ? 2 : 1)" :key="n" class="tech-option">
            <label>Tech option {{ n }}
              <select v-model="draft.options[n - 1]" :disabled="!editable" :aria-describedby="`${techId}-tech-${n}`">
                <option v-for="option in tech" :key="option">{{ option }}</option>
              </select>
            </label>
            <p :id="`${techId}-tech-${n}`" class="tech-description" aria-live="polite">{{ techDescription(draft.options[n - 1], actor.kind) }}</p>
          </div>
          <p v-if="draft.action.cost === 2" class="action-hint">{{ actor.kind === 'npc' ? 'NPCs must choose two different options.' : 'You can choose the same option twice.' }}</p>
        </div>
        <p v-if="draft.action.orator" class="action-hint">Free Action · {{ oratorCostLabel }} · {{ document.oratorDice ?? 0 }} / 3 available · You must be able to communicate with the target.</p>
        <div v-else-if="draft.move !== 'Deflect' && !unstoppable(draft.move)" class="action-payment"><label>Use as<select v-model="draft.payment" :disabled="!editable"><option value="standard">Standard action</option><option value="free">Free · feature / ruling</option><option value="overcharge">Free · Overcharge</option><option value="reaction">Reaction</option><option value="protocol">Protocol</option></select></label><label v-if="draft.payment === 'standard'">Cost<select v-model.number="draft.action.cost" :disabled="!editable"><option :value="1">Quick action</option><option :value="2">Full action</option></select></label></div>
        <ul v-if="selectedWarnings.length" class="action-warnings" aria-label="Action warnings"><li v-for="warning in selectedWarnings" :key="warning">{{ warning }}</li></ul>
        <div class="action-footer">
          <span v-if="draft.move === 'Deflect'" class="action-hint">Spends the selected dice and records a reaction. Undo does not refund dice.</span>
          <span v-else-if="draft.action.orator" class="action-hint">Marks Voice of Reason used. Undo leaves the dice and checkbox unchanged.</span>
          <span v-else-if="draft.move" class="action-hint">Subtract one die manually on the Duelist card.</span>
          <span v-else-if="draft.action.effect === 'spin-up' || draft.action.effect === 'cease-spin'" class="action-hint">Confirm to change this weapon’s profile. Undo restores the previous mode.</span>
          <span v-else class="action-hint">Warnings do not block actions. Apply costs and effects manually.</span>
          <div><button @click="draft = undefined">Cancel</button><button class="primary" :class="{ 'reaction-button': draft.payment === 'reaction' }" :disabled="!editable || !ready" @click="commit">{{ draft.action.orator ? 'Spend ' + oratorCostLabel : draft.move === 'Deflect' ? 'Roll Deflect' : 'Begin ' + draft.action.name }}</button></div>
        </div>
      </div>
      <div v-else-if="active && !state.prepared && !spinPanel" class="action-selection" aria-label="Active action">
        <header><h3>{{ active.action.name }}</h3><span>ACTION RECORDED</span></header><p class="action-hint">{{ active.payment }}{{ active.cost ? ` · ${active.cost} quick slot${active.cost === 1 ? '' : 's'}` : '' }}<template v-if="!spinWeapon"> · Rolls below do not spend another action.</template></p>
        <div v-for="choice in active.weapons" :key="choice.key" class="weapon-choice"><template v-for="item in allItems.filter(i => i.key === choice.key)" :key="item.key"><div><strong>{{ item.name }}</strong><small>{{ choice.auxiliary ? 'Auxiliary follow-up · no bonus damage' : equipmentClassification(item) }}</small></div><div class="resolve-buttons"><button v-if="!item.noAttack" :disabled="!editable || items[item.key]?.destroyed" @click="emit('attack', item)">Attack</button><button v-for="(d, index) in damageOptions(item)" :title="d.hint" :key="index" :disabled="!editable || items[item.key]?.destroyed" @click="emit('damage', item, index)">{{ d.expression }} {{ d.type }}</button></div><CriticalDamageControls :item="item" :disabled="!editable || !!items[item.key]?.destroyed" /></template><p v-if="!allItems.some(i => i.key === choice.key)" class="action-hint">Weapon no longer present; finish this action and select the new loadout.</p></div>
        <p v-if="active.options.length">{{ active.options.join(' + ') }}</p>
        <button v-if="['ram', 'grapple', 'improvised-attack'].includes(active.action.id) || active.options.includes('Invade') || active.action.id === 'search' && actor.kind !== 'pilot'" :disabled="!editable" @click="actionCheck">Roll {{ active.options.includes('Invade') ? 'Invade' : active.action.name }}</button>
        <p v-if="active.action.id === 'stabilize'" class="action-hint">{{ actor.kind === 'npc' ? 'NPC Stabilize clears heat and Exposed and reloads Loading weapons. It does not restore HP or clear other conditions.' : 'Choose one: clear heat and Exposed, or spend a repair to restore HP. Also choose one: reload, clear burn, or clear an eligible condition from yourself or an adjacent ally.' }} Apply these choices using the resource and equipment controls.</p>
        <div v-if="spinWeapon" class="profile-summary">
          <strong>{{ spinWeapon.name }}</strong>
          <span v-for="(part, index) in spinWeapon.damage" :key="index">{{ part.expression }} {{ part.type }}</span>
          <span v-for="(tag, index) in displayedTags(spinWeapon)" :key="tag.id + index">{{ tag.label }}</span>
          <span v-if="spinWeapon.spinMode === 'spinning' && conditions.includes('Slowed')">Slowed</span>
        </div>
        <p v-else-if="active.action.orator" class="action-hint">{{ active.action.detail }}</p>
        <p v-else-if="!active.weapons.length" class="action-hint">Use the rules on your sheet to resolve this action. Saves, target effects, damage, heat, limited uses and reloads remain manual.</p>
        <ul v-if="active.warnings.length" class="action-warnings"><li v-for="warning in active.warnings" :key="warning">{{ warning }}</li></ul>
        <div class="action-footer"><span></span><button :disabled="!editable" @click="finish">Finish action</button></div>
      </div>
      <div v-if="state.prepared" class="combat-notice"><b>{{ state.prepared.name }} held</b><p>{{ state.prepared.detail }}</p><button class="reaction-button" :disabled="!editable" @click="prepared(true)">Trigger prepared action</button> <button :disabled="!editable" @click="prepared(false)">Drop prepared action</button></div>
      <div class="action-history"><h4>THIS TURN</h4><p v-if="!state.entries.length" class="action-hint">No actions spent</p><ol><li v-for="entry in state.entries" :key="entry.id">{{ entry.action.name }} · {{ entry.payment === 'standard' ? entry.cost === 2 ? 'Full' : 'Quick' : entry.payment }}{{ entry.warnings.length ? ' ⚠' : '' }}</li></ol></div>
      <div class="turn-controls"><span class="action-hint">{{ state.active ? 'Your turn' : 'Outside your turn' }}<template v-if="actor.kind === 'npc'"> · {{ activationMax }} {{ activationMax === 1 ? 'activation' : 'activations' }} per round</template></span><div><button :disabled="!canUndo" @click="undo">Undo</button><button class="primary" :disabled="!editable" @click="endTurn">End turn</button><button :disabled="!editable" @click="otherTurn">Other character’s turn</button></div></div>
      <p class="action-hint">Other character’s turn refreshes only the per-turn reaction allowance. Start turn/activation refreshes this character’s actions and reaction uses. Features that alter refresh timing remain manual.</p>
    </div>
  </CollapsibleSection>
</template>

<style scoped>
.steady-aim-status { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; padding: 12px; margin-bottom: 12px; border: 1px solid var(--line); font-size: 12px; line-height: 1.6; }
.start-turn { background: #337451; border-color: #337451; color: #fff; font: 600 12px Inter, Arial, sans-serif; letter-spacing: 0; }
.start-turn:hover:not(:disabled) { background: #286040; border-color: #286040; }
.theme-dark .start-turn { background: #9bcbb6; border-color: #9bcbb6; color: #17372a; }
.theme-dark .start-turn:hover:not(:disabled) { background: #b3dec9; border-color: #b3dec9; }
.start-turn.turn-started, .theme-dark .start-turn.turn-started { background: #f0c85a; border-color: #bd942e; color: #382b0b; }
.start-turn.turn-started:hover:not(:disabled), .theme-dark .start-turn.turn-started:hover:not(:disabled) { background: #f7d777; border-color: #bd942e; }
.action-budget { display: grid; grid-template-columns: 1.4fr 1fr; gap: 18px; align-items: center; }
.budget-label { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 8px; font: 12px var(--mono); }
.budget-pips { display: flex; gap: 6px; margin: 8px 0; }
.budget-pips span { height: 8px; flex: 1; background: #438169; }
.budget-pips .used { background: var(--line); }
.action-hint { margin: 7px 0; font-size: 11px; line-height: 1.6; color: var(--muted); }
.action-groups { display: grid; grid-template-columns: 1.5fr 1fr; gap: 16px; margin-top: 18px; }
h4 { margin: 0 0 8px; font: 11px var(--mono); color: var(--muted); }
.action-buttons { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 7px; }
.combat-action { display: flex; flex-direction: column; gap: 3px; text-align: left; min-height: 60px; }
.combat-action strong { font: 600 21px var(--display); }
.combat-action small { font: 10px/1.4 var(--mono); font-weight: 400; }
.action-control { position: relative; min-width: 0; }
.action-control > .combat-action, .action-control > .more-action, .action-control > .utility-action { width: 100%; height: 100%; padding-right: 37px; }
.action-control > .utility-action { min-height: 34px; }
.action-control > .action-help { position: absolute; top: 3px; right: 3px; width: 28px; height: 28px; padding: 0; border-color: transparent; background: transparent; color: inherit; text-align: center; font: 17px/1 Arial, sans-serif; cursor: help; }
.action-help:hover, .action-help:focus-visible { border-color: var(--line); }
.reaction-control > .action-help, .overcharge-control > .action-help { color: #fff; }
.action-warning, .combat-notice, .action-warnings { color: #77410e; }
.action-warning { border-color: #af7a36; background: #fff0d9; }
.combat-notice, .action-warnings { background: #fff0d9; padding: 10px 14px; margin: 12px 0; font-size: 12px; line-height: 1.6; }
ul.action-warnings { padding-left: 30px; }
.action-utilities, .turn-controls, .action-footer, .resolve-buttons { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.action-utilities { margin-top: 16px; padding-top: 12px; border-top: 1px solid var(--line); }
.action-utilities button { font-size: 11px; }
.feature-actions { margin-top: 10px; }
.feature-list { display: flex; flex-wrap: wrap; gap: 6px; padding: 8px 0; }
.feature-list button { text-align: left; font-size: 12px; }
.feature-list small { display: block; color: var(--muted); }
.action-selection { background: #eef1ec; border: 1px solid var(--line); border-top: 3px solid var(--red); padding: 16px; margin-top: 16px; scroll-margin-top: 12px; }
.action-selection header { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 12px; }
.action-selection h3 { font: 600 26px var(--display); margin: 0; overflow-wrap: anywhere; }
.action-selection header span { font: 10px var(--mono); color: var(--muted); }
.action-selection label { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin-bottom: 10px; font-size: 12px; }
.action-selection input { flex: 1; min-width: 120px; }
.profile-summary { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 12px 0; font-size: 13px; }
.profile-summary span { border: 1px solid var(--line); padding: 4px 6px; font: 11px var(--mono); }
.tech-options { display: flex; flex-wrap: wrap; gap: 10px 20px; }
.tech-option { flex: 1 1 270px; min-width: 0; padding-left: 12px; border-left: 2px solid var(--line); }
.tech-option label { margin-bottom: 6px; }
.tech-description { margin: 0; font-size: 12px; line-height: 1.55; }
.tech-options .action-hint { flex-basis: 100%; margin: 0; }
.weapon-choice { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; padding: 12px 0; border-top: 1px solid var(--line); }
.weapon-choice > div { min-width: 0; overflow-wrap: anywhere; }
.weapon-choice small { display: block; font-size: 11px; color: var(--muted); }
.weapon-choice select { max-width: 100%; }
.action-payment { display: flex; flex-wrap: wrap; gap: 8px 20px; margin-top: 12px; }
.action-footer, .turn-controls { justify-content: space-between; margin-top: 14px; }
.action-footer > div, .turn-controls > div { display: flex; flex-wrap: wrap; gap: 8px; }
.action-history { border-top: 1px solid var(--line); margin-top: 16px; padding-top: 12px; }
.action-history ol { list-style: none; padding: 0; margin: 0; display: flex; flex-wrap: wrap; gap: 6px; }
.action-history li { border-left: 2px solid var(--red); background: #eef1ec; padding: 6px 8px; font: 11px/1.5 var(--mono); overflow-wrap: anywhere; }
.theme-dark .action-selection, .theme-dark .action-history li { background: #252c3b; }
.theme-dark .action-warning, .theme-dark .combat-notice, .theme-dark .action-warnings { color: #efc285; background: #383026; }
.theme-dark .action-warning { border-color: #bb9462; }
.theme-dark .budget-pips span:not(.used) { background: #9bcbb6; }
.combat-action.action-selected { background: #dcefe3; border-color: #337451; color: #17462e; box-shadow: inset 0 0 0 1px #337451; }
.theme-dark .combat-action.action-selected { background: #203f33; border-color: #9bcbb6; color: #d4f4df; box-shadow: inset 0 0 0 1px #9bcbb6; }
@media (max-width: 650px) { .action-budget, .action-groups { grid-template-columns: 1fr; } .action-selection { padding: 12px; } }
</style>
