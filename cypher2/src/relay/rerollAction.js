// ddd-fogl. The sheet action behind a chat card's Reroll button.
//
// Roll20 runs a sheet action in a headless instance of the sheet. onInit never runs
// there, so initValues stays empty and there is no store: this module must not use
// initValues, dispatchRef or utility/post.js, which all read them. Everything comes from
// the action's own props and the clicked card's args.
import { decodeRerollArgs, rerollRollSpec, rerollTemplateData } from '@/rollTemplates/reroll.js'
import { createRollTemplate } from '@/rollTemplates/index.js'

// The SDK awaits this and has nobody to show a failure to, so every failure is logged
// and swallowed. A refused or malformed click does nothing, by owner ruling.
export const performReroll = async ({ dispatch, character } = {}, ...args) => {
  try {
    const payload = decodeRerollArgs(args)
    if (!payload) return
    const characterId = character?.id
    if (!characterId) return
    // The lookup answers for whoever clicked. Edit rights mean the character's owner or
    // the GM. The SDK cannot say which player clicked, so that is as narrow as this
    // can get; the button is also hidden from everyone but the roller (host.scss).
    const available = await dispatch.getAvailableCharacters()
    if (available?.[characterId]?.permissions !== 'edit') return
    const { key, expression } = rerollRollSpec(payload)
    const { results, messageId } = await dispatch.roll({ rolls: { [key]: expression } })
    const die = results[key].results.rolls[0].results[0]
    const content = createRollTemplate(rerollTemplateData(payload, die))
    // The roll's own messageId, or the 3D dice show to nobody (ddd-g93x).
    await dispatch.post({ characterId, messageId, content })
  } catch (error) {
    console.error('Cypher reroll failed', error)
  }
}

export const rerollAction = {
  description: 'Rerolls a Cypher roll from its chat card and keeps the best die.',
  method: performReroll
}
