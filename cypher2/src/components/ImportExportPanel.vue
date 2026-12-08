<script setup>
import { computed, nextTick, ref, useId, watch } from 'vue'
import { useSheetStore } from '@/stores/sheetStore.js'
import { useMetaStore } from '@/stores/metaStore.js'
import { parseAndValidate, applyDocument } from '@/contract/importer.js'
import { exportDocument, downloadDocument } from '@/contract/exporter.js'
import { validateCharacterRaw, supportedVersionsPhrase } from '@/contract/validation.js'
import { describeCharacterErrors } from '@/contract/fieldLabels.js'
import { useImportExport } from '@/components/useImportExport.js'
import { SECTIONS, ALL_SECTION_IDS, defaultSections, summarizeImport } from '@/contract/importSections.js'

const sheet = useSheetStore()
const meta = useMetaStore()

// Read from the same constant the importer's refusal message reads, so the advertised
// versions and the accepted versions cannot drift apart.
const importHint =
  `Accepts Cypher character JSON (schema ${supportedVersionsPhrase()}) — the native export from ` +
  "Cypher Tools or this sheet's own export."

// The groups the player brings in (ddd-c3e4). Declared before useImportExport so the
// apply closure below reads the live selection when the player confirms.
const selection = ref([])

// Hand-edited text fields (e.g. an emptied row name) can violate the schema's minLength
// floors, producing a file this sheet would refuse to re-import. The refusal names each
// field and where on the sheet to fix it (ddd-ag26).
const describeExportFailure = (doc) => {
  const { valid, errors } = validateCharacterRaw(doc)
  if (valid) return null
  return {
    message: 'This sheet cannot be exported yet — fix these fields first:',
    ...describeCharacterErrors(errors, doc, { mode: 'export' })
  }
}

const {
  pasted,
  failure,
  pending,
  onFile,
  onValidatePaste,
  confirmImport,
  cancelImport,
  copyStatus,
  exportFailure,
  onDownload,
  onCopy
} = useImportExport({
  parse: parseAndValidate,
  apply: (doc) => applyDocument(doc, { sheet, meta }, { sections: selection.value }),
  buildExport: () => exportDocument({ sheet, meta }),
  describeExportFailure,
  download: downloadDocument
})

// Re-seeded from the sheet whenever a new document arrives, by file or by paste, even the
// same text again: a selection carried over from an earlier file could bring in Vitals
// the player never meant to bring in. Watching pending itself, not anything narrower.
watch(pending, (doc) => {
  if (doc) selection.value = defaultSections(sheet)
})

const allSelected = computed(() => ALL_SECTION_IDS.every((id) => selection.value.includes(id)))

// Each group's lines, assuming that group is checked, so an unchecked group still shows
// what it would change. A computed over the selection, so the preview follows every box.
const summary = computed(() => (pending.value ? summarizeImport(pending.value, { sheet, meta }, selection.value) : null))

const idBase = useId()
const changesId = (sectionId) => `${idBase}-changes-${sectionId}`

// Confirm and Cancel both unmount the button that held focus. Focus would fall to body,
// outside the Settings dialog's keydown handler, so Escape would stop working and Tab
// would walk behind the dialog (ddd-5qi). It parks on the heading instead, which keeps
// the player's place; the heading's tabindex="-1" keeps it out of the dialog's trap.
const importHeading = ref(null)
const parkFocus = async () => {
  await nextTick()
  const active = document.activeElement
  if (!active || active === document.body || !active.isConnected) importHeading.value?.focus()
}
const onConfirm = () => {
  if (!selection.value.length) return
  confirmImport()
  parkFocus()
}
const onCancel = () => {
  cancelImport()
  parkFocus()
}
</script>

<template>
  <section class="import-export">
    <h3 ref="importHeading" tabindex="-1">Import character</h3>
    <p class="import__hint">{{ importHint }}</p>
    <input class="import__file" type="file" accept=".json,application/json" @change="onFile" />
    <textarea
      class="import__paste field"
      v-model="pasted"
      rows="4"
      placeholder="…or paste the character JSON here"
    />
    <button class="import__validate btn" type="button" @click="onValidatePaste">Validate pasted JSON</button>

    <div v-if="failure" class="import__alert" role="alert">
      <p>{{ failure.message }}</p>
      <ul v-if="failure.details?.length">
        <li v-for="d in failure.details" :key="d">{{ d }}</li>
        <li v-if="failure.more">…and {{ failure.more }} more.</li>
      </ul>
    </div>

    <div v-if="pending" class="import__confirm">
      <p>
        Import <strong>{{ pending.name }}</strong
        >. Choose what to bring in. Each group lists exactly what it would change on this sheet.
      </p>
      <fieldset class="import__sections">
        <legend>Bring in</legend>
        <div v-for="section in SECTIONS" :key="section.id" class="import__section">
          <label class="settings__toggle">
            <input
              v-model="selection"
              class="import__section-check"
              type="checkbox"
              :value="section.id"
              :aria-describedby="changesId(section.id)"
            />
            {{ section.label }}
          </label>
          <!-- Outside the label, so it is not the checkbox's accessible name and does not
               sit in .settings__toggle's flex row. -->
          <ul :id="changesId(section.id)" class="import__changes">
            <li v-for="(line, i) in summary[section.id]" :key="i">{{ line }}</li>
            <li v-if="!summary[section.id].length">No changes</li>
          </ul>
        </div>
      </fieldset>
      <p v-if="allSelected">Everything on this sheet will be overwritten. (Theme and other sheet settings are kept.)</p>
      <!-- btn--warn: this overwrites sheet data. Destructive and dismissive actions
           must not read as twins (ddd-5vt) — same treatment as an armed row delete. -->
      <button
        class="import__confirm-yes btn btn--warn"
        type="button"
        :disabled="!selection.length"
        @click="onConfirm"
      >
        {{ allSelected ? 'Replace sheet' : 'Bring in selected' }}
      </button>
      <button class="import__confirm-no btn" type="button" @click="onCancel">Cancel</button>
    </div>

    <h3>Export character</h3>
    <button class="export__download btn" type="button" @click="onDownload">Download JSON</button>
    <button class="export__copy btn" type="button" @click="onCopy">Copy to clipboard</button>
    <div v-if="exportFailure" class="import__alert export__alert" role="alert">
      <p>{{ exportFailure.message }}</p>
      <ul>
        <li v-for="d in exportFailure.details" :key="d">{{ d }}</li>
        <li v-if="exportFailure.more">…and {{ exportFailure.more }} more.</li>
      </ul>
    </div>
    <p v-if="copyStatus" class="export__copy-status" :class="{ 'export__copy-status--error': !copyStatus.ok }">
      {{ copyStatus.message }}
    </p>
  </section>
</template>
