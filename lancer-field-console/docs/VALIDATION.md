# Release validation — 4 December 2026

## Clean release checkout

- Node 24; locked installation uses `npm ci --ignore-scripts`, matching the upstream deployment workflow.
- Unit tests: **75 passed, 1 skipped**. The skipped test requires a private campaign LCP that is deliberately absent from this source submission.
- TypeScript and the minified production build passed (`npm run build`).
- Browser smoke tests passed at desktop and 390px widths: pilot/NPC imports, rolls, reload persistence, reimport preservation, replacement confirmation, malformed JSON, backup restore, theme changes and Escape handling. The optional private LCP browser check is skipped.
- Portrait browser tests passed: zoom in/out, dragging, save/cancel, per-actor persistence, reset, full-image fit after reload and resize, mobile layout and light theme.
- Action browser tests passed: pilot/mech/NPC timing badges, distinct actions, visible triggers and frequencies in Combat view, legacy saves, sanitized rule text, dark/light themes and 390px layout. Unit tests also cover top-level NPC reactions, selected weapon profiles, nested actions and learned talent ranks. A supplied NPC export was privately checked: its Reaction and Quick Action metadata imported and rendered. The export is not distributed. This change has not yet been checked in the live Roll20 sandbox.
- Tooltip browser tests passed: hover and hoverable content, focus/Tab, click/tap pinning, Escape and outside dismissal, one open panel, parameter values, old saves, sanitized/scrollable content, viewport edges and 390px layout. Text contrast checks passed for badges and tooltips in both themes. All nine equipment/action badges in the supplied private NPC export resolved to working descriptions. The action-card regression check also passed after integrating tooltips. Unit tests cover embedded/LCP rules, conflicts, missing definitions, tier values, unchanged gameplay tags/stat snapshots, backups and reimport preservation. Live Roll20 tooltip behavior remains to be checked before publishing.
- Preview is regenerated from synthetic pilot data. Diagnostic screenshots remain ignored in `artifacts/`; no actual player export or portrait is published.
- Chat dice checks passed: original message-ID forwarding, one roll/one post, unchanged GM-whisper options, authoritative host totals, invalid-response/post-failure handling without automatic rerolls, and readable individual dice. Tests cover accuracy/difficulty, critical keep-highest ties, overkill metadata, flat-only damage, incomplete/malformed payloads, and offline preview parity. Browser cards passed both themes and text contrast at 280px width, long titles, large pools and fallback messages. This is local rendering and a mocked Beacon host, not live 3D animation or multiplayer privacy verification.
- Equipment checks passed: NPC/pilot/mech classification, selected weapon profiles versus assigned mount type, ordered duplicate/empty/bonus/special/integrated mounts, extra slots, legacy saves, no dropped/duplicate items, and reimport preservation. Empty special placeholders are filtered according to COMP/CON's acquired-feature checks while retaining any occupied exported entries. Browser checks covered Character/Combat views, 390px light/dark layout, attack/damage event forwarding, destroyed/limited item state across reload, and private export comparisons (7 NPC items, 8 mech items in 3 mounts). No private exports or screenshots were added to source. Live Roll20 mount-layout verification remains pending.

- Collapsible-section checks passed (`node scripts/sections-smoke.mjs`): all main play sections, Enter/Space and touch controls, ARIA relationships, hidden keyboard controls, retained card disclosures, reload/reimport persistence, separate source/actor/view preferences, preserved notes/resources/conditions/equipment/rolls, tooltip dismissal, read-only controls, and 390px dark/light layouts. Preference tests cover corrupt or unavailable browser storage and failed writes. Preferences remain outside the character document and backups. Live Roll20 verification remains pending.

- Combat action console: unit coverage includes advisory budgets, shared pilot/mech costs, free/Overcharge exceptions, player/NPC Quick and Full Tech, reaction refresh, Brace and Prepare, mount follow-ups/Superheavy restrictions, imported timing, activation snapshots/bonuses, malformed optional state, backups and reimport/reset behavior. Browser coverage includes guided attacks without double charging, persisted active actions, Undo, NPC activations and imported reactions, read-only permissions, and 390px layouts. The private Wyvern export rendered with its imported activation count; no private data was added to source. Equipment, collapsing and import/backup regression checks also passed. Live Roll20 action tracking and cross-client edits remain pending.

The message-ID fix follows the Beacon community repository's [Cypher post implementation](https://github.com/Roll20/roll20-beacon-sheets/blob/7550998d0eda6515b96e3d63fe6670d5e52596c8/cypher2/src/utility/post.js) and [Devil's Dandy Dogs 24 November 2026 fix](https://github.com/Roll20/roll20-beacon-sheets/blob/7550998d0eda6515b96e3d63fe6670d5e52596c8/devils-dandy-dogs/changelog.txt).

## Dependencies and notices

The initial lockfile audit reported five findings (three moderate, two critical). The critical findings were in development test dependencies. Vitest was updated to 4.1.12; Beacon SDK remains 0.2.3 with a scoped override of its pinned sanitize-html dependency to 2.18.2. The updated installation reports **zero known npm audit vulnerabilities**. This is a registry advisory check, not a guarantee against undiscovered issues.

The build collects notices for the installed production dependency tree, including fonts, into a combined text file and per-package files. The published SDK declares ISC but omits a separate notice; the included supplemental notice records this fact and standard terms. Maintainer confirmation of any additional SDK attribution remains a draft release item.

## User-reported live sandbox evidence

The maintainer exercised a real pilot import, portraits and chat rolls in Roll20. That evidence is separate from automated tests, which use a mocked Beacon host. The latest dependency build still needs a live sandbox check. Permissions, whispers, token updates, multi-client synchronization and private hosted deployment remain unverified; use PRIVATE_PLAYTEST.md rather than assuming local checks prove those paths.

## Distribution checks

The deployment build and `node scripts/check-release.mjs` passed with representative VITE_SHEET_PATH / VITE_SHEET_SHORT_NAME settings. Required filenames, source/output metadata equality, 107 dependency notices, 10 font references, the badge URL and required credit text were verified. Vite's single-bundle size advisory is expected; no paid database or private fixture is distributed.

No hosted deployment or player access has been claimed.
