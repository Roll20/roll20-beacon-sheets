<script setup lang="ts">
import { computed } from 'vue';
import RulesBadge from './RulesBadge.vue';
import { actorStatus } from '../domain/status';
import type { Kind, Meltdown, Resource } from '../domain/types';
const props = defineProps<{ kind: Kind; resources: Record<string, Resource>; conditions: string[]; meltdown?: Meltdown }>();
const status = computed(() => actorStatus(props.kind, props.resources, props.conditions, props.meltdown));
const escape = (value: string) => value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const badge = computed(() => ({ id: 'actor-status', label: status.value.label, description: status.value.details.map(line => `<p>${escape(line)}</p>`).join('') }));
</script>

<template>
  <div class="actor-status" role="status" aria-live="polite">
    <RulesBadge :badge="badge">
      <template #trigger="{ bindings, helpBindings }">
        <button v-bind="{ ...helpBindings, ref: bindings.ref }" class="status-pill" :class="`status-${status.tone}`" :aria-label="`Status: ${status.label}. Show details`"><span aria-hidden="true">●</span> {{ status.label }}</button>
      </template>
    </RulesBadge>
  </div>
</template>

<style scoped>
.actor-status { flex-shrink: 0; max-width: 100%; }
.status-pill { font: 9px/1.5 var(--mono); text-transform: uppercase; letter-spacing: .6px; border-radius: 12px; padding: 6px 9px; cursor: help; }
.status-pill.status-good { --status-fg: #24543a; --status-bg: #e3f1e6; --status-border: #56836a; }
.status-pill.status-warning { --status-fg: #6c430b; --status-bg: #fff1cb; --status-border: #a57729; }
.status-pill.status-danger { --status-fg: #8e2334; --status-bg: #ffe5e9; --status-border: #b74b60; }
.status-pill.status-inactive { --status-fg: #414b59; --status-bg: #e6e9ee; --status-border: #758192; }
.status-pill.status-info { --status-fg: #194e7d; --status-bg: #e0efff; --status-border: #497ca8; }
.theme-dark .status-good { --status-fg: #b3e8c7; --status-bg: #193c2b; --status-border: #60977a; }
.theme-dark .status-warning { --status-fg: #ffe0a0; --status-bg: #493716; --status-border: #b28b46; }
.theme-dark .status-danger { --status-fg: #ffc5ce; --status-bg: #532332; --status-border: #bd6277; }
.theme-dark .status-inactive { --status-fg: #d2d9e4; --status-bg: #343d4c; --status-border: #8794a7; }
.theme-dark .status-info { --status-fg: #b9dcff; --status-bg: #1c3856; --status-border: #638eb8; }
.actor-status .status-pill, .actor-status .status-pill:hover:not(:disabled) { color: var(--status-fg); background: var(--status-bg); border-color: var(--status-border); }
@media (max-width: 650px) { .actor-status { flex-shrink: 1; } .status-pill { font-size: 8px; padding: 5px 7px; } }
</style>
