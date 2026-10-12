# Ouroboros — Bug Log

Bugs, questions and requests from playtests, logged **before** work starts on them and
updated as they are resolved. Newest batch first.

- **Status:** `OPEN` (logged, not started) · `FIXED` (fixed, with a regression test) ·
  `ANSWERED` (a question, not a defect) · `REDRAFTED` (writing, awaiting the owner's
  punch-up) · `NEEDS DECISION` (blocked on an owner call).
- **Reported** is the owner's wording, lightly tidied. **Cause** and **Fix** are filled in
  when the entry is worked.
- Design rationale that outlives the bug belongs in `design_doc.md` §9; this file is the
  ledger.

---

## Batch 2026-10-08 — playtest after the review pass

Nothing in this batch is committed yet. Rationale: `design_doc.md` §9, "Playtest round 5".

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
