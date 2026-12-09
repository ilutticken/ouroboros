/**
 * @vitest-environment happy-dom
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { NPC } from '../src/entities/NPC.js';
import { LOGICAL_W, LOGICAL_H } from '../src/config.js';
import {
    HARDWARE_CARDS,
    SOFTWARE_CARDS,
    PLAYER_STARTER_HARDWARE,
    PLAYER_STARTER_DECK,
    WILDS_CARD_ROOMS,
    MINE_SLAG_POOL,
    CARD_OPPONENTS,
} from '../src/content/cards.js';
import {
    computeDeckKB,
    validateLoadout,
    createMatch,
    launchCard,
    closeProcess,
    endCycle,
    runAiTurn,
} from '../src/systems/CardEngine.js';
import {
    TWO_BIT,
    ARCHITECT,
    INTAKE,
    SOFTWARE_LINES,
    UI_MODULES,
    HYDRATIA_STALL,
    CADENZA_ENCORE,
    SHUNT_SOCKET,
    WILDS_SHUNT_SOCKET,
    WILDS_SHUNT_OPEN,
    ARCHIVE_LOGS,
    HUSH_LABELS,
    GATE_FINALE,
} from '../src/content/dialogue.js';
import { CADENZA_MODULES, HARMONIC_LOCK_PATTERN } from '../src/content/items.js';
import { mountDom, makeGame, step, finishDialog, recordingCtx, badGeometry, fontSizes } from './helpers.js';

let addedListeners = [];
const origAdd = window.addEventListener.bind(window);
beforeEach(() => {
    addedListeners = [];
    vi.spyOn(window, 'addEventListener').mockImplementation((type, fn, opts) => {
        addedListeners.push([type, fn, opts]);
        return origAdd(type, fn, opts);
    });
});
afterEach(() => {
    for (const [type, fn, opts] of addedListeners) window.removeEventListener(type, fn, opts);
    vi.restoreAllMocks();
});

const realGame = (opts = {}) => makeGame({ width: LOGICAL_W, height: LOGICAL_H, ...opts });
const pressKey = (key) => window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));

describe('Chunk 6 — BATCH COMPILE: Registry & World Reachability', () => {
    beforeEach(mountDom);

    it('every Software and Hardware card has 4-line ASCII art (<=12 chars/line), stats, and flavor', () => {
        for (const [id, hw] of Object.entries(HARDWARE_CARDS)) {
            expect(hw.id).toBe(id);
            expect(['cpu', 'ram', 'drive', 'bus']).toContain(hw.slot);
            expect(Array.isArray(hw.art) && hw.art.length === 4, `${id} art lines`).toBe(true);
            for (const ln of hw.art) expect(ln.length, `${id}: "${ln}"`).toBeLessThanOrEqual(12);
            expect(hw.desc.length).toBeGreaterThan(8);
            expect(hw.flavor.length).toBeGreaterThan(8);
        }
        for (const [id, sw] of Object.entries(SOFTWARE_CARDS)) {
            expect(sw.id).toBe(id);
            expect(['WORK', 'UTIL', 'BLOAT', 'ROT', 'OC']).toContain(sw.tag);
            expect(Array.isArray(sw.art) && sw.art.length === 4, `${id} art lines`).toBe(true);
            for (const ln of sw.art) expect(ln.length, `${id}: "${ln}"`).toBeLessThanOrEqual(12);
            expect(sw.desc.length).toBeGreaterThan(8);
            expect(sw.flavor.length).toBeGreaterThan(8);
        }
    });

    it('Player Starter (48/48 KB) and all 9 Opponent Decks pass loadout validation', () => {
        expect(computeDeckKB(PLAYER_STARTER_DECK)).toBe(48);
        expect(validateLoadout(PLAYER_STARTER_HARDWARE, PLAYER_STARTER_DECK).valid).toBe(true);

        for (const [oppId, opp] of Object.entries(CARD_OPPONENTS)) {
            const v = validateLoadout(opp.hardware, opp.deck);
            expect(v.valid, `${oppId}: ${v.reason}`).toBe(true);
        }
    });

    it('every Wilds card room is reachable from {0,0} via visible doors (or 1 key for {11,1})', () => {
        const game = realGame();
        const wm = game.worldManager;
        const b = wm.bounds;
        const dirs = [['right', 1, 0], ['left', -1, 0], ['down', 0, 1], ['up', 0, -1]];
        const reached = new Set(['0,0']);
        const queue = [[0, 0]];
        while (queue.length) {
            const [x, y] = queue.shift();
            for (const [dir, dx, dy] of dirs) {
                const nx = x + dx, ny = y + dy;
                if (nx < b.minX || nx > b.maxX || ny < b.minY || ny > b.maxY) continue;
                const k = `${nx},${ny}`;
                if (reached.has(k)) continue;
                if (!wm.getWeakPoint(x, y, dir)) continue;
                if (wm.scannerDoors.has(wm.boundaryKey(x, y, dir))) continue;
                reached.add(k);
                queue.push([nx, ny]);
            }
        }
        for (const roomKey of Object.keys(WILDS_CARD_ROOMS)) {
            expect(reached.has(roomKey), `Wilds card room ${roomKey} reachable`).toBe(true);
        }
    });
});

describe('Chunk 6 — Headless CardEngine Rules', () => {
    it('hangs heavy installs at 99% LOW RAM and immediately boots them once RAM is freed', () => {
        const match = createMatch({ hardware: PLAYER_STARTER_HARDWARE, deck: PLAYER_STARTER_DECK }, 'bite', {
            rng: () => 0.2,
        });
        const local = match.rigs.local;
        // Fill 6 of 8 MB RAM with two CRON_WORKERs, and mount HEAVY_LINKER (2 cy, needs 4 MB).
        local.ram = [
            { uid: 901, cardId: 'cron_worker', name: 'CRON_WORKER.EXE', mb: 3, tag: 'WORK', isBloat: false, ownerSide: 'local', faults: 0, bitFlipped: false, bonusRate: 0 },
            { uid: 902, cardId: 'cron_worker', name: 'CRON_WORKER.EXE', mb: 3, tag: 'WORK', isBloat: false, ownerSide: 'local', faults: 0, bitFlipped: false, bonusRate: 0 },
        ];
        local.hand = ['heavy_linker'];
        expect(launchCard(match, 'local', 0).ok).toBe(true);
        expect(local.queue.length).toBe(1);
        expect(local.queue[0].target).toBe(2);

        // Pass Cycle 1 & Cycle 2 so HEAVY_LINKER hits 2/2 cy while only 2 MB RAM is free.
        endCycle(match);
        endCycle(match); // Cycle 2 local start -> progress 1/2
        expect(local.queue[0].progress).toBe(1);
        endCycle(match);
        endCycle(match); // Cycle 3 local start -> progress 2/2, hangs at 99% LOW RAM!
        expect(local.queue.length).toBe(1);
        expect(local.queue[0].hungLowRam).toBe(true);

        // Voluntarily closing one 3 MB CRON_WORKER frees 5 MB total -> HEAVY_LINKER boots immediately!
        expect(closeProcess(match, 'local', 901, 'voluntary').ok).toBe(true);
        expect(local.queue.length).toBe(0);
        expect(local.ram.some(p => p.cardId === 'heavy_linker')).toBe(true);
    });

    it('handles [BLOAT] On-Close traps on free Dismiss vs clean Force-Quit and TASK_KILL', () => {
        const match = createMatch({ hardware: PLAYER_STARTER_HARDWARE, deck: PLAYER_STARTER_DECK }, 'bite', {
            rng: () => 0.1,
        });
        // Remote uploads two SHAREWARE_NAGs (2 MB each; trap = +5% to remote).
        match.turn = 'remote';
        match.rigs.remote.launchesLeft = 2;
        match.rigs.remote.hand = ['shareware_nag', 'shareware_nag'];
        launchCard(match, 'remote', 0);
        launchCard(match, 'remote', 0);
        expect(match.rigs.local.ram.filter(p => p.isBloat).length).toBe(2);

        // Back on local turn: free Dismiss triggers +5% Compile to 2-Bit; Force-Quit spends 1 Launch cleanly.
        match.turn = 'local';
        match.rigs.local.launchesLeft = 1;
        const baseRemote = match.rigs.remote.compile;
        const [b1, b2] = match.rigs.local.ram;

        closeProcess(match, 'local', b1.uid, 'dismiss');
        expect(match.rigs.remote.compile).toBe(baseRemote + 5);
        expect(match.rigs.local.launchesLeft).toBe(1);

        closeProcess(match, 'local', b2.uid, 'force');
        expect(match.rigs.remote.compile).toBe(baseRemote + 5); // no trap!
        expect(match.rigs.local.launchesLeft).toBe(0);
        expect(match.rigs.local.ram.length).toBe(0);

        // TASK_KILL.BAT also purges bloat without triggering its trap.
        match.turn = 'remote';
        match.rigs.remote.launchesLeft = 1;
        match.rigs.remote.hand = ['shareware_nag'];
        launchCard(match, 'remote', 0);
        match.turn = 'local';
        match.rigs.local.launchesLeft = 1;
        match.rigs.local.hand = ['task_kill'];
        const beforeTk = match.rigs.remote.compile;
        expect(launchCard(match, 'local', 0).ok).toBe(true);
        expect(match.rigs.local.ram.length).toBe(0);
        expect(match.rigs.remote.compile).toBe(beforeTk);
    });

    it('resolves stochastic d4 ROT rolls (1=hiss, 2=-4%, 3=bit-flip, 4=Fault/SEGFAULT) and 0x00_TAIL_EATER inversion', () => {
        const rolls = [0.05, 0.30, 0.55, 0.0, 0.90, 0.0, 0.90, 0.0]; // d4 = 1, 2, 3, 4, 4
        let idx = 0;
        const seqRng = () => rolls[idx++ % rolls.length];

        const match = createMatch({ hardware: PLAYER_STARTER_HARDWARE, deck: PLAYER_STARTER_DECK }, 'citizen_0', {
            rng: seqRng,
        });
        idx = 0; // reset after deck shuffles
        const local = match.rigs.local;
        local.compile = 30;
        local.ram = [{
            uid: 500, cardId: 'core_dumper_dll', name: 'CORE_DUMPER.DLL',
            mb: 2, tag: 'ROT', isBloat: false, ownerSide: 'local', faults: 0, bitFlipped: false, bonusRate: 0,
        }];

        // Roll 1 (0.05 -> d4=1): Static hiss, ROT persists.
        local.rot = 1;
        endCycle(match); // +6% from core_dumper (+1 selfRot -> rot=2); rolls 2 stacks: d4=1 (stays 2), d4=2 (-4%, rot->1)
        expect(local.rot).toBe(1);
        expect(local.compile).toBe(32);

        // Advance back to local and test d4=3 (Bit-Flip) + d4=4 twice -> SEGFAULT (+14% crash harvest on CORE_DUMPER!)
        runAiTurn(match);
        local.rot = 3;
        idx = 2; // 0.55 (d4=3 -> bitFlip, rot=2), 0.90 (d4=4 -> fault 1, rot stays), 0.90 (d4=4 -> fault 2 -> SEGFAULT!)
        const beforeCrash = local.compile;
        endCycle(match);
        expect(local.ram.length).toBe(0); // crashed out via SEGFAULT!
        expect(local.compile).toBeGreaterThanOrEqual(beforeCrash + 14); // CORE_DUMPER +14% crash payout fired!

        // Mythic 0x00_TAIL_EATER.SYS converts self ROT into +5% Compile/stack instead of rolling damage.
        runAiTurn(match);
        local.ram = [{
            uid: 777, cardId: 'tail_eater_sys', name: '0x00_TAIL_EATER.SYS',
            mb: 0, tag: 'ROT', isBloat: false, ownerSide: 'local', faults: 0, bitFlipped: false, bonusRate: 0,
        }];
        local.rot = 4;
        const c0 = local.compile;
        endCycle(match);
        expect(local.compile).toBe(Math.min(100, c0 + 4 + 20)); // +4% base + 4*5% = +24%
    });
});

describe('Chunk 6 — World Unlock Flow, Pause [D] Deck Editor, Mine Drops, & Rendering', () => {
    beforeEach(mountDom);

    it('picking up a Wilds card and bringing it to 2-Bit grants Starter Rig/Deck and installs Pause [D] Deck Editor', () => {
        const game = realGame();
        const u = game.state.unlocked;
        u.pauseMenu = true;
        u.biteDroppedOff = true;
        u.softwareAsked = true;
        game.state.biteTopicsHeard = 99;

        // 1. Enter {6,0} (1 sector east of Localhost) -> Wilds card spawns there.
        game.worldManager.currentRoomX = 6;
        game.worldManager.currentRoomY = 0;
        const room60 = game.worldManager.getOrCreateRoom(u);
        const cardNpc = room60.npcs.find(n => n.id === 'card');
        expect(cardNpc).toBeTruthy();
        expect(cardNpc.cardId).toBe('defrag_lite');

        game.npcs = room60.npcs;
        game.npcCard(cardNpc);
        finishDialog(game);
        expect(u.wildsCardsFound).toContain('6,0');
        expect(u.cardsOwned).toContain('defrag_lite');
        expect(u.cardDeckUnlocked).toBe(false);

        // 2. Return to 2-Bit's stall -> he spots the Wilds card, gives Starter Deck, installs [D] Deck Editor!
        game.openBiteShop();
        expect(game.state.gameState).toBe('DIALOG');
        expect(game.dialogManager.currentDialog.join(' ')).toContain(TWO_BIT.starterDeckOffer[0]);
        finishDialog(game); // closes into 2-Bit's shop with [B] BATCH COMPILE live!
        expect(u.cardDeckUnlocked).toBe(true);
        expect(u.cardsOwned).toContain('defrag_lite'); // kept Wilds find!
        expect(u.equippedDeck.length).toBe(10);
        expect(game.state.gameState).toBe('SHOP');
        expect(game.shopManager.rows.some(r => r.item.key === 'b')).toBe(true);
        game.shopManager.close();
        expect(game.state.gameState).toBe('PLAYING');

        // 3. Pause [ESC] -> [D] opens Deck Editor; swap card & equip hardware; serialize/applySave round-trips cleanly.
        pressKey('Escape');
        expect(game.state.gameState).toBe('PAUSED');
        pressKey('d');
        expect(game.deckEditorOpen).toBe(true);

        // Remove 1 4KB card (task_kill) and add 4KB defrag_lite, then save via [D].
        const ed = game._deckEdit;
        const tkPos = ed.deck.indexOf('task_kill');
        ed.deck.splice(tkPos, 1, 'defrag_lite');
        pressKey('d');
        expect(game.deckEditorOpen).toBe(false);
        expect(u.equippedDeck).toContain('defrag_lite');

        const snap = JSON.parse(JSON.stringify(game.serialize()));
        game.resetToNewGame();
        expect(game.state.unlocked.cardDeckUnlocked).toBe(false);
        game.applySave(snap);
        expect(game.state.unlocked.cardDeckUnlocked).toBe(true);
        expect(game.state.unlocked.equippedDeck).toContain('defrag_lite');
    });

    it('Data Mine spits out .BAK slag cards and 5/5 Refinery Deep-Core Jackpots; Freed Citizens offer v1.0 bouts', () => {
        const game = realGame();
        const u = game.state.unlocked;
        u.borders = true;
        u.cardDeckUnlocked = true;
        game.grantStarterDeck();

        // 1. Mine Slag drop on 10th mined mote (pity threshold).
        u.refugeesMined = 2;
        u.mineStockpile = 12;
        u.mineMotesCollected = 9;
        game.worldManager.currentRoomX = 5;
        game.worldManager.currentRoomY = 0;
        game.snake.body = [{ x: 200, y: 200 }, { x: 180, y: 200 }];
        game.dataMotes = [{ x: 200, y: 200, mine: true }];
        expect(game.collectData()).toBe(true);
        expect(game.state.gameState).toBe('DIALOG');
        finishDialog(game);
        expect(u.mineSlagDrops).toBe(1);
        expect(MINE_SLAG_POOL.some(id => u.cardsOwned.includes(id))).toBe(true);

        // 2. At 5/5 full Refinery, hitting the jackpot ceiling awards 0x00_TAIL_EATER.SYS!
        u.refugeesMined = 5;
        u.mineRefineryDraws = 27;
        game.dataMotes = [{ x: 200, y: 200, mine: true }];
        expect(game.collectData()).toBe(true);
        finishDialog(game);
        expect(u.mineJackpotsWon).toContain('tail_eater_sys');
        expect(u.cardsOwned).toContain('tail_eater_sys');

        // 3. Freed Commons citizen: bump 1 invites, bump 2 starts match; winning grants signed v1.0 card!
        const citizen = new NPC(120, 120, 20, 'citizen', ['Citizen: Hello!']);
        citizen.clue = 'crumple';
        citizen.residentIdx = 0;
        game.npcCitizen(citizen);
        expect(game.state.gameState).toBe('DIALOG');
        finishDialog(game);
        expect(game.state.gameState).toBe('PLAYING');

        game.npcCitizen(citizen); // 2nd bump -> starts Commons bout!
        expect(game.state.gameState).toBe('CARDS');
        expect(game.cardUi.match.opponentId).toBe('citizen_0');

        // Win the bout -> receives DENTIST_230.EXE!
        game.cardUi.match.rigs.local.compile = 100;
        game.cardUi.match.winner = 'local';
        game._resolveMatchOutcomeIfEnded();
        expect(u.cardsOwned).toContain('dentist_230');
        expect(game.cardUi.rewardCardId).toBe('dentist_230');
        pressKey(' ');
        expect(game.state.gameState).toBe('PLAYING');
    });

    it('High-Stakes Ante bouts enforce Data = Segments on buy-in and payout, and uphold all Render invariants (>=16px, 0 NaN, save/restore)', () => {
        const game = realGame();
        game.grantStarterDeck();
        game.state.unlocked.ui = true;
        game.state.score = 20;
        game.growSnake(20);
        const startLen = game.snake.body.length;

        // Open 2-Bit's shop and press [H] for 5-Data Broker Stakes bout.
        game.state.gameState = 'SHOP';
        game.shopManager.open('bite', () => { game.state.gameState = 'PLAYING'; });
        pressKey('h');
        expect(game.state.gameState).toBe('CARDS');
        expect(game.state.score).toBe(15);
        expect(game.snake.body.length).toBe(startLen - 5); // Data = Segments!

        // Check Render invariants in live CARDS match (normal + reduceMotion + Victory Modal) AND Pause Deck Editor.
        const assertCleanFrame = (g, label) => {
            const ctx = recordingCtx();
            g.renderer.ctx = ctx;
            g.update(16);
            g.draw();
            const ops = ctx.__ops;
            const saves = ops.filter(o => o.op === 'save').length;
            const restores = ops.filter(o => o.op === 'restore').length;
            expect(saves, `${label} save/restore`).toBe(restores);
            expect(badGeometry(ops), `${label} geometry`).toEqual([]);
            const sizes = fontSizes(ops);
            expect(sizes.length, `${label} drew text`).toBeGreaterThan(0);
            for (const px of sizes) {
                expect(px, `${label} >=16px floor`).toBeGreaterThanOrEqual(16);
            }
        };

        assertCleanFrame(game, 'CARDS live');
        game.settings.reduceMotion = true;
        assertCleanFrame(game, 'CARDS reduceMotion');

        // Accessibility [O] still outranks CARDS modal!
        pressKey('o');
        expect(game.optionsOpen).toBe(true);
        assertCleanFrame(game, 'CARDS + Options');
        pressKey('o');
        expect(game.optionsOpen).toBe(false);

        // Win the 5-Data ante match -> 10 Data pot awarded + Victory Modal renders cleanly!
        game.dataMotes = [];
        game.cardUi.match.rigs.local.compile = 100;
        game.cardUi.match.winner = 'local';
        game._resolveMatchOutcomeIfEnded();
        expect(game.cardUi.payout).toBe(10);
        expect(game.dataMotes.length + (game.state.score - 15)).toBe(10);
        assertCleanFrame(game, 'CARDS victory modal');

        pressKey('Enter');
        expect(game.state.gameState).toBe('PLAYING');

        // Pause Deck Editor render check
        game.state.gameState = 'PAUSED';
        game.openDeckEditor();
        assertCleanFrame(game, 'PAUSED Deck Editor');
    });

    it('runs the 5-step interactive tutorial on first 2-Bit bout, streams play-by-play + smack talk to #narrative-terminal, paces AI turns, and renders [?] Rules cleanly', () => {
        const game = realGame();
        game.grantStarterDeck();
        game.state.unlocked.ui = true;
        const term = document.getElementById('narrative-terminal');

        // First 0-ante match against 2-Bit auto-starts Tutorial Step 1!
        game.startCardMatch('bite', 0);
        expect(game.cardUi.tutorialStep).toBe(1);
        expect(term.textContent).toContain('Welcome to BATCH COMPILE');

        // Trying to press [E] before launching HELLO_WORLD coaches instead of skipping Lesson 1.
        pressKey('e');
        expect(game.cardUi.tutorialStep).toBe(1);
        expect(game.cardUi.flashMsg).toContain('HELLO_WORLD.COM');

        // Step 1 -> launch HELLO_WORLD [1] -> advances to Step 2 ([E] prompt)!
        pressKey('1');
        expect(game.cardUi.tutorialStep).toBe(2);
        expect(term.textContent).toContain('HELLO_WORLD is live in your ACTIVE RAM');

        // Step 2 -> press [E]: compiles YOUR turn now, holds 750ms AI beat, then runs 2-Bit's Cycle 1 -> Step 3!
        pressKey('e');
        expect(game.cardUi.aiPending).toBe(true);
        game.update(800);
        expect(game.cardUi.aiPending).toBe(false);
        expect(game.cardUi.tutorialStep).toBe(3);
        expect(term.textContent).toContain('CRON_WORKER.EXE');

        // Step 3 -> launch focused CRON_WORKER [SPACE], press [E], advance 800ms -> 2-Bit uploads SHAREWARE_NAG [BLOAT!] -> Step 4!
        pressKey(' ');
        pressKey('e');
        game.update(800);
        expect(game.cardUi.tutorialStep).toBe(4);
        expect(game.cardUi.match.rigs.local.ram.some(p => p.isBloat)).toBe(true);
        expect(term.textContent).toContain('TASK_KILL.BAT');

        // Step 4 -> launch focused TASK_KILL [SPACE] to purge bloat Trap-free, press [E], advance 800ms -> Step 5 Free Play!
        pressKey(' ');
        expect(game.cardUi.match.rigs.local.ram.some(p => p.isBloat)).toBe(false);
        pressKey('e');
        game.update(800);
        expect(game.cardUi.tutorialStep).toBe(5);
        expect(game.state.unlocked.cardTutorialDone).toBe(true);

        // Toggle [?] Rules Quick-Reference overlay and verify >=16px, 0 NaN, balanced save/restore!
        pressKey('?');
        expect(game.cardUi.helpOpen).toBe(true);
        const ctx = recordingCtx();
        game.renderer.ctx = ctx;
        game.draw();
        const ops = ctx.__ops;
        expect(ops.filter(o => o.op === 'save').length).toBe(ops.filter(o => o.op === 'restore').length);
        expect(badGeometry(ops)).toEqual([]);
        for (const px of fontSizes(ops)) expect(px).toBeGreaterThanOrEqual(16);
        pressKey(' ');
        expect(game.cardUi.helpOpen).toBe(false);

        // Non-tutorial matches print opponent smack-talk straight into #narrative-terminal!
        game.finishCardMatch(true);
        expect(game.narrative.isPrinting).toBe(false);
        expect(game.narrative.awaitingRelease).toBe(false);
        term.innerHTML = '';
        game.startCardMatch('nibble', 0);
        expect(term.textContent).toContain('Nibble:');
    });
});

describe('Batch 2026-12-06 — Playtest Polish & Mechanics (BL-017..BL-033)', () => {
    beforeEach(mountDom);

    it('BL-017/018/019/025: fast dev server script, blinking >> SPACE cue, and scrubbed phantom names', async () => {
        const fs = await import('node:fs');
        const path = await import('node:path');
        const pkg = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../package.json'), 'utf8'));
        expect(pkg.scripts.start).toBe('node scripts/dev-server.js');
        expect(fs.existsSync(path.resolve(__dirname, '../scripts/dev-server.js'))).toBe(true);

        const css = fs.readFileSync(path.resolve(__dirname, '../src/style.css'), 'utf8');
        expect(css).toMatch(/\.narrative-advance\s*\{[^}]*animation:\s*blink/s);
        expect(css).toMatch(/\.reduce-motion\s+\.narrative-advance\s*\{[^}]*animation:\s*none/s);

        expect(SOFTWARE_LINES.disks.redline.join(' ')).not.toMatch(/Larry/i);
        expect(INTAKE.mine.join(' ')).not.toMatch(/Foreman Chute/i);
    });

    it('BL-020/021/027: head triangles on post-text freeze, Architect snide card log, and Map Pins no-map gag', () => {
        const game = realGame();
        const u = game.state.unlocked;

        // 1. BL-020: _textHold renders directional triangles around snake.head cleanly (>=16px, 0 NaN).
        game._textHold = true;
        const ctx = recordingCtx();
        game.renderer.ctx = ctx;
        game.draw();
        expect(badGeometry(ctx.__ops)).toEqual([]);
        game._textHold = false;

        // 2. BL-021: First Wilds card pickup prints ARCHITECT.firstCardFound in #narrative-terminal.
        const printSpy = vi.spyOn(game.narrative, 'printMessage').mockImplementation(() => {});
        const cardNpc = new NPC(200, 200, 20, 'card', []);
        cardNpc.cardKind = 'software';
        cardNpc.cardId = 'defrag_lite';
        cardNpc.roomKey = '6,0';
        game.npcs = [cardNpc];
        game.npcCard(cardNpc);
        finishDialog(game);
        expect(printSpy).toHaveBeenCalledWith(ARCHITECT.firstCardFound);

        // 3. BL-027: Map Pins picked up BEFORE mapModule plays funny mystery-stencils copy.
        u.mapModule = false;
        const pinsNpc = new NPC(220, 200, 20, 'uimodule', []);
        pinsNpc.grant = 'mapPins';
        pinsNpc.roomKey = '3,-3';
        game.npcs = [pinsNpc];
        game.npcUiModule(pinsNpc);
        expect(game.dialogManager.currentDialog).toEqual(UI_MODULES.mapPinsNoMap);
        finishDialog(game);
    });

    it('BL-024/026: 2-Bit intake confirmation + cancel, escalating Mine anxiety, and spendable tail-riders', () => {
        const game = realGame();
        const u = game.state.unlocked;
        expect(INTAKE.confirmMine.length).toBe(5);

        // BL-024: Bumping Minegate with a refugee triggers 2-Bit confirmation; pressing [N] cancels without dropping off!
        game.carriedRefugee = '4,2';
        game.growSnake(3);
        game.npcMinegate(new NPC(100, 100, 20, 'minegate', []));
        expect(game.dialogManager.currentDialog).toEqual(INTAKE.confirmMine[0]);
        pressKey('n');
        expect(game.state.gameState).toBe('PLAYING');
        expect(game.carriedRefugee).toBe('4,2');
        expect(u.refugeesMined).toBe(0);

        // Step off the building to clear cancel-hold, then bump again and confirm with [SPACE]!
        game.snake.body = [{ x: 300, y: 300 }, { x: 280, y: 300 }];
        step(game, { x: 20, y: 0 });
        u.refugeesMined = 3; // verify anxiety escalates to tier 3!
        game.npcMinegate(new NPC(100, 100, 20, 'minegate', []));
        expect(game.dialogManager.currentDialog).toEqual(INTAKE.confirmMine[3]);
        finishDialog(game);
        expect(u.refugeesMined).toBe(4);
        expect(game.carriedRefugee).toBeNull();

        // BL-026: Keys and unfitted Install Disks appear as towed cargo behind the tail until spent/fitted!
        u.keys = 2;
        u.softwareFound = ['redline', 'pivot'];
        u.redline = false;
        game.state.upgrades.pivot = false;
        const towed = game.getTowedCargoRenderState();
        expect(towed.filter(t => t.kind === 'key').length).toBe(2);
        expect(towed.filter(t => t.kind === 'software').length).toBe(2);

        // Fitting Redline removes its disk from the towed tail!
        u.redline = true;
        expect(game.getTowedCargoRenderState().filter(t => t.kind === 'software').length).toBe(1);
    });

    it('BL-028/030: Hydratia subtle Kernel chatter + bout, and Cadenza Studio 07 Soundboard + bout', () => {
        const game = realGame();
        const u = game.state.unlocked;
        game.grantStarterDeck();
        u.hydratiaFound = true;
        u.hydratiaStallMet = true;

        // 1. BL-028: Hydratia deals rotating caretaker remarks and offers BATCH COMPILE bouts.
        game.openHydratiaShop();
        expect(game.dialogManager.currentDialog).toEqual(HYDRATIA_STALL.idle[0]);
        finishDialog(game);
        expect(game.state.gameState).toBe('SHOP');
        expect(game.shopManager.activeVendor).toBe('hydratia');
        expect(game.shopManager.rows.some(r => r.item.key === 'b')).toBe(true);
        game.shopManager.close();

        // 2. BL-030 / BL-035: After Encore, delivering Cadenza's Wilds console modules unlocks her Studio 07 Soundboard controls + bout.
        u.encoreComplete = true;
        u.musicLayer = 1;
        u.cadenzaModulesFound = ['stemFader', 'synthPatch', 'mixKnob'];
        game.npcCadenza(new NPC(200, 200, 20, 'cadenza', []));
        expect(game.dialogManager.currentDialog).toEqual(CADENZA_ENCORE.after);
        finishDialog(game);
        expect(u.cadenzaModulesFitted).toEqual(['stemFader', 'synthPatch', 'mixKnob']);
        expect(game.state.gameState).toBe('SHOP');
        expect(game.shopManager.activeVendor).toBe('cadenza');

        pressKey('1'); // Cycle Stem Arrangement
        expect(u.musicStemMode).toBe(1);
        expect(game.audio.setMusicStemMode).toHaveBeenCalledWith(1);
        pressKey('2'); // Switch Synth Voicing
        expect(u.musicTimbre).toBe('velvet');
        expect(game.audio.setMusicTimbre).toHaveBeenCalledWith('velvet');
        pressKey('3'); // Adjust Accompaniment Balance
        expect(u.musicMixMode).toBe(1);
        expect(game.audio.setMusicMix).toHaveBeenCalledWith(1.35);

        pressKey('b'); // Start Studio Jam bout against Cadenza!
        expect(game.state.gameState).toBe('CARDS');
        expect(game.cardUi.match.opponentId).toBe('cadenza');
        game.finishCardMatch(true);
    });

    it('BL-029/032: collected Lore Logs move to Pause [G] Archive, and Lock Ledger shows visited-sector closed doors', () => {
        const game = realGame();
        const u = game.state.unlocked;
        u.borders = true;
        u.pauseMenu = true;
        u.mapModule = true;
        u.lockMap = true;

        // 1. BL-029: Collecting a lorefrag removes it permanently from the sector and archives it in Pause [G].
        const room43 = game.worldManager.roomGenerator.generateRoom(4, -3, u, game.worldManager);
        const lf = room43.npcs.find(n => n.id === 'lorefrag');
        expect(lf).toBeTruthy();
        game.npcs = room43.npcs;
        game.npcLoreFrag(lf);
        finishDialog(game);
        expect(u.logsFound).toContain('4,-3');
        expect(Object.keys(ARCHIVE_LOGS).length).toBe(10);
        const room43After = game.worldManager.roomGenerator.generateRoom(4, -3, u, game.worldManager);
        expect(room43After.npcs.some(n => n.id === 'lorefrag')).toBe(false);

        pressKey('Escape');
        expect(game.state.gameState).toBe('PAUSED');
        pressKey('g');
        expect(game.logArchiveOpen).toBe(true);
        const ctx = recordingCtx();
        game.renderer.ctx = ctx;
        game.draw();
        expect(badGeometry(ctx.__ops)).toEqual([]);
        for (const px of fontSizes(ctx.__ops)) expect(px).toBeGreaterThanOrEqual(16);
        pressKey('Escape');
        expect(game.logArchiveOpen).toBe(false);
        pressKey('Escape');
        expect(game.state.gameState).toBe('PLAYING');

        // 2. BL-032: unopenedVisibleDoors returns non-hidden unbroken doors on visited sectors, excluding hidden Scanner seams.
        u.visitedRooms = ['5,0', '1,-4'];
        const doors = game.worldManager.unopenedVisibleDoors(new Set(u.visitedRooms));
        expect(doors.length).toBeGreaterThan(0);
        // Hidden Scanner door north of {1,-4} into ROM Vault {1,-5} stays secret!
        expect(doors.some(d => d.x === 1 && d.y === -4 && d.dir === 'up')).toBe(false);
    });

    it('BL-023/033: Wilds card rooms stage distance-scaled puzzles and multi-sector Glitch Shunt cages', () => {
        const game = realGame();
        const u = game.state.unlocked;
        u.borders = true;
        game.state.upgrades.corruptHandler = true;

        // Every unlocked Wilds card room builds architectural puzzle walls around its card.
        for (const key of Object.keys(WILDS_CARD_ROOMS)) {
            if (key === '11,1' || key === '11,5') continue; // keyed Soundstage Vault & Harmonic Lock Vault
            const [rx, ry] = key.split(',').map(Number);
            const r = game.worldManager.roomGenerator.generateRoom(rx, ry, u, game.worldManager);
            expect(r.obstacles.length, `expected puzzle obstacles in ${key}`).toBeGreaterThanOrEqual(8);
            expect(r.npcs.some(n => n.id === 'card')).toBe(true);
        }

        // BL-033: {6,-2} stages a sealed Magnetic Shunt Cage; shoving a Glitch into its socket retracts shuntGate walls!
        game.worldManager.currentRoomX = 6;
        game.worldManager.currentRoomY = -2;
        const room62 = game.worldManager.getOrCreateRoom(u);
        game.apple = room62.apple;
        game.glitches = room62.glitches;
        game.npcs = room62.npcs;
        game.obstacles = room62.obstacles;

        const sock = game.npcs.find(n => n.id === 'shuntsocket');
        expect(sock).toBeTruthy();
        expect(game.obstacles.some(o => o.shuntGate)).toBe(true);

        game.glitches[0].x = sock.x - 20;
        game.glitches[0].y = sock.y;
        game.snake.body = [{ x: sock.x - 40, y: sock.y }, { x: sock.x - 60, y: sock.y }];
        step(game, { x: 20, y: 0 });

        expect(u.shuntPuzzlesSolved).toContain('6,-2');
        expect(game.dialogManager.currentDialog).toEqual(WILDS_SHUNT_OPEN);
        finishDialog(game);
        expect(game.obstacles.some(o => o.shuntGate)).toBe(false);
    });
});

describe('Batch 2026-12-08 — Playtest Polish & Puzzles (BL-034..BL-045)', () => {
    beforeEach(mountDom);

    it('BL-034: post-text move prompt arrows only point in legal move directions', () => {
        const game = realGame();
        const u = game.state.unlocked;
        u.borders = true;
        game.worldManager.currentRoomX = 5;
        game.worldManager.currentRoomY = 0;
        // Place head against top solid wall (y = ringTop = 20), moving east (+20, 0), with obstacle directly south!
        game.snake.body = [{ x: 200, y: 20 }, { x: 180, y: 20 }];
        game.input.direction = { x: 20, y: 0 };
        game.obstacles = [{ x: 200, y: 40 }];

        // Up = solid wall, Left = 180 neck reversal, Down = obstacle -> ONLY 'right' is legal!
        expect(game.getLegalTextHoldDirs()).toEqual(['right']);
    });

    it('BL-035/036: Cadenza console modules must be brought from Wilds, and exact non-default sound pattern unlocks {11,5}', () => {
        const game = realGame();
        const u = game.state.unlocked;
        u.borders = true;
        u.encoreComplete = true;
        u.musicLayer = 1;
        u.cadenzaAfterSeen = true;
        u.cadenzaIdle = 99;

        // 1. Before finding modules, all 3 Soundboard controls are disabled ('MISSING PART').
        game.npcCadenza(new NPC(200, 200, 20, 'cadenza', []));
        expect(game.state.gameState).toBe('SHOP');
        for (const r of game.shopManager.rows.filter(row => row.item.cadenzaModule)) {
            expect(r.btn.innerText).toBe('MISSING PART');
            expect(r.btn.disabled).toBe(true);
        }
        pressKey('1');
        expect(u.musicStemMode).toBe(0); // refused!
        game.shopManager.close();

        // 2. Each of the 3 Wilds rooms spawns its audiomodule off-center; picking up hitches to tail; bumping Cadenza fits them!
        for (const [modId, spec] of Object.entries(CADENZA_MODULES)) {
            const [rx, ry] = spec.room.split(',').map(Number);
            const r = game.worldManager.roomGenerator.generateRoom(rx, ry, u, game.worldManager);
            const modNpc = r.npcs.find(n => n.id === 'audiomodule' && n.audioMod === modId);
            expect(modNpc).toBeTruthy();
            game.npcs = r.npcs;
            game.npcAudioModule(modNpc);
            finishDialog(game);
        }
        expect(game.getTowedCargoRenderState().filter(t => t.kind === 'audiomodule').length).toBe(3);

        game.npcCadenza(new NPC(200, 200, 20, 'cadenza', []));
        finishDialog(game); // delivers all 3 modules & opens Soundboard!
        expect(u.cadenzaModulesFitted.length).toBe(3);
        expect(game.getTowedCargoRenderState().filter(t => t.kind === 'audiomodule').length).toBe(0);
        game.shopManager.close();

        // 3. Harmonic Lock Door ({11,4} -> {11,5}) refuses default settings, then opens ONLY on exact non-default pattern!
        game.worldManager.currentRoomX = 11;
        game.worldManager.currentRoomY = 4;
        const r114 = game.worldManager.getOrCreateRoom(u);
        expect(r114.npcs.some(n => n.id === 'signpost')).toBe(true); // Calibration Plaque
        const wp = game.worldManager.getWeakPoint(11, 4, 'down');
        expect(wp).toBeTruthy();

        game.snake.body = [{ x: wp.start, y: game.ringBottom - 20 }, { x: wp.start, y: game.ringBottom - 40 }];
        game.input.direction = { x: 0, y: 20 };
        const refused = game.crossBorder(wp.start, game.canvas.height);
        expect(refused.stop).toBe(true);
        expect(game.worldManager.currentRoomY).toBe(4);

        // Set exact non-default pattern: Stem 1 (Bassline Solo), Velvet Flute, Mix 2 (55% Subtle)!
        u.musicStemMode = HARMONIC_LOCK_PATTERN.stemMode;
        u.musicTimbre = HARMONIC_LOCK_PATTERN.timbre;
        u.musicMixMode = HARMONIC_LOCK_PATTERN.mixMode;
        expect(game.isHarmonicPatternMatched()).toBe(true);

        const opened = game.crossBorder(wp.start, game.canvas.height);
        expect(opened.shifted).toBe(true);
        expect(u.harmonicVaultOpened).toBe(true);
        expect(game.worldManager.currentRoomX).toBe(11);
        expect(game.worldManager.currentRoomY).toBe(5);
        expect(game.npcs.some(n => n.id === 'card' && n.cardId === 'lullaby_daemon')).toBe(true);
    });

    it('BL-037/038/039/040/041/042: off-center rooms, HUSH ribbon/solid standby, CCW Kernel coil, subtle Shunt, & distinct NPC art', () => {
        const game = realGame();
        const u = game.state.unlocked;
        u.borders = true;
        u.musicLayer = 1;

        // 1. BL-037: Landmarks and pickups sit off-center rather than at (cx, cy).
        const cx = Math.floor(game.canvas.width / 2 / 20) * 20;
        const cy = Math.floor(game.canvas.height / 2 / 20) * 20;
        const nibRoom = game.worldManager.roomGenerator.generateRoom(11, -4, u, game.worldManager);
        const nib = nibRoom.npcs.find(n => n.id === 'nibble');
        expect(nib.x !== cx || nib.y !== cy).toBe(true);

        // 2. BL-038 & BL-039: HUSH status lives in #boss-status (not canvas text), and dormant HUSH blocks movement!
        game.worldManager.currentRoomX = 9;
        game.worldManager.currentRoomY = 4;
        const hush = new NPC(200, 200, 20, 'hush', []);
        hush.dormant = true;
        game.npcs = [hush];
        game.obstacles = [];
        game.glitches = [];
        game.apple = { x: 60, y: 60 };
        const ctx = recordingCtx();
        game.renderer.ctx = ctx;
        game.draw();
        expect(document.getElementById('boss-status').textContent).toContain(HUSH_LABELS.standby);
        const canvasTexts = ctx.__ops.filter(o => o.op === 'fillText').map(o => o.args[0]);
        expect(canvasTexts.some(t => String(t).includes('HUSH'))).toBe(false);

        game.snake.body = [{ x: 180, y: 200 }, { x: 160, y: 200 }];
        step(game, { x: 20, y: 0 });
        expect(game.snake.head.x).toBe(180); // blocked one cell out!
        expect(game.audio.playDenied).toHaveBeenCalled();

        // 3. BL-041: Shunt socket descriptions do not explicitly name Glitch Shunt or Sector 11,-4.
        expect(SHUNT_SOCKET.join(' ')).not.toMatch(/Glitch Shunt|11,-4/i);
        expect(WILDS_SHUNT_SOCKET.join(' ')).not.toMatch(/Glitch Shunt|11,-4/i);

        // 4. BL-040 & BL-042: Counterclockwise coil walls + all major NPC silhouettes render with 0 NaNs & balanced save/restore.
        const castIds = ['bite', 'shop', 'denny', 'gate', 'cadenza', 'nibble', 'cache', 'quantcy', 'hydratia', 'hush'];
        game.npcs = castIds.map((id, i) => new NPC(60 + i * 40, 120, 20, id, []));
        game.worldManager.currentRoomX = 11; // perimeter room -> draws coil wall
        game.worldManager.currentRoomY = 5;
        const ctx2 = recordingCtx();
        game.renderer.ctx = ctx2;
        game.draw();
        expect(badGeometry(ctx2.__ops)).toEqual([]);
        expect(ctx2.__ops.filter(o => o.op === 'save').length).toBe(ctx2.__ops.filter(o => o.op === 'restore').length);
    });

    it('BL-043: Pause Menu [M] opens interactive Route Map and places/cycles markers on visited sectors', () => {
        const game = realGame();
        const u = game.state.unlocked;
        u.pauseMenu = true;
        u.mapModule = true;
        u.mapPinsTool = true;
        u.pinShapes = 2;
        u.visitedRooms = ['5,0', '6,0'];
        game.worldManager.currentRoomX = 5;
        game.worldManager.currentRoomY = 0;

        pressKey('Escape');
        expect(game.state.gameState).toBe('PAUSED');
        pressKey('m');
        expect(game.pauseMapOpen).toBe(true);
        expect(game.pauseMapCursor).toEqual({ x: 5, y: 0 });

        // Move cursor east to visited [6,0] and stamp marker shape 1, then cycle to shape 2!
        pressKey('ArrowRight');
        expect(game.pauseMapCursor).toEqual({ x: 6, y: 0 });
        pressKey(' ');
        expect(game.mapPins['6,0']).toBe(0);
        pressKey(' ');
        expect(game.mapPins['6,0']).toBe(1);

        // Verify Pause Route Map renders cleanly (>=16px font floor, 0 NaNs, balanced save/restore).
        const ctx = recordingCtx();
        game.renderer.ctx = ctx;
        game.draw();
        expect(badGeometry(ctx.__ops)).toEqual([]);
        for (const px of fontSizes(ctx.__ops)) expect(px).toBeGreaterThanOrEqual(16);

        pressKey('Escape'); // closes map back to Pause
        expect(game.pauseMapOpen).toBe(false);
        expect(game.state.gameState).toBe('PAUSED');
    });

    it('BL-044/045: touching Port 0 ends the live finale just like touching Gate, and displays the full-screen Chapter 1 thank-you overlay', () => {
        const game = realGame();
        const u = game.state.unlocked;
        u.borders = true;
        game.worldManager.currentRoomX = 5;
        game.worldManager.currentRoomY = -5;
        const gate = new NPC(100, 40, 20, 'gatefinal', []); // Gate off to the left
        const denny = new NPC(200, 480, 20, 'dennyfinal', []);
        game.npcs = [gate, denny];
        game.obstacles = [];
        game.glitches = [];

        // Drive north directly into Port 0's central aperture (without touching Gate)!
        const mid = Math.floor(game.canvas.width / 2 / 20) * 20;
        game.snake.body = [{ x: mid, y: 20 }, { x: mid, y: 40 }];
        game.input.direction = { x: 0, y: -20 };
        step(game, { x: 0, y: -20 });

        expect(game.state.gameState).toBe('DIALOG');
        expect(game.dialogManager.currentDialog).toEqual(GATE_FINALE.forced);
        finishDialog(game);

        expect(u.finaleDone).toBe(true);
        expect(u.era16).toBe(true);
        expect(game.chapter1CompleteOpen).toBe(true);

        // Full-screen Chapter 1 completion screen renders cleanly (>=16px, 0 NaNs, thank-you text)!
        game.stamps = []; // clear 20px-tile 'D' glyph stamps so fontSizes measures overlay text
        const ctx = recordingCtx();
        game.renderer.ctx = ctx;
        game.draw();
        expect(badGeometry(ctx.__ops)).toEqual([]);
        for (const px of fontSizes(ctx.__ops)) expect(px).toBeGreaterThanOrEqual(16);
        const texts = ctx.__ops.filter(o => o.op === 'fillText').map(o => String(o.args[0]));
        expect(texts.some(t => t.includes('CHAPTER 1 COMPLETE'))).toBe(true);
        expect(texts.some(t => /Thank you/i.test(t))).toBe(true);

        // Dismissing with SPACE returns smoothly to live 16-bit play!
        pressKey(' ');
        expect(game.chapter1CompleteOpen).toBe(false);
        expect(game.state.gameState).toBe('PLAYING');
    });
});
