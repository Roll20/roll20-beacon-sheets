<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { displayedActions } from '../domain/actions';
import { duelistMove, duelistRank, unstoppable } from '../domain/duelist';
import type { Equipment, EquipmentAction } from '../domain/types';
import RulesBadge from './RulesBadge.vue';
import TalentDicePool from './TalentDicePool.vue';

const props = defineProps<{ item: Equipment; dice: number; used: boolean; editable: boolean; canAct: boolean }>();
const emit = defineEmits<{
  dice: [count: number]; used: [value: boolean];
  action: [item: Equipment, action: EquipmentAction, index: number, dice: number];
}>();
const count = ref(1);
watch(() => props.dice, dice => { count.value = Math.max(1, Math.min(count.value, dice)); });
const choices = computed(() => displayedActions(props.item).flatMap((action, index) => {
  const move = duelistMove(props.item, action);
  if (!move) return [];
  const badge = { id: 'duelist-' + move, label: move, description: [action.trigger, action.description].filter(Boolean).join('<br>') };
  return [{ action, index, move, badge }];
}));
</script>

<template>
  <TalentDicePool class="duelist" name="Blademaster" :dice="dice" :editable="editable" @dice="emit('dice', $event)">
    <p>Gain 1 on a Main Melee hit once per round. Clear at scene end. Only Deflect spends dice automatically.</p>
    <template v-for="{ action, index, move, badge } in choices" :key="move">
      <label v-if="move === 'Ram' && duelistRank(item) === 3" class="unstoppable">
        <input type="checkbox" :disabled="!editable" :checked="used" @change="emit('used', !used)"> Unstoppable used · 1/round
      </label>
      <RulesBadge :badge="badge">
        <template #trigger="{ bindings, helpBindings }">
          <div class="move">
            <button v-bind="bindings" :class="{ 'reaction-button': action.activation === 'Reaction' }"
              :aria-label="unstoppable(move) ? action.name : move"
              :disabled="!editable || !canAct || (move === 'Deflect' && !dice)"
              @click="emit('action', item, action, index, count)">{{ move }}</button>
            <select v-if="move === 'Deflect'" v-model.number="count" aria-label="Deflect dice" :disabled="!editable || !canAct || !dice">
              <option v-for="n in Math.max(1, dice)" :key="n" :value="n">{{ dice ? n : 0 }}d6</option>
            </select>
            <small>{{ action.activation }}</small>
            <button v-bind="helpBindings" class="help"><span aria-hidden="true">ⓘ</span></button>
          </div>
        </template>
      </RulesBadge>
    </template>
    <p v-if="!canAct">Select a mech to use Duelist abilities.</p>
  </TalentDicePool>
</template>

<style scoped>
.move, .unstoppable { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
p { color: var(--muted); font: 11px/1.6 Inter, sans-serif; margin: 8px 0; }
.move { padding-top: 6px; }
.move button:first-child { flex: 1; text-align: left; padding: 8px; min-width: 74px; }
.move small { font: 10px var(--mono); text-transform: uppercase; min-width: 74px; text-align: right; }
select { padding: 6px 3px; font: 12px var(--mono); }
.move .help { font: 17px Arial, sans-serif; cursor: help; padding: 4px; background: transparent; border-color: transparent; }
.unstoppable { margin-top: 12px; padding: 10px 0 4px; border-top: 1px solid var(--line); font-size: 12px; }
</style>
