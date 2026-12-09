// THE SET-PIECE ENCOUNTERS — lifted off GameEngine so the engine core stays legible.
// These are mixed onto GameEngine.prototype (see Game.js), so `this` is the engine and
// every method keeps its exact call surface; nothing here changed behaviourally.
//
//   * Cadenza's DA CAPO Encore — the body-as-instrument music puzzle
//   * HUSH — the Encore-gated pursuit hazard at {9,4}
//   * Heur's Decontamination — in-room Breakout with your real body at {5,-1}
//   * The Ascent: Denny's Fall-Through {5,-2}, Gate's Override {5,-3}, Port 0 {5,-5}

import { ARCHITECT, CADENZA_ENCORE, HEUR, DENNY_REMATCH, GATE_OVERRIDE, GATE_FINALE, CARD_WORLD_LINES, HUSH_LABELS } from '../content/dialogue.js';

export const EncounterMethods = {

    // Lay out the 8-node ring (a rectangle centred in the room) and enter ENCORE. The ring
    // size (hw x hh cells) sets the emergent length gate: your body must drape the whole
    // perimeter to hold the full chord — a longer worm can, a short one can't (no length
    // check anywhere). Node index 5 (bottom-centre) is the dead note.
    startEncore() {
        // She begins to sing — the corruption can't hold a note in here. Any Glitches in her
        // room dissolve (a little shimmer) so the stage is clean for the performance.
        if (this.glitches && this.glitches.length) {
            this.spawnBurst(this.glitches);
            this.glitches = [];
        }
        const g = this.gridSize;
        const cols = Math.floor(this.canvas.width / g), rows = Math.floor(this.canvas.height / g);
        const ccx = Math.floor(cols / 2), ccy = Math.floor(rows / 2);
        const hw = Math.max(2, Math.min(6, ccx - 1));
        const hh = Math.max(2, Math.min(4, ccy - 1));
        const cells = [
            [ccx - hw, ccy - hh], [ccx, ccy - hh], [ccx + hw, ccy - hh], // top edge:  0,1,2
            [ccx + hw, ccy],                                             // right:      3
            [ccx + hw, ccy + hh], [ccx, ccy + hh], [ccx - hw, ccy + hh], // bottom:     4,5(dead),6
            [ccx - hw, ccy],                                             // left:       7
        ];
        const DEAD = 5;
        const nodes = cells.map(([cx, cy], i) => ({ index: i, x: cx * g, y: cy * g, dead: i === DEAD, sounding: false }));
        this._encorePrevSpeed = this.speed;
        this.speed = 110;   // a steady tempo; gear is locked out during the performance
        this.moveTimer = 0;
        // A mid-bounce Crumple unfold would grow you during the lap, so the performance
        // is length-neutral — but that fold is Data the player OWNS (the bounce already
        // docked the score for what it shed). Zeroing it here destroyed the mass while
        // the score kept it: phantom, spendable Data for bumping an NPC. HOLD it and
        // restore on either exit, exactly like _encorePrevSpeed.
        this._encorePrevUnfold = this.pendingUnfold;
        this.pendingUnfold = 0;
        this.encore = { nodes, nextIndex: 0, eaten: {}, phase: 1, crackFlash: 0, msg: '' };
        this.state.gameState = 'ENCORE';
    },

    // ENCORE move-tick: steer the head one cell per beat, clamped to the room (walls soft-
    // block — never kill, never cross). Length-neutral (no growth). Then resolve the nodes.
    updateEncore(dt) {
        if (!this.encore) { this.state.gameState = 'PLAYING'; return; }
        if (this.encore.crackFlash > 0) this.encore.crackFlash = Math.max(0, this.encore.crackFlash - dt);
        this.moveTimer += dt;
        if (this.moveTimer < this.speed) return;
        this.moveTimer = 0;
        this._tick++;
        this.input.updateDirection();
        const d = this.input.direction;
        if (d.x === 0 && d.y === 0) return;
        const nx = this.snake.head.x + d.x, ny = this.snake.head.y + d.y;
        // The soft wall is the WALL RING, not the canvas edge: the interior model keeps
        // every entity out of the outer cell, and a performance that let the head into
        // it handed you back to PLAYING (ESC) standing inside the wall band.
        const lo = this.state.unlocked.borders ? this.gridSize : 0;
        const hiX = this.state.unlocked.borders ? this.ringRight : this.canvas.width;
        const hiY = this.state.unlocked.borders ? this.ringBottom : this.canvas.height;
        if (nx < lo || nx >= hiX || ny < lo || ny >= hiY) return; // wall: hold position
        this.snake.move(d, this.canvas.width, this.canvas.height, false);
        this.shrinkOrUnfold(); // pop the tail — a performance never grows you
        this._encoreProcess();
    },

    // Resolve the ring after a step: which nodes are sounding (a body segment covers them),
    // did the head strike the next note (or break the take), did the chord finally hold.
    _encoreProcess() {
        const e = this.encore;
        if (!e) return;
        const verse = !!this.state.unlocked.lostVerseFound;
        const covers = (n) => this.snake.body.some(s => s.x === n.x && s.y === n.y);
        for (const n of e.nodes) n.sounding = !!e.eaten[n.index] && covers(n);

        const head = this.snake.head;
        const hn = e.nodes.find(n => n.x === head.x && n.y === head.y);
        if (hn) {
            if (hn.index === e.nextIndex) {
                if (hn.dead && !verse) { this.exitEncore('needverse'); return; } // the hole in the song
                e.eaten[hn.index] = true;
                hn.sounding = true; // the head is on it
                this.audio.playEncoreNote(hn.index);
                e.nextIndex++;
                if (e.nextIndex === 3) e.phase = 2;
                else if (e.nextIndex === 5) e.phase = 3;
                if (e.nextIndex >= e.nodes.length) {
                    // the take completes only if the WHOLE chord is still ringing at once
                    if (e.nodes.every(n => n.sounding)) { this._encoreFinale(); return; }
                    this._encoreCrack('sustain'); return;
                }
            } else if (hn.index > e.nextIndex) {
                this._encoreCrack('order'); return; // struck a note out of turn
            }
            // hn.index < nextIndex: re-touching an already-sung note — harmless
        }
        // Dropped sustain: any note you've already sung has fallen silent (body slid off it).
        for (const n of e.nodes) {
            if (e.eaten[n.index] && !n.sounding) { this._encoreCrack('sustain'); return; }
        }
    },

    // A broken take — non-lethal. Reset the sequence; she re-sings from the top (da capo).
    _encoreCrack(reason) {
        const e = this.encore;
        e.nextIndex = 0;
        e.eaten = {};
        for (const n of e.nodes) n.sounding = false;
        e.crackFlash = 500;
        e.phase = 1;
        e.msg = reason === 'sustain' ? 'THE CHORD DROPPED — DA CAPO' : 'OUT OF ORDER — DA CAPO';
        this.audio.playCrack();
    },

    // The whole chord held at once: Cadenza seals the Locked Groove — Music Layer 1 is live.
    _encoreFinale() {
        this.encore = null;
        this.speed = this._encorePrevSpeed || 100;
        this.pendingUnfold = this._encorePrevUnfold || 0; // the held fold comes back (it is paid-for mass)
        this._encorePrevUnfold = 0;
        this.state.unlocked.encoreComplete = true;
        this.state.unlocked.cadenzaFound = true;
        this.saveManager.markEncoreUnlocked(); // global: unlocks her title-screen cameo + the Void Ambient
        if ((this.state.unlocked.musicLayer || 0) < 1) this.state.unlocked.musicLayer = 1;
        this._auditionLayer = null; // a real boot ends any dev preview (M) — the true layer plays
        this.audio.setMusicLayer(this.state.unlocked.musicLayer); // Cadenza's Locked Groove — Layer 1
        this.state.gameState = 'DIALOG';
        this.dialogManager.start(CADENZA_ENCORE.success, () => {
            this.state.gameState = 'PLAYING';
            if (ARCHITECT.encoreBoot) this.narrative.printMessage(ARCHITECT.encoreBoot);
        });
    },

    // Leave the performance without finishing: 'needverse' points you to the Wilds; 'left'
    // (ESC) just drops back to play so you can grow a longer body and return.
    exitEncore(reason) {
        this.encore = null;
        this.speed = this._encorePrevSpeed || 100;
        this.pendingUnfold = this._encorePrevUnfold || 0; // the held fold comes back (it is paid-for mass)
        this._encorePrevUnfold = 0;
        if (reason === 'needverse') {
            this.state.gameState = 'DIALOG';
            this.dialogManager.start(CADENZA_ENCORE.needVerse, () => { this.state.gameState = 'PLAYING'; });
        } else {
            this.state.gameState = 'PLAYING';
        }
    },

    // Snapshot for the Renderer's encore overlay (nodes + progress + a broken-take flash).
    getEncoreRenderState() {
        const e = this.encore;
        return {
            nodes: e.nodes.map(n => ({ x: n.x, y: n.y, index: n.index, dead: n.dead, sounding: n.sounding, eaten: !!e.eaten[n.index] })),
            nextIndex: e.nextIndex,
            total: e.nodes.length,
            phase: e.phase,
            crackFlash: e.crackFlash,
            msg: e.msg,
            verse: !!this.state.unlocked.lostVerseFound,
        };
    },

    updateHush() {
        const lm = this.worldManager.landmarks.hush;
        if (this.worldManager.currentRoomX !== lm.x || this.worldManager.currentRoomY !== lm.y) return;
        const hush = this.npcs.find(n => n.id === 'hush');
        if (!hush) return;
        if ((this.state.unlocked.musicLayer || 0) >= 1) { hush.dormant = true; return; }
        hush.dormant = false;
        if (hush.stun > 0) { hush.stun--; return; }
        const g = this.gridSize;
        const head = this.snake.head;
        const dx = Math.sign(head.x - hush.x) * g;
        const dy = Math.sign(head.y - hush.y) * g;
        const tries = Math.abs(head.x - hush.x) >= Math.abs(head.y - hush.y)
            ? [[dx, 0], [0, dy]] : [[0, dy], [dx, 0]];
        for (const [mx, my] of tries) {
            if (mx === 0 && my === 0) continue;
            const nx = hush.x + mx, ny = hush.y + my;
            if (nx < 0 || ny < 0 || nx >= this.canvas.width || ny >= this.canvas.height) continue;
            if ((this.obstacles || []).some(o => o.x === nx && o.y === ny)) continue;
            if ((this.glitches || []).some(gl => gl.x === nx && gl.y === ny)) continue; // never COVER corruption (a hidden hazard)
            if (this.apple && this.apple.x === nx && this.apple.y === ny) continue;
            if (this.npcs.some(n => n !== hush && n.x === nx && n.y === ny)) continue;
            if (this.snake.head.x === nx && this.snake.head.y === ny) continue; // never ON the head
            hush.notch = { dx: Math.sign(mx), dy: Math.sign(my) };
            hush.x = nx; hush.y = ny;
            break;
        }
        this._hushClamp(hush);
    },

    // The CLAMP: HUSH overlapping any body segment bites two segments (and two Data —
    // coupled) off the tail, then stalls two ticks so it can't chain-clamp every step.
    _hushClamp(hush) {
        if (hush.dormant || hush.stun > 0) return;
        const onBody = this.snake.body.some(s => s.x === hush.x && s.y === hush.y);
        if (!onBody) return;
        let clamped = 0;
        for (let d = 0; d < 2; d++) {
            if (this.snake.shrink(this.riderCount)) clamped++;
        }
        if (clamped > 0) {
            this.state.score = Math.max(0, this.state.score - clamped);
            this.refreshScore();
            this.changeGear(0);
            this.audio.playCorruptHit(); // reused: corruption's bite (no new sound, no new cause)
        }
        hush.stun = 2;
    },

    // Head-on into HUSH: dormant, it's a soft bump (a coil at rest); awake, walking
    // into the clamp is a clamp.
    npcHush(npc) {
        if ((this.state.unlocked.musicLayer || 0) >= 1 || npc.dormant) {
            this.audio.playDenied();
            return;
        }
        this._hushClamp(npc);
    },

    // --- HEUR'S DECONTAMINATION — tuning ------------------------------------------------
    // All playtest placeholders, Gate-style.
    get HEUR_PING_MS() { return 150; },  // ms per ping step — ITS OWN CLOCK, not your gearbox
    get HEUR_SEALS() { return 3; },      // hits it takes to break Heur himself
    // ARMING. A seal only breaks while the ping is still carrying YOUR contact. Without
    // this a parked player still won on a lucky orbit — measured, 106 steps with the worm
    // in a corner — which would leave the paddle optional all over again. It is also the
    // written fiction: "I scan. You block." His ping can only flag his own database once
    // it is carrying your signature. 16 steps is just over the bay's longest direct shot,
    // so a clean throw always arrives armed and an aimless rattle never does.
    get HEUR_HOT() { return 16; },
    get HEUR_BLOCK() { return 3; },      // BL-022: 3x3 signature blocks in two rows (back + front shield)
    get HEUR_GAP() { return 2; },        // clear cells between blocks — always a lane the head fits
    get HEUR_FORM_STEPS() { return 8; }, // ping steps a WRITTEN block stays an outline (1.2s) before it sets
    get HEUR_WRITE_MAX() { return 6; },  // most written blocks alive at once
    get HEUR_WRITE_COOL() { return 6; }, // ping steps before the far wall can trigger another
    // Spin by struck segment: catch the ping nearer the HEAD and it comes off flatter.
    // Since the head is the lethal end, the dangerous end is also the powerful end — and
    // body length becomes the difficulty knob with no `length >= N` check anywhere: a worm
    // under 4 segments physically cannot produce anything but 45 degrees.
    _heurSpin(i) { return i <= 2 ? 3 : i <= 4 ? 2 : i <= 7 ? 1 : 0; },

    startHeurFight(entryDir) {
        const g = this.gridSize;
        const cols = Math.floor(this.canvas.width / g), rows = Math.floor(this.canvas.height / g);
        this.state.unlocked.bayRoom = { x: this.worldManager.currentRoomX, y: this.worldManager.currentRoomY };
        // Decontamination: the bay is swept clean of the room's own hazards so the arena
        // is just you, the ping, and Heur's database.
        this.glitches = [];
        this.obstacles = [];
        // Orientation: you were heading `entryDir`; the FAR wall (bricks + the far door
        // that opens on a win) is that way, and `goal` is the ENTRY wall you came in
        // through — the one door you may always retreat back out of (see crossBorder).
        const far = entryDir || 'right';
        const goal = { up: 'down', down: 'up', left: 'right', right: 'left' }[far];
        this.speed = this.baseSpeed;
        this.moveTimer = 0;
        this.gear = 0;
        this.heur = {
            cols, rows, far, goal,
            bricks: this._heurBuildBricks(cols, rows, far),
            ping: { c: 0, r: 0, sc: 0, sr: 0, k: 0, axis: 'h', phase: 0, hot: 0 },
            brickHits: 0, tick: 0, warnHead: false, pingMs: 0,
            writeCool: 0, notice: 0,
            sealedDoors: this._heurSealedDoors(goal),
        };
        this._heurLaunchPing();
        // Keep the player in play (PLAYING); the seal (crossBorder) + the ping run in the
        // normal move-tick. Speak the intercept if it hasn't played yet (called from the
        // intercept dialog's onComplete, so it already has).
    },

    // Build Heur's signature database: ONE band of big blocks a couple of cells in from
    // the far wall, spanning the cross-axis, with Heur's own block at its centre.
    //
    // BLOCKS ARE HEUR_BLOCK CELLS SQUARE (owner, BUGLOG BL-010: "so that the blocks are
    // easier to hit"). They were single cells in a two-line comb — forty-six one-cell
    // targets for a ball that moves a cell at a time. A block is { c, r, w, h, hp, heur }:
    // (c, r) its top-left cell, w/h its size (absent = 1, which is what the older tests
    // and any hand-built block still mean).
    _heurBuildBricks(cols, rows, far) {
        const bricks = [];
        const S = this.HEUR_BLOCK, pitch = S + this.HEUR_GAP;
        const horizontal = (far === 'left' || far === 'right');
        const span = horizontal ? rows : cols;   // the axis the band runs along
        const deep = horizontal ? cols : rows;   // the axis you approach it on
        const d0 = (far === 'right' || far === 'down') ? deep - 2 - S : 2;
        const dFront = (far === 'right' || far === 'down') ? d0 - pitch : d0 + pitch;
        // Heur sits dead centre in the back row; the database flanks him at block pitch,
        // AND a front shield row of 3x3 blocks sits directly in front of him (BL-022).
        const mid = Math.floor(span / 2) - Math.floor(S / 2);
        const slots = [];
        for (let x = mid; x >= 2; x -= pitch) slots.unshift(x);
        for (let x = mid + pitch; x + S <= span - 2; x += pitch) slots.push(x);
        const at = (x, depth = d0) => (horizontal ? { c: depth, r: x } : { c: x, r: depth });
        const clearAt = (x, depth = d0) => {
            const p = at(x, depth);
            return this._heurSpotClear(p.c, p.r, S, S, 1);
        };
        // Heur first: he is the win condition, so he takes the free back-row slot nearest centre.
        const heurSlot = [...slots].sort((p, q) => Math.abs(p - mid) - Math.abs(q - mid)).find(x => clearAt(x, d0));
        for (const x of slots) {
            const isHeur = x === (heurSlot === undefined ? mid : heurSlot);
            if (!isHeur && !clearAt(x, d0)) continue;
            bricks.push({ ...at(x, d0), w: S, h: S, hp: isHeur ? this.HEUR_SEALS : 1, heur: isHeur, row: 0 });
        }
        // Front shield row in front of Heur and his flanking columns (if room is deep enough).
        if (dFront >= 2 && dFront + S <= deep - 4) {
            const hAnchor = heurSlot === undefined ? mid : heurSlot;
            const shieldSlots = slots.filter(x => Math.abs(x - hAnchor) <= pitch * 2);
            for (const x of shieldSlots) {
                if (!clearAt(x, dFront)) continue;
                bricks.push({ ...at(x, dFront), w: S, h: S, hp: 1, heur: false, shield: true, row: 1 });
            }
        }
        return bricks;
    },

    // Is a w x h block at (c, r) clear of the worm — every segment, with `pad` cells of
    // margin, plus the next `lane` cells the head is about to drive down?
    _heurSpotClear(c, r, w, h, pad = 0, lane = 8) {
        const g = this.gridSize;
        const inside = (x, y) => x >= c - pad && x < c + w + pad && y >= r - pad && y < r + h + pad;
        if (this.snake.body.some(s => inside(s.x / g, s.y / g))) return false;
        const d = this.input.direction, hd = this.snake.head;
        const dx = Math.sign(d.x), dy = Math.sign(d.y);
        if (dx !== 0 || dy !== 0) {
            for (let n = 1; n <= lane; n++) if (inside(hd.x / g + dx * n, hd.y / g + dy * n)) return false;
        }
        return true;
    },

    // The block covering cell (c, r), if any. `solidOnly` skips one still being written.
    _heurBrickAt(c, r, solidOnly = true) {
        return this.heur.bricks.find(b => (!solidOnly || !(b.forming > 0))
            && c >= b.c && c < b.c + (b.w || 1) && r >= b.r && r < b.r + (b.h || 1));
    },

    // THE DELETION PROTOCOL (owner, BUGLOG BL-010 C). A scan that reaches the FAR wall got
    // past you and past the database: nothing blocked it. Heur answers by writing one
    // more signature block somewhere on the field. So the database you break is also the
    // door you open for him — an unblocked ping makes the room smaller.
    //
    // What keeps that inside the law (no unavoidable death, telegraph before lethal):
    //   * a written block is an OUTLINE first (HEUR_FORM_STEPS of the ping's own clock)
    //     and does not set while the worm or the ping is inside it;
    //   * it never lands on the worm, beside it, or in the lane the head is driving down;
    //   * blocks keep HEUR_GAP cells between them, so there is always a way round;
    //   * nothing is written near the retreat door — REAR EGRESS REMAINS OPEN stays true;
    //   * at most HEUR_WRITE_MAX are alive at once.
    _heurWrite() {
        const h = this.heur;
        if (!h || h.writeCool > 0) return;
        h.writeCool = this.HEUR_WRITE_COOL;
        const u = this.state.unlocked;
        // He says it once, in the terminal (which stops the fight so it can be read).
        // After that the ribbon carries it — a log per block would freeze every volley.
        if (!u.heurDeletionTold) { u.heurDeletionTold = true; this.narrative.printMessage(HEUR.deletion); }
        const spot = this._heurWriteSpot();
        if (!spot) return;
        const S = this.HEUR_BLOCK;
        h.bricks.push({ c: spot.c, r: spot.r, w: S, h: S, hp: 1, heur: false, written: true, forming: this.HEUR_FORM_STEPS });
        h.notice = 14; // ping steps the ribbon holds the notice (~2s)
        this.audio.playMaterialize();
    },

    _heurWriteSpot() {
        const h = this.heur;
        if (h.bricks.filter(b => b.written).length >= this.HEUR_WRITE_MAX) return null;
        const S = this.HEUR_BLOCK, G = this.HEUR_GAP, keep = 5;
        const lo = { c: 2, r: 2 }, hi = { c: h.cols - 2 - S, r: h.rows - 2 - S };
        if (h.goal === 'down') hi.r -= keep; else if (h.goal === 'up') lo.r += keep;
        else if (h.goal === 'right') hi.c -= keep; else lo.c += keep;
        if (hi.c < lo.c || hi.r < lo.r) return null;
        for (let n = 0; n < 40; n++) {
            const c = lo.c + Math.floor(Math.random() * (hi.c - lo.c + 1));
            const r = lo.r + Math.floor(Math.random() * (hi.r - lo.r + 1));
            const crowded = h.bricks.some(b => c < b.c + (b.w || 1) + G && c + S + G > b.c
                && r < b.r + (b.h || 1) + G && r + S + G > b.r);
            if (crowded || !this._heurSpotClear(c, r, S, S, 2)) continue;
            return { c, r };
        }
        return null;
    },

    // The doors Heur has sealed for the fight: every door of the bay except the one you
    // came in by. Collision already treats them as a non-lethal bonk (_ringGuard); this
    // is so the Renderer can SHOW that (owner, BL-010 B). A hidden Scanner door gets no
    // barrier — a plate over it would point straight at it.
    _heurSealedDoors(goal) {
        const rx = this.worldManager.currentRoomX, ry = this.worldManager.currentRoomY;
        const out = [];
        for (const dir of ['up', 'down', 'left', 'right']) {
            if (dir === goal) continue;
            const wp = this.worldManager.getWeakPoint(rx, ry, dir);
            if (wp && this.worldManager.isWeakPointRevealed(rx, ry, dir)) out.push({ dir, start: wp.start, end: wp.end });
        }
        return out;
    },

    // Launch the ping from just in front of the bricks, heading toward the player (the
    // goal wall) on a diagonal.
    _heurLaunchPing() {
        const h = this.heur;
        const horizontal = (h.far === 'left' || h.far === 'right');
        const toGoalC = h.goal === 'left' ? -1 : h.goal === 'right' ? 1 : 0;
        const toGoalR = h.goal === 'up' ? -1 : h.goal === 'down' ? 1 : 0;
        const hasShield = h.bricks.some(b => b.shield);
        const front = hasShield
            ? 2 + 2 * this.HEUR_BLOCK + this.HEUR_GAP + 1
            : 2 + this.HEUR_BLOCK + 1; // one clear cell in front of the frontmost row
        if (horizontal) {
            h.ping.c = h.far === 'right' ? h.cols - 1 - front : front;
            h.ping.r = Math.floor(h.rows / 2);
            h.ping.sc = toGoalC; h.ping.sr = 1;
        } else {
            h.ping.r = h.far === 'down' ? h.rows - 1 - front : front;
            h.ping.c = Math.floor(h.cols / 2);
            h.ping.sr = toGoalR; h.ping.sc = 1;
        }
        h.ping.k = 0; h.ping.axis = horizontal ? 'h' : 'v'; h.ping.phase = 0;
    },

    // ONE step of the ping's travel, as a grid pattern rather than a pure diagonal.
    // k = 0 is 45 degrees; k = 1,2,3 give 2:1, 3:1, 4:1 — `k` straight steps along `axis`
    // for every diagonal one. Always exactly ONE CELL PER STEP whatever the angle, so the
    // reaction window is a fixed number of milliseconds at every heading. That constant
    // window is what makes a lethal head legal.
    //
    // It also breaks the old orbit lock. The ping used to move strictly diagonally and its
    // vector was only ever negated, so (c+r) parity was invariant and the ball lived in a
    // finite state space — measured, it settled into closed orbits that missed the
    // survivors and then nothing changed again for 200,000 steps. The straight steps flip
    // parity, so no orbit is permanent.
    _heurStepVec() {
        const p = this.heur.ping;
        if (p.k === 0 || p.phase >= p.k) return [p.sc, p.sr];
        return p.axis === 'h' ? [p.sc, 0] : [0, p.sr];
    },

    _heurAdvancePhase() {
        const p = this.heur.ping;
        p.phase = (p.phase + 1) % (p.k + 1);
    },

    // Advance the ping on ITS OWN wall clock. It used to ride the move-tick, so shifting
    // gear made the ball faster — measured at 10 steps/sec in gear 0 against 33 in gear 3,
    // from a single direction tap. Same mistake the ambient world movers had. Now your
    // gearbox is an evasion tool inside the fight and nothing more.
    _heurTick(dt = 0) {
        const h = this.heur;
        if (!h) return;
        h.pingMs += dt;
        if (h.pingMs < this.HEUR_PING_MS) return;
        h.pingMs = 0;
        h.tick++;
        if (h.ping.hot > 0) h.ping.hot--; // the signature cools as it travels
        if (h.writeCool > 0) h.writeCool--;
        if (h.notice > 0) h.notice--;
        // A written block sets when its outline has run down — and not before the worm
        // and the ping are both out of it (it holds at the last step until they are).
        for (const b of h.bricks) {
            if (!(b.forming > 0)) continue;
            const pingIn = h.ping.c >= b.c && h.ping.c < b.c + b.w && h.ping.r >= b.r && h.ping.r < b.r + b.h;
            if (b.forming > 1 || (!pingIn && this._heurSpotClear(b.c, b.r, b.w, b.h, 0, 2))) b.forming--;
        }
        {
            if (this._heurPingStep()) return; // the win consumed the fight
        }
        // read-head proximity warning (deaf-legible outline flash on the head cell)
        const g = this.gridSize;
        const hc = this.snake.head.x / g, hr = this.snake.head.y / g;
        h.warnHead = Math.max(Math.abs(h.ping.c - hc), Math.abs(h.ping.r - hr)) <= 2;
    },

    // Classify a cell for the ping: null = free, or a reflector {wall} | {brick} | {head}
    // | {body}. The ping is CONTAINED — every wall (all four) reflects it. It cannot leave
    // the sealed bay; only breaking the whole database opens the far door. So there is no
    // "lose" — if you can't break through you simply don't progress, and can retreat the
    // way you came (see crossBorder's Heur seal).
    // Classify a cell for the ping: null = free, or a reflector {wall} | {brick} | {head}
    // | {body, i}. `i` is the struck segment's index from the head — the ping's spin reads
    // it, which is how "aim with your body" finally becomes true.
    //
    // A body segment SHIELDS a brick on the same cell — EXCEPT Heur's own. He is the
    // scanner; he does not get to hide behind the thing he is scanning, and letting him
    // would make the win condition silently unreachable while you stood on him.
    _heurClassify(c, r) {
        const h = this.heur, g = this.gridSize;
        // (`side` names WHICH wall — the far one triggers the Deletion Protocol.)
        if (c < 0) return { wall: true, side: 'left' };
        if (c >= h.cols) return { wall: true, side: 'right' };
        if (r < 0) return { wall: true, side: 'up' };
        if (r >= h.rows) return { wall: true, side: 'down' };
        const brick = this._heurBrickAt(c, r);
        if (brick && brick.heur) return { brick };
        const px = c * g, py = r * g;
        if (this.snake.head.x === px && this.snake.head.y === py) return { head: true };
        const i = this.snake.body.findIndex((s, n) => n > 0 && s.x === px && s.y === py);
        if (i > 0) return { body: true, i };
        if (brick) return { brick };
        return null;
    },

    _heurPingStep() {
        const h = this.heur;
        const c = h.ping.c, r = h.ping.r;
        const [dc, dr] = this._heurStepVec();
        const hCell = dc !== 0 ? this._heurClassify(c + dc, r) : null;
        const vCell = dr !== 0 ? this._heurClassify(c, r + dr) : null;
        const dCell = (dc !== 0 && dr !== 0) ? this._heurClassify(c + dc, r + dr) : null;

        // Reflect off any solid neighbour (wall / brick / body), applying its effect.
        let nsc = h.ping.sc, nsr = h.ping.sr, hit = null;
        if (hCell) { nsc = -h.ping.sc; hit = hCell; }
        if (vCell) { nsr = -h.ping.sr; hit = vCell; }
        if (!hCell && !vCell && dCell) { nsc = -h.ping.sc; nsr = -h.ping.sr; hit = dCell; }

        if (hCell) this._heurApplyHit(hCell);
        if (this.heur && vCell) this._heurApplyHit(vCell);      // the win (or a death) may have fired above
        if (this.heur && !hCell && !vCell && dCell) this._heurApplyHit(dCell);
        if (!this.heur) return true;

        h.ping.sc = nsc; h.ping.sr = nsr;
        // SPIN: a body strike re-angles the ping off the struck segment's index, and the
        // tangent (the axis that did NOT flip) is the one the extra straight steps run on.
        if (hit && hit.body) {
            h.ping.k = this._heurSpin(hit.i);
            h.ping.axis = hCell ? 'v' : 'h';
            h.ping.phase = 0;
        }

        // ADVANCE — but classify the DESTINATION first. The old code assumed "the
        // reflected direction points away from the block, so it's safe", which only holds
        // when BOTH components flipped. On a single-axis reflection the destination was
        // never tested, so the ping could land inside a live brick or on the head with no
        // hit ever firing.
        const [ndc, ndr] = this._heurStepVec();
        const dest = this._heurClassify(c + ndc, r + ndr);
        if (dest) {
            this._heurApplyHit(dest);   // spend the tick in place rather than enter a solid
            if (!this.heur) return true;
            this._heurAdvancePhase();
            return false;
        }
        h.ping.c = c + ndc; h.ping.r = r + ndr;
        this._heurAdvancePhase();
        return false;
    },

    _heurApplyHit(cell) {
        const h = this.heur;
        if (!h) return;
        if (cell.brick) {
            const b = cell.brick;
            b.hp = (b.hp || 1) - 1;
            if (b.heur) {
                // HIS OWN SIGNATURE. No longer locked behind clearing the database — he
                // IS the win condition, and every seal is a countdown the player can read.
                // But it only counts if the ping is ARMED (see HEUR_HOT): a ball that has
                // been rattling off walls carries no signature to flag him with.
                if (!(h.ping.hot > 0)) { b.hp += 1; this.audio.playDoot(); return; } // refused
                h.ping.hot = 0;          // the strike spends your signature
                this.audio.playCrash();
                if (b.hp <= 0) { h.bricks = h.bricks.filter(x => x !== b); this._heurWin(); }
                return;
            }
            if (b.hp <= 0) h.bricks = h.bricks.filter(x => x !== b);
            h.brickHits++;
            this.audio.playCrack();
            return;
        }
        if (cell.head) {
            // THE READ-HEAD. Owner's call: this hits exactly like a wall. The head is a
            // one-cell target and the ping steps on a fixed 150ms clock, so being caught
            // by it means you drove into it. die('border') routes through the Crumple
            // Buffer for free, same contract as Gate's ring (_gate3Collide).
            this.audio.playCorruptHit();
            this.die('heur');
            return;
        }
        if (cell.body) {
            h.ping.hot = this.HEUR_HOT; // ARMED — it now carries your signature
            this.audio.playDoot();
            return;
        }
        // BL-022: Letting the Ping get past your paddle and hit the wall OPPOSITE Heur
        // (h.goal) triggers the Deletion Protocol penalty (+1 signature block on field).
        if (cell.wall && cell.side === h.goal) this._heurWrite();
    },

    // Head into a brick — Heur's or an ordinary signature — is a WALL TOUCH (owner).
    // Checked from the move-tick after the head has moved, exactly like _gate3Collide.
    // This is also what makes the database a real barrier: you cannot swim through it.
    _heurCollide() {
        const h = this.heur;
        if (!h || !h.bricks.length) return false;
        const g = this.gridSize;
        const hd = this.snake.head;
        if (!this._heurBrickAt(hd.x / g, hd.y / g)) return false;
        this.die('heur', { steppedOn: true }); // the head is ON the brick: a bounce backs it out
        return true;
    },

    _heurWin() {
        const u = this.state.unlocked;
        const rx = this.worldManager.currentRoomX, ry = this.worldManager.currentRoomY;
        const far = this.heur.far;
        this.heur = null; // seal lifts
        u.purgeComplete = true;
        // Open the FAR DOOR — the wall you were heading toward — as a real, breached
        // doorway you walk straight out of.
        this.worldManager.openScriptedDoor(rx, ry, far);
        // The Architect escalates: the north-spine rematch posts arm (their cached rooms
        // regenerate with the enforcers deployed).
        for (const key of ['5,-2', '5,-3']) delete this.worldManager.rooms[key];
        this.state.gameState = 'DIALOG';
        this.dialogManager.start(HEUR.win, () => {
            this.state.gameState = 'PLAYING';
            this.narrative.printMessage(ARCHITECT.purgeAudit);
        });
    },

    getHeurRenderState() {
        const h = this.heur;
        return {
            cols: h.cols, rows: h.rows, far: h.far, goal: h.goal,
            // dc/dr are the ping's CURRENT step (its notch), derived from the pattern.
            ping: (() => { const [dc, dr] = this._heurStepVec(); return { c: h.ping.c, r: h.ping.r, dc, dr, hot: h.ping.hot }; })(),
            bricks: h.bricks.map(b => ({ c: b.c, r: b.r, w: b.w || 1, h: b.h || 1, heur: b.heur, hp: b.hp, forming: b.forming > 0 })),
            bricksLeft: h.bricks.length, warnHead: h.warnHead,
            sealedDoors: h.sealedDoors || [],
            seals: (h.bricks.find(b => b.heur) || { hp: 0 }).hp, // the real objective readout
        };
    },

    // A shared axis-priority pursuit step (Gate's interchange chase). Blocked by the
    // worm, furniture, stamps, other NPCs — and optionally corruption.
    _pursueHead(npc, opts = {}) {
        const g = this.gridSize;
        const head = this.snake.head;
        const dx = Math.sign(head.x - npc.x) * g;
        const dy = Math.sign(head.y - npc.y) * g;
        const tries = Math.abs(head.x - npc.x) >= Math.abs(head.y - npc.y)
            ? [[dx, 0], [0, dy]] : [[0, dy], [dx, 0]];
        for (const [mx, my] of tries) {
            if (mx === 0 && my === 0) continue;
            const nx = npc.x + mx, ny = npc.y + my;
            if (nx < 0 || ny < 0 || nx >= this.canvas.width || ny >= this.canvas.height) continue;
            if (this._cellBlocked(nx, ny)) continue;
            if (opts.avoidGlitches && (this.glitches || []).some(gl => gl.x === nx && gl.y === ny)) continue;
            if (this.npcs.some(n => n !== npc && n.x === nx && n.y === ny)) continue;
            npc.notch = { dx: Math.sign(mx), dy: Math.sign(my) };
            npc.x = nx; npc.y = ny;
            return;
        }
    },

    // Bumping a pursuing/guarding Gate: a SCUFFLE, not an arrest — three segments and
    // three Data (coupled), he's knocked back along your heading and stalls a beat.
    // The pressure valve: you can always fight through him, at a price.
    // PORT 0's win condition: reaching Gate ENDS the fight. (It used to run the generic
    // scuffle, which would have charged you 3 segments for winning.) Elsewhere — the
    // Override's ring — a bump is still a scuffle.
    npcGateFinal(npc) {
        if (this.worldManager.currentRoomX === 5 && this.worldManager.currentRoomY === -5
            && !this.state.unlocked.finaleDone) {
            this._finaleParadox(npc);
            return;
        }
        this.npcGateScuffle(npc);
    },

    npcGateScuffle(npc) {
        let shed = 0;
        for (let i = 0; i < 3; i++) { if (this.snake.shrink(this.riderCount)) shed++; }
        this.state.score = Math.max(0, this.state.score - shed);
        this.refreshScore();
        this.changeGear(0);
        this.audio.playCrash();
        const d = this.input.direction;
        const g = this.gridSize;
        // Grid-aligned clamp (the canvas need not be a grid multiple — a raw width-g
        // clamp would park him OFF-grid where every cell-equality check misses him).
        const maxX = Math.floor((this.canvas.width - 1) / g) * g;
        const maxY = Math.floor((this.canvas.height - 1) / g) * g;
        const nx = Math.max(0, Math.min(maxX, npc.x + Math.sign(d.x) * 3 * g));
        const ny = Math.max(0, Math.min(maxY, npc.y + Math.sign(d.y) * 3 * g));
        // Never knock him ONTO anything — furniture, corruption, the worm, the apple, a
        // stamp, or another NPC. A blocked knockback just leaves him where he stands.
        // (The old warning here — that shoving Gate onto a Glitch could fire the finale
        // by accident — is obsolete: the finale keys on you REACHING him, not on
        // corruption. Kept blocked anyway; a boss inside the scenery is still a bug.)
        const blocked = this._moverBlocked(nx, ny)
            || this.npcs.some(n => n !== npc && n.x === nx && n.y === ny);
        if (!blocked) { npc.x = nx; npc.y = ny; }
        npc.stun = 3;
    },

    // The Fall-Through — Denny's rematch ({5,-2}), v3 per playtest:
    //  * He chases in REAL TIME — one cell per DENNY2_STEP_MS, independent of your gear.
    //    At 40ms/cell he's faster than gear 2 (50ms) and slower than gear 3 (30ms): you
    //    can outrun him at TOP speed and only top speed. (A scripted boss keeps its own
    //    clock, like Heur's ping — the Motion Carried turn-lock is for world hazards.)
    //  * His DENIED stamps follow your TAIL: every cell your body clears is stamped and
    //    STAYS stamped until you leave the room — your own path hardens behind you
    //    (Tron rules), so the fight is driving lines you can live with.
    //  * The CATCH (adjacent to your head): he hurls you back toward the door you came
    //    in through — a DENIED to your whole visit, never a death — voiding the stamps
    //    around you so the throw itself can't be lethal (fairness by construction).
    get DENNY2_STEP_MS() { return 40; },

    _denny2Live() {
        if (this.worldManager.currentRoomX !== 5 || this.worldManager.currentRoomY !== -2) return null;
        if (this.state.unlocked.dennyRematchDone) return null;
        return this.npcs.find(n => n.id === 'denny2') || null;
    },

    // BL-031: Denny rides directly behind your tail in {5,-2} (no head-chasing!),
    // stamping DENIED onto every cell your tail vacates until you escape north to {5,-3}.
    updateDenny2Chase(_dt) {
        const denny = this._denny2Live();
        if (!denny) { this._denny2Timer = 0; return; }
        if (denny.stunMs > 0) denny.stunMs = Math.max(0, denny.stunMs - _dt);
    },

    // Move-tick: Denny clings to your wake, stamping the cell your TAIL just vacated
    // (permanent for the room) and riding that freshly stamped cell right behind you.
    updateDenny2() {
        const denny = this._denny2Live();
        if (!denny) { this._tailPrev = null; return; }
        if (this._stampStun > 0) {
            this._stampStun--;
        } else if (this._tailPrev) {
            const t = this._tailPrev;
            const vacated = !this.snake.body.some(s => s.x === t.x && s.y === t.y);
            // Never a cell the head can enter THIS tick (_headCanEnter): this runs before
            // your move, so a worm circling one cell behind its own tail would drive into
            // a stamp that had not been drawn yet. (The wake just stays open there.)
            const occupied = this._headCanEnter(t.x, t.y)
                || (this.apple && this.apple.x === t.x && this.apple.y === t.y)
                || this.npcs.some(n => n !== denny && n.x === t.x && n.y === t.y)
                || (this.dataMotes || []).some(m => m.x === t.x && m.y === t.y)
                || this.stamps.some(s => s.x === t.x && s.y === t.y);
            if (vacated && !occupied) this.stamps.push({ x: t.x, y: t.y, ttl: 9999 }); // until you leave the room
            if (vacated && !(this.snake.head.x === t.x && this.snake.head.y === t.y)) {
                denny.x = t.x;
                denny.y = t.y;
                denny.notch = null;
            }
        }
        const tail = this.snake.body[this.snake.body.length - 1];
        this._tailPrev = tail ? { x: tail.x, y: tail.y } : null;
    },

    // Could the head step into (x, y) on THIS move-tick? Adjacent, and not the one cell
    // directly behind it (a 180 is not an input the worm can make). No stamp may land on
    // such a cell: stamps are laid before the worm moves, so one there would be lethal
    // before it had ever been drawn.
    _headCanEnter(x, y) {
        const h = this.snake.head, d = this.input.direction;
        if (Math.abs(x - h.x) + Math.abs(y - h.y) !== this.gridSize) return false;
        return !(x === h.x - d.x && y === h.y - d.y);
    },

    // Is (x, y) a cell the head can be THROWN into and live? The throw takes the wheel,
    // so its first step has to be one the player could never be killed by.
    _throwCellSafe(x, y) {
        // Outward from a ring cell: the head only ever stands in the ring inside a
        // doorway, and at gear 0 (a catch zeroes the gearbox) a doorway is a walk-through
        // or a bonk, never a death.
        if (x < 0 || y < 0 || x >= this.canvas.width || y >= this.canvas.height) return true;
        if (this.state.unlocked.borders
            && (x < this.ringLeft || x >= this.ringRight || y < this.ringTop || y >= this.ringBottom)) {
            // Into the wall ring: survivable only where that wall has a doorway.
            const dir = x < this.ringLeft ? 'left' : x >= this.ringRight ? 'right'
                : y < this.ringTop ? 'up' : 'down';
            const wp = this.worldManager.getWeakPoint(this.worldManager.currentRoomX, this.worldManager.currentRoomY, dir);
            const cross = (dir === 'up' || dir === 'down') ? x : y;
            return !!wp && cross >= wp.start && cross <= wp.end;
        }
        const at = (o) => o.x === x && o.y === y;
        return !((this.obstacles || []).some(at) || (this.stamps || []).some(at) || (this.glitches || []).some(at));
    },

    // Adjacent to your head = CAUGHT: thrown back toward the door you entered through
    // (your whole visit is DENIED), momentum gone, local stamps voided so the throw is
    // always survivable. Returns true when a catch fired.
    //
    // "ALWAYS SURVIVABLE" WAS NOT TRUE, and the first version of this shipped a forced
    // death: the throw only re-pointed your heading. The door you entered by is BEHIND
    // you whenever you are making progress, so being caught while driving for the exit —
    // the ordinary case — was a 180 into your own neck, and die('self') on the next tick
    // (a full reset without a Crumple Buffer). Three rules now make the promise real:
    //   1. He CRUMPLES you before he throws you: the body folds under the head (the
    //      bounce's fold, with nothing shed — no Data changes hands) and re-extrudes as
    //      you go. A length-1 worm can be pointed anywhere; that is the whole trick.
    //   2. He will not throw you INTO something: if the cell the throw would land you
    //      in is wall, furniture, a stamp or corruption, you keep your own heading and
    //      only lose your momentum.
    //   3. A worm that is HOLDING (the text hold) is not turned or moved at all. The
    //      hold's promise is that nothing happens to you until you steer — and the head
    //      has no face, so a heading changed while you stood still would be a state you
    //      could not see ("I pressed up and went down").
    _denny2Catch(denny) {
        if (denny.stunMs > 0) return false;
        const g = this.gridSize;
        const adj = Math.abs(denny.x - this.snake.head.x) + Math.abs(denny.y - this.snake.head.y) === g;
        if (!adj) return false;
        const entry = this._roomEntryDir || { x: 0, y: 0 };
        const d = this.input.direction;
        let throwDir;
        if (entry.x !== 0 || entry.y !== 0) {
            throwDir = { x: (-entry.x || 0) * g, y: (-entry.y || 0) * g }; // back toward the entry door (|| 0 kills a stray -0)
        } else {
            throwDir = (d.x || d.y) ? { x: -d.x || 0, y: -d.y || 0 } : { x: 0, y: g };
        }
        const hx = this.snake.head.x, hy = this.snake.head.y;
        // Void the paperwork around you FIRST, so rule 2 judges the floor as thrown-on.
        this.stamps = this.stamps.filter(s => Math.max(Math.abs(s.x - hx), Math.abs(s.y - hy)) > 2 * g);

        const moving = (d.x !== 0 || d.y !== 0) && !this._textHold;
        const turning = throwDir.x !== d.x || throwDir.y !== d.y;
        if (moving && turning && this._throwCellSafe(hx + throwDir.x, hy + throwDir.y)) {
            const total = this.snake.body.length + this.pendingUnfold;
            this.snake.body = [{ x: hx, y: hy }];
            this.pendingUnfold = total - 1; // every segment kept — riders included, they are positional
            this.input.direction = { ...throwDir };
            this.input.nextDirection = { ...throwDir };
        }
        this.gear = 0; this.speed = this.baseSpeed;
        this.audio.playDenied();
        this._stampStun = 6;
        this._tailPrev = null;
        denny.stunMs = 900; // satisfied for a beat — you get a running start
        return true;
    },

    // Bumping the Fall-Through Denny head-on: apologetic, and the emitter is flustered.
    npcDenny2(npc) {
        this.state.gameState = 'DIALOG';
        this._stampStun = 6;
        npc.stunMs = 900; // the bump also resets his pursuit, so talking isn't a trap
        this.dialogManager.start(DENNY_REMATCH.bump, () => { this.state.gameState = 'PLAYING'; });
    },

    // The Override — Gate's rematch ({5,-3}), v2 per playtest. He holds exactly ONE
    // override at a time: SEAL (north egress revoked, 5 ticks) -> CAP (gearbox held at
    // 1, 5 ticks) -> RECALIBRATING (8 ticks — the WINDOW: seal down, gears free). The
    // forced 180 is GONE (it undid the player's own approach and made the fight read as
    // impossible); the fight is now positioning: bait his goalie line off the door
    // during CAP, then build to gear 3 and breach north inside the window.
    // THE GATE (v3 — the owner's design). He stops citing and becomes what he is: a gate.
    // A ring of Gate-blue blocks wraps the room's inner perimeter with ONE aperture a
    // little wider than a doorway, and the whole ring ROTATES. Touching it is exactly a
    // wall hit. To leave you must read the rotation, slip the aperture, and breach north
    // at gear 3 — so the fight is timing on top of the breach you already know.
    //
    // Emergent length gate (no `length >= N` check anywhere, as ever): a longer worm needs
    // the aperture to stay aligned for more ticks, so mass raises the difficulty of the
    // threading exactly as it lowers the difficulty of the ram.
    //
    // The ring can never seal the room: the aperture always exists and always comes back
    // around, so retreat is permanent and "the world is always traversable" holds.
    get GATE3_APERTURE() { return 7; },   // cells of gap (a door is 5)
    get GATE3_TURN_TICKS() { return 2; }, // clock ticks per one cell of rotation
    get GATE3_ENTRY_HOLD() { return 3; }, // ticks the ring stands still after you arrive
    get GATE3_TICK_MS() { return 100; },  // fixed ms per ring tick (decoupled from your gear!)

    // Wall-clock driver for THE GATE ({5,-3}): shifting into Gear 3 (30ms/cell) now gives
    // you real speed against a steady 200ms/cell aperture instead of accelerating the ring
    // 3.3x in your face. Direct `updateGate3()` calls remain 1-tick steps for tests.
    updateGate3Clock(dt) {
        if (this.worldManager.currentRoomX !== 5 || this.worldManager.currentRoomY !== -3) {
            this._gate3Timer = 0;
            return;
        }
        if (this.state.unlocked.gateRematchDone && !this._gate3Fleeing()) {
            this._ovr = null;
            this._gate3Blocks = null;
            this._gate3Timer = 0;
            return;
        }
        // Seed the ring on the first live frame so the entry-door gap renders immediately,
        // and hold rotation while the post-dialog textHold waits for your first steer.
        if (!this._ovr && !this._gate3Fleeing() && this.npcs.some(n => n.id === 'gate3')) {
            this.updateGate3();
            this._gate3Timer = 0;
            return;
        }
        if (this._textHold && !this._gate3Fleeing()) return;
        this._gate3Timer = (this._gate3Timer || 0) + dt;
        if (this._gate3Timer < this.GATE3_TICK_MS) return;
        this._gate3Timer = Math.min(this._gate3Timer - this.GATE3_TICK_MS, this.GATE3_TICK_MS);
        this.updateGate3();
        if (this._gate3Blocks) this._gate3Collide();
    },

    // The ring path: every cell of the inner perimeter, clockwise from the top-left.
    _gate3Ring() {
        const g = this.gridSize;
        const cols = this._cols, rows = this._rows;
        const lo = 1, hiC = cols - 2, hiR = rows - 2; // just inside the wall ring
        const path = [];
        for (let c = lo; c <= hiC; c++) path.push([c, lo]);          // top, L->R
        for (let r = lo + 1; r <= hiR; r++) path.push([hiC, r]);     // right, T->B
        for (let c = hiC - 1; c >= lo; c--) path.push([c, hiR]);     // bottom, R->L
        for (let r = hiR - 1; r > lo; r--) path.push([lo, r]);       // left, B->T
        return path.map(([c, r]) => ({ x: c * g, y: r * g }));
    },

    updateGate3() {
        if (this.worldManager.currentRoomX !== 5 || this.worldManager.currentRoomY !== -3) return;
        if (this.state.unlocked.gateRematchDone && !this._gate3Fleeing()) {
            this._ovr = null; this._gate3Blocks = null; return;
        }
        const gate = this.npcs.find(n => n.id === 'gate3');
        if (!gate) { this._ovr = null; this._gate3Blocks = null; return; }
        // HIS EXIT: beaten, he bolts across the room and smashes his way out the side —
        // the same flee grammar you saw at {3,0}, so it reads instantly as "Gate runs".
        if (gate.leaving) { this._gate3Flee(gate); return; }
        const ring = this._gate3Ring();
        // THE APERTURE STARTS ON YOUR DOOR. The ring is built on the first move-tick you
        // spend in the room — which is AFTER the entry transition and his enter dialog,
        // so it did not exist (and was not drawn) while you were arriving. Seeding it at
        // index 0 put the gap on the top edge while you were entering from the bottom,
        // and the bottom lane is solid corner to corner: your first step north walked
        // into a block that had never been on screen. An unavoidable death, and no column
        // saved you. (Same class as Denny's forced-death stamp; same fix, from the front.)
        //
        // Centring the gap on the ring cell nearest your head means Gate is caught
        // mid-rotation with YOUR door still open — he closes it while you watch, which is
        // a better opening beat than a seal that was already shut.
        if (!this._ovr) {
            const h = this.snake.head;
            let near = 0, best = Infinity;
            ring.forEach((c, i) => {
                const d = Math.abs(c.x - h.x) + Math.abs(c.y - h.y);
                if (d < best) { best = d; near = i; }
            });
            const gap = (near - Math.floor(this.GATE3_APERTURE / 2) + ring.length) % ring.length;
            // ...and it holds still for a few ticks, so the first rotation is one you have
            // actually seen. Nothing may move on the tick it first becomes visible.
            this._ovr = { gap, t: 0, len: ring.length, hold: this.GATE3_ENTRY_HOLD };
        }
        const o = this._ovr;
        o.len = ring.length;
        if (o.hold > 0) {
            o.hold--;
        } else {
            o.t++;
            if (o.t >= this.GATE3_TURN_TICKS) { o.t = 0; o.gap = (o.gap + 1) % ring.length; }
        }

        // The blocks: every ring cell outside the aperture run.
        const inGap = (i) => {
            const d = (i - o.gap + ring.length) % ring.length;
            return d < this.GATE3_APERTURE;
        };
        this._gate3Blocks = ring.filter((_, i) => !inGap(i));

        // Gate himself rides the leading edge of his own aperture — he IS the gatepost.
        const post = ring[(o.gap + this.GATE3_APERTURE) % ring.length];
        gate.x = post.x; gate.y = post.y;
    },

    _gate3Fleeing() {
        const g = this.npcs && this.npcs.find(n => n.id === 'gate3');
        return !!(g && g.leaving);
    },

    // THE GATE FALLS. Breaching his north wall at gear 3 ends the Override **in the room**
    // rather than in the next sector: the ring collapses, he delivers his lines, and then
    // he physically RUNS — across the room and out through a side wall he smashes himself.
    // (Winning used to be detected in shiftScreen, which meant his defeat played out in a
    // room you had already left. That path survives as a fallback; this is the staged one.)
    gate3Defeat() {
        const u = this.state.unlocked;
        if (u.gateRematchDone) return;
        u.gateRematchDone = true;
        this._ovr = null;
        this._gate3Blocks = null; // his ring dies with his authority
        const gate = this.npcs.find(n => n.id === 'gate3');
        if (gate) {
            const g = this.gridSize;
            // He runs AWAY from you — the long way across the room, which is the dramatic
            // way — and aims at a real weak point so the hole he leaves is followable.
            const midX = this.canvas.width / 2;
            const dir = this.snake.head.x < midX ? 'right' : 'left';
            const wp = this.worldManager.getWeakPoint(5, -3, dir);
            gate.leaving = true;
            gate.exitDir = dir;
            gate.exitX = dir === 'right' ? Math.floor((this.canvas.width - 1) / g) * g : 0;
            gate.exitY = wp ? wp.start + 2 * g : Math.floor(this.canvas.height / 2 / g) * g;
            gate.stun = 0;
        }
        // NOTE: Motion Carried does NOT fire here. It fires on the IMPACT, when he smashes
        // out through the side wall (_gate3Flee) — so the world starts moving because you
        // watched something shake it loose, not because a flag flipped.
        this.state.gameState = 'DIALOG';
        this.dialogManager.start(GATE_OVERRIDE.cleared, () => { this.state.gameState = 'PLAYING'; });
    },

    // A physical impact rattles the sector. Purely additive feedback: every shake is
    // paired with a sound AND a SYSTEM line, so reduce-motion can suppress it with
    // nothing lost — §2.6 (see Game.draw, which zeroes it under the setting).
    shakeScreen(ms = 500) { this._shakeMs = Math.max(this._shakeMs, ms); },

    // MOTION CARRIED — the one-way world-wakes flip. Routed through one place so it can
    // never be skipped: the intended trigger is Gate's exit impact, but leaving {5,-3}
    // early (or the Port 0 paradox) will fire it too.
    fireMotionCarried() {
        const u = this.state.unlocked;
        if (u.motionCarried) return false;
        u.motionCarried = true;
        this.narrative.printMessage(ARCHITECT.motionCarried);
        this.narrative.printMessage(ARCHITECT.canRead);
        return true;
    },

    // One step of his run: clamp toward the exit cell, then smash through and be gone.
    _gate3Flee(gate) {
        const g = this.gridSize;
        if (gate.x < gate.exitX) gate.x = Math.min(gate.x + g, gate.exitX);
        else if (gate.x > gate.exitX) gate.x = Math.max(gate.x - g, gate.exitX);
        if (gate.y < gate.exitY) gate.y = Math.min(gate.y + g, gate.exitY);
        else if (gate.y > gate.exitY) gate.y = Math.max(gate.y - g, gate.exitY);
        gate.notch = { dx: Math.sign(gate.exitX - gate.x), dy: Math.sign(gate.exitY - gate.y) };
        if (gate.x === gate.exitX && gate.y === gate.exitY) {
            // THE IMPACT. He goes through the wall, the sector rings like a struck bell,
            // and THAT is what shakes the world loose: Motion Carried fires here.
            this.worldManager.breakWall(5, -3, gate.exitDir);
            this.audio.playCrash();
            this.shakeScreen(600);
            this.narrative.printMessage(GATE_OVERRIDE.smash);
            this.fireMotionCarried();
            this.npcs = this.npcs.filter(n => n.id !== 'gate3');
            this.worldManager.saveRoom(this.apple, this.glitches, this.npcs, this.obstacles);
        }
    },

    // Head into a Gate block = a wall hit (owner: "the same penalty as touching a wall"),
    // so the Crumple Buffer still saves you and death is a border death. Checked from the
    // move-tick after the head has moved.
    _gate3Collide() {
        const blocks = this._gate3Blocks;
        if (!blocks || !blocks.length) return false;
        if (this.worldManager.currentRoomX !== 5 || this.worldManager.currentRoomY !== -3) return false;
        const h = this.snake.head;
        if (!blocks.some(b => b.x === h.x && b.y === h.y)) return false;
        this.die('gate', { steppedOn: true }); // the head is ON the block: a bounce backs it out
        return true;
    },

    // Encounter status -> a RIBBON (owner: no boss-room overlay on the play space). The
    // top one's centre, since BL-015 — see #boss-status in style.css. Gate's live citation, or Heur's remaining signatures. DOM writes only on
    // change; hidden when no encounter owns it.
    refreshBossStatus() {
        const el = document.getElementById('boss-status');
        if (!el) return;
        let txt = '', heur = false;
        if (this.state.gameState === 'CARDS' && this.cardUi && this.cardUi.match) {
            const m = this.cardUi.match;
            if (m.winner) {
                txt = m.winner === 'local' ? 'BATCH COMPILE — 100% VICTORY' : `BATCH COMPILE — ${m.rigs.remote.name} 100%`;
            } else if (this.cardUi.aiPending) {
                txt = `BATCH COMPILE — ${m.rigs.remote.name}'S TURN...`;
            } else if (m.rigs.local.launchesLeft > 0) {
                txt = `BATCH COMPILE — YOUR TURN (${m.rigs.local.launchesLeft} LAUNCH READY)`;
            } else {
                txt = 'BATCH COMPILE — PRESS [E] TO COMPILE CYCLE';
            }
        } else if (this.heur) {
            // SEALS is the objective now, not the brick count — and ARMED/COLD is the
            // deaf-legible half of the arming rule (§2.6: never a colour cue alone).
            const hb = this.heur.bricks.find(b => b.heur);
            const seals = hb ? hb.hp : 0;
            const armed = this.heur.ping.hot > 0 ? 'ARMED' : 'COLD';
            // (A block just written takes the top line for a couple of seconds — the
            // Deletion Protocol's notice, every time after the first. See _heurWrite.)
            const top = this.heur.notice > 0 ? HEUR.deletionNotice : `DECONTAMINATION — ${armed}`;
            txt = `${top}\nHEUR SEALS: ${'#'.repeat(seals)}${'-'.repeat(Math.max(0, this.HEUR_SEALS - seals))}`;
            heur = true;
        } else {
            const c = this._citationLabel();
            if (c) {
                txt = c;
            } else {
                const hush = (this.npcs || []).find(n => n.id === 'hush');
                if (hush) {
                    const asleep = hush.dormant || (this.state.unlocked && (this.state.unlocked.musicLayer || 0) >= 1);
                    txt = asleep
                        ? `${HUSH_LABELS.standby} · ${HUSH_LABELS.standbySub}`
                        : `${HUSH_LABELS.onDuty} · ${HUSH_LABELS.onDutySub}`;
                }
            }
        }
        const key = `${txt}|${heur}`;
        if (key === this._bossHudKey) return;
        this._bossHudKey = key;
        el.classList.toggle('hidden', !txt);
        el.classList.toggle('heur', heur);
        el.textContent = txt;
    },

    // The active citation, for the ribbon status (never the terminal — a printing log
    // would hang the fight).
    // The ribbon readout during THE GATE: it flips to ALIGNED while the aperture actually
    // overlaps the north weak point — the tell that this is the tick to run.
    _citationLabel() {
        if (!this._ovr || !this._gate3Blocks) return null;
        const wp = this.worldManager.getWeakPoint(5, -3, 'up');
        if (wp) {
            const g = this.gridSize;
            const topRow = g; // the ring's top run
            const open = [];
            for (let x = wp.start; x <= wp.end; x += g) open.push(x);
            const blocked = this._gate3Blocks.some(b => b.y === topRow && open.includes(b.x));
            if (!blocked) return GATE_OVERRIDE.citations.aligned;
        }
        return GATE_OVERRIDE.citations.loop;
    },

    // --- PORT 0: the Act I finale ({5,-5}) — the rigidity funnel ------------------------
    // Gate has LEARNED: he refuses Glitch cells. His mandate: hold the door (the post
    // south of the aperture), shadowing your head. Drape your body over his legal
    // moves until only the corrupted cell remains; when he's down to ONE clean escape,
    // Denny issues the only genuine deny of his eleven thousand cycles — and the
    // firewall's own rulebook walks him onto the paradox. NO self-bite, NO encircle.
    // PORT 0 — THE SQUEEZE (v2, the owner's design; the Glitch funnel is CUT).
    // The old finale keyed on a corrupted cell held still — which Motion Carried later
    // made impossible, since Glitches drift on your tick. Nothing here touches corruption.
    //
    // Gate rewrites SPACE: walls with one or two holes extrude from the north wall and
    // march south, toward the door you came in by. Denny comes up from the south, slow,
    // stamping DENIED as he goes, so the floor behind you closes. You are squeezed toward
    // Gate. REACH HIM and the rulebook does the rest: he panics backwards onto one of
    // Denny's own stamps.
    //
    // Both characters use the verb they already own — Gate rewrites the room, Denny
    // stamps — and the kill is Denny's, exactly as before, but staged where you can see it.
    // THE WALLS RUN ON GATE'S CLOCK, NOT YOURS (owner, BUGLOG BL-011 A). They used to ride
    // the move-tick, so a wall marched every 180ms at gear 3 and every 600ms at gear 0 —
    // the fight got harder exactly as fast as you tried to win it. Same mistake Heur's
    // ping and the ambient movers had, same fix: a millisecond clock of their own.
    get FINALE_MARCH_MS() { return 450; },   // ms per row of advance
    get FINALE_SPACING() { return 6; },      // rows between one wall and the next (BL-011 B: was ~3.7)
    get FINALE_FORM_BEATS() { return 2; },   // march beats a new wall is an outline before it sets
    get FINALE_DENNY_TICKS() { return 4; },  // move-ticks per step of Denny's sweep

    // The fight's state, created on first use while it is live (null otherwise).
    _finaleState() {
        if (this.worldManager.currentRoomX !== 5 || this.worldManager.currentRoomY !== -5) return null;
        if (this.state.unlocked.finaleDone) { this._finale = null; return null; }
        if (!this.npcs.find(n => n.id === 'gatefinal')) return null;
        // (`beat` starts one short of a spawn: the first wall appears on the first beat.)
        if (!this._finale) this._finale = { rows: [], ms: 0, beat: this.FINALE_SPACING - 1 };
        return this._finale;
    },

    // Frame clock (see GameEngine.update): accumulate, and march once per FINALE_MARCH_MS.
    // At most ONE beat a frame, like Heur's ping — a long frame (a tab coming back) must
    // not cash in a backlog and run the walls through the room in a single step.
    updateFinaleWalls(dt) {
        const f = this._finaleState();
        if (!f) return;
        f.ms = (f.ms || 0) + dt;
        if (f.ms < this.FINALE_MARCH_MS) return;
        f.ms = 0;
        this._finaleWallBeat();
    },

    // ONE BEAT of Gate's walls: every wall steps a row south, the oldest dissolve at the
    // entry wall (they have done their pushing, and the south end must not silt up), and
    // every FINALE_SPACING beats he extrudes a new one with one or two holes — the holes
    // are what keep the squeeze survivable; the room never fully closes.
    //
    // A NEW WALL IS NOT SOLID YET. It is born on Gate's own row as a hollow outline
    // (Renderer) that blocks nothing, and stays one for FINALE_FORM_BEATS — so it sets
    // two rows clear of him, with the outline having spent a full beat on the row right
    // above wherever it lands. Nothing here is lethal on the beat it first appears, and
    // the two rows in front of the door he holds are never walled.
    _finaleWallBeat() {
        const f = this._finaleState();
        if (!f) return;
        for (const w of f.rows) { w.r++; if (w.forming > 0) w.forming--; }
        f.rows = f.rows.filter(w => w.r < this._rows - 2);
        f.beat = (f.beat || 0) + 1;
        if (f.beat >= this.FINALE_SPACING) {
            f.beat = 0;
            const holeCount = 1 + Math.floor(Math.random() * 2);
            const holes = [];
            for (let i = 0; i < holeCount; i++) {
                holes.push(2 + Math.floor(Math.random() * Math.max(1, this._cols - 5)));
            }
            f.rows.push({ r: 2, holes, forming: this.FINALE_FORM_BEATS });
            this.audio.playMaterialize(); // the room grows another rule
        }
        this._finaleCrush();
    },

    // Move-tick half of the fight: Denny's sweep and Gate's shadow. (The walls are
    // updateFinaleWalls — their own clock.)
    updateGateFinal() {
        if (!this._finaleState()) return;
        const gate = this.npcs.find(n => n.id === 'gatefinal');
        const g = this.gridSize;
        const cols = this._cols;

        // Denny SNAKES the floor. He sweeps boustrophedon — left to right, up a row,
        //    right to left, up a row — laying a DENIED behind every step, so the room
        //    fills from the south edge northward. Deliberately SLOW (one step per
        //    FINALE_DENNY_TICKS): a full sweep is minutes of stalling, so the squeeze is
        //    real pressure without ever being a hidden timer. Stamps do NOT expire — the
        //    slowness is the safety, not a TTL.
        const denny = this.npcs.find(n => n.id === 'dennyfinal');
        if (denny && this._tick % this.FINALE_DENNY_TICKS === 0) {
            if (denny.sweep === undefined) denny.sweep = 1; // +1 = rightward
            const prev = { x: denny.x, y: denny.y };
            const loC = 1, hiC = cols - 2;
            const nx = denny.x + denny.sweep * g;
            const nc = nx / g;
            if (nc >= loC && nc <= hiC) {
                denny.x = nx;
                denny.notch = { dx: denny.sweep, dy: 0 };
            } else {
                // end of the row: climb one and reverse (he stops under Gate's post)
                const ny = denny.y - g;
                if (ny > 2 * g) { denny.y = ny; denny.notch = { dx: 0, dy: -1 }; }
                denny.sweep *= -1;
            }
            // Stamp the cell he just left — never under the worm, the apple, or a boss.
            //
            // ...AND NEVER A CELL YOUR HEAD CAN ENTER THIS TICK (_headCanEnter). He moves
            // before you do, so a stamp laid beside your head could be driven into before
            // it had ever been drawn: tailgating him was a one-in-four death by a DENIED
            // that did not exist yet. Nothing Denny does may kill you.
            //
            // ...AND ONLY FLOOR THAT IS ALREADY BEHIND YOU — strictly south of your head
            // (Port 0 has one door, and it is the south one). "The room fills from
            // BEHIND" was the design; the code stamped every cell regardless of where you
            // were, and his second row runs wall to wall, so a worm still in the entry
            // strip was sealed off from Gate after 288 ticks (8.6s at gear-3 cadence) with
            // the door already re-sealed behind it. A soft-lock, and exactly the hidden
            // timer the slow sweep was meant not to be. With this rule the last stamp is
            // always laid while you stand in untouched floor that runs clear to Gate, and
            // nothing is laid again until you are back in it — so the way you came is
            // still open. The rising floor now only ever closes the way BACK.
            const behindYou = prev.y > this.snake.head.y;
            const taken = !behindYou
                || this._headCanEnter(prev.x, prev.y)
                || this.stamps.some(s => s.x === prev.x && s.y === prev.y)
                || this.snake.body.some(s => s.x === prev.x && s.y === prev.y)
                || (this.apple && this.apple.x === prev.x && this.apple.y === prev.y)
                || this.npcs.some(n => n !== denny && n.x === prev.x && n.y === prev.y);
            if (!taken) this.stamps.push({ x: prev.x, y: prev.y, ttl: 9999, denied: true });
        }

        // Gate holds the door, shadowing your column — the thing you're being pushed at.
        if (gate.stun > 0) { gate.stun--; return; }
        const midX = Math.floor(this.canvas.width / 2 / g) * g;
        const hx = Math.max(midX - 4 * g, Math.min(midX + 4 * g, this.snake.head.x));
        if (gate.x !== hx) {
            const nx = gate.x + Math.sign(hx - gate.x) * g;
            if (!this._cellBlocked(nx, gate.y)) { gate.notch = { dx: Math.sign(hx - gate.x), dy: 0 }; gate.x = nx; }
        }
    },

    // The live cells of Gate's advancing walls (collision + render). By default the
    // SOLID ones; `forming = true` returns the walls still extruding instead (render
    // only — an outline that blocks nothing; see _finaleWallBeat).
    //
    // Gate's own cell is never part of a wall, whatever the tuning: reaching him is how
    // the fight is won, so the one cell that ends it can never also be the one that
    // kills you. (Under the shipped constants a solid wall never shares his row at
    // all; this is the guarantee that survives someone retuning them.)
    _finaleWallCells(forming = false) {
        if (!this._finale) return [];
        const g = this.gridSize, cols = this._cols;
        const gate = (this.npcs || []).find(n => n.id === 'gatefinal');
        const out = [];
        for (const w of this._finale.rows) {
            if ((w.forming > 0) !== forming) continue;
            for (let c = 1; c <= cols - 2; c++) {
                if (w.holes.some(h => c >= h && c <= h + 2)) continue; // a 3-cell hole
                const x = c * g, y = w.r * g;
                if (gate && gate.x === x && gate.y === y) continue;
                out.push({ x, y });
            }
        }
        return out;
    },

    // Head into an advancing wall = a wall hit (Crumple still saves you).
    _finaleCollide() {
        if (!this._finale) return false;
        if (this.worldManager.currentRoomX !== 5 || this.worldManager.currentRoomY !== -5) return false;
        const h = this.snake.head;
        if (!this._finaleWallCells().some(c => c.x === h.x && c.y === h.y)) return false;
        this.die('finale', { steppedOn: true }); // the head is ON the wall: a bounce backs it out
        return true;
    },

    // ...AND A WALL INTO THE HEAD IS THE SAME HIT (owner, BUGLOG BL-012/013).
    //
    // The walls only ever checked one direction: the head stepping onto them. A wall
    // stepping onto the HEAD was nothing at all — it simply passed over you. So a worm
    // heading north on a march beat swapped places with the wall in front of it, a worm
    // that stood still was walked over by every wall in the room, and after any hit the
    // next march put you INSIDE the layer, where one tap forward was out the far side.
    // That is the whole "brute force", and it is also why running out of Data never
    // killed: the walls were not touching you. Now the wall is solid both ways.
    //
    // A hit you can pay for (Crumple) SHOVES you — out of the wall, on its south side,
    // the side you were on. You never come out north of a wall that hit you. With
    // nothing to shed it is a death, like every other wall in the game.
    _finaleCrush() {
        const hd = this.snake.head;
        if (!this._finaleWallCells().some(c => c.x === hd.x && c.y === hd.y)) return false;
        const row = hd.y;
        this.die('finale', { afterBounce: () => this._finaleShove(row) });
        return true;
    },

    // Put a head that a wall has just rolled onto back on the floor south of it: the
    // nearest free cell in the next row, same column first. If that whole row is shut
    // (Denny has stamped it solid from behind) the WALL gives instead — Gate's rule
    // cannot close on Denny's paperwork, and the worm is never left inside a block.
    _finaleShove(row) {
        const g = this.gridSize, hd = this.snake.head;
        const y = row + g;
        const walls = this._finaleWallCells();
        const free = (x, yy) => x >= this.ringLeft && x < this.ringRight && yy >= this.ringTop && yy < this.ringBottom
            && !walls.some(c => c.x === x && c.y === yy)
            && !(this.obstacles || []).some(o => o.x === x && o.y === yy)
            && !(this.stamps || []).some(s => s.x === x && s.y === yy)
            && !this.npcs.some(n => n.x === x && n.y === yy);
        let dest = null;
        for (let d = 0; d < this._cols && dest === null; d++) {
            for (const x of [hd.x - d * g, hd.x + d * g]) if (free(x, y)) { dest = x; break; }
        }
        if (dest === null) {
            this._finale.rows = this._finale.rows.filter(w => w.r * g !== row);
            return;
        }
        this.snake.body = [{ x: dest, y }];
        // Away from the wall — or along it, if the floor south is already shut.
        const away = [{ x: 0, y: g }, { x: -g, y: 0 }, { x: g, y: 0 }].find(v => free(dest + v.x, y + v.y)) || { x: 0, y: g };
        this.input.direction = { ...away };
        this.input.nextDirection = { ...away };
    },

    // The paradox fires: Gate steps onto the corrupted cell his own rule forbade.
    // The sector crashes, and the crash IS the upgrade: era 16 snaps on mid-frame,
    // Cadenza's second channel wakes, and Act I is over.
    _finaleParadox(gate) {
        const u = this.state.unlocked;
        this._finale = null; // the walls stop the moment he does
        // He panics BACKWARDS onto one of Denny's own stamps — the visible kill. If none
        // is adjacent (you cornered him early), one lands under him: Denny has been
        // stamping this whole room, and the rulebook always finds you eventually.
        const g = this.gridSize;
        const back = [{ x: gate.x, y: gate.y + g }, { x: gate.x - g, y: gate.y }, { x: gate.x + g, y: gate.y }]
            .find(c => this.stamps.some(s => s.x === c.x && s.y === c.y));
        if (back) { gate.x = back.x; gate.y = back.y; }
        else this.stamps.push({ x: gate.x, y: gate.y, ttl: 9999, denied: true });
        this.spawnBurst([{ x: gate.x, y: gate.y }]);
        this.npcs = this.npcs.filter(n => n !== gate);
        this.audio.playCrash();
        this.audio.playDeath(); // reserved for a true termination — and this is one
        this.state.gameState = 'DIALOG';
        this.dialogManager.start(GATE_FINALE.forced, () => {
            u.finaleDone = true;
            u.era16 = true;
            u.dennyRematchDone = true; u.gateRematchDone = true; // the spine stands down
            // Fallback: if the rematches were routed around, the world starts moving
            // HERE at the latest — the Kernel releasing its tail is motion nobody holds.
            if (!u.motionCarried) {
                u.motionCarried = true;
                this.narrative.printMessage(ARCHITECT.motionCarried);
            }
            if ((u.musicLayer || 0) < 2) u.musicLayer = 2;
            this._auditionLayer = null; // a real boot ends any dev preview (M)
            this.audio.setMusicLayer(u.musicLayer); // the bassline has an owner
            // The Architect's last word — a half-line the era-16 snap cuts off. Explains
            // his absence from his own act's climax (Gate stopped forwarding; the reboot
            // takes his channel).
            this.narrative.printMessage(ARCHITECT.finaleCut);
            // The way home re-opens — the stacks heard the crash.
            this.worldManager.brokenWalls.add(this.worldManager.boundaryKey(5, -5, 'down'));
            const denny = this.npcs.find(n => n.id === 'dennyfinal');
            if (denny) { denny.id = 'dennyafter'; denny.dialog = GATE_FINALE.after; }
            this.state.gameState = 'DIALOG';
            this.dialogManager.start(GATE_FINALE.reboot, () => {
                this.state.gameState = 'PLAYING';
                if (!u.finaleScreenSeen) {
                    u.finaleScreenSeen = true;
                    this.chapter1CompleteOpen = true;
                }
            });
        });
    },

    // Denny at Port 0: mid-fight he is officially a clipboard; after, he keeps the vigil
    // (and once BATCH COMPILE is unlocked, takes friendly 0-Data parlor bouts!).
    npcDennyFinal(_npc) {
        if (this.state.unlocked.finaleDone && this.state.unlocked.cardDeckUnlocked) {
            if (this._parlorReadyIdx === 'denny') {
                this._parlorReadyIdx = null;
                this.startCardMatch('denny', 0);
                return;
            }
            this._parlorReadyIdx = 'denny';
            this.state.gameState = 'DIALOG';
            this.dialogManager.start([...GATE_FINALE.after, CARD_WORLD_LINES.dennyInvite], () => { this.state.gameState = 'PLAYING'; });
            return;
        }
        this.state.gameState = 'DIALOG';
        const lines = this.state.unlocked.finaleDone ? GATE_FINALE.after : GATE_FINALE.dennyBusy;
        this.dialogManager.start(lines, () => { this.state.gameState = 'PLAYING'; });
    },
};
