<script setup lang="ts">
import { ref, useId, watch } from 'vue';
import { sectionPreferences, type SectionScope } from './sectionPreferences';
import { activeRulesTooltip } from './rulesTooltip';

const props = defineProps<{ scope: SectionScope; sectionId: string; title: string; meta?: string }>();
const id = `section-${useId()}`;
const collapsed = ref(false);
watch(() => JSON.stringify([...props.scope, props.sectionId]), () => {
  activeRulesTooltip.value = null;
  collapsed.value = sectionPreferences.collapsed(props.scope, props.sectionId);
}, { immediate: true });

function toggle() {
  collapsed.value = !collapsed.value;
  if (collapsed.value) activeRulesTooltip.value = null;
  sectionPreferences.setCollapsed(props.scope, props.sectionId, collapsed.value);
}
function expand() { collapsed.value = false; sectionPreferences.setCollapsed(props.scope, props.sectionId, false); }
defineExpose({ expand });
</script>

<template>
  <section class="collapsible-section" :data-section="sectionId" :aria-labelledby="`${id}-toggle`">
    <h3 class="section-heading" :class="{ 'header-with-actions': !!$slots['header-actions'] }">
      <button :id="`${id}-toggle`" class="section-toggle" type="button" :aria-label="title" :aria-expanded="!collapsed" :aria-controls="`${id}-body`" @click="toggle">
        <span class="section-title"><span class="section-chevron" aria-hidden="true">{{ collapsed ? '▸' : '▾' }}</span>{{ title }}</span>
        <span v-if="meta && !$slots['header-actions']" class="section-meta">{{ meta }}</span>
      </button>
      <span v-if="$slots['header-actions']" class="section-header-actions"><slot name="header-actions" /></span>
      <span v-if="meta && $slots['header-actions']" class="section-meta">{{ meta }}</span>
    </h3>
    <div v-show="!collapsed" :id="`${id}-body`" class="section-body"><slot /></div>
  </section>
</template>

<style scoped>
.section-heading { position: relative; }
.section-toggle { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; border: 0; border-radius: 0; padding: 0; background: transparent; text-align: left; color: inherit; }
.section-toggle::after { content: ''; position: absolute; inset: 0; }
.header-with-actions { flex-wrap: wrap; justify-content: flex-start; }
.header-with-actions .section-toggle { position: relative; width: auto; min-width: 0; max-width: 100%; }
.section-heading.header-with-actions > .section-header-actions { display: inline-flex; flex-wrap: wrap; gap: 8px; background: transparent; padding: 0; margin-left: auto; }
.header-with-actions > .section-meta { margin-left: auto; }
.section-toggle:hover:not(:disabled) { background: transparent; }
.section-toggle:hover .section-title { text-decoration: underline; text-underline-offset: 3px; }
.section-heading:has(.section-toggle:focus-visible) { outline: 3px solid var(--red); outline-offset: 3px; }
.section-toggle:focus-visible { outline: none; }
.section-title { display: flex; align-items: center; gap: 8px; min-width: 0; font: 700 18px var(--display); letter-spacing: 1px; overflow-wrap: anywhere; }
.section-chevron { flex: 0 0 12px; font: 14px var(--mono); }
.section-meta { flex-shrink: 0; max-width: 40%; font: 9px var(--mono); letter-spacing: .6px; color: var(--muted); text-align: right; overflow-wrap: anywhere; }
.theme-dark .section-title { color: #fff; }
.theme-dark .section-meta { color: #adb6c2; background: #151b24; padding-left: 8px; }
@media (max-width: 600px) { .section-meta { font-size: 7px; } }
</style>
