# Ouroboros — Bug Log

Bugs, questions and requests from playtests, logged **before** work starts on them and
updated as they are resolved. Newest batch first.

- **Status:** `OPEN` (logged, not started) · `FIXED` (fixed, with a regression test) ·
  `BUILT` (a requested feature, built and tested) · `ANSWERED` (a question, not a defect) ·
  `REDRAFTED` (writing, awaiting the owner's punch-up) · `NEEDS DECISION` (blocked on an
  owner call).
- **Reported** is the owner's wording, lightly tidied. **Cause** and **Fix** are filled in
  when the entry is worked.
- Design rationale that outlives the bug belongs in `design_doc.md` §9; this file is the
  ledger.

---

## Batch 2026-12-08 — legal move arrows, Cadenza Wilds gear & sound-lock puzzle, NPC silhouettes, Pause map, and Chapter 1 finale

Logged before starting implementation work. Resolved & tested in `tests/CardGame.test.js` (`Batch 2026-12-08`).

### BL-034 — Post-text move prompt arrows should only point in directions you can legally move
- **Status:** FIXED (via `GameEngine.getLegalTextHoldDirs`)
- **Reported:** Move prompt arrows should only point in the direction you can move.
- **Notes:** Filter the post-text `_textHold` head triangles so 180-degree neck-reversals and
  immediately blocked/lethal adjacent cells (solid walls, closed unbreachable doors, obstacles,
  stamps, dormant HUSH, body segments) do not show an arrow.

### BL-035 — Cadenza's Studio 07 Soundboard upgrades must be found in the Wilds and brought to her
- **Status:** BUILT (`CADENZA_MODULES` in `{7,3}`, `{10,2}`, `{6,4}`, towed to Cadenza)
- **Reported:** Cadenza's upgrades should have to be picked up and brought to her.
- **Notes:** Scatter her 3 Soundboard console modules across the Wilds (towed on your tail until
  delivered to Cadenza in `[8,3]`, mirroring 2-Bit's install-disk loop) rather than unlocking all
  three controls automatically after the Encore.

### BL-036 — Weird locked-room puzzle unlocked only by an exact, non-default sound-settings pattern
- **Status:** BUILT (Harmonic Lock Chamber `{11,4}->{11,5}` unlocked by Bassline Solo + Velvet Flute + 55% Subtle)
- **Reported:** Also, there should be some weird puzzle that involves a locked room that can only
  be unlocked if the sound settings are some, exact, non-default pattern.
- **Notes:** Gate a special harmonic-sealed room/door on setting Cadenza's installed Soundboard
  controls (`musicStemMode`, `musicTimbre`, `musicMixMode`) to a specific non-default combination
  clued diegetically in the world (with full visual/text resonance feedback for muted/Deaf play, §2.6).

### BL-037 — Not everything should sit in the center of the rooms
- **Status:** FIXED (`_offCenterPos` + asymmetric landmark/puzzle anchors across `RoomGenerator.js`)
- **Reported:** Not everything should sit in the center of the rooms.
- **Notes:** Audit `RoomGenerator.js` and offset centered NPCs, pickups, caches, puzzles, and
  fixtures into varied asymmetric alcoves, corners, and off-axis positions while keeping doorway
  run-up lanes clear.

### BL-038 — HUSH's room text should be a system announcement or terminal text, not floating on the playfield
- **Status:** FIXED (routed to `#boss-status` HUD ribbon + `HUSH_STANDBY_LOG` in `#narrative-terminal`)
- **Reported:** Hush's room has text that should be a system announcement or terminal text.
- **Notes:** Remove `drawHushLabel` from the playfield canvas (`Renderer.js`); route HUSH's live
  status to the `#boss-status` HUD ribbon and log HUSH's state via `#narrative-terminal` (`SYSTEM:`).

### BL-039 — You shouldn't be allowed to move through HUSH after its defeat
- **Status:** FIXED (dormant HUSH acts as a solid parked chassis, bonking one cell out)
- **Reported:** Also, you shouldn't be allowed to just move through HUSH after his defeat.
- **Notes:** Dormant HUSH (`musicLayer >= 1`) currently plays `playDenied()` after `snake.move()`,
  leaving the head overlapping HUSH's cell. Make dormant HUSH physically solid (bonk/rebound out
  of its cell so you must steer around its parked chassis).

### BL-040 — All of THE KERNEL's perimeter coil movement should be counterclockwise
- **Status:** FIXED (`down` `+x`, `right` `-y`, `up` `-x`, `left` `+y` in `Renderer.drawCoilWall`)
- **Reported:** All of THE KERNEL's movement should be counterclockwise. For instance, in the
  bottom right corner the bottom and right wall are both moving into the same corner rather than
  "wrapping around".
- **Preliminary Cause:** `Renderer.drawCoilWall` applies `+creep` along `+x` for both `up` and
  `down`, and `+y` for both `left` and `right`. For true counterclockwise circulation around the
  world perimeter: `down` scrolls `+x` (right), `right` scrolls `-y` (up), `up` scrolls `-x`
  (left), and `left` scrolls `+y` (down).

### BL-041 — Glitch Shunt breaker box text should not be so explicit about how to overcome it
- **Status:** FIXED (rewrote `SHUNT_SOCKET` & `WILDS_SHUNT_SOCKET` as diegetic socket observations)
- **Reported:** The Glitch Shunt box should not be so explicit in what you need to do to overcome it.
- **Notes:** Rewrite `SHUNT_SOCKET` and `WILDS_SHUNT_SOCKET` so they describe the arcing,
  corruption-starved `X`-shaped fault receptacle diegetically without spelling out a literal
  walkthrough or naming Nibble's sector/item directly.

### BL-042 — Major NPCs should look visually distinct in silhouette/features, not just different colors
- **Status:** BUILT (bespoke pure-Canvas silhouettes & headgear for all major cast in `Renderer.js`)
- **Reported:** Can we make the major NPCs look a little more distinct rather than just having
  different colors?
- **Notes:** Give major cast members (`bite`/`shop`, `denny`, `gate`, `cadenza`, `nibble`,
  `cache`/`cachehome`, `quantcy`, `hydratia`, `hush`) unmistakable pure-Canvas geometric
  silhouettes, headgear, and character details in `Renderer.js` (§2.6 shape redundancy, zero PNGs).

### BL-043 — Access the Route Map and place/cycle Map Markers inside the Pause Menu
- **Status:** BUILT (`[M] ROUTE MAP` interactive full-grid Pause view + cursor marker stamping)
- **Reported:** You should be able to access the map in the pause menu, including being able to
  use the map markers.
- **Notes:** Add an interactive `[M] ROUTE MAP` sub-screen in Pause (`PAUSED`) once `mapModule`
  is installed, displaying an enlarged grid map with cursor navigation across visited sectors and
  marker placement/cycling when `mapPinsTool` is owned.

### BL-044 — Confusing Denny/Gate finale dialogue, and touching Gate OR Port 0 should end the fight
- **Status:** FIXED (Port 0 aperture also triggers `_finaleParadox`; rewrote `GATE_FINALE.forced` & `reboot`)
- **Reported:** The conversation when you beat Denny/Gate is kind of confusing. Also, touching
  Gate *or* Port 0 should end the fight.
- **Notes:** Trigger `_finaleParadox` when the player touches either `gatefinal` OR `Port 0`'s
  north aperture during the live `{5,-5}` fight, and rewrite `GATE_FINALE.forced` / `reboot` so
  the paradox dialogue clearly reflects what actually happens in the arena (Denny sealing the
  south floor while you thread Gate's walls to breach Port 0 / overload Gate's Rule #1).

### BL-045 — Full-screen Chapter 1 completion & thank-you screen after beating the final fight
- **Status:** BUILT (`Renderer.drawChapter1Complete` full-canvas overlay after `GATE_FINALE.reboot`)
- **Reported:** There should be a message that fills the screen when you beat the final fight and
  thanks the player for finishing Chapter 1.
- **Notes:** After `GATE_FINALE.reboot` finishes, transition into a full-canvas Chapter 1
  completion screen thanking the player (with run/discovery summary and clean key-dismiss back
  into the post-finale 16-bit world).

### BL-046 — Question: Is there a second or third Heur fight?
- **Status:** ANSWERED
- **Reported:** Is there a second or third Heur fight?
- **Answer:** Currently there is **only one** Heur fight implemented (Chapter 1 / Act I at
  Decontamination Bay `{5,-1}`). `design_doc.md` §3 notes an optional **second** fight planned
  for Act II / Chapter 2 (*"a 'definition update' — bigger database, faster ping"* using `bayRoom`),
  which is not built yet, and there is no third fight planned.

---

## Batch 2026-12-06 — server startup, HUD cues, Heur & Denny reworks, card puzzles, and world polish

Tests for this batch are in `tests/CardGame.test.js`, `tests/Round6.test.js`, and `tests/Act1.test.js`, tagged `BL-017`–`BL-033`.

### BL-017 — Dev server (`npm start`) took forever and garbled the terminal
- **Status:** FIXED
- **Reported:** Tried to start a new server and it (a) took forever and (b) looked like the
  terminal was writing single characters and deleting them over and over again?
- **Cause:** `package.json` ran `"start": "npx --yes serve -p 8080 ."`, which resolved the
  `serve` dependency tree on cold cache and wrote ANSI spinner control sequences that Windows
  PowerShell 5.1 mangled into single-character write/delete loops.
- **Fix:** Replaced with zero-dependency `scripts/dev-server.js` (`"start": "node scripts/dev-server.js"`),
  booting on `http://localhost:8080` in `<50ms` with clean plain-ASCII output.

### BL-018 — Question: `REDLINE` pickup note mentions "Larry" — is this a character?
- **Status:** ANSWERED & FIXED
- **Reported:** The REDLINE note mentions "Larry", is this a character?
- **Answer / Fix:** Not a character — "Larry" in `SOFTWARE_LINES.disks.redline` (`src/content/dialogue.js`)
  was a throwaway gag name. Replaced with generic maintenance signage (`—Maint.`) so players
  don't hunt for a nonexistent NPC.

### BL-019 — `>> SPACE` terminal advance indicator should blink
- **Status:** BUILT
- **Reported:** The SPACE indicator to clear terminal text should blink.
- **Fix:** Added `animation: blink 1s infinite` to `.narrative-advance` in `src/style.css`,
  and suppressed it under `.reduce-motion .narrative-advance { animation: none; }` (§2.6).

### BL-020 — Blinking triangles around the Snake's head during post-text freeze
- **Status:** BUILT
- **Reported:** When the Snake freezes after text, triangles should blink around his head to
  tell the player it's waiting on input.
- **Fix:** Passed `state.textHold` from `GameEngine.draw()` to `Renderer.draw()` and rendered
  four outward directional arrowheads around `snake.head` while `_textHold` is active (blinking
  at 2.5 Hz, or steady when `reduceMotion` is on).

### BL-021 — Architect snide log on finding your first `BATCH COMPILE` card
- **Status:** BUILT
- **Reported:** It should be the Architect that makes a snide comment about taking the first
  Batch Compile card to 2-Bit.
- **Fix:** Added `ARCHITECT.firstCardFound` in `src/content/dialogue.js` and wired `npcCard`
  (`src/engine/cardController.js`) so your first Wilds card pickup triggers the Architect's
  self-directed diagnostic mutter accidentally naming `2-Bit` in Localhost.

### BL-022 — Heur fight: opposite-wall Deletion Protocol trigger, smaller blocks, front shield
- **Status:** BUILT
- **Reported:** The Heur fight is supposed to spawn new blocks when the Ping hits the wall
  opposite of Heur, instead of the wall behind him (the penalty for letting it pass you). I
  also think all the blocks in there should be a little smaller, and some should sit in front
  of Heur when he first spawns.
- **Fix:** Resized Heur's bricks to `3×3` (`HEUR_BLOCK = 3` in `src/engine/encounters.js`),
  built two rows on initial spawn (including a front shield row directly in front of Heur),
  and moved the Deletion Protocol trigger to `cell.side === h.goal` (the wall behind you /
  opposite Heur) as the penalty for letting a scan-ping slip past you.

### BL-023 — `BATCH COMPILE` Wilds cards gated behind distance-scaled maneuvering puzzles
- **Status:** BUILT
- **Reported:** The Batch Compile cards should rarely be out in the open. You should probably
  need to do some kind of maneuvering puzzle to get them, with the complexity of the puzzles
  rising the further you are from Localhost.
- **Fix:** Built `_populateWildsCardPuzzle` in `src/systems/RoomGenerator.js` staging escalating
  puzzles across all Wilds card rooms: S-curve chicane (`{6,0}`, dist 1), needle-eye coil
  (`{4,1}`, dist 2), 3-lane hairpin (`{7,0}`, dist 2), Glitch-flanked gauntlet (`{3,1}`, dist 3),
  sealed Shunt cages (`{6,-2}`, `{8,-3}`, `{9,2}`), and deep-Wilds Cryo-Stack double labyrinth
  (`{4,-4}`).

### BL-024 — 2-Bit confirmation prompt (and escalating Mine anxiety) before refugee drop-off
- **Status:** BUILT
- **Reported:** When you go to drop off a person in the mines or the not-mines, it should
  trigger dialogue with 2-Bit where he asks if you're sure, and he should sound increasingly
  anxious about you putting people in the mines. You do a good job of this after the villager
  is already dropped off, but the player should be made to confirm the choice.
- **Fix:** Added `INTAKE.confirmCommons` and 5 escalating anxiety tiers in `INTAKE.confirmMine`
  (`src/content/dialogue.js`), wired `_promptRefugeeIntake` and `cancelIntakeConfirm`
  (`SPACE` confirms; `N` or `ESC` cancels cleanly without delivering) in `src/engine/npcs.js`
  and `src/engine/Game.js`.

### BL-025 — Question: "Foreman Chute" in Data Mine intake — is this a real character?
- **Status:** ANSWERED & FIXED
- **Reported:** You mention the "Chute Foreman" when interacting with the mines. Do you
  interact with this character at any other time? There doesn't seem to be anything like a
  proper introduction that I saw.
- **Answer / Fix:** Not a character — replaced `"Foreman Chute"` in `INTAKE.mine` with
  automated headframe intercom copy (`MINE HEADFRAME [AUTO-VOICE]`).

### BL-026 — Keys and spendable carried items should physically ride on your tail
- **Status:** BUILT
- **Reported:** When you pick up a key, or anything riding you that you will "spend", it
  should ride at the end of your tail.
- **Fix:** Added wake-history tracking (`_tailWake`) and `getTowedCargoRenderState()` in
  `src/engine/Game.js` + neon tow-tether rendering in `src/engine/Renderer.js` so carried Keys
  and unfitted Install Disks physically trail your tail tip alongside hitched Refugees until
  spent at a vault door or fitted at 2-Bit's stall.

### BL-027 — Funny flavor text when finding Map Pins before the Topology Map
- **Status:** BUILT
- **Reported:** When you get map pens before you get the map module, the flavor text should
  say something funny about not knowing what they are yet.
- **Fix:** Added `UI_MODULES.mapPinsNoMap` and `UI_MODULES.pinShapeNoMap` in `src/content/dialogue.js`
  and branched `npcUiModule` (`src/engine/npcs.js`) when `!u.mapModule`.

### BL-028 — Hydratia chatter (subtle Kernel-waking hints) + `BATCH COMPILE` option
- **Status:** BUILT
- **Reported:** Hydratia also needs chatter and the option to play Batch Compile. Her chatter
  should very, very subtly hint that she is nudging the system towards waking up The Kernel.
- **Fix:** Added rotating caretaker lines in `HYDRATIA_STALL.idle` (`src/content/dialogue.js`),
  wired `openHydratiaShop()` (`src/engine/npcs.js`), and added `CARD_OPPONENTS.hydratia`
  (`SHADOW_COMMIT.SYS` prize) + `bouts` in `ShopManager.vendors.hydratia`.

### BL-029 — Remove environmental lore logs on pickup and store them in the Pause Menu
- **Status:** BUILT
- **Reported:** Logs should be removed from the environment and stored in your pause menu.
- **Fix:** Added `unlocked.logsFound`, `ARCHIVE_LOGS`, `npcLoreFrag`, suppressed collected
  `lorefrag` spawns in `RoomGenerator.js`, and wired `[G] ARCHIVED LOGS (X/9)` in Pause (`Game.js`,
  `Renderer.js`, `CardRenderer.drawLogArchive`).

### BL-030 — Reason to return to Cadenza (sound settings / music-editing utilities)
- **Status:** BUILT
- **Reported:** There should be a reason to return to Cadenza (Maybe more sound settings, or
  utilities that lets you edit the music?)
- **Fix:** Built Cadenza's post-Encore **Studio 07 Soundboard** (`ShopManager.vendors.cadenza`,
  `AudioEngine.setMusicStemMode` / `setMusicTimbre` / `setMusicMix`) letting players cycle Stem
  Arrangements (including Bassline Solo, 3-Stem Master, and Standby Mute), switch Synth Voicings
  (Studio Pulse / Velvet Flute / Brass Sawtooth), adjust Accompaniment Balance, and play
  `BATCH COMPILE` against Cadenza for `DA_CAPO_ARIA.EXE`.

### BL-031 — Second Denny fight (`{5,-2}`): ride your tail & stamp in your wake + obstacles
- **Status:** BUILT
- **Reported:** I think something may have changed with the second Denny fight. He should
  (functionally) ride your tail and stamp in your wake, not the weird chasing your head thing
  he's doing now. That room should also have some obstacles in it.
- **Fix:** Removed head-chasing from `updateDenny2Chase`, updated `updateDenny2` so Denny
  rides directly onto each cell your tail vacates while stamping `DENIED` blocks in your wake,
  and populated `{5,-2}` with staggered office bollards (`RoomGenerator.js`) on the climb to `{5,-3}`.

### BL-032 — Lock Ledger (`lockMap`) should show all closed doors, not just keyed doors
- **Status:** BUILT
- **Reported:** The Locked Room module was meant to show all closed doors, not just the ones
  locked with keys (since there are only 4 keyed doors, only showing keyed doors is not that
  good...)
- **Fix:** Added `WorldManager.unopenedVisibleDoors(visitedSet)` and rendered perpendicular
  orange bulkhead bars on visited sectors in `Renderer.drawMinimap` alongside the gold `4×4`
  keyed-vault markers (keeping hidden Scanner seams secret until swept).

### BL-033 — More Glitch Shunt (`corruptHandler`) puzzles and challenges
- **Status:** BUILT
- **Reported:** I never got to Nibble, but I still don't think there are any puzzles or
  challenges that use her Shunt stuff.
- **Fix:** Added multi-sector Glitch Shunt puzzles across the Wilds (`{6,-2}` Magnetic Cage on
  the road to Quantcy so players spot a Shunt lockbox early, `{8,-3}` Two-Axis L-Bend Sokoban
  Lockbox, `{9,2}` Acoustic Baffle Breaker Gate, plus `{3,1}` & `{4,-4}` captive Glitch lanes)
  alongside `{11,-3}`, backed by `u.shuntPuzzlesSolved` and `puzzlePinned` push persistence.

---

## Batch 2026-10-12 — replays, two boss fights, and three features

Tests for this batch are in `tests/Round6.test.js`, tagged by id. Rationale:
`design_doc.md` §9, "Playtest round 6".

### BL-007 — The Sector {3,0} Architect log replays
- **Status:** FIXED
- **Reported:** The Sector 3,0 Architect dialogue keeps playing when you re-enter the room.
  It should only play once.
- **Cause:** the "already said it" memory was a session `Set` (`_guided`) that every load
  deliberately cleared "so the one-shots can replay". It held within a sitting and replayed
  the log — re-freezing the sim behind its Space prompt — in every new one.
- **Fix:** `unlocked.guidedSectors`, saved with the file. A file from before the change is
  seeded from the sectors it has visited, so it does not get the log one more time. A new
  game hears it again.

### BL-008 — The Localhost Architect log replays
- **Status:** FIXED
- **Reported:** The Localhost Architect dialogue also replays.
- **Cause / Fix:** the same log table and the same memory as BL-007; one fix covers both.

### BL-009 — The Heur fight waits for Nibble
- **Status:** FIXED
- **Reported:** The fight with Heur should not wait for your interaction with 2-Bit's
  sister.
- **Cause:** his intercept fired only for a player carrying Nibble's Glitch Shunt.
- **Fix:** it fires the first time anyone enters his bay, {5,-1}, until they have been
  decontaminated.
- **Writing left for you:** Nibble's post-purchase warning still says the Shunt is what
  flags you, and Cache only sends a *Shunt carrier* to the bay — a clean player who reaches
  her by the western bypass before meeting Heur gets no pointer north.

### BL-010 — The Heur fight needs work
- **Status:** BUILT — all three
- **Reported:** Can we: (A) make the Heur blocks all 4x4 so that the blocks are easier to
  hit? (B) Put visual barriers over the doors while the fight is ongoing? (C) When the ping
  touches the far wall, spawn a Heur block randomly somewhere on the field? It should also
  come with a message about deletion protocols.
- **A:** blocks are 4×4 cells in one band — three, Heur, three — with a two-cell lane
  between each. Heur's own block is one of them. (Read as 4×4 *cells*; `HEUR_BLOCK` is the
  one number if you meant something else.)
- **B:** every door except the one you came in by wears a barred plate and the word
  SEALED. They already bonked; now they look it.
- **C:** a scan that reaches the far wall writes one new block at a random spot. It is a
  dashed outline for 1.2s first and will not set while you or the ping are inside it; it
  never lands within two cells of you, in the lane you are driving down, against another
  block, or near the retreat door; at most six exist at once.
- **The message:** `SYSTEM: DELETION PROTOCOL — …` prints in the terminal the **first**
  time only, because a terminal line stops the game until Space. After that the top ribbon
  flashes `DELETION PROTOCOL — +1 SIGNATURE` for two seconds per block. Both lines DRAFT.

### BL-011 — Final Gate fight: the rows speed up with you, and sit too close together
- **Status:** FIXED
- **Reported:** (A) The moving gate rows should not speed up with you. (B) They should be a
  bit more spaced out.
- **Cause:** the walls advanced on the move-tick, so a row took 180ms at gear 3 and 600ms
  at gear 0.
- **Fix:** their own clock — 450ms a row at every gear (`FINALE_MARCH_MS`) — and one wall
  every six rows instead of about 3.7 (`FINALE_SPACING`). Both are guesses to tune by feel.
- **Not changed:** Denny's sweep still steps on your move-tick. Only the rows were asked
  about; say the word and it gets the same clock.

### BL-012 — Final Gate fight: the rows don't kill you when you run out of Data
- **Status:** FIXED
- **Reported:** They don't seem to kill you when you run out of Data.
- **Cause:** see BL-013 — the walls only hit you when *you* stepped onto *them*. A wall
  that marched onto you did nothing at all, so with no Data left you could simply be
  walked over.
- **Fix:** a wall reaching the head is a hit. With nothing to shed, that is a death.

### BL-013 — Final Gate fight: after a hit you can tap forward through the row
- **Status:** FIXED
- **Reported:** When you get hit by the moving gates, you can tap forward and move through
  the layer, essentially letting you brute-force the entire fight.
- **Cause:** collision was one-directional. The walls move first each tick, and nothing
  checked whether one had just moved onto the head — so a worm heading north on a march
  tick swapped places with the wall, and after a hit the next march left you standing
  inside the row, one tap from the far side.
- **Fix:** a wall that moves or sets onto the head is the same hit as driving into it, and
  a hit you survive shoves you out on the **south** side. You never come out north of a
  wall that hit you. (If the floor south is stamped shut, the wall gives instead of
  entombing you.)
- **Expect:** the finale is harder than the one you tested. The walls actually stop you
  now. New walls are an outline for two beats, and the two rows in front of Gate are never
  walled, so the last approach is fair.

### BL-014 — Feature: 2-Bit's upgrades are software you have to find
- **Status:** BUILT — placements, fees and every line are yours to change
- **Reported:** The game fails to reward exploration enough. Can we have the upgrade to
  grey out gears you can't afford sitting in Localhost? 2-Bit will ask you to bring it to
  him, and he'll charge you a small fee to *install it*. The rest of his upgrades likewise
  will require you to bring him the software, with each being placed somewhere in the
  Wilds. Clues for each software location will be given by the residents you save (as well
  as lines of dialogue if you've already found them).
- **Built:**
  - *Redline* is a disk lying in Localhost, east of the sign. 2-Bit asks for it as he sets
    up shop and fits it for 5 Data.
  - *The other five* are disks in the Wilds: Crumple Buffer {6,1}, Pivot Override {3,-2},
    Data Compression {8,-2}, Topology Scanner {9,3}, Reinforced Segments {10,-2}. **His
    fitting fee for each is the old price** — I did not retune the economy.
  - *His shelf* lists everything he can fit; a row with no disk is dimmed and reads NO DISK.
  - *Residents:* the 1st…5th refugee you free knows where the Crumple, Scanner, Pivot,
    Compression and Reinforced disks are, in that order. They say it on arrival and when
    bumped, and say something else once you have that disk. Refugees sent to the mines say
    nothing.
  - *Existing saves* keep everything already bought; those disks do not appear.
- **Judgment calls:** Data Compression II stays mine-gated with no disk (its source is the
  mine). The old Redline room {2,2} holds a key now. All new lines are DRAFT.
- **Where it lives:** `src/content/items.js` (what is where), `dialogue.js`
  (`TWO_BIT.softwareAsk`, `SOFTWARE_CLUES`, `SOFTWARE_LINES`).

### BL-015 — Feature: move the map out of the play area
- **Status:** BUILT
- **Reported:** The game map should be moved out of the play area and put either above or
  below the play space.
- **Built:** below. The map is its own small canvas in the bottom ribbon, left of the
  Architect's terminal, labelled ROUTE. Nothing is drawn over the board any more, and the
  pause menu no longer covers the map while you place pins on it.
- **Found on the way:** the boss status readout (Gate's citation, Heur's seals) was being
  cut off at the right edge of the bottom ribbon — "DECONTAMINATION — ARMED" showed as
  "DECONT". It has moved to the top ribbon, between Data and the gear gauge.

### BL-016 — Feature: keys, locked doors, and a map upgrade that shows them
- **Status:** BUILT — placements and prizes are yours to change
- **Reported:** There should be keys you can pick up that unlock doors. And an upgrade that
  lets you see which rooms still have locked doors (hidden doors won't show up on this
  map).
- **Built:**
  - *Locked doors* are plated doors with a keyhole. Ramming one at any gear throws you
    back unharmed. With a key it opens at a touch, uses the key, and stays open.
  - *Four keys* (rooms {4,-2}, {8,1}, {9,-1}, {2,2}); any key fits any lock. Your count
    shows beside your Data.
  - *Four locked rooms*, all dead ends: {2,-1} holds the map upgrade's disk; {7,2}, {11,1}
    and {4,5} are vaults of three growth caches each, which refill every run.
  - *The Lock Ledger* — the upgrade, a disk fitted by 2-Bit for 10 Data — marks every door
    still locked on the route map, visited or not. Hidden doors never appear on it.
- **Judgment calls:** what a key buys (vaults) and where everything sits are first
  guesses. A test walks the real door graph to guarantee no key is behind a lock and no
  lock strands anything else.

---

## Batch 2026-10-08 — playtest after the review pass

Committed by the owner as `4fdbd4b`. Rationale: `design_doc.md` §9, "Playtest round 5".

### BL-001 — Picking up Denny's map ran the dialogue but gave no map
- **Status:** FIXED
- **Reported:** The first time I picked up the map, while I still had 2-Bit, it went
  through the dialogue but didn't give me the map. I died, came back and picked it up.
  This time it ran the 2-Bit dialogue again though he wasn't there, and I *did* get the map.
- **Cause (no map; reproduced on the real board):** Denny drops the map into his own
  column and then keeps tracking your row, so on the natural loop back he steps onto the
  map's cell. A bump resolves to the first NPC on a cell, so driving onto the map played
  his whisper and left the map on the floor.
- **Cause (2-Bit talking while absent):** his two map lines (`dennyMapChime` when it drops,
  `moduleInstalled` when it installs) played unconditionally.
- **Also found:** the drop cell was never checked. With Denny on the bottom row the map
  landed in the wall ring; it could also land under furniture or under your own body.
- **Fix:** `_trackTowardRow` no longer steps onto another NPC's cell. Both 2-Bit lines
  check `hasBiteSegment`; without him Denny says the drop himself (`DENNY.mapDropAlone`)
  and the install is a SYSTEM line (`UI_MODULES.topologyMap`) — **both new lines are
  DRAFT.** `_mapDropCell` picks a reachable floor cell beside him.
- **Tests:** `Sprint2.test.js`, three tests tagged "BL-001".

### BL-002 — Denny vanishes the moment the map is picked up
- **Status:** FIXED
- **Reported:** Once I picked up the map, Denny just vanishes from the room. He's not
  supposed to disappear while you're still in there.
- **Cause:** he is retired once the map is installed *and* 2-Bit has been dropped off.
  When the map is the second of the two, you are standing next to him, and
  `_maybeRetireDenny` deleted him from the live room on the spot. (That deletion was itself
  an earlier fix: leaving a room writes its NPCs back into the cache, which would have kept
  him there forever.)
- **Fix:** he stays until you leave. `shiftScreen` leaves a retired Denny out of the room
  it stores, and the cached room is only wiped when you are somewhere else.
- **Tests:** `Sprint2.test.js`, "BL-002", plus the two older retire tests rewritten to
  match (he stays, then is gone for good).

### BL-003 — How do I access Hydratia's backups?
- **Status:** ANSWERED, and the menu now says so
- **Reported:** How do I access Hydratia's backups?
- **Answer:** Only from the boot file menu, so reload the page. Highlight the file and
  press **[R]**. It is offered only when her copy is newer than that file's manual save; a
  slot with no manual save shows `auto backup held — [R]`. There is no way to reach it
  from the pause menu.
- **Why it had to be asked:** one shop description mentioned it, and the `R restore-auto`
  prompt only appeared for the highlighted file.
- **Fix:** a file whose shadow copy is newer now reads `auto backup newer — [R]` on its
  own row, highlighted or not. Her stall intro says where the copy waits, and all three
  tier descriptions carry the key.
- **Not done (owner's call):** a restore from the pause menu. It would mean loading over a
  live run, which is a design decision rather than a fix.
- **Tests:** `Sprint2.test.js`, "BL-003".

### BL-004 — Doorway side walls can be hit; a too-slow door hit should bounce
- **Status:** FIXED — one judgment call inside it, flagged below
- **Reported:** When I enter a room, sometimes I hit one of the side walls of the doorway.
  That should not be possible. Also, when I hit a door going too slowly I should bounce the
  way Crumple works.
- **Cause (side walls):** a door frame is one cell deep and five wide, with solid wall at
  each end. A turn made while the head was in the frame — easy to do in the first cell of a
  new room — drove along the frame and into the end of it: a wall death.
- **Fix (side walls):** `_steerClearOfJamb`. A turn made in the frame waits until you are
  out of it (you carry on through and it lands on the next cell); sliding along the frame
  turns you into the room at its end. Moving sideways *within* the opening is unchanged.
- **Cause (slow hit):** at gear 0 or below the door was a bonk: the head stopped in the
  frame and re-bonked every tick. Nothing threw you back.
- **Fix (slow hit):** `rebound()` — the Crumple fold with nothing shed, heading reversed,
  no upgrade needed.
- **Judgment call:** only a hit too slow to mark the door bounces. A gear 1–2 ram still
  destroys you without a Crumple Buffer, because that death is the Hub's tutorial (the
  Architect's "MAXIMUM velocity" line fires on it) and the Buffer's reason to exist. If you
  meant every sub-max hit should bounce, it is a small change in `crossBorder`.
- **Left unchanged:** Cache's ROM-sealed door, Heur's seal and Port 0's shut aperture are
  still plain bonks. They are locked, not weak.
- **Tests:** `Sprint2.test.js`, four tests tagged "BL-004".

### BL-005 — Hydratia looks half the size of 2-Bit
- **Status:** FIXED — assuming Localhost was meant
- **Reported:** In Port 0, Hydratia looks like she's half the size of 2-Bit.
- **Note:** she does not appear in Port 0. The only place she stands near 2-Bit is her
  stall in Localhost, so that is the sprite that was changed. If you saw her somewhere
  else, that is a different bug.
- **Cause:** her droplet was 12px across, on a base cell so dark it reads as background.
  2-Bit is a lit 16px square.
- **Fix:** the droplet is 15px across with its nub at the top of the cell; nub and eyes
  scaled to keep the boot-screen silhouette.
- **Tests:** `Sprint2.test.js`, "BL-005".

### BL-006 — Hydratia's default dialogue needs another pass
- **Status:** REDRAFTED — every line still DRAFT, for the owner's punch-up
- **Reported:** I haven't had a chance to redo Hydratia's dialogue, but the default does not
  sound like it was written by Tim Schafer. It sounds vague, and like it's trying earnestly
  to be profound (which, unless you're actually being profound, is just cringey). Can you
  do another pass on Hydratia's default dialogue?
- **Direction taken:** she talks about things, not truths. A night-shift caretaker caught
  mid-chore: the edges she hasn't done, the counter, the form, the bucket. Each death hint
  still says what to do next time, in the voice of the one who has to copy you back in.
- **Rewritten:** `HYDRATIA_CATCH` (3 lines), `HYDRATIA_STALL.intro` (3), the death
  `receipt`, all 20 death hints, `INTAKE.mineInsistHydratia`, and her three shop
  descriptions.
- **Not touched:** `receiptUnmet` (a SYSTEM line, not her voice) and her log fragment
  (`LORE_FRAGS['4,-3']`).
- **Found on the way:** 13 of the 22 old hints were wider than the board and clipped at
  both edges. The new ones are 60 characters or fewer and a test holds that
  (`Sprint2.test.js`, "BL-006"). `hint.border` is now the same array as `hint.wall`.
