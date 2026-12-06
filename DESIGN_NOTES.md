# Ouroboros — Design North Stars & Act I Improvement Notes

*Durable design ledger capturing the Act I critique across our core creative north stars, outside game touchstones, and future feature seeds (including the Wasteland Card Game).*

---

## 1. The Five North Stars

1. **Uncompromising Snake Core** — The game never stops being Snake. Your body *is* your wallet, your health bar, your breach key, your instrument sustain, and your passenger train.
2. ***A Dark Room*** — Shifting horizons (void → room → village → network) and **seductive complicity**, where exploitative choices tempt you because they solve your immediate friction faster than kindness does.
3. ***Psychonauts* (Tim Schafer)** — Mundane workplace bureaucracy applied to existential catastrophe; hyper-specific petty grievances instead of vague "lore mystery"; **environments shaped like the neuroses of the characters who inhabit them**.
4. ***Zelda: Oracle of Ages* (Hidemaro Fujibayashi)** — Overworld as a dense mechanical puzzle box; items grant *verbs* that recontextualize spaces you already passed; locked doors fold the map with shortcuts rather than gating generic loot.
5. ***Inscryption* (Daniel Mullins)** — **Contested diegetic cabinet intimacy**. `#cabinet` is a physical machine you and the Architect both have your hands inside; secrets live in the seams of boot/death/UI state; tactile systemic sub-games (cards, contraband, rule-bending) reward curiosity in the wastes.

---

## 2. Act I Critique & Improvement Backlog

Act I's opening 15 minutes (`{0,0}` → HUD at 5 → Walls at 10 → 2-Bit as apple → Gearbox install → Breach → Gate arrest → Localhost `[5,0]`) already hits *A Dark Room* magic. The main friction sits in the **mid-act sprawl across the 132-room (`12 × 11`) Wilds** between reaching `[5,0]` and committing at Cold Storage `{5,-4}`.

### A. *A Dark Room* Lens — Shifting Gravity & Moral Bite

1. **Relocate mid-act respawns from `{0,0}` to Localhost `[5,0]`**
   - **Problem:** Until the finale checkpoint (`checkpointOpen` at `{5,-4}`), every real death drops you back in `{0,0}` at 0 Data. Once your shops, Hydratia, and the Data Mines all live in `[5,0]`, dying in the deep east forces a repetitive 5-room commute (`0,0 → 5,0`) before your run actually starts.
   - **Direction:** Once Localhost is established (`biteDroppedOff` or first citizen settled — `127.0.0.1` *is* loopback), relocate standard respawns to `[5,0]` (and mirror/move Cache's Stage-2 spare-byte pile once her Hub questline finishes at `cacheStage === 3`, while keeping `{0,0}` reachable or preserving Cache's Hub ARG latch cleanly).
2. **Make the Data Mines seductively strong — and visibly/audibly alive in Localhost**
   - **Problem:** 1 miner currently yields `0.01 Data/move-tick` (**1 Data per 100 grid steps**, capped at 20) while costing you that refugee's install-disk clue (`BL-014`). Freeing refugees is strictly stronger early on (disk clues + Quantcy rate/cap), so the dark path feels weak *and* punishing rather than tempting.
   - **Direction:**
     - Buff mining output (`3–4x` drip, or an immediate lump "intake payout" on delivery) so impatience genuinely tempts the player.
     - **Town evolution:** Make Localhost physically reflect your ledger — repaired rooflines and life around **The Commons** as `refugeesFreed` grows vs. rhythmic industrial piston thuds (`Audio.js`) and sprawling conduits around **The Data Mine** as `refugeesMined` grows.
3. **Turn Quantcy's compounding from doorway-pacing into expedition depth**
   - **Problem:** `shiftScreen` compounds `quantcyYield` (`3% + 0.5% * freed`) on *every* crossing, so pacing `{7,-2} ↔ {6,-2}` 24 times doubles the vault risk-free.
   - **Direction:** Compound only on **distinct sectors visited during the active deposit** (resetting the visited-since-deposit set on deposit/withdrawal/death), turning banking into a genuine *Dark Room* expedition wager.

### B. *Psychonauts* Lens — Space as Character & Reactive Payoffs

1. **Neighborhood biome geometry instead of ~100 uniform RNG rooms**
   - **Problem:** Outside ~30 authored coordinates, `RoomGenerator.js` rolls the same 3 templates (`Cross Maze`, `Pillars`, `Glitch Minefield`), and disk/key/cache rooms generate completely empty (`obstacles = []`).
   - **Direction:**
     - Shape obstacle patterns by neighboring personality: neat archival "stack" aisles near Cache (`{5,-4}`), acoustic baffle corridors near Cadenza/HUSH (`{8,3}`–`{9,4}`), jagged heap-scrap clusters near Nibble (`{11,-4}`).
     - Stage disk rooms to match their story: `Pivot Override` (`{3,-2}`) is described by its resident clue as *"a dead end... I walked in, saw it, and had to back all the way out"* — put the disk at the end of an actual narrow cul-de-sac so the room plays out the joke.
2. **Pay off the Architect's secret when Cadenza switches Music Layer 1 on**
   - **Problem:** Canonically (`design_doc.md` §5.5), the Architect muted Cadenza because sustained resonance reaches the deep sectors and risks waking the Kernel. In `_encoreFinale`, switching Layer 1 back on currently gets zero reaction from him.
   - **Direction:** Fire a rattled Architect terminal log right after the Encore — trying to terminate audio channel 1, realizing she burned it to ROM, and muttering nervously about deep-sector vibration.
3. **Close Round 6 story-code seams**
   - **Heur / Cache / Nibble:** Since `BL-009` un-gated Heur from Nibble, `NIBBLE.buy` still claims the Shunt is what flags you, while a Shunt-less player reaching Cache via the `x=4` bypass before clearing `{5,-1}` gets `CACHE.home.haveSave` with zero hint that Heur's decontamination is required before she can commit the Port 0 checkpoint.
   - **Glitch Shunt showcase:** With Port 0 rebuilt as *The Squeeze* (no Glitches), Nibble's Glitch Shunt pitch (*"herd it, park it somewhere load-bearing"*) never gets an Act I puzzle payoff. Add at least one optional Act I secret/barrier opened by shoving a Glitch into place.
   - **Reactive stall 2-Bit:** Give 2-Bit 1-line reactions at his stall when you visit wearing Nibble's cursed mods (mirroring her reaction to his gear), after Cadenza's Encore, and after *Motion Carried*.

### C. *Oracle of Ages* Lens — Body-as-Verb & Puzzle-Box Flow

1. **Fix the Install-Disk "blind errand + double tax" loop**
   - **Problem:** Neither 2-Bit's `NO DISK` shelf row nor `SOFTWARE_LINES.pickup` tells you **what a disk does** when you find it; then you haul it back to `[5,0]` and still pay the old full purchase prices (`10–40` Data), requiring you to farm up to 40 segments *after* the trek and shrink back to length 1 on fit.
   - **Direction:** Print a 1-line capability summary on pickup, and drop 2-Bit's prices to true *fitting fees* (`5–15` Data), leaving Nibble, Quantcy, and Hydratia as the heavy Data sinks.
2. **Add breadcrumbs for `Lost Verse` (`{10,1}`)**
   - **Problem:** Cadenza's Encore needs ~35+ segments to hold all 8 nodes, and arriving without `{10,1}` only says *"It's out there in the Wilds somewhere"* across 132 rooms.
   - **Direction:** Add a directional hint (from Cadenza or 2-Bit, who bootlegged her) plus a 1–2 room broken harmonic shimmer around `{10,1}` (sound + visual twin per §2.6).
3. **Use Locked Rooms (`LOCKED_ROOMS`) to fold the map, not just clone crate vaults**
   - **Problem:** Three of the four locked rooms (`{7,2}`, `{11,1}`, `{4,5}`) are identical rooms holding 3 growth caches.
   - **Direction:** Keep mass vaults strategically near length-hungry landmarks (like `{7,2}` near Cadenza `{8,3}`), and turn at least one lock into a **permanent cross-map shortcut** or unique discovery (e.g., card/contraband room).
4. **Move `updateGate3`'s Override ring (`{5,-3}`) off `move-tick` onto a fixed `ms` clock**
   - **Problem:** Every other timed hazard moved to wall-clock `ms`, except Gate's perimeter ring (`GATE3_TURN_TICKS = 2` move-ticks) and Port 0's Denny sweep. Upshifting to Gear 3 (`30ms`) to breach `{5,-3}` makes Gate's ring spin **3.3x faster** (`60ms/cell` vs `200ms/cell`), punishing throttle mid-approach.

### D. *Inscryption* & Outside Touchstones

1. **Contested Cabinet Intimacy (*Inscryption*)**
   - Let `#cabinet` subtly react to system power shifts: top/bottom ribbon borders dimming alongside `setDuck` near the Kernel's red coil, HUD rattle/flicker on *Motion Carried*, or brief terminal interferences when unauthorized subsystems (Cadenza's ROM audio, Nibble's grafts) come online.
2. **Environmental Breadcrumb Trails (*Hollow Knight* — Cornifer's paper scraps)**
   - Place 1-room-out visual/audio tells around non-beacon landmarks: frost/filing tape bordering Cache `{5,-4}`, warm heap sparks bordering Nibble `{11,-4}`, brass ledger pips bordering Quantcy `{7,-2}`.
3. **Observational Micro-Tells on Hidden Doors (*Tunic* / *Zelda '86*)**
   - Give the 6 hidden Scanner doors a subtle tell when physically scraped (`playGlide` pitching slightly hollow over the 5-cell span + a faint 1px seam for §2.6 parity), while keeping the Topology Scanner essential for long-duration reveals and its `[MOD]/[DATA]/[LOG]/[LIFE]` neighbor echo.
4. **Master-Clock Musical Quantization (*Crypt of the NecroDancer* / *Lumines*)**
   - `playWub` already locks to Cadenza's 88 BPM (`~682ms`/beat). Quantizing Port 0's wall march and Gate's ring step to subdivisions of 88 BPM means once Music Layer 1/2 is active, set-piece hazards literally step in time with the soundtrack (with full visual notches/outlines preserved for muted/Deaf play).

---

## 3. Full Design Spec: `BATCH COMPILE` — The Wasteland Program-Duel Game

> **Design North Star:** Inspired *spiritually* by *Inscryption* (diegetic cabinet intimacy, sentient/weird programs, moral complicity in where cards come from) and *Triple Triad / Netrunner* (collectible overworld rewards, visible install tension), while using a **100% original OS Task-Manager ruleset** — zero creature lanes, zero ATK/HP combat, zero mana/squirrel clones. Every card is either a **Hardware Component (`.HW` / `.BUS`)** slotted into your rig or an **actual Software Program (`.COM` / `.EXE` / `.BAT` / `.SYS` / `.BAK`)** stored on your drive and booted into live RAM.

### 3.1 Core Fiction & Win Condition (`Total Diegesis` §2.5)
- **What it is in-world:** Before the Quarantine Walls went up, idle processes gambled spare clock cycles over **`BATCH COMPILE`** — linking two rigs across a ribbon cable to race a dummy workload from **`0%` to `100%` COMPILE** while stuffing each other's memory with pop-ups, lag, and bit-rot.
- **Universal Win Condition:** First rig to reach **`100% COMPILE`** (`100` compile points — `1 pt = 1%`, zero mental math) wins immediately.

### 3.2 The Four OS Computing Pillars ("Your Rig IS Made of Cards")

Instead of fixed player stats or Hearthstone mana, your **Deck Loadout** consists of **Hardware Component Cards** (your motherboard) plus **Software Cards** (installed on your drive):

| OS Resource | Governed By | Mechanical Role in Play |
| :--- | :--- | :--- |
| **Disk Space (`KB`)** | **`DRIVE` Hardware Card** | **Deckbuilding Cap.** Instead of an arbitrary card-count rule, your Drive holds e.g. `48 KB` (min `8` software cards). Pack twelve nimble `4 KB` `.COM` scripts, or sacrifice deck breadth to fit a massive `12 KB` enterprise suite. Also sets your **Install Queue slots** (`2–3`) and **Opening Hand** (`4`). |
| **Install Time (`Cy`)** | **Software Card Stat** | **Tempo & Telegraphing.** `0 cy` scripts/utilities resolve or boot immediately. `1–3 cy` heavyweights sit in your visible **Install Queue (`[##-]`)**, advancing `+1` bar at the start of each of your cycles so the opponent sees them coming and can disrupt or race them. |
| **Active `RAM` (`MB`)** | **`RAM` Hardware Card** | **Live Board Ceiling** (e.g., `8 MB` available from Cycle 1). Booted programs *occupy* their `MB` in RAM for as long as they run. If an installing program hits `100%` when free RAM is too low, it hangs at **`99% — LOW RAM`** until memory is freed via **`END TASK`**. |
| **Execution (`CPU`)** | **`CPU` Hardware Card** | **Action Clock & Rig Identity.** Sets your per-cycle **Launch allowance** (baseline `1 Launch/cy`) plus a rig-wide passive rule (rewarding clean memory, overclocking `0-cy` scripts, compounding slow installs, etc.). |
| **Expansion (`BUS`)** | **`BUS` Hardware Card** *(4th slot, starts empty)* | **Specialist Motherboard Add-On.** Found in deep Wilds / Vaults / 5-Miner Refinery — bends a systemic rule (e.g., syncing ticks to Cadenza's 88 BPM, shielding RAM, or weaponizing crashes). |

### 3.3 Turn Structure (Alternating Cycles — Target Match Length: 6–8 Cycles / ~2 Min)

On your cycle:
1. **Boot / Install Step:**
   - Every program in your `INSTALL QUEUE` advances `+1 cy`.
   - Programs whose install bar fills attempt to boot into `ACTIVE RAM` (or onto **Opponent's RAM** for `[BLOAT]` programs):
     - If enough `MB` is free, it boots immediately!
     - If your own RAM is full, your program hangs at **`99% — LOW RAM`** (freeing RAM during Phase 3 immediately completes its boot that same cycle). If an outgoing `[BLOAT]` upload finds the Opponent's RAM full, it waits armed at the front of the wire and snaps into the very first `MB` they free.
2. **Read Head (Draw Step):**
   - Draw `1` software card from your Drive (max hand `6`). If your Drive empties, a **Re-Index** shuffles closed/discarded cards back into the Drive and inflicts `+1 ROT` disk-wear (preventing infinite stall loops).
3. **Operator Action Window:**
   - **Launch (`1` per cycle, modified by `CPU`):** Mount `1` card from Hand into an open `INSTALL QUEUE` slot. (`0-cy` `0 MB` `.BAT` commands execute on the spot and go to discard; `0-cy` `1+ MB` `.COM` programs boot straight into RAM if `MB` is open.)
   - **Voluntary `END TASK` (Free on your own programs):** Close any of your own non-`[BLOAT]` running programs in RAM to reclaim `MB` immediately (firing any `On Close` ability).
   - **Force-Quitting Enemy `[BLOAT]`:** Sticky `[BLOAT]` programs uploaded into your RAM by the opponent **either** cost your cycle's `Launch` action to Force-Quit cleanly **or** can be clicked/dismissed for free at the cost of firing their printed **`On Close` trap** (e.g., `"Snooze"`, `"Register Shareware"`, `"Survey Modal"`).
4. **CPU Tick & Stochastic `ROT` Step:**
   - Every live program in your `ACTIVE RAM` fires its per-cycle `+Compile%` and passive triggers.
   - **Stochastic Bit-Rot (`ROT`) Rolls:** Each stack of `ROT` on your rig rolls a seeded/bounded `d4`:
     - **`1` (Static Hiss):** No effect this cycle (`ROT` persists).
     - **`2` (Buffer Chew):** Corrupts **`-4%` Compile** off your progress bar (`-1 ROT` decays).
     - **`3` (Bit-Flip):** Glitches `1` random non-`[BLOAT]` program in your RAM — its output becomes **`0%` next cycle** (`-1 ROT` decays).
     - **`4` (Heap Fault):** Deals **`1 Fault`** to `1` random program in your RAM (`2 Faults` = **`SEGFAULT`**, crashing it out of RAM!) and **`ROT` does NOT decay**.
   - First rig to hit **`100% COMPILE`** wins on the spot.

### 3.4 The Four Metastrategies & Faction Wheel

1. **Clean Compile (`Commons v1.0` / Hydratia / Defrag):** Efficient `MB`-to-`%` workhorses, `ROT` scrubbers, and `"0 ROT / Clean Bus"` bonuses. *Outlasts and scrubs Corruption.*
2. **Bloatware & Red Tape (`Office Refugees` / Denny / Gate):** Stuffs Opponent's `8 MB` RAM with `0%` pop-ups, EULAs, printer jams, and `DENIED` permits while taxing Install bars (`+1 cy`). *Gridlocks multi-card Clean setups.*
3. **Corruption & Heap Slag (`Nibble` / Data Mine `.BAK` drops):** Under-costed, volatile hacks that dump stochastic `ROT` onto the enemy rig *at the cost of leaking `ROT`, Faults, or Queue-scrambles onto your own setup* — or cashing in when your own programs `SEGFAULT`. *Melts slow Heavyweights before they finish compiling.*
4. **Overclock & Compound (`2-Bit` / Quantcy / Sound Wing):** High-risk `0-cy` burst macros or `2–3 cy` compounding heavyweights (`COMPOUND_VAULT.EXE`, `SYSCHIME_SYNC`) that punch straight over `1 MB` Bloatware clutter once booted. *Smashes slow Bloatware control.*

---

### 3.5 Board Wireframe & ASCII Card Art (`1000 × 560` Canvas — Verified Against §2.6 `≥16px` Floor)

Every card — both **Software Programs** and **Hardware Components** — carries a **`10–12 char × 4 line` ASCII art portrait** (`art: [string, string, string, string]`), keeping the project 100% zero-asset/pure-code (`ARCHITECTURE.md`) and 100% diegetic (terminal characters rendered by a terminal).

Using `bold 16px monospace` for ASCII art blocks (~`9.6px` glyph advance while strictly meeting the `≥16px` font floor) lets **4 tactile vertical ASCII cards sit side-by-side in the bottom Hand tray** (`230px` wide × `144px` tall each), AND pops up a full ASCII card frame whenever you pick up a new card in the Wilds, pull slag from the Data Mine, or inspect a Hardware chip:

```text
+--------------------------------------------------------------------------------------------+
| LOCAL RIG [YOU]           COMPILE: [########----]  64% | [2-BIT]   COMPILE: [#####-------] 42% |
| [CPU:386SX] [RAM:8MB] [DRV:48K] [BUS:--]     ROT: 00   | [CPU:OC] [RAM:8M] [DRV:52K]  ROT: 02  |
+--------------------------------------------------------+---------------------------------------+
| ACTIVE RAM  [#####---] 5/8 MB                          | REMOTE RAM  [######--] 6/8 MB         |
|  > CRON_WORKER.EXE     3MB   +11%/cy          [OK]     |    NEON_SIGN.SCR      1MB   +3%/cy    |
|    DISK_CLEANUP.EXE    2MB   +4%/cy  -1 ROT   [OK]     |    PACKET_SCALPER     2MB  +10%/cy    |
|  ! SHAREWARE_NAG.EXE   2MB    0%/cy  [BLOAT]  [TRAP]   |    BULK_UPLOAD.EXE    3MB  +15%/cy *1 |
| INSTALL: HEAVY_LINKER  [##] 99% LOW RAM (needs 4MB)    | INSTALL: GOLDEN_CHUTE [#-] 1cy -> 3MB |
+--------------------------------------------------------+---------------------------------------+
| INSPECTOR >> SHAREWARE_NAG.EXE [BLOAT · 2MB] — Occupies 2MB of YOUR RAM (0%/cy).              |
|   [X] Dismiss Free -> Trap: 2-Bit gains +5% Compile   |   [F] Force-Quit (1 Launch) -> Clean   |
+--------------------------------------------------------------------------------------------+
|  +------------------+   +------------------+   +------------------+   +------------------+ |
|  | [1] TASK_KILL    |   | [2] HELLO_WORLD  |   | [3] PING_FLOOD   |   | [4] TURBO_MACRO  | |
|  |    .--------.    |   |    .--------.    |   |    . ))  )) .    |   |     __/ /__      | |
|  |    | [X] -9 |    |   |    | >HI!_  |    |   |    | >>PING |    |   |    /_  _  /      | |
|  |    |  \__/  |    |   |    |  \o/   |    |   |    | ))  )) |    |   |      / /         | |
|  |    '--------'    |   |    '---||---'    |   |    '--------'    |   |     /_/ MAX!     | |
|  | 0cy · 0MB [UTIL] |   | 0cy · 1MB  +5%/c |   | 0cy · 1MB* BLOAT |   | 0cy · 0MB  [OC]  | |
|  +------------------+   +------------------+   +------------------+   +------------------+ |
|  [ARROWS] Focus Any Element   [SPACE] Launch   [X/F] Close Process   [E] End Cycle   [ESC] |
+--------------------------------------------------------------------------------------------+
```

**Sample `10–12 × 4` ASCII Portraits Across Card Classes:**

```text
  STOCK_386SX.HW        LOOSE_SIMM_8MB.HW      AQUARIUM.SCR          0x00_TAIL_EATER.SYS
  (CPU Component)        (RAM Component)     (Commons v1.0)         (5/5 Mine Jackpot)
    ||||||||              .----------.        ~  o  .  ~               .->o===-.
   +--------+             |[#][#][#] |          ><(((('>               |       |
   | 386-SX |             |===8MB====|        ~ . ><>  ~               '-===<--'
   +--------+             '||||||||||'        ==========               [0x0000]
```

**Why this layout nails all engine & accessibility rules:**
- **Zero External Assets & 100% Diegetic:** Cards are pure ASCII/text structs in `src/content/cards.js` — zero PNGs, zero build step, and every card pickup in the Wilds or Mine hopper can render its ASCII portrait right inside the modal!
- **Zero Mouse Required:** Arrow keys (`↑/↓/←/→` + `TAB` to jump panes) move the `>` focus bracket across **every** element on screen — your ASCII Hand cards, your RAM processes, your Install Queue, your Hardware chips, AND the opponent's RAM/Queue/Hardware (when focusing a RAM row or Hardware chip, its ASCII portrait can also preview on the left end of the Inspector!).
- **Redundant Coding (§2.6):** Every card wears a unique ASCII silhouette + text tag (`[WORK]`, `[UTIL]`, `[BLOAT]` `!`, `[ROT]` `~`, `*1` Fault marker, `[99% LOW RAM]`) — never color alone, and `≥16px` on every surface. Under `reduceMotion`, progress bars step discretely without pulsing.
- **Bottom `#cabinet` Ribbon Integration:** Opponent trash-talk barks and stochastic `ROT` roll outcomes print in the existing `#narrative-terminal` / dialog ribbon below the canvas so play-field geometry never shifts.

---

### 3.6 Draft Starter Decks & Hardware Loadouts

#### Deck 1: Player Starter — *"Quarantine Salvage Kit"* (`48 / 48 KB` · `10` Software + `3` Hardware)
*Acquired from the dusty Recreation Terminal in **The Commons** `[5,0]` (or handed over by 2-Bit out of a milk crate labeled `"UNCLAIMED RECLAMATION PROPERTY"`).*

**Starter Hardware Components:**
- **`CPU` — `STOCK_386SX.HW`:** `1 Launch/cy`. *Clean Clock:* While you have `0 ROT` and `0 [BLOAT]` in RAM, gain **`+2%` Compile/cy**.
- **`RAM` — `LOOSE_SIMM_8MB.HW`:** **`8 MB` Max RAM**. Standard unshielded memory stick.
- **`DRIVE` — `FLOPPY_CADDY_48KB.HW`:** **`48 KB` Disk Cap · `2` Install Queue Slots · Draw `4`**.
- **`BUS` — `[EMPTY EXPANSION SLOT]`** *(teases findable `.BUS` cards).*

**Starter Software (`10` Cards = `48 / 48 KB`):**

| Qty | Program Filename | Disk | Install | RAM | Tag | Effect & Schafer Flavor |
| :-: | :--- | :-: | :-: | :-: | :---: | :--- |
| 2× | `HELLO_WORLD.COM` | `3 KB` | `0 cy` | `1 MB` | `[WORK]` | **`+5%`/cy**. *On Close:* **`+3%` Compile** burst. *("My first subroutine! Please clap.")* |
| 2× | `CRON_WORKER.EXE` | `6 KB` | `1 cy` | `3 MB` | `[WORK]` | **`+11%`/cy**. Reliable municipal workhorse. *("Punches in, compiles bytes, never asks about the red wall.")* |
| 1× | `HEAVY_LINKER.EXE` | `8 KB` | `2 cy` | `4 MB` | `[WORK]` | **`+18%`/cy**. *("Requires half your RAM and a coffee break, then moves mountains.")* |
| 2× | `TASK_KILL.BAT` | `4 KB` | `0 cy` | `0 MB` | `[UTIL]` | Instant: Close **`1` `[BLOAT]`** process on your rig *ignoring its `On Close` trap*, **OR** add `+1 cy` lag to an enemy `INSTALLING` program. |
| 1× | `DISK_CLEANUP.EXE` | `5 KB` | `0 cy` | `2 MB` | `[UTIL]` | **`+4%`/cy**. On boot and each cycle, scrubs **`-1 ROT`** off your rig. *("Little broom icon works overtime.")* |
| 1× | `PING_FLOOD.COM` | `4 KB` | `0 cy` | `1 MB`* | `[BLOAT]` | Uploads `1 MB` `PING_TIMEOUT` into **Opponent's RAM** (`0%`/cy; *On Close trap:* `-3%` Opponent Compile). |
| 1× | `TURBO_MACRO.BAT` | `5 KB` | `0 cy` | `0 MB` | `[OC]` | Instant: `1` friendly RAM process triggers its full `+%/cy` output **now**, then takes **`1 Fault`** (`2 Faults = SEGFAULT`). |

---

#### Deck 2: 2-Bit's Starter — *"Back-Alley Broker Rig"* (`52 / 52 KB` · `10` Software + `3` Hardware)
*Scrappy Overclock + Shareware Pop-Up hustle. Specifically tuned so Match #1 teaches the player why `TASK_KILL.BAT` (bypassing `On Close` traps) and pacing `RAM` beat greedy spam.*

**2-Bit's Hardware Components:**
- **`CPU` — `JURY_RIG_TURBO.HW`:** `1 Launch/cy`. *Hot Solder:* `0-cy` cards grant **`+3%` Compile** on launch; starting Cycle 5, 2-Bit's rig takes **`+1 ROT`** every other cycle.
- **`RAM` — `MISMATCHED_DIMM_8MB.HW`:** **`8 MB` Max RAM**. Starts the match with `1 MB` pre-loaded: `NEON_SIGN.SCR` (`+3%`/cy).
- **`DRIVE` — `SHOEBOX_DISKS_52KB.HW`:** **`52 KB` Disk Cap · `2` Install Queue Slots · Draw `4`**.
- **`BUS` — `[EMPTY]`** *(slots `BOOTLEG_MODEM.BUS` in high-stakes rematches).*

**2-Bit's Software (`10` Cards = `52 / 52 KB`):**

| Qty | Program Filename | Disk | Install | RAM | Tag | Effect & Schafer Flavor |
| :-: | :--- | :-: | :-: | :-: | :---: | :--- |
| 2× | `SHAREWARE_NAG.EXE` | `4 KB` | `0 cy` | `2 MB`* | `[BLOAT]` | Uploads `"UNREGISTERED TRIAL — DAY 4,019"` (`2 MB`) to **Opponent's RAM**. *On Close trap:* 2-Bit gains **`+5%` Compile** (*"Thanks for registering!"*). |
| 2× | `PACKET_SCALPER.COM` | `4 KB` | `0 cy` | `2 MB` | `[WORK]` | **`+7%`/cy** (**`+10%`/cy** while Opponent has any `[BLOAT]` in RAM). |
| 2× | `FAST_BUCK.BAT` | `5 KB` | `0 cy` | `0 MB` | `[OC]` | Instant: Gain **`+8%` Compile** (`+11%` with his CPU!), then put **`+1 ROT`** on 2-Bit's *own* rig. |
| 1× | `CRACKED_WIZARD.BAK` | `5 KB` | `0 cy` | `2 MB` | `[ROT]` | **`+6%`/cy**; reduces 2-Bit's next Install by `-1 cy`. Inflicts **`+1 ROT`/cy on BOTH rigs**. |
| 1× | `SIPHON_TAP.BAT` | `5 KB` | `0 cy` | `0 MB` | `[UTIL]` | Instant: If Opponent has higher `COMPILE%`, steal **`4%` Compile** from them. |
| 1× | `BULK_UPLOAD.EXE` | `8 KB` | `2 cy` | `3 MB` | `[WORK]` | **`+15%`/cy**. *("Fell off the back of a municipal data truck.")* |
| 1× | `GOLDEN_CHUTE.EXE` | `8 KB` | `1 cy` | `3 MB` | `[WORK]` | **`+9%`/cy**. *On Close or `SEGFAULT`:* **`+10%` Compile** (*"Liquidated the brokerage!"*). |

---

### 3.7 Sample Upgrade Hardware & World Acquisition Loop

Swapping Hardware Cards reshapes how you build and pilot your deck, while the **Commons vs. Data Mine** fork creates exclusive card pools:

- **Sample Upgrade Hardware Components (`.HW` / `.BUS`):**
  - **`ECC_VAULT_STICK_6MB.HW` (`RAM` — Won from Quantcy):** Tighter **`6 MB` Max RAM**, *but automatically cancels the first `ROT` roll on your rig each cycle AND grants `+1%` interest per unused `MB`!*
  - **`PAGEFILE_SWAP_11MB.HW` (`RAM` — Found in Locked Locker):** Huge **`11 MB` Max RAM**, *but whenever you exceed `8 MB` used, your `INSTALLING` programs tick at half speed ("disk thrashing").*
  - **`TAPE_ARCHIVE_72KB.HW` (`DRIVE` — Cold Storage side-stash):** Massive **`72 KB` Disk Cap · `3` Queue Slots**, `Draw 3` (built for heavyweight suites).
  - **`SCORCHED_OVERCLOCK.HW` (`CPU` — Sold by Nibble):** **`2 Launches/cy`**, *but every 2nd Launch in the same cycle injects `+2 ROT` onto your own rig!*
  - **`SYSCHIME_88.BUS` (`BUS` — Cadenza Encore / Sound Wing):** Every 3rd cycle ("the downbeat"), all friendly `[WORK]` programs in RAM fire **`+3%` bonus Compile**.
- **The Refugee & Data Mine Card Fork (`A Dark Room` Complicity):**
  - **Freed Villagers (The Commons):** Each rescued resident opens a friendly `0-ante` table in The Commons with their own workplace deck (`AQUARIUM.SCR`, `SPOOLER_32.EXE`, `CLIPPY_HELP.DLL`, `DENTIST_230.EXE`, `SPELLCHECK.SYS`). Beat them once to win their **clean, signed `v1.0` Signature Program**.
  - **Mined Villagers (1–4 Miners — Slag Chute):** Mined villagers can *never* be played in town. Instead, collecting ore motes at the Mine Gate periodically rattles out battered **`.BAK` Corrupted Slag** cards (`LEAKY_SPOOL.BAK`, `MELTED_FISH.BAK`, `RAW_DUMP.COM`) — under-costed, high-output Corruption cards that leak `ROT` or `Faults` onto your own rig.
  - **5/5 Full Refinery — The Deep-Vein Jackpot:** Only when **all 5 refugees** have been condemned to the Data Mine (`refugeesMined === 5`), each full-hopper collection rolls a **low-probability (`~3%`, with a hidden bad-luck ceiling at ~25 flushes) Deep-Core Jackpot**, dredging up a mythic pre-Reclamation Kernel artifact — e.g.:
    - **`0x00_TAIL_EATER.SYS` (`12 KB` · `1 cy` · `0 MB` RAM):** Occupies **`0 MB`**, converts every stack of **`ROT` on YOUR rig** into **`+5%` Compile/cy** instead of rolling self-damage!
    - **`SUBFLOOR_COIL.HW` (`BUS` Component):** Whenever one of your programs `SEGFAULT`s, re-queue a `0-cy` ghost copy into your opponent's RAM as `2 MB [BLOAT]`.
- **`Data = Segments` Stakes & Physical Table Play:**
  - **Commons Parlor:** `0 Data` friendly bouts (safe deck testing + `v1.0` unlock).
  - **Hustler Bouts (2-Bit, Quantcy, Nibble, Acting Supervisor Denny):** Optional **`5` or `10` Data Ante** — sheds real tail segments on buy-in (`spendData`), spilling `2×` Data motes onto the room floor when you win (or unlocking their signature `.HW` component!).
  - **Emergency Live Shunt *(Optional Hustler Rule)*:** Once per high-stakes match, you can **rip `3` real segments off your live snake body** outside the monitor to overclock `+10%` instant Compile — winning a nail-biter at the cost of waking up in the room shorter and slower!

### 3.8 Clean Engine Architecture Checklist (For Chunk 6 Implementation)
To keep `Game.js` lean when building Chunk 6:
1. **Isolated Modules:**
   - `src/content/cards.js` — pure data definitions for `.HW`/`.BUS` components, software cards, starter loadouts, opponent rigs/decks, and Mine `.BAK` / Jackpot tables.
   - `src/systems/CardEngine.js` — pure, headless, deterministic state machine (`startMatch`, `launchCard`, `endTask`, `endCycle`, seeded `ROT` roller, simple greedy/archetype AI scorer) — **100% unit-testable without DOM or Canvas**.
   - `src/engine/CardRenderer.js` — dedicated painter called from `Renderer.draw` when `gameState === 'CARDS'` (enforcing `≥16px` font floor, balanced `save`/`restore`, zero `NaN`s, `reduceMotion` compliance).
2. **State & Persistence (`StateManager.js` + `boot.js`):**
   - Declare all durable keys in `StateManager.unlocked` (`cardDeckUnlocked`, `cardsOwned: []`, `hardwareOwned: []`, `equippedHardware: { cpu, ram, drive, bus }`, `equippedDeck: []`, `cardWins: {}`, `mineFlushes: 0`) and clone arrays in `boot.js` `serialize()` / `applySave()` so `tests/Sprint2.test.js` baseline guards stay 100% green.
3. **Audio (`Audio.js`):**
   - Reuse existing diegetic voices (`playBeep`, `playDoot`, `playDenied`, `playCorruptHit`, `playMaterialize`, `playCrack`) so zero non-diegetic sound clutter is needed!

---

## 4. Execution Roadmap: Paired Mechanics + Dialogue Chunks

Because mechanics and text are tightly coupled in *Ouroboros* (Total Diegesis), Act I improvements and the Schafer dialogue rewrite are batched into **five core vertical slices** (plus one modular feature chunk), ordered so no chunk invalidates copy written in an earlier one:

### Chunk 1 — Localhost as True Home & The Install-Disk / Stall Loop
- **Mechanics:**
  - Relocate mid-act respawns from `{0,0}` to Localhost `[5,0]` once `biteDroppedOff` (updating Cache's Hub ARG / spare-byte pile hooks so neither breaks).
  - Add per-disk 1-line capability summaries on pickup (`npcSoftware`) and lower 2-Bit's fitting fees in `ShopManager.js` from full retail (`10–40`) to true installation fees (`5–15`).
  - Add reactive post-gossip 1-line barks at 2-Bit's stall (reacting to Nibble's mods, Cadenza's Encore, *Motion Carried*).
- **Dialogue:** `LOCALHOST_SIGN`, `TWO_BIT.softwareAsk` + new reactive stall lines, `SOFTWARE_LINES` (per-disk flavor + capability), `KEY_LINES`, `ShopManager.vendors.bite`.

### Chunk 2 — The Refugee Ledger, Data Mines, & Quantcy's Bank (*A Dark Room* Economy)
- **Mechanics:**
  - Buff Data Mine drip + add an immediate intake payout so the dark path genuinely tempts impatient players.
  - Add visual/audio Localhost town evolution (`Renderer.js` / `Audio.js`, §2.6-paired): Commons repairs as `refugeesFreed` rises vs. Mine conduits + piston pulse as `refugeesMined` rises.
  - Fix Quantcy's doorway-pacing exploit (`shiftScreen`): compound yield on **distinct sectors visited since deposit**, and wire rotating `QUANTCY.idle` teller lines on return visits.
- **Dialogue:** Give all 5 `REFUGEES` specific obsolete OS day-jobs carried consistently across `REFUGEES` → `INTAKE` → `LOCALHOST_CITIZENS` → `SOFTWARE_CLUES`; rewrite `QUANTCY` (`intro`, `idle`, `ShopManager.vendors.quantcy`).

### Chunk 3 — Cadenza, `Lost Verse`, HUSH, & The Deep-Sleep Booth (The Sound Wing)
- **Mechanics:**
  - Make HUSH's corridor doors (`{9,4}->{10,4}->{10,5}`) ordinary visible doors so HUSH himself is the entire gate, and place the **`Resonance Radar`** QoL module in the Deep-Sleep Booth `{10,5}` (plots remaining Refugees, Install Disks, and Keys on the Route Map; triggers a room-wide secret echo on entering a room with an unbroken hidden seam; widens wall-buzz sweep detection to 2 blocks).
  - Add a 2.5-room broken harmonic shimmer + warm-gold dashed glint (§2.6) around `Lost Verse` `{10,1}` once `cadenzaMet && !lostVerseFound`.
  - Fire a rattled Architect terminal log (`ARCHITECT.encoreBoot`) in `_encoreFinale` when Music Layer 1 locks into ROM (paying off §5.5: he muted her so resonance wouldn't stir the Kernel), and give Cadenza a dedicated post-encore `after` hold-court state.
  - Subtle `#cabinet` ribbon dimming (`--coil-prox` / `.coil-near`) alongside `setDuck` in Coil boundary sectors.
- **Dialogue:** `CADENZA_SCENE`, `CADENZA_ENCORE` (including directional lead to `{10,1}` and HUSH backstage-pass nudge), `CADENZA_TITLE` (adding her §5.5 `SYSCHIME.MID` deletion-log aria glitches), `LOST_VERSE`, `HUSH_LABELS` / `HUSH_INTERCEPT`, `BOOTH_LORE`, `UI_MODULES.resonanceRadar`, and `ARCHITECT.encoreBoot`.

### Chunk 4 — Nibble's Black Market, Glitch Shunt Showcase, & Wilds Spaces
- **Mechanics:**
  - Add Nibble's `{11,-3}` Dead-Drop Breaker puzzle right south of her booth: shoving a live Glitch onto the `shuntsocket` with `corruptHandler` unlatches `Crumple Buffer III` (`shedAmount = 3`) + two contraband Data caches, and decouple `NIBBLE.buy` from `purgeComplete`.
  - Stage `{3,-2}` (`Pivot Override`) as an east-opening cul-de-sac chute; diversify `LOCKED_ROOMS` (`'7,2'` Bullion Vault, `'11,1'` 4-cache Soundstage Prop Vault + Cadenza's rider, `'4,5'` Confiscated Firewall Evidence Locker with an extra `Pin Shape` + Gate/Denny log); add regional Wilds obstacle silhouettes + 1-room-out doorway threshold breadcrumbs in `Renderer.js`.
- **Dialogue:** `NIBBLE` (`intro`, `pitch`, `tooPoor`, `buy` decoupled from Heur, `idle[0..4]`) + `ShopManager.vendors.nibble` (heat-lamp grey-market sleaze); `SHUNT_SOCKET`, `SHUNT_STASH_OPEN`, `LOCKED_LORE`, `WILDS_CITIZENS`, `UI_MODULES` (incl. `crumple3`), `LORE_FRAGS`, and `ROM_VAULT`.

### Chunk 5 — The North Spine Climax & System Voices (Heur, Cache, Gate, Port 0)
- **Mechanics:**
  - Move `updateGate3`'s Override ring (`{5,-3}`) off `move-tick` onto its own `100ms` wall-clock timer (`updateGate3Clock(dt)`, paused during `_textHold`) so Gear 3 throttle gives real speed through the aperture instead of accelerating the ring.
  - Fix Cache's `{5,-4}` `x=4` bypass check (`talkToCacheHome`): any `!purgeComplete` climber once `ascentArmed` (with or without Nibble's Shunt) gets `CACHE_CHECKPOINT.needPurge` pointing to Heur's Bay `[5,-1]`.
- **Dialogue:** Preserve `HEUR` verbatim (zero exclamation points); rewrite `CACHE`, `CACHE_HOME_SCENE`, & `CACHE_CHECKPOINT` (frazzled *"Shoots and ladders"* voice restored, dead `"Slot"` ref & `[PLACEHOLDER]` tags cut), `DENNY.mapDropAlone`, `DENNY_REMATCH`, `GATE_OVERRIDE.smash`, `GATE_FINALE` (`enter`, `forced`, `reboot`, `after`, `dennyBusy` — pure Gate/Denny bureaucratic comedy, fourth-wall narrator prose cut), `ARCHITECT` (`death.*`, `seedGlitches`, `guide`, `canRead`, `finaleCut`, `purgeAudit`), and `HYDRATIA` (`HYDRATIA_CATCH`, `HYDRATIA_STALL`, `ShopManager.vendors.hydratia`).

### Chunk 6 (Modular / Optional) — `BATCH COMPILE` Program-Duel Game (See §3 Full Spec)
- Dual Task-Manager program duel (`0% → 100%` Compile) built around swappable **Hardware Component Cards** (`CPU`, `RAM`, `DRIVE`, `BUS`) and **Software Program Cards** (`Disk KB`, `Install Cy`, `RAM MB`), featuring Clean, Bloatware, Stochastic `ROT` Corruption, and Overclock archetypes, Commons `v1.0` bouts vs. Data Mine `.BAK` slag + `5/5` Refinery Deep-Core Jackpots, and `Data = Segments` physical ante.
