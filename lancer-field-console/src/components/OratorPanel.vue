<script setup lang="ts">
import { computed } from 'vue';
import { displayedActions } from '../domain/actions';
import { oratorCost, oratorMove, startingOratorDice } from '../domain/orator';
import type { Equipment, EquipmentAction } from '../domain/types';
import RulesBadge from './RulesBadge.vue';
import TalentDicePool from './TalentDicePool.vue';

const props = defineProps<{ item: Equipment; dice: number; used: boolean; editable: boolean; canAct: boolean }>();
const emit = defineEmits<{
  dice: [count: number]; used: [value: boolean]; reset: [];
  action: [item: Equipment, action: EquipmentAction, index: number];
}>();
const startingDice = computed(() => startingOratorDice(props.item));
const choices = computed(() => displayedActions(props.item).flatMap((action, index) => {
  const move = oratorMove(props.item, action);
  if (!move) return [];
  const badge = { id: 'orator-' + move, label: move, description: [action.trigger, action.description].filter(Boolean).join('<br>') };
  return [{ action, index, move, badge, cost: oratorCost(move) }];
}));
</script>

<template>
  <TalentDicePool class="orator" name="Orator" :dice="dice" :editable="editable" @dice="emit('dice', $event)">
    <div class="reset">
      <button :disabled="!editable" @click="emit('reset')">Reset for combat</button>
      <span>Start with {{ startingDice }} {{ startingDice === 1 ? 'die' : 'dice' }}</span>
    </div>
    <p>At turn end, add 1 die if you didn’t attack or force a hostile character to make a save. Clear at scene end.</p>
    <label>
      <input type="checkbox" :disabled="!editable" :checked="used" @change="emit('used', !used)">
      Voice of Reason used · 1/round
    </label>
    <p v-if="used" class="inline-warning">Already used this round. Uncheck at the start of the next round.</p>
    <RulesBadge v-for="{ action, index, move, badge, cost } in choices" :key="move" :badge="badge">
      <template #trigger="{ bindings, helpBindings }">
        <div class="move">
          <button v-bind="bindings" :disabled="!editable || !canAct" @click="emit('action', item, action, index)">{{ move }}</button>
          <span class="cost">{{ cost }} {{ cost === 1 ? 'die' : 'dice' }}</span>
          <small>{{ action.activation }}</small>
          <button v-bind="helpBindings" class="help"><span aria-hidden="true">ⓘ</span></button>
        </div>
      </template>
    </RulesBadge>
    <p>With Encourage, your ally adds 1 Accuracy to their Systems check.</p>
    <p v-if="!canAct">Select a mech to use Orator abilities.</p>
  </TalentDicePool>
</template>

<style scoped>
.orator { container-type: inline-size; }
.reset, label { display: flex; align-items: center; gap: 6px; }
.reset { flex-wrap: wrap; justify-content: space-between; font-size: 11px; }
.reset button { padding: 6px 8px; }
.reset span, p:not(.inline-warning) { color: var(--muted); }
p { font: 11px/1.6 Inter, sans-serif; margin: 8px 0; }
label { margin-top: 12px; padding: 10px 0 4px; border-top: 1px solid var(--line); font-size: 12px; }
.move { display: grid; grid-template-columns: 1fr 6ch auto auto; align-items: center; gap: 6px; padding-top: 6px; }
.move button:first-child { text-align: left; padding: 8px; }
.cost { font: 600 11px var(--mono); text-align: right; }
.move small { margin-left: 6px; font: 10px var(--mono); text-transform: uppercase; text-align: right; }
.move .help { font: 17px Arial, sans-serif; cursor: help; padding: 4px; background: transparent; border-color: transparent; }
@container (max-width: 260px) {
  .move { grid-template-columns: 1fr auto auto; row-gap: 2px; }
  .move button { grid-row: span 2; }
  .cost, .move small { grid-column: 2; }
  .move .help { grid-area: 1 / 3 / 3; }
}
</style>
