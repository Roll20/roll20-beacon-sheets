import { initValues, beaconPulse } from '../relay'
import { handleDrop } from '@/compendium/drop.js'

// onInit is called when the Relay is first loaded. It is used to set up the initial values of the sheet.
export const onInit = ({ character, settings, compendiumDropData }) => {
  initValues.id = character.id
  initValues.character = character
  initValues.settings = settings
  initValues.compendiumDrop = compendiumDropData ? compendiumDropData : null
  console.log('onInit -> Example Sheet Relay')
}

// onChange is called when the character data is updated. This is where you will update the sheet with the new data.
export const onChange = async ({ character }) => {
  const old = beaconPulse.value // This is a way to trigger a re-render of the sheet, see relay.js for more information.
  beaconPulse.value = old + 1
  console.log('onChange -> Example Sheet Relay', character)
}

// Roll20 sends this when the viewer changes a setting, today colorTheme or owned. A key
// sent as undefined is not a change. The SDK does not await handlers, so this never throws.
export const onSettingsChange = (args) => {
  const settings = args?.settings
  if (!settings || typeof settings !== 'object') return
  const defined = Object.fromEntries(Object.entries(settings).filter(([, value]) => value !== undefined))
  initValues.settings = { ...initValues.settings, ...defined }
}

export const onSharedSettingsChange = () => {}

export const onTranslationsRequest = () => ({})

export const onDragOver = () => {}

// Compendium drop (spec ⑥). The SDK does not await handlers, so a failure the
// coordinator did not turn into a notice is logged here rather than left unhandled.
export const onDropOver = (args, dispatch) => {
  handleDrop(args, dispatch).catch((error) => console.error('[cypher-drop] drop failed', error))
}
