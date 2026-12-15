<script setup lang="ts">
import RulesBadge from './RulesBadge.vue';
import { conditionRules } from '../domain/conditionRules';

defineProps<{ name: string; applied: boolean; editable: boolean; automaticSource?: string }>();
defineEmits<{ toggle: [] }>();
</script>

<template>
  <RulesBadge :badge="conditionRules(name)">
    <template #trigger="{ bindings, helpBindings }">
      <div class="condition-control">
        <button v-bind="bindings" class="condition-toggle" :class="{ applied: applied || !!automaticSource }" :aria-pressed="applied || !!automaticSource" :aria-label="automaticSource ? `${applied ? 'Remove' : 'Add'} manual ${name}` : undefined" :title="automaticSource ? `${automaticSource} applies this condition automatically. Click to ${applied ? 'remove' : 'add'} an independent manual source.` : undefined" :disabled="!editable" @click="$emit('toggle')">{{ name }}<small v-if="automaticSource"> · {{ automaticSource }}{{ applied ? ' + manual' : '' }}</small></button>
        <button v-bind="helpBindings" class="condition-help"><span aria-hidden="true">ⓘ</span></button>
      </div>
    </template>
  </RulesBadge>
</template>

<style scoped>
.condition-control { display: inline-flex; max-width: 100%; }
.condition-control > .condition-toggle { min-width: 0; overflow-wrap: anywhere; border-top-right-radius: 0; border-bottom-right-radius: 0; }
.condition-control > .condition-help { flex: 0 0 28px; min-height: 28px; padding: 0; border-left: 0; border-top-left-radius: 0; border-bottom-left-radius: 0; font: 17px/1 Arial, sans-serif; cursor: help; }
</style>
