import { parseAndValidateCreature } from '@/contract/creatureImporter.js'
import { FAILURE } from '@/contract/failure.js'

// Reads a fetched creature page's attributes. Pure: no store, no dispatch. The caller
// maps each reason to its message.
export const CREATURE_ATTRIBUTE = 'data-CypherCreature'
export const TOKEN_ATTRIBUTE = 'Token'
export const TOKEN_SIZE_ATTRIBUTE = 'Token Size'

const readToken = (value) => (typeof value === 'string' && value.startsWith('https://') ? value : null)

// In map squares. Roll20 may hand the attribute over as text.
const readSize = (value) => {
  const size = Number(value)
  return Number.isInteger(size) && size >= 1 ? size : 1
}

export const readCreature = (properties) => {
  const raw = properties?.[CREATURE_ATTRIBUTE]
  if (raw === undefined || raw === null || raw === '') return { ok: false, reason: 'missing', errors: [] }

  // The importer takes text, so a parsed object goes back to text for the same checks.
  const result = parseAndValidateCreature(typeof raw === 'string' ? raw : JSON.stringify(raw))
  if (!result.ok) {
    const { code, message, details } = result.failure
    return {
      ok: false,
      reason: code === FAILURE.NEWER_VERSION ? 'newer' : 'unreadable',
      errors: details ?? [message]
    }
  }

  return {
    ok: true,
    doc: result.doc,
    token: readToken(properties[TOKEN_ATTRIBUTE]),
    size: readSize(properties[TOKEN_SIZE_ATTRIBUTE])
  }
}
