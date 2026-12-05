# Private Beacon playtest handoff

## Draft submission

- Title: **Sheet/New/LancerFieldConsole**
- Target: `Roll20/roll20-beacon-sheets:main`
- Source branch: `FaustianDeal:feat/lancer-field-console`
- Sheet directory: `lancer-field-console/` (top-level, matching current deployment automation)
- Game and family: **LANCER**. Publisher: **Massif Press**.
- Rules: https://massif-press.itch.io/corebook-pdf-free
- Request: **draft, private testing only**; no public release or official publisher endorsement claimed.
- Suggested deployment shortname: `lancerfieldconsole`. Roll20 maintainers must approve/register it in `approved.yaml`; this submission changes only the sheet directory.
- Build from the sheet directory on Node 24: `npm ci --ignore-scripts`, then `npm run build`.
- Outputs: `dist/sheet.js`, `dist/sheet.css`, `dist/host.css`, fonts/badge, metadata, preview, and license notices.

The author credit and instructions in `sheet.json` are the maintainer's supplied values. Roll20 contributor IDs are optional and have not been added.

## Local development after this handoff

The release checkout is `roll20-beacon-sheets/lancer-field-console/` inside the existing Lancer workspace. Run `npm run sandbox` here for port 7620, or `npm run dev` for the standalone preview. Stop an older server before starting another on its port. The original `roll20-lancer-beacon/` prototype is retained unchanged as a rollback copy.

## Evidence already available

The maintainer has used a real pilot in the live sandbox and reported working portraits and chat rolls. Local automated tests cover imports, rules calculations, data preservation, portrait editing, and mocked Beacon messages. See VALIDATION.md for exact results. These do not establish every multiplayer behavior below.

## Before marking the PR ready

- [ ] Verify the updated dependency build, credits, and Field Console chat cards in the live sandbox.
- [ ] Compare a real pilot/mech and a real standard NPC with COMP/CON, including their homebrew LCPs, loadouts, tier and templates.
- [ ] Compare equipment classifications and assigned mounts in both Character and Combat views. Reimport without resetting resources to recover empty mounts; inactive special placeholders should not appear as empty usable mounts.
- [ ] Close/reopen: resources, item state, notes, conditions and portrait crops persist.
- [ ] Reimport preserves combat state and unchanged-image crops; explicit reset behaves as documented.
- [ ] GM and assigned player can edit/roll; an unassigned viewer cannot edit/roll.
- [ ] Public rolls appear in chat; GM whispers reach only their intended audience.
- [ ] Verify accuracy/difficulty, critical damage and overkill against manual results; account for heat manually.
- [ ] Enable 3D Dice and Automatically Roll 3D Dice: a public check and damage roll each animate once and post one Field Console card. Compare the chips and total with the host roll; also check from another player's client with 3D dice enabled.
- [ ] Check accuracy/difficulty and critical damage chips, including tied discarded dice. For overkill, show only returned values; do not assume reroll history is available. Fixed damage should not fabricate dice, and d3 does not require a native animation.
- [ ] Verify a GM-whispered roll's chat card and visual dice do not reveal the private roll to unrelated players. Turn 3D dice off and confirm the same chat breakdown still works without animation.
- [ ] Token bars (`hp`, `heat`, `structure`, `stress`, `pilot_hp`) synchronize both ways, including relative edits.
- [ ] Two clients receive changes without echo loops; document simultaneous-edit limitations.
- [ ] Separate NPC characters imported from the same export retain independent state.
- [ ] Collapse sections using mouse/touch and keyboard, reopen the sheet, and confirm choices persist separately for each actor and Character/Combat view. Check read-only access and another player's browser, and confirm notes/resources/rolls remain intact.
- [ ] Record Boost twice and an over-budget action: warnings appear but choices remain usable. Check pilot/mech shared costs and independent NPC copies.
- [ ] Begin Barrage and roll both attacks plus damage; spend one full action only. Verify imported NPC reactions retain their timing when their Attack buttons are used.
- [ ] Check the static NPC activation allowance, absence of running round/turn/activation counters, NPC Full Tech choices, manual turn/reaction refresh, Brace/Prepare, and feature-granted free-action overrides.
- [ ] Reopen and reimport to verify action history/context persists. Check another authorized client's updates and that Undo does not overwrite newer tracking. Read-only players can collapse sections but cannot spend actions or roll.
- [ ] Check popped-out windows and representative Roll20 sheet sizes.
- [ ] Roll20 confirms any additional Beacon SDK copyright attribution (npm declares ISC but provides no separate notice).

## After Roll20 approval/deployment

- [ ] Confirm hosted fonts, badge and chat CSS resolve without a local server.
- [ ] Submit tester Roll20 account emails using the linked access form, not the public PR/repository.
- [ ] Confirm each invited tester can select the deployed sheet.

The upstream PR template does not currently include the public/private selector described by the documentation; the draft PR therefore states private-testing intent explicitly. A draft PR does not grant access or deploy anything.

Release instructions and access form: https://roll20.github.io/beacon-docs/docs/gettingstarted/releasing-a-sheet/
