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
