// ddd-fogl. The chat card's Reroll button. Each card carries, in its button's
// data-args, everything a reroll needs to rebuild it: every die rolled so far and the
// inputs the card was built from. Nothing is stored anywhere else.
//
// Pure. The sheet action that rolls and posts lives in relay/rerollAction.js.
import { interpretStatRoll, interpretGuidedRoll } from '@/dice/rolls.js'
import { guidedRollTemplateData } from './guidedCard.js'
import { recoveryRollTemplateData } from './recoveryCard.js'

export const REROLL_ACTION = 'reroll'

// The format tag. Old cards stay in chat for as long as the game lasts, so a later
// change to the payload must bump this and keep decoding r1.
const VERSION = 'r1'

// Roll20 splits data-args on ':' before calling the action, and jQuery's .data() turns
// anything that looks like JSON or a number into a parsed value, which crashed
// Roll20's click handler in the probe. Base64url leaves only A-Z, a-z, 0-9, '-' and
// '_', and the version prefix keeps it from ever reading as a number.
//
// Base64url rather than percent-encoding for a second reason: percent-encoding leaves
// words readable, so every card would carry its field names and labels as plain text
// in the attribute, and a test asserting what a card does or does not say would match
// the hidden args instead of the visible card.
const toBase64Url = (text) => {
  let binary = ''
  for (const byte of new TextEncoder().encode(text)) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
const fromBase64Url = (text) => {
  if (!/^[A-Za-z0-9_-]+$/.test(text)) throw new Error('not base64url')
  const b64 = text.replace(/-/g, '+').replace(/_/g, '/')
  const binary = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4))
  return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(binary, (c) => c.charCodeAt(0)))
}

export const encodeRerollArgs = (payload) => `${VERSION}:${toBase64Url(JSON.stringify(payload))}`

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const isNonEmptyString = (v) => typeof v === 'string' && v.length > 0
const DIE_SIZE = { stat: 20, guided: 20, recovery: 6 }

const validDice = (dice, size) =>
  Array.isArray(dice) && dice.length > 0 && dice.every((d) => Number.isInteger(d) && d >= 1 && d <= size)

const validLuck = (luck) =>
  luck === null || (isPlainObject(luck) && typeof luck.name === 'string' && Number.isInteger(luck.max))

const validDifficulty = (d) => d === null || (Number.isInteger(d) && d >= 0 && d <= 10)

const VALID = {
  stat: (p) => isNonEmptyString(p.key) && typeof p.stat === 'string',
  // The card is checked only as an object. Most off-schema fields already degrade
  // visibly in the builders, and a value that throws while rebuilding is caught and
  // logged by the action.
  guided: (p) => isNonEmptyString(p.key) && isPlainObject(p.card) && Number.isInteger(p.eased) && validDifficulty(p.difficulty),
  recovery: (p) => Number.isInteger(p.bonus) && validLuck(p.luck)
}

// `args` is what Roll20 hands the action: data-args split on ':'. Anything malformed
// returns null and never throws, because a tampered or truncated card must do nothing.
export const decodeRerollArgs = (args) => {
  try {
    if (!Array.isArray(args) || args[0] !== VERSION) return null
    const payload = JSON.parse(fromBase64Url(args.slice(1).join(':')))
    if (!isPlainObject(payload) || !Object.hasOwn(VALID, payload.k)) return null
    if (!validDice(payload.dice, DIE_SIZE[payload.k])) return null
    return VALID[payload.k](payload) ? payload : null
  } catch {
    return null
  }
}

export const rerollRollSpec = (payload) =>
  payload.k === 'recovery'
    ? { key: 'recovery', expression: '1d6' }
    : { key: payload.key, expression: '1d20' }

// The full card the original roll would print for this die, nothing dropped.
export const rebuildGuidedRoll = (payload, die) =>
  guidedRollTemplateData({
    ...payload.card,
    interp: interpretGuidedRoll({ die, eased: payload.eased, difficulty: payload.difficulty })
  })

// The argument for createRollTemplate. Cypher keeps the best of every roll.
export const rerollTemplateData = (payload, newDie) => {
  const dice = [...payload.dice, newDie]
  const kept = Math.max(...dice)
  const common = {
    rerolled: `Rerolled: ${dice.join(', ')} (kept ${kept})`,
    reroll: encodeRerollArgs({ ...payload, dice })
  }
  if (payload.k === 'stat') return { statRoll: { stat: payload.stat, ...interpretStatRoll(kept) }, ...common }
  if (payload.k === 'recovery') {
    return { recoveryRoll: recoveryRollTemplateData({ die: kept, bonus: payload.bonus, luck: payload.luck }), ...common }
  }
  // Nothing is spent again on a reroll, and those lines describe the original roll's
  // moment, so the three spend lines go. So does the nudge, a one-time instruction
  // (owner rulings 2026-12-07).
  return {
    guidedRoll: { ...rebuildGuidedRoll(payload, kept), spend: null, stress: null, luck: null, nudge: null },
    ...common
  }
}
