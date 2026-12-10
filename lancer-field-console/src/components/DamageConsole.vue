<script setup lang="ts">
import { computed, ref } from 'vue';
import type { Actor, Resource } from '../domain/types';
import type { RollResult } from '../domain/rolls';
import { damageContextLabel, damageProcedure, structureCheck, structureRules, survivalRules, traumaRules, type DamageRollContext } from '../domain/damage';
import CollapsibleSection from './CollapsibleSection.vue';
import RulesBadge from './RulesBadge.vue';
import type { SectionScope } from './sectionPreferences';

const props = defineProps<{ actor: Actor; resources: Record<string, Resource>; scope: SectionScope; editable: boolean; busy: boolean; rollCheck: (context: DamageRollContext) => Promise<RollResult | undefined> }>();
const result = ref<RollResult>();
const pending = ref(false);
const pilot = computed(() => props.actor.kind === 'pilot');
const check = computed(() => structureCheck(props.resources.structure));
const rules = computed(() => pilot.value ? survivalRules : structureRules);
const title = computed(() => pilot.value ? 'DAMAGE & SURVIVAL' : 'DAMAGE & STRUCTURE');
const help = computed(() => ({ id: 'damage-help', label: pilot.value ? 'Pilot survival' : 'Structure damage', description: pilot.value
  ? 'At 0 pilot HP, roll 1d6 on the Down and Out table. Pilot HP is separate from mech HP. Update resources and conditions manually.'
  : `${damageProcedure}<br><br>Reduce the Structure counter before rolling. The dice count equals maximum Structure minus current Structure. Rolling does not change your counters. Use the lowest die and check for multiple 1s.` }));
const locked = computed(() => !props.editable || props.busy || pending.value);
async function run(context: DamageRollContext) {
  if (locked.value) return;
  pending.value = true;
  try { const rolled = await props.rollCheck({ ...context }); if (rolled) result.value = rolled; }
  finally { pending.value = false; }
}
function followUp() {
  const context = result.value?.damageContext, kind = result.value?.outcome?.followUp;
  if (kind && context && context.kind !== 'survival') void run({ kind, remaining: context.remaining, maximum: context.maximum });
}
</script>

<template>
  <CollapsibleSection :scope="scope" section-id="damage" :title="title" meta="RULES + ROLLS" class="damage-console">
    <template #header-actions>
      <RulesBadge :badge="help"><template #trigger="{ bindings, helpBindings }"><button v-bind="{ ...helpBindings, ref: (el: unknown) => { bindings.ref(el); helpBindings.ref(el); } }" class="damage-help"><span aria-hidden="true">ⓘ</span></button></template></RulesBadge>
    </template>
    <p v-if="resources.hp?.current === 0" class="damage-alert">{{ pilot ? '0 HP — resolve pilot survival' : '0 HP — resolve Structure damage' }}</p>
    <template v-if="!pilot">
      <ol class="damage-steps"><li>Lose 1 Structure</li><li>Roll if any remains</li><li>If the mech survives, refill HP and apply overflow</li></ol>
      <p class="damage-note">At 0 Structure, the mech is destroyed. Resolve additional losses from overflow separately.</p>
    </template>
    <p v-else class="damage-note">At 0 pilot HP, roll 1d6. Pilot HP is separate from mech HP.</p>
    <div class="damage-columns">
      <section class="damage-card" :aria-label="pilot ? 'Survival roller' : 'Structure roller'">
        <h4>{{ pilot ? 'PILOT SURVIVAL' : 'STRUCTURE CHECK' }}</h4>
        <button v-if="!pilot" class="primary damage-roll" :title="check.error || 'Rolls one d6 per missing Structure. Reduce the Structure counter before rolling.'" :disabled="locked || !check.context" @click="check.context && run(check.context)">Roll Structure<template v-if="check.dice !== undefined"> · {{ check.dice }}d6</template></button>
        <button v-else class="primary damage-roll" :disabled="locked" @click="run({ kind: 'survival' })">Roll Survival · 1d6</button>
        <p v-if="pilot" class="damage-note">Roll only. Update resources and effects manually.</p>
      </section>
      <section class="damage-card" aria-label="Damage rules">
        <h4>{{ pilot ? 'DOWN AND OUT RULES' : 'STRUCTURE DAMAGE RULES' }}</h4>
        <dl class="damage-table"><div v-for="rule in rules" :key="rule.roll"><dt><span>{{ rule.roll }}</span>{{ rule.title }}</dt><dd>{{ rule.description }}</dd></div></dl>
        <details><summary>{{ pilot ? 'Recovery rules' : 'Full rules & equipment exceptions' }}</summary>
          <template v-if="!pilot"><p>{{ damageProcedure }}</p><p>Roll one d6 per point of Structure currently lost, including this loss. Use the lowest result; two or more 1s cause a Crushing Hit. A destroyed mech does not automatically kill its pilot.</p><p>{{ traumaRules }}</p><p>Most NPCs have only 1 Structure and are destroyed at 0 HP without a check. NPCs with more Structure use their own maximum. Feature-specific exceptions remain manual.</p><p>Example: at 5/12 HP, taking 8 damage after reductions leaves 3 overflow. Lose one Structure and make the check; if the mech survives, it ends at 9/12 HP.</p></template>
          <p v-else>An hour of rest without strenuous activity restores half maximum pilot HP and consciousness if Down and Out. A Full Repair, taking at least 10 hours, restores all pilot HP.</p>
          <p class="damage-note">LANCER Core Book, {{ pilot ? 'p. 49' : 'p. 80; NPC rules pp. 280–281' }}.</p>
        </details>
      </section>
    </div>
    <section v-if="result" class="damage-card damage-result" aria-label="Latest damage result" aria-live="polite">
      <p class="damage-note">{{ result.offline ? 'PREVIEW RESULT' : 'POSTED TO CHAT' }}{{ result.whisper ? ' · GM WHISPER' : '' }}</p>
      <p v-if="result.damageContext" class="damage-note">{{ damageContextLabel(result.damageContext) }}</p>
      <div class="damage-dice" aria-label="Individual dice"><template v-for="(group, i) in result.dice?.groups" :key="i"><span v-for="(die, j) in group.faces" :key="j" class="damage-die" :class="{ lowest: result.outcome?.lowest === die.value, discarded: die.discarded }" :aria-label="`d${group.sides}: ${die.value}${result.outcome?.lowest === die.value ? ', lowest' : ''}${die.discarded ? ', discarded' : ''}`">{{ die.value }}<small v-if="result.outcome?.lowest === die.value">lowest</small><small v-else-if="die.discarded">discarded</small></span></template></div>
      <p class="damage-note">{{ result.expression }} · {{ result.outcome?.label }}: {{ result.outcome?.value ?? '—' }}</p>
      <h4>{{ result.outcome?.title }}</h4><p>{{ result.outcome?.description }}</p>
      <button v-if="result.outcome?.followUp" :disabled="locked" @click="followUp">{{ result.outcome.followUp === 'trauma' ? 'Roll Trauma · 1d6' : 'Hull Check · 10+' }}</button>
      <p v-if="result.outcome?.followUp === 'hull'" class="damage-note">Hull checks use the current Accuracy, Difficulty and Modifier controls.</p>
    </section>
  </CollapsibleSection>
</template>

<style scoped>
.damage-columns { display: grid; grid-template-columns: 1.1fr 1fr; align-items: start; gap: 14px; }
.damage-card { min-width: 0; padding: 16px; border: 1px solid var(--line); background: #fff; overflow-wrap: anywhere; }
.theme-dark .damage-card { background: #242c3d; }
.damage-console :deep(.section-header-actions) { margin-left: 0; }
.damage-card h4 { font: 700 21px var(--display); margin: 0 0 12px; text-transform: uppercase; }
.damage-card p { font-size: 12px; line-height: 1.6; margin: 9px 0; }
.damage-steps { display: flex; flex-wrap: wrap; gap: 8px 35px; padding-left: 22px; margin: 12px 0; font: 12px/1.6 var(--mono); }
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
