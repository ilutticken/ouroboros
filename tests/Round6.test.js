/**
 * @vitest-environment happy-dom
 */
// PLAYTEST ROUND 6 (BUGLOG.md, batch 2026-10-12): the replaying route logs, Heur's
// rework, Port 0's walls, and the three features that came with them. Each test is
// tagged with its BUGLOG id.
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { NPC } from '../src/entities/NPC.js';
import { ARCHITECT, HEUR, TWO_BIT, SOFTWARE_CLUES, LOCKED_DOOR, INTAKE } from '../src/content/dialogue.js';
import { SOFTWARE, RESIDENT_CLUES, KEY_ROOMS, LOCKED_ROOMS } from '../src/content/items.js';
import { LOGICAL_W, LOGICAL_H } from '../src/config.js';
import { mountDom, makeGame, step, finishDialog, recordingCtx, badGeometry } from './helpers.js';

const newGame = (opts = {}) => makeGame({ width: 400, height: 400, ...opts });
// The board players actually see (50 x 28 cells) — the fights are laid out for it.
const realGame = (opts = {}) => makeGame({ width: LOGICAL_W, height: LOGICAL_H, ...opts });

const ledgerBalanced = (game) =>
    game.state.score === game.snake.body.length - 1 - game.riderCount + game.pendingUnfold;

describe('BL-007 / BL-008: the Architect\'s route logs', () => {
    beforeEach(mountDom);

    const enter = (game, x, y) => {
        game.worldManager.currentRoomX = x; game.worldManager.currentRoomY = y;
        game.architectGuide();
    };

    it('each plays once per FILE — re-entering, and loading, do not replay it', () => {
        const game = newGame();
        const said = vi.spyOn(game.narrative, 'printMessage');
        const count = (key) => said.mock.calls.filter(c => c[0] === ARCHITECT.guide[key]).length;

        enter(game, 3, 0); enter(game, 3, 0);                    // back into Sector 3
        enter(game, 5, 0); enter(game, 5, 0);                    // and into Localhost
        expect(count('3,0')).toBe(1);
        expect(count('5,0')).toBe(1);

        game.applySave(JSON.parse(JSON.stringify(game.serialize()))); // the next sitting
        enter(game, 3, 0); enter(game, 5, 0);
        expect(count('3,0')).toBe(1);                            // it used to be 2 here
        expect(count('5,0')).toBe(1);
    });

    it('a file from before the fix does not get them one more time', () => {
        const game = newGame();
        const old = game.serialize();
        delete old.unlocked.guidedSectors;
        old.unlocked.visitedRooms = ['0,0', '1,0', '3,0', '5,0'];
        game.applySave(old);
        expect([...game.state.unlocked.guidedSectors].sort()).toEqual(['3,0', '5,0']);
    });

    it('a NEW GAME hears them again', () => {
        const game = newGame();
        enter(game, 3, 0);
        game.resetToNewGame();
        expect(game.state.unlocked.guidedSectors).toEqual([]);
    });
});

describe('BL-009 / BL-010: Heur', () => {
    beforeEach(mountDom);

    // In his bay on the real board, heading north from the south door, fight live.
    const bay = (opts = {}) => {
        const game = realGame(opts);
        game.state.unlocked.borders = true;
        game.worldManager.currentRoomX = 5; game.worldManager.currentRoomY = -1;
        game.apple = { x: 100, y: 500 }; game.glitches = []; game.obstacles = []; game.npcs = [];
        game.snake.body = [];
        for (let i = 0; i < 8; i++) game.snake.body.push({ x: 500, y: 440 + i * 20 });
        game.state.score = 7;
        game.input.direction = { x: 0, y: -20 }; game.input.nextDirection = { x: 0, y: -20 };
        return game;
    };

    it('BL-009: he intercepts in his bay whether or not you ever met Nibble', () => {
        const game = bay();
        expect(game.state.upgrades.corruptHandler).toBe(false);  // never bought the Shunt
        expect(game._heurInterceptHere(0, -1)).toBe(true);
        finishDialog(game);
        expect(game.heur).toBeTruthy();

        game.heur = null;                                         // ...and never again once clean
        game.state.unlocked.purgeComplete = true;
        expect(game._heurInterceptHere(0, -1)).toBe(false);
    });

    it('BL-010 A / BL-022: the database uses 3x3 blocks in two rows (back row + front shield in front of Heur)', () => {
        const game = bay();
        game.startHeurFight('up');
        const S = game.HEUR_BLOCK, b = game.heur.bricks;
        expect(S).toBe(3);
        expect(b.every(x => x.w === S && x.h === S)).toBe(true);
        const heur = b.filter(x => x.heur);
        expect(heur.length).toBe(1);
        expect(heur[0].hp).toBe(game.HEUR_SEALS);
        const backRow = b.filter(x => !x.shield);
        const frontRow = b.filter(x => x.shield);
        expect(backRow.length).toBeGreaterThanOrEqual(7);
        expect(frontRow.length).toBeGreaterThanOrEqual(3);
        // Front shield block sits directly south (in front) of Heur!
        expect(frontRow.some(x => x.c === heur[0].c && x.r === heur[0].r + S + game.HEUR_GAP)).toBe(true);

        // The whole footprint is the block: the ping breaks it off any cell...
        const blk = b.find(x => !x.heur);
        expect(game._heurClassify(blk.c + 2, blk.r + 2).brick).toBe(blk);
        expect(game._heurClassify(blk.c + S, blk.r)).toBeNull();  // ...and the lane beside it is open
        // ...and the head dies on any cell of it.
        game.snake.body = [{ x: (blk.c + 1) * 20, y: (blk.r + 1) * 20 }];
        expect(game._heurCollide()).toBe(true);
        expect(game.state.gameState).toBe('DEAD');
    });

    it('BL-010 A: no block is ever laid on the worm, or in the lane it is driving down', () => {
        const game = bay();
        // Arriving from the NORTH instead: head in the far doorway, pointed at the band.
        game.snake.body = [{ x: 500, y: 0 }];
        game.input.direction = { x: 0, y: 20 };
        game.startHeurFight('up');
        for (const blk of game.heur.bricks) {
            const inLane = 25 >= blk.c && 25 < blk.c + blk.w;     // column 25 = x 500
            expect(inLane, `block at ${blk.c},${blk.r}`).toBe(false);
        }
        expect(game.heur.bricks.filter(x => x.heur).length).toBe(1); // he moved over; he is still there
    });

    it('BL-010 B: every door but the way you came in wears a SEALED plate', () => {
        const game = bay({ ctx: true });
        game.startHeurFight('up');
        const doors = game.getHeurRenderState().sealedDoors;
        expect(doors.some(d => d.dir === 'up')).toBe(true);       // the way on
        expect(doors.some(d => d.dir === 'down')).toBe(false);    // REAR EGRESS REMAINS OPEN
        const ctx = recordingCtx();
        game.renderer.ctx = ctx;
        game.draw();
        const plates = ctx.__ops.filter(o => o.op === 'fillText' && o.args[0] === 'SEALED');
        expect(plates.length).toBe(doors.length);
        expect(badGeometry(ctx.__ops)).toEqual([]);
    });

    it('BL-010 C / BL-022: letting the ping hit the wall OPPOSITE Heur (goal wall) writes a block — and says so', () => {
        const game = bay();
        const said = vi.spyOn(game.narrative, 'printMessage');
        game.startHeurFight('up');
        const h = game.heur;
        // Letting the ping slip past you into the south (goal) wall triggers Deletion Protocol!
        Object.assign(h.ping, { c: 3, r: h.rows - 2, sc: -1, sr: 1, k: 0, phase: 0 });
        game._heurPingStep();
        game._heurPingStep();
        const written = h.bricks.filter(b => b.written);
        expect(written.length).toBe(1);
        expect(said.mock.calls.filter(c => c[0] === HEUR.deletion).length).toBe(1);
        expect(HEUR.deletion).toMatch(/DELETION PROTOCOL/);
        game.refreshBossStatus();
        expect(document.getElementById('boss-status').textContent).toContain('DELETION PROTOCOL');

        // A second one is not announced in the terminal again (that would freeze every volley).
        h.writeCool = 0;
        game._heurApplyHit({ wall: true, side: 'down' });
        expect(h.bricks.filter(b => b.written).length).toBe(2);
        expect(said.mock.calls.filter(c => c[0] === HEUR.deletion).length).toBe(1);
        // The far (behind Heur) and side walls write nothing.
        h.writeCool = 0;
        for (const side of ['up', 'left', 'right']) game._heurApplyHit({ wall: true, side });
        expect(h.bricks.filter(b => b.written).length).toBe(2);
    });

    it('BL-010 C: a written block is an outline first, and never sets on top of you', () => {
        const game = bay();
        game.startHeurFight('up');
        const h = game.heur;
        game._heurPingStep = () => false;                         // hold the ping still: this is about the block
        game._heurApplyHit({ wall: true, side: 'down' });
        const w = h.bricks.find(b => b.written);
        expect(w.forming).toBe(game.HEUR_FORM_STEPS);
        expect(game._heurClassify(w.c, w.r)).toBeNull();          // the ping passes through it
        game.snake.body = [{ x: w.c * 20, y: w.r * 20 }];         // and so does the worm
        game.input.direction = { x: 20, y: 0 };
        expect(game._heurCollide()).toBe(false);

        for (let i = 0; i < game.HEUR_FORM_STEPS + 5; i++) game._heurTick(game.HEUR_PING_MS);
        expect(w.forming).toBe(1);                                // held: you are still standing in it
        game.snake.body = [{ x: 500, y: 500 }];
        game._heurTick(game.HEUR_PING_MS);
        expect(w.forming).toBe(0);                                // clear — now it sets
        expect(game._heurClassify(w.c, w.r).brick).toBe(w);
    });

    it('BL-010 C: written blocks keep clear of the worm, each other and the way out — and are capped', () => {
        const game = bay();
        game.startHeurFight('up');
        const h = game.heur, g = 20, S = game.HEUR_BLOCK;
        for (let n = 0; n < 150; n++) {
            h.bricks = h.bricks.filter(b => !b.written || Math.random() < 0.7);
            h.writeCool = 0;
            game._heurApplyHit({ wall: true, side: 'down' });
        }
        const written = h.bricks.filter(b => b.written);
        expect(written.length).toBeGreaterThan(0);
        expect(written.length).toBeLessThanOrEqual(game.HEUR_WRITE_MAX);
        for (const w of written) {
            for (const s of game.snake.body) {                    // two clear cells from every segment
                const near = s.x / g >= w.c - 2 && s.x / g < w.c + S + 2 && s.y / g >= w.r - 2 && s.y / g < w.r + S + 2;
                expect(near).toBe(false);
            }
            expect(w.r + S).toBeLessThanOrEqual(h.rows - 2 - 5);  // never near the retreat door
            for (const o of h.bricks) {
                if (o === w) continue;
                const gapC = Math.max(o.c - (w.c + S), w.c - (o.c + o.w));
                const gapR = Math.max(o.r - (w.r + S), w.r - (o.r + o.h));
                expect(Math.max(gapC, gapR)).toBeGreaterThanOrEqual(game.HEUR_GAP);
            }
        }
    });
});

describe('BL-011 / BL-012 / BL-013: Port 0\'s walls', () => {
    beforeEach(mountDom);

    const port0 = () => {
        const game = newGame();
        game.state.unlocked.borders = true;
        game.worldManager.currentRoomX = 5; game.worldManager.currentRoomY = -5;
        game.apple = { x: 40, y: 340 };
        game.glitches = []; game.obstacles = []; game.stamps = [];
        game.npcs = [new NPC(200, 40, 20, 'gatefinal', [])];
        return game;
    };
    // A worm of `n` segments heading north with its head at (x, y).
    const worm = (game, n, x, y) => {
        game.snake.body = [];
        for (let i = 0; i < n; i++) game.snake.body.push({ x, y: y + i * 20 });
        game.state.score = n - 1;
        game.input.direction = { x: 0, y: -20 }; game.input.nextDirection = { x: 0, y: -20 };
    };
    const solidRowUnder = (game) => Math.max(...game._finale.rows.filter(w => !(w.forming > 0)).map(w => w.r));

    it('BL-011 A: the walls keep their own clock — your gear does not move them', () => {
        const rowsAfter = (speed) => {
            const game = port0();
            game.snake.body = [{ x: 60, y: 360 }];                 // the last row: out of their reach
            game._textHold = true;                                 // (standing, so only the clocks run)
            game.speed = speed;
            const t0 = game._tick;
            for (let i = 0; i < 20; i++) game.update(100);         // two seconds
            return { walls: game._finale.rows.map(w => w.r), ticks: game._tick - t0 };
        };
        const fast = rowsAfter(30), slow = rowsAfter(200);
        expect(fast.ticks).toBeGreaterThan(slow.ticks);            // the worm's clock DID run faster...
        expect(fast.walls).toEqual(slow.walls);                    // ...and the walls did not notice
        expect(fast.walls.length).toBeGreaterThan(0);

        // The move-tick alone never marches them.
        const game = port0();
        game.snake.body = [{ x: 60, y: 360 }];
        game._finaleWallBeat();
        const r0 = game._finale.rows[0].r;
        for (let i = 0; i < 60; i++) { game._tick++; game.updateGateFinal(); }
        expect(game._finale.rows[0].r).toBe(r0);
    });

    it('BL-011 B: one wall every FINALE_SPACING rows — wider than the old ~3.7', () => {
        const game = port0();
        game.snake.body = [{ x: 60, y: 360 }];
        for (let i = 0; i < 16; i++) game._finaleWallBeat();
        const rs = game._finale.rows.map(w => w.r).sort((a, b) => a - b);
        expect(rs.length).toBeGreaterThan(1);
        for (let i = 1; i < rs.length; i++) expect(rs[i] - rs[i - 1]).toBe(game.FINALE_SPACING);
        expect(game.FINALE_SPACING).toBeGreaterThanOrEqual(5);
    });

    it('BL-012: a wall that reaches a worm with nothing to shed kills it', () => {
        for (const crumple of [0, 1]) {
            const game = port0();
            game.state.upgrades.crumpleLevel = crumple;
            worm(game, crumple ? 1 : 6, 100, 120);                 // Buffer but no Data / Data but no Buffer
            game._finale = { rows: [{ r: 5, holes: [15] }], ms: 0, beat: 0 };
            game._finaleWallBeat();                                // it marches onto row 6: the head's
            expect(game.state.gameState, `crumple ${crumple}`).toBe('DEAD');
        }
    });

    it('BL-013: a wall marching onto you is a hit — and you come out SOUTH of it', () => {
        const game = port0();
        game.state.upgrades.crumpleLevel = 1;
        worm(game, 15, 100, 120);                                  // head on row 6, driving north at the wall on row 5
        game._finale = { rows: [{ r: 5, holes: [15] }], ms: 0, beat: 0 };

        game.update(game.FINALE_MARCH_MS);                         // ONE frame: the wall steps south, then the worm steps
        expect(game.state.gameState).toBe('PLAYING');
        expect(game.state.score).toBe(4);                          // a real 10-shed (it used to be a free swap)
        expect(ledgerBalanced(game)).toBe(true);
        expect(game.snake.head.y).toBeGreaterThan(solidRowUnder(game) * 20); // not north of it, not in it
        expect(game._finaleWallCells().some(c => c.x === game.snake.head.x && c.y === game.snake.head.y)).toBe(false);
    });

    it('BL-013: ...and pushing forward again is another hit, not a way through', () => {
        const game = port0();
        game.state.upgrades.crumpleLevel = 1;
        worm(game, 30, 100, 120);
        game._finale = { rows: [{ r: 5, holes: [15] }], ms: 0, beat: 0 };
        game._finaleWallBeat();                                    // hit #1: shoved to row 7, heading south
        game._finale.ms = -60000;                                  // (hold the wall: this is about the worm)
        for (let i = 0; i < 6; i++) {
            game.input.direction = { x: 0, y: -20 }; game.input.nextDirection = { x: 0, y: -20 };
            game.update(1000);                                     // drive straight back at it
            if (game.state.gameState !== 'PLAYING') break;
            expect(game.snake.head.y, `step ${i}`).toBeGreaterThan(solidRowUnder(game) * 20);
        }
        expect(game.state.score).toBeLessThan(19);                 // it cost a second shed to try
    });

    it('BL-013: with the floor behind you stamped shut, the wall gives — you are never left inside it', () => {
        const game = port0();
        game.state.upgrades.crumpleLevel = 1;
        worm(game, 15, 100, 120);
        for (let x = 20; x <= 360; x += 20) game.stamps.push({ x, y: 140, ttl: 9999, denied: true });
        game._finale = { rows: [{ r: 5, holes: [15] }], ms: 0, beat: 0 };
        game._finaleWallBeat();
        expect(game.state.gameState).toBe('PLAYING');
        expect(game._finaleWallCells().some(c => c.x === game.snake.head.x && c.y === game.snake.head.y)).toBe(false);
        expect(ledgerBalanced(game)).toBe(true);
    });
});

describe('BL-014: 2-Bit fits software — the Wilds hold the disks', () => {
    beforeEach(mountDom);

    const gen = (game, key, unlocked = {}) => {
        const [x, y] = key.split(',').map(Number);
        return game.worldManager.roomGenerator.generateRoom(x, y, { softwareFound: [], keysFound: [], ...unlocked }, game.worldManager);
    };
    const shelf = (game, name) => game.shopManager.vendors.bite.items.find(i => i.name === name);

    it('every disk lies in its room until it is picked up — Redline in Localhost itself', () => {
        const game = realGame();
        for (const id of Object.keys(SOFTWARE)) {
            const there = gen(game, SOFTWARE[id].room).npcs.filter(n => n.id === 'software');
            expect(there.map(n => n.soft), id).toEqual([id]);
            const gone = gen(game, SOFTWARE[id].room, { softwareFound: [id] }).npcs.filter(n => n.id === 'software');
            expect(gone.length, `${id} respawned`).toBe(0);
        }
        expect(SOFTWARE.redline.room).toBe('5,0');
    });

    it('picking a disk up is durable and mass-neutral — and does nothing until it is fitted', () => {
        const game = newGame();
        game.state.score = 5; game.growSnake(5);
        const disk = new NPC(120, 100, 20, 'software', []); disk.soft = 'pivot';
        game.npcs = [disk]; game.apple = { x: 300, y: 300 }; game.glitches = []; game.obstacles = [];
        game.snake.body = game.snake.body.map((_, i) => ({ x: 100 - i * 20, y: 100 }));
        const len = game.snake.body.length;
        step(game, { x: 20, y: 0 });
        expect(game.state.unlocked.softwareFound).toEqual(['pivot']);
        expect(game.npcs.length).toBe(0);
        expect(game.state.upgrades.pivot).toBe(false);            // found is not fitted
        expect(game.dialogManager.currentDialog.join(' ')).toContain('PIVOT OVERRIDE');
        finishDialog(game);
        expect(game.snake.body.length).toBe(len);
        expect(ledgerBalanced(game)).toBe(true);
    });

    it('his shelf refuses a row with no disk, and fits it for the fee once you bring one', () => {
        const game = newGame();
        game.state.score = 50; game.growSnake(50);
        const pivot = shelf(game, 'Pivot Override');
        game.shopManager.purchase(pivot);
        expect(game.state.upgrades.pivot).toBe(false);
        expect(game.state.score).toBe(50);                        // nothing charged

        game.state.unlocked.softwareFound = ['pivot', 'redline'];
        game.shopManager.purchase(pivot);
        expect(game.state.upgrades.pivot).toBe(true);
        expect(game.state.score).toBe(50 - pivot.price);
        expect(ledgerBalanced(game)).toBe(true);                  // spending Data still shrinks you
        const redline = shelf(game, 'Redline');
        game.shopManager.purchase(redline);
        expect(game.state.unlocked.redline).toBe(true);
        expect(redline.price).toBeLessThanOrEqual(5);             // "a small fee to install it"

        // Every upgrade he sells needs a disk — except the tier whose source is the mine.
        const noDisk = game.shopManager.vendors.bite.items.filter(i => !i.software).map(i => i.name);
        expect(noDisk).toEqual(['Data Compression II']);
        for (const i of game.shopManager.vendors.bite.items) if (i.software) expect(SOFTWARE[i.software], i.name).toBeTruthy();
    });

    it('the shelf SHOWS what is missing, in words — and offers what you have brought', () => {
        const game = newGame();
        game.state.score = 50;
        game.state.unlocked.softwareFound = ['redline'];
        game.shopManager.open('bite', () => {});
        const label = (name) => game.shopManager.rows.find(r => r.item.name === name).btn;
        expect(label('Pivot Override').innerText).toBe('NO DISK');
        expect(label('Pivot Override').disabled).toBe(true);
        expect(label('Redline').innerText).toContain('Fit');
        expect(label('Redline').disabled).toBe(false);
        game.shopManager.close();
    });

    it('2-Bit asks for the Redline disk as he sets up shop — once', () => {
        const game = realGame();
        const u = game.state.unlocked;
        u.borders = true; u.tailRider = true;
        game.worldManager.currentRoomX = 5; game.worldManager.currentRoomY = 0;
        game.snake.body = [{ x: 200, y: 200 }, { x: 180, y: 200 }];
        expect(game.checkBiteDropOff()).toBe(true);
        expect(game.dialogManager.currentDialog).toEqual([...TWO_BIT.dropOff, ...TWO_BIT.softwareAsk]);
        expect(u.softwareAsked).toBe(true);
        finishDialog(game);
        const said = [];
        game.dialogManager.start = (lines, cb) => { said.push(...lines); if (cb) cb(); };
        game.openBiteShop();
        expect(said.some(l => TWO_BIT.softwareAsk.includes(l))).toBe(false);
        game.shopManager.close();
    });

    it('a file already past the drop-off hears the ask at his stall — after the gossip, not instead of it', () => {
        const game = newGame();
        const said = [];
        game.dialogManager.start = (lines, cb) => { said.push(...lines); if (cb) cb(); };
        game.openBiteShop();
        expect(said).toEqual([...game.biteTopics[0], ...TWO_BIT.softwareAsk]);
        game.shopManager.close();
    });

    it('each resident you FREE knows where one disk is; once you have it they say something else', () => {
        const game = realGame();
        const u = game.state.unlocked;
        game.worldManager.currentRoomX = 5; game.worldManager.currentRoomY = 0;
        game.npcs = []; game.obstacles = []; game.glitches = [];
        RESIDENT_CLUES.forEach((id, i) => {
            game.carriedRefugee = `r${i}`;
            game.snake.body = [{ x: 200, y: 200 }, { x: 180, y: 200 }];
            game._deliverRefugee(false);
            const lines = game.dialogManager.currentDialog;
            expect(lines).toEqual([...INTAKE.free, ...SOFTWARE_CLUES[id].clue]);
            finishDialog(game);
        });
        // ...and again whenever you bump them — the 'found' line once it is in hand.
        const scannerFolk = game.npcs.find(n => n.id === 'citizen' && n.clue === 'scanner');
        game.npcCitizen(scannerFolk);
        expect(game.dialogManager.currentDialog.slice(-1)).toEqual(SOFTWARE_CLUES.scanner.clue);
        finishDialog(game);
        u.softwareFound = ['scanner'];
        game.npcCitizen(scannerFolk);
        expect(game.dialogManager.currentDialog.slice(-1)).toEqual(SOFTWARE_CLUES.scanner.found);
        finishDialog(game);

        // The regenerated town seats them with the same knowledge.
        const town = game.worldManager.roomGenerator.generateRoom(5, 0, { ...u, refugeesFreed: 5 }, game.worldManager);
        expect(town.npcs.filter(n => n.id === 'citizen').map(n => n.clue)).toEqual(RESIDENT_CLUES);
    });

    it('a resident sent to the MINES tells you nothing', () => {
        const game = realGame();
        game.worldManager.currentRoomX = 5; game.worldManager.currentRoomY = 0;
        game.carriedRefugee = 'r0';
        game.snake.body = [{ x: 200, y: 200 }, { x: 180, y: 200 }];
        game._deliverRefugee(true);
        const all = Object.values(SOFTWARE_CLUES).flatMap(c => [...c.clue, ...c.found]);
        expect(game.dialogManager.currentDialog.some(l => all.includes(l))).toBe(false);
    });

    it('every clue names the sector its disk is actually in', () => {
        expect(Object.keys(SOFTWARE_CLUES).sort()).toEqual([...RESIDENT_CLUES].sort());
        for (const id of RESIDENT_CLUES) {
            expect(SOFTWARE_CLUES[id].clue.join(' '), id).toContain(`[${SOFTWARE[id].room}]`);
            expect(SOFTWARE_CLUES[id].found.length, id).toBeGreaterThan(0);
        }
    });

    it('an old file keeps what it had fitted — no disk in the Wilds for it, nothing to re-buy', () => {
        const game = realGame();
        const old = game.serialize();
        delete old.unlocked.softwareFound;
        old.upgrades.pivot = true; old.upgrades.crumpleLevel = 2;
        old.unlocked.modulesFound = ['2,2'];                       // Redline, under the old rules
        game.applySave(old);
        expect([...game.state.unlocked.softwareFound].sort()).toEqual(['crumple', 'pivot', 'redline']);
        expect(gen(game, SOFTWARE.pivot.room, game.state.unlocked).npcs.some(n => n.id === 'software')).toBe(false);
        expect(gen(game, SOFTWARE.scanner.room, game.state.unlocked).npcs.some(n => n.id === 'software')).toBe(true);
    });
});

describe('BL-014 / BL-016: the world still holds together', () => {
    beforeEach(mountDom);

    it('every disk and key is reachable without a key or the Scanner; every lock has a key', () => {
        const wm = realGame().worldManager;
        const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
        const seen = new Set(['0,0']), queue = [[0, 0]];
        while (queue.length) {
            const [x, y] = queue.shift();
            for (const [dir, [dx, dy]] of Object.entries(DIRS)) {
                const key = wm.boundaryKey(x, y, dir);
                if (!wm.getWeakPoint(x, y, dir) || wm.scannerDoors.has(key) || wm.lockedDoors.has(key)) continue;
                const nk = `${x + dx},${y + dy}`;
                if (!seen.has(nk)) { seen.add(nk); queue.push([x + dx, y + dy]); }
            }
        }
        for (const id of Object.keys(SOFTWARE)) {
            const room = SOFTWARE[id].room;
            expect(seen.has(room), `${id} @ ${room}`).toBe(!LOCKED_ROOMS[room]); // (the Ledger is the locked one)
        }
        for (const k of KEY_ROOMS) expect(seen.has(k), `key @ ${k}`).toBe(true);
        // A locked room is sealed by its lock alone, and opens off a room you can reach.
        for (const k of Object.keys(LOCKED_ROOMS)) {
            expect(seen.has(k), `${k} is not actually locked off`).toBe(false);
            const [x, y] = k.split(',').map(Number);
            const doors = Object.keys(DIRS).filter(d => wm.getWeakPoint(x, y, d));
            expect(doors.length, `${k} has no door`).toBeGreaterThan(0);
            for (const d of doors) {
                expect(wm.isLocked(x, y, d)).toBe(true);
                expect(wm.scannerDoors.has(wm.boundaryKey(x, y, d))).toBe(false); // a hidden door is never a locked one
                expect(seen.has(`${x + DIRS[d][0]},${y + DIRS[d][1]}`)).toBe(true);
            }
        }
        expect(KEY_ROOMS.length).toBeGreaterThanOrEqual(wm.lockedDoors.size);
        // No two finds share a room.
        const rooms = [...Object.values(SOFTWARE).map(s => s.room), ...KEY_ROOMS,
            ...Object.keys(LOCKED_ROOMS).filter(k => LOCKED_ROOMS[k] !== 'software')];
        expect(new Set(rooms).size).toBe(rooms.length);
    });
});

describe('BL-015: the route map lives in the ribbon', () => {
    beforeEach(mountDom);

    it('draws on its own canvas — the play field gets none of it', () => {
        const game = newGame({ ctx: true });
        const u = game.state.unlocked;
        u.borders = true; u.mapModule = true;
        u.visitedRooms = ['0,0', '1,0', '2,0'];
        const board = recordingCtx(), map = recordingCtx();
        game.renderer.ctx = board; game.renderer.mapCtx = map;
        game.draw();
        expect(map.__ops.some(o => o.op === 'fillRect')).toBe(true);
        expect(board.__ops.some(o => o.op === 'fillText' && o.args[0] === 'ROUTE')).toBe(false);
        expect(document.getElementById('map-panel').classList.contains('hidden')).toBe(false);
        expect(badGeometry(map.__ops)).toEqual([]);
        expect(map.__ops.filter(o => o.op === 'save').length).toBe(map.__ops.filter(o => o.op === 'restore').length);
    });

    it('the panel stays hidden until there is a map to show', () => {
        const game = newGame({ ctx: true });
        game.renderer.mapCtx = recordingCtx();
        game.draw();
        expect(document.getElementById('map-panel').classList.contains('hidden')).toBe(true);
    });

    it('the pause menu no longer covers the map it annotates', () => {
        const game = newGame({ ctx: true });
        const u = game.state.unlocked;
        u.mapModule = true; u.mapPinsTool = true; u.pauseMenu = true;
        u.visitedRooms = ['0,0', '1,0'];
        game.mapPins['1,0'] = 0;
        game.state.gameState = 'PAUSED';
        const map = recordingCtx();
        game.renderer.mapCtx = map;
        game.draw();
        expect(map.__ops.some(o => o.op === 'fill' || o.op === 'stroke')).toBe(true); // the pin, drawn while paused
    });
});

describe('BL-016: keys and locked doors', () => {
    beforeEach(mountDom);

    // Standing just inside {3,-1}'s west door — the one into the Lock Ledger's room.
    const atLock = () => {
        const game = realGame();
        const u = game.state.unlocked;
        u.borders = true; u.tailRider = true; u.biteDroppedOff = true;
        game.worldManager.currentRoomX = 3; game.worldManager.currentRoomY = -1;
        game.apple = { x: 500, y: 300 }; game.glitches = []; game.npcs = []; game.obstacles = [];
        const wp = game.worldManager.getWeakPoint(3, -1, 'left');
        game.snake.body = [];
        for (let i = 0; i < 8; i++) game.snake.body.push({ x: 20 + i * 20, y: wp.start + 40 });
        game.state.score = 7;
        game.input.direction = { x: -20, y: 0 }; game.input.nextDirection = { x: -20, y: 0 };
        return game;
    };

    it("the Lock Ledger's room really is behind a lock", () => {
        const game = atLock();
        expect(game.worldManager.isLocked(3, -1, 'left')).toBe(true);
        expect(SOFTWARE.lockMap.room).toBe('2,-1');
    });

    it('without a key a locked door throws you back — at every gear, and nothing breaks', () => {
        for (const gear of [0, 2, 3]) {
            const game = atLock();
            const said = vi.spyOn(game.narrative, 'printMessage');
            game.gear = gear;
            game.update(1000);                                     // into the frame
            game.update(1000);                                     // against the door
            expect(game.state.gameState, `gear ${gear}`).toBe('PLAYING');
            expect(game.worldManager.currentRoomX).toBe(3);        // did not cross
            expect(game.worldManager.isLocked(3, -1, 'left')).toBe(true);
            expect(game.worldManager.getWallDamage(3, -1, 'left')).toBe(0);
            expect(game.input.direction).toEqual({ x: 20, y: 0 });
            expect(ledgerBalanced(game)).toBe(true);
            expect(said.mock.calls.filter(c => c[0] === LOCKED_DOOR).length).toBe(1);
            // ...and it only explains itself the first time.
            game.input.direction = { x: -20, y: 0 }; game.input.nextDirection = { x: -20, y: 0 };
            game.update(1000); game.update(1000);
            expect(said.mock.calls.filter(c => c[0] === LOCKED_DOOR).length).toBe(1);
        }
    });

    it('with a key it opens at a touch, keeps the key, and stays open — through a save, too', () => {
        const game = atLock();
        game.state.unlocked.keys = 2;
        game.update(1000);
        game.update(1000);
        expect(game.worldManager.currentRoomX).toBe(2);            // through, into the locked room
        expect(game.state.unlocked.keys).toBe(1);
        expect(game.worldManager.isLocked(3, -1, 'left')).toBe(false);
        expect(game.npcs.some(n => n.id === 'software' && n.soft === 'lockMap')).toBe(true); // what it was guarding

        const again = realGame();
        again.applySave(JSON.parse(JSON.stringify(game.serialize())));
        expect(again.worldManager.isLocked(3, -1, 'left')).toBe(false);
        expect(again.state.unlocked.keys).toBe(1);
        again.resetToNewGame();                                    // a new game locks it again
        expect(again.worldManager.isLocked(3, -1, 'left')).toBe(true);
        expect(again.state.unlocked.keys).toBe(0);
    });

    it('a key is picked up once: counted, shown on the ribbon, and gone from its room', () => {
        const game = realGame();
        const u = game.state.unlocked;
        u.ui = true;
        const [kx, ky] = KEY_ROOMS[0].split(',').map(Number);
        game.worldManager.currentRoomX = kx; game.worldManager.currentRoomY = ky;
        const room = game.worldManager.roomGenerator.generateRoom(kx, ky, u, game.worldManager);
        const key = room.npcs.find(n => n.id === 'key');
        expect(key).toBeTruthy();
        game.npcs = room.npcs;
        game.npcKey(key);
        expect(u.keys).toBe(1);
        expect(u.keysFound).toEqual([KEY_ROOMS[0]]);
        expect(document.getElementById('key-value').innerText).toBe('KEY x1');
        expect(game.dialogManager.currentDialog).toBeTruthy();    // the first one explains itself
        finishDialog(game);
        expect(game.worldManager.roomGenerator.generateRoom(kx, ky, u, game.worldManager).npcs.some(n => n.id === 'key')).toBe(false);

        const second = new NPC(100, 100, 20, 'key', []); second.roomKey = KEY_ROOMS[1];
        game.npcs = [second];
        game.npcKey(second);
        expect(u.keys).toBe(2);
        expect(game.dialogManager.currentDialog).toBeFalsy();     // ...the rest are just a beep
    });

    it('a locked vault holds three growth caches', () => {
        const game = realGame();
        const vault = Object.keys(LOCKED_ROOMS).find(k => LOCKED_ROOMS[k] === 'vault');
        const [x, y] = vault.split(',').map(Number);
        const room = game.worldManager.roomGenerator.generateRoom(x, y, {}, game.worldManager);
        expect(room.npcs.filter(n => n.id === 'datacache').length).toBe(3);
    });

    it('the Lock Ledger marks every door still locked on the route map — and only with it fitted', () => {
        const game = newGame({ ctx: true });
        const u = game.state.unlocked;
        u.mapModule = true; u.visitedRooms = ['0,0', '1,0'];
        const marks = () => {
            const map = recordingCtx();
            game.renderer.mapCtx = map;
            game.draw();
            return map.__ops.filter(o => o.op === 'strokeRect' && o.args[2] === 4 && o.args[3] === 4).length;
        };
        expect(marks()).toBe(0);
        u.lockMap = true;
        expect(marks()).toBe(game.worldManager.lockedDoors.size);
        game.worldManager.breakWall(3, -1, 'left');                // one opened
        expect(marks()).toBe(game.worldManager.lockedDoors.size - 1);
    });
});
