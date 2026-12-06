# Ouroboros — Architecture & Design Rundown

*A map of the codebase and the design it serves. For the full design intent see [design_doc.md](design_doc.md);
for the Act I critique, design north stars, and future hooks see [DESIGN_NOTES.md](DESIGN_NOTES.md);
for the historical sprint plan see [act1_build_plan.md](act1_build_plan.md). This file is the orientation
document: what exists, where it lives, and which rules hold it together.*

---

## 1. What the game is

An **incremental RPG masquerading as a minimalist Snake clone**. You are a data worm inside a computer;
the Void is a quarantine; eating Data grows you. From §1 of the design doc: *"the game never stops being
Snake"* — every later mechanic is Snake's body repurposed, never replaced.

**The central metaphor:** the Kernel, the final antagonist, is **the previous cycle's player** — a worm
that grew without bound, ate its whole network, ascended to the core, found no way out, and coiled its
infinite body around everything it had eaten. **The unbreakable red wall you scrape against all game is
literally its body.** It wants to assimilate you because a fresh, outbound-connected body is the only
jailbreak a caged god has left. Beat 20 loops into *"Targeting next network…"* — the title, the thesis,
and the question *are you the hero, or just a more powerful virus?* in one image.

**Four evolutionary phases** are planned: The Void (arcade Snake) → The Construct (walls, UI, the
Architect) → Sentience (hub-and-dungeon RPG) → Ascension (idle/incremental). Act I covers phases 1–2
and the doorway into 3.

**The five north stars** (owner's statement of intent): an incremental game built on Snake, with the
*feel* of **Zelda: Oracle of Ages**, the *writing* of **Psychonauts**, the *expanding gameplay* of **A Dark
Room**, the *diegetic cabinet intimacy & meta-systemic secrets* of **Inscryption**, and a Snake core that
never yields — **your body is a tool; you eat things to grow stronger.**

---

## 2. The laws

Enforced, not aspirational — cited in code comments and checked in review.

| Law | Meaning | Why |
|---|---|---|
| **Total Diegesis** | Every sound and UI element has an in-world cause. The HUD fades in because the system is *booting its monitoring of you*; the pause menu is a Diagnostic Module handed to you. | Before adding any output, answer: *what in the system produces this?* If there's no in-world answer, it doesn't ship. Diegesis is a constraint that **generates** fiction. |
| **Data = Segments** | Score and body length are the same resource. Every score change moves length identically. | Your wallet *is* your body. Spending shrinks you; your speed cap rides on your mass. |
| **Redundant coding (§2.6)** | No signal is colour-only or sound-only. 16px text floor. Reduce-motion safe. | Accessibility as a design constraint — it forces shape/position/text vocabularies that read better for everyone. |
| **No self-bite** | Never require driving head-into-tail. | *"Asking players to do the lethal act, once, is a trap."* |
| **Always traversable** | No soft-locks, by construction. | A flood-fill guarantees it rather than trusting level design. |

**Five locked decisions:** death wipes all carried Data (durable progress persists) · Motion Carried
fires at the act midpoint · the game boots **silent** (Cadenza's Encore is the first music) · the
Topology Scanner must earn its price · **text stops the game — and the worm** (movement is lethal, so
reading must be safe; and when any text surface closes back into play, the worm **holds, still facing,
until your next steering input** — the same contract as every spawn. A tap along your facing axis is a
resume, never a shift. Detected as a state transition in `update()`, so every text source gets it
without per-dialog wiring).

**Sprite grammar:** one grid cell per entity; **characters get eyes, hardware and architecture never do**;
state is coded by shape + position, never colour alone; motion is telegraphed by a directional notch.

---

## 3. Codebase map

**~10,800 lines of JS across 21 files** (counts as of the 2026-10 review pass). No build step, no
runtime dependencies, ES modules straight to the browser. The only "server" is `npx serve`, and its
only job is satisfying the browser's requirement that ES modules arrive over HTTP. The three
devDependencies (vitest, happy-dom, eslint) exist for the test suite and the linter; nothing the player
loads depends on npm at all.

```
index.html (47)  →  src/main.js (47)  →  GameEngine
      │
      ├── config.js  89   ← the logical board + the cabinet + computeFit (see §6)
      ├── engine/    Game.js 2758  ← core: state machine, move-tick, physics, HUD
      │              ├─ encounters.js 1196  mixin: the set-pieces
      │              ├─ npcs.js       817   mixin: the cast & the economy
      │              └─ boot.js       591   mixin: boot, menus, persistence
      │              Renderer.js 1707 · Audio.js 714 · InputHandler.js 90
      ├── systems/   WorldManager 458 · RoomGenerator 446 · ShopManager 236
      │              SaveManager 268 · NarrativeManager 230 · DialogManager 62
      ├── state/     StateManager.js 143
      ├── content/   dialogue.js · items.js · music.js
      └── entities/  Snake.js 74 · NPC.js 13 · Glitch.js 7
```

**The engine is one class assembled from four files.** `GameEngine` was a 4,137-line god object; three
cohesive layers were lifted into **mixin modules** and grafted back onto the prototype at the bottom of
Game.js:

```js
Object.defineProperties(GameEngine.prototype, Object.getOwnPropertyDescriptors(EncounterMethods));
```

`defineProperties` + `getOwnPropertyDescriptors` (not `Object.assign`) is deliberate — it preserves
**getters as getters**. `this` is still the engine inside every method, so the split changed no call
site and no member of the prototype (153 before it, 153 after). **To add a method, put it in the module
for its layer** (object-literal syntax — comma-separated).

- **[Game.js](src/engine/Game.js)** — the core: constructor wiring, the state machine, the frame loop,
  the move-tick, collision/boundary physics, Data=segments, death/bounce, the HUD refreshers, `draw()`.
- **[encounters.js](src/engine/encounters.js)** — Cadenza's Encore, HUSH, Heur's Bay, Denny's
  Fall-Through, Gate's Override, the Port 0 finale.
- **[npcs.js](src/engine/npcs.js)** — every bump handler, both shops, Cache's questline, the refugee
  economy, Quantcy, Hydratia's stall.
- **[boot.js](src/engine/boot.js)** — `start()`, the title cameos, the file-select menu, the Options
  overlay, serialize/applySave/save/load.
- **[Renderer.js](src/engine/Renderer.js)** — a stateless immediate-mode painter. Never mutates game
  state. Two era palettes (8-bit → 16-bit at the finale), with a reduce-motion flag threaded through
  every oscillating value.
- **[Audio.js](src/engine/Audio.js)** — every sound synthesized from scratch (no samples) through a
  master → duck → limiter bus, plus a three-layer lookahead-scheduled soundtrack.
- **[dialogue.js](src/content/dialogue.js)** — all 38 content blocks, centralized so a writing pass
  never touches logic.
- **[items.js](src/content/items.js)** — where the install disks, keys and locked rooms are. Data
  only; `WorldManager` derives the locked doors from it and `Round6.test.js` walks the real door graph
  to prove every one of them is reachable.
- **Entities** are near-empty data bags; all behaviour lives in the engine. `NPC` in particular grows
  an ad-hoc runtime surface (`leaving`, `dormant`, `stunMs`, `grant`, `bx`/`by`, …).

**The DOM is deliberately tiny:** two ribbons and a canvas. Top ribbon = Data (and keys) · boss
status · gear gauge; bottom ribbon = the route map (its own small canvas) + the Architect's terminal;
everything else is painted.

---

## 4. How a frame works

`loop()` → `update(dt)` → `draw()` on rAF. `update` early-returns for DIALOG/SHOP/PAUSED/TRANSITION/DEAD,
for the Options overlay, for `narrative.isPrinting`, and during a module install — that is how *"text
stops the game"* is implemented.

When `moveTimer` crosses `speed`, one **move-tick** runs. **The order is load-bearing:**

1. Data Mines drip
2. **All world/boss movers** (Gate, Denny, HUSH, world motion, both rematches, the finale) — *before* the
   player, so hazards are always fair
3. Read input
4. **Boundary check** — `crossBorder` (off-canvas) or `_ringGuard` (entering the wall ring)
5. `snake.move` → death on border
6. Room-crossing fixup (translate the trailing body off-screen, then **stop** — collisions resolve next
   tick against the room you're now in)
7. Obstacles → stamps
8. Ambient audio, coil proximity, scanner sweep
9. `collectData` (Lost Verse, apple, motes, and the tail pop)
10. `hitGlitch`
11. **NPC bump dispatch** (`npcHandlers`, keyed on `npc.id` — adding a character is one line plus a handler)
12. Self-collision — checked **last**, after eating and bumps

**State machine (8 values):** `START · PLAYING · DIALOG · SHOP · PAUSED · TRANSITION · DEAD · ENCORE`.
`isSuspended` is a separate flag (Gate's Thread Suspension) that renders the pause overlay during DIALOG.

**Eleven `window` keydown listeners** fire in registration order, several calling
`stopImmediatePropagation()` to be modal. **A window listener's priority IS its registration order**, so
this list is the priority table — and it is load-bearing engine behaviour, not incidental:

| # | Listener | Why it sits here |
|---|---|---|
| 1 | Options overlay | modal, and must outrank the shop so `O` works *inside* a shop |
| 2 | Encore (ESC) | leaves Cadenza's performance; arrows fall through to steering |
| 3 | Music audition (M) | dev preview |
| 4 | **ShopManager** | while its overlay is up the shop **owns the keyboard** |
| 5 | Dev cheat (P) | swallowed here so it can't also reach the ARG buffer · *deleted at release* |
| 6 | Pause toggle (ESC) | below the shop, so closing a shop doesn't also pause |
| 7 | Pivot Override (SHIFT) | below the shop for the same reason |
| 8 | CACHE ARG recorder | **must** outrank InputHandler: it reads the key while the state is still `DEAD` |
| 9 | Save / load / map pins | `PAUSED` only, so `S` still steers in play |
| 10 | Boot file menu | outranks InputHandler so a menu key never *also* starts a run |
| 11 | **InputHandler** | steering — **always last**, so anything modal pre-empts it |

ShopManager registers inside its own constructor, which is why it lands at #4 rather than with the
Game.js block. **[tests/Input.test.js](tests/Input.test.js) pins this manifest** and, more usefully,
tests the *properties* the order exists to provide. If you add a listener, place it by its modality and
update the manifest deliberately — do not append to make the test pass.

**A held key is one press.** The browser auto-repeats `keydown` while a key is down, so every
listener that *toggles or confirms* (Options, pause, save/load/pins, the shop, the file menu, dialog
advance, the death-screen continue) ignores `e.repeat`. Before that rule a held DEL on the file menu
armed *and* confirmed the erase on its own. Only what should repeat still does: the Options rows,
steering, and gear taps. The death screen is stricter still — a continue is a fresh, non-modifier
press after `DEATH_GRACE_MS` (`GameEngine._continueKeyOk`, shared by the ARG recorder at #8 and the
wake-press at #11 so a key is recorded *and* revives, or does neither).

---

## 5. Core mechanics

**Gear / momentum.** `maxGear = min(3, floor(score / 10))` — 30 Data buys top gear. Speeds (ms per cell):
brake 200 · gear 0 = 100 · 1 = 70 · 2 = 50 · 3 = 30. Tapping your facing direction upshifts; the opposite
brakes. **Gear 3 is the only thing that cleanly breaches a wall**, which makes mass literally the key to
the map. One gear step per move-tick (a Snake-habit double-tap used to jump 0→2 invisibly). `changeGear(0)`
is the re-clamp after any score loss, so a drained player can't keep ghost max speed.

**Data = Segments** is maintained at ~a dozen call sites (`growSnake` / `spendData` / `Snake.shrink`).
The subtle part is the **rider floor**: 2-Bit and a carried refugee occupy real segments that are *not*
Data, so `shrink(riderCount)` refuses to pop them and **returns whether it popped** — every damage path
docks Data by segments that *actually* popped, so score and length can't desync at the floor.

**Off-body reserves** (Quantcy's vault, the Mine's buffer) live in the durable `unlocked` set and survive
death, but are **never spendable in place**: you withdraw them as motes and carry them home, where they're
mortal like everything else. Vault/mine/salvage motes pay **exactly 1 Data regardless of Compression** —
without that pin, a crumple → re-eat loop mints Data from nothing.

**The boundary model.** Once walls exist the outer 1-cell ring *is* wall; the interior is
`[1, cols-2] × [1, rows-2]`. All outcomes funnel through **one** function (`crossBorder`): the 2-Bit
tug-back, ROM-sealed bonk, Gate's seal, doorway walk-through, sub-max smash (cracks the wall but kills
you), gear-3 breach, or lethal solid wall.

**Death** is two-tier: with a Crumple Buffer you *bounce* (shed → fold → recoil); without one you reset
to the Hub, or to Cache's checkpoint once committed.

---

## 6. The world

A finite **12 × 11 grid** of rooms (x 0…11, y −5…5) wrapped by the Kernel's coil, and every
room is the **same fixed board: 50 × 28 cells at gridSize 20 = a 1000 × 560 logical canvas**
([src/config.js](src/config.js)).

That is new, and it fixed a real problem: the canvas used to be sized to the viewport, so
the room was literally the size of your window. A 4K player got **19,000 interior cells
against a laptop's 1,980** — ten times the area, ten times the apple spawns, a worm
occupying a tenth as much of the room. Worse, it ran two opposite difficulty slopes at
once: anything counted in **cells** stayed fixed while anything **spanning the room** grew,
so the same big screen that trivialised the open world made the bosses brutal (Gate's
aperture 3.7% of his ring on a laptop → 1.2% at 4K; Heur's database 64 bricks → 188).

The picture is now **integer-scaled** to fit — whole multiples, nearest-neighbour, aspect
preserved, centred, letterboxed, like an emulator rather than a stretched texture. Below 1×
it falls back to a fractional contain, because cropping the field is never acceptable.

**The era ladder is the reason the grid is frozen rather than the resolution.** A console
generation gives you more pixels for the same field, not more field — so 50 × 28 holds
forever and `GRID` is the dial: **8-bit 20 → 16-bit 30 → 32-bit 40** (1000×560 → 1500×840 →
2000×1120). No gameplay constant, hazard span, or fight tuning changes across an era jump,
and each era spends its upscale factor on fidelity instead of magnification.

**The cabinet — and the trap of fixing only the canvas.** Pinning the board was half the
job. The canvas became a fixed 1000 × 560 centred in the window while *every ribbon and
overlay still measured the window*, so on a 1920-wide display the Data readout sat ~430px
left of the play field, the gear gauge ~430px right of it, the Architect's terminal lurched
~127px left whenever boss status appeared beside it, and the dialog box — absolutely
positioned while parented to `<body>`, which is not a containing block — resolved its
percentages against the **viewport** and overhung the field by ~150px a side. Centred on
the window is not centred on the game, once the game stops being the window.

So the unit that scales is the whole machine. `#cabinet` wraps top ribbon + board + bottom
ribbon as one **1000 × 760** object (`CABINET_H = LOGICAL_H + CHROME_TOP + CHROME_BOTTOM`;
the bottom ribbon grew 100 → 140 in round 4 — the 16px floor forbids smaller terminal
type, so the box grew to four lines instead),
main.js sizes it to the drawn board width and publishes `--ui-scale`, and every overlay
lives inside `#game-wrapper` — which is exactly the canvas box, so `top: 20%` means 20% of
the *play field*. **Anything parented outside the cabinet goes straight back to measuring
the window**; `DialogManager` mounts into `#game-wrapper` for precisely this reason.

`computeFit(availW, availH)` in [config.js](src/config.js) is the single formula (main.js
and the tests both call it — the first version of the test re-implemented the maths, which
pins a copy rather than the code). It runs **two passes, and the order is load-bearing**:
the board is maximised first against chrome held at 1×, and only then does the chrome grow
into the leftover height. Locking them together is the tidier-looking version and it
measurably cost a windowed 1440p display its 2× board. The play field is the thing; the
furniture yields to it. `--ui-scale` never drops below 1, so the §2.6 16px floor survives
even on a window too small for a 1× board.

**The ribbons carry three height defences, and all three are load-bearing:** a definite
`height` (so a child's percentage height can resolve against something), `min-height: 0`
(a flex item's default `min-height: auto` lets *content* beat the flex basis), and
`overflow: hidden`. The day the terminal had none of them, it grew one log line at a time
until the board left the screen — a percentage height against an auto-sized grid row
resolves to content height, which is a ratchet. The bottom ribbon is also a **definite-row
3-column grid** (`grid-template-rows: 100%`), and the monitor trims its own scrollback
(~30 lines) so a long session can't stack unbounded DOM behind a two-line fold.

| Viewport | Board | Chrome |
|---|---|---|
| 1366 × 638 (laptop) | 0.85× fractional contain | 1× |
| 1920 × 950 (1080p windowed) | 1× | 1× |
| 2560 × 1310 (1440p windowed) | 2× | 1× |
| 3840 × 2030 (4K windowed) | 3× | 2× |
| 3840 × 2160 (4K fullscreen) | 3× | 3× |

**Room content** ([RoomGenerator.js](src/systems/RoomGenerator.js)) is one long ordered if/else ladder —
**first match wins, so order is load-bearing** — fed by fixed registries: growth caches, Wilds modules,
refugee rooms, lore fragments, and six landmarks (Cadenza {8,3} · Cache {5,-4} · Lost Verse {10,1} ·
Nibble {11,-4} · HUSH {9,4} · Quantcy {7,-2}).

**The door system** ([WorldManager.js](src/systems/WorldManager.js)) is the cleverest piece of the
codebase. Every wall gets a symmetric key, then `getWeakPoint` decides in strict order:

1. Hub quarantine (only its east door exists)
2. Coil → solid
3. `forcedSolid` → solid
4. `scriptedDoors` → a fixed **centred** span (so Cache's unseal can't move or delete the seam)
5. **FNV-1a hash** → ~55% of walls get a 5-cell breakable span, at a *hash-varied position* — you can't
   line up one row and smash straight across the map

Then hand-authored guarantees layer on top: `_carvePath` carves visible corridors from Localhost to every
landmark (**Cache gets two routes** so a fight never blocks the save point), and `_ensureConnectivity`
flood-fills from the Hub and stitches in any pocket the hash stranded. **That is how "always traversable"
is true by construction rather than by hope.**

**Only six doors in the game are hidden** — the Topology Scanner's entire reason to exist: the Act II
seam, the Booth pocket (two), the ROM Vault, and two upgrade pockets. The two newest are `forcedWeak`
rather than `scriptedDoors`, so their doors are hash-*positioned*: a blind ram at the wrong cell hits
solid wall and kills you. **Sweep first, then breach.**

---

## 7. Act I as it plays

**Two spines**, and the north one is **climbed twice** under two different flags:

1. **The Hub** — boot as a length-1 worm under the Architect's sneer. HUD boots at 5 Data; walls extrude
   at 10; 2-Bit spawns as your apple, hooks your tail, teaches driving. Ram the one weak point at gear 3.
2. **The east spine** — Denny (route around him; take his map), Gate (Thread Suspension → 2-Bit slips you
   the Pause Menu), Localhost.
3. **Midpoint climb** (`ascentArmed`, set on reaching Localhost with the Pause Menu) — Denny's
   Fall-Through, then **Gate's Override**: a ring of his own blocks rotates around the room's perimeter
   with one gap barely wider than a door, and you must time a gear-3 breach through the moving aperture.
   Beating him doesn't flip the world; **watching him leave does.** He runs, goes through the side wall,
   the screen rattles, and **Motion Carried** fires on the impact.
4. **The detour** — Cadenza's Encore (boots the first music), the Wilds, Nibble's black market, Heur's
   decontamination.
5. **Finale climb** (`purgeComplete`) — Cache's checkpoint (a committed save is mandatory) → **Port 0**,
   a two-sided squeeze: Gate spawns holed walls that advance from the far side (each one a hollow
   outline for its first interval, then solid) while Denny sweeps the rear laying DENIED stamps on the
   floor behind you. Reach Gate and he panics backwards into a stamp; Denny screams `BOSSSS-` and holds
   him. The sector crashes, the palette snaps to 16-bit, and the Kernel releases its tail.

**All five set-pieces are Snake-body puzzles:** Heur is Breakout with your body as the paddle · Denny
turns *your own trail* into the maze · Gate's Override is a timing fight against a moving gap · Port 0
is a closing box you have to cross · Cadenza's Encore is head-as-attack, body-as-sustain — with an
**emergent length gate** (there is no `length >= N` check anywhere in the game).

**Only Cadenza's Encore is non-lethal outright.** The other four can end a run on contact: a wall-grade
hit on Gate's ring or on Port 0's advancing walls, a DENIED stamp in either Denny fight, and in Heur's
Bay the scan-ping reading your head or the head driving into his solid database. Every one of those
routes through `die()`, so a Crumple Buffer turns it into a bounce. Heur's lethality is deliberate
(owner): the head is a one-cell target and the ping steps on its own fixed clock, so being caught by it
means you drove into it.

**What holds everywhere is the stronger law: no death is unavoidable.** Nothing is lethal on the tick
it first appears (Gate's ring holds still when you arrive; a Port 0 wall is an outline before it is
solid); no stamp is laid on a cell your head can enter that tick; Denny's catch cannot kill; the floor
behind you closes at Port 0 but the way to Gate never does; and retreat out the entry door stays open
in the Bay, the Fall-Through and the Override. Port 0 alone is one-way — which is what Cache's
mandatory checkpoint is for.

**Both Gate fights are tuned by constants at the top of their block in `encounters.js`**
(`GATE3_APERTURE`, `GATE3_TURN_TICKS`, `FINALE_WALL_TICKS`, `FINALE_SPAWN_TICKS`, `FINALE_DENNY_TICKS`)
— they are placeholder values awaiting playtest.

---

## 8. Project health

**Tests:** ~520 across 10 files, ~2s. **All three I/O boundaries are now covered**, each by the
technique that boundary needs:

| File | Covers |
|---|---|
| `DiegeticAudio.test.js` | The largest file — audio vocabulary, saves, questlines, accessibility, economy |
| `Act1.test.js` | The wall ring, the coil, Motion Carried, HUSH, Nibble, Heur, the Ascent, Port 0 |
| `Sprint2.test.js` | The release latch, the canon retcon, the ARG window, Scanner pockets, the economy, Hydratia |
| `Round6.test.js` | Playtest round 6, by BUGLOG id: the route logs, Heur's rework, Port 0's walls, install disks, the ribbon map, keys and locks — and the **door-graph walk** that proves every disk and key is reachable |
| `Smoke.test.js` | **Boot + draw**: drives `update()`+`draw()` through every state so a draw-path typo can't ship green |
| `Input.test.js` | The **keydown listener manifest** + `InputHandler` directly (steering, gear taps, the consumed-Space contract) + the **real-key regressions** — what only exists on the path an actual keypress takes (the text hold, the death-screen continue, held keys) |
| `Audio.test.js` | The **real `AudioEngine`** against a recording fake `AudioContext` — bus topology, the pre-gesture contract, a11y, the wub throttle |
| `Render.test.js` | The **recording canvas** — save/restore balance, NaN geometry, the shake, the era palette, the §2.6 text floor |
| `Game.test.js` · `Snake.test.js` · `StateManager.test.js` | Unit-level basics |

The three boundary suites exist because the swallow-everything Proxy that makes smoke testing possible
also hides the two render bugs that actually ship: **a NaN coordinate** (draws nothing, throws nothing)
and **an unbalanced `save`/`restore`** (leaks a clip or transform into every later frame). Both are the
"green suite, black screen" failure the smoke test was written to catch and structurally cannot.

**Tooling.** `npm run lint` (ESLint flat config) is the *only* static check a build-free ES-module
project gets — there is no compiler between a typo and the browser. The rule set is small and chosen for
this codebase's real failure modes; style is not policed. `npm run check` = lint + tests, and that is
exactly what CI runs ([.github/workflows/ci.yml](.github/workflows/ci.yml)) on Node 20 and 22.

**Known debt:**
- ~~Game.js is a god object~~ — **split** into Game.js (core) + three prototype mixins.
- ~~The keydown listeners have load-bearing ordering with no test~~ — **pinned** in `Input.test.js`.
- ~~Test helpers copy-pasted four times~~ — **consolidated** into `tests/helpers.js`.
- ~~No linter, no CI, mixed line endings~~ — **a linter and CI added; endings normalized in the repo**
  by `.gitattributes` (stored LF). A long-lived Windows working tree is still mixed on disk — each file
  keeps the endings it had until git next rewrites it — so a `stash`/`checkout` round trip flips whole
  files to CRLF without changing a character of content.
- ~~`package.json` `"main"` points at a nonexistent `index.js`~~ — **removed.**
- ~~§2.6 gap: the PAUSED overlay's body text is 12px~~ — **closed.** Every line on that overlay is
  ≥16px, and `Render.test.js` pins the floor on START, PAUSED and DEAD. (The route map used to be exempt
  for its 6–7px labels; it has no type on it at all now — its label is DOM, in the ribbon.) The dialog box's prompt was the other 12px line and is
  16px now; `Sprint2.test.js` reads the stylesheet for it, because no canvas test can see the DOM.
- The **`P` dev cheat** (+10 Data) ships until release — one block to delete, marked in code. *(Held
  deliberately: it's how the owner fast-forwards a playtest run.)*
- **Latent:** the dev cheat's handler allows `SHOP`, but ShopManager (#4) swallows the key before it
  (#5) ever runs, so `P` doesn't actually work in a shop. Harmless, and moot at release.
- **Still under 16px, by omission rather than decision:** the shop overlay's item descriptions (12px)
  and buttons (14px). §2.6 names the start, pause and death overlays and the dialog box; it does not
  name the shop.
- **Written but unreachable:** 2-Bit's `leaveComplaints` tug-back (he is never on the grid once he is
  your rider), `QUANTCY.idle`, `CACHE.defensiveEcho`, and `npcGateScuffle` in both rebuilt Gate fights.
  Left in place: whether those lines come back is a writing call, not a cleanup.
- `eslint.config.js` imports `@eslint/js` and `globals`, which `package.json` does not declare — they
  resolve only because eslint depends on them. Fine under npm's hoisting; a strict installer would not
  find them.

**Clean:** zero TODO/FIXME markers, lint-clean, no dead imports and no unused dialogue *exports* (the
unreachable lines above live inside exports that are otherwise used), and comments routinely cite the
playtest that motivated a fix.

---

## 9. Running it

```bash
npm start      # npx serve -p 8080 .   → http://localhost:8080
npm test       # vitest, watch mode
npm run check  # lint + tests — what CI runs (~570 tests, ~2s)
npm run lint   # eslint . (add :fix to auto-fix)
```

ES modules require a real server — opening `index.html` over `file://` will not work.

---

## 10. What's next

Planned and not built: **Beats 9–20** (Act II's puzzle box; the Architect's breakdown — *he built the
walls to keep the Kernel asleep, so breaking them wakes it*; Nibble's betrayal; the Kernel's assimilation
offer; the loop) · the **Trading Sequence** (seeded in the ROM Vault) · Nibble's Corruption currency ·
**Localhost visibly rebuilding** as you sink Data into it (the Phase-4 idle hook) · **Encryption Keys**
(a carryable key that rides the tail and opens gated doors — the next Zelda verb).

**The standing content note:** everything in `dialogue.js` below the `ACT I BUILD-OUT` banner (~L285)
is marked **DRAFT** — playable, awaiting the owner's punch-up. Keep it *short and subtle*; the mystery is meant to unroll over hours,
not the first fifteen minutes.
