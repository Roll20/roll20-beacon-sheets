<script setup lang="ts">
import DOMPurify from 'dompurify';
import { computed } from 'vue';
import type { Equipment, EquipmentAction, ItemState } from '../domain/types';
import { displayedActions } from '../domain/actions';
import { actionBadge, displayedTags } from '../domain/tags';
import RulesBadge from './RulesBadge.vue';
import { damageOptions, equipmentClassification, isCustomPaintJob } from '../domain/equipment';
import { equipmentUsePools, spentUses, normalizeFrequencyUses } from '../domain/uses';
import UseCheckboxes from './UseCheckboxes.vue';
import CriticalDamageControls from './CriticalDamageControls.vue';
import { duelistMove, duelistRank } from '../domain/duelist';
import { oratorMove, oratorRank } from '../domain/orator';
const props = defineProps<{ item: Equipment; state?: ItemState; combat?: boolean; editable: boolean }>();
const emit = defineEmits<{ paint: [item: Equipment]; action: [item: Equipment, action: EquipmentAction, index: number]; attack: [item: Equipment]; damage: [item: Equipment, index: number]; update: [key: string, field: keyof ItemState, value: ItemState[keyof ItemState]] }>();
const usePools = computed(() => equipmentUsePools(props.item));
function updateUses(pool: string, value: number) {
  if (pool === 'limited') emit('update', props.item.key, 'uses', value);
  else emit('update', props.item.key, 'frequencyUses', { ...normalizeFrequencyUses(props.state?.frequencyUses), [pool]: value });
}
const sanitize = (value: string) => DOMPurify.sanitize(value, { ALLOWED_TAGS: ['b', 'strong', 'i', 'em', 'br', 'p', 'ul', 'ol', 'li', 'span'], ALLOWED_ATTR: [] });
const html = computed(() => sanitize(props.item.description));
const actions = computed(() => displayedActions(props.item).flatMap((action, index) => {
  if (duelistMove(props.item, action) || oratorMove(props.item, action)) return [];
  return [{ ...action, index, html: sanitize(action.description), triggerHtml: sanitize(action.trigger) }];
}));
const activations = computed(() => [...new Set(actions.value.map(a => a.activation).filter(Boolean))]);
const tags = computed(() => displayedTags(props.item));
const weapon = computed(() => ['weapons'].includes(props.item.category) || props.item.damage.length > 0 || props.item.attackBonus !== undefined || ['weapon', 'tech'].includes(String(props.item.data.type).toLowerCase()));
</script>
<template>
  <article class="equipment-card" :class="{ destroyed: state?.destroyed }">
    <div class="card-kicker"><span class="equipment-classification">{{ equipmentClassification(item) }}</span><span>{{ item.range }}</span></div>
    <div class="equipment-title"><span class="equipment-symbol" aria-hidden="true">{{ weapon ? '⌖' : '▧' }}</span><h3>{{ item.name }}</h3></div>
    <slot v-if="duelistRank(item)" name="duelist" />
    <slot v-if="oratorRank(item)" name="orator" />
    <div v-if="activations.length" class="tags action-types" aria-label="Action types"><RulesBadge v-for="activation in activations" :key="activation" :badge="actionBadge(activation)" /></div>
    <div v-if="tags.length" class="tags"><RulesBadge v-for="(tag, index) in tags" :key="index" :badge="tag" /></div>
    <div v-if="weapon" class="weapon-actions">
      <button v-if="!item.noAttack" class="attack-button" :disabled="!editable || state?.destroyed" @click="emit('attack', item)">⌖ Attack</button>
      <button v-for="(damage, index) in damageOptions(item)" :title="damage.hint" :key="index" :disabled="!editable || state?.destroyed" @click="emit('damage', item, index)">{{ damage.expression }} <span>{{ damage.type }}</span></button>
    </div>
    <div v-if="isCustomPaintJob(item)" class="weapon-actions">
      <button :disabled="!editable || state?.destroyed" title="Roll when taking Structure damage" @click="emit('paint', item)">Roll 1d6</button>
    </div>
    <CriticalDamageControls :item="item" :disabled="!editable || !!state?.destroyed" />
    <details v-if="html" :open="!combat"><summary>Rules &amp; effects</summary><div class="rules-copy" v-html="html"></div></details>
    <section v-if="actions.length" class="equipment-actions" aria-label="Actions and reactions">
      <div v-for="action in actions" :key="action.index" class="equipment-action">
        <div v-if="actions.length > 1 || action.name !== item.name" class="action-heading"><h4>{{ action.name }}</h4><RulesBadge v-if="action.activation" :badge="actionBadge(action.activation)" /></div>
        <button v-if="combat && action.activation.toLowerCase() !== 'passive'" class="use-feature" :class="{ 'reaction-button': action.activation.toLowerCase() === 'reaction' }" :disabled="!editable" @click="emit('action', item, action, action.index)">Use {{ action.name || item.name }}</button>
        <p v-if="action.frequency" class="action-frequency"><b>Frequency:</b> {{ action.frequency }}</p>
        <div v-if="action.triggerHtml" class="action-trigger"><b>Trigger:</b> <span v-html="action.triggerHtml"></span></div>
        <details v-if="action.html" :open="!combat"><summary>Effect</summary><div class="rules-copy" v-html="action.html"></div></details>
      </div>
    </section>
    <div v-if="usePools.length" class="uses-trackers" aria-label="Uses spent">
      <UseCheckboxes v-for="pool in usePools" :key="pool.key" :name="item.name" :pool="pool" :spent="spentUses(state, pool)" :editable="editable" @change="updateUses(pool.key, $event)" />
      <p class="uses-help">Checked = spent. Uncheck when refreshed.</p>
    </div>
    <div v-if="combat && state" class="item-trackers">
      <label v-if="item.loading"><input type="checkbox" :checked="state.loaded" :disabled="!editable" @change="emit('update', item.key, 'loaded', ($event.target as HTMLInputElement).checked)"> Loaded</label>
      <label><input type="checkbox" :checked="state.destroyed" :disabled="!editable" @change="emit('update', item.key, 'destroyed', ($event.target as HTMLInputElement).checked)"> Destroyed</label>
    </div>
    <p v-if="combat && state && item.loading && !state.loaded" class="inline-warning">Unloaded — reload before firing.</p>
  </article>
</template>

<style scoped>
.equipment-actions { margin-top: 12px; }
.equipment-action { border-top: 1px solid var(--line); padding: 12px 0 0; margin-top: 12px; overflow-wrap: anywhere; }
.action-heading { display: flex; align-items: baseline; flex-wrap: wrap; gap: 6px 12px; }
.action-heading h4 { margin: 0; font-size: 14px; }
.action-type { font: 600 12px var(--mono); }
.action-frequency, .action-trigger { margin: 8px 0; font-size: 12px; line-height: 1.6; }
.equipment-action details { margin-top: 8px; }
.uses-help { margin: 7px 0 0; font-size: 10px; }
</style>
