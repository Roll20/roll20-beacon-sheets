# Lancer Field Console — Beacon alpha

A COMP/CON-style Roll20 play sheet for native v3 pilots, a selected mech/loadout, and standard NPC units. Includes homebrew LCP resolution, character and combat views, dark/light themes, manual resources, checks, attacks, damage, and safe reimport.

**Status:** alpha prepared for a draft private-test submission. The maintainer has exercised imports, portraits, and chat rolls in the Roll20 sandbox; permissions, token synchronization, multi-client updates, and hosted deployment still need validation. Automated adapter tests use a mocked host. This is not a full COMP/CON port or a complete LANCER rules engine.

## Open the prototype

Requires Node 24 (tested) and npm. From this directory:

```powershell
npm ci --ignore-scripts
npm run dev
```

Open <http://127.0.0.1:5173>. Choose **Pilot + mech example** or **NPC example**, then **Import reviewed character**. Examples are synthetic, not player data. The pilot includes demo-only equipment/talent entries.

Development mode is offline: roll results are labeled previews and character data saves in this browser's local storage. Different browser profiles have separate saves. The dark theme follows COMP/CON v3's dark panels and red angled headers; the sun/moon button switches themes. Fonts are bundled locally.

## Import a real character

1. Export an individual **native v3** pilot or standard NPC unit from COMP/CON. Do not use its legacy v2 option, cloud share code, encounter, or full backup.
2. Choose **Import character**, then select the JSON file or paste its contents.
3. Add any required `.lcp` files. Embedded export definitions are supported, so a self-contained export may need no packs.
4. Select a mech and loadout, resolve conflicting definitions, and review any warnings. Missing references block the import.
5. Import the reviewed character. Reimporting the same source ID preserves current resources, conditions, notes, and equipment state for matching actor/item IDs. Explicitly select reset to take the export's state instead.

Each Roll20 character holds one pilot and its selected mech, or one standard NPC. Create separate Roll20 character entries for independent NPC copies. Building characters, changing licenses, and changing NPC tiers remains in COMP/CON; import the updated export afterward.

The **Character** and **Combat** views share the same data. Attacks, checks, saves and damage never spend resources or apply effects automatically. Accuracy and difficulty cancel before rolling the highest remaining d6. Critical damage doubles damage dice and keeps the original number; flat damage remains unchanged. Overkill rerolls 1s; any resulting heat must be tracked manually. Situational weapon effects and bonus damage require manual adjudication.

Use **Save sheet backup** to export a Field Console backup including combat state. Restore it under **Import character → Restore a Field Console backup**. This is a sheet backup, not a COMP/CON export.

Select a pilot or mech, then choose **Adjust portrait** beneath its image. Zoom to crop, drag to recenter, or use the horizontal/vertical sliders. **Save crop** saves the framing for that actor; **Cancel** discards edits, and **Reset crop** previews the centered default before saving. These controls also work on mobile and are available only to players with edit permission. Crops are included in sheet backups and ordinary reimports preserve them when the portrait URL is unchanged. Importing a different image or explicitly resetting imported state clears the old crop. This changes the portrait inside the sheet; it does not modify the source image or Roll20's token/avatar.

Run `node scripts/portrait-smoke.mjs` for an isolated browser check of zoom, dragging, cancel, per-actor saves, reload, reset and mobile layout. It starts and stops its own temporary development server.

Zoom supports values below 1× to show more of the image. **Fit full image** centers the entire portrait with empty space as needed and keeps it fully visible when the sheet is resized. Choose **Save crop** to retain that setting; moving the zoom slider returns to manual zoom.

## Calculation boundaries

- Native exported maximum-stat snapshots are preferred for the exported active loadout. They preserve COMP/CON's resolved build and homebrew calculations at export time; re-export after changes in COMP/CON.
- If the snapshot is absent, another loadout is selected, or an embedded definition is replaced by a conflicting pack definition, the importer calculates core pilot/mech values or NPC tier values plus supported unconditional numeric bonuses. It flags the result for verification.
- Conditional/expression bonuses are not executed. If they affect fallback calculations, warnings identify them. **Import details → Correct statistics manually** provides an explicit correction route. Reimport replaces these stat corrections.
- LCP library files and `license_*`, `npcc_*`, and `npct_*` collections are supported for the imported entities. This is not an LCP content manager or a complete expansion/homebrew interpreter. Custom scripted effects, Eidolons, deployable actors, bond advancement, and encounter automation are not implemented.
- Basic dice expressions, additive modifiers, keep-highest and reroll-1s are supported. Unsupported damage expressions produce an error instead of silently rolling a different formula.
- Imported rich rules text is sanitized. Rule HTML cannot run scripts. Portrait import prefers COMP/CON's `img.cloud_portrait`, then the legacy portrait/URL, avatar source, and explicit frame image. HTTPS images, embedded raster data URLs, and COMP/CON public `/img/` paths are supported. Remote portraits use no-referrer requests and still depend on their host remaining accessible. Crop settings and default frame art without an exported image URL are not reconstructed. Reimport previously imported characters to recover portraits; leave resource reset unchecked.

## Connect to the Beacon sandbox

```powershell
npm run sandbox
```

In the Roll20 sheet sandbox's `sheet.json` editor:

```json
{ "advanced": true, "advancedPort": 7620 }
```

The staging and production builds always use the real Beacon adapter. They do not fall back to offline mode if connection fails. Development mode never posts to Roll20. In the sandbox, verify ownership permissions, save/reopen, multi-client updates, rolls, and GM whispers before inviting players.

Token bar attributes: `hp`, `heat`, `structure`, and `stress` target the selected mech or NPC; `pilot_hp` targets the pilot. Token edits support absolute integers and relative `+N`/`-N`. Changing the displayed pilot/mech panel does not change token bindings.

```powershell
npm run build
```

`dist/` contains `sheet.js`, `sheet.css`, `host.css`, `sheet.json`, `preview.png`, bundled font assets, and license notices. `dist/index.html` is a connection-check wrapper; opening it outside Roll20 will wait for the host. Use `npm run dev` for standalone offline preview.

Follow [Roll20's private test-release process](https://roll20.github.io/beacon-docs/docs/gettingstarted/releasing-a-sheet/). See `docs/PRIVATE_PLAYTEST.md` for the submission details and live acceptance checklist. A draft submission does not deploy the sheet or grant tester access.

## Verify changes

```powershell
npm test
npm run typecheck
npm run build
# Starts and closes its own temporary development server:
npm run test:ui
node scripts/portrait-smoke.mjs
node scripts/check-release.mjs
```

Browser checks use an isolated, headless Google Chrome profile through Playwright, not your normal Chrome session. If Chrome is unavailable, change the channel in `scripts/smoke.mjs` to an installed Playwright browser. On managed Windows environments, both the server and browser may need to run outside network isolation to communicate over localhost.

Tests cover native pilot and NPC-shaped exports, HASE/grit calculations, tiered NPC weapons, the local Europa/CEGA LCP, conflicts, missing content, reimports, resource independence, invalid data, dice formulas, persistence, and a mocked Beacon host. Browser checks cover the import flow, resource persistence after reload, reimport, roll previews, replacement confirmation, malformed JSON, and narrow screens. Screenshots are written to `artifacts/`.

A real pilot export was privately inspected during portrait troubleshooting. It is not included in this repository or its preview. Additional real-build comparisons remain part of private acceptance testing. Visual comparison covers COMP/CON's public theme and roster, not pixel-for-pixel matching of every screen.

## Project structure

- `src/domain/`: pure import, content-pack, statistics, reimport, and dice logic.
- `src/adapters/`: browser persistence and Beacon API boundary.
- `src/App.vue`, `src/components/`, `src/style.css`: presentation and manual play controls.
- `src/data/examples.ts`: synthetic demonstrations.
- `tests/`, `scripts/smoke.mjs`: automated checks; `fixtures/europa-cega.lcp` is a private local campaign fixture, excluded from release builds.
- `reference/provenance.json`, `THIRD_PARTY.md`: upstream references and attribution.

No files in the legacy Roll20 sheet or the existing Europa pack were modified.

## Credits and dependency notices

Lancer Field Console is not an official Lancer product; it is a third party work, and is not affiliated with Massif Press. Lancer Field Console is published via the Lancer Third Party License.

Lancer is copyright Massif Press. Thanks to Massif Press for the Lancer setting and system. The permitted Powered by Lancer badge is included in the sheet's **Credits & licenses** section. See [Massif's policy](https://massifpress.com/legal) and `THIRD_PARTY.md`.

Builds generate `THIRD_PARTY_NOTICES.txt`, per-package notices, and a dependency manifest from the locked production dependency tree. Beacon SDK 0.2.3 is retained; its pinned sanitizer is overridden to 2.18.2 to address published advisories. Vitest is pinned to 4.1.12. See `docs/VALIDATION.md` for release checks and remaining live-test work.
