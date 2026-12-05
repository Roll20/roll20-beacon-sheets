<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, useId, watch } from 'vue';
import DOMPurify from 'dompurify';
import type { RulesBadge } from '../domain/types';
import { missingRule } from '../domain/tags';
import { activeRulesTooltip } from './rulesTooltip';

const props = defineProps<{ badge: RulesBadge }>();
const id = `rules-${useId()}`;
const trigger = ref<HTMLButtonElement>();
const help = ref<HTMLButtonElement>();
const panel = ref<HTMLElement>();
const open = computed(() => activeRulesTooltip.value === id);
const pinned = ref(false);
const positioned = ref(false);
const position = ref({ left: '0px', top: '0px' });
const html = computed(() => DOMPurify.sanitize(props.badge.description, { ALLOWED_TAGS: ['b', 'strong', 'i', 'em', 'br', 'p', 'ul', 'ol', 'li', 'span'], ALLOWED_ATTR: [] }) || missingRule);
let leaveTimer: ReturnType<typeof setTimeout> | undefined;
let showTimer: ReturnType<typeof setTimeout> | undefined;
const contains = (node: Node | null) => !!node && ((help.value || trigger.value)?.contains(node) || panel.value?.contains(node));
const setTrigger = (element: unknown) => { trigger.value = element instanceof HTMLButtonElement ? element : undefined; };
const setHelp = (element: unknown) => { help.value = element instanceof HTMLButtonElement ? element : undefined; };
const hover = (event: PointerEvent) => { if (event.pointerType !== 'touch') show(); };
// Custom action triggers retain their own activation click; help can be pinned
// separately without spending an action, including on read-only sheets.
const triggerBindings = computed(() => ({ ref: setTrigger, 'aria-describedby': open.value ? id : undefined,
  onClick: close }));
const helpBindings = computed(() => ({ ref: setHelp, type: 'button' as const, 'aria-label': `${props.badge.label} rules`,
  'aria-describedby': open.value ? id : undefined, 'aria-expanded': open.value,
  onPointerenter: (event: PointerEvent) => { if (event.pointerType !== 'touch') scheduleShow(); },
  onPointerleave: leave, onFocus: scheduleShow, onBlur: leave,
  onKeydown: (event: KeyboardEvent) => { if (event.key === 'Escape') close(); },
  onClick: (event: MouseEvent) => { event.stopPropagation(); toggle(); } }));
function cancelLeave() { clearTimeout(leaveTimer); }
function scheduleShow() { clearTimeout(showTimer); cancelLeave(); if (!open.value) showTimer = setTimeout(show, 1000); }
function show() { clearTimeout(showTimer); cancelLeave(); activeRulesTooltip.value = id; }
function close() { clearTimeout(showTimer); cancelLeave(); if (open.value) activeRulesTooltip.value = null; pinned.value = false; }
function leave() {
  clearTimeout(showTimer);
  cancelLeave();
  leaveTimer = setTimeout(() => { if (!pinned.value && !contains(document.activeElement)) close(); }, 120);
}
function toggle() { if (open.value && pinned.value) close(); else { show(); pinned.value = true; } }
function place() {
  if (!trigger.value || !panel.value) return;
  const anchor = (help.value || trigger.value).getBoundingClientRect();
  if (anchor.bottom < 0 || anchor.top > innerHeight) { close(); return; }
  const box = panel.value.getBoundingClientRect();
  const left = Math.max(8, Math.min(anchor.left, innerWidth - box.width - 8));
  const below = anchor.bottom + 8;
  const top = Math.max(8, Math.min(below + box.height <= innerHeight - 8 ? below : anchor.top - box.height - 8, innerHeight - box.height - 8));
  position.value = { left: `${left}px`, top: `${top}px` }; positioned.value = true;
}
watch(open, async (value, _old, cleanup) => {
  positioned.value = false;
  if (!value) { pinned.value = false; return; }
  const outside = (event: PointerEvent) => { if (!contains(event.target as Node)) close(); };
  const key = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault(); event.stopPropagation();
      if (panel.value?.contains(document.activeElement)) (help.value || trigger.value)?.focus();
      close();
    }
  };
  document.addEventListener('pointerdown', outside, true);
  document.addEventListener('keydown', key, true);
  window.addEventListener('resize', place);
  document.addEventListener('scroll', place, true);
  cleanup(() => {
    document.removeEventListener('pointerdown', outside, true);
    document.removeEventListener('keydown', key, true);
    window.removeEventListener('resize', place);
    document.removeEventListener('scroll', place, true);
  });
  await nextTick(); if (open.value) place();
});
watch(() => props.badge, () => { if (open.value) nextTick(place); });
onBeforeUnmount(close);
</script>

<template>
  <slot name="trigger" :bindings="triggerBindings" :help-bindings="helpBindings">
    <button ref="trigger" type="button" class="rules-badge" :aria-describedby="open ? id : undefined" :aria-expanded="open" @pointerenter="hover" @pointerleave="leave" @focus="show" @blur="leave" @click.stop="toggle">{{ badge.label }}</button>
  </slot>
  <Teleport defer to=".console-shell">
    <div v-if="open" :id="id" ref="panel" role="tooltip" tabindex="0" class="rules-tooltip" :style="{ ...position, visibility: positioned ? 'visible' : 'hidden' }" @pointerenter="cancelLeave" @pointerleave="leave" @focusin="cancelLeave" @focusout="leave">
      <strong class="rules-tooltip-title">{{ badge.label }}</strong>
      <div class="rules-tooltip-copy" v-html="html"></div>
    </div>
  </Teleport>
</template>

<style scoped>
.rules-badge { border: 1px solid #c8d2ca; padding: 3px 5px; background: #eff3ed; color: inherit; font: 8px var(--mono); text-transform: uppercase; border-radius: 0; cursor: help; }
.rules-badge:hover, .rules-badge[aria-expanded=true] { border-color: var(--red); background: #e4eae5; }
.theme-dark .rules-badge { background: #333a4c; color: #e7c4c8; border-color: #6a4a56; }
.theme-dark .rules-badge:hover, .theme-dark .rules-badge[aria-expanded=true] { border-color: var(--red); background: #424a5c; }
.rules-tooltip { position: fixed; z-index: 200; width: min(340px, calc(100vw - 16px)); max-height: min(420px, calc(100dvh - 16px)); overflow-y: auto; overscroll-behavior: contain; padding: 14px 16px; border: 1px solid var(--line); border-top: 3px solid var(--red); background: var(--paper); color: inherit; box-shadow: 0 8px 30px #0005; overflow-wrap: anywhere; }
.rules-tooltip:focus-visible { outline: 3px solid var(--red); outline-offset: -3px; }
.rules-tooltip-title { display: block; margin-bottom: 9px; font: 600 13px var(--mono); text-transform: uppercase; }
.rules-tooltip-copy { font: 12px/1.7 Inter, Arial, sans-serif; }
.rules-tooltip-copy :deep(p:last-child) { margin-bottom: 0; }
</style>
