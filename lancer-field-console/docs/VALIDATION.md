# Release validation — 3 December 2026

## Clean release checkout

- Node 24; locked installation uses `npm ci --ignore-scripts`, matching the upstream deployment workflow.
- Unit tests: **32 passed, 1 skipped**. The skipped test requires a private campaign LCP that is deliberately absent from this source submission.
- TypeScript and the minified production build passed (`npm run build`).
- Browser smoke tests passed at desktop and 390px widths: pilot/NPC imports, rolls, reload persistence, reimport preservation, replacement confirmation, malformed JSON, backup restore, theme changes and Escape handling. The optional private LCP browser check is skipped.
- Portrait browser tests passed: zoom in/out, dragging, save/cancel, per-actor persistence, reset, full-image fit after reload and resize, mobile layout and light theme.
- Preview is regenerated from synthetic pilot data. Diagnostic screenshots remain ignored in `artifacts/`; no actual player export or portrait is published.

## Dependencies and notices

The initial lockfile audit reported five findings (three moderate, two critical). The critical findings were in development test dependencies. Vitest was updated to 4.1.12; Beacon SDK remains 0.2.3 with a scoped override of its pinned sanitize-html dependency to 2.18.2. The updated installation reports **zero known npm audit vulnerabilities**. This is a registry advisory check, not a guarantee against undiscovered issues.

The build collects notices for the installed production dependency tree, including fonts, into a combined text file and per-package files. The published SDK declares ISC but omits a separate notice; the included supplemental notice records this fact and standard terms. Maintainer confirmation of any additional SDK attribution remains a draft release item.

## User-reported live sandbox evidence

The maintainer exercised a real pilot import, portraits and chat rolls in Roll20. That evidence is separate from automated tests, which use a mocked Beacon host. The latest dependency build still needs a live sandbox check. Permissions, whispers, token updates, multi-client synchronization and private hosted deployment remain unverified; use PRIVATE_PLAYTEST.md rather than assuming local checks prove those paths.

## Distribution checks

The deployment build and `node scripts/check-release.mjs` passed with representative VITE_SHEET_PATH / VITE_SHEET_SHORT_NAME settings. Required filenames, source/output metadata equality, 107 dependency notices, 10 font references, the badge URL and required credit text were verified. Vite's single-bundle size advisory is expected; no paid database or private fixture is distributed.

No hosted deployment or player access has been claimed.
