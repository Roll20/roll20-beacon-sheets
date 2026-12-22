# Lancer Field Console — Beacon sheet

A COMP/CON-style Roll20 play sheet for native v3 pilots, a selected mech/loadout, and standard NPC units. Includes homebrew LCP resolution, character and combat views, dark/light themes, manual resources, checks, attacks, damage, and safe reimport.

**Status:** unofficial community sheet. The initial submission was merged and deployed on 8 December 2026; public-release request [PR #190](https://github.com/Roll20/roll20-beacon-sheets/pull/190) was merged on 10 December. Public catalog access is controlled by Roll20. See [release validation](docs/VALIDATION.md) for automated checks, maintainer-reported sandbox results, and remaining verification limits. This is a play sheet, not a full COMP/CON port or a complete LANCER rules engine.

## Run locally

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

Equipment cards show exported classifications such as **System**, **Reaction**, **Main Rifle**, and **Heavy Launcher**. Player-mech weapons are grouped under their assigned mounts, with systems below; a Main Rifle can therefore appear under a Flex mount. NPC weapon classifications do not imply player-mech mount assignments. Empty recorded mounts say **No weapon installed**; this is not a calculation of spare slot capacity. Inactive special-mount placeholders exported by COMP/CON are omitted when empty. Older saves can group occupied mounts from their existing labels; reimport to recover empty/acquired special mounts, leaving resource reset unchecked. Mount groups are display-only and do not change item trackers or roll behavior.

Click or tap a section heading to collapse or expand it; keyboard users can focus the heading and press Enter or Space. Sections start expanded and remember your choices in this browser separately for each imported character, pilot/mech, and Character/Combat view. Individual mounts stay open inside **Weapons & Mounts**. Collapsing preserves notes and tracked state, and works on read-only sheets. Layout preferences are not shared with other players or included in backups; clearing browser storage resets them. No character reimport is required.

The header status pill summarizes the selected actor's HP, Structure, Stress, Heat, meltdown tracker and conditions, including automatic Immobilized from Steady Aim. Green means Operational, amber flags damage or restrictions, red flags critical or disabled states, gray indicates Shut Down or missing data, and blue indicates concealment. Hover for one second, focus or tap for details about the highest-priority state. Zero HP with Structure remaining prompts resolution of Structure damage. Standard one-Structure NPCs at zero HP are shown as destroyed. Zero Stress or an active meltdown tracker warns of a pending meltdown. Manual **Destroyed** and **Meltdown Pending** conditions remain independent of the tracker. Clear those marks manually when appropriate. The pill reads existing shared state and needs no reimport.

The **Character** and **Combat** views share the same data. The top row shows current and maximum HP for the selected pilot, mech or NPC. Mechs and NPCs with a Heat Cap also show current Heat and capacity. These values are read-only in the top row. Edit them in **Combat State**.

Attacks, checks, saves and damage never spend resources or apply effects automatically. Accuracy and difficulty cancel before rolling the highest remaining d6. Critical damage doubles damage dice and keeps the original number. Flat damage remains unchanged. Overkill rerolls 1s. Track any resulting Heat manually. Situational weapon effects and bonus damage require manual adjudication.

Cards show **uses spent** checkboxes for Limited charges and explicit action frequencies such as **1/scene**, **1/round**, or **once per mission**. Checked means spent; checking a box marks uses through that box, and unchecking restores uses from that box onward. All refreshes are manual, including round/turn frequencies: Start turn, End turn, Other character's turn, attacks, and feature buttons do not change these boxes. Limited charges and frequency restrictions have separate pools; alternative actions inheriting the same card frequency share one pool. Existing imported charge counts and effective Limited capacity are retained. These trackers work for pilot, mech, and NPC equipment, plus frequency-limited talents/traits/core-system cards. Rule-card tracking is shared across the pilot and mech. Counts save with the character, survive matching reimports and backups, and respect read-only permissions. Limits written only in arbitrary rules prose are not inferred. Homebrew pools above 100 uses use a numeric counter to keep the card manageable.

**Reliable** sets a minimum for weapon damage after critical dice, Overkill and modifiers. Attack results show the damage on a miss. You decide whether the attack hit. When the minimum raises damage, the result shows the original roll and the adjustment. For weapons with several separately rolled damage components, apply the minimum once to the combined damage manually. Resolve Armor and Resistance afterward.

### Combat action console

**Critical damage** is selected per weapon. Eligible melee/ranged attacks totaling **20+ after modifiers** show **Critical if hit**; the target's defenses and avoidance effects still need adjudication. Damage mode defaults to **Auto**, using that weapon's latest successful attack. **Normal** and **Critical** override it. Multiple attacks in the same action expose an **Attack result** selector so different targets can use the appropriate result. The equipment card and active-action controls share the selection, while Barrage weapons remain independent. Damage still requires clicking its button. Standard criticals double dice and keep the original number, without doubling flat damage; special talent/on-critical effects remain manual. Tech attacks, checks, saves and unclassified feature attacks do not trigger automatic criticals.

Attack selections are local to the rolling client, like Recent Rolls, and never saved into shared character data. They reset on a new action, Finish action, Start turn, import/replacement or reload. End turn alone keeps the selection. A failed attack clears the automatic selection; an older result can still be selected deliberately. The most recent 20 results per weapon/action are available. Damage chat cards state the selected attack and whether damage mode was automatic or manually overridden. This requires no character reimport; refresh the sheet to load updated code.

**Steady Aim** from Crack Shot is automated for the mech using its imported Protocol. Choose **Begin Steady Aim** to apply Immobilized and +1 Accuracy to Rifle attack rolls, including reactions, until **Start turn**. End turn and Other character's turn keep it active; repeated use does not stack. **End Steady Aim** cancels it, and Undo can reverse activation, cancellation, or expiry. Its condition source is separate from manual Immobilized: the condition button shows **Steady Aim** and optionally **+ manual**, and clicking it adds/removes only the manual source. The effect saves with the character and survives matching reimports; reset/replacement clears it. Other actors, non-Rifle attacks, checks, damage rolls, and unrelated homebrew actions receive no bonus. The Accuracy control stays unchanged; do not add Steady Aim there a second time.

Roll chat cards and local roll history list Accuracy sources such as **Steady Aim**, **Accurate**, numeric weapon Accuracy, and **Manual Accuracy**, followed by the totals after Difficulty cancellation. Sources remain visible even when canceled completely. Each bonus applies once per roll.

**Damage & Overheating** appears below Combat State on the **Combat** tab. Expand either rules panel for details. Pilots instead see **Damage & Survival** and the Down and Out table.

- **Structure Check.** Reduce Structure first, then choose **Roll Structure**. NPCs use their imported maximum. At zero Structure the mech is destroyed. Resolve HP overflow, equipment damage and feature exceptions manually. The result offers Trauma or Hull follow-ups when needed.
- **Overheating Check.** Reaching Heat Cap is safe. When Heat exceeds the cap, subtract one Stress and carry over excess Heat manually. For example, 8 Heat against a cap of 6 leaves 2 Heat. Choose **Roll Overheat** even if you already cooled down. Resolve each additional overheat separately. At zero Stress, skip the roll and resolve a meltdown at the end of the mech's next turn.
- **NPCs.** A standard NPC with a maximum of one Stress becomes Exposed on overheating. Keep its Stress at one and skip the check. NPCs with a higher maximum use the regular check. Resolve Grunt and missing Heat Cap exceptions manually.

Both checks roll one d6 per missing point of the corresponding resource. With a maximum of four, 4/4 shows 0d6, 3/4 rolls 1d6, 2/4 rolls 2d6 and 1/4 rolls 3d6. Full and depleted tracks disable rolling. The sheet checks for multiple 1s before using the lowest die. Structure, Overheating, Trauma and survival dice ignore Accuracy, Difficulty, Modifier, Critical and Overkill. Hull and Engineering follow-ups use normal check modifiers and succeed on 10+. Apply all effects manually. Results preserve the counters at roll time and appear on the sheet and in Roll20 chat. Changing actor or view clears the local panel result. Incomplete or inconsistent d6 data leaves the result unresolved without a reroll. Read-only viewers can consult the rules.

**Reactor meltdown.** A single 1 with two Stress remaining calls for an Engineering check. On success, mark Exposed. On failure, the GM rolls 1d6 and enters the result (1–6 turns) in the shared countdown. Editors can also start the tracker from **Overheating Rules**. Advance it manually at the start of the affected mech's turns. Zero means the meltdown is due. Before it reaches zero, a retry costs a Full Action. Record that cost manually and clear the tracker on success. Choose irreversible meltdown for an end-of-next-turn result with no retry. Resolve the explosion and any destruction manually.

Everyone who can view the sheet can see the countdown you enter. Whispered rolls never fill it in. Start turn, End turn and Undo leave it unchanged. It persists across reloads, backups and matching reimports for the same actor. Resetting imported state or replacing the character clears it. Existing sheets need no reimport.

The **Combat** tab has a collapsible action console below statistics and roll modifiers. Quick actions spend one slot; full actions spend two. Repeat actions, spent budgets, known timing restrictions and weapon-selection problems produce warnings without blocking play. Player pilots and their selected mech share one action pool. NPCs have their own pool and use the imported activation allowance, with separate NPC action and tech options and no automatic player mount follow-ups.

Click **Boost** or another simple action to record it. **Skirmish**, **Barrage**, **Fight**, **Overwatch**, and tech actions open a selector. Choose primary weapons and any player-mech auxiliary follow-up, then begin the action. Clicking a weapon card's **Attack** also opens this flow; when that weapon already belongs to the active action, it rolls directly. Attack and damage rolls inside the recorded action do not spend additional slots, including repeated rolls for area attacks. Failed rolls/posts do not automatically refund actions or reroll. Imported feature **Use** buttons use their exported activation timing; missing or unusual timing can be adjusted explicitly.

Use **Free · feature / ruling** for granted actions such as an extra Boost. Requirements and conditional talents/LCP effects are not inferred from prose. **Overcharge** grants one free quick action and displays the heat step from the existing resource tracker; apply heat and advance that tracker manually. Limited uses, loading, damage, target conditions, Stabilize effects, and Recharge remain manual. NPCs receive no default Brace or Overcharge buttons; a feature that grants an exception can be recorded through its imported action or an explicit cost override.

Selected Quick/Full Actions stay green while their choices are open, and the sheet scrolls to those choices. Hover over an action or condition's **ⓘ** icon for one second to read its rules; keyboard and click/tap access are also supported. Reading a tooltip does not spend an action or toggle a condition. Reaction controls are blue and Overcharge is red. After starting a turn, the header button turns yellow and reads **Turn Started** while that turn is active; ending the turn restores its green Start label.

The green **Start turn** (players) or **Start activation** (NPCs) button on the right side of the Combat Actions header remains visible when collapsed and refreshes the action pool and individual reaction uses. **Undo**, the red **End turn** button, and **Other character's turn** remain visible in the expanded section's regular footer. **Other character's turn** refreshes only the per-turn reaction allowance; it does not restore spent Overwatch uses. **End turn** marks the character as outside their turn. The console tracks current actions without displaying turn or round numbers or counting NPC activations; NPCs show only their imported allowance per round. These controls do not synchronize with Roll20's turn order. Brace carries its next-turn action restriction; Prepare holds the selected quick action until triggered, dropped, or the next own turn. Special timing exceptions remain subject to table adjudication.

Tracking is saved with the Roll20 character and included in sheet backups. Matching reimports preserve it; replacing the character or explicitly resetting imported state clears it. **Undo** restores recent action-tracker changes in the current console session without reversing chat messages or resource edits; it becomes unavailable after another client's tracking update. Existing saves work without reimport. If an old NPC save lacks an accurate activation allowance, reimport its current COMP/CON export or correct **activations** under Import Details.

**Duelist** unlocks a shared **Blademaster Dice** tracker at Rank 2. On the Duelist card, use **+** after a qualifying Main Melee hit (once per round, up to three dice). Use **−** for Parry, Feint and Trip, and **Clear dice** when the scene ends. At Rank 3, **Unstoppable** offers a free Ram or Grapple after a melee hit on your turn. Subtract one die and mark the shared once-per-round checkbox manually. Uncheck it at the next round. Turn controls leave both trackers alone.

With your mech selected, choose **Deflect**, select how many dice to spend, and confirm **Roll Deflect**. This records the reaction and spends the dice automatically. Any 5 or 6 grants Resistance to the triggering attack's damage, heat and burn. Apply the effect manually. Cancelling before confirmation spends nothing. Combat Undo does not refund dice. If posting fails, check chat and use **+** to correct the pool as needed.

The pool starts at the saved COMP/CON counter when available, otherwise zero. Matching reimports and backups preserve the tracker. Existing sheets with the Duelist talent and rank already recorded can use these controls after refreshing.

**Orator** adds a shared dice tracker at Rank 2. **Reset for combat** gives you one die at Rank 2 or two at Rank 3 and unchecks **Voice of Reason used**. Add one die with **+** at the end of a turn when you neither attacked nor forced a hostile character to make a save. Both ranks can hold up to three dice. Use **−** to correct the count or **Clear dice** at scene end.

With your mech selected, choose **Encourage** (1 die), **Investigate** (2), **Cast Doubt** (2) or, at Rank 3, **Demoralize** (3). Confirm **Spend** to record a free action, deduct the dice and mark the shared once-per-round checkbox. You need enough dice to confirm. A second use in the same round displays a warning. Uncheck the box manually next round. **Convincing Rhetoric** has its own reaction tracker. Resolve effects manually, including the ally's +1 Accuracy on the Systems check for Encourage.

Cancel spends nothing. Turn controls and Undo leave the dice and checkbox unchanged. Imports use the saved Orator counter if present, otherwise the starting count. Matching reimports and backups preserve both trackers. Refresh an existing Orator sheet to get the controls. Any previously checked Voice of Reason option counts as a shared use.

**Spin-Up Mode.** On the mech's **Combat** tab, choose **Use Spin Up** on the weapon, then **Begin** to spend a quick action and switch profiles. The card immediately updates its damage, tags and rules. Choose **Finish action** to keep the mode or **Undo** to reverse the change. Firing takes a separate action. For a free action or Overcharge, start from **Imported feature actions** and choose the payment there.

Each weapon keeps its own mode across turns and reloads. Use **Cease Spin-Up** as a protocol to switch back. Spinning either Drake cannon applies Slowed until the last one stops. A manually applied Slowed condition stays in place. The spun-up Leviathan defaults to Barrage. Apply weapon Heat manually.

**Core powers.** The mech's **Systems** section shows a frame's active and passive powers together on one card. Each has its own name, rules, granted actions and use trackers. Single powers use the power name as the card heading. Confirm actions through the combat controls and adjust the Core Power resource manually.

Run `node scripts/combat-smoke.mjs` for the isolated player/NPC browser checks. Set `UPDATE_PREVIEW=1` only when intentionally regenerating the published screenshot with `scripts/smoke.mjs`.

Field Console chat cards retain the original Beacon roll's message ID so Roll20 can associate its 3D dice with the card. Enable **3D Dice** in Roll20's settings, and optionally **Automatically Roll 3D Dice**. Standard d20/d6 rolls are supported by Roll20's visual dice; a native d3 animation is not expected. Cards show individual reported faces as chips, signed modifiers, and discarded keep-highest dice when the returned group is complete. Missing or ambiguous dice data is labeled; the sheet never invents missing faces or reroll history. Roll20's returned total remains authoritative. These changes require no character reimport. Live animation and multiplayer visibility still need sandbox verification.

Imported equipment and NPC features show action-type badges, including **Reaction**, **Quick Action**, **Full Action**, and **Protocol**, when their definitions provide timing. Each action keeps its own trigger, frequency, and effect; triggers and frequencies stay visible in Combat view. Reaction limits and effects remain manual. Older sheet saves can recover timing from retained definitions; reimport to populate the full action sections, leaving resource reset unchecked to preserve tracked state.

Hover or focus an equipment/action badge to read its rules. Click or tap to keep the tooltip open; tap again, click outside, or press Escape to dismiss it. Tooltips work in both views and themes, including read-only sheets. Core tag descriptions are bundled locally; imported embedded/LCP descriptions take precedence, and conflicting imported definitions require a source choice. Unknown tags remain visible with a missing-description message. Older saves support recognized core tags immediately; reimport with the relevant LCP for custom descriptions. Tooltips explain rules without applying their effects.

Use **Save sheet backup** to export a Field Console backup including combat state. Restore it under **Import character → Restore a Field Console backup**. This is a sheet backup, not a COMP/CON export.

Select a pilot or mech, then choose **Adjust portrait** beneath its image. Zoom to crop, drag to recenter, or use the horizontal/vertical sliders. **Save crop** saves the framing for that actor; **Cancel** discards edits, and **Reset crop** previews the centered default before saving. These controls also work on mobile and are available only to players with edit permission. Crops are included in sheet backups and ordinary reimports preserve them when the portrait URL is unchanged. Importing a different image or explicitly resetting imported state clears the old crop. This changes the portrait inside the sheet; it does not modify the source image or Roll20's token/avatar.

Run `node scripts/portrait-smoke.mjs` for an isolated browser check of zoom, dragging, cancel, per-actor saves, reload, reset and mobile layout. It starts and stops its own temporary development server.

Zoom supports values below 1× to show more of the image. **Fit full image** centers the entire portrait with empty space as needed and keeps it fully visible when the sheet is resized. Choose **Save crop** to retain that setting; moving the zoom slider returns to manual zoom.

## Calculation boundaries

- The importer uses COMP/CON's saved maximum stats for the active loadout. If a mech's saved skills disagree with the pilot's assigned points, it uses the pilot's allocation unless a bonus modifies that skill directly. It updates dependent stats only when they match the old allocation with known bonuses. Reimport the character to refresh an existing sheet.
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

Follow [Roll20's public-release process](https://roll20.github.io/beacon-docs/docs/gettingstarted/releasing-a-sheet/#releasing-a-final-version). See [PUBLIC_RELEASE.md](docs/PUBLIC_RELEASE.md) for the release request and live regression checklist. The requested listing is **Lancer Field Console**, shortname `lancerfieldconsole`, for all users of Roll20 Tabletop and Roll20 Characters. Successful deployment does not by itself confirm public catalog availability.

## Verify changes

```powershell
npm test
npm run typecheck
npm run build
# Starts and closes its own temporary development server:
npm run test:ui
node scripts/portrait-smoke.mjs
node scripts/action-smoke.mjs
node scripts/tooltip-smoke.mjs
node scripts/chat-smoke.mjs
node scripts/equipment-smoke.mjs
node scripts/spin-up-smoke.mjs
node scripts/core-power-smoke.mjs
node scripts/damage-smoke.mjs
node scripts/overheat-smoke.mjs
node scripts/steady-aim-smoke.mjs
node scripts/duelist-smoke.mjs
node scripts/orator-smoke.mjs
node scripts/critical-smoke.mjs
node scripts/check-release.mjs
```

Browser checks use an isolated, headless Google Chrome profile through Playwright, not your normal Chrome session. If Chrome is unavailable, change the channel in `scripts/smoke.mjs` to an installed Playwright browser. On managed Windows environments, both the server and browser may need to run outside network isolation to communicate over localhost.

Tests cover native pilot and NPC-shaped exports, HASE/grit calculations, tiered NPC weapons, the local Europa/CEGA LCP, conflicts, missing content, reimports, resource independence, invalid data, dice formulas, persistence, and a mocked Beacon host. Browser checks cover the import flow, resource persistence after reload, reimport, roll previews, replacement confirmation, malformed JSON, and narrow screens. Screenshots are written to `artifacts/`.

A real pilot export was inspected during portrait troubleshooting. It is not included in this repository or its preview. Additional real-build comparisons remain part of the live regression checklist. Visual comparison covers COMP/CON's public theme and roster, not pixel-for-pixel matching of every screen.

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
