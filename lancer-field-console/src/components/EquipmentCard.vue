<script setup lang="ts">
import DOMPurify from 'dompurify';
import { computed } from 'vue';
import type { Equipment, ItemState } from '../domain/types';
const props = defineProps<{ item: Equipment; state?: ItemState; combat?: boolean; editable: boolean }>();
const emit = defineEmits<{ attack: [item: Equipment]; damage: [item: Equipment, index: number]; update: [key: string, field: keyof ItemState, value: number | boolean] }>();
const html = computed(() => DOMPurify.sanitize(props.item.description, { ALLOWED_TAGS: ['b', 'strong', 'i', 'em', 'br', 'p', 'ul', 'ol', 'li', 'span'], ALLOWED_ATTR: [] }));
const weapon = computed(() => ['weapons'].includes(props.item.category) || props.item.damage.length > 0 || props.item.attackBonus !== undefined || ['weapon', 'tech'].includes(String(props.item.data.type).toLowerCase()));
</script>
<template>
  <article class="equipment-card" :class="{ destroyed: state?.destroyed }">
    <div class="card-kicker"><span>{{ item.mount || item.category.replaceAll('_', ' ') }}</span><span>{{ item.range }}</span></div>
    <div class="equipment-title"><span class="equipment-symbol" aria-hidden="true">{{ weapon ? '⌖' : '▧' }}</span><h3>{{ item.name }}</h3></div>
    <div v-if="item.tags.length" class="tags"><span v-for="tag in item.tags" :key="tag">{{ tag }}</span></div>
    <div v-if="weapon" class="weapon-actions">
      <button v-if="!item.noAttack" class="attack-button" :disabled="!editable || state?.destroyed" @click="emit('attack', item)">⌖ Attack</button>
      <button v-for="(damage, index) in item.damage" :key="index" :disabled="!editable || state?.destroyed" @click="emit('damage', item, index)">{{ damage.expression }} <span>{{ damage.type }}</span></button>
    </div>
    <details v-if="html" :open="!combat"><summary>Rules &amp; effects</summary><div class="rules-copy" v-html="html"></div></details>
    <div v-if="combat && state" class="item-trackers">
      <label v-if="item.limited">Uses spent <input type="number" min="0" :aria-label="`${item.name} uses spent`" :value="state.uses" :disabled="!editable" @change="emit('update', item.key, 'uses', Number(($event.target as HTMLInputElement).value))"> / {{ item.limited }}</label>
      <label v-if="item.loading"><input type="checkbox" :checked="state.loaded" :disabled="!editable" @change="emit('update', item.key, 'loaded', ($event.target as HTMLInputElement).checked)"> Loaded</label>
      <label><input type="checkbox" :checked="state.destroyed" :disabled="!editable" @change="emit('update', item.key, 'destroyed', ($event.target as HTMLInputElement).checked)"> Destroyed</label>
    </div>
    <p v-if="combat && state && item.loading && !state.loaded" class="inline-warning">Unloaded — reload before firing.</p>
    <p v-if="combat && state && item.limited && state.uses >= item.limited" class="inline-warning">No limited uses remaining.</p>
  </article>
</template>
