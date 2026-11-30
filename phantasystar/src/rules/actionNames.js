import { ABILITIES } from './skills.js';

export const slugify = (text) =>
  String(text ?? '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9$]+/g, '_')
    .replace(/^_+|_+$/g, '');

const abilityFrom = (word) =>
  ABILITIES.find((a) => a.id === word || a.abbr.toLowerCase() === word)?.id ?? null;

const MODES = [
  [/_(adv|advantage)$/, 'advantage'],
  [/_(dis|disadvantage)$/, 'disadvantage'],
];

export const parseActionName = (command) => {
  const dice = parseLooseDice(command);
  if (dice) return dice;

  let name = slugify(command);
  if (!name) return null;

  let mode = 'normal';
  for (const [pattern, m] of MODES) {
    if (pattern.test(name)) {
      mode = m;
      name = name.replace(pattern, '');
    }
  }

  if (name === 'initiative') return { kind: 'initiative', mode };
  if (name === 'death_save' || name === 'death_saving_throw') return { kind: 'deathSave', mode };
  if (name === 'hit_die' || name === 'hit_dice') return { kind: 'hitDie', mode };

  const old = name.match(/^repeating_attack_\$(\d+)_(attack|dmg|damage)$/);
  if (old) return { kind: old[2] === 'attack' ? 'attack' : 'damage', index: Number(old[1]), mode };

  const row = name.match(/^(attack|damage|dmg|technique|tech)_(.+)$/);
  if (row) {
    const kind = { attack: 'attack', damage: 'damage', dmg: 'damage', technique: 'technique', tech: 'technique' }[row[1]];
    return /^\d+$/.test(row[2])
      ? { kind, index: Number(row[2]) - 1, mode }
      : { kind, slug: row[2], mode };
  }

  const save = name.match(/^([a-z]+)_(save|saving_throw)$/);
  if (save && abilityFrom(save[1])) return { kind: 'save', ability: abilityFrom(save[1]), mode };

  const check = name.match(/^([a-z]+?)(_check)?$/);
  if (check && abilityFrom(check[1])) return { kind: 'check', ability: abilityFrom(check[1]), mode };

  return { kind: 'name', slug: name.replace(/_check$/, ''), mode };
};

const parseLooseDice = (command) => {
  const raw = String(command ?? '').trim().toLowerCase().replace(/\s+/g, '_');
  const m = raw.match(/^roll_(\d*d\d+(?:[+-]\d*d?\d+)*)(?:_([a-z][a-z_]*?))?(?:_(adv|advantage|dis|disadvantage))?$/);
  if (!m) return null;
  const formula = m[1].replace(/^d/, '1d');
  return { kind: 'dice', formula, damageType: (m[2] ?? '').replace(/_/g, ' '), mode: 'normal' };
};

export const findRow = (list, { index, slug }, nameOf = (row) => row?.name) => {
  const rows = Array.isArray(list) ? list : [];
  if (Number.isInteger(index)) return rows[index] ?? null;
  if (!slug) return null;
  return (
    rows.find((row) => slugify(nameOf(row)) === slug) ??
    rows.find((row) => slugify(nameOf(row)).startsWith(slug)) ??
    null
  );
};

export const FIXED_ACTION_NAMES = [
  ...ABILITIES.map((a) => [a.id, `${a.name} check`]),
  ...ABILITIES.map((a) => [`${a.id}_save`, `${a.name} saving throw`]),
  ['initiative', 'Initiative'],
  ['death_save', 'Death saving throw'],
];
