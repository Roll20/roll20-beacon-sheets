# Public sheet update

## Submission

- Title: **Sheet/Update/lancerfieldconsole**
- Target: `Roll20/roll20-beacon-sheets:main`
- Source branch: `FaustianDeal:update/lancer-field-console-combat-status`
- Sheet directory: `lancer-field-console/` (top-level, matching current deployment automation)
- Game and family: **LANCER**. Publisher: **Massif Press**.
- Rules: https://massif-press.itch.io/corebook-pdf-free
- [x] **For Public Release** — request review and availability to all users in Roll20 Tabletop and Roll20 Characters as an unofficial community sheet. No official publisher endorsement is claimed.
- Display name: **Lancer Field Console**.
- Registered deployment shortname: `lancerfieldconsole`, already present in upstream `approved.yaml`. This update changes only the sheet directory.
- Build from the sheet directory on Node 24: `npm ci --ignore-scripts`, then `npm run build`.
- Outputs: `dist/sheet.js`, `dist/sheet.css`, `dist/host.css`, fonts/badge, metadata, preview, and license notices.

The author credit and Roll20 contributor ID `224458` are present in `sheet.json`. The metadata describes the import workflow and manual combat tracking.

The initial submission, [PR #187](https://github.com/Roll20/roll20-beacon-sheets/pull/187), was approved and merged on 8 December 2026. Its [build and deployment](https://github.com/Roll20/roll20-beacon-sheets/actions/runs/48145554524) succeeded. The public-release request and Damage/Structure update, [PR #190](https://github.com/Roll20/roll20-beacon-sheets/pull/190), was merged on 10 December. This update adds Steady Aim, Accuracy sources, automatic critical damage, manufacturer logos, the Ordnance protocol fix and the derived status pill. A merged PR or uploaded assets alone do not establish that the sheet is selectable by every account.

## Local development after this handoff

Run `npm run sandbox` from the sheet directory for port 7620, or `npm run dev` for the standalone preview. Stop an older server before starting another on its port.

## Evidence already available

The maintainer reported sandbox testing in PR #187, including real pilot/NPC comparisons, permissions, whispers, persistence, token synchronization, reimport/reset and multi-client checks. Local automated tests cover imports, rules calculations, data preservation, portrait editing, and mocked Beacon messages. See [VALIDATION.md](VALIDATION.md) for results and their scope. Detailed live evidence for later combat, tooltip and use-tracker updates has not been recorded here.

## Live regression checklist

This reusable checklist guides future checks; unchecked entries are not a fresh test report. Recorded results and maintainer reports are in VALIDATION.md. Public-release review must not treat local automated tests as proof of live multiplayer behavior.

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
- [ ] Check Limited and frequency-use boxes on pilot/mech/NPC and rule cards, including another authorized client's updates. Checked means spent; turning or starting a new activation must not reset the boxes. Verify backup/reimport preservation and read-only controls.
- [ ] Check popped-out windows and representative Roll20 sheet sizes.
- [ ] Verify Structure, Trauma, Hull and pilot-survival rolls show individual dice and the correct consequence in chat, preserving the GM whisper setting and 3D dice association. Confirm they never spend resources or actions, including on a one-Structure NPC, and that incomplete dice leave the outcome unresolved.
- [ ] Check Danger Zone, exact Heat Cap and excess Heat using both the sheet and token bar. Adjust Heat and Stress manually. Compare the Overheating dice count against missing Stress, including full and depleted tracks, a one-Stress NPC and a multi-Stress NPC.
- [ ] Verify public and GM-whispered Overheating and Engineering rolls each post one card with the original dice. Check multiple 1s, single 1 results at different Stress values, Engineering modifiers and the 10+ threshold. Ensure rolls preserve the original Stress context and leave resources, conditions, actions and the shared timer unchanged.
- [ ] From GM and player clients, enter and advance a shared countdown through zero, check the status pill and clear the tracker. Verify irreversible meltdown offers no retry. Test turn controls, Undo, read-only access, reload, backup, matching reimport and reset. Check both rules panels in narrow windows and both themes.
- [ ] Activate Steady Aim: confirm its Immobilized source and Rifle Accuracy appear for both GM and player, persist through End turn/reactions, and expire on Start turn without removing manual Immobilized. Confirm chat lists Accuracy sources and cancellation totals, including whispers, and that non-Rifle rolls receive no Steady Aim bonus.
- [ ] Check automatic criticals at a final attack total of 20+, per-weapon Normal/Critical overrides, and selection between targets' attack results. Verify chat linkage and 3D dice/whispers, action/turn resets, and that another client's sheet cannot see the local attack selector. NPC flat damage must remain unchanged.
- [ ] Reimport without resetting resources to capture the frame manufacturer; verify its header logo and the unknown-manufacturer fallback.
- [ ] Confirm Steady Aim/other Protocols do not trigger an Ordnance timing warning, while movement and non-Protocol actions still do.
- [ ] Change HP, Structure, Stress and conditions from player/GM clients and confirm matching status pill labels/colors. Check its tooltip, Steady Aim Immobilized, shutdown, NPCs, and the distinction between pending damage/meltdown and destruction.
- [ ] Roll20 confirms any additional Beacon SDK copyright attribution (npm declares ISC but provides no separate notice).

## After Roll20 approval/deployment

- [ ] Confirm hosted fonts, badge and chat CSS resolve without a local server.
- [ ] Confirm an ordinary account can select **Lancer Field Console** when creating a game, without a developer/tester access grant.
- [ ] Confirm the public sheet is also available in Roll20 Characters.

The upstream PR template does not currently include the **For Public Release** checkbox described by the documentation, so this request adds it explicitly. Roll20 controls public catalog visibility and any publishing-partner review.

Public-release instructions: https://roll20.github.io/beacon-docs/docs/gettingstarted/releasing-a-sheet/#releasing-a-final-version
