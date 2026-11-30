const META = new Set(['plainText', 'messageId', 'inlinerolls']);

const text = (prop) => {
  const value = prop?.value;
  if (value == null) return '';
  return String(value).trim();
};

const flag = (props, name) => {
  const v = text(props[name]).toLowerCase();
  return v !== '' && v !== '0' && v !== 'false';
};

const signed = (n) => (n >= 0 ? `+${n}` : `${n}`);

export const rollOf = (prop) => {
  const rolls = Array.isArray(prop?.inlinerolls) ? prop.inlinerolls : [];
  if (rolls.length) {
    const dice = [];
    let total = 0;
    for (const roll of rolls) {
      total += Number(roll?.results?.total) || 0;
      for (const part of roll?.results?.rolls ?? []) {
        if (part?.type !== 'R') continue;
        for (const face of part.results ?? []) {
          dice.push({ sides: part.sides, v: face.v, isCrit: !!face.isCrit, isFumble: !!face.isFumble });
        }
      }
    }
    const diceSum = dice.reduce((sum, d) => sum + (Number(d.v) || 0), 0);
    const formula = rolls.map((r) => r.expression).filter(Boolean).join(' + ');
    return { total, formula, dice, modifier: total - diceSum };
  }
  const n = Number(text(prop));
  return text(prop) !== '' && Number.isFinite(n) ? { total: n, formula: '', dice: [], modifier: 0 } : null;
};

const keptRoll = (props) => {
  const r1 = rollOf(props.r1);
  const r2 = rollOf(props.r2);
  if (!r1) return null;
  if (r2 && flag(props, 'advantage')) {
    return r2.total > r1.total ? { kept: r2, other: r1, mode: 'Advantage' } : { kept: r1, other: r2, mode: 'Advantage' };
  }
  if (r2 && flag(props, 'disadvantage')) {
    return r2.total < r1.total ? { kept: r2, other: r1, mode: 'Disadvantage' } : { kept: r1, other: r2, mode: 'Disadvantage' };
  }
  if (r2 && flag(props, 'always')) return { kept: r1, other: r2, mode: null, both: true };
  return { kept: r1, other: null, mode: null };
};

const d20Of = (roll) => roll?.dice.find((d) => d.sides === 20) ?? null;

const d20Components = ({ kept, other, both }) => {
  const die = d20Of(kept);
  const out = [];
  if (die) out.push({ label: 'd20', display: String(die.v), value: die.v, natural: true });
  else out.push({ label: kept.formula || 'roll', display: String(kept.total), value: kept.total });
  if (other) {
    const otherDie = d20Of(other);
    if (both) out.push({ label: '2nd roll', display: String(other.total), value: other.total });
    else out.push({ dropped: true, value: otherDie ? otherDie.v : other.total });
  }
  const mod = die ? kept.total - die.v : 0;
  if (die && mod !== 0) out.push({ label: 'mod', display: signed(mod), value: mod });
  return out;
};

const verdict = (kept) => {
  const die = d20Of(kept);
  if (die?.isCrit) return 'crit-success';
  if (die?.isFumble) return 'crit-fail';
  return null;
};

const saveRows = (props) => {
  if (!flag(props, 'save') && !text(props.savedc)) return {};
  const save = [text(props.saveattr), text(props.savedc) ? `DC ${text(props.savedc)}` : ''].filter(Boolean).join(' ');
  return { Save: save || undefined, Effect: text(props.savedesc) || undefined };
};

const description = (props) => {
  const body = text(props.desc) || text(props.description);
  return body ? body.split(/\n\s*\n|\r?\n/).filter((p) => p.trim()) : undefined;
};

const who = (props, npc) => (npc ? text(props.name) : text(props.charname)) || undefined;

const d20Card = (props, { title, npc = false, isAttack = false }) => {
  const roll = keptRoll(props);
  if (!roll) return null;
  return {
    type: 'roll',
    parameters: {
      characterName: who(props, npc),
      title,
      subtitle: [roll.mode, text(props.range)].filter(Boolean).join(' · ') || undefined,
      total: roll.kept.total,
      resultType: isAttack ? verdict(roll.kept) : null,
      components: d20Components(roll),
      textContent: isAttack ? description(props) : undefined,
    },
  };
};

const damageCard = (props, { title, npc = false, crit = false }) => {
  const lines = [];
  for (const n of [1, 2]) {
    const roll = rollOf(props[`dmg${n}`]);
    if (!roll) continue;
    const type = text(props[`dmg${n}type`]);
    lines.push({ label: [roll.formula, type].filter(Boolean).join(' '), value: roll.total });
    const extra = crit ? rollOf(props[`crit${n}`]) : null;
    if (extra) lines.push({ label: `crit: ${[extra.formula, type].filter(Boolean).join(' ')}`, value: extra.total });
  }
  if (!lines.length) return null;
  const types = [text(props.dmg1type), text(props.dmg2type)].filter(Boolean);
  return {
    type: 'roll',
    parameters: {
      characterName: who(props, npc),
      title,
      subtitle: crit ? 'Critical hit' : types.length === 1 ? types[0] : undefined,
      total: lines.reduce((sum, l) => sum + l.value, 0),
      components: lines.map((l) => ({ label: l.label, display: String(l.value), value: l.value })),
      keyValues: saveRows(props),
    },
  };
};

const textCard = (props, { title, subtitle, npc = false, rows }) => ({
  type: 'chat',
  parameters: {
    characterName: who(props, npc),
    title,
    subtitle,
    keyValues: rows,
    textContent: description(props),
  },
});

const rollName = (props, fallback) => text(props.rname) || text(props.rnamec) || fallback;

const attackAndDamage = (props, { npc }) => {
  const name = rollName(props, 'Attack');
  const cards = [];
  let crit = false;
  const wantsAttack = flag(props, 'attack') || (!flag(props, 'damage') && props.r1);
  if (wantsAttack && props.r1) {
    const card = d20Card(props, { title: name, npc, isAttack: true });
    if (card) {
      crit = card.parameters.resultType === 'crit-success';
      cards.push(card);
    }
  }
  if (flag(props, 'damage') || props.dmg1) {
    const card = damageCard(props, { title: `${name} Damage`, npc, crit });
    if (card) {
      if (!cards.length) card.parameters.textContent = description(props);
      cards.push(card);
    }
  }
  return cards;
};

const BUILDERS = {
  simple: (p) => [d20Card(p, { title: rollName(p, 'Roll') })],
  simple3D: (p) => [d20Card(p, { title: rollName(p, 'Roll') })],
  skill: (p) => [d20Card(p, { title: rollName(p, 'Check') })],
  npc: (p) => [d20Card(p, { title: rollName(p, 'Roll'), npc: true })],
  atk: (p) => [d20Card(p, { title: rollName(p, 'Attack'), isAttack: true })],
  npcatk: (p) => [d20Card(p, { title: rollName(p, 'Attack'), npc: true, isAttack: true })],
  dmg: (p) => [damageCard(p, { title: `${rollName(p, 'Attack')} Damage`, crit: flag(p, 'crit') })],
  npcdmg: (p) => [damageCard(p, { title: 'Damage', npc: true, crit: flag(p, 'crit') })],
  dmgaction: (p) => [damageCard(p, { title: `${rollName(p, 'Action')} Damage`, npc: true, crit: flag(p, 'crit') })],
  atkdmg: (p) => attackAndDamage(p, { npc: false }),
  npcaction: (p) => attackAndDamage(p, { npc: true }),
  npcfullatk: (p) => attackAndDamage(p, { npc: true }),
  desc: (p) => [textCard(p, { title: '' })],
  traits: (p) => [textCard(p, { title: text(p.name) || 'Trait', subtitle: text(p.source) || undefined })],
  spell: (p) => [spellCard(p)],
  spelloutput: (p) => [spellCard(p)],
};

function spellCard(p) {
  const components = [flag(p, 'v') && 'V', flag(p, 's') && 'S', flag(p, 'm') && 'M'].filter(Boolean).join(', ');
  const level = text(p.level);
  return textCard(p, {
    title: text(p.name) || 'Technique',
    subtitle: level || undefined,
    rows: {
      'Casting Time': text(p.castingtime) || undefined,
      Range: text(p.range) || undefined,
      Target: text(p.target) || undefined,
      Components: [components, text(p.material) && `(${text(p.material)})`].filter(Boolean).join(' ') || undefined,
      Duration: text(p.duration) || undefined,
      Concentration: flag(p, 'concentration') ? 'Yes' : undefined,
      'Save DC': text(p.savedc) || undefined,
      'At Higher Ranks': text(p.athigherlevels) || undefined,
    },
  });
}

const genericCard = (templateName, props) => ({
  type: 'chat',
  parameters: {
    title: text(props.rname) || text(props.name) || text(props.title) || templateName,
    keyValues: Object.fromEntries(
      Object.entries(props)
        .filter(([key]) => !META.has(key) && !['rname', 'name', 'title'].includes(key))
        .map(([key, prop]) => {
          const roll = Array.isArray(prop?.inlinerolls) && prop.inlinerolls.length ? rollOf(prop) : null;
          return [key, roll ? String(roll.total) : text(prop) || undefined];
        }),
    ),
  },
});

export const cardsForTemplate = (templateName, properties = {}) => {
  const props = properties ?? {};
  const build = BUILDERS[templateName] ?? BUILDERS[String(templateName ?? '').toLowerCase()];
  const cards = build ? build(props) : [genericCard(String(templateName ?? 'template'), props)];
  return cards.filter(Boolean);
};

export const LEGACY_TEMPLATE_NAMES = Object.keys(BUILDERS);
