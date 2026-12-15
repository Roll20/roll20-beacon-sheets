<script setup lang="ts">
import { computed, ref } from 'vue';
import type { Meltdown } from '../domain/types';
import type { RollResult } from '../domain/rolls';

const props = defineProps<{
  tracker?: Meltdown;
  setup?: 'manual' | Meltdown['kind'];
  zeroStress: boolean;
  locked: boolean;
  rollCountdown?: () => Promise<RollResult | undefined>;
}>();
const emit = defineEmits<{ change: [value?: Meltdown]; retry: []; cancel: [] }>();
const turns = ref<number>();
const gmRoll = ref<RollResult>();
const due = computed(() => props.tracker?.kind === 'preventable' && props.tracker.turns === 0);
const irreversible = computed(() => props.zeroStress || props.tracker?.kind === 'irreversible');
const status = computed(() => due.value ? 'DUE NOW' : irreversible.value ? 'IRREVERSIBLE' : props.tracker ? 'PENDING' : 'SETUP');
function setTurns(value: number) {
  if (props.locked || irreversible.value || !Number.isInteger(value) || value < (props.tracker ? 0 : 1) || value > 6) return;
  emit('change', { kind: 'preventable', turns: value });
}
async function roll() {
  if (props.locked || !props.rollCountdown) return;
  // The GM chooses what to share. Even a whispered result stays local until entered.
  gmRoll.value = undefined;
  gmRoll.value = await props.rollCountdown();
}
</script>

<template>
  <section class="meltdown" :class="{ due }" aria-label="Reactor meltdown" aria-live="polite">
    <header><h4>REACTOR MELTDOWN</h4><strong>{{ status }}</strong></header>
    <template v-if="tracker || zeroStress">
      <p v-if="due" class="urgent">Countdown expired. Resolve the reactor meltdown now.</p>
      <p v-else-if="irreversible">{{ zeroStress ? '0 Stress. ' : '' }}The reactor melts down at the end of this mech’s next turn. No Engineering retry.</p>
      <div v-if="tracker?.kind === 'preventable' && (!zeroStress || due)" class="controls">
        Turns remaining
        <div class="counter">
          <button aria-label="Decrease meltdown turns" :disabled="locked || due" @click="setTurns(tracker.turns - 1)">−</button>
          <output aria-label="Meltdown turns remaining">{{ tracker.turns }}</output>
          <button aria-label="Increase meltdown turns" :disabled="locked || zeroStress || tracker.turns >= 6" @click="setTurns(tracker.turns + 1)">+</button>
        </div>
        <button v-if="!due" :disabled="locked" @click="emit('retry')">Retry Engineering · 10+</button>
      </div>
      <p v-if="!irreversible && !due">Advance manually at the start of this mech’s turns. Record each retry as a Full Action.</p>
      <div v-if="tracker" class="controls">
        <button v-if="setup === 'irreversible' && !irreversible && !due" :disabled="locked" @click="emit('change', { kind: 'irreversible' })">Mark irreversible</button>
        <button :disabled="locked" aria-label="Clear meltdown tracker" @click="emit('change')">Clear tracker</button>
      </div>
    </template>
    <template v-else>
      <p v-if="setup !== 'irreversible'">The GM rolls 1d6. Enter the result to share the countdown with the table.</p>
      <div class="controls">
        <template v-if="setup !== 'irreversible'">
          <button v-if="rollCountdown" :disabled="locked" @click="roll">GM Roll · 1d6</button>
          <output v-if="gmRoll">{{ gmRoll.whisper ? 'GM whisper' : 'Rolled' }} · {{ gmRoll.total }}</output>
          <select v-model="turns" aria-label="Initial meltdown turns" :disabled="locked">
            <option :value="undefined" disabled>Turns…</option>
            <option v-for="n in 6" :key="n" :value="n">{{ n }} {{ n === 1 ? 'turn' : 'turns' }}</option>
          </select>
          <button class="primary" :disabled="locked || !turns" @click="turns && setTurns(turns)">Start countdown</button>
        </template>
        <button v-if="setup !== 'preventable'" :disabled="locked" @click="emit('change', { kind: 'irreversible' })">Mark irreversible</button>
        <button :disabled="locked" @click="emit('cancel')">Cancel</button>
      </div>
    </template>
    <p class="blast"><b>Burst 2</b> · A meltdown destroys the mech and kills anyone inside. Characters in the burst take 4d6 Explosive damage, halved on a successful Agility save.</p>
  </section>
</template>

<style scoped>
.meltdown { margin-top: 12px; padding: 16px; background: color-mix(in srgb, var(--red) 7%, var(--paper)); border: 1px solid var(--line); border-left: 4px solid var(--red); }
.due { border-color: var(--red); background: color-mix(in srgb, var(--red) 15%, var(--paper)); }
header, .controls { display: flex; align-items: center; flex-wrap: wrap; gap: 8px 12px; }
header { justify-content: space-between; }
h4 { font: 700 21px var(--display); margin: 0; }
strong { font: 700 11px var(--mono); letter-spacing: 1px; color: #952734; }
.theme-dark strong { color: #ffb7c0; }
.due strong { color: white; background: #a42b3c; padding: 5px 8px; }
p { margin: 10px 0; font-size: 12px; line-height: 1.6; }
.urgent { font-weight: 700; font-size: 15px; }
.controls { margin-top: 10px; font: 12px var(--mono); }
.counter { display: flex; align-items: center; }
.counter output { min-width: 42px; font: 700 25px var(--display); text-align: center; }
.counter button { padding: 5px 10px; font-size: 16px; }
.blast { border-top: 1px solid var(--line); padding-top: 10px; margin-bottom: 0; }
</style>
