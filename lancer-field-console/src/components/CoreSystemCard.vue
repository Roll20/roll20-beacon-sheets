<script setup lang="ts">
import type { Equipment, EquipmentAction, ItemState } from '../domain/types';
import EquipmentCard from './EquipmentCard.vue';

defineProps<{ powers: Equipment[]; items?: Record<string, ItemState>; combat: boolean; editable: boolean }>();
const emit = defineEmits<{
  action: [item: Equipment, action: EquipmentAction, index: number];
  update: [key: string, field: keyof ItemState, value: ItemState[keyof ItemState]];
  attack: [item: Equipment];
  damage: [item: Equipment, index: number];
}>();
</script>

<template>
  <component :is="powers.length > 1 ? 'article' : 'div'" class="core-system" :class="{ 'equipment-card divided': powers.length > 1 }">
    <template v-if="powers.length > 1">
      <div class="card-kicker">Core system</div>
      <div class="equipment-title"><span class="equipment-symbol" aria-hidden="true">▧</span><h3>{{ powers[0].data.name || 'Core system' }}</h3></div>
    </template>
    <div :class="{ 'core-pair': powers.length > 1 }">
      <EquipmentCard v-for="(power, index) in powers" :key="power.key" :item="power"
        :core-section="powers.length > 1 ? (index === 0 ? 'Active' : 'Passive') : undefined"
        :state="items?.[power.key]" :combat="combat" :editable="editable"
        @action="(item, action, i) => emit('action', item, action, i)" @attack="emit('attack', $event)"
        @damage="(item, i) => emit('damage', item, i)" @update="(key, field, value) => emit('update', key, field, value)" />
    </div>
  </component>
</template>

<style scoped>
.core-system { min-width: 0; }
.divided { grid-column: 1 / -1; container-type: inline-size; }
.core-pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); border-top: 1px solid var(--line); margin-top: 14px; padding-top: 14px; }
.core-section:first-child { padding-right: 16px; }
.core-section + .core-section { border-left: 1px solid var(--line); padding-left: 16px; }
@container (max-width: 550px) {
  .core-pair { grid-template-columns: minmax(0, 1fr); }
  .core-section:first-child { padding-right: 0; }
  .core-section + .core-section { border-left: 0; border-top: 1px solid var(--line); padding: 14px 0 0; margin-top: 14px; }
}
</style>
