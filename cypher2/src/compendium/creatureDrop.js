import { useAppStore } from '@/stores/index.js'
// Import cycle through the stores: read relay bindings only inside functions, never at module top level.
import { initValues, isOwnSave, outsideProfileChanges, saveNow } from '@/relay/relay.js'
import { fetchPage } from '@/compendium/fetchPage.js'
import { readCreature } from '@/compendium/readCreature.js'
import { decodeName } from '@/compendium/decodeName.js'
import * as say from '@/compendium/messages.js'

// A creature page dragged onto a map. Roll20 makes a blank character and a token, then
// opens this sheet with only the page's name, category and book. This fills the sheet from
// the page, saves it, and sets the token once.

export const ATTEMPTS = 3
export const ATTEMPT_MS = 15000
export const WRITE_MS = 10000
export const GRID_SQUARE_PX = 70

const RETRY_REASONS = ['timed-out', 'request-error']

// Any other failure is a page that could not be loaded.
const READ_FAILURES = {
  missing: say.noCreatureData,
  unreadable: say.creatureUnreadable,
  newer: () => say.NEWER
}

const devLog = (label, data) => {
  if (import.meta.env.DEV) console.info(`[creature-drop] ${label}`, data)
}

const startLimit = (ms) => {
  let timer
  const expired = new Promise((resolve) => {
    timer = setTimeout(resolve, ms)
  })
  return { expired, cancel: () => clearTimeout(timer) }
}

// Whether Roll20 answered a write in time. Its promise never settles when no answer comes.
// `send` runs at once, before this function first waits.
const confirmed = async (send) => {
  const limit = startLimit(WRITE_MS)
  const answer = new Promise((resolve) => resolve(send())).then(
    () => true,
    (error) => {
      console.warn('[creature-drop] a write failed', error)
      return false
    }
  )
  const ok = await Promise.race([answer, limit.expired.then(() => false)])
  limit.cancel()
  return ok
}

// Roll20 answers the root form in a fraction of a second. The category form often takes seven
// seconds, and a GM who closes the sheet before the token is set is left with a blank one.
const lookUp = async (dispatch, target) => {
  for (let attempt = 1; ; attempt += 1) {
    const limit = startLimit(ATTEMPT_MS)
    const fetched = await fetchPage(dispatch, target, { expired: limit.expired, form: 'root', log: devLog })
    limit.cancel()
    if (fetched.ok || attempt === ATTEMPTS || !RETRY_REASONS.includes(fetched.reason)) return fetched
  }
}

const inUse = (dispatch, id) => Object.keys(dispatch.characters[id]?.attributes ?? {}).length > 0

// Text, because the store hands out live objects that change along with the sheet. Leaves
// out `ui`, because picking a tab changes the view and not the character.
const snapshot = (app) => {
  const { name, attributes } = app.dehydrateStore()
  const { ui, ...content } = attributes
  return JSON.stringify({ name, content })
}

// The profile Roll20 holds. A blank field can start out null, and the sheet's own first save
// turns it into ''.
const profileOf = (character) => {
  const { name, bio, gmNotes, avatar } = character ?? {}
  return { name: name ?? '', bio: bio ?? '', gmNotes: gmNotes ?? '', avatar: avatar ?? '' }
}

// A change made outside this sheet, such as in the Journal. The fill would replace it.
const changedOutside = (dispatch, id, profile) =>
  Object.keys(outsideProfileChanges(dispatch.characters[id], profile)).length > 0 ||
  (inUse(dispatch, id) && !isOwnSave(dispatch.characters[id].attributes))

const fillFromDrop = async (dispatch, dropData, pageName) => {
  const app = useAppStore()
  const { sheet, npc, meta } = app
  const { id } = initValues.character
  const fail = (reason, message) => {
    sheet.showDropNotice(message)
    return { ok: false, reason }
  }

  // Only a character with nothing stored is a new drop. Anything else is in play.
  if (inUse(dispatch, id)) return { ok: false, reason: 'in-use' }
  if (!meta.permissions.isGM) return fail('not-gm', say.CREATURE_GM_ONLY)

  const before = snapshot(app)
  const profileBefore = profileOf(dispatch.characters[id])
  sheet.showDropNotice(say.loadingCreature(pageName))
  const { seq } = sheet.dropNotice

  const fetched = await lookUp(dispatch, {
    pageName,
    categoryName: decodeName(dropData.categoryName),
    expansionId: dropData.expansionId
  })
  const read = fetched.ok ? readCreature(fetched.page.properties) : fetched
  if (read.errors?.length) console.warn(`[creature-drop] "${pageName}" was not read`, read.errors)

  // Ahead of the failures too, because their messages call the sheet blank, and one says to
  // delete it.
  if (snapshot(app) !== before || changedOutside(dispatch, id, profileBefore)) {
    return fail('changed', say.creatureSkipped(pageName))
  }
  if (!read.ok) return fail(read.reason, (READ_FAILURES[read.reason] ?? say.creatureNotLoaded)(pageName))

  // No await from the check above to the save, so no edit or update can land between them.
  const { doc, token, size } = read
  npc.applyCreatureDoc(doc)
  npc.switchTo('npc')
  // Roll20 finds the character by the page's name on the next drag.
  meta.name = pageName
  if (token) meta.avatar = token
  sheet.ui.settingsSeen = true
  if (!(await confirmed(saveNow))) return fail('not-saved', say.creatureNotSaved(pageName))

  const tokenSet = await confirmed(() =>
    dispatch.updateTokensByCharacter({
      characterId: id,
      // No bar1_link: a linked bar would share one health between all of a creature's tokens.
      token: {
        name: doc.name.trim() ? doc.name : pageName,
        ...(token && { imgsrc: token }),
        width: size * GRID_SQUARE_PX,
        height: size * GRID_SQUARE_PX,
        bar1_value: String(doc.health),
        bar1_max: String(doc.health),
        bar2_value: String(doc.armor)
      }
    })
  )
  if (!tokenSet) return fail('token-not-set', say.tokenNotSet(pageName))

  if (sheet.dropNotice?.seq === seq) sheet.dismissDropNotice()
  return { ok: true }
}

// Never throws, and always settles.
export const startCreatureDrop = async (dispatch) => {
  const dropData = initValues.compendiumDrop
  if (!dropData) return { ok: false, reason: 'no-drop' }
  const pageName = decodeName(dropData.pageName)
  try {
    return await fillFromDrop(dispatch, dropData, pageName)
  } catch (error) {
    console.error('[creature-drop] drop failed', error)
    // The one message that is true wherever this stopped.
    useAppStore().sheet.showDropNotice(say.creatureNotSaved(pageName))
    return { ok: false, reason: 'failed' }
  }
}
