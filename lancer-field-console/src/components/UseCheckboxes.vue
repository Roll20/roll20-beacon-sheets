<script setup lang="ts">
import type { UsePool } from '../domain/uses';
defineProps<{ name: string; pool: UsePool; spent: number; editable: boolean }>();
const emit = defineEmits<{ change: [value: number] }>();
</script>
<template>
  <fieldset class="use-pool" :disabled="!editable">
    <legend>{{ pool.label }} <span>· {{ spent }}/{{ pool.capacity }} spent</span></legend>
    <div v-if="pool.capacity <= 100" class="use-boxes">
      <input v-for="use in pool.capacity" :key="use" type="checkbox" :checked="use <= spent"
        :aria-label="`${name} ${pool.label} use ${use} spent`"
        :title="`Mark ${use} uses spent; uncheck to restore uses`"
        @change="emit('change', ($event.target as HTMLInputElement).checked ? use : use - 1)">
    </div>
    <!-- Keep unusually large homebrew pools usable without thousands of nodes. -->
    <input v-else type="number" min="0" :value="spent" :aria-label="`${name} ${pool.label} uses spent`" @change="emit('change', Number(($event.target as HTMLInputElement).value))">
    <small v-if="spent >= pool.capacity">No uses remaining.</small>
  </fieldset>
</template>
<style scoped>
.use-pool { min-width: 0; margin: 12px 0 0; padding: 10px 12px; border: 1px solid var(--line); }
legend { padding: 0 5px; font: 600 11px/1.5 var(--mono); overflow-wrap: anywhere; }
legend span { font-weight: 400; }
.use-boxes { display: flex; flex-wrap: wrap; gap: 10px; }
.use-boxes input { margin: 0; width: 20px; height: 20px; cursor: pointer; }
.use-boxes input:disabled { cursor: default; }
small { display: block; margin-top: 8px; font-size: 10px; }
</style>
