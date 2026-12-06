/**
 * @vitest-environment happy-dom
 */
// ACT I POLISH & SCHAFER PASS (DESIGN_NOTES.md §4): Chunk 1 — Localhost loopback
// respawn, in-game loopback announcements, Cache compatibility at [5,0], bespoke
// install-disk capability readouts + fitting fees, and reactive stall 2-Bit.
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { NPC } from '../src/entities/NPC.js';
import { TWO_BIT, SOFTWARE_LINES, ARCHITECT, CADENZA_ENCORE, BOOTH_LORE, NIBBLE, SHUNT_SOCKET, SHUNT_STASH_OPEN, HEUR, CACHE, CACHE_CHECKPOINT, GATE_FINALE } from '../src/content/dialogue.js';
import { SOFTWARE, KEY_ROOMS, LOCKED_ROOMS } from '../src/content/items.js';
import { REFUGEE_ROOMS } from '../src/systems/RoomGenerator.js';
import { LOGICAL_W, LOGICAL_H } from '../src/config.js';
import { mountDom, makeGame, step, finishDialog, recordingCtx, badGeometry, fontSizes } from './helpers.js';

const realGame = (opts = {}) => makeGame({ width: LOGICAL_W, height: LOGICAL_H, audio: 'all', ...opts });

describe('Chunk 1: Localhost [5,0] loopback respawn & announcements', () => {
    beforeEach(mountDom);

    it('announces the 127.0.0.1 loopback relocation on 2-Bit drop-off', () => {
        const game = realGame();
        const u = game.state.unlocked;
        u.borders = true;
        u.tailRider = true;
        game.worldManager.currentRoomX = 5;
        game.worldManager.currentRoomY = 0;
        game.snake.body = [{ x: 400, y: 280 }, { x: 380, y: 280 }];

        expect(game.checkBiteDropOff()).toBe(true);
        const text = game.dialogManager.currentDialog.join('\n');
        expect(text).toContain('LOOPBACK REGISTERED (127.0.0.1)');
        expect(text).toContain('LOCALHOST [5,0]');
        expect(game.audio.playMaterialize).toHaveBeenCalled();
    });

    it('progresses respawn from Quarantine {0,0} -> Localhost [5,0] -> Cold Storage {5,-4}', () => {
        const game = realGame();
        const u = game.state.unlocked;
        u.borders = true;

        // 1) Pre-Localhost: death returns to Quarantine {0,0}.
        game.worldManager.currentRoomX = 3;
        game.worldManager.currentRoomY = 0;
        game.die('wall');
        expect(game.worldManager.currentRoomX).toBe(0);
        expect(game.worldManager.currentRoomY).toBe(0);

        // 2) Once 2-Bit drops off at [5,0], death and load wake on clear floor in Localhost.
        game.state.gameState = 'PLAYING';
        u.tailRider = true;
        u.biteDroppedOff = true;
        u.hydratiaFound = true;
        u.refugeesFreed = 5; // crowd the town with every possible fixture
        game.worldManager.currentRoomX = 9;
        game.worldManager.currentRoomY = -2;
        game.die('wall');

        expect(game.worldManager.currentRoomX).toBe(5);
        expect(game.worldManager.currentRoomY).toBe(0);
        const head = game.snake.head;
        expect(game.npcs.some(n => n.x === head.x && n.y === head.y)).toBe(false);

        const loaded = realGame();
        loaded.applySave(JSON.parse(JSON.stringify(game.serialize())));
        expect(loaded.worldManager.currentRoomX).toBe(5);
        expect(loaded.worldManager.currentRoomY).toBe(0);
        expect(loaded.npcs.some(n => n.x === loaded.snake.head.x && n.y === loaded.snake.head.y)).toBe(false);

        // 3) Cold Storage {5,-4} supersedes Localhost once Cache commits your ROM checkpoint.
        u.checkpointOpen = true;
        game.state.gameState = 'PLAYING';
        game.die('wall');
        expect(game.worldManager.currentRoomX).toBe(5);
        expect(game.worldManager.currentRoomY).toBe(-4);
    });

    it('the System Diagnostic pause screen displays the active LOOPBACK target (>=16px)', () => {
        const game = realGame({ playing: false });
        const u = game.state.unlocked;
        u.ui = true; u.borders = true; u.pauseMenu = true;
        game.state.gameState = 'PAUSED';

        const drawTexts = () => {
            const ctx = recordingCtx();
            game.renderer.ctx = ctx;
            game.draw();
            expect(badGeometry(ctx.__ops)).toEqual([]);
            expect(Math.min(...fontSizes(ctx.__ops))).toBeGreaterThanOrEqual(16);
            return ctx.__ops.filter(o => o.op === 'fillText').map(o => o.args[0]);
        };

        expect(drawTexts()).toContain('LOOPBACK: QUARANTINE [0,0]');
        u.biteDroppedOff = true;
        expect(drawTexts()).toContain('LOOPBACK: LOCALHOST [5,0]');
        u.checkpointOpen = true;
        expect(drawTexts()).toContain('LOOPBACK: COLD STORAGE [5,-4]');
    });

    it('Cache ARG apparition and Stage-2 spare Data motes work cleanly at Localhost [5,0]', () => {
        const game = realGame();
        const u = game.state.unlocked;
        u.borders = true;
        u.tailRider = true;
        u.biteDroppedOff = true;
        u.spareDataUnlocked = true;
        u.refugeesMined = 2;
        u.mineStockpile = 4; // ensure Mine motes and Cache's spare motes coexist

        // Spelling CACHE across death screens after reaching Localhost manifests her in [5,0].
        game.deathCode = 'CACH';
        game.worldManager.currentRoomX = 7;
        game.worldManager.currentRoomY = 1;
        game.die('wall'); // moves us to [5,0]
        game.recordContinueKey('E');

        const cache = game.npcs.find(n => n.id === 'cache');
        expect(cache).toBeTruthy();
        expect(game.npcs.filter(n => n !== cache).some(n => n.x === cache.x && n.y === cache.y)).toBe(false);

        const spareMotes = game.dataMotes.filter(m => !m.mine && !m.vault && !m.salvage);
        const mineMotes = game.dataMotes.filter(m => m.mine);
        expect(spareMotes.length).toBeGreaterThanOrEqual(5);
        expect(mineMotes.length).toBe(4);
        for (const m of game.dataMotes) {
            expect(game.npcs.some(n => n.x === m.x && n.y === m.y)).toBe(false);
        }

        // Bounce-completed ARG out in the Wilds latches cachePending and manifests on entering [5,0].
        const g2 = realGame();
        g2.state.unlocked.borders = true;
        g2.state.unlocked.tailRider = true;
        g2.state.unlocked.biteDroppedOff = true;
        g2.worldManager.currentRoomX = 6;
        g2.worldManager.currentRoomY = 0;
        g2.deathCode = 'CACH';
        g2.recordContinueKey('E'); // away from [5,0] -> latches cachePending
        expect(g2.state.unlocked.cachePending).toBe(true);

        g2.shiftScreen(-1, 0); // enter Localhost [5,0]
        expect(g2.state.unlocked.cachePending).toBe(false);
        expect(g2.npcs.some(n => n.id === 'cache')).toBe(true);
    });
});

describe('Chunk 1: Install-disk readouts, fitting fees, & reactive 2-Bit', () => {
    beforeEach(mountDom);

    it('every software disk has a bespoke pickup readout that names it AND states what it does', () => {
        const game = realGame();
        for (const [id, def] of Object.entries(SOFTWARE)) {
            const entry = SOFTWARE_LINES.disks[id];
            expect(entry, `missing bespoke lines for ${id}`).toBeTruthy();
            expect(entry.length).toBeGreaterThanOrEqual(2);
            const joined = entry.join('\n');
            expect(joined).toContain(def.name.toUpperCase());
            expect(joined).toContain('SYSTEM:');

            const disk = new NPC(200, 200, 20, 'software', []);
            disk.soft = id;
            game.npcs = [disk];
            game.npcSoftware(disk);
            expect(game.dialogManager.currentDialog).toEqual(entry);
            finishDialog(game);
        }
    });

    it("2-Bit's disk-backed upgrades charge fitting fees (<= 15 Data), not full retail", () => {
        const game = realGame();
        const diskItems = game.shopManager.vendors.bite.items.filter(i => i.software);
        expect(diskItems.length).toBe(Object.keys(SOFTWARE).length);
        for (const item of diskItems) {
            expect(item.price, item.name).toBeLessThanOrEqual(15);
            expect(item.price, item.name).toBeGreaterThan(0);
        }
    });

    it('2-Bit delivers one-time milestone reactions after his initial gossip queue clears', () => {
        const game = realGame();
        const u = game.state.unlocked;
        u.softwareAsked = true;
        game.state.biteTopicsHeard = game.biteTopics.length; // initial 4 gossip topics heard

        const spoken = [];
        game.dialogManager.start = (lines, cb) => { spoken.push(lines); if (cb) cb(); };

        // Quiet when no milestone has fired yet -> straight to shop.
        game.openBiteShop();
        expect(spoken.length).toBe(0);
        expect(game.state.gameState).toBe('SHOP');
        game.shopManager.close();

        // Buy from Nibble + finish Encore -> reacts once per visit in order, then quiet again.
        game.state.upgrades.corruptHandler = true;
        u.encoreComplete = true;

        game.openBiteShop();
        expect(spoken[0]).toEqual(TWO_BIT.reactions.nibbleMod);
        game.shopManager.close();

        game.openBiteShop();
        expect(spoken[1]).toEqual(TWO_BIT.reactions.encore);
        game.shopManager.close();

        game.openBiteShop();
        expect(spoken.length).toBe(2); // both spent -> straight to shopping

        // Persists across save/load without aliasing, and clears on New Game.
        const snap = JSON.parse(JSON.stringify(game.serialize()));
        const loaded = realGame();
        loaded.applySave(snap);
        expect(loaded.state.unlocked.biteReactions).toEqual(['nibbleMod', 'encore']);

        loaded.resetToNewGame();
        expect(loaded.state.unlocked.biteReactions).toEqual([]);
    });
});

describe('Chunk 2: Seductive Data Mines, Town Evolution, & Quantcy Expedition Compounding', () => {
    beforeEach(mountDom);

    it('delivering to THE DATA MINE pays an immediate 8-Data advance as motes without minting duplicates', () => {
        const game = realGame();
        const u = game.state.unlocked;
        u.borders = true;
        game.worldManager.currentRoomX = 5;
        game.worldManager.currentRoomY = 0;
        const room = game.worldManager.getOrCreateRoom(u);
        game.npcs = room.npcs;
        game.obstacles = room.obstacles || [];
        game.glitches = [];

        // Pre-seed 3 existing mine motes on the floor backed by mineStockpile = 3.
        u.mineStockpile = 3;
        game._seedReserveMotes();
        expect(game.dataMotes.filter(m => m.mine).length).toBe(3);

        // Deliver a refugee to the minegate -> stockpile becomes 3 + 8 = 11, and floor motes = 11 (not 14).
        game.carriedRefugee = '4,2';
        game.snake.body = [{ x: 400, y: 280 }, { x: 380, y: 280 }];
        const gate = game.npcs.find(n => n.id === 'minegate');
        game.npcMinegate(gate);
        finishDialog(game);

        expect(u.refugeesMined).toBe(1);
        expect(u.mineStockpile).toBe(3 + game.MINE_INTAKE_PAYOUT);
        expect(game.dataMotes.filter(m => m.mine).length).toBe(11);
    });

    it('mine piston thud is silent at 0 miners or outside Localhost, and pulses at 88 BPM once active', () => {
        const game = realGame();
        const u = game.state.unlocked;
        game.worldManager.currentRoomX = 5;
        game.worldManager.currentRoomY = 0;

        // 0 miners -> Total Diegesis (§2.5): no signal before its cause exists.
        game.updateMinePulse(5000);
        expect(game.audio.playMineThud).not.toHaveBeenCalled();

        // 2 miners in Localhost -> fires every 2 beats of 88 BPM (~1364ms) and steps _mineBeat.
        u.refugeesMined = 2;
        game.updateMinePulse(1400);
        expect(game.audio.playMineThud).toHaveBeenCalledTimes(1);
        expect(game._mineBeat).toBe(1);

        // Outside Localhost -> silent.
        game.worldManager.currentRoomX = 6;
        game.updateMinePulse(5000);
        expect(game.audio.playMineThud).toHaveBeenCalledTimes(1);

        // 5 miners (Refinery) back in Localhost -> tightens to 1 beat (~682ms).
        game.worldManager.currentRoomX = 5;
        u.refugeesMined = 5;
        game.updateMinePulse(700);
        expect(game.audio.playMineThud).toHaveBeenCalledTimes(2);
    });

    it('The Commons and Data Mine visibly evolve with Freed/Mined counts and stay reduce-motion safe', () => {
        const game = realGame();
        const u = game.state.unlocked;
        u.borders = true;
        game.worldManager.currentRoomX = 5;
        game.worldManager.currentRoomY = 0;
        const room = game.worldManager.getOrCreateRoom(u);
        game.npcs = room.npcs;
        game.obstacles = [];
        game.glitches = [];

        const drawOps = () => {
            const ctx = recordingCtx();
            game.renderer.ctx = ctx;
            game.draw();
            expect(badGeometry(ctx.__ops)).toEqual([]);
            const saves = ctx.__ops.filter(o => o.op === 'save').length;
            const restores = ctx.__ops.filter(o => o.op === 'restore').length;
            expect(saves).toBe(restores);
            return ctx.__ops.filter(o => o.op === 'fillRect');
        };

        const baseRects = drawOps().length;
        u.refugeesFreed = 5;
        u.refugeesMined = 5;
        u.mineStockpile = 40; // hopper full lintel
        const evolvedRects = drawOps().length;
        expect(evolvedRects).toBeGreaterThan(baseRects + 8); // roofs, stacks, slits, cage, bench, lamp

        // Under reduceMotion, changing _mineBeat must NOT move the lift cage.
        game.settings.reduceMotion = true;
        game._mineBeat = 0;
        const rm0 = JSON.stringify(drawOps());
        game._mineBeat = 2;
        const rm2 = JSON.stringify(drawOps());
        expect(rm0).toBe(rm2);
    });

    it('Quantcy compounds only on DISTINCT sectors charted (no doorway pacing) and resets on withdraw', () => {
        const game = realGame();
        const u = game.state.unlocked;
        u.borders = true;
        game.worldManager.currentRoomX = 7;
        game.worldManager.currentRoomY = -2;
        game.score = 50;
        game.state.score = 50;
        game.growSnake(50);

        const dep25 = game.shopManager.vendors.quantcy.items.find(i => i.key === '2');
        game.shopManager.purchase(dep25);
        expect(u.quantcyPrincipal).toBe(25);
        expect(u.quantcySectors).toEqual(['7,-2']);

        // First step out to {6,-2} compounds once (+3% of 25 = 0.75).
        game.shiftScreen(-1, 0);
        expect(u.quantcyYield).toBeCloseTo(0.75, 5);

        // Pacing back and forth across {6,-2} <-> {7,-2} ten times earns ZERO extra yield.
        for (let i = 0; i < 5; i++) {
            game.shiftScreen(1, 0);  // back to {7,-2}
            game.shiftScreen(-1, 0); // back to {6,-2}
        }
        expect(u.quantcyYield).toBeCloseTo(0.75, 5);

        // Stepping into a genuinely new sector {5,-2} compounds again!
        game.shiftScreen(-1, 0);
        expect(u.quantcyYield).toBeCloseTo(0.75 + (25.75 * 0.03), 5);

        // Withdrawing clears quantcySectors so the next deposit starts with a fresh map.
        game.worldManager.currentRoomX = 7;
        game.worldManager.currentRoomY = -2;
        game.quantcyWithdraw();
        expect(u.quantcySectors).toEqual([]);
    });

    it('Quantcy plays rotating teller remarks on return visits before opening the bank', () => {
        const game = realGame();
        const u = game.state.unlocked;
        const npc = new NPC(500, 280, 20, 'quantcy', []);
        const spoken = [];
        game.dialogManager.start = (lines, cb) => { spoken.push(lines); if (cb) cb(); };

        // Visit 1: intro -> bank.
        game.npcQuantcy(npc);
        expect(u.quantcyMet).toBe(true);
        expect(spoken.length).toBe(1);
        game.shopManager.close();

        // Visits 2..5: rotating idle remarks -> bank.
        for (let i = 0; i < 4; i++) {
            game.npcQuantcy(npc);
            expect(u.quantcyIdle).toBe(i + 1);
            game.shopManager.close();
        }
        expect(spoken.length).toBe(5);

        // Visit 6: pool spent -> straight to bank with no dialog.
        game.npcQuantcy(npc);
        expect(spoken.length).toBe(5);
        expect(game.state.gameState).toBe('SHOP');
        game.shopManager.close();
    });
});

describe('Chunk 3: Sound Wing, HUSH Corridor, Resonance Radar, & Cabinet Coil Intimacy', () => {
    beforeEach(mountDom);

    it("HUSH's Booth corridor ({9,4}->{10,4}->{10,5}) uses visible doors while keeping pocket walls sealed", () => {
        const wm = realGame().worldManager;
        expect(wm.scannerDoors.has(wm.boundaryKey(9, 4, 'right'))).toBe(false);
        expect(wm.scannerDoors.has(wm.boundaryKey(10, 4, 'down'))).toBe(false);
        expect(wm.getWeakPoint(9, 4, 'right')).toBeTruthy();
        expect(wm.getWeakPoint(10, 4, 'down')).toBeTruthy();
        expect(wm.isWeakPointRevealed(9, 4, 'right')).toBe(true);
        expect(wm.isWeakPointRevealed(10, 4, 'down')).toBe(true);
        // Side approaches remain sealed so HUSH is the sole gate.
        expect(wm.getWeakPoint(10, 5, 'left')).toBeNull();
        expect(wm.getWeakPoint(10, 5, 'right')).toBeNull();
        expect(wm.getWeakPoint(10, 4, 'up')).toBeNull();
    });

    it('Deep-Sleep Booth {10,5} holds Resonance Radar alongside lore and cache, and suppresses respawn once collected', () => {
        const game = realGame();
        const u = game.state.unlocked;
        u.borders = true;
        const rg = game.worldManager.roomGenerator;

        const room1 = rg.generateRoom(10, 5, u, game.worldManager);
        const radar = room1.npcs.find(n => n.id === 'uimodule' && n.grant === 'resonanceRadar');
        expect(radar).toBeTruthy();
        expect(room1.npcs.some(n => n.id === 'lorefrag')).toBe(true);
        expect(room1.npcs.some(n => n.id === 'datacache')).toBe(true);
        expect(BOOTH_LORE.join(' ')).not.toMatch(/REDACTED/i);

        // Renders cleanly on the floor with balanced save/restore and zero NaNs.
        game.worldManager.currentRoomX = 10;
        game.worldManager.currentRoomY = 5;
        game.npcs = room1.npcs;
        const floorCtx = recordingCtx();
        game.renderer.ctx = floorCtx;
        game.draw();
        expect(badGeometry(floorCtx.__ops)).toEqual([]);

        // Collecting installs Resonance Radar and lists it in Pause inventory.
        game.npcUiModule(radar);
        finishDialog(game);
        expect(u.resonanceRadar).toBe(true);
        expect(u.modulesFound).toContain('10,5');
        expect(game._buildInventory().modules).toContain('Resonance Radar');

        // Never respawns in {10,5} once collected.
        const room2 = rg.generateRoom(10, 5, u, game.worldManager);
        expect(room2.npcs.some(n => n.id === 'uimodule')).toBe(false);
    });

    it('Resonance Radar plots uncollected Refugees (+), Disks (o), and Keys (^) on the Route Map and clears collected ones', () => {
        const game = realGame();
        const u = game.state.unlocked;
        u.ui = true;
        u.mapModule = true;
        u.visitedRooms = ['0,0', '1,0', '5,0'];

        const mapOps = () => {
            const mctx = recordingCtx();
            game.renderer.ctx = recordingCtx();
            game.renderer.mapCtx = mctx;
            game.draw();
            expect(badGeometry(mctx.__ops)).toEqual([]);
            const saves = mctx.__ops.filter(o => o.op === 'save').length;
            const restores = mctx.__ops.filter(o => o.op === 'restore').length;
            expect(saves).toBe(restores);
            return mctx.__ops;
        };

        // Without Resonance Radar: zero sonar circles on the map.
        expect(mapOps().filter(o => o.op === 'arc').length).toBe(0);

        // With Resonance Radar: software disks draw as arcs, keys as filled triangles, refugees as '+' strokes.
        u.resonanceRadar = true;
        const fullOps = mapOps();
        const diskCount = Object.keys(SOFTWARE).length;
        expect(fullOps.filter(o => o.op === 'arc').length).toBe(diskCount);

        // Collect all disks, all keys, and deliver/carry all refugees -> radar pips clear completely.
        u.softwareFound = Object.keys(SOFTWARE);
        u.keysFound = [...KEY_ROOMS];
        const refAll = [...REFUGEE_ROOMS];
        u.refugeesDelivered = refAll.slice(0, -1);
        game.carriedRefugee = refAll[refAll.length - 1]; // riding tail -> not pinging origin room
        const clearedOps = mapOps();
        expect(clearedOps.filter(o => o.op === 'arc').length).toBe(0);
    });

    it('Resonance Radar gives a room-entry secret echo AND widens wall-sweep reveal to 2 blocks (not room center)', () => {
        const game = realGame();
        const u = game.state.unlocked;
        u.borders = true;
        u.resonanceRadar = true;
        const g = game.gridSize;

        // Entering {1,-4} (south of ROM Vault's unbroken hidden door) fires room-wide echo + ping,
        // WITHOUT auto-revealing the exact doorway coordinates yet.
        game.worldManager.currentRoomX = 1;
        game.worldManager.currentRoomY = -3;
        game.shiftScreen(0, -1); // -> {1,-4}
        expect(game.worldManager.currentRoomX).toBe(1);
        expect(game.worldManager.currentRoomY).toBe(-4);
        expect(game._secretEchoMs).toBeGreaterThan(0);
        expect(game.audio.playScannerPing).toHaveBeenCalledTimes(1);
        expect(game.worldManager.isWeakPointRevealed(1, -4, 'up')).toBe(false);

        // Secret echo draws >=16px banner + frame cleanly in PLAYING (including reduceMotion).
        game.state.gameState = 'PLAYING';
        game.settings.reduceMotion = true;
        const rctx = recordingCtx();
        game.renderer.ctx = rctx;
        game.draw();
        expect(badGeometry(rctx.__ops)).toEqual([]);
        expect(Math.min(...fontSizes(rctx.__ops))).toBeGreaterThanOrEqual(16);
        const texts = rctx.__ops.filter(o => o.op === 'fillText').map(o => o.args[0]);
        expect(texts).toContain('RESONANCE ECHO — HIDDEN SEAM');

        // Room center does NOT reveal the hidden door...
        const wp = game.worldManager.getWeakPoint(1, -4, 'up');
        game.snake.body = [{ x: wp.start, y: game.ringTop + 5 * g }];
        game.detectScannerSweep();
        expect(game.worldManager.isWeakPointRevealed(1, -4, 'up')).toBe(false);

        // ...while buzzing 2 cells off the wall-scrape lane DOES reveal it (even without 2-Bit's Scanner)!
        game.snake.body = [{ x: wp.start, y: game.ringTop + 2 * g }];
        game.detectScannerSweep();
        expect(game.worldManager.isWeakPointRevealed(1, -4, 'up')).toBe(true);
        expect(game.audio.playScannerPing).toHaveBeenCalledTimes(2);

        // Once the hidden door is smashed open, re-entering does NOT echo a false secret.
        game.worldManager.breakWall(1, -4, 'up');
        game.worldManager.currentRoomX = 1;
        game.worldManager.currentRoomY = -3;
        game.shiftScreen(0, -1);
        expect(game._secretEchoMs).toBe(0);
    });

    it('Lost Verse {10,1} emits a short-range trail after meeting Cadenza, Encore triggers Architect panic, and coil dims #cabinet', () => {
        const game = realGame();
        const u = game.state.unlocked;
        u.ui = true;
        u.borders = true;
        game.narrative.online = true;

        // 1) Lost Verse trail is silent before meeting Cadenza, active within 2.5 rooms after, and silent once collected.
        game.worldManager.currentRoomX = 9;
        game.worldManager.currentRoomY = 1; // 1 room west of {10,1}
        expect(game.lostVerseProximity()).toBe(0);

        u.cadenzaMet = true;
        expect(game.lostVerseProximity()).toBeGreaterThan(0.5);
        game.updateLostVerseBeacon(2500);
        expect(game.audio.playCadenzaSong).toHaveBeenCalledTimes(1);

        const ctx = recordingCtx();
        game.renderer.ctx = ctx;
        game.draw();
        expect(badGeometry(ctx.__ops)).toEqual([]);
        expect(ctx.__ops.some(o => o.op === 'setLineDash')).toBe(true); // dashed golden bar-shimmer

        u.lostVerseFound = true;
        expect(game.lostVerseProximity()).toBe(0);

        // 2) Completing the Encore prints the Architect's panicked SYSCHIME ROM log and switches Cadenza to her post-encore lines.
        const printSpy = vi.spyOn(game.narrative, 'printMessage').mockImplementation(() => {});
        game.startEncore();
        const e = game.encore;
        e.nextIndex = 7;
        e.eaten = { 0: true, 1: true, 2: true, 3: true, 4: true, 5: true, 6: true };
        game.snake.body = [7, 6, 5, 4, 3, 2, 1, 0].map(k => ({ x: e.nodes[k].x, y: e.nodes[k].y }));
        game._encoreProcess();
        finishDialog(game);
        expect(u.encoreComplete).toBe(true);
        expect(printSpy).toHaveBeenCalledWith(ARCHITECT.encoreBoot);
        expect(ARCHITECT.encoreBoot).toContain('SYSCHIME.MID');
        expect(ARCHITECT.encoreBoot).toContain('READ-ONLY MEMORY');

        game.npcCadenza(new NPC(200, 200, 20, 'cadenza', []));
        expect(game.dialogManager.currentDialog).toEqual(CADENZA_ENCORE.after);
        finishDialog(game);

        // 3) Approaching a coil wall sets --coil-prox and .coil-near on #cabinet, clearing on room reset.
        const cab = document.getElementById('cabinet');
        game.worldManager.currentRoomX = 11; // east boundary = coil wall
        game.worldManager.currentRoomY = 0;
        game.snake.body = [{ x: game.canvas.width - 2 * game.gridSize, y: 200 }];
        game.updateCoilProximity();
        expect(cab.classList.contains('coil-near')).toBe(true);
        expect( Number(cab.style.getPropertyValue('--coil-prox')) ).toBeGreaterThan(0.5);

        game.resetBattleTransients();
        expect(cab.classList.contains('coil-near')).toBe(false);
        expect(cab.style.getPropertyValue('--coil-prox')).toBe('0');
    });
});

describe('Chunk 4: Nibble Black Market, Glitch Shunt Breaker {11,-3}, & Wilds Spaces', () => {
    beforeEach(mountDom);

    it('NIBBLE.buy fires on first Glitch Shunt purchase even after purgeComplete, and guarantees a door to {11,-3}', () => {
        const game = realGame();
        const u = game.state.unlocked;
        u.nibbleMet = true;
        u.nibbleIdle = NIBBLE.idle.length;
        u.purgeComplete = true; // already cleared Heur's Bay before meeting Nibble
        game.state.score = 30;
        game.growSnake(30);

        expect(game.worldManager.getWeakPoint(11, -4, 'down')).toBeTruthy();
        expect(game.worldManager.isWeakPointRevealed(11, -4, 'down')).toBe(true);

        game.npcNibble(new NPC(200, 200, 20, 'nibble', []));
        const shunt = game.shopManager.items.find(i => i.name === 'Glitch Shunt');
        game.shopManager.purchase(shunt);
        game.shopManager.close();

        expect(game.state.gameState).toBe('DIALOG');
        expect(game.dialogManager.currentDialog).toEqual(NIBBLE.buy);
        expect(NIBBLE.buy.join(' ')).toContain('[11,-3]');
        finishDialog(game);
    });

    it("shoving a Glitch onto {11,-3}'s fault socket pops Crumple Buffer III (shed 3) + contraband caches", () => {
        const game = realGame();
        const u = game.state.unlocked;
        u.borders = true;
        u.motionCarried = true; // verify pinned Glitches hold position even after Motion Carried
        game.state.upgrades.corruptHandler = true;
        game.worldManager.currentRoomX = 11;
        game.worldManager.currentRoomY = -3;

        const room = game.worldManager.getOrCreateRoom(u);
        game.apple = room.apple;
        game.glitches = room.glitches;
        game.npcs = room.npcs;
        game.obstacles = room.obstacles || [];

        const sock = game.npcs.find(n => n.id === 'shuntsocket');
        expect(sock).toBeTruthy();
        expect(game.glitches.length).toBe(2);

        // Captive puzzle Glitches hold their approach lane while untouched by Motion Carried.
        const g0Before = { x: game.glitches[0].x, y: game.glitches[0].y };
        game.updateWorldMotion(game.WORLD_STEP + 10);
        expect({ x: game.glitches[0].x, y: game.glitches[0].y }).toEqual(g0Before);

        // Bumping the socket directly telegraphs how to open it.
        game.snake.body = [{ x: sock.x - 20, y: sock.y }, { x: sock.x - 40, y: sock.y }];
        step(game, { x: 20, y: 0 });
        expect(game.dialogManager.currentDialog).toEqual(SHUNT_SOCKET);
        finishDialog(game);

        // Position one Glitch immediately west of the socket and shove it east into the socket!
        game.glitches[0].x = sock.x - 20;
        game.glitches[0].y = sock.y;
        game.snake.body = [{ x: sock.x - 40, y: sock.y }, { x: sock.x - 60, y: sock.y }];
        game.input.direction = { x: 0, y: 0 }; // fresh steer after finishDialog's post-text hold
        step(game, { x: 20, y: 0 });

        expect(u.shuntStashOpened).toBe(true);
        expect(game.dialogManager.currentDialog).toEqual(SHUNT_STASH_OPEN);
        finishDialog(game);

        expect(game.npcs.some(n => n.id === 'shuntsocket')).toBe(false);
        expect(game.npcs.filter(n => n.id === 'datacache').length).toBe(2);
        const chip = game.npcs.find(n => n.id === 'uimodule' && n.grant === 'crumple3');
        expect(chip).toBeTruthy();

        game.npcUiModule(chip);
        finishDialog(game);
        expect(game.state.upgrades.crumpleLevel).toBe(3);
        expect(game.shedAmount).toBe(3);
        expect(game._buildInventory().upgrades).toContain('Crumple Buffer III');
    });

    it('{3,-2} stages a Pivot cul-de-sac alley and LOCKED_ROOMS provide three distinct non-software rooms', () => {
        const game = realGame();
        const rg = game.worldManager.roomGenerator;

        const pivotRoom = rg.generateRoom(3, -2, {}, game.worldManager);
        expect(pivotRoom.obstacles.length).toBeGreaterThanOrEqual(8);
        const disk = pivotRoom.npcs.find(n => n.id === 'software' && n.soft === 'pivot');
        expect(disk).toBeTruthy();
        expect(pivotRoom.obstacles.some(o => o.x === disk.x && o.y === disk.y)).toBe(false);

        expect(LOCKED_ROOMS['7,2']).toBe('vault');
        expect(LOCKED_ROOMS['11,1']).toBe('studiovault');
        expect(LOCKED_ROOMS['4,5']).toBe('evidence');

        const studio = rg.generateRoom(11, 1, {}, game.worldManager);
        expect(studio.npcs.filter(n => n.id === 'datacache').length).toBe(4);
        expect(studio.npcs.some(n => n.id === 'lorefrag')).toBe(true);

        const evidence = rg.generateRoom(4, 5, {}, game.worldManager);
        expect(evidence.npcs.filter(n => n.id === 'datacache').length).toBe(2);
        expect(evidence.npcs.some(n => n.id === 'lorefrag')).toBe(true);
        expect(evidence.npcs.some(n => n.id === 'uimodule' && n.grant === 'pinShape')).toBe(true);
    });

    it('regional obstacles, shuntsocket, crumple3, and 1-room-out landmark thresholds render cleanly', () => {
        const game = realGame();
        game.state.unlocked.borders = true;
        game.gear = 0;

        // Test all 4 obstacle regions + adjacent landmark rooms ({11,-3} next to Nibble, {6,-2} next to Quantcy, {4,-4} next to Cache).
        const coords = [[11, -3], [6, -2], [4, -4], [7, 2], [2, 1]];
        for (const [rx, ry] of coords) {
            game.worldManager.currentRoomX = rx;
            game.worldManager.currentRoomY = ry;
            const room = game.worldManager.getOrCreateRoom(game.state.unlocked);
            game.apple = room.apple;
            game.glitches = room.glitches;
            game.npcs = room.npcs;
            game.obstacles = room.obstacles.length ? room.obstacles : [{ x: 200, y: 200 }];

            const ctx = recordingCtx();
            game.renderer.ctx = ctx;
            game.draw();
            expect(badGeometry(ctx.__ops), `room ${rx},${ry}`).toEqual([]);
            const saves = ctx.__ops.filter(o => o.op === 'save').length;
            const restores = ctx.__ops.filter(o => o.op === 'restore').length;
            expect(saves, `save/restore in ${rx},${ry}`).toBe(restores);
            // Gear 0 keeps baseline frame glow at 0.
            const blurs = ctx.__ops.filter(o => o.op === 'set:shadowBlur').map(o => o.args[0]);
            expect(blurs[0]).toBe(0);
        }
    });
});

describe('Chunk 5: North Spine Wall-Clock Ring, Cache x=4 Bypass, & Diegetic Climax', () => {
    beforeEach(mountDom);

    it("Gate's {5,-3} Override ring rotates at a steady wall-clock pace regardless of player gear", () => {
        const runFor = (gear, speed) => {
            const g = realGame();
            g.state.unlocked.ascentArmed = true;
            g.state.unlocked.borders = true;
            g.worldManager.currentRoomX = 5;
            g.worldManager.currentRoomY = -3;
            g.obstacles = [];
            g.glitches = [];
            g.npcs = [new NPC(500, 40, 20, 'gate3', [])];
            g.snake.body = [{ x: 500, y: 280 }];
            g.gear = gear;
            g.speed = speed;

            // Frame 1 seeds the ring; while _textHold is active, rotation holds steady.
            g._textHold = true;
            g.updateGate3Clock(100);
            const seededGap = g._ovr.gap;
            for (let i = 0; i < 10; i++) g.updateGate3Clock(100);
            expect(g._ovr.gap).toBe(seededGap);

            // Once steering begins, 12 x 100ms frames advance the ring identically at Gear 0 or Gear 3.
            g._textHold = false;
            for (let i = 0; i < 12; i++) g.update(100);
            return g._ovr.gap;
        };

        const gapAtGear0 = runFor(0, 100);
        const gapAtGear3 = runFor(3, 30);
        expect(gapAtGear3).toBe(gapAtGear0);
    });

    it("Cache's {5,-4} Cold Storage points un-purged x=4 bypass climbers to [5,-1] even without Nibble's Shunt", () => {
        const game = realGame();
        const u = game.state.unlocked;
        u.pauseMenu = true;
        u.saveFunction = true;
        u.ascentArmed = true;
        u.purgeComplete = false;
        expect(game.state.upgrades.corruptHandler).toBe(false);

        game.worldManager.currentRoomX = 5;
        game.worldManager.currentRoomY = -4;
        game.state.gameState = 'DIALOG';
        game.talkToCacheHome(new NPC(500, 280, 20, 'cachehome', []));

        expect(game.dialogManager.currentDialog).toEqual(CACHE_CHECKPOINT.needPurge);
        expect(CACHE_CHECKPOINT.needPurge.join(' ')).toContain('[5,-1]');
        finishDialog(game);
    });

    it('HEUR keeps zero exclamation points, CACHE.home.brushOff drops dead Slot ref, and Port 0 reboot stays diegetic', () => {
        const heurAll = [HEUR.intercept, HEUR.reentry, HEUR.deletion, HEUR.deletionNotice, HEUR.win].flat().join('\n');
        expect(heurAll).not.toContain('!');
        expect(heurAll).toContain('Petit Dévoreur');

        expect(CACHE.home.brushOff.join(' ')).not.toMatch(/\bSlot\b/);
        expect(GATE_FINALE.reboot.join(' ')).not.toMatch(/renderer|Act II/i);
    });
});
