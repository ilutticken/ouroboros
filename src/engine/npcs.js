// THE CAST & THE ECONOMY — every NPC bump handler, both shops, and the two currencies.
// Mixed onto GameEngine.prototype (see Game.js): `this` is the engine, every call
// surface is unchanged. Handlers are registered by npc.id in the constructor's
// npcHandlers registry — adding a character is one line there plus a method here.
//
// LAW: bumps are MASS-NEUTRAL (talking never docks length) and every handler resolves
// one bump then stops the tick.

import { NPC } from '../entities/NPC.js';
import { SOFTWARE, RESIDENT_CLUES, CADENZA_MODULES } from '../content/items.js';
import { SOFTWARE_LINES, SOFTWARE_CLUES, KEY_LINES, CADENZA_MODULE_LINES } from '../content/dialogue.js';
import { TWO_BIT, GATE, DENNY, CACHE, CADENZA_ENCORE, CADENZA_SCENE, NIBBLE, CACHE_CHECKPOINT, UI_MODULES, QUANTCY, REFUGEE_ATTACH, REFUGEE_BUSY, INTAKE, LOCALHOST_CITIZENS, HYDRATIA_STALL, SHUNT_STASH_OPEN, WILDS_SHUNT_OPEN, CARD_WORLD_LINES, LOG_ARCHIVED_LINE } from '../content/dialogue.js';

export const NpcMethods = {

    // Bumping 2-Bit's stall. Before the shop opens he drip-feeds ONE gossip topic
    // (biteTopics — clustered around the missing villagers) so the exposition is
    // paced across visits instead of dumped. Once he's out of stories it's straight
    // to shopping. state.biteTopicsHeard persists across deaths (it's knowledge).
    openBiteShop() {
        const openShop = () => {
            this.state.gameState = 'SHOP';
            this.shopManager.open('bite', () => { this.state.gameState = 'PLAYING'; });
        };
        // THE SOFTWARE ASK (BUGLOG BL-014 — "2-Bit will ask you to bring it to him"): while
        // the Redline disk is still lying in town he points at it, once. Normally that is
        // the tail of his drop-off scene (checkBiteDropOff); this is the catch-up for a
        // file that was already past it. It rides AFTER the visit's gossip, never instead
        // of it — the gossip order is load-bearing (the Cache lead has to be first).
        const u = this.state.unlocked;
        // Bringing back ANY collectible card found in the Wilds prompts 2-Bit to hand over
        // your Starter Rig + 10-card Deck AND wire [D] Deck Editor into your Pause Menu!
        let starterGrant = [];
        if (!u.cardDeckUnlocked && Array.isArray(u.wildsCardsFound) && u.wildsCardsFound.length > 0) {
            this.grantStarterDeck();
            starterGrant = TWO_BIT.starterDeckOffer || [];
        }
        const ask = (!u.softwareAsked && !this.softwareKnown('redline')) ? TWO_BIT.softwareAsk : [];
        if (ask.length) u.softwareAsked = true;
        const heard = this.state.biteTopicsHeard || 0;
        const topic = heard < this.biteTopics.length ? this.biteTopics[heard] : [];
        if (topic.length) this.state.biteTopicsHeard = heard + 1;
        // Once the initial gossip + Redline ask queue is clear, 2-Bit delivers one-time
        // reactions to major milestones (Nibble's grafts, Cadenza's loop, Motion Carried, …).
        const react = (!topic.length && !ask.length && !starterGrant.length) ? this._nextBiteReaction() : [];
        if (topic.length || ask.length || starterGrant.length || react.length) {
            this.state.gameState = 'DIALOG';
            this.dialogManager.start([...topic, ...ask, ...starterGrant, ...react], openShop);
        } else {
            openShop();
        }
    },

    _nextBiteReaction() {
        const u = this.state.unlocked, up = this.state.upgrades;
        if (!Array.isArray(u.biteReactions)) u.biteReactions = [];
        const seen = new Set(u.biteReactions);
        const R = TWO_BIT.reactions || {};
        const candidates = [
            ['nibbleMod', !!(up.corruptHandler || up.salvage || up.glitchWard)],
            ['encore', !!u.encoreComplete],
            ['motion', !!u.motionCarried],
            ['refugees', (u.refugeesFreed || 0) >= 2],
            ['allFitted', Object.keys(SOFTWARE).every(id => this.softwareInstalled(id))],
        ];
        for (const [id, ready] of candidates) {
            if (ready && !seen.has(id) && R[id]) {
                u.biteReactions.push(id);
                return R[id];
            }
        }
        return [];
    },

    // Nibble's black-market stall. Like 2-Bit's, a real shop overlay — her lineup lives
    // in ShopManager.vendors.nibble.
    //
    // Three of her five dialogue blocks used to be unreachable: `pitch` was written when
    // she sold ONE item (its copy had rotted to match), and `tooPoor` / `idle` were never
    // wired at all. All three play now:
    //   first bump  -> intro + pitch, then the shelf
    //   broke       -> tooPoor, then the shelf anyway (she's a merchant, not a bouncer)
    //   returning   -> the next unheard `idle` entry, then the shelf; once the pool is
    //                  dry she stops talking and lets you browse. That pacing is the
    //                  point — her history leaks one line per visit, over hours.
    openNibbleShop() {
        const hadShunt = this.state.upgrades.corruptHandler;
        const u = this.state.unlocked;
        const openShop = () => {
            this.state.gameState = 'SHOP';
            this.shopManager.open('nibble', () => {
                // Just bought the Glitch Shunt? She tips you off to her {11,-3} dead-drop
                // breaker one room south (and Cold Storage's contamination policy), whether
                // or not you already cleared Heur's Bay (BL-009 decoupled Heur from Nibble).
                if (!hadShunt && this.state.upgrades.corruptHandler) {
                    this.state.gameState = 'DIALOG';
                    this.dialogManager.start(NIBBLE.buy, () => { this.state.gameState = 'PLAYING'; });
                } else {
                    this.state.gameState = 'PLAYING';
                }
            });
        };
        const say = (lines) => {
            this.state.gameState = 'DIALOG';
            this.dialogManager.start(lines, openShop);
        };

        if (!u.nibbleMet) {
            u.nibbleMet = true;
            say([...NIBBLE.intro, ...NIBBLE.pitch]);
            return;
        }
        // Priced out of the whole shelf — read from the live vendor list so the line can
        // never disagree with the stock (the exact way the old `pitch` copy rotted).
        const stock = (this.shopManager.vendors.nibble || {}).items || [];
        const affordable = stock.filter(i => (!i.avail || i.avail()) && !i.owned());
        if (affordable.length && !affordable.some(i => this.state.score >= i.price)) {
            say(NIBBLE.tooPoor);
            return;
        }
        const seen = u.nibbleIdle || 0;
        if (seen < NIBBLE.idle.length) {
            u.nibbleIdle = seen + 1;
            say(NIBBLE.idle[seen]);
            return;
        }
        openShop();
    },

    // Can Cache's transient apparition manifest in the current room? Never once Cold
    // Storage is your checkpoint (she is physically there as `cachehome`); otherwise in
    // Quarantine {0,0} OR in Localhost [5,0] once loopback has moved your respawn there.
    isCacheApparitionRoom() {
        if (this.state.unlocked.checkpointOpen) return false;
        const rx = this.worldManager.currentRoomX, ry = this.worldManager.currentRoomY;
        if (rx === 0 && ry === 0) return true;
        return !!(this.state.unlocked.biteDroppedOff && rx === 5 && ry === 0);
    },

    // Spelling CACHE across death screens summons the archivist. She coalesces in the
    // respawn home you wake up in ({0,0} early, or Localhost [5,0] once loopback moves).
    // She is tied to the CODE, not a permanent latch: she is present only while deathCode
    // still reads CACHE (see refreshDynamicRoomContent) and vanishes once the next death
    // shifts the window — re-spell CACHE (or visit Cold Storage {5,-4}) to see her again.
    summonCache() {
        if (this.state.unlocked.cacheStage >= 3) return; // she's said her piece; never again
        // A code completed away from your respawn home (a bounce out in the Wilds, or a
        // Cold Storage checkpoint respawn) latches `cachePending` for your next home visit.
        if (!this.isCacheApparitionRoom()) {
            this.state.unlocked.cachePending = true;
            return;
        }
        const already = this.npcs.some(n => n.id === 'cache');
        this.state.unlocked.cacheFound = true; // mark discovered (clue-gating / records)
        this.spawnCacheNpc();
        if (!already) this.audio.playMaterialize(); // she coalesces out of the noise
    },

    // Place Cache's Hub apparition a few cells ABOVE the respawn point (not a random
    // cell), fading her in. She carries no stored dialogue — talkToCache supplies her
    // lines per stage. No-op if she's already present or has departed for good (stage 3).
    spawnCacheNpc() {
        if (this.state.unlocked.cacheStage >= 3) return;
        if (this.npcs.find(n => n.id === 'cache')) return;
        const g = this.gridSize;
        const cx = Math.floor(this.canvas.width / 2 / g) * g;
        const cy = Math.floor(this.canvas.height / 2 / g) * g;
        let x = cx, y = cy - 3 * g;
        if (y < g) y = cy + 3 * g; // clamp on a very short canvas
        // The Hub is normally clear, but never seat her on the worm / apple / a mote /
        // a Glitch (which would turn "talk to Cache" into a death) / another NPC (e.g. a
        // re-dropped 2-Bit, who'd sit ahead of her in the collision loop and block her).
        const occupied = (px, py) =>
            this.snake.body.some(s => s.x === px && s.y === py)
            || (this.apple && this.apple.x === px && this.apple.y === py)
            || (this.dataMotes || []).some(m => m.x === px && m.y === py)
            || (this.obstacles || []).some(o => o.x === px && o.y === py)
            || (this.glitches || []).some(gl => gl.x === px && gl.y === py)
            || this.npcs.some(n => n.x === px && n.y === py);
        if (occupied(x, y)) {
            const p = this.worldManager.roomGenerator.spawnValidApple(this.obstacles || [], this.glitches || [], this.npcs || [], [...this.snake.body, ...(this.dataMotes || [])]);
            x = p.x; y = p.y;
        }
        const npc = new NPC(x, y, g, 'cache', []);
        npc.alpha = 0; npc.appearing = true; // she coalesces out of the noise
        this.npcs.push(npc);
    },

    // Resolve a head-on-NPC bump via the registry (this.npcHandlers). Returns true if a
    // (non-leaving) NPC occupied the head cell — the move-tick stops there this frame.
    handleNpcCollisions() {
        for (const npc of this.npcs) {
            if (this.snake.head.x === npc.x && this.snake.head.y === npc.y) {
                if (npc.leaving) continue; // a fleeing NPC is non-interactive
                const handler = this.npcHandlers[npc.id];
                if (handler) {
                    // Two processes touching exchange a little handshake chirp — unless
                    // this contact already has its own sound (clamps, scuffles, pickups),
                    // or it's more of the SAME building you're already touching (the
                    // intake latch — one object, one handshake).
                    if (!this._silentBumps.has(npc.id) && !this._intakeRead.has(npc.id)) this.audio.playBump();
                    handler(npc);
                }
                return true;
            }
        }
        return false;
    },

    // 2-Bit on the grid: re-attach him instantly once he's your tail-rider, otherwise run
    // the offer/tutorial progression (finishing the offer dialog with SPACE IS agreeing).
    npcBite(npc) {
        if (this.state.unlocked.tailRider) {
            this.npcs = this.npcs.filter(n => n.id !== 'bite'); // instantly pick him back up
            this.snake.body.push({ x: npc.x, y: npc.y });
            this.audio.playBeep();
        } else if (this.state.unlocked.biteProgress === 1) {
            if (this.state.score < 30) {
                this.state.gameState = 'DIALOG';
                this.dialogManager.start(TWO_BIT.needMoreMass, () => { this.state.gameState = 'PLAYING'; });
            } else {
                this.state.gameState = 'DIALOG';
                this.dialogManager.start(TWO_BIT.offer, () => {
                    // THE GAG: the only way through a dialog is SPACE, so FINISHING this one
                    // is complying. No separate confirm.
                    this.state.unlocked.biteProgress = 3;
                    this.state.unlocked.tailRider = true;
                    this.npcs = this.npcs.filter(n => n.id !== 'bite');
                    this.snake.body.push({ x: npc.x, y: npc.y });
                    // ...and the gearbox gets INSTALLED rather than granted. gearMeter is
                    // deliberately withheld until the animation's last pip lands (see
                    // startGearInstall) — the ribbon gauge appearing IS the payoff.
                    this.startGearInstall(npc.x, npc.y);
                });
            }
        }
    },

    // --- 2-BIT FITS THE GEARBOX ---------------------------------------------------------
    // The one moment the game hands you its central verb, so it gets a beat instead of a
    // flag flip. Two phases, ~1s total, sim frozen (the same contract as the Module Slot
    // install, and it reuses that animation's grammar deliberately: "a thing flew up into
    // your instruments" already means something here).
    //
    //   1. CLAMP  — brackets close on 2-Bit's cell as he locks onto your tail.
    //   2. FIT    — three gear pips launch one at a time and arc up to the ribbon gauge,
    //               beeping in. gearMeter is granted as the LAST pip lands, so the gauge
    //               materialises on the beat instead of before it.
    //
    // Diegesis: he is a remnant packet hooking into your system — he fits the tachometer
    // at the same moment he hands you the gearbox, which is exactly why the gauge exists
    // wherever the danger does (§2.6: driving is lethal; the gauge must never be optional).
    get GEAR_CLAMP_MS() { return 400; },
    get GEAR_PIP_MS() { return 220; },
    get GEAR_PIPS() { return 3; },       // one per licensed gear
    // The third pip lands on the same frame the sequence would otherwise end, so the
    // completed rack would never draw. Hold it — this is the beat where the ribbon gauge
    // and the full rack are on screen together, which is the whole point of the scene.
    get GEAR_SETTLE_MS() { return 220; },

    startGearInstall(x, y) {
        this.gearInstall = { phase: 1, t: 0, x, y, pips: 0 };
        this.state.gameState = 'PLAYING'; // the animation needs a live update() to run in
        this.audio.playBeep();
    },

    updateGearInstall(dt) {
        const gi = this.gearInstall;
        gi.t += dt;
        if (gi.phase === 1) {
            if (gi.t >= this.GEAR_CLAMP_MS) { gi.phase = 2; gi.t = 0; this.audio.playMaterialize(); }
            return;
        }
        // Phase 2: pips land one at a time; count them in as they arrive.
        const landed = Math.min(this.GEAR_PIPS, Math.floor(gi.t / this.GEAR_PIP_MS));
        while (gi.pips < landed) {
            gi.pips++;
            this.audio.playBeep();
            // THE PAYOFF, on the LAST pip rather than at the end of the scene: the ribbon
            // gauge materialises while the pip that filled it is still on screen.
            if (gi.pips === this.GEAR_PIPS) {
                this.state.unlocked.gearMeter = true;
                this.refreshGearDisplay();
            }
        }
        if (gi.t >= this.GEAR_PIP_MS * this.GEAR_PIPS + this.GEAR_SETTLE_MS) {
            this.gearInstall = null;
            this.state.gameState = 'DIALOG';
            this.dialogManager.start(TWO_BIT.tutorial, () => { this.state.gameState = 'PLAYING'; });
        }
    },

    // Gate: a context line (how you passed Denny) prepended to his intro, then the Thread
    // Suspension cutscene — 2-Bit grants the Pause Menu, you break the hold, and Gate flees,
    // smashing the east doorway open on his way out.
    npcGate(npc) {
        this.state.gameState = 'DIALOG';
        let gateLines = npc.dialog;
        const gotMap = !!this.state.unlocked.mapModule; // pickup IS install now
        if (gotMap) {
            gateLines = [GATE.contextGotMap, ...npc.dialog];
        } else if (this.state.unlocked.dennyMet) {
            gateLines = [GATE.contextDennyMet, ...npc.dialog];
        } else if (this.state.unlocked.dennySlipped) {
            gateLines = [GATE.contextDennySlipped, ...npc.dialog];
        }
        this.dialogManager.start(gateLines, () => {
            this.state.isSuspended = true; // Thread Suspension
            this.dialogManager.start(TWO_BIT.gateRescue, () => {
                this.state.unlocked.pauseMenu = true;
                this.state.gameState = 'PAUSED';
                this.onUnpauseCallback = () => {
                    this.state.isSuspended = false;
                    this.state.gameState = 'DIALOG';
                    this.dialogManager.start(GATE.override, () => {
                        this.state.gameState = 'PLAYING';
                        // Gate flees on-screen to the right doorway, smashes it, and exits.
                        const gate = this.npcs.find(n => n.id === 'gate');
                        if (gate) {
                            gate.leaving = true;
                            gate.exitDir = 'right';
                            // Grid-align the exit cell (canvas size need not be a multiple of
                            // gridSize) and aim for the real weak point so the breach he opens
                            // is the one you can follow through.
                            gate.exitX = Math.floor((this.canvas.width - 1) / this.gridSize) * this.gridSize;
                            const rwp = this.worldManager.getWeakPoint(this.worldManager.currentRoomX, this.worldManager.currentRoomY, 'right');
                            gate.exitY = rwp ? rwp.start + 2 * this.gridSize : Math.floor(this.canvas.height / 2 / this.gridSize) * this.gridSize;
                        }
                    });
                };
            });
        });
    },

    // Denny: apologetic, non-blocking. First meet drops his Sector Map beside him (2-Bit
    // chimes in); after that he just waves you through.
    //
    // "FIRST MEET" IS THE DURABLE FLAG, NOT THE NPC. Death wipes the room cache, so a
    // memory kept on the cached sprite (npc.met) reset with every respawn and he
    // re-introduced himself from the top each time — the same bug Gate had (playtest
    // round 4), and the same rule: story memory derives from `unlocked`. The MAP is
    // decoupled from the greeting on purpose: die() re-arms an unclaimed drop, and that
    // rescue used to work only BECAUSE he forgot you. He remembers now, and still
    // re-drops whenever the map is neither on the floor nor installed.
    npcDenny(npc) {
        this.state.gameState = 'DIALOG';
        const firstMeet = !this.state.unlocked.dennyMet;
        this.state.unlocked.dennyMet = true;
        npc.met = true;
        const lines = firstMeet ? npc.dialog : DENNY.whisper;
        const dropMap = !this.state.unlocked.dennyMapDropped && !this.state.unlocked.mapModule;
        this.dialogManager.start(lines, () => {
            this.state.gameState = 'PLAYING';
            if (dropMap) {
                this.state.unlocked.dennyMapDropped = true;
                const cell = this._mapDropCell(npc);
                this.npcs.push(new NPC(cell.x, cell.y, this.gridSize, 'mapitem', []));
                this.state.gameState = 'DIALOG';
                // 2-Bit spots it ONLY IF HE IS ON YOUR TAIL (BUGLOG BL-001). After the
                // drop-off he is a stall in Localhost, and his "Grab it!" still played
                // from two sectors away. Without him, Denny notices his own map.
                const chime = this.hasBiteSegment ? TWO_BIT.dennyMapChime : DENNY.mapDropAlone;
                this.dialogManager.start(chime, () => { this.state.gameState = 'PLAYING'; });
            }
        });
    },

    // Where Denny's map lands: a cell beside him that you can actually drive onto. It
    // used to be "the cell below him, or above if that is off-canvas" — which checked the
    // canvas edge but not the WALL RING, so a Denny who had tracked you to the bottom row
    // dropped his map inside the wall, where no head can go (the map chain, stranded).
    // Below, above, right, left, in that order; the first that is interior floor, empty,
    // and not under the worm. If he is somehow boxed in, the least-bad interior cell.
    _mapDropCell(npc) {
        const g = this.gridSize;
        const borders = this.state.unlocked.borders;
        const lo = borders ? g : 0;
        const hiX = borders ? this.ringRight : this.canvas.width;
        const hiY = borders ? this.ringBottom : this.canvas.height;
        const inside = (c) => c.x >= lo && c.x < hiX && c.y >= lo && c.y < hiY;
        const at = (c) => (o) => o && o.x === c.x && o.y === c.y;
        const taken = (c) => (this.obstacles || []).some(at(c)) || (this.glitches || []).some(at(c))
            || this.npcs.some(at(c)) || (this.dataMotes || []).some(at(c)) || at(c)(this.apple);
        const underWorm = (c) => this.snake.body.some(at(c));
        const around = [[0, g], [0, -g], [g, 0], [-g, 0]].map(([dx, dy]) => ({ x: npc.x + dx, y: npc.y + dy }));
        return around.find(c => inside(c) && !taken(c) && !underWorm(c))
            || around.find(c => inside(c) && !taken(c))
            || around.find(inside)
            || { x: npc.x, y: npc.y };
    },

    // Pick up Denny's map: it installs ON THE SPOT — the lift-and-fly animation plays
    // from the pickup cell straight into the HUD, then 2-Bit names the tool. (The old
    // ride-the-tail + drag-into-the-corner-socket ritual is CUT — see startModuleLoad.)
    npcMapItem(npc) {
        this.npcs = this.npcs.filter(n => n.id !== 'mapitem');
        this.startModuleLoad('map', npc.x, npc.y);
    },

    // Localhost welcome sign / townsfolk / Cadenza: read their lines and move on, no cost.
    npcSign(npc) {
        this.state.gameState = 'DIALOG';
        this.dialogManager.start(npc.dialog, () => { this.state.gameState = 'PLAYING'; });
    },

    npcCadenza(npc) {
        // ORDER: 1) show's over (Studio 07 Soundboard + bout) -> 2) FIRST CONTACT -> 3) RETURN visits.
        if (this.state.unlocked.encoreComplete) {
            this.openCadenzaSoundboard(npc);
            return;
        }
        this.state.gameState = 'DIALOG';
        if (!this.state.unlocked.cadenzaMet) {
            this.state.unlocked.cadenzaMet = true;
            this.dialogManager.start(CADENZA_SCENE, () => this.startEncore());
            return;
        }
        const intro = this.state.unlocked.lostVerseFound ? CADENZA_ENCORE.intro : CADENZA_ENCORE.introHole;
        this.dialogManager.start(intro, () => this.startEncore());
    },

    openCadenzaSoundboard(npc) {
        const u = this.state.unlocked;
        const openBoard = () => {
            this.state.gameState = 'SHOP';
            this.shopManager.open('cadenza', () => { this.state.gameState = 'PLAYING'; });
        };
        const deliverPendingModules = () => {
            if (!Array.isArray(u.cadenzaModulesFitted)) u.cadenzaModulesFitted = [];
            const unfitted = (u.cadenzaModulesFound || []).filter(id => !u.cadenzaModulesFitted.includes(id));
            if (!unfitted.length) return false;
            for (const id of unfitted) u.cadenzaModulesFitted.push(id);
            this.audio.playMaterialize();
            this.state.gameState = 'DIALOG';
            this.dialogManager.start(CADENZA_ENCORE.moduleDeliver, openBoard);
            return true;
        };
        if (!u.cadenzaAfterSeen) {
            u.cadenzaAfterSeen = true;
            this.state.gameState = 'DIALOG';
            this.dialogManager.start(CADENZA_ENCORE.after || npc.dialog, () => {
                if (!deliverPendingModules()) openBoard();
            });
            return;
        }
        if (deliverPendingModules()) return;
        const idlePool = CADENZA_ENCORE.studioIdle || [];
        const seen = u.cadenzaIdle || 0;
        if (seen < idlePool.length) {
            u.cadenzaIdle = seen + 1;
            this.state.gameState = 'DIALOG';
            this.dialogManager.start(idlePool[seen], openBoard);
            return;
        }
        openBoard();
    },

    // --- Nibble's black market ({11,-4}) --------------------------------------------
    // A real stall like 2-Bit's — her lineup lives in ShopManager.vendors.nibble.
    npcNibble(_npc) {
        this.openNibbleShop();
    },

    // Shoved a Glitch onto a fault socket: either Nibble's {11,-3} dead-drop breaker
    // (Crumple Buffer III + 2 caches) or a Wilds Quarantine Lockbox cage (BL-033).
    _triggerShuntSocket(sock) {
        const u = this.state.unlocked;
        if (sock && sock.wildsPuzzle) {
            const rk = sock.roomKey || `${this.worldManager.currentRoomX},${this.worldManager.currentRoomY}`;
            if (!Array.isArray(u.shuntPuzzlesSolved)) u.shuntPuzzlesSolved = [];
            if (!u.shuntPuzzlesSolved.includes(rk)) u.shuntPuzzlesSolved.push(rk);
            this.npcs = this.npcs.filter(n => n !== sock);
            const gateCells = (this.obstacles || []).filter(o => o.shuntGate).map(o => ({ x: o.x, y: o.y }));
            this.obstacles = (this.obstacles || []).filter(o => !o.shuntGate);
            this.spawnBurst([{ x: sock.x, y: sock.y }, ...gateCells]);
            this.audio.playMaterialize();
            this.state.gameState = 'DIALOG';
            this.dialogManager.start(WILDS_SHUNT_OPEN, () => { this.state.gameState = 'PLAYING'; });
            return;
        }
        u.shuntStashOpened = true;
        this.npcs = this.npcs.filter(n => n !== sock);
        this.spawnBurst([{ x: sock.x, y: sock.y }]);
        const g = this.gridSize;
        const cx = Math.floor(this.canvas.width / 2 / g) * g;
        const cy = Math.floor(this.canvas.height / 2 / g) * g;
        if (!(u.modulesFound || []).includes('11,-3')) {
            const mod = new NPC(cx - 2 * g, cy, g, 'uimodule', []);
            mod.grant = 'crumple3';
            mod.roomKey = '11,-3';
            this.npcs.push(mod);
        }
        this.npcs.push(new NPC(cx + 2 * g, cy - 2 * g, g, 'datacache', []));
        this.npcs.push(new NPC(cx + 2 * g, cy + 2 * g, g, 'datacache', []));
        this.audio.playMaterialize();
        this.state.gameState = 'DIALOG';
        this.dialogManager.start(SHUNT_STASH_OPEN, () => { this.state.gameState = 'PLAYING'; });
    },

    // Nibble's SALVAGE CLAWS: half (capped) of the mass corruption tears off you drops
    // as re-collectible Data motes at its shed cells — scoop your own spill back up
    // before you leave the room (motes clear on room change). Data = segments holds:
    // re-eating a mote regrows +1 and scores +1 (collectData handles motes anywhere).
    dropSalvage(cells, cap = Infinity) {
        if (!this.state.upgrades.salvage || !cells || !cells.length) return;
        const want = Math.min(cap, Math.ceil(cells.length / 2));
        const occ = new Set();
        for (const o of [...this.snake.body, this.apple, ...(this.glitches || []),
                         ...(this.obstacles || []), ...this.npcs, ...(this.dataMotes || [])]) {
            if (o) occ.add(`${o.x},${o.y}`);
        }
        let dropped = 0;
        for (const c of cells) {
            if (dropped >= want) break;
            if (c.x < 0 || c.y < 0 || c.x >= this.canvas.width || c.y >= this.canvas.height) continue;
            const key = `${c.x},${c.y}`;
            if (occ.has(key)) continue;
            occ.add(key);
            this.dataMotes.push({ x: c.x, y: c.y, salvage: true });
            dropped++;
        }
    },

    // A growth cache: one bite, +4 Data and +4 length (coupled) — the Wilds' reason
    // to explore. Consumed for THIS run only — it regenerates with the run (owner ruling:
    // caches are part of what the world grows back after a death, the incremental rhythm;
    // an earlier comment here claimed permanence and was wrong about the code AND the
    // intent). Contrast uimodule/lorefrag one-shots, which gate on durable flags.
    npcDataCache(npc) {
        this.npcs = this.npcs.filter(n => n !== npc);
        this.state.addScore(4);
        this.growSnake(4);
        this.audio.playBeep();
        this.checkUnlocks();
        this.refreshScore();
    },

    // A found Wilds UI/diagnostic module (gear meter, sector readout, map-pins tool,
    // extra pin shapes). Grants its effect, records the room so it never respawns, and
    // reads out the pickup line. Mass-neutral (picking up a tool never docks length).
    npcUiModule(npc) {
        const u = this.state.unlocked;
        const key = npc.roomKey || `${this.worldManager.currentRoomX},${this.worldManager.currentRoomY}`;
        // A duplicate pin-shape pickup (shouldn't happen — suppressed by modulesFound —
        // but guard anyway) shouldn't over-count.
        if ((u.modulesFound || []).includes(key)) { this.npcs = this.npcs.filter(n => n !== npc); return; }
        let lines = UI_MODULES.gearMeter;
        if (npc.grant === 'gearMeter') { u.gearMeter = true; lines = UI_MODULES.gearMeter; }
        else if (npc.grant === 'coordReadout') { u.coordReadout = true; lines = UI_MODULES.coordReadout; }
        else if (npc.grant === 'mapPins') {
            u.mapPinsTool = true;
            u.pinShapes = (u.pinShapes || 0) + 1;
            lines = u.mapModule ? UI_MODULES.mapPins : UI_MODULES.mapPinsNoMap;
        }
        else if (npc.grant === 'pinShape') {
            u.pinShapes = (u.pinShapes || 0) + 1;
            lines = (u.mapModule || !UI_MODULES.pinShapeNoMap) ? UI_MODULES.pinShape : UI_MODULES.pinShapeNoMap;
        }
        else if (npc.grant === 'redline') { u.redline = true; lines = UI_MODULES.redline; }
        else if (npc.grant === 'resonanceRadar') { u.resonanceRadar = true; lines = UI_MODULES.resonanceRadar; }
        else if (npc.grant === 'crumple2') {
            // The ROM Vault's prize: Crumple tier 2 (shed 6, not 10). Never DOWNGRADES a
            // player who somehow reaches tier 2+ first.
            this.state.upgrades.crumpleLevel = Math.max(this.state.upgrades.crumpleLevel, 2);
            lines = UI_MODULES.crumple2;
        } else if (npc.grant === 'crumple3') {
            // Nibble's {11,-3} Glitch-Shunt breaker prize: Crumple tier 3 (shed 3).
            this.state.upgrades.crumpleLevel = Math.max(this.state.upgrades.crumpleLevel, 3);
            lines = UI_MODULES.crumple3;
        }
        if (!u.modulesFound) u.modulesFound = [];
        u.modulesFound.push(key);
        this.npcs = this.npcs.filter(n => n !== npc);
        this.audio.playMaterialize();
        this.state.gameState = 'DIALOG';
        this.dialogManager.start(lines, () => { this.state.gameState = 'PLAYING'; });
    },

    // --- INSTALL DISKS, KEYS, AND WHAT THE RESIDENTS KNOW (content/items.js) -----------
    // Is this piece of software already fitted?
    softwareInstalled(id) {
        const up = this.state.upgrades, u = this.state.unlocked;
        if (id === 'redline') return !!u.redline;
        if (id === 'lockMap') return !!u.lockMap;
        if (id === 'crumple') return up.crumpleLevel > 0;
        return !!up[id];
    },
    // ...or at least in hand (picked up, or fitted under the old rules)?
    softwareKnown(id) {
        return (this.state.unlocked.softwareFound || []).includes(id) || this.softwareInstalled(id);
    },

    // AN INSTALL DISK on the floor. Picking it up is durable and mass-neutral, like any
    // found module — and each disk announces what it DOES on pickup, though 2-Bit still
    // has to wire it in at his stall (ShopManager).
    npcSoftware(npc) {
        const u = this.state.unlocked;
        const def = SOFTWARE[npc.soft];
        this.npcs = this.npcs.filter(n => n !== npc);
        if (!def) return;
        if (!Array.isArray(u.softwareFound)) u.softwareFound = [];
        if (!u.softwareFound.includes(npc.soft)) u.softwareFound.push(npc.soft);
        this.audio.playMaterialize();
        this.state.gameState = 'DIALOG';
        const bespoke = SOFTWARE_LINES.disks && SOFTWARE_LINES.disks[npc.soft];
        const lines = bespoke || SOFTWARE_LINES.pickup.map(l => l.replace('{NAME}', def.name.toUpperCase()));
        this.dialogManager.start(lines, () => { this.state.gameState = 'PLAYING'; });
    },

    // BL-035: Studio 07 Soundboard hardware module found in the Wilds — rides your tail until delivered to Cadenza.
    npcAudioModule(npc) {
        const u = this.state.unlocked;
        const modId = npc.audioMod;
        this.npcs = this.npcs.filter(n => n !== npc);
        if (!modId || !CADENZA_MODULES[modId]) return;
        if (!Array.isArray(u.cadenzaModulesFound)) u.cadenzaModulesFound = [];
        if (!u.cadenzaModulesFound.includes(modId)) u.cadenzaModulesFound.push(modId);
        this.audio.playMaterialize();
        this.state.gameState = 'DIALOG';
        const lines = (CADENZA_MODULE_LINES && CADENZA_MODULE_LINES[modId]) || [
            `STUDIO 07 HARDWARE — ${CADENZA_MODULES[modId].name.toUpperCase()}.`,
            "SYSTEM: Console part hitched to tail — bring to Cadenza in Sound Test 07 [8,3].",
        ];
        this.dialogManager.start(lines, () => { this.state.gameState = 'PLAYING'; });
    },

    // A KEY. Durable, counted, and gone from its room for good. Only the first one
    // stops to explain itself; after that a key is a beep and a number on the ribbon.
    npcKey(npc) {
        const u = this.state.unlocked;
        const key = npc.roomKey || `${this.worldManager.currentRoomX},${this.worldManager.currentRoomY}`;
        this.npcs = this.npcs.filter(n => n !== npc);
        if (!Array.isArray(u.keysFound)) u.keysFound = [];
        if (u.keysFound.includes(key)) return;
        u.keysFound.push(key);
        u.keys = (u.keys || 0) + 1;
        this.audio.playBeep();
        this.refreshScore();
        if (u.keyTold) return;
        u.keyTold = true;
        this.state.gameState = 'DIALOG';
        this.dialogManager.start(KEY_LINES.pickup, () => { this.state.gameState = 'PLAYING'; });
    },

    // BL-029: Environmental lore logs are removed from the room on pickup and filed into
    // your Pause Menu's [G] ARCHIVED LOGS reader so you can re-read them anytime.
    npcLoreFrag(npc) {
        const u = this.state.unlocked;
        const key = npc.roomKey || `${this.worldManager.currentRoomX},${this.worldManager.currentRoomY}`;
        this.npcs = this.npcs.filter(n => n !== npc);
        if (!Array.isArray(u.logsFound)) u.logsFound = [];
        if (!u.logsFound.includes(key)) u.logsFound.push(key);
        this.audio.playBeep();
        this.state.gameState = 'DIALOG';
        const lines = [...(npc.dialog || []), LOG_ARCHIVED_LINE];
        this.dialogManager.start(lines, () => { this.state.gameState = 'PLAYING'; });
    },

    // A resident of Localhost: their own line, then the one disk they know about — where
    // it is, or (once you have it) what they think of that. Wilds citizens carry no clue.
    npcCitizen(npc) {
        if (this.state.unlocked.cardDeckUnlocked && typeof npc.residentIdx === 'number') {
            if (this._parlorReadyIdx === npc.residentIdx) {
                this._parlorReadyIdx = null;
                this.startCardMatch(`citizen_${npc.residentIdx}`, 0);
                return;
            }
            this._parlorReadyIdx = npc.residentIdx;
            this.state.gameState = 'DIALOG';
            const lines = [...(npc.dialog || []), ...this._residentClue(npc.clue), CARD_WORLD_LINES.citizenInvite];
            this.dialogManager.start(lines, () => { this.state.gameState = 'PLAYING'; });
            return;
        }
        this.state.gameState = 'DIALOG';
        const lines = [...(npc.dialog || []), ...this._residentClue(npc.clue)];
        this.dialogManager.start(lines, () => { this.state.gameState = 'PLAYING'; });
    },
    _residentClue(id) {
        const c = id && SOFTWARE_CLUES[id];
        if (!c) return [];
        return this.softwareKnown(id) ? c.found : c.clue;
    },

    // Map Pins: cycle a sector's annotation through {none, shape0..shapeN-1}.
    // Defaults to the current room when called with no argument; Pause Route Map passes cursor key.
    cycleMapPin(targetKey = null) {
        if (!this.state.unlocked.mapPinsTool) return;
        const shapes = Math.max(1, this.state.unlocked.pinShapes || 1);
        const key = targetKey || `${this.worldManager.currentRoomX},${this.worldManager.currentRoomY}`;
        const cur = this.mapPins[key];
        // none -> 0 -> 1 -> ... -> shapes-1 -> none
        if (cur === undefined) this.mapPins[key] = 0;
        else if (cur + 1 >= shapes) delete this.mapPins[key];
        else this.mapPins[key] = cur + 1;
        this.audio.playBeep();
    },

    npcRefugee(npc) {
        this.state.gameState = 'DIALOG';
        if (this.carriedRefugee) {
            this.dialogManager.start(REFUGEE_BUSY, () => { this.state.gameState = 'PLAYING'; });
            return;
        }
        const key = npc.roomKey || `${this.worldManager.currentRoomX},${this.worldManager.currentRoomY}`;
        this.dialogManager.start([...(npc.dialog || []), ...REFUGEE_ATTACH], () => {
            this.carriedRefugee = key;
            this.npcs = this.npcs.filter(n => n !== npc);
            this.snake.body.push({ x: npc.x, y: npc.y }); // aboard — same ride as 2-Bit's
            this.audio.playBeep();
            this.state.gameState = 'PLAYING';
        });
    },

    // BOTH intake stations are 3x3 buildings whose every cell carries the handler —
    // so without a latch, each cell the head touched replayed the same read (playtest
    // round 4: "each square makes you reread the same text"). The latch (_intakeRead)
    // makes a building ONE object: one read per contact episode, re-armed only once the
    // head has actually left the structure (cleared in the move-tick). A delivery
    // always goes through regardless of the latch — the latch guards words, not verbs.
    npcCommons(npc) {
        if (this.carriedRefugee) {
            if (this._intakeCancelHold && this._intakeCancelHold.has(npc.id)) return;
            return this._promptRefugeeIntake(false);
        }
        if (this._intakeRead.has(npc.id)) return; // still touching — one object, one read
        this._intakeRead.add(npc.id);
        this.state.gameState = 'DIALOG';
        this.dialogManager.start(npc.dialog, () => { this.state.gameState = 'PLAYING'; });
    },

    get MINE_INTAKE_PAYOUT() { return 8; }, // immediate Data advance spilled to the hopper per miner assigned

    npcMinegate(npc) {
        if (this.carriedRefugee) {
            if (this._intakeCancelHold && this._intakeCancelHold.has(npc.id)) return;
            return this._promptRefugeeIntake(true);
        }
        if (this._intakeRead.has(npc.id)) return;
        this._intakeRead.add(npc.id);
        this.state.gameState = 'DIALOG';
        // The gate reads out the operation: miners, stockpile, active industrial perks.
        const u = this.state.unlocked;
        const cap = 20 * (u.refugeesMined >= 2 ? 2 : 1);
        const perks = [];
        if (u.refugeesMined >= 2) perks.push('Deep Vein 2x cap');
        if (u.refugeesMined >= 3) perks.push("2-Bit Compression II stock");
        if (u.refugeesMined >= 5) perks.push('Refinery 1.5x output');
        const perkTag = perks.length ? ` [${perks.join(' · ')}]` : '';
        const status = u.refugeesMined > 0
            ? [`MINE LEDGER: ${u.refugeesMined} miner(s). Hopper: ${Math.floor(u.mineStockpile)}/${cap}.${perkTag} Walk the motes outside to collect.`]
            : npc.dialog;
        this.dialogManager.start(status, () => { this.state.gameState = 'PLAYING'; });
    },

    // BL-024: Confirm refugee drop-off with 2-Bit before committing to Commons or Mines
    // (with escalating anxiety across the 5 Mine deliveries). SPACE confirms; N / ESC steps back.
    _promptRefugeeIntake(mined) {
        const bldg = mined ? 'minegate' : 'commons';
        this._intakeRead.add(bldg);
        this._intakeConfirmBuilding = bldg;
        this._intakeConfirmPending = true;
        this.state.gameState = 'DIALOG';
        const u = this.state.unlocked;
        let promptLines;
        if (mined) {
            const tiers = INTAKE.confirmMine || [];
            const idx = Math.max(0, Math.min((u.refugeesMined || 0), tiers.length - 1));
            promptLines = tiers[idx] || ["2-Bit: You sure about the Mine? [SPACE: Confirm · N / ESC: Step Back]"];
        } else {
            promptLines = INTAKE.confirmCommons || ["2-Bit: Drop 'em off at The Commons? [SPACE: Confirm · N / ESC: Step Back]"];
        }
        this.dialogManager.start(promptLines, () => {
            this._intakeConfirmPending = false;
            this._deliverRefugee(mined);
        });
    },

    cancelIntakeConfirm() {
        if (!this._intakeConfirmPending) return;
        this._intakeConfirmPending = false;
        if (!this._intakeCancelHold) this._intakeCancelHold = new Set();
        if (this._intakeConfirmBuilding) this._intakeCancelHold.add(this._intakeConfirmBuilding);
        this._intakeConfirmBuilding = null;
        this.dialogManager.currentDialog = null;
        this.dialogManager.onComplete = null;
        if (this.dialogManager.container) this.dialogManager.container.classList.add('hidden');
        this.audio.playDoot();
        this.state.gameState = 'PLAYING';
    },

    // Resolve a delivery (the head-end of the moral engine). The refugee's origin room is
    // marked delivered (they never respawn there); their passenger segment leaves with
    // them (mass-neutral round trip: +1 aboard, -1 here).
    _deliverRefugee(mined) {
        this.state.gameState = 'DIALOG';
        this._intakeRead.add(mined ? 'minegate' : 'commons'); // no instant flavor re-read after
        const u = this.state.unlocked;
        if (!u.refugeesDelivered) u.refugeesDelivered = [];
        u.refugeesDelivered.push(this.carriedRefugee);
        this.carriedRefugee = null;
        if (this.snake.body.length > 1) this.snake.body.pop(); // their seat leaves with them
        let lines;
        if (mined) {
            u.refugeesMined = (u.refugeesMined || 0) + 1;
            const cap = 20 * (u.refugeesMined >= 2 ? 2 : 1);
            u.mineStockpile = Math.min(cap, (u.mineStockpile || 0) + this.MINE_INTAKE_PAYOUT);
            // Refresh the floor pile immediately so the 8-Data signing advance spills out
            // beside the shaft right as the cage drops (sweep stale mine motes first so
            // floor motes never exceed mineStockpile).
            this.dataMotes = (this.dataMotes || []).filter(m => !m.mine);
            this._seedReserveMotes();
            lines = [...INTAKE.mine];
            // 2-Bit's one-time unease, and Hydratia's one-time insistence (post-catch).
            if (!u.mineFirst2BitDone) { u.mineFirst2BitDone = true; lines.push(...INTAKE.mineFirst2Bit); }
            if (u.hydratiaFound && !u.mineInsistDone) { u.mineInsistDone = true; lines.push(...INTAKE.mineInsistHydratia); }
        } else {
            u.refugeesFreed = (u.refugeesFreed || 0) + 1;
            // WHAT THEY KNOW (BUGLOG BL-014): each resident you free knows where one
            // install disk is. They say so as they settle in — the reward for the rescue
            // lands on the rescue — and again whenever you bump them.
            const clue = RESIDENT_CLUES[(u.refugeesFreed - 1) % RESIDENT_CLUES.length];
            lines = [...INTAKE.free, ...this._residentClue(clue)];
            // They settle in NOW (a validated free cell; the room's canonical regeneration
            // seats them at their proper home from the refugeesFreed count on later runs).
            const voices = [LOCALHOST_CITIZENS.newFace, LOCALHOST_CITIZENS.cadenzaHint, LOCALHOST_CITIZENS.nibbleHint,
                            LOCALHOST_CITIZENS.cacheClue1, LOCALHOST_CITIZENS.cacheClue2];
            const pos = this.worldManager.roomGenerator.spawnValidApple(this.obstacles || [], this.glitches || [], this.npcs || [], [...this.snake.body, ...(this.dataMotes || [])]);
            const citizen = new NPC(pos.x, pos.y, this.gridSize, 'citizen', voices[(u.refugeesFreed - 1) % voices.length]);
            citizen.clue = clue;
            citizen.residentIdx = (u.refugeesFreed - 1) % voices.length;
            this.npcs.push(citizen);
        }
        this.audio.playMaterialize();
        this.dialogManager.start(lines, () => { this.state.gameState = 'PLAYING'; });
    },

    npcQuantcy(npc) {
        const u = this.state.unlocked;
        if (!u.quantcyMet) {
            u.quantcyMet = true;
            this.state.gameState = 'DIALOG';
            const intro = (npc.dialog && npc.dialog.length) ? npc.dialog : QUANTCY.intro;
            this.dialogManager.start(intro, () => this.openQuantcyBank());
            return;
        }
        // Rotating teller remarks on return visits (one per visit until spent, then straight to ledger).
        const seen = u.quantcyIdle || 0;
        if (Array.isArray(QUANTCY.idle) && seen < QUANTCY.idle.length) {
            u.quantcyIdle = seen + 1;
            const entry = QUANTCY.idle[seen];
            const lines = Array.isArray(entry) ? entry : [entry];
            this.state.gameState = 'DIALOG';
            this.dialogManager.start(lines, () => this.openQuantcyBank());
            return;
        }
        this.openQuantcyBank();
    },

    openQuantcyBank() {
        this.state.gameState = 'SHOP';
        this.shopManager.open('quantcy', () => { this.state.gameState = 'PLAYING'; });
    },

    // A withdrawal: the whole vault (principal + accrued yield, floored) converts to a
    // pending payout that materializes as motes in his room — each worth EXACTLY 1 Data
    // (no Compression multiplier; see collectData). Uncollected payout persists (durable)
    // and re-seeds on every visit until it's all been carried off.
    quantcyWithdraw() {
        const u = this.state.unlocked;
        const total = Math.floor((u.quantcyPrincipal || 0) + (u.quantcyYield || 0));
        if (total < 1) return;
        u.quantcyPrincipal = 0;
        u.quantcyYield = 0;
        u.quantcySectors = []; // clean expedition ledger for the next deposit
        u.quantcyPayout = (u.quantcyPayout || 0) + total;
        this.shopManager.close(); // back to the room — the motes are waiting
        // Sweep any vault motes already on the floor before re-seeding: the payout
        // counter represents ALL uncollected value, so stale motes + a fresh full seed
        // would put more Data on the floor than the counter backs (a mint).
        this.dataMotes = (this.dataMotes || []).filter(m => !m.vault);
        this._seedReserveMotes();
        this.audio.playMaterialize();
    },

    // Seed pending reserve motes (Quantcy's payout at his vault; the Mine's stockpile by
    // the minegate). Clustered around an anchor, capped per entry (the counters persist,
    // so the rest re-seeds next visit). Tagged so collectData drains the right counter.
    _seedReserveMotes() {
        const u = this.state.unlocked;
        const rx = this.worldManager.currentRoomX, ry = this.worldManager.currentRoomY;
        const g = this.gridSize;
        const lm = this.worldManager.landmarks;
        if (lm.quantcy && rx === lm.quantcy.x && ry === lm.quantcy.y && (u.quantcyPayout || 0) >= 1) {
            const qNpc = (this.npcs || []).find(n => n.id === 'quantcy');
            const qx = qNpc ? qNpc.x : Math.floor(this.canvas.width / 2 / g) * g;
            const qy = qNpc ? qNpc.y + 3 * g : Math.floor(this.canvas.height / 2 / g) * g + 3 * g;
            this._seedMotesAround(qx, Math.min(this.ringBottom - 2 * g, qy), Math.min(Math.floor(u.quantcyPayout), 12), 'vault');
        }
        if (rx === 5 && ry === 0 && (u.mineStockpile || 0) >= 1) {
            const ax = (this._cols - 6) * g, ay = (this._rows - 6) * g; // by the minegate
            this._seedMotesAround(ax, ay, Math.min(Math.floor(u.mineStockpile), 12), 'mine');
        }
    },

    // Cluster `count` tagged motes around an anchor cell (±2), skipping anything occupied.
    _seedMotesAround(ax, ay, count, tag) {
        const g = this.gridSize;
        const occupied = new Set(this.snake.body.map(s => `${s.x},${s.y}`));
        if (this.apple) occupied.add(`${this.apple.x},${this.apple.y}`);
        for (const n of this.npcs) occupied.add(`${n.x},${n.y}`);
        for (const o of (this.obstacles || [])) occupied.add(`${o.x},${o.y}`);
        for (const gl of (this.glitches || [])) occupied.add(`${gl.x},${gl.y}`);
        for (const m of (this.dataMotes || [])) occupied.add(`${m.x},${m.y}`);
        let placed = 0, guard = 0;
        while (placed < count && guard < 300) {
            guard++;
            const dx = Math.floor(Math.random() * 5) - 2, dy = Math.floor(Math.random() * 5) - 2;
            const x = ax + dx * g, y = ay + dy * g;
            if (x < this.ringLeft || y < this.ringTop || x >= this.ringRight || y >= this.ringBottom) continue;
            const key = `${x},${y}`;
            if (occupied.has(key)) continue;
            occupied.add(key);
            const mote = { x, y };
            mote[tag] = true;
            this.dataMotes.push(mote);
            placed++;
        }
    },

    // --- HYDRATIA'S STALL (Localhost, post-catch): the autosave machinery --------------
    openHydratiaShop() {
        const u = this.state.unlocked;
        const open = () => {
            this.state.gameState = 'SHOP';
            this.shopManager.open('hydratia', () => { this.state.gameState = 'PLAYING'; });
        };
        if (!u.hydratiaStallMet) {
            u.hydratiaStallMet = true;
            this.state.gameState = 'DIALOG';
            this.dialogManager.start(HYDRATIA_STALL.intro, open);
            return;
        }
        const idlePool = HYDRATIA_STALL.idle || [];
        const seen = u.hydratiaIdle || 0;
        if (seen < idlePool.length) {
            u.hydratiaIdle = seen + 1;
            this.state.gameState = 'DIALOG';
            this.dialogManager.start(idlePool[seen], open);
            return;
        }
        open();
    },

    // Hydratia's silent shadow copy: serialize() to the per-file AUTO buffer (never the
    // manual file — Cache's named commit stays sacred). serialize() structurally cannot
    // contain score, so an autosave can never bank carried Data past a death (decision 1).
    //
    // NO saveFunction gate here (playtest round 4: "bought two upgrades, refreshed, lost
    // everything"). Her tiers are purchasable without ever meeting Cache, and the old
    // guard made every one of those purchases a silent no-op — the player paid for a
    // backup that never wrote. Her shadow buffer is HER machinery, not Cache's: the tier
    // flags gating the call sites are the only prerequisite her product actually has.
    autoCommit() {
        this.saveManager.saveAuto(this.activeSlot, this.serialize());
    },

    // Cache's staged Hub conversation. Like 2-Bit, she offers no real choice — finishing
    // the dialog IS the transaction. Each call advances her one stage and, when the dialog
    // closes, fades her out (dismissCache); she returns next Hub visit until she's given
    // directions (stage 3) and left for good. The NEW lines below are DRAFTS — the voice
    // is the owner's to punch up; the stage-1 grant lines are kept verbatim.
    talkToCache(npc) {
        const u = this.state.unlocked;
        const done = (extra) => () => { this.state.gameState = 'PLAYING'; if (extra) extra(); this.dismissCache(npc); };

        // No Pause Menu yet -> nowhere to file anything. Brush-off; no progress made.
        if (u.cacheStage === 0 && !u.pauseMenu) {
            this.dialogManager.start(CACHE.brushOffNoPause, done());
            return;
        }

        if (u.cacheStage === 0) {
            // FIRST help: grant the Save Function (and she "builds" the title screen).
            u.cacheStage = 1;
            u.saveFunction = true;
            u.startScreenUnlocked = true;
            this.dialogManager.start(CACHE.grant, done());
        } else if (u.cacheStage === 1) {
            // SECOND call: the spare-data gift. From now on the Hub seeds Data on respawn.
            // spareDataUnlocked is its OWN flag (not cacheStage>=2) so retiring the questline
            // elsewhere — e.g. meeting her at Cold Storage — can't silently switch it on.
            u.cacheStage = 2;
            u.spareDataUnlocked = true;
            this.dialogManager.start(CACHE.spareData, done(() => this.seedHubData())); // drop the first pile now; later piles come on respawn
        } else if (u.cacheStage === 2) {
            // THIRD call: directions. Her sector goes on your map; she leaves the Hub. The
            // map marker only draws once the Topology Map is installed, so DON'T promise
            // "it's on your map" if you don't have one — lean on the verbal directions (which
            // both variants also give, so the sector is findable regardless).
            u.cacheStage = 3;
            const d = CACHE.directions;
            // Only promise "it's on your map" if you actually have the Topology Map installed;
            // both variants also give verbal directions (d.location), so it's findable regardless.
            const directionsLine = this.state.unlocked.mapModule ? d.withMap : d.noMap;
            this.dialogManager.start([d.intro, directionsLine, d.location, d.outro], done());
        } else {
            // stage >= 3: she no longer manifests here — defensive echo only.
            this.dialogManager.start(CACHE.defensiveEcho, done());
        }
    },

    // Cache at home in Cold Storage — reachable via her map marker OR by wandering north
    // before ever doing the Hub CACHE puzzle. Meeting her here retires the Hub apparition
    // (cacheStage 3) and, if you never got the Save Function, she installs it now (given a
    // Pause Menu to file it into). Coherent regardless of the puzzle. New lines are DRAFTS.
    talkToCacheHome(_npc) {
        const u = this.state.unlocked;
        let lines;

        // ORDER MATTERS — the branches below are numbered in the sequence a player meets
        // them. Teaching Save (2) MUST outrank the contamination refusal (3a): she is the
        // only source of the Save Function, so nothing may stand between a first-time
        // visitor and learning to save.

        // 1+2) NO SAVE YET — the first meeting. She is the ONLY source of the Save
        //    Function, so this whole block outranks the contamination refusal below.
        if (!u.saveFunction) {
            // 1) No Pause Menu -> nowhere to file a Save. Turn you away and change NOTHING
            //    (the Hub puzzle stays intact); come back with a Diagnostic Module.
            if (!u.pauseMenu) {
                this.dialogManager.start(CACHE.home.brushOff, () => { this.state.gameState = 'PLAYING'; });
                return;
            }
            // 2) She installs the Save Function on the spot. NEVER blocked: not by
            //    corruption, not by anything. (This used to sit BELOW the needPurge
            //    refusal, so a contaminated player who reached her by the fight-free x=4
            //    bypass was bounced to Heur's Bay and could never be taught to save at
            //    all.) Settles her questline (stage 3). If the purge is already done she
            //    rolls straight on into the checkpoint demand, exactly as before.
            u.saveFunction = true;
            u.startScreenUnlocked = true;
            u.cacheFound = true;
            u.cacheStage = 3;
            lines = u.purgeComplete
                ? [...CACHE.home.install, ...CACHE_CHECKPOINT.demand]
                : CACHE.home.install;
            this.dialogManager.start(lines, () => { this.state.gameState = 'PLAYING'; });
            return;
        }

        // 3) She has already taught you to save — from here the CHECKPOINT rules apply.
        //    (Reachable with or without a Pause Menu: Save can also come from the Hub
        //    CACHE puzzle, and that player still deserves the warm chat, not a brush-off.)
        u.cacheFound = true;
        if (u.cacheStage < 3) u.cacheStage = 3;

        // 3a) UN-SCRUBBED CLIMBER (carrying Nibble's Shunt OR climbing once the Ascent is
        //     armed, without having cleared Heur's Bay {5,-1}): she won't unseal the ROM
        //     checkpoint for an un-decontaminated copy, whether you took Nibble's detour or
        //     slipped up the x=4 bypass without visiting Heur first (BL-009).
        if (!u.purgeComplete && (this.state.upgrades.corruptHandler || u.ascentArmed)) {
            this.dialogManager.start(CACHE_CHECKPOINT.needPurge, () => { this.state.gameState = 'PLAYING'; });
            return;
        }

        // 3b) THE CHECKPOINT (armed once the purge is survived): Cold Storage is read-only
        //     — sanctuary — and Cache will not open the one-way door north until you're
        //     FILED. The reboot beyond flushes volatile memory; only a ROM save carries you
        //     across. Committing the save (Pause -> S, in this room) breaches the door.
        if (u.purgeComplete) {
            if (u.checkpointOpen) {
                lines = this._diedSinceCheckpoint ? CACHE_CHECKPOINT.reopen : CACHE_CHECKPOINT.open;
                this._diedSinceCheckpoint = false;
            } else {
                lines = CACHE_CHECKPOINT.demand;
            }
        } else {
            // 3c) Clean and pre-purge: a calmer at-home chat.
            lines = CACHE.home.haveSave;
        }
        this.dialogManager.start(lines, () => { this.state.gameState = 'PLAYING'; });
    },

    // Start Cache's fade-out after she speaks. `leaving` makes her non-interactive during
    // the dissolve; updateCacheFade removes her at alpha 0.
    dismissCache(npc) {
        npc.appearing = false;
        npc.fading = true;
        npc.leaving = true;
        if (npc.alpha === undefined) npc.alpha = 1;
    },

    // Animate Cache's materialise (fade in) / dissolve (fade out) every frame. In-place
    // removal keeps this.npcs === the cached room's array so a faded apparition isn't
    // left behind in it.
    updateCacheFade(dt) {
        for (let i = this.npcs.length - 1; i >= 0; i--) {
            const npc = this.npcs[i];
            if (npc.appearing) {
                npc.alpha = Math.min(1, (npc.alpha ?? 0) + dt / 500);
                if (npc.alpha >= 1) { npc.alpha = 1; npc.appearing = false; }
            } else if (npc.fading) {
                npc.alpha = (npc.alpha ?? 1) - dt / 700;
                if (npc.alpha <= 0) this.npcs.splice(i, 1);
            }
        }
    },

    // Cache's spare-data gift: a small pile (5-10) of collectible Data clustered around
    // your wake-up cell ({0,0} centre early; Localhost [5,0]'s plaza once loopback moves).
    // Re-seeded fresh on respawn/load (refreshDynamicRoomContent).
    seedHubData() {
        const g = this.gridSize;
        const head = this.snake && this.snake.head;
        const cx = head ? head.x : Math.floor(this.canvas.width / 2 / g) * g;
        const cy = head ? head.y : Math.floor(this.canvas.height / 2 / g) * g;
        const borders = !!this.state.unlocked.borders;
        const loX = borders ? this.ringLeft : 0, hiX = borders ? this.ringRight : this.canvas.width;
        const loY = borders ? this.ringTop : 0, hiY = borders ? this.ringBottom : this.canvas.height;
        const count = 5 + Math.floor(Math.random() * 6); // 5..10
        this.dataMotes = (this.dataMotes || []).filter(m => m.vault || m.mine || m.salvage);
        const occupied = new Set(this.snake.body.map(s => `${s.x},${s.y}`));
        if (this.apple) occupied.add(`${this.apple.x},${this.apple.y}`);
        for (const n of this.npcs) occupied.add(`${n.x},${n.y}`);
        for (const o of (this.obstacles || [])) occupied.add(`${o.x},${o.y}`);
        // Exclude persisted Glitches and any reserve motes already on the floor.
        for (const gl of (this.glitches || [])) occupied.add(`${gl.x},${gl.y}`);
        for (const m of this.dataMotes) occupied.add(`${m.x},${m.y}`);
        let placed = 0, guard = 0;
        while (placed < count && guard < 300) {
            guard++;
            const dx = Math.floor(Math.random() * 5) - 2; // cluster: -2..2 cells
            const dy = Math.floor(Math.random() * 5) - 2;
            const x = cx + dx * g, y = cy + dy * g;
            if (x < loX || y < loY || x >= hiX || y >= hiY) continue;
            const key = `${x},${y}`;
            if (occupied.has(key)) continue;
            occupied.add(key);
            this.dataMotes.push({ x, y });
            placed++;
        }
    },

    // Place a room's dynamic (never-saved) occupants after its entities load: Cache's
    // apparition and her spare-data motes. Motes are her gift "when you spawn", so they are
    // only (re)seeded on a respawn/load (seedMotes=true) at your active respawn home — NOT
    // on an ordinary walk-in, so pacing a doorway can't farm a fresh pile.
    refreshDynamicRoomContent(seedMotes = false) {
        if (this.isCacheApparitionRoom() && this.state.unlocked.cacheStage < 3
            && (this.deathCode === 'CACHE' || this.state.unlocked.cachePending)) {
            // A pending summons (the code completed away from home — a Wilds bounce or
            // a checkpoint respawn) is consumed on the next visit to an apparition room.
            this.state.unlocked.cachePending = false;
            this.spawnCacheNpc();
        }
        this.dataMotes = [];
        const dest = this.respawnDestination();
        const atRespawnHome = !this.state.unlocked.checkpointOpen
            && this.worldManager.currentRoomX === dest.x
            && this.worldManager.currentRoomY === dest.y;
        if (atRespawnHome && seedMotes && this.state.unlocked.spareDataUnlocked) this.seedHubData();
        // Reserve motes (Quantcy's pending payout at his vault; the Mine's stockpile by
        // the minegate) re-seed on EVERY entry to their room — they're your own stored
        // Data awaiting embodiment, capped at the counters, so there's nothing to farm.
        this._seedReserveMotes();
    },
};
