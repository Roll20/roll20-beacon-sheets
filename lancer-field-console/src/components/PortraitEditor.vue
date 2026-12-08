<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref, watch } from 'vue';
import { normalizePortraitCrop } from '../domain/portraits';
import type { PortraitCrop } from '../domain/types';

const props = defineProps<{ source: string; name: string; crop?: PortraitCrop; editable: boolean }>();
const emit = defineEmits<{ save: [crop: PortraitCrop] }>();
const frame = ref<HTMLDivElement>();
const editing = ref(false), loaded = ref(false), failed = ref(false);
const draft = ref(normalizePortraitCrop(props.crop, props.source));
const size = ref({ width: 1, height: 1 }), imageSize = ref({ width: 1, height: 1 });
const crop = computed(() => editing.value ? draft.value : normalizePortraitCrop(props.crop, props.source));
const fitZoom = computed(() => {
  const widthScale = size.value.width / imageSize.value.width, heightScale = size.value.height / imageSize.value.height;
  return Math.min(widthScale, heightScale) / Math.max(widthScale, heightScale);
});
const geometry = computed(() => {
  const scale = Math.max(size.value.width / imageSize.value.width, size.value.height / imageSize.value.height) * (crop.value.fit ? fitZoom.value : crop.value.zoom);
  const width = imageSize.value.width * scale, height = imageSize.value.height * scale;
  return { width, height, overflowX: Math.max(0, width - size.value.width), overflowY: Math.max(0, height - size.value.height) };
});
const imageStyle = computed(() => ({
  width: `${geometry.value.width}px`, height: `${geometry.value.height}px`,
  left: `${geometry.value.width < size.value.width ? (size.value.width - geometry.value.width) / 2 : -geometry.value.overflowX * crop.value.x / 100}px`,
  top: `${geometry.value.height < size.value.height ? (size.value.height - geometry.value.height) / 2 : -geometry.value.overflowY * crop.value.y / 100}px`,
}));
let observer: ResizeObserver | undefined;
let drag: { id: number; x: number; y: number; crop: PortraitCrop; overflowX: number; overflowY: number } | undefined;
onMounted(() => {
  observer = new ResizeObserver(entries => { const rect = entries[0].contentRect; size.value = { width: rect.width, height: rect.height }; });
  if (frame.value) observer.observe(frame.value);
});
onBeforeUnmount(() => observer?.disconnect());
watch(() => props.editable, allowed => { if (!allowed) { editing.value = false; drag = undefined; } });
function imageLoaded(event: Event) {
  const image = event.target as HTMLImageElement;
  imageSize.value = { width: image.naturalWidth, height: image.naturalHeight }; loaded.value = true; failed.value = false;
}
function start() { draft.value = normalizePortraitCrop(props.crop, props.source); editing.value = true; }
function fitFullImage() { draft.value = { source: props.source, zoom: Math.max(0.01, fitZoom.value), x: 50, y: 50, fit: true }; }
function changeZoom(event: Event) { draft.value.zoom = Number((event.target as HTMLInputElement).value); draft.value.fit = false; }
function apply() { if (!props.editable || !loaded.value) return; emit('save', normalizePortraitCrop(draft.value, props.source)); editing.value = false; }
function pointerDown(event: PointerEvent) {
  if (!editing.value || !props.editable || !loaded.value || event.button !== 0) return;
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY, crop: { ...draft.value }, ...geometry.value };
  frame.value?.setPointerCapture(event.pointerId);
}
function pointerMove(event: PointerEvent) {
  if (!drag || event.pointerId !== drag.id || !props.editable) return;
  draft.value = normalizePortraitCrop({ ...draft.value,
    x: drag.overflowX > 0 ? drag.crop.x - (event.clientX - drag.x) / drag.overflowX * 100 : 50,
    y: drag.overflowY > 0 ? drag.crop.y - (event.clientY - drag.y) / drag.overflowY * 100 : 50,
  }, props.source);
}
function pointerEnd() { drag = undefined; }
</script>

<template>
  <section class="portrait-editor" :aria-label="`${name} portrait`">
    <div ref="frame" class="identity-emblem portrait-frame" :class="{ 'portrait-editing': editing }"
      @pointerdown="pointerDown" @pointermove="pointerMove" @pointerup="pointerEnd" @pointercancel="pointerEnd" @lostpointercapture="pointerEnd">
      <img v-show="loaded && !failed" :src="source" :alt="`${name} portrait`" :style="imageStyle" referrerpolicy="no-referrer" draggable="false" @load="imageLoaded" @error="failed = true; loaded = false">
      <p v-if="failed" role="status">Portrait could not be loaded.</p>
    </div>
    <button v-if="editable && !editing" class="portrait-adjust" :disabled="!loaded" @click="start">Adjust portrait</button>
    <div v-if="editing && editable" class="portrait-controls">
      <p>Drag the image to recenter, or use the sliders.</p>
      <label>Zoom <output>{{ (draft.fit ? fitZoom : draft.zoom).toFixed(2) }}×</output><input :value="draft.fit ? fitZoom : draft.zoom" aria-label="Portrait zoom" type="range" min="0.01" max="4" step="0.01" @input="changeZoom"></label>
      <label>Horizontal position<input v-model.number="draft.x" aria-label="Portrait horizontal position" type="range" min="0" max="100" step="1"></label>
      <label>Vertical position<input v-model.number="draft.y" aria-label="Portrait vertical position" type="range" min="0" max="100" step="1"></label>
      <div class="portrait-actions"><button @click="fitFullImage">Fit full image</button><button @click="draft = normalizePortraitCrop(undefined, source)">Reset crop</button><button @click="editing = false">Cancel</button><button class="primary" @click="apply">Save crop</button></div>
    </div>
  </section>
</template>

<style scoped>
.identity-emblem.portrait-frame { display: block; position: relative; margin-bottom: 8px; }
.portrait-frame img { position: absolute; max-width: none; object-fit: fill; user-select: none; pointer-events: none; }
.portrait-frame.portrait-editing { cursor: grab; touch-action: none; outline: 2px solid var(--red); outline-offset: -2px; }
.portrait-frame.portrait-editing:active { cursor: grabbing; }
.portrait-frame p { padding: 12px; }
.portrait-adjust { width: 100%; margin-bottom: 16px; }
.portrait-controls { margin-bottom: 20px; }
.portrait-controls p { font-size: 12px; line-height: 1.5; }
.portrait-controls label { display: block; font-size: 12px; margin-bottom: 10px; }
.portrait-controls output { float: right; }
.portrait-controls input[type=range] { display: block; width: 100%; padding: 0; margin: 6px 0 0; accent-color: var(--red); }
.portrait-actions { display: flex; flex-wrap: wrap; gap: 6px; }
.portrait-actions button { flex: 1 1 auto; font-size: 12px; }
</style>
