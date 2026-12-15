<script setup lang="ts">
import { computed, inject } from 'vue';
import type { Equipment } from '../domain/types';
import { damageChoice, emptyAttackHistory, type DamageMode } from '../domain/critical';
import { criticalControlsKey } from './criticalControls';
const props = defineProps<{ item: Equipment; disabled: boolean }>();
const controls = inject(criticalControlsKey, undefined);
const state = computed(() => controls?.state(props.item) || emptyAttackHistory());
const choice = computed(() => damageChoice(state.value));
function mode(event: Event) { if (!props.disabled) controls?.mode(props.item, (event.target as HTMLSelectElement).value as DamageMode); }
function select(event: Event) {
  if (props.disabled) return;
  const value = (event.target as HTMLSelectElement).value;
  controls?.select(props.item, value ? Number(value) : undefined);
}
</script>

<template>
  <div v-if="controls && item.damage.length" class="critical-controls" :aria-label="`${item.name} damage controls`">
    <label>Damage <select :aria-label="`${item.name} damage mode`" :disabled="disabled" :value="state.mode" @change="mode"><option value="auto">Auto ({{ choice.critical ? 'Critical' : 'Normal' }})</option><option value="normal">Normal</option><option value="critical">Critical</option></select></label>
    <label v-if="state.rolls.length > 1 || (state.rolls.length && !state.selected)">Attack result <select :aria-label="`${item.name} attack result`" :disabled="disabled" :value="state.selected ?? ''" @change="select"><option value="">No attack selected</option><option v-for="result in state.rolls" :key="result.id" :value="result.id">Attack {{ result.ordinal }} · {{ result.total }}{{ result.critical ? ' · Critical if hit' : '' }}</option></select></label>
    <span v-else-if="choice.attack" class="critical-context" :class="{ eligible: choice.attack.critical }">Attack {{ choice.attack.ordinal }} · {{ choice.attack.total }}{{ choice.attack.critical ? ' · Critical if hit' : '' }}</span>
    <span v-if="state.failed" class="critical-context">Attack failed; no result selected automatically.</span>
  </div>
</template>

<style scoped>
.critical-controls { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; width: 100%; margin-top: 10px; font: 11px/1.5 var(--mono); }
.critical-controls label { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; max-width: 100%; min-width: 0; }
.critical-controls select { min-width: 0; max-width: 100%; font: inherit; padding: 5px; }
.critical-context { overflow-wrap: anywhere; }
.critical-context.eligible { font-weight: 600; color: var(--red); }
</style>
