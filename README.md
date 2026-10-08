# Ouroboros

An incremental RPG disguised as a minimalist Snake clone — you're a *data worm* loose inside a computer system that's actively trying to quarantine you. Inspired by *A Dark Room* and Tim Schafer: the game starts as a bare square in the void and slowly unfolds walls, characters, a shop, driving mechanics, hidden doors, and a whole cast of glitchy programs.

Vanilla JavaScript, HTML5 canvas, **no build step**, no framework. Sound is fully procedural (Web Audio). Everything the player perceives has an in-world cause (a design law we call *Total Diegesis* — see [`design_doc.md`](design_doc.md)).

## Quick start

```bash
git clone https://github.com/ilutticken/ouroboros.git
cd ouroboros
npm install        # only needed to run the tests (the game itself has no runtime deps)
npm start          # serves the folder at http://localhost:8080
```

Then open **http://localhost:8080** in a browser and **press any key** to boot.

> ⚠️ **You must run it through a server** (`npm start`), not by double-clicking `index.html`. The game uses ES modules (`<script type="module">`), which browsers refuse to load over `file://`.

### Prerequisites
- **Node.js 20.19+** (developed on Node 24; CI runs 20 and 22). That's it — you need Node for the dev server, the linter and the test runner; the game itself is just static files a browser runs. (The test tooling is what sets the floor: Vitest 4 and Vite 8 no longer run on Node 18.)
- A modern browser (Chrome/Firefox/Edge/Safari).

### What `npm start` does
It runs `npx --yes serve -p 8080 .` — a tiny static file server. The first run downloads `serve` on the fly (needs internet once); after that it's cached. Any static server works if you prefer your own, e.g. `python -m http.server 8080`.

## Playing / dev conveniences
- **Press any key** on the boot screen to start. (The first keypress also unlocks Web Audio — browsers block sound until a user gesture.) Once a save file exists, the boot screen becomes a three-file select menu instead.
- The **`P`** key is a dev cheat (+10 Data) that fast-forwards score so you can reach the walls, 2-Bit, the shop, and the Wilds quickly. It ships removed. (The on-screen `[DEV]` button it used to share a job with is gone.)
- **Controls:** Arrow keys / WASD to move. Once you meet 2-Bit: tap your facing direction to accelerate, the opposite to brake. `ESC` opens the pause menu (once unlocked). `SHIFT` = Pivot (a bought upgrade). `SPACE` advances text.
- **`O` opens the Accessibility overlay in any state:** volume, mute, and Reduce Motion (which defaults from your OS setting). The default volume is intentionally low.
- **Text stops the game — and the worm.** After any dialog, shop, pause or terminal log closes, the worm waits where it is until your next steering key.
- **Saves are local.** Progress persists in your browser's `localStorage` once you've unlocked the Save Function in-game (three files, saved and loaded from the pause menu). To test from a truly clean slate, use a private/incognito window or clear this site's local storage.

## Running the tests

```bash
npm test           # watch mode (re-runs on file changes)
npx vitest run     # run once and exit
npm run lint       # ESLint — the only static check a build-free project gets
npm run check      # lint + tests, exactly what CI runs
```

Tests use **Vitest** + **happy-dom** (a lightweight DOM) and live in [`tests/`](tests/). They pin gameplay logic (movement, collisions, the death/bounce model, save/load, the set-piece fights) and all three I/O boundaries: the keyboard (real key events), the audio graph (a recording fake `AudioContext`), and what the canvas draws (a recording 2D context).

> 🩹 **Known flake (Windows):** occasionally a run reports `Cannot read properties of undefined (reading 'config')` and "no tests." That's a happy-dom worker-init flake, not a real failure — just run it again and it passes.

## Project layout

```
index.html            # the page: the cabinet (HUD ribbons, canvas, shop overlay, terminal)
src/
  main.js             # entry point — fixes the backbuffer, scales the cabinet, boots the engine
  config.js           # the fixed 50x28 logical board + the fit formula
  engine/
    Game.js           # the core: state machine, move-tick, physics, death/bounce, HUD
    encounters.js     #   mixin — the set-pieces (the Encore, HUSH, Heur, Denny, Gate, Port 0)
    npcs.js           #   mixin — the cast, both shops, the refugee economy
    boot.js           #   mixin — boot, title cameos, file menu, options, save/load
    Renderer.js       # immediate-mode canvas painter
    Audio.js          # every sound, synthesized (Web Audio) + the layered soundtrack
    InputHandler.js   # steering and gear taps
  systems/            # WorldManager, RoomGenerator, ShopManager, NarrativeManager,
                      #   DialogManager, SaveManager
  state/StateManager.js
  content/            # dialogue.js (every line in the game), music.js (the theme's note data)
  entities/           # Snake, NPC, Glitch
  style.css
tests/                # Vitest specs + shared helpers
audio-demos/          # offline tool: renders the theme to WAV for auditioning
design_doc.md         # the design bible — mechanics, cast, and every "why"
ARCHITECTURE.md       # the orientation map — what exists, where it lives, which rules hold
act1_build_plan.md    # the (completed) Act I sprint plan, kept for its decisions
```

**Start here:** [`ARCHITECTURE.md`](ARCHITECTURE.md) is the map of the codebase; [`design_doc.md`](design_doc.md) explains the design laws, the characters, and the rationale behind the trickier systems (the wall-breach mechanic, the fold/unfold death, hidden doors, the Cache secret, save/load). The frame loop and core physics live in `src/engine/Game.js`; the boss fights are in `encounters.js`.

## A note on unfinished bits
Much of the dialogue is a playable **draft** awaiting its final writing pass: everything below the `ACT I BUILD-OUT` banner in [`src/content/dialogue.js`](src/content/dialogue.js) is marked DRAFT, and one fallback scene (Cache at home) is tagged `[PLACEHOLDER]`. Grep for `DRAFT` and `PLACEHOLDER` to find them. Act I is playable end to end; Act II is not built yet.
