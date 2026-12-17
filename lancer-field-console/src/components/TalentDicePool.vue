<script setup lang="ts">
defineProps<{ name: string; dice: number; editable: boolean }>();
const emit = defineEmits<{ dice: [count: number] }>();
</script>

<template>
  <section class="talent-dice" :aria-label="`${name} Dice`">
    <header>
      <b>{{ name.toUpperCase() }} DICE</b>
      <output :aria-label="`${name} dice available`">{{ dice }} / 3</output>
    </header>
    <div class="pool">
      <button :aria-label="`Remove ${name} die`" :disabled="!editable || !dice" @click="emit('dice', dice - 1)">−</button>
      <svg v-for="n in 3" :key="n" viewBox="0 0 24 24" aria-hidden="true" :class="{ filled: n <= dice }">
        <rect x="1" y="1" width="22" height="22" rx="4" />
        <circle v-for="(p, i) in [[7,7],[17,7],[12,12],[7,17],[17,17]]" :key="i" :cx="p[0]" :cy="p[1]" r="1.8" />
      </svg>
      <button :aria-label="`Add ${name} die`" :disabled="!editable || dice >= 3" @click="emit('dice', dice + 1)">+</button>
      <button class="clear" :disabled="!editable || !dice" @click="emit('dice', 0)">Clear dice</button>
    </div>
    <slot />
  </section>
</template>

<style scoped>
.talent-dice { margin-top: 14px; padding: 12px; background: var(--paper); border: 1px solid var(--line); }
header, .pool { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
header { justify-content: space-between; font: 12px var(--mono); letter-spacing: .6px; }
output { font-weight: 700; }
.pool { margin: 10px 0; }
.pool button { padding: 4px; min-width: 30px; min-height: 30px; font-size: 17px; }
.pool .clear { margin-left: auto; font-size: 11px; padding-inline: 8px; }
svg { width: 23px; fill: none; stroke: var(--muted); opacity: .4; }
svg.filled { fill: currentColor; stroke: none; opacity: 1; }
circle { fill: var(--paper); stroke: none; }
</style>
