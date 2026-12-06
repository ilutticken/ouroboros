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
import { TWO_BIT } from '../src/content/dialogue.js';
import { mountDom, makeGame, finishDialog, recordingCtx, badGeometry, fontSizes } from './helpers.js';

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
