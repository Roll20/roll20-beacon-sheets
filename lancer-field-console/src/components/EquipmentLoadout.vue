<script setup lang="ts">
import { computed } from 'vue';
import type { Actor, Equipment, EquipmentAction, ItemState } from '../domain/types';
import { mechEquipmentSections } from '../domain/equipment';
import EquipmentCard from './EquipmentCard.vue';
import CollapsibleSection from './CollapsibleSection.vue';
import type { SectionScope } from './sectionPreferences';
const props = defineProps<{ scope: SectionScope; actor: Actor; items: Record<string, ItemState>; combat: boolean; editable: boolean }>();
const emit = defineEmits<{ paint: [item: Equipment]; action: [item: Equipment, action: EquipmentAction, index: number]; attack: [item: Equipment]; damage: [item: Equipment, index: number]; update: [key: string, field: keyof ItemState, value: ItemState[keyof ItemState]] }>();
const grouped = computed(() => mechEquipmentSections(props.actor));
</script>

<template>
  <div class="equipment-loadout">
    <template v-if="actor.kind === 'mech'">
      <CollapsibleSection :scope="scope" section-id="weapons" title="WEAPONS &amp; MOUNTS" :meta="`${grouped.mounts.length} MOUNTS`">
        <section v-for="mount in grouped.mounts" :key="mount.id" class="mount-group" :aria-label="mount.label">
          <h4 class="mount-heading">{{ mount.label }}</h4>
          <div class="equipment-grid" :class="{ 'single-weapon': mount.items.length === 1 }"><EquipmentCard v-for="item in mount.items" :key="item.key" :item="item" :state="items[item.key]" :combat="combat" :editable="editable" @action="(item, action, index) => emit('action', item, action, index)" @attack="emit('attack', $event)" @damage="(item, index) => emit('damage', item, index)" @update="(key, field, value) => emit('update', key, field, value)" /></div>
          <p v-if="!mount.items.length" class="empty-mount">No weapon installed.</p>
        </section>
        <p v-if="!grouped.mounts.length" class="empty-note">No weapon mounts recorded.</p>
      </CollapsibleSection>
      <CollapsibleSection :scope="scope" section-id="systems" title="SYSTEMS" :meta="`${grouped.systems.length + ($slots.core ? 1 : 0)} ITEMS`">
        <div class="equipment-grid">
          <slot name="core" />
          <EquipmentCard v-for="item in grouped.systems" :key="item.key" :item="item" :state="items[item.key]" :combat="combat" :editable="editable" @paint="emit('paint', $event)" @action="(item, action, index) => emit('action', item, action, index)" @attack="emit('attack', $event)" @damage="(item, index) => emit('damage', item, index)" @update="(key, field, value) => emit('update', key, field, value)" />
        </div>
        <p v-if="!grouped.systems.length && !$slots.core" class="empty-note">No systems installed.</p>
      </CollapsibleSection>
      <CollapsibleSection v-if="grouped.unassigned.length" :scope="scope" section-id="other-equipment" title="OTHER EQUIPMENT" :meta="`${grouped.unassigned.length} ITEMS`">
        <p class="empty-note">No mount assignment recorded for these items.</p>
        <div class="equipment-grid"><EquipmentCard v-for="item in grouped.unassigned" :key="item.key" :item="item" :state="items[item.key]" :combat="combat" :editable="editable" @action="(item, action, index) => emit('action', item, action, index)" @attack="emit('attack', $event)" @damage="(item, index) => emit('damage', item, index)" @update="(key, field, value) => emit('update', key, field, value)" /></div>
      </CollapsibleSection>
    </template>
    <CollapsibleSection v-else :scope="scope" section-id="equipment" :title="actor.kind === 'npc' ? 'FEATURES & ARMAMENT' : 'EQUIPMENT & LOADOUT'" :meta="`${String(actor.equipment.length).padStart(2, '0')} ITEMS`">
      <div class="equipment-grid"><EquipmentCard v-for="item in actor.equipment" :key="item.key" :item="item" :state="items[item.key]" :combat="combat" :editable="editable" @action="(item, action, index) => emit('action', item, action, index)" @attack="emit('attack', $event)" @damage="(item, index) => emit('damage', item, index)" @update="(key, field, value) => emit('update', key, field, value)" /></div>
      <p v-if="!actor.equipment.length" class="empty-note">No equipment in this loadout.</p>
    </CollapsibleSection>
  </div>
</template>

<style scoped>
.mount-group { margin-bottom: 20px; }
.single-weapon { grid-template-columns: minmax(0, 1fr); }
.mount-heading { margin: 0 0 10px; padding: 8px 12px; border-left: 3px solid var(--red); border-bottom: 1px solid var(--line); font: 600 14px/1.5 var(--mono); text-transform: uppercase; overflow-wrap: anywhere; }
.empty-mount { margin: 0; padding: 16px; border: 1px dashed var(--line); font-size: 12px; }
</style>
