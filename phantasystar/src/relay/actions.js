import { createPinia, getActivePinia, setActivePinia } from 'pinia';
import { reactive } from 'vue';
import { useAppStore } from '@/stores/index.js';
import { useSheetRolls } from '@/composables/useSheetRolls.js';
import { PUBLIC } from '@/utility/rollVisibility.js';
import postToChat from '@/utility/postToChat.js';
import { PC, NPC, sheetTypeOf, npcModeOf, CREATURE } from '@/sheetTypes.js';
import { parseActionName, findRow, slugify, FIXED_ACTION_NAMES } from '@/rules/actionNames.js';
import { cardsForTemplate, combineAttack } from '@/rules/legacyTemplates.js';
import { createRollTemplate } from '@/rollTemplates/index.js';
import rollDice from '@/utility/getRollResult.js';
import { ADVANTAGE, DISADVANTAGE, NORMAL } from '@/rules/index.js';
import { ABILITIES } from '@/rules/skills.js';
import {
  getAbilities,
  getAgility,
  getDefenseValue,
  getPassivePerception,
  getSaveBonus,
  getSaves,
  getSkills,
} from './handlers/computed.js';

const storeFor = (character) => {
  const pinia = createPinia();
  const store = useAppStore(pinia);
  const { attributes, ...profile } = character ?? {};
  store.hydrateStore(attributes ?? {}, profile);
  return { pinia, store };
};

const optionsFor = (mode) =>
  reactive({
    advantage: mode === ADVANTAGE,
    disadvantage: mode === DISADVANTAGE,
    visibility: PUBLIC,
    bane: null,
  });

const lastRollFor = () => reactive({ title: null, total: 0, dc: null, components: [], fateAdded: false });

const MODE = { normal: NORMAL, advantage: ADVANTAGE, disadvantage: DISADVANTAGE };

const notFound = (dispatch, character, command, why) =>
  postToChat(
    'chat',
    {
      characterName: character?.name || 'Unknown',
      title: 'Nothing to roll',
      subtitle: command,
      textContent: [why],
    },
    { customDispatch: dispatch, characterId: character?.id },
  );

const isAttackHit = (result) => result && result.resultType !== 'crit-fail';

const attackThenDamage = async (rolls, attack, damage) => {
  rolls.hold();
  const result = await attack();
  if (isAttackHit(result)) await damage(result.resultType === 'crit-success');
  const [attackCard, damageCard] = rolls.held.splice(0);
  const card = combineAttack(attackCard, damageCard?.type === 'roll' ? damageCard : null);
  if (card) await rolls.post(card.type, card.parameters);
  return result;
};

const pcSkill = (store, slug) =>
  store.sheet.skillRoster.find((s) => s.id === slug || slugify(s.name) === slug) ?? null;

const runPc = async (rolls, store, parsed) => {
  const sheet = store.sheet;
  switch (parsed.kind) {
    case 'check':
      return rolls.rollAbilityCheck(parsed.ability);
    case 'save':
      return rolls.rollSave(parsed.ability);
    case 'initiative':
      return rolls.rollInitiative();
    case 'deathSave':
      return rolls.rollDeathSave();
    case 'hitDie':
      return rolls.spendHitDie();
    case 'attack':
    case 'damage': {
      const row = findRow(sheet.attacks, parsed, (r) => sheet.resolveAttack(r).name);
      if (!row) return 'There is no attack of that name on the sheet.';
      if (parsed.kind === 'damage') return rolls.rollWeaponDamage(row);
      return attackThenDamage(rolls, () => rolls.rollAttack(row), (crit) => rolls.rollWeaponDamage(row, { crit }));
    }
    case 'technique': {
      const technique = findRow(store.techniques.techniques, parsed);
      if (!technique) return 'There is no technique of that name on the sheet.';
      const plan = await rolls.castTechnique(technique);
      return plan ?? 'Not enough TP to cast it.';
    }
    case 'name': {
      const skill = pcSkill(store, parsed.slug);
      if (skill) return rolls.rollSkill(skill.id);
      return 'There is no skill or roll of that name on the sheet.';
    }
    default:
      return 'That roll is not on this sheet.';
  }
};

const runCreature = async (rolls, store, parsed) => {
  const npc = store.npc;
  switch (parsed.kind) {
    case 'check':
      return rolls.rollNpcAbility(parsed.ability);
    case 'save':
      return rolls.rollNpcSave(parsed.ability);
    case 'initiative':
      return rolls.rollNpcInitiative();
    case 'attack':
    case 'damage': {
      const attacks = (npc.actions ?? []).filter((entry) => entry.isAttack);
      const entry = findRow(attacks, parsed);
      if (!entry) return 'There is no attack of that name in the stat block.';
      if (parsed.kind === 'damage') return rolls.rollNpcDamage(entry);
      return attackThenDamage(rolls, () => rolls.rollNpcAttack(entry), (crit) => rolls.rollNpcDamage(entry, { crit }));
    }
    case 'name': {
      const skill = findRow(npc.skills, parsed);
      if (skill) return rolls.rollNpcSkill(skill);
      return 'That skill is not in the stat block.';
    }
    default:
      return 'That roll is not in this stat block.';
  }
};

const capitalize = (word) => (word ? word[0].toUpperCase() + word.slice(1) : '');

const rollLooseDice = async ({ dispatch, character }, { formula, damageType }) => {
  let total;
  try {
    const results = await rollDice([{ key: 'dice', formula }], dispatch);
    total = results.dice?.total ?? 0;
  } catch (error) {
    await notFound(dispatch, character, formula, String(error?.message ?? error));
    return;
  }
  const type = capitalize(damageType);
  await postToChat(
    'roll',
    {
      characterName: character?.name || undefined,
      title: type ? `${type} Damage` : 'Roll',
      total,
      components: [{ label: [formula, type].filter(Boolean).join(' '), display: String(total), value: total }],
    },
    { customDispatch: dispatch, characterId: character?.id },
  );
};

export const performRoll = async ({ dispatch, character }, command) => {
  const parsed = parseActionName(command);
  if (!parsed) return;

  if (parsed.kind === 'dice') {
    await rollLooseDice({ dispatch, character }, parsed);
    return;
  }

  const type = sheetTypeOf(character);
  const runner =
    type === PC ? runPc : type === NPC && npcModeOf(character) === CREATURE ? runCreature : null;
  if (!runner) {
    await notFound(dispatch, character, command, 'Rolls by name work on characters and creatures.');
    return;
  }

  const previous = getActivePinia();
  const { pinia, store } = storeFor(character);
  try {
    setActivePinia(pinia);
    const before = JSON.stringify(store.dehydrateStore().attributes);
    const held = [];
    const context = {
      store,
      dispatch,
      characterId: character.id,
      options: optionsFor(MODE[parsed.mode]),
      lastRoll: lastRollFor(),
    };
    const rolls = {
      ...useSheetRolls(context),
      held,
      hold: () => (context.held = held),
      post: (type, parameters) => {
        delete context.held;
        return postToChat(type, parameters, { customDispatch: dispatch, characterId: character.id });
      },
    };

    const outcome = await runner(rolls, store, parsed);
    if (typeof outcome === 'string') await notFound(dispatch, character, command, outcome);

    const after = store.dehydrateStore().attributes;
    if (JSON.stringify(after) !== before) {
      await dispatch.update({
        character: { id: character.id, attributes: { ...after, updateId: 'SHEETACTION' } },
      });
    }
  } finally {
    if (previous) setActivePinia(previous);
  }
};

export const sheetActions = Object.fromEntries(
  FIXED_ACTION_NAMES.map(([name, description]) => [
    name,
    { description, method: (props) => performRoll(props, name) },
  ]),
);

export const handleFallbackActions = ({ command, dispatch, character }) =>
  performRoll({ dispatch, character }, command);

const skillBonus = (character, slug) => {
  const skills = getSkills({ character }) ?? {};
  if (typeof skills[slug] === 'number') return skills[slug];
  const rows = Object.values(skills).filter((row) => row && typeof row === 'object');
  return findRow(rows, { slug })?.bonus ?? null;
};

export const fallbackAttribute = ({ attribute, character }) => {
  const name = slugify(attribute);
  const ability = (word) => ABILITIES.find((a) => a.id === word || a.abbr.toLowerCase() === word)?.id;
  let m;
  if ((m = name.match(/^([a-z]+)_save_bonus$/)) && ability(m[1])) {
    return getSaves({ character })?.[ability(m[1])] ?? null;
  }
  if ((m = name.match(/^([a-z]+)_mod$/)) && ability(m[1])) {
    return getAbilities({ character })?.[ability(m[1])] ?? null;
  }
  if (name === 'initiative_bonus') return getAgility({ character });
  if (name === 'passive_wisdom' || name === 'passive_perception') return getPassivePerception({ character });
  if (name === 'ac' || name === 'defense') return getDefenseValue({ character });
  if (name === 'pb' || name === 'save_bonus') return getSaveBonus({ character });
  if ((m = name.match(/^(.+)_bonus$/))) return skillBonus(character, m[1]);
  return null;
};


const isWhispered = (options) => {
  const kind = String(options?.type ?? '').toLowerCase();
  return kind === 'whisper' || kind.startsWith('gmroll');
};

export const handleFallbackRollTemplates = async ({ templateName, properties, playerid, dispatch, options }) => {
  if (isWhispered(options)) return;
  for (const { type, parameters } of cardsForTemplate(templateName, properties)) {
    await dispatch.post({ playerid, content: createRollTemplate({ type, parameters }) });
  }
};
