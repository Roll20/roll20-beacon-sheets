<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import type { Actor, Meltdown, Resource } from '../domain/types';
import type { RollResult } from '../domain/rolls';
import { damageContextLabel, damageProcedure, overheatCheck, overheatRules, structureCheck, structureRules, survivalRules, traumaRules, type DamageRollContext } from '../domain/damage';
import { heatLevel, supportsMeltdown } from '../domain/status';
import CollapsibleSection from './CollapsibleSection.vue';
import MeltdownPanel from './MeltdownPanel.vue';
import RulesBadge from './RulesBadge.vue';
import type { SectionScope } from './sectionPreferences';

const props = defineProps<{
  actor: Actor; resources: Record<string, Resource>; scope: SectionScope; editable: boolean; busy: boolean;
  rollCheck: (context: DamageRollContext) => Promise<RollResult | undefined>;
  meltdown?: Meltdown; rollCountdown?: () => Promise<RollResult | undefined>;
}>();
const emit = defineEmits<{ meltdown: [value?: Meltdown] }>();
const result = ref<RollResult>();
const setup = ref<'manual' | Meltdown['kind']>();
const tracker = ref<InstanceType<typeof MeltdownPanel>>();
const pending = ref(false);
const pilot = computed(() => props.actor.kind === 'pilot');
const check = computed(() => structureCheck(props.resources.structure));
const stress = computed(() => overheatCheck(props.resources.stress));
const reactor = computed(() => supportsMeltdown(props.actor.kind, props.resources));
const zeroStress = computed(() => reactor.value && stress.value.remaining === 0);
const overheating = computed(() => heatLevel(props.resources.heat) === 'overheating');
const noHeatCap = computed(() => props.actor.kind === 'npc' && (props.resources.heat?.max ?? 0) <= 0);
const oneStressNpc = computed(() => props.actor.kind === 'npc' && props.resources.stress?.max === 1);
const followUpLabels = { trauma: 'Roll Trauma · 1d6', hull: 'Hull Check · 10+', engineering: 'Engineering Check · 10+' };
const title = computed(() => pilot.value ? 'DAMAGE & SURVIVAL' : 'DAMAGE & OVERHEATING');
const help = computed(() => {
  const heatRule = noHeatCap.value ? 'Apply incoming Heat as Energy damage.'
    : oneStressNpc.value ? 'Above Heat Cap, mark Exposed until Stabilize. Keep 1 Stress and skip the Overheating check.'
    : 'Above Heat Cap, mark Stress loss and carry over excess Heat.';
  return { id: 'damage-help', label: pilot.value ? 'Pilot survival' : 'Damage and overheating', description: pilot.value
    ? 'At 0 pilot HP, roll 1d6 on the Down and Out table. Pilot HP is separate from mech HP. Update resources and conditions manually.'
    : `At 0 HP, mark Structure loss. ${heatRule}<br><br>Roll one d6 per missing point on the affected track. Check for multiple 1s first, then use the lowest die. Adjust counters and conditions manually.` };
});
const locked = computed(() => !props.editable || props.busy || pending.value);
watch([() => props.meltdown, zeroStress, reactor], () => { setup.value = undefined; });
async function startSetup() {
  setup.value ??= 'manual';
  await nextTick();
  tracker.value?.$el.scrollIntoView({ block: 'nearest' });
}
function updateTracker(value?: Meltdown) {
  if (locked.value || !reactor.value) return;
  setup.value = undefined;
  emit('meltdown', value);
}
function retry() {
  const { remaining, maximum } = stress.value;
  if (props.meltdown?.kind !== 'preventable' || !props.meltdown.turns || !remaining || !maximum) return;
  void run({ kind: 'engineering', remaining, maximum, retry: true });
}
async function run(context: DamageRollContext) {
  if (locked.value) return;
  pending.value = true;
  try {
    const rolled = await props.rollCheck({ ...context });
    if (!rolled) return;
    result.value = rolled;
    setup.value = rolled.outcome?.meltdown;
  }
  finally { pending.value = false; }
}
function followUp() {
  const context = result.value?.damageContext, kind = result.value?.outcome?.followUp;
  if (kind && context && 'remaining' in context) void run({ kind, remaining: context.remaining, maximum: context.maximum });
}
</script>

<template>
  <CollapsibleSection :scope="scope" section-id="damage" :title="title" meta="RULES + ROLLS" class="damage-console">
    <template #header-actions>
      <RulesBadge :badge="help"><template #trigger="{ bindings, helpBindings }"><button v-bind="{ ...helpBindings, ref: (el: unknown) => { bindings.ref(el); helpBindings.ref(el); } }" class="damage-help"><span aria-hidden="true">ⓘ</span></button></template></RulesBadge>
    </template>
    <p v-if="resources.hp?.current === 0" class="damage-alert">{{ pilot ? '0 HP — resolve pilot survival' : '0 HP — resolve Structure damage' }}</p>
    <p v-if="reactor && overheating && !zeroStress" class="damage-alert">Above Heat Cap — mark 1 Stress loss and carry over excess Heat manually. Resolve each overheat separately.</p>
    <p v-if="pilot" class="damage-note">At 0 pilot HP, roll 1d6. Pilot HP is separate from mech HP.</p>
    <div class="damage-columns">
      <section class="damage-card" :aria-label="pilot ? 'Survival roller' : 'Structure roller'">
        <h4>{{ pilot ? 'PILOT SURVIVAL' : 'STRUCTURE CHECK' }}</h4>
        <button v-if="!pilot" class="primary damage-roll" :title="check.error || 'Rolls one d6 per missing Structure. Reduce the Structure counter before rolling.'" :disabled="locked || !check.context" @click="check.context && run(check.context)">Roll Structure<template v-if="check.dice !== undefined"> · {{ check.dice }}d6</template></button>
        <button v-else class="primary damage-roll" :disabled="locked" @click="run({ kind: 'survival' })">Roll Survival · 1d6</button>
        <p v-if="pilot" class="damage-note">Roll only. Update resources and effects manually.</p>
      </section>
      <section v-if="pilot" class="damage-card" aria-label="Damage rules">
        <h4>DOWN AND OUT RULES</h4>
        <dl class="damage-table"><div v-for="rule in survivalRules" :key="rule.roll"><dt><span>{{ rule.roll }}</span>{{ rule.title }}</dt><dd>{{ rule.description }}</dd></div></dl>
        <details><summary>Recovery rules</summary>
          <p>An hour of rest without strenuous activity restores half maximum pilot HP and consciousness if Down and Out. A Full Repair, taking at least 10 hours, restores all pilot HP.</p>
          <p class="damage-note">LANCER Core Book, p. 49.</p>
        </details>
      </section>
      <section v-else class="damage-card" aria-label="Overheating roller">
        <h4>OVERHEATING CHECK</h4>
        <p v-if="noHeatCap">No Heat Cap. Apply incoming Heat as Energy damage.</p>
        <p v-else-if="oneStressNpc" :class="{ 'damage-alert': overheating }">
          {{ overheating ? 'Mark Exposed until Stabilize.' : 'Above Heat Cap, this NPC becomes Exposed until Stabilize.' }} Keep 1 Stress. No roll.
        </p>
        <button v-else class="primary damage-roll" :title="stress.error || 'Roll one d6 per missing Stress, even after clearing Heat.'"
          :disabled="locked || !reactor || !stress.context" @click="reactor && stress.context && run(stress.context)">
          <template v-if="zeroStress">Meltdown Pending</template>
          <template v-else>Roll Overheat<template v-if="stress.dice !== undefined"> · {{ stress.dice }}d6</template></template>
        </button>
      </section>
    </div>
    <template v-if="!pilot">
      <details class="damage-card reference">
        <summary>STRUCTURE DAMAGE RULES</summary>
        <p>{{ damageProcedure }}</p>
        <dl class="damage-table"><div v-for="rule in structureRules" :key="rule.roll"><dt><span>{{ rule.roll }}</span>{{ rule.title }}</dt><dd>{{ rule.description }}</dd></div></dl>
        <details><summary>Full rules & equipment exceptions</summary>
          <p>Roll one d6 per missing Structure, including this loss. Two or more 1s cause a Crushing Hit. Otherwise use the lowest die. A destroyed mech does not automatically kill its pilot.</p>
          <p>{{ traumaRules }}</p>
          <p>Most NPCs have only 1 Structure and are destroyed at 0 HP without a check. NPCs with more Structure use their own maximum. Feature-specific exceptions remain manual.</p>
          <p>At 5/12 HP, taking 8 damage after reductions leaves 3 overflow. Lose one Structure and make the check. If the mech survives, it ends at 9/12 HP.</p>
          <p class="damage-note">LANCER Core Book, p. 80 and pp. 280–281.</p>
        </details>
      </details>
      <details class="damage-card reference">
        <summary>OVERHEATING RULES</summary>
        <p><b>Danger Zone</b> starts at half Heat Cap, rounded up. Only exceeding the cap causes overheating.</p>
        <p>Lose 1 Stress and keep the excess Heat. At 8 Heat with a cap of 6, keep 2 Heat. Resolve each overheat separately. At 0 Stress, skip the roll. The reactor melts down at the end of your next turn.</p>
        <p>Roll one d6 per missing Stress. Check for multiple 1s first, then use the lowest die.</p>
        <dl class="damage-table"><div v-for="rule in overheatRules" :key="rule.roll"><dt><span>{{ rule.roll }}</span>{{ rule.title }}</dt><dd>{{ rule.description }}</dd></div></dl>
        <p><b>Exposed</b> doubles incoming Kinetic, Energy and Explosive damage. Choose cooling when you Stabilize to clear Heat and Exposed.</p>
        <p><b>Recovery</b> · Rest clears Heat. Spend 2 Repairs per Stress restored during a rest. A Full Repair clears Heat and restores all Stress.</p>
        <p><b>NPCs</b> · With 1 maximum Stress, keep that Stress and mark Exposed until Stabilize. With more, use the table. NPCs without a Heat Cap take incoming Heat as Energy damage. External Heat destroys a Grunt without a meltdown.</p>
        <p><b>Meltdown</b> · Retry a preventable meltdown’s Engineering check as a Full Action. If the reactor explodes, the mech and occupants are lost. Burst 2 deals 4d6 Explosive damage, halved on a successful Agility save.</p>
        <p class="damage-note">LANCER Core Book, pp. 81–82 and 280–281 · Lancer FAQ, p. 81 clarifications.</p>
        <button v-if="reactor && !meltdown && !zeroStress" :disabled="locked" @click="startSetup">Set up meltdown</button>
      </details>
    </template>
    <section v-if="result" class="damage-card damage-result" aria-label="Latest damage result" aria-live="polite">
      <p class="damage-note">{{ result.offline ? 'PREVIEW RESULT' : 'POSTED TO CHAT' }}{{ result.whisper ? ' · GM WHISPER' : '' }}</p>
      <p v-if="result.damageContext" class="damage-note">{{ damageContextLabel(result.damageContext) }}</p>
      <div class="damage-dice" aria-label="Individual dice"><template v-for="(group, i) in result.dice?.groups" :key="i"><span v-for="(die, j) in group.faces" :key="j" class="damage-die" :class="{ lowest: result.outcome?.lowest === die.value, discarded: die.discarded }" :aria-label="`d${group.sides}: ${die.value}${result.outcome?.lowest === die.value ? ', lowest' : ''}${die.discarded ? ', discarded' : ''}`">{{ die.value }}<small v-if="result.outcome?.lowest === die.value">lowest</small><small v-else-if="die.discarded">discarded</small></span></template></div>
      <p class="damage-note">{{ result.expression }} · {{ result.outcome?.label }}: {{ result.outcome?.value ?? '—' }}</p>
      <h4>{{ result.outcome?.title }}</h4><p>{{ result.outcome?.description }}</p>
      <button v-if="result.outcome?.followUp" :disabled="locked" @click="followUp">{{ followUpLabels[result.outcome.followUp] }}</button>
      <p v-if="result.outcome?.followUp === 'hull' || result.outcome?.followUp === 'engineering'" class="damage-note">This check uses the current Accuracy, Difficulty and Modifier controls.</p>
    </section>
    <MeltdownPanel v-if="reactor && (zeroStress || meltdown || setup)" ref="tracker" :key="setup || meltdown?.kind"
      :tracker="meltdown" :zero-stress="zeroStress" :setup="setup" :locked="locked" :roll-countdown="rollCountdown"
      @retry="retry" @change="updateTracker" @cancel="setup = undefined" />
  </CollapsibleSection>
</template>

<style scoped>
.damage-columns { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: start; gap: 12px; }
.damage-card { min-width: 0; padding: 16px; border: 1px solid var(--line); background: #fff; overflow-wrap: anywhere; }
.theme-dark .damage-card { background: #242c3d; }
.damage-console :deep(.section-header-actions) { margin-left: 0; }
.damage-card h4 { font: 700 21px var(--display); margin: 0 0 12px; text-transform: uppercase; }
.damage-card p { font-size: 12px; line-height: 1.6; margin: 9px 0; }
.reference { margin-top: 10px; padding: 0 16px; }
.reference[open] { padding-bottom: 14px; }
.reference > summary { font: 600 17px var(--display); padding: 12px 0; letter-spacing: .5px; }
.reference > summary::marker { color: var(--muted); }
.damage-note { font-size: 11px; line-height: 1.6; margin: 8px 0 14px; }
.damage-alert { border-left: 4px solid var(--red); padding: 10px 12px; background: color-mix(in srgb, var(--red) 12%, transparent); font: 600 12px/1.6 var(--mono); }
.damage-roll { width: 100%; margin: 10px 0 0; font: 600 14px var(--mono); padding: 13px; }
.damage-result { border-top: 1px solid var(--line); margin-top: 18px; padding-top: 12px; }
.damage-dice { display: flex; flex-wrap: wrap; gap: 9px; margin: 12px 0; }
.damage-die { display: flex; flex-direction: column; align-items: center; min-width: 42px; padding: 5px 8px; border: 1px solid var(--line); font: 600 28px var(--display); }
.damage-die small { font: 10px var(--mono); }
.damage-die.lowest { outline: 2px solid var(--red); outline-offset: 1px; }
.damage-die.discarded { text-decoration: line-through; }
.damage-table { margin: 0; }
.damage-table > div { border-top: 1px solid var(--line); padding: 11px 0; }
.damage-table dt { display: flex; align-items: baseline; gap: 10px; font: 600 15px var(--display); text-transform: uppercase; }
.damage-table dt span { min-width: 55px; font: 12px var(--mono); }
.damage-table dd { margin: 6px 0 0 65px; font-size: 12px; line-height: 1.6; }
.damage-help { padding: 2px 7px; font-size: 18px; cursor: help; }
@media (max-width: 850px) { .damage-columns { grid-template-columns: 1fr; } }
</style>
