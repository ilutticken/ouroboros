import { NPC } from '../entities/NPC.js';
import { Glitch } from '../entities/Glitch.js';
import { RESIDENT_CLUES, KEY_ROOMS, LOCKED_ROOMS, softwareInRoom, cadenzaModuleInRoom } from '../content/items.js';
import { WILDS_CARD_ROOMS } from '../content/cards.js';
import { DENNY_INTRO, LOCALHOST_SIGN, LOCALHOST_CITIZENS, GATE_INTRO, CADENZA_SCENE, CACHE_HOME_SCENE,
         WILDS_CITIZENS, LORE_FRAGS, BOOTH_LORE, ROM_VAULT, REFUGEES, QUANTCY, INTAKE,
         SHUNT_SOCKET, WILDS_SHUNT_SOCKET, LOCKED_LORE, HARMONIC_PLAQUE, HARMONIC_VAULT_LORE } from '../content/dialogue.js';

// Fixed Wilds discovery rooms (matches the Topology Scan reference map).
// Growth caches: a one-bite mass payout ('datacache', +4 Data & +4 length) so a lap of
// the Wilds makes you longer — exploration IS progression (feeds the Encore length gate
// and gear-3 breaches). Lore fragments and wandering clue-givers populate the deep Wilds.
const GROWTH_CACHE_ROOMS = new Set(['7,-3', '9,1', '3,5', '11,-1']);

// Wilds-found UI / Pause-Menu utility modules, keyed by 'x,y' room. Each grants a HUD or
// annotation tool (see Game.npcUiModule). Suppressed once picked up (its room key is in
// unlocked.modulesFound), so it never respawns.
// {2,2} held REDLINE until BL-014: Redline is a disk in Localhost now, fitted by 2-Bit
// (content/items.js). A file that had already collected it there keeps it (applySave).
// {0,5} sits inside a scanner pocket — the sweep-then-breach verb's first prize.
const WILDS_MODULES = {
    '8,2':  'coordReadout', // HUD sector-address readout
    '3,-3': 'mapPins',      // the Pause-Menu annotation tool + the first pin shape
    '2,-4': 'pinShape',     // an extra pin shape
    '7,4':  'pinShape',     // an extra pin shape
    '0,5':  'pinShape',     // the SW scanner pocket's prize
};

// Where the scattered Localhost refugees wait (the town starts EMPTY — its people fled
// into the Wilds when the Zones went up). Carry one home on your tail and deliver them
// to THE COMMONS (freed) or THE DATA MINES (the dark tally). Suppressed once delivered
// (origin key in unlocked.refugeesDelivered).
export const REFUGEE_ROOMS = new Set(['4,2', '9,-2', '2,4', '10,3', '6,-3']);

// What is (statically) in a neighbouring room — the Topology Scanner's "beyond" read.
// Category-only (the peek sells the sweep verb without spoiling the find), computed from
// the fixed content registries so no room ever has to be generated to answer.
export function classifyRoomBeyond(roomX, roomY, worldManager, stateUnlocked, carriedRefugeeKey = null) {
    const key = `${roomX},${roomY}`;
    // The refugee currently RIDING YOUR TAIL isn't home — their empty origin room must
    // not echo [LIFE] for the whole carry.
    if (carriedRefugeeKey === key) return null;
    const lm = worldManager && worldManager.landmarks;
    if (lm) {
        for (const name of Object.keys(lm)) {
            if (lm[name].x === roomX && lm[name].y === roomY) return 'landmark';
        }
    }
    // Fixed story rooms that aren't landmark-registered.
    if (['0,0', '1,0', '3,0', '5,0', '5,-1', '5,-2', '5,-3', '5,-5', '10,5', '1,-5'].includes(key)) return 'landmark';
    if (WILDS_MODULES[key] && !((stateUnlocked && stateUnlocked.modulesFound) || []).includes(key)) return 'module';
    if (key === '11,-3') {
        if (!((stateUnlocked && stateUnlocked.modulesFound) || []).includes('11,-3')) return 'module';
        if (stateUnlocked && stateUnlocked.shuntStashOpened) return 'cache';
    }
    if (LOCKED_ROOMS[key] === 'evidence' && !((stateUnlocked && stateUnlocked.modulesFound) || []).includes(key)) return 'module';
    // An install disk or a key still lying there reads the same as any other pickup.
    const soft = softwareInRoom(key);
    if (soft && key !== '5,0' && !((stateUnlocked && stateUnlocked.softwareFound) || []).includes(soft)) return 'module';
    const cMod = cadenzaModuleInRoom(key);
    if (cMod && !((stateUnlocked && stateUnlocked.cadenzaModulesFound) || []).includes(cMod)) return 'module';
    if (KEY_ROOMS.includes(key) && !((stateUnlocked && stateUnlocked.keysFound) || []).includes(key)) return 'module';
    if (key === '11,5') {
        if (!((stateUnlocked && stateUnlocked.wildsCardsFound) || []).includes('11,5')) return 'module';
        return 'cache';
    }
    if (WILDS_CARD_ROOMS[key] && !LOCKED_ROOMS[key] && !((stateUnlocked && stateUnlocked.wildsCardsFound) || []).includes(key)) return 'module';
    if (LOCKED_ROOMS[key] && LOCKED_ROOMS[key] !== 'software') return 'cache';
    if (GROWTH_CACHE_ROOMS.has(key) || key === '8,-5') return 'cache';
    if (LORE_FRAGS[key] && !((stateUnlocked && stateUnlocked.logsFound) || []).includes(key)) return 'lore';
    if (WILDS_CITIZENS[key]) return 'someone';
    if (REFUGEE_ROOMS.has(key) && !((stateUnlocked && stateUnlocked.refugeesDelivered) || []).includes(key)) return 'someone';
    return null;
}

export class RoomGenerator {
    constructor(gridSize, canvas) {
        this.gridSize = gridSize;
        // Keep the LIVE canvas ref and derive the grid per access, so a window resize
        // (main.js resizeCanvas) can't leave rooms sized to a stale snapshot — which
        // stranded apples off-grid and silently moved weak points.
        this.canvas = canvas;
    }

    get cols() { return Math.floor(this.canvas.width / this.gridSize); }
    get rows() { return Math.floor(this.canvas.height / this.gridSize); }

    // Asymmetric, off-center sector placement helper (BL-037) so items/NPCs sit in varied
    // alcoves and corners across rooms while staying >=3 cells clear of the wall ring.
    _offCenterPos(roomX, roomY, salt = 0) {
        const anchors = [
            [0.24, 0.26], [0.76, 0.26], [0.24, 0.74], [0.76, 0.74],
            [0.28, 0.52], [0.72, 0.48], [0.44, 0.24], [0.58, 0.76],
        ];
        const h = Math.abs((roomX * 37 + roomY * 53 + salt * 19) | 0) % anchors.length;
        const [fx, fy] = anchors[h];
        const minC = Math.min(3, Math.floor(this.cols / 2));
        const maxC = Math.max(minC, this.cols - 4);
        const minR = Math.min(3, Math.floor(this.rows / 2));
        const maxR = Math.max(minR, this.rows - 4);
        const c = Math.max(minC, Math.min(maxC, Math.floor(this.cols * fx)));
        const r = Math.max(minR, Math.min(maxR, Math.floor(this.rows * fy)));
        return { x: c * this.gridSize, y: r * this.gridSize };
    }

    generateRoom(roomX, roomY, stateUnlocked, worldManager) {
        let obstacles = [];
        const glitches = [];
        const npcs = [];
        const sealedCells = [];
        let apple = null;
        
        const cx = Math.floor(this.cols / 2) * this.gridSize;
        const cy = Math.floor(this.rows / 2) * this.gridSize;
        
        const isSafeZone = (x, y) => {
            const midX = Math.floor(this.cols / 2) * this.gridSize;
            const midY = Math.floor(this.rows / 2) * this.gridSize;
            const isYCenter = Math.abs(y - midY) <= this.gridSize;
            const isXCenter = Math.abs(x - midX) <= this.gridSize;
            
            // 4-block clear path from all door entrances
            if (isYCenter && (x < this.gridSize * 5 || x > this.cols * this.gridSize - this.gridSize * 6)) return true;
            if (isXCenter && (y < this.gridSize * 5 || y > this.rows * this.gridSize - this.gridSize * 6)) return true;
            return false;
        };
        
        if (roomX === 0 && roomY === 0) {
            // Hub: No obstacles
        } else if (roomX === 1 && roomY === 0) {
            // First Wilds room — Denny, the apologetic deny-all checkpoint you route
            // around. He stands down once his map is installed AND Localhost is open
            // (job done; he's next seen at the Fall-Through up the north spine).
            if (!(stateUnlocked && stateUnlocked.mapModule && stateUnlocked.biteDroppedOff)) {
                npcs.push(new NPC(cx, cy, this.gridSize, 'denny', DENNY_INTRO));
            }
        } else if (roomX === 5 && roomY === 0) {
            // Localhost — the first Safe Zone. It starts EMPTY (pop. 1: the sign): its
            // people scattered into the Wilds when the Zones went up, and the town only
            // re-fills as you carry refugees home. The signpost + 2-Bit's gossip carry the
            // landmark leads a first-timer used to get from the citizens (owner call, G1).
            npcs.push(new NPC(cx, cy, this.gridSize, 'signpost', LOCALHOST_SIGN));
            // The two intake stations for a carried refugee: THE COMMONS (SW — freed) and
            // THE DATA MINE (SE — the dark tally). Each is a REAL 3x3 damaged building
            // (playtest: single cells read as people) — every cell carries the handler,
            // so bumping any face of the structure delivers; bx/by drive the composite
            // facade in the Renderer.
            const building = (id, dialog, tlc, tlr) => {
                for (let by = 0; by < 3; by++) {
                    for (let bx = 0; bx < 3; bx++) {
                        const cell = new NPC((tlc + bx) * this.gridSize, (tlr + by) * this.gridSize, this.gridSize, id, dialog);
                        cell.bx = bx; cell.by = by;
                        npcs.push(cell);
                    }
                }
            };
            building('commons', INTAKE.commonsEmpty, 6, this.rows - 9);
            building('minegate', INTAKE.mineEmpty, this.cols - 9, this.rows - 9);
            // 2-Bit's stall is CANONICAL room furniture once he's dropped off — it used
            // to exist only as the NPC live-pushed at the drop-off moment, so the first
            // death (which wipes the room cache) regenerated a Localhost with no shop in
            // it (playtest round 4: "2-Bit was gone"). Fixed cell just west of the sign,
            // clear of the buildings, the homes, and Hydratia's north-wall stall.
            if (stateUnlocked && stateUnlocked.biteDroppedOff) {
                npcs.push(new NPC((Math.floor(this.cols / 2) - 4) * this.gridSize,
                    Math.floor(this.rows / 2) * this.gridSize, this.gridSize, 'shop', []));
            }
            // Hydratia's stall, once she's been caught on the START screen (global flag,
            // mirrored into unlocked.hydratiaFound on run start). North side — she likes
            // her back to a wall nobody comes through.
            if (stateUnlocked && stateUnlocked.hydratiaFound) {
                npcs.push(new NPC(Math.floor(this.cols / 2 - 4) * this.gridSize, 4 * this.gridSize, this.gridSize, 'hydratia', []));
            }
            // FREED refugees repopulate the town, one home per delivery, reusing the old
            // citizen voices (they're the same people — they just had to walk home).
            const C = LOCALHOST_CITIZENS;
            const homes = [
                { c: 6, r: 6, lines: C.newFace },
                { c: this.cols - 7, r: 5, lines: C.cadenzaHint },
                { c: 7, r: this.rows - 6, lines: C.nibbleHint },
                { c: this.cols - 8, r: this.rows - 5, lines: C.cacheClue1 }, // below the minegate, clear of its 3x3
                { c: Math.floor(this.cols / 2) + 4, r: 6, lines: C.cacheClue2 },
            ];
            const freed = Math.min((stateUnlocked && stateUnlocked.refugeesFreed) || 0, homes.length);
            for (let i = 0; i < freed; i++) {
                const t = homes[i];
                const citizen = new NPC(t.c * this.gridSize, t.r * this.gridSize, this.gridSize, 'citizen', t.lines);
                citizen.clue = RESIDENT_CLUES[i]; // the disk this one knows about (npcs.npcCitizen)
                citizen.residentIdx = i;          // Commons BATCH COMPILE parlor opponent index
                npcs.push(citizen);
            }
            // THE REDLINE DISK lies in town, east of the sign (2-Bit's stall mirrors it on
            // the west) — the one piece of software you do not have to go looking for.
            if (!((stateUnlocked && stateUnlocked.softwareFound) || []).includes('redline')) {
                const disk = new NPC((Math.floor(this.cols / 2) + 4) * this.gridSize,
                    Math.floor(this.rows / 2) * this.gridSize, this.gridSize, 'software', []);
                disk.soft = 'redline';
                npcs.push(disk);
            }
        } else if (roomX === 3 && roomY === 0) {
            // Gate Encounter Room. He spawns ONLY until his scene has resolved: the
            // Thread Suspension grants the Pause Menu, and that grant is the scene's
            // durable receipt — death wipes the room cache (and npc.met with it), so
            // gating on the LIVE npc's memory replayed the whole cutscene after every
            // death (playtest round 4). The arena pillars stay: furniture, not story.
            if (!(stateUnlocked && stateUnlocked.pauseMenu)) {
                npcs.push(new NPC(cx, cy, this.gridSize, 'gate', GATE_INTRO));
            }
            
            // Add some pillar obstacles in corners to make a small arena. Skip the
            // column Gate spawns/tracks in (center) so he can never park ON a pillar
            // and turn the scripted encounter into an unexplained obstacle-death.
            const gateCol = Math.floor(this.cols / 2);
            const oCols = [10, this.cols - 10];
            const oRows = [8, this.rows - 8];
            for (const c of oCols) {
                for (const r of oRows) {
                    if (c === gateCol) continue;
                    const ox = c * this.gridSize;
                    const oy = r * this.gridSize;
                    if (!isSafeZone(ox, oy)) obstacles.push({ x: ox, y: oy });
                }
            }
        } else if (worldManager && worldManager.landmarks && worldManager.landmarks.cadenza
                   && roomX === worldManager.landmarks.cadenza.x && roomY === worldManager.landmarks.cadenza.y) {
            // Cadenza's sealed sector — positioned on her upstage-right podium (BL-037)
            // rather than dead-center; startEncore stages the 8-node ring around the hall.
            const cadX = Math.max(3, Math.min(this.cols - 4, Math.floor(this.cols * 0.66))) * this.gridSize;
            const cadY = Math.max(3, Math.min(this.rows - 4, Math.floor(this.rows * 0.34))) * this.gridSize;
            npcs.push(new NPC(cadX, cadY, this.gridSize, 'cadenza', CADENZA_SCENE));
        } else if (worldManager && worldManager.landmarks && worldManager.landmarks.cache
                   && roomX === worldManager.landmarks.cache.x && roomY === worldManager.landmarks.cache.y) {
            // Cache's cold-storage desk — tucked into the NW archival alcove (BL-037),
            // leaving the central north-south corridor toward Port 0 wide open.
            const chX = Math.max(3 * this.gridSize, cx - 5 * this.gridSize);
            const chY = Math.max(3 * this.gridSize, Math.floor(this.rows * 0.32) * this.gridSize);
            npcs.push(new NPC(chX, chY, this.gridSize, 'cachehome', CACHE_HOME_SCENE));
        } else if (worldManager && worldManager.landmarks && worldManager.landmarks.lostverse
                   && roomX === worldManager.landmarks.lostverse.x && roomY === worldManager.landmarks.lostverse.y) {
            if (!(stateUnlocked && stateUnlocked.lostVerseFound)) {
                const lvx = Math.floor(this.cols * 0.26) * this.gridSize;
                const lvy = Math.floor(this.rows * 0.28) * this.gridSize;
                npcs.push(new NPC(lvx, lvy, this.gridSize, 'lostverse', []));
            }
        } else if (worldManager && worldManager.landmarks && worldManager.landmarks.nibble
                   && roomX === worldManager.landmarks.nibble.x && roomY === worldManager.landmarks.nibble.y) {
            // NIBBLE's black-market boutique — pitched near the warm east perimeter wall
            // she jokes about ("this red wall behind my booth", BL-037).
            const nibX = Math.max(cx, (this.cols - 6) * this.gridSize);
            const nibY = Math.max(3 * this.gridSize, Math.floor(this.rows * 0.36) * this.gridSize);
            npcs.push(new NPC(nibX, nibY, this.gridSize, 'nibble', []));
            if (stateUnlocked && stateUnlocked.biteProgress > 0) {
                glitches.push(new Glitch(4 * this.gridSize, 4 * this.gridSize, this.gridSize));
                glitches.push(new Glitch((this.cols - 5) * this.gridSize, (this.rows - 5) * this.gridSize, this.gridSize));
            }
        } else if (worldManager && worldManager.landmarks && worldManager.landmarks.quantcy
                   && roomX === worldManager.landmarks.quantcy.x && roomY === worldManager.landmarks.quantcy.y) {
            // QUANTCY'S TRUST — teller window set in the NE vault corner (BL-037).
            const qx = Math.max(3, Math.min(this.cols - 4, Math.floor(this.cols * 0.70))) * this.gridSize;
            const qy = Math.max(3, Math.min(this.rows - 5, Math.floor(this.rows * 0.32))) * this.gridSize;
            npcs.push(new NPC(qx, qy, this.gridSize, 'quantcy', QUANTCY.intro));
        } else if (worldManager && worldManager.landmarks && worldManager.landmarks.hush
                   && roomX === worldManager.landmarks.hush.x && roomY === worldManager.landmarks.hush.y) {
            // HUSH's post — stationed toward the east pocket door it guards (BL-037).
            const hx = Math.max(cx, Math.min((this.cols - 6) * this.gridSize, Math.floor(this.cols * 0.68) * this.gridSize));
            npcs.push(new NPC(hx, cy, this.gridSize, 'hush', []));
            for (let i = 4; i < this.cols - 4; i += 2) {
                const ox = i * this.gridSize;
                if (!isSafeZone(ox, 4 * this.gridSize)) obstacles.push({ x: ox, y: 4 * this.gridSize });
                if (!isSafeZone(ox, (this.rows - 5) * this.gridSize)) obstacles.push({ x: ox, y: (this.rows - 5) * this.gridSize });
            }
        } else if (roomX === 10 && roomY === 5) {
            // THE DEEP-SLEEP BOOTH — items arranged along the SE monitoring wall (BL-037).
            const rxOff = Math.min((this.cols - 5) * this.gridSize, cx + 6 * this.gridSize);
            const ryBot = Math.min((this.rows - 4) * this.gridSize, cy + 4 * this.gridSize);
            if (!((stateUnlocked && stateUnlocked.logsFound) || []).includes('10,5')) {
                const lf = new NPC(rxOff, Math.max(3 * this.gridSize, cy - 3 * this.gridSize), this.gridSize, 'lorefrag', BOOTH_LORE);
                lf.roomKey = '10,5';
                npcs.push(lf);
            }
            npcs.push(new NPC(rxOff, ryBot, this.gridSize, 'datacache', []));
            if (!((stateUnlocked && stateUnlocked.modulesFound) || []).includes('10,5')) {
                const radar = new NPC(Math.max(4 * this.gridSize, cx - 6 * this.gridSize), ryBot, this.gridSize, 'uimodule', []);
                radar.grant = 'resonanceRadar';
                radar.roomKey = '10,5';
                npcs.push(radar);
            }
        } else if (roomX === 11 && roomY === 4) {
            // HARMONIC LOCK VESTIBULE {11,4} (BL-036) — Calibration Plaque sits beside the
            // south harmonic door leading into {11,5}.
            const px = Math.min((this.cols - 5) * this.gridSize, cx + 5 * this.gridSize);
            const py = Math.max(3 * this.gridSize, (this.rows - 4) * this.gridSize);
            npcs.push(new NPC(px, py, this.gridSize, 'signpost', HARMONIC_PLAQUE));
        } else if (roomX === 11 && roomY === 5) {
            // SUB-BASS RESONANCE CHAMBER {11,5} (BL-036) — reward pocket behind the exact-sound-pattern door.
            const eastX = Math.min((this.cols - 5) * this.gridSize, cx + 6 * this.gridSize);
            const westX = Math.max(4 * this.gridSize, cx - 6 * this.gridSize);
            const deepY = Math.min((this.rows - 4) * this.gridSize, cy + 4 * this.gridSize);
            npcs.push(new NPC(westX, deepY, this.gridSize, 'datacache', []));
            npcs.push(new NPC(eastX, deepY, this.gridSize, 'datacache', []));
            if (!((stateUnlocked && stateUnlocked.logsFound) || []).includes('11,5')) {
                const lf = new NPC(westX, Math.max(3 * this.gridSize, cy - 2 * this.gridSize), this.gridSize, 'lorefrag', HARMONIC_VAULT_LORE);
                lf.roomKey = '11,5';
                npcs.push(lf);
            }
            if (!((stateUnlocked && stateUnlocked.wildsCardsFound) || []).includes('11,5')) {
                const relic = new NPC(eastX, Math.max(3 * this.gridSize, cy - 2 * this.gridSize), this.gridSize, 'card', []);
                relic.cardKind = 'software';
                relic.cardId = 'lullaby_daemon';
                relic.roomKey = '11,5';
                npcs.push(relic);
            }
        } else if (cadenzaModuleInRoom(`${roomX},${roomY}`)) {
            // BL-035: Cadenza's 3 Studio 07 Soundboard modules scattered in off-center Wilds alcoves.
            const modId = cadenzaModuleInRoom(`${roomX},${roomY}`);
            if (!((stateUnlocked && stateUnlocked.cadenzaModulesFound) || []).includes(modId)) {
                const pos = this._offCenterPos(roomX, roomY, 7);
                const mod = new NPC(pos.x, pos.y, this.gridSize, 'audiomodule', []);
                mod.audioMod = modId;
                npcs.push(mod);
            }
        } else if (WILDS_MODULES[`${roomX},${roomY}`]
                   && !((stateUnlocked && stateUnlocked.modulesFound) || []).includes(`${roomX},${roomY}`)) {
            const pos = this._offCenterPos(roomX, roomY, 1);
            const npc = new NPC(pos.x, pos.y, this.gridSize, 'uimodule', []);
            npc.grant = WILDS_MODULES[`${roomX},${roomY}`];
            npc.roomKey = `${roomX},${roomY}`;
            npcs.push(npc);
        } else if (roomX === 11 && roomY === -3) {
            // NIBBLE'S DEAD-DROP BREAKER — one sector south of her booth {11,-4}. While
            // sealed, a recessed fault socket waits for one shoved Glitch (Glitch Shunt
            // showcase); two captive Glitches sit on clean orthogonal push lines. Once
            // unlatched, holds Crumple Buffer III (until taken) + two contraband caches.
            if (!(stateUnlocked && stateUnlocked.shuntStashOpened)) {
                npcs.push(new NPC(cx + 2 * this.gridSize, cy, this.gridSize, 'shuntsocket', SHUNT_SOCKET));
                const g1 = new Glitch(cx - 2 * this.gridSize, cy, this.gridSize);
                const g2 = new Glitch(cx + 2 * this.gridSize, cy - 3 * this.gridSize, this.gridSize);
                g1.pinned = true;
                g2.pinned = true;
                glitches.push(g1, g2);
            } else {
                npcs.push(new NPC(cx + 2 * this.gridSize, cy - 2 * this.gridSize, this.gridSize, 'datacache', []));
                npcs.push(new NPC(cx + 2 * this.gridSize, cy + 2 * this.gridSize, this.gridSize, 'datacache', []));
                if (!((stateUnlocked && stateUnlocked.modulesFound) || []).includes('11,-3')) {
                    const mod = new NPC(cx - 2 * this.gridSize, cy, this.gridSize, 'uimodule', []);
                    mod.grant = 'crumple3';
                    mod.roomKey = '11,-3';
                    npcs.push(mod);
                }
            }
        } else if (softwareInRoom(`${roomX},${roomY}`)) {
            // AN INSTALL DISK (content/items.js) — one of 2-Bit's upgrades, lying where
            // somebody left it. {3,-2} (Pivot Override) stages an east-opening cul-de-sac
            // chute so retrieving it lets you feel the exact cramped U-turn Pivot solves.
            const id = softwareInRoom(`${roomX},${roomY}`);
            const isPivotAlley = id === 'pivot' && roomX === 3 && roomY === -2;
            if (isPivotAlley) {
                for (let dy = -2; dy <= 2; dy++) {
                    obstacles.push({ x: cx - 4 * this.gridSize, y: cy + dy * this.gridSize });
                }
                for (let dx = -3; dx <= 3; dx++) {
                    obstacles.push({ x: cx + dx * this.gridSize, y: cy - 2 * this.gridSize });
                    obstacles.push({ x: cx + dx * this.gridSize, y: cy + 2 * this.gridSize });
                }
            }
            if (!((stateUnlocked && stateUnlocked.softwareFound) || []).includes(id)) {
                const pos = this._offCenterPos(roomX, roomY, 2);
                const dx = isPivotAlley ? (cx - 2 * this.gridSize) : pos.x;
                const dy = isPivotAlley ? cy : pos.y;
                const disk = new NPC(dx, dy, this.gridSize, 'software', []);
                disk.soft = id;
                npcs.push(disk);
            }
        } else if (KEY_ROOMS.includes(`${roomX},${roomY}`)) {
            // A KEY. One per room, and it does not come back (keysFound).
            if (!((stateUnlocked && stateUnlocked.keysFound) || []).includes(`${roomX},${roomY}`)) {
                const pos = this._offCenterPos(roomX, roomY, 3);
                const key = new NPC(pos.x, pos.y, this.gridSize, 'key', []);
                key.roomKey = `${roomX},${roomY}`;
                npcs.push(key);
            }
        } else if (LOCKED_ROOMS[`${roomX},${roomY}`] === 'vault') {
            // MUNICIPAL BULLION VAULT {7,2} — three growth caches stacked in the NE corner.
            const vx = Math.min((this.cols - 5) * this.gridSize, cx + 5 * this.gridSize);
            const vy = Math.max(4 * this.gridSize, cy - 3 * this.gridSize);
            for (const [dc, dr] of [[-2, 0], [0, 0], [0, 2]]) {
                npcs.push(new NPC(vx + dc * this.gridSize, vy + dr * this.gridSize, this.gridSize, 'datacache', []));
            }
        } else if (LOCKED_ROOMS[`${roomX},${roomY}`] === 'studiovault') {
            // SOUNDSTAGE PROP VAULT {11,1} — backstage wing corner stack + rider + SYSCHIME_88.BUS.
            const sx = Math.min((this.cols - 6) * this.gridSize, cx + 4 * this.gridSize);
            const sy = Math.max(5 * this.gridSize, cy - 2 * this.gridSize);
            for (const [dc, dr] of [[-2, -1], [2, -1], [-2, 2], [2, 2]]) {
                npcs.push(new NPC(sx + dc * this.gridSize, sy + dr * this.gridSize, this.gridSize, 'datacache', []));
            }
            if (!((stateUnlocked && stateUnlocked.logsFound) || []).includes('11,1')) {
                const lf = new NPC(Math.max(4 * this.gridSize, cx - 5 * this.gridSize), sy, this.gridSize, 'lorefrag', LOCKED_LORE['11,1']);
                lf.roomKey = '11,1';
                npcs.push(lf);
            }
            if (!((stateUnlocked && stateUnlocked.wildsCardsFound) || []).includes('11,1')) {
                const busCard = new NPC(sx, Math.min((this.rows - 4) * this.gridSize, sy + 4 * this.gridSize), this.gridSize, 'card', []);
                busCard.cardKind = WILDS_CARD_ROOMS['11,1'].kind;
                busCard.cardId = WILDS_CARD_ROOMS['11,1'].id;
                busCard.roomKey = '11,1';
                npcs.push(busCard);
            }
        } else if (LOCKED_ROOMS[`${roomX},${roomY}`] === 'evidence') {
            // FIREWALL EVIDENCE LOCKER {4,5} — stored against the far south wall ("stored against the far south wall", LOCKED_LORE).
            const ey = Math.min((this.rows - 4) * this.gridSize, cy + 4 * this.gridSize);
            npcs.push(new NPC(Math.max(4 * this.gridSize, cx - 5 * this.gridSize), ey, this.gridSize, 'datacache', []));
            npcs.push(new NPC(Math.min((this.cols - 5) * this.gridSize, cx + 5 * this.gridSize), ey, this.gridSize, 'datacache', []));
            if (!((stateUnlocked && stateUnlocked.logsFound) || []).includes('4,5')) {
                const lf = new NPC(Math.max(4 * this.gridSize, cx - 3 * this.gridSize), Math.max(3 * this.gridSize, ey - 3 * this.gridSize), this.gridSize, 'lorefrag', LOCKED_LORE['4,5']);
                lf.roomKey = '4,5';
                npcs.push(lf);
            }
            if (!((stateUnlocked && stateUnlocked.modulesFound) || []).includes('4,5')) {
                const pin = new NPC(cx + 2 * this.gridSize, ey, this.gridSize, 'uimodule', []);
                pin.grant = 'pinShape';
                pin.roomKey = '4,5';
                npcs.push(pin);
            }
        } else if (GROWTH_CACHE_ROOMS.has(`${roomX},${roomY}`)) {
            const pos = this._offCenterPos(roomX, roomY, 4);
            npcs.push(new NPC(pos.x, pos.y, this.gridSize, 'datacache', []));
        } else if (LORE_FRAGS[`${roomX},${roomY}`] && !(roomX === 8 && roomY === -5)) {
            if (!((stateUnlocked && stateUnlocked.logsFound) || []).includes(`${roomX},${roomY}`)) {
                const pos = this._offCenterPos(roomX, roomY, 5);
                const lf = new NPC(pos.x, pos.y, this.gridSize, 'lorefrag', LORE_FRAGS[`${roomX},${roomY}`]);
                lf.roomKey = `${roomX},${roomY}`;
                npcs.push(lf);
            }
        } else if (WILDS_CITIZENS[`${roomX},${roomY}`]) {
            const pos = this._offCenterPos(roomX, roomY, 6);
            npcs.push(new NPC(pos.x, pos.y, this.gridSize, 'citizen', WILDS_CITIZENS[`${roomX},${roomY}`]));
        } else if (roomX === 1 && roomY === -5) {
            // THE ROM VAULT — tucked against the NW coil corner (BL-037).
            const vx = Math.max(4 * this.gridSize, cx - 6 * this.gridSize);
            const vy = Math.max(3 * this.gridSize, cy - 3 * this.gridSize);
            if (!((stateUnlocked && stateUnlocked.logsFound) || []).includes('1,-5')) {
                const lf = new NPC(vx + 4 * this.gridSize, vy, this.gridSize, 'lorefrag', ROM_VAULT);
                lf.roomKey = '1,-5';
                npcs.push(lf);
            }
            npcs.push(new NPC(Math.min((this.cols - 5) * this.gridSize, cx + 5 * this.gridSize), vy + 2 * this.gridSize, this.gridSize, 'datacache', []));
            if (!((stateUnlocked && stateUnlocked.modulesFound) || []).includes('1,-5')) {
                const up = new NPC(vx, vy + 2 * this.gridSize, this.gridSize, 'uimodule', []);
                up.grant = 'crumple2';
                up.roomKey = '1,-5';
                npcs.push(up);
            }
        } else if (roomX === 8 && roomY === -5) {
            // THE SMUGGLER'S HOARD — stashed up against the north coil masonry (BL-037).
            const hy = Math.max(3 * this.gridSize, 4 * this.gridSize);
            if (!((stateUnlocked && stateUnlocked.logsFound) || []).includes('8,-5')) {
                const lf = new NPC(Math.max(4 * this.gridSize, cx - 4 * this.gridSize), hy, this.gridSize, 'lorefrag', LORE_FRAGS['8,-5']);
                lf.roomKey = '8,-5';
                npcs.push(lf);
            }
            npcs.push(new NPC(Math.min((this.cols - 5) * this.gridSize, cx + 5 * this.gridSize), hy + this.gridSize, this.gridSize, 'datacache', []));
        } else if (REFUGEE_ROOMS.has(`${roomX},${roomY}`)
                   && !((stateUnlocked && stateUnlocked.refugeesDelivered) || []).includes(`${roomX},${roomY}`)) {
            const pos = this._offCenterPos(roomX, roomY, 8);
            const ref = new NPC(pos.x, pos.y, this.gridSize, 'refugee', REFUGEES[`${roomX},${roomY}`] || []);
            ref.roomKey = `${roomX},${roomY}`;
            npcs.push(ref);
        } else if (roomX === 5 && roomY === -2 && stateUnlocked && stateUnlocked.ascentArmed && !stateUnlocked.dennyRematchDone) {
            // THE FALL-THROUGH (BL-031) — Denny rides your tail stamping DENIED blocks in
            // your wake while you weave around staggered office bollards to reach {5,-3}.
            npcs.push(new NPC(cx - 3 * this.gridSize, (this.rows - 4) * this.gridSize, this.gridSize, 'denny2', []));
            const midC = Math.floor(this.cols / 2);
            const midR = Math.floor(this.rows / 2);
            const pillarOffsets = [
                [-8, -5], [-7, -5], [7, -5], [8, -5],
                [-4, 0],  [-3, 0],  [3, 0],  [4, 0],
                [-8, 5],  [-7, 5],  [7, 5],  [8, 5],
            ];
            for (const [dc, dr] of pillarOffsets) {
                const ox = (midC + dc) * this.gridSize;
                const oy = (midR + dr) * this.gridSize;
                if (ox >= 2 * this.gridSize && ox <= (this.cols - 3) * this.gridSize
                    && oy >= 3 * this.gridSize && oy <= (this.rows - 4) * this.gridSize
                    && !isSafeZone(ox, oy)) {
                    obstacles.push({ x: ox, y: oy });
                }
            }
        } else if (roomX === 5 && roomY === -3 && stateUnlocked && stateUnlocked.ascentArmed && !stateUnlocked.gateRematchDone) {
            // THE OVERRIDE — Gate's rematch. He guards the north egress and rewrites the
            // rules, one override at a time. A couple of pillars for cover.
            npcs.push(new NPC(cx, 2 * this.gridSize, this.gridSize, 'gate3', []));
            obstacles.push({ x: 6 * this.gridSize, y: Math.floor(this.rows / 2) * this.gridSize });
            obstacles.push({ x: (this.cols - 7) * this.gridSize, y: Math.floor(this.rows / 2) * this.gridSize });
        } else if (roomX === 5 && roomY === -5) {
            // PORT 0 — the Act I -> II finale arena. Gate's last stand at the door that
            // matters, one corrupted cell he refuses to touch, and Denny slipping in
            // behind you. After the paradox: Denny keeps the vigil.
            if (stateUnlocked && stateUnlocked.finaleDone) {
                npcs.push(new NPC(cx - 3 * this.gridSize, (this.rows - 4) * this.gridSize, this.gridSize, 'dennyafter', []));
            } else {
                // THE SQUEEZE: Gate holds the door at the north wall; Denny comes up from
                // the south stamping. NO Glitch — the finale no longer keys on corruption
                // (Motion Carried made a held-still Glitch impossible; see encounters.js).
                npcs.push(new NPC(cx, 2 * this.gridSize, this.gridSize, 'gatefinal', []));
                npcs.push(new NPC(cx, (this.rows - 3) * this.gridSize, this.gridSize, 'dennyfinal', []));
            }
        } else if (WILDS_CARD_ROOMS[`${roomX},${roomY}`] && !LOCKED_ROOMS[`${roomX},${roomY}`]) {
            // BL-023 & BL-033: Pre-Quarantine BATCH COMPILE card puzzles & Glitch-Shunt cages,
            // scaling in maneuvering / Sokoban complexity with distance from Localhost [5,0].
            this._populateWildsCardPuzzle(roomX, roomY, stateUnlocked, obstacles, glitches, npcs, sealedCells);
        } else {
            // Random Templates
            const templateType = Math.floor(Math.random() * 3);
            
            if (templateType === 0) {
                // The Cross Maze (Less aggressive)
                for (let i = 10; i < this.cols - 10; i++) {
                    // Leave a 5-tile gap in the middle instead of 3
                    if (i < Math.floor(this.cols / 2) - 2 || i > Math.floor(this.cols / 2) + 2) {
                        const ox = i * this.gridSize;
                        const oy = cy;
                        if (!isSafeZone(ox, oy)) obstacles.push({ x: ox, y: oy });
                    }
                }
                for (let j = 5; j < this.rows - 5; j++) {
                    // Leave a 5-tile gap in the middle instead of 3
                    if (j < Math.floor(this.rows / 2) - 2 || j > Math.floor(this.rows / 2) + 2) {
                        const ox = cx;
                        const oy = j * this.gridSize;
                        if (!isSafeZone(ox, oy)) obstacles.push({ x: ox, y: oy });
                    }
                }
            } else if (templateType === 1) {
                // The Pillars
                for (let i = 8; i < this.cols - 8; i += 4) {
                    for (let j = 6; j < this.rows - 6; j += 4) {
                        const ox = i * this.gridSize;
                        const oy = j * this.gridSize;
                        if (!isSafeZone(ox, oy)) obstacles.push({ x: ox, y: oy });
                    }
                }
            } else if (templateType === 2) {
                // Glitch Minefield
                const ox1 = cx - 4*this.gridSize;
                const oy1 = cy - 4*this.gridSize; // Moved up to avoid center line
                const ox2 = cx + 4*this.gridSize;
                const oy2 = cy + 4*this.gridSize; // Moved down to avoid center line
                
                if (!isSafeZone(ox1, oy1)) obstacles.push({ x: ox1, y: oy1 });
                if (!isSafeZone(ox2, oy2)) obstacles.push({ x: ox2, y: oy2 });

                // Seed the minefield's glitches once corruption exists in the world.
                // (This gated on `firstEncounter`, which is never set anywhere — so a
                // "Glitch Minefield" reliably generated ZERO glitches. Keyed now on
                // biteProgress, matching spawnApple's own glitch gate.)
                if (stateUnlocked && stateUnlocked.biteProgress > 0) {
                    const cHi = Math.max(1, this.cols - 2), rHi = Math.max(1, this.rows - 2);
                    for (let k = 0; k < 5; k++) {
                        // interior only — never in the outer wall ring
                        const gx = (1 + Math.floor(Math.random() * cHi)) * this.gridSize;
                        const gy = (1 + Math.floor(Math.random() * rHi)) * this.gridSize;
                        glitches.push(new Glitch(gx, gy, this.gridSize));
                    }
                }
            }
        }
        
        // Clear a straight lane through each doorway's weak point so obstacles never
        // block access to a breakable wall (weak points now vary in position).
        if (worldManager && worldManager.getWeakPoint) {
            for (const dir of ['up', 'down', 'left', 'right']) {
                const wp = worldManager.getWeakPoint(roomX, roomY, dir);
                if (!wp) continue;
                const horizontal = (dir === 'up' || dir === 'down');
                obstacles = obstacles.filter(o => {
                    if (o.puzzleWall) {
                        if (dir === 'up' && o.y > 3 * this.gridSize) return true;
                        if (dir === 'down' && o.y < (this.rows - 4) * this.gridSize) return true;
                        if (dir === 'left' && o.x > 3 * this.gridSize) return true;
                        if (dir === 'right' && o.x < (this.cols - 4) * this.gridSize) return true;
                    }
                    const c = horizontal ? o.x : o.y;
                    return c < wp.start || c > wp.end;
                });
            }
        }

        // Always spawn one apple (never inside a sealed Glitch-Shunt cage)
        apple = this.spawnValidApple(obstacles, glitches, npcs, sealedCells);

        return { apple, glitches, npcs, obstacles };
    }

    _populateWildsCardPuzzle(roomX, roomY, stateUnlocked, obstacles, glitches, npcs, sealedCells) {
        const g = this.gridSize;
        const key = `${roomX},${roomY}`;
        const cSpec = WILDS_CARD_ROOMS[key];
        const cardTaken = ((stateUnlocked && stateUnlocked.wildsCardsFound) || []).includes(key);
        const shuntSolved = ((stateUnlocked && stateUnlocked.shuntPuzzlesSolved) || []).includes(key);

        const wide = this.cols >= 36 && this.rows >= 22;
        // BL-037: Vary puzzle-box quadrant across rooms instead of centering vertically every time.
        const PUZZLE_ANCHORS = {
            '6,0':  [0.66, 0.36],
            '4,1':  [0.34, 0.62],
            '7,0':  [0.64, 0.62],
            '3,1':  [0.36, 0.38],
            '6,-2': [0.64, 0.38],
            '8,-3': [0.38, 0.60],
            '9,2':  [0.64, 0.58],
            '4,-4': [0.38, 0.42],
        };
        const [fx, fy] = PUZZLE_ANCHORS[key] || [0.56, 0.50];
        const ac = wide ? Math.floor(this.cols * fx) : Math.floor(this.cols / 2);
        const ar = wide ? Math.floor(this.rows * fy) : Math.floor(this.rows / 2);

        const wallSet = new Set();
        const addWall = (dc, dr, shuntGate = false) => {
            const c = ac + dc, r = ar + dr;
            if (c < 2 || c > this.cols - 3 || r < 2 || r > this.rows - 3) return;
            const k = `${c},${r}`;
            if (wallSet.has(k)) return;
            wallSet.add(k);
            obstacles.push({ x: c * g, y: r * g, puzzleWall: true, shuntGate: !!shuntGate });
        };
        const addPinnedGlitch = (dc, dr) => {
            const c = Math.max(2, Math.min(this.cols - 3, ac + dc));
            const r = Math.max(2, Math.min(this.rows - 3, ar + dr));
            const gl = new Glitch(c * g, r * g, g);
            gl.pinned = true;
            gl.puzzlePinned = true;
            glitches.push(gl);
        };
        const addCardAt = (dc, dr) => {
            if (cardTaken || !cSpec) return;
            const cardNpc = new NPC((ac + dc) * g, (ar + dr) * g, g, 'card', []);
            cardNpc.cardKind = cSpec.kind;
            cardNpc.cardId = cSpec.id;
            cardNpc.roomKey = key;
            npcs.push(cardNpc);
        };
        const addSocketAt = (dc, dr) => {
            const sock = new NPC((ac + dc) * g, (ar + dr) * g, g, 'shuntsocket', WILDS_SHUNT_SOCKET);
            sock.roomKey = key;
            sock.wildsPuzzle = true;
            npcs.push(sock);
        };
        const markSealed = (dcLo, dcHi, drLo, drHi) => {
            for (let dc = dcLo; dc <= dcHi; dc++) {
                for (let dr = drLo; dr <= drHi; dr++) {
                    sealedCells.push({ x: (ac + dc) * g, y: (ar + dr) * g });
                }
            }
        };

        if (key === '6,0') {
            // Dist 1 (1E of Localhost): S-Curve Chicane Box — West entry (-3,+1), East exit (+3,-1).
            for (let dc = -3; dc <= 3; dc++) { addWall(dc, -2); addWall(dc, 2); }
            addWall(-3, -1); addWall(-3, 0);
            addWall(3, 0);   addWall(3, 1);
            addWall(-1, 0);  addWall(-1, 1);
            addWall(1, -1);  addWall(1, 0);
            addCardAt(0, 0);
        } else if (key === '4,1') {
            // Dist 2 (SW of Localhost): Needle-Eye Coil — South-left entry (-3,+3), North-right exit (+3,-3).
            for (let dc = -4; dc <= 4; dc++) {
                if (dc !== 3) addWall(dc, -3);
                if (dc !== -3) addWall(dc, 3);
            }
            for (let dr = -2; dr <= 2; dr++) { addWall(-4, dr); addWall(4, dr); }
            for (let dr = -1; dr <= 2; dr++) addWall(-2, dr);
            addWall(0, -2); addWall(0, -1); addWall(0, 1); addWall(0, 2);
            for (let dr = -2; dr <= 1; dr++) addWall(2, dr);
            addCardAt(0, 0);
        } else if (key === '7,0') {
            // Dist 2 (2E of Localhost): 3-Lane Hairpin Switchback — (-4,-2) entry, (+4,+2) exit.
            for (let dc = -4; dc <= 4; dc++) { addWall(dc, -3); addWall(dc, 3); }
            for (let dr = -2; dr <= 2; dr++) {
                if (dr !== -2) addWall(-4, dr);
                if (dr !== 2) addWall(4, dr);
            }
            for (let dc = -3; dc <= 2; dc++) addWall(dc, -1);
            for (let dc = -2; dc <= 3; dc++) addWall(dc, 1);
            addCardAt(0, 0);
        } else if (key === '3,1') {
            // Dist 3 (S of Gate's arena): Glitch-Flanked Gauntlet — thread 1-cell gaps or shunt Glitches aside.
            for (let dc = -4; dc <= 4; dc++) { addWall(dc, -3); addWall(dc, 3); }
            for (let dr = -2; dr <= 2; dr++) {
                if (dr !== -2) addWall(-4, dr);
                if (dr !== 2) addWall(4, dr);
            }
            addWall(-2, -2); addWall(-2, -1); addPinnedGlitch(-2, 1);
            addWall(0, -2);  addWall(0, 2);
            addWall(2, 1);   addWall(2, 2);   addPinnedGlitch(2, -1);
            addCardAt(0, 0);
        } else if (key === '6,-2') {
            // Dist 3 (BL-033 Showcase #1, road to Quantcy): Sealed Magnetic Shunt Cage.
            for (let dc = -1; dc <= 3; dc++) { addWall(dc, -2); addWall(dc, 2); }
            for (let dr = -1; dr <= 1; dr++) addWall(3, dr);
            if (!shuntSolved) {
                addWall(-1, -1, true);
                addWall(-1, 1, true);
                addSocketAt(-1, 0);
                addPinnedGlitch(-4, 0);
                addPinnedGlitch(-2, -3);
                markSealed(-1, 3, -2, 2);
            }
            addCardAt(1, 0);
            npcs.push(new NPC((ac + 2) * g, ar * g, g, 'datacache', []));
        } else if (key === '8,-3') {
            // Dist 6 (BL-033 Showcase #2, N of Quantcy): Two-Axis Sokoban L-Bend Shunt Lockbox.
            for (let dc = -2; dc <= 2; dc++) addWall(dc, 3);
            for (let dr = -1; dr <= 2; dr++) { addWall(-2, dr); addWall(2, dr); }
            // L-bend backstop above the vault so shoving east aligns directly over column 0!
            addWall(1, -3);
            if (!shuntSolved) {
                addWall(-1, -1, true);
                addWall(1, -1, true);
                addSocketAt(0, -1);
                addPinnedGlitch(-3, -3);
                addPinnedGlitch(3, -2);
                addWall(-1, -2);
                markSealed(-2, 2, -1, 3);
            }
            addCardAt(0, 1);
            npcs.push(new NPC(ac * g, (ar + 2) * g, g, 'datacache', []));
        } else if (key === '9,2') {
            // Dist 6 (Sound Wing): Dual-Route Acoustic Baffle Slalom + West Shunt Breaker Shortcut.
            for (let dc = -4; dc <= 4; dc++) { addWall(dc, -3); addWall(dc, 3); }
            addWall(-4, -2); addWall(-4, 2);
            addWall(4, -1);  addWall(4, 0);  addWall(4, 1);
            addWall(-2, -2); addWall(-2, -1); addWall(-2, 1); addWall(-2, 2);
            for (let dc = 0; dc <= 3; dc++) addWall(dc, -1);
            addWall(-1, 1); addWall(0, 1); addWall(1, 1);
            addPinnedGlitch(2, 1);
            if (!shuntSolved) {
                addWall(-4, -1, true);
                addWall(-4, 1, true);
                addWall(-2, 0, true);
                addSocketAt(-4, 0);
                addPinnedGlitch(-6, 0);
                markSealed(-4, -2, -2, 2);
            }
            addCardAt(-1, 0);
            npcs.push(new NPC((ac - 3) * g, ar * g, g, 'datacache', []));
        } else if (key === '4,-4') {
            // Dist 5 (Cold Storage bypass): Cryo-Stack Double Labyrinth with pinned corner Glitches.
            for (let dc = -4; dc <= 4; dc++) {
                if (dc !== 3) addWall(dc, -3);
                addWall(dc, 3);
            }
            for (let dr = -2; dr <= 2; dr++) {
                if (dr !== 2) addWall(-4, dr);
                addWall(4, dr);
            }
            for (let dr = -1; dr <= 2; dr++) addWall(-2, dr);
            addPinnedGlitch(-1, 2);
            addWall(0, -2); addWall(0, 2);
            addPinnedGlitch(1, -2);
            for (let dr = -2; dr <= 1; dr++) addWall(2, dr);
            addCardAt(0, 0);
        } else {
            addCardAt(0, 0);
        }
    }
    
    // APPLES KEEP THEIR DISTANCE FROM THE WALL (owner: "a little easier, not a lot").
    //
    // Cells adjacent to the wall ring are legal to stand in, but an APPLE there is a
    // different thing: eating is the one action the player is always drawn toward, so a
    // wall-adjacent apple silently converts routine feeding into a turn that must be
    // executed within one cell of a lethal boundary — at gear 3 that is 30ms. Measured,
    // 20.9% of spawns landed in that band and 1.2% in true corners (two lethal walls, half
    // the escape vectors).
    //
    // The principle, and the reason this is "a little" rather than "a lot": BUFFER THE
    // REWARDS, NOT THE HAZARDS. Nobody plays differently because apples *might* spawn near
    // a wall — it is a dice roll attached to no decision — so removing it costs zero
    // decision space. Glitches and furniture deliberately keep their wall-adjacent spawns:
    // a hazard by a wall is avoidable, and avoiding it is a choice worth having.
    get APPLE_WALL_BUFFER() { return 2; }

    spawnValidApple(obstacles = [], glitches = [], npcs = [], extraOccupied = []) {
        const occupied = new Set();
        const mark = (o) => { if (o) occupied.add(`${o.x},${o.y}`); };
        obstacles.forEach(mark);
        glitches.forEach(mark);
        npcs.forEach(mark);
        extraOccupied.forEach(mark);

        // Try the buffered band first, then RELAX to the full interior. The relaxation is
        // not optional politeness: a small canvas, or a room crowded by a set-piece, must
        // still be able to place an apple. Better a wall-adjacent apple than none.
        const bands = [];
        for (let inset = this.APPLE_WALL_BUFFER; inset >= 1; inset--) {
            const cLo = inset, cHi = this.cols - 1 - inset, rLo = inset, rHi = this.rows - 1 - inset;
            if (cHi >= cLo && rHi >= rLo) bands.push({ cLo, cHi, rLo, rHi });
        }
        if (!bands.length) bands.push({ cLo: 1, cHi: Math.max(1, this.cols - 2), rLo: 1, rHi: Math.max(1, this.rows - 2) });

        for (const { cLo, cHi, rLo, rHi } of bands) {
            // Random-first keeps placement varied...
            for (let attempt = 0; attempt < 200; attempt++) {
                const c = cLo + Math.floor(Math.random() * (cHi - cLo + 1));
                const r = rLo + Math.floor(Math.random() * (rHi - rLo + 1));
                const x = c * this.gridSize, y = r * this.gridSize;
                if (!occupied.has(`${x},${y}`)) return { x, y };
            }
            // ...and a bounded scan proves the band is genuinely full before relaxing it.
            for (let r = rLo; r <= rHi; r++) {
                for (let c = cLo; c <= cHi; c++) {
                    const x = c * this.gridSize, y = r * this.gridSize;
                    if (!occupied.has(`${x},${y}`)) return { x, y };
                }
            }
        }
        return { x: this.gridSize, y: this.gridSize }; // pathological: every interior cell occupied
    }
}
