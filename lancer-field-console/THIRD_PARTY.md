# Attribution and reference notes

Project source is released under GPL-3.0; see LICENSE. No COMP/CON branding artwork or character illustrations are included. This is an unofficial fan project, not an official Massif Press or COMP/CON release.

Lancer Field Console is not an official Lancer product; it is a third party work, and is not affiliated with Massif Press. Lancer Field Console is published via the Lancer Third Party License.

Lancer is copyright Massif Press. Thank you to Massif Press for use of the Lancer setting and system.

The permitted third-party badge in `src/assets/powered-by-lancer.svg` is provided by Massif Press under https://massifpress.com/legal (retrieved 2026-12-03 from https://massifpress.com/images/legal/powered_by_Lancer-01.svg). It is displayed unchanged, is not an official product logo, and is not relicensed under this project's software license.

COMP/CON (Massif Press and contributors), GPL-3.0: https://github.com/massif-press/compcon . Its serializers, LCP parser, stat providers, and public UI informed the import mappings, calculations, and visual language. Exact inspected upstream commits and file paths are recorded in `reference/provenance.json`. Application source was independently organized for Beacon rather than embedding the whole COMP/CON application.

The bundled tag glossary in `src/data/rules-tags.json`, action references in `src/data/rules-actions.json` and condition references in `src/data/rules-conditions.json` are from Massif Press's `@massif/lancer-data` 4.0.12, revision `a928f093fe268a9f54b183ce3089f440a7084b84`: https://github.com/massif-press/lancer-data/tree/a928f093fe268a9f54b183ce3089f440a7084b84/lib . The upstream package declares GPL-3.0-or-later; this distribution uses GPL version 3 (included in LICENSE). The tag glossary is reformatted as JSON; action references retain Quick/Full actions plus Overcharge, Overwatch and Brace, including their IDs, names, descriptions and available trigger/frequency fields. Condition references retain IDs, names, types and effects from `lib/statuses.json`. Other compendium data is not included. NPC action exceptions are summarized in `src/domain/actionRules.ts`, checked against LANCER Core Book pp. 280–281; no private PDF is distributed. LANCER game content remains attributed to Massif Press. Tooltip parameter defaults and action-tag mapping were informed by COMP/CON's `src/classes/Tag.ts` at the revision recorded in provenance.

Roll20 Beacon SDK and advanced example: https://github.com/Roll20/roll20-beacon-sheets/tree/main/sheets/advanced-example-sheet . The SDK is installed through npm; its package license/terms apply. The example's separation of offline/host adapters, event handlers, and Vite production outputs informed this project's integration.

Damage, Structure and pilot-survival summaries in `src/domain/damage.ts` and `src/components/DamageConsole.vue` reference LANCER Core Book pp. 49 and 80, the NPC rules on pp. 280–281, and Massif Press's public Structure Damage table in https://github.com/massif-press/lancer-data/blob/master/lib/tables.json . These summaries and rule interpretations are attributed to Massif Press; no rulebook PDF is distributed. Source references are recorded in `reference/provenance.json`.

Vue, Vite, TypeScript, Vitest, Playwright, JSZip, DOMPurify, and the Beacon SDK are third-party dependencies. Builds copy notices for the installed production dependency tree (a superset of modules retained in the browser bundle) to `licenses/dependencies/`, with a version/license manifest and combined `THIRD_PARTY_NOTICES.txt`. Fontsource distributes Inter, Barlow Condensed, and IBM Plex Mono; font licenses are also copied into `licenses/`.

`regexp-quote` 0.0.0 omits its license file in npm; `licenses/regexp-quote.txt` preserves the author's MIT notice from https://github.com/dbrock/node-regexp-quote/blob/master/MIT-LICENSE. Beacon SDK 0.2.3 declares ISC but ships no separate copyright/license notice; `licenses/beacon-sdk-ISC.txt` records that provenance and the standard ISC terms without inventing a copyright holder. Any additional SDK attribution supplied by Roll20 should be included in the distributed notices.

The derived status summary in `src/domain/status.ts` follows the bundled condition references and the Structure/overheating rules above. Zero-Stress meltdown timing was checked against the public [Stress reference](https://lancer.wiki.gg/wiki/Reactor_meltdown), and one-Stress NPC overheating against the [LANCER FAQ](https://lancer-faq.netlify.app/), on 11 December 2026. Summary colors and severity labels are sheet UI conventions, not additional game conditions.

Manufacturer logos in `src/assets/manufacturers/` were supplied by the maintainer on 11 December 2026 (GMS, IPS-N, SSC, HORUS and Harrison Armory). Embedded page-layout sizing/margins were removed from the SVG roots so they render within the header; artwork and colors are preserved. They depict LANCER manufacturers and are not relicensed under this project's software license.

LANCER is published by Massif Press. Game rules, setting, art, and third-party LCP content have their own rights and are not relicensed by this software license. No paid rules database is bundled. Synthetic pilot/NPC examples contain illustrative/demo entries and basic play statistics, not complete sourcebook content.

An optional private test can read `fixtures/europa-cega.lcp`. The file is not distributed here; that test is skipped in a clean checkout. No player exports, portrait URLs from player exports, or private/paid LCP files are included.
