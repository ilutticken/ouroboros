import { HUSH_LABELS } from '../content/dialogue.js';
import { SOFTWARE, KEY_ROOMS, CADENZA_MODULES } from '../content/items.js';
import { REFUGEE_ROOMS } from '../systems/RoomGenerator.js';
import { drawCardMatch, drawDeckEditor, drawLogArchive } from './CardRenderer.js';

// The era palettes (§2 "X-Bit Neon"): the Beat-8 reboot doubles the palette — same
// room, drawn beautiful. 8-bit is the original monochrome-neon; 16-bit deepens the
// void to indigo, warms every hue, and turns the baseline glow up.
const PAL8 = { bg: '#050505', wall: '#00ffcc', obstacle: '#00ffcc', apple: '#ff0055', body: '#ff0055', head: '#ffffff', glitch: '#ff00ff', glow: 15 };
const PAL16 = { bg: '#0a0618', wall: '#3af5cf', obstacle: '#2fd6a8', apple: '#ff2e7e', body: '#ff4d94', head: '#ffffff', glitch: '#d84cff', glow: 20 };

// The quarantine wall's drawn thickness (px). The playable interior is inset by a full
// 1-cell ring (the snake can't enter it — see GameEngine._ringGuard), so this band reads
// as a real barrier the worm stays clear of; entities live in the interior and never
// overlap it. Kept a little under a full cell so a clean gap shows between wall and worm.
const WALL = 14;

export class Renderer {
    constructor(canvas, gridSize) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.gridSize = gridSize;
        // The route map's own surface, in the bottom ribbon (see drawMinimap). Absent in
        // a DOM without it — everything that uses these null-checks.
        const hasDom = typeof document !== 'undefined';
        this.mapPanel = hasDom ? document.getElementById('map-panel') : null;
        this.mapCanvas = hasDom ? document.getElementById('map-canvas') : null;
        this.mapCtx = this.mapCanvas && this.mapCanvas.getContext ? this.mapCanvas.getContext('2d') : null;
    }

    // The drawn rect for a cell entity. Since the playable interior now excludes the
    // whole wall ring (GameEngine._ringGuard keeps every entity a clear cell inside the
    // wall), no wall-clamp is needed — the old clamp only ever bit the HEAD while it
    // transited a doorway ring cell, pinching it to a sliver. `pad` is the in-cell inset.
    _cellRect(x, y, pad) {
        const g = this.gridSize;
        return [x + pad, y + pad, g - 2 * pad, g - 2 * pad];
    }

    draw(state, snake, apple, npcs, glitches, worldManager, obstacles) {
        // Reduce-motion (a11y): when on, oscillating pulses hold at a steady value and
        // blinking prompts stay lit — nothing strobes. Threaded through the whole frame.
        const rm = !!state.reduceMotion;
        // The active era palette (the Beat-8 reboot flips it mid-frame, no fanfare).
        const P = (state.unlocked && state.unlocked.era16) ? PAL16 : PAL8;
        this.pal = P;
        // Clear screen (The Void)
        this.ctx.fillStyle = P.bg;
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // IMPACT SHAKE. An in-world blow (Gate going through a wall) rattles the whole
        // frame, decaying to nothing. Game.draw already zeroes state.shake under
        // reduce-motion, and every shake is paired with a sound + a SYSTEM line, so the
        // information survives without it (§2.6). Applied AFTER the clear so the void
        // stays flush to the edges and no seam shows.
        const shake = state.shake || 0;
        this._shaking = shake > 0;
        if (this._shaking) {
            const amp = Math.min(6, shake / 90);
            this.ctx.save();
            this.ctx.translate((Math.random() - 0.5) * 2 * amp, (Math.random() - 0.5) * 2 * amp);
        }
        
        // Neon Glow effect
        this.ctx.shadowBlur = this._frameGlow(state);
        
        if (state.unlocked.borders) {
            // The quarantine wall — a THICK neon band (WALL px). Drawn as a wide stroke,
            // inset by half its width so it stays on-canvas; entities are kept out of the
            // band by _cellRect, so the snake stays a clear gap away when scanning.
            const wallThickness = WALL;
            const inset = wallThickness / 2;
            this.ctx.strokeStyle = P.wall;
            this.ctx.lineWidth = wallThickness;
            this.ctx.shadowColor = P.wall;

            // THE EXTRUSION — the 10-Data unlock, seen (wallsDeployT runs 0→1 exactly
            // once; loads and respawns skip straight to 1 — see Game.checkUnlocks). The
            // band slides IN from beyond the edges, which is what "the system extrudes
            // quarantine barriers" should look like. It only plays while the containment
            // log holds the sim frozen — skipping the log snaps deployT to 1 (the Game
            // draw sync), so nothing can ever be driving at a half-built wall. Weak
            // points, hatches, and beacon cues wait until the band settles — a door in a
            // wall that isn't there yet is nonsense. Under reduce-motion the band FADES
            // in place instead: no travel, nothing strobes.
            const deployT = state.wallsDeployT == null ? 1 : state.wallsDeployT;
            if (deployT < 1) {
                this.ctx.save();
                let c = inset;
                if (rm) this.ctx.globalAlpha = Math.max(0.08, deployT);
                else c = wallThickness * deployT - wallThickness / 2; // stroke centre: -w/2 → +w/2
                this.ctx.strokeRect(c, c, this.canvas.width - 2 * c, this.canvas.height - 2 * c);
                this.ctx.restore();
            } else {
            this.ctx.strokeRect(inset, inset, this.canvas.width - wallThickness, this.canvas.height - wallThickness);

            // Weak points & smashed doorways. For each breakable side of THIS room,
            // draw either an "Open" black gap (fully smashed through) or a crack whose
            // colour, thickness, and glow scale with accumulated ram damage.
            const g = this.gridSize;
            const W = this.canvas.width;
            const H = this.canvas.height;

            // A weak point occupies [wp.start, wp.end] cell top-lefts (5 cells); its
            // pixel span is that range plus one cell. Position varies per wall.
            const gapRect = (dir, wp, thick) => {
                const s = wp.start;
                const len = (wp.end - wp.start) + g;
                if (dir === 'up') return [s, 0, len, thick];
                if (dir === 'down') return [s, H - thick, len, thick];
                if (dir === 'left') return [0, s, thick, len];
                return [W - thick, s, thick, len]; // right
            };

            // A11y REDUNDANT CODING: a weak wall must read as breakable by more than
            // COLOUR. Punch regular dark notches along the crack so it looks perforated
            // / dashed — a texture the smooth solid wall never has, legible in grayscale
            // and for colour-blind players.
            const drawWeakHatch = (dir, wp, thick) => {
                const horizontal = (dir === 'up' || dir === 'down');
                const [rx0, ry0, rw, rh] = gapRect(dir, wp, thick);
                this.ctx.save();
                this.ctx.shadowBlur = 0;
                this.ctx.fillStyle = P.bg;
                const step = Math.max(4, Math.round(g / 3));
                if (horizontal) {
                    for (let x = rx0 + 2; x < rx0 + rw - 1; x += step) this.ctx.fillRect(x, ry0, 2, rh);
                } else {
                    for (let y = ry0 + 2; y < ry0 + rh - 1; y += step) this.ctx.fillRect(rx0, y, rw, 2);
                }
                this.ctx.restore();
            };

            if (worldManager && worldManager.getWeakPoint) {
                const rx = worldManager.currentRoomX;
                const ry = worldManager.currentRoomY;
                const threshold = worldManager.wallBreakThreshold || 3;
                const pulse = rm ? 0.8 : 0.5 + 0.5 * Math.abs(Math.sin(Date.now() / 200));

                // THE KERNEL'S COIL: any wall facing outside the finite interior renders
                // as the sleeper's deep-red, slowly-creeping segmented body — a corrupt
                // mirror of your own snake. Unbreakable, lethal; motion is menace, not a
                // gap (held static under reduce-motion). The Hub is exempt — the
                // Architect's own quarantine masks the coil there.
                if (worldManager.isCoilWall && !(rx === 0 && ry === 0)) {
                    for (const dir of ['up', 'down', 'left', 'right']) {
                        if (!worldManager.isCoilWall(rx, ry, dir)) continue;
                        const aperture = (rx === 5 && ry === -5 && dir === 'up');
                        this.drawCoilWall(dir, rm, aperture, !!(state.unlocked && state.unlocked.finaleDone));
                    }
                }

                for (const dir of ['up', 'down', 'left', 'right']) {
                    const wp = worldManager.getWeakPoint(rx, ry, dir);
                    if (!wp) continue; // solid wall — no doorway to draw
                    if (worldManager.isWallBroken(rx, ry, dir)) {
                        // OPEN — punch a full-thickness black gap through the neon border.
                        this.ctx.shadowBlur = 0;
                        this.ctx.fillStyle = P.bg;
                        this.ctx.fillRect(...gapRect(dir, wp, wallThickness));
                        continue;
                    }
                    // LOCKED (BUGLOG BL-016) — not a crack: a plated door with a keyhole.
                    // It does not pulse and it is not perforated, because it does not
                    // break; shape and colour both say "this one takes a key" (§2.6).
                    if (worldManager.isLocked && worldManager.isLocked(rx, ry, dir)) {
                        const [lx, ly, lw, lh] = gapRect(dir, wp, wallThickness + 4);
                        this.ctx.shadowBlur = 0;
                        this.ctx.fillStyle = '#241c00';
                        this.ctx.fillRect(lx, ly, lw, lh);
                        this.ctx.strokeStyle = '#ffd24d';
                        this.ctx.lineWidth = 2;
                        this.ctx.strokeRect(lx + 1, ly + 1, lw - 2, lh - 2);
                        const kx = lx + lw / 2, ky = ly + lh / 2;
                        this.ctx.fillStyle = '#ffd24d';
                        this.ctx.beginPath();
                        this.ctx.arc(kx, ky - 2, 3.5, 0, Math.PI * 2);
                        this.ctx.fill();
                        this.ctx.fillRect(kx - 1.5, ky - 1, 3, 7);       // the keyhole's slot
                        const horizontal = (dir === 'up' || dir === 'down');
                        for (const t of [0.15, 0.85]) {                   // two rivets
                            const bx = horizontal ? lx + lw * t : kx, by = horizontal ? ky : ly + lh * t;
                            this.ctx.fillRect(bx - 1.5, by - 1.5, 3, 3);
                        }
                        continue;
                    }
                    // BL-036: HARMONIC LOCK DOOR — acoustic resonance plate with 3 live lock pips (§2.6).
                    if (worldManager.isHarmonicDoor && worldManager.isHarmonicDoor(rx, ry, dir)) {
                        const [hx0, hy0, hw, hh] = gapRect(dir, wp, wallThickness + 4);
                        const aligned = state.harmonicMatch || 0;
                        const col = aligned >= 3 ? '#7ef7b8' : '#ff66cc';
                        this.ctx.shadowBlur = 0;
                        this.ctx.fillStyle = '#24081c';
                        this.ctx.fillRect(hx0, hy0, hw, hh);
                        this.ctx.strokeStyle = col;
                        this.ctx.lineWidth = 2;
                        this.ctx.strokeRect(hx0 + 1, hy0 + 1, hw - 2, hh - 2);
                        const mx = hx0 + hw / 2, my = hy0 + hh / 2;
                        const horizontal = (dir === 'up' || dir === 'down');
                        for (let p = 0; p < 3; p++) {
                            const off = (p - 1) * 14;
                            const px = horizontal ? mx + off : mx;
                            const py = horizontal ? my : my + off;
                            if (p < aligned) {
                                this.ctx.fillStyle = col;
                                this.ctx.fillRect(px - 3, py - 3, 6, 6);
                            } else {
                                this.ctx.strokeStyle = col;
                                this.ctx.strokeRect(px - 3, py - 3, 6, 6);
                            }
                        }
                        continue;
                    }
                    // Ordinary doors always draw. The few registered Scanner doors stay
                    // HIDDEN (plain solid wall) until ram damage, a Scanner sweep, or a
                    // breach reveals them — that's the whole point of the Topology Scanner.
                    if (worldManager.isWeakPointRevealed && !worldManager.isWeakPointRevealed(rx, ry, dir)) continue;

                    // CRACK — orange (pristine) -> yellow as it takes sub-max damage
                    // (capped below the break point; only a max-gear hit finishes it).
                    const dmg = worldManager.getWallDamage(rx, ry, dir);
                    const t = Math.min(1, dmg / threshold);
                    const green = Math.floor(100 + t * 155); // 100 -> 255
                    const blue = Math.floor(t * 255);        // 0 -> 255
                    const thick = wallThickness + Math.round(t * 4);
                    this.ctx.fillStyle = `rgba(255, ${green}, ${blue}, ${0.45 + 0.55 * pulse})`;
                    this.ctx.shadowColor = `rgb(255, ${green}, ${blue})`;
                    this.ctx.shadowBlur = 6 + t * 14;
                    this.ctx.fillRect(...gapRect(dir, wp, thick));
                    drawWeakHatch(dir, wp, thick); // the a11y texture cue (not colour-only)

                    // A FRESH scanner detection (revealed by a sweep, no ram damage yet)
                    // gets a cyan "sonar" outline that fades as the reveal expires.
                    const scan = worldManager.scannerRevealRemaining ? worldManager.scannerRevealRemaining(rx, ry, dir) : 0;
                    if (scan > 0 && dmg === 0) {
                        const sAlpha = Math.min(1, scan / 800) * (0.4 + 0.6 * pulse);
                        this.ctx.save();
                        this.ctx.strokeStyle = `rgba(0, 255, 204, ${sAlpha})`;
                        this.ctx.shadowColor = '#00ffcc';
                        this.ctx.shadowBlur = 10;
                        this.ctx.lineWidth = 2;
                        const [sgx, sgy, sgw, sgh] = gapRect(dir, wp, thick);
                        this.ctx.strokeRect(sgx, sgy, sgw, sgh);
                        this.ctx.restore();
                    }
                }

                // THE SCANNER'S BEYOND READ — a category echo of the neighbouring sector,
                // drawn as a labelled tag at the swept wall's midpoint (text on a dark
                // plate, >=16px — §2.6: never colour-only). Fades with the reveal.
                if (worldManager.beyondFor) {
                    const LABELS = { module: 'MOD', cache: 'DATA', lore: 'LOG', someone: 'LIFE', landmark: '???' };
                    for (const dir of ['up', 'down', 'left', 'right']) {
                        const b = worldManager.beyondFor(rx, ry, dir);
                        if (!b || !LABELS[b.kind]) continue;
                        const alpha = Math.min(1, b.ms / 800);
                        const txt = `[${LABELS[b.kind]}]`;
                        this.ctx.save();
                        this.ctx.shadowBlur = 0;
                        this.ctx.font = '16px "Press Start 2P", monospace';
                        this.ctx.textAlign = 'center';
                        let tx = W / 2, ty = H / 2;
                        if (dir === 'up') ty = wallThickness + 24;
                        else if (dir === 'down') ty = H - wallThickness - 10;
                        else if (dir === 'left') { tx = wallThickness + 44; }
                        else { tx = W - wallThickness - 44; }
                        const w = this.ctx.measureText(txt).width;
                        this.ctx.fillStyle = `rgba(3, 8, 6, ${0.75 * alpha})`;
                        this.ctx.fillRect(tx - w / 2 - 4, ty - 15, w + 8, 20);
                        this.ctx.fillStyle = `rgba(0, 229, 255, ${alpha})`;
                        this.ctx.fillText(txt, tx, ty);
                        this.ctx.restore();
                    }
                }
                this.ctx.shadowBlur = this._frameGlow(state);
            }

            // Cadenza's DIRECTIONAL cue (a11y: her beacon must not be sound-only). In
            // rooms near her sealed sector the wall(s) facing her breathe with her tone,
            // stronger the closer you are — so which way to go is also VISIBLE.
            if (state.cadenzaBeacon) this.drawCadenzaPulse(state.cadenzaBeacon, W, H, rm);
            // Lost Verse's short-range warm-gold dashed shimmer near {10,1} (§2.6 twin).
            if (state.verseBeacon) this.drawVerseGlint(state.verseBeacon, W, H, rm);
            // 1-room-out threshold breadcrumbs flanking doorways into Nibble, Quantcy, and Cold Storage.
            if (worldManager && worldManager.landmarks && worldManager.getWeakPoint) {
                this.drawLandmarkThresholds(worldManager, W, H);
            }
            } // end deployT >= 1 (the settled wall and everything that hangs on it)
        }
        
        const bordersOn = !!state.unlocked.borders;

        // GATE'S REWRITTEN SPACE — the Override's rotating ring ({5,-3}) and Port 0's
        // advancing walls ({5,-5}). Firewall blue, so they read as HIS, and hatched so
        // they're distinguishable from the room's own furniture without relying on colour
        // (§2.6). Touching either is a wall hit.
        const gateHazard = [...(state.gateBlocks || []), ...(state.finaleWalls || [])];
        if (gateHazard.length) {
            this.ctx.save();
            this.ctx.fillStyle = '#4aa3ff';
            this.ctx.shadowColor = '#4aa3ff';
            this.ctx.shadowBlur = 8;
            for (const b of gateHazard) {
                this.ctx.fillRect(...this._cellRect(b.x, b.y, 1, bordersOn));
            }
            // the hatch: a darker slash through each block (texture, not colour)
            this.ctx.strokeStyle = '#00284d';
            this.ctx.lineWidth = 2;
            this.ctx.shadowBlur = 0;
            for (const b of gateHazard) {
                this.ctx.beginPath();
                this.ctx.moveTo(b.x + 3, b.y + this.gridSize - 3);
                this.ctx.lineTo(b.x + this.gridSize - 3, b.y + 3);
                this.ctx.stroke();
            }
            this.ctx.restore();
        }
        // A wall Gate is still EXTRUDING (Port 0): the same footprint as a hollow, broken
        // outline. It blocks nothing yet — it is the warning. Solid-and-hatched vs
        // hollow-and-dashed is a difference of SHAPE, so the state reads without colour
        // (§2.6), and it is a static outline: nothing here moves or pulses.
        if (state.finaleForming && state.finaleForming.length) {
            this.ctx.save();
            this.ctx.shadowBlur = 0;
            this.ctx.strokeStyle = '#4aa3ff';
            this.ctx.lineWidth = 2;
            this.ctx.setLineDash([4, 3]);
            for (const b of state.finaleForming) {
                this.ctx.strokeRect(b.x + 3, b.y + 3, this.gridSize - 6, this.gridSize - 6);
            }
            this.ctx.setLineDash([]);
            this.ctx.restore();
        }

        // Draw Obstacles — styled by Wilds neighbourhood (§2.6 shape + tint: Firewall
        // North/West = security visor bar; Sound Wing SE = acoustic baffle slots; Freed
        // Heap NE = corner weld-rivets; Central Grid = core bevel pip).
        if (obstacles && obstacles.length) {
            const orx = worldManager ? worldManager.currentRoomX : (state.roomX || 0);
            const ory = worldManager ? worldManager.currentRoomY : (state.roomY || 0);
            const region = (orx <= 5 && ory <= -1) ? 'firewall'
                : (orx >= 6 && ory >= 1) ? 'soundwing'
                : (orx >= 9 && ory <= 0) ? 'heap'
                : 'grid';
            const baseCol = region === 'firewall' ? '#3ad0ff'
                : region === 'heap' ? '#5ce0a0'
                : P.obstacle;
            const g = this.gridSize;
            this.ctx.save();
            this.ctx.fillStyle = baseCol;
            this.ctx.shadowColor = baseCol;
            this.ctx.shadowBlur = this._frameGlow(state);
            for (const obs of obstacles) {
                this.ctx.fillRect(...this._cellRect(obs.x, obs.y, 1, bordersOn));
            }
            this.ctx.shadowBlur = 0;
            this.ctx.fillStyle = region === 'firewall' ? '#00284d' : '#042b22';
            for (const obs of obstacles) {
                const ox = obs.x, oy = obs.y;
                if (region === 'firewall') {
                    this.ctx.fillRect(ox + 3, oy + Math.floor(g * 0.43), g - 6, Math.max(2, Math.round(g * 0.14)));
                } else if (region === 'soundwing') {
                    this.ctx.fillRect(ox + Math.floor(g * 0.32), oy + 3, 2, g - 6);
                    this.ctx.fillRect(ox + Math.floor(g * 0.62), oy + 3, 2, g - 6);
                } else if (region === 'heap') {
                    this.ctx.fillRect(ox + 3, oy + 3, 3, 3);
                    this.ctx.fillRect(ox + g - 6, oy + g - 6, 3, 3);
                } else {
                    this.ctx.fillRect(ox + Math.floor(g / 2) - 2, oy + Math.floor(g / 2) - 2, 4, 4);
                }
            }
            this.ctx.restore();
            this.ctx.shadowBlur = this._frameGlow(state);
        }

        // Denny's DENIED stamps — his lagged enforcement hardening your own trail. Amber
        // (his colour) with a dark 'D' glyph (shape + text, never hue alone); the last
        // ticks of a stamp's decay fade it out (a fade, not a strobe — reduce-motion-safe).
        if (state.stamps && state.stamps.length) {
            const g = this.gridSize;
            for (const s of state.stamps) {
                const a = s.ttl >= 4 ? 1 : Math.max(0.25, s.ttl / 4);
                this.ctx.globalAlpha = a;
                this.ctx.fillStyle = '#ffcc00';
                this.ctx.shadowColor = '#ffcc00';
                this.ctx.shadowBlur = 6;
                this.ctx.fillRect(s.x + 2, s.y + 2, g - 4, g - 4);
                this.ctx.shadowBlur = 0;
                this.ctx.fillStyle = '#4a2c00';
                this.ctx.font = 'bold ' + Math.max(10, Math.floor(g * 0.55)) + 'px "Press Start 2P", monospace';
                this.ctx.textAlign = 'center';
                this.ctx.textBaseline = 'middle';
                this.ctx.fillText('D', s.x + g / 2, s.y + g / 2 + 1);
                this.ctx.textBaseline = 'alphabetic';
            }
            this.ctx.globalAlpha = 1;
            this.ctx.shadowBlur = this._frameGlow(state);
        }

        // Draw Glitches (Magenta) — with a dark X so corruption reads as a HAZARD by SHAPE,
        // not colour alone (a11y §2.6 redundant coding): distinct from the apple's plain data
        // square even in grayscale / for red-magenta colour-blindness. Once Motion Carried
        // lands, a moving Glitch additionally wears a static directional NOTCH — its next
        // step is printed on it (deaf/colour-blind-legible, steady under reduce-motion).
        if (glitches) {
            for (const g of glitches) {
                const [bx, by, bw, bh] = this._cellRect(g.x, g.y, 2, bordersOn);
                this.ctx.fillStyle = P.glitch;
                this.ctx.shadowColor = P.glitch;
                this.ctx.shadowBlur = this._frameGlow(state);
                this.ctx.fillRect(bx, by, bw, bh);
                this.ctx.shadowBlur = 0;
                this.ctx.strokeStyle = '#2a002a';
                this.ctx.lineWidth = 2;
                this.ctx.beginPath();
                this.ctx.moveTo(bx + 3, by + 3);
                this.ctx.lineTo(bx + bw - 3, by + bh - 3);
                this.ctx.moveTo(bx + bw - 3, by + 3);
                this.ctx.lineTo(bx + 3, by + bh - 3);
                this.ctx.stroke();
                if (g._m) {
                    // the drift notch: a solid wedge on the edge it will step through —
                    // anchored to the CLAMPED body square (bx/by/bw/bh) so in an edge
                    // cell it stays on the visible glitch, never floating onto the wall.
                    this.ctx.fillStyle = '#2a002a';
                    const cx = bx + bw / 2, cy = by + bh / 2;
                    const nx = cx + g._m.dx * Math.max(0, bw / 2 - 3), ny = cy + g._m.dy * Math.max(0, bh / 2 - 3);
                    this.ctx.beginPath();
                    if (g._m.dx !== 0) {
                        this.ctx.moveTo(nx, ny - 4); this.ctx.lineTo(nx, ny + 4); this.ctx.lineTo(nx + g._m.dx * 4, ny);
                    } else {
                        this.ctx.moveTo(nx - 4, ny); this.ctx.lineTo(nx + 4, ny); this.ctx.lineTo(nx, ny + g._m.dy * 4);
                    }
                    this.ctx.closePath();
                    this.ctx.fill();
                }
            }
            // Restore the frame glow the X-stroke zeroed, so the apple (drawn next) still glows.
            this.ctx.shadowBlur = this._frameGlow(state);
        }

        // Draw Apple (Red Data). NULL is legal — a wandered-off apple (the 20% skitter)
        // leaves the room foodless until re-entry. An unguarded deref here killed the
        // rAF loop mid-draw (walls drawn, snake/NPCs not — the playtest lockup).
        if (apple) {
            this.ctx.fillStyle = P.apple;
            this.ctx.shadowColor = P.apple;
            this.ctx.fillRect(...this._cellRect(apple.x, apple.y, 2, bordersOn));
        }

        // Cache's spare-data motes (Hub only): small Data pips with a cold archival glow,
        // so they read as HERS and as smaller than the main apple.
        if (state.dataMotes && state.dataMotes.length) {
            const pulse = rm ? 0.8 : 0.6 + 0.4 * Math.abs(Math.sin(Date.now() / 300));
            for (const m of state.dataMotes) {
                // Salvage Claws' reclaimed mass reads as plain red Data; Cache's spare
                // bytes keep their cold archival blue glow.
                this.ctx.fillStyle = m.salvage ? P.apple : '#ff2f6b';
                this.ctx.shadowColor = m.salvage ? P.apple : '#cfd8ff';
                this.ctx.shadowBlur = 6 * pulse;
                this.ctx.fillRect(...this._cellRect(m.x, m.y, 6, bordersOn));
            }
            this.ctx.shadowBlur = 0;
        }

        // Draw persistent NPCs
        if (npcs) {
            for (const npc of npcs) {
                // Re-assert the frame glow each iteration (drawNpcFeatures zeroes it).
                this.ctx.shadowBlur = this._frameGlow(state);
                // Cache's apparition materialises/dissolves — honour her alpha (others = 1).
                this.ctx.globalAlpha = (npc.alpha === undefined) ? 1 : Math.max(0, Math.min(1, npc.alpha));
                if (npc.id === 'gate' || npc.id === 'gate3' || npc.id === 'gatefinal') {
                    this.ctx.fillStyle = '#0088ff';
                    this.ctx.shadowColor = '#0088ff';
                } else if (npc.id === 'denny' || npc.id === 'denny2'
                           || npc.id === 'dennyfinal' || npc.id === 'dennyafter') {
                    this.ctx.fillStyle = '#ffcc00'; // amber clerk
                    this.ctx.shadowColor = '#ffcc00';
                } else if (npc.id === 'nibble') {
                    this.ctx.fillStyle = '#ff9e3d'; // warm like a heat lamp — comforting, and it burns
                    this.ctx.shadowColor = '#ff9e3d';
                } else if (npc.id === 'hush') {
                    // the suppressor: bruised rose awake, ash-grey at rest
                    const asleep = npc.dormant || (state.unlocked && (state.unlocked.musicLayer || 0) >= 1);
                    this.ctx.fillStyle = asleep ? '#5a4a52' : '#cf8aa0';
                    this.ctx.shadowColor = asleep ? '#5a4a52' : '#cf8aa0';
                } else if (npc.id === 'datacache') {
                    this.ctx.fillStyle = '#ffd24d'; // a mass payout — gold crate
                    this.ctx.shadowColor = '#ffd24d';
                } else if (npc.id === 'uimodule') {
                    this.ctx.fillStyle = '#00e0d0'; // a diagnostic MODULE — cyan chip, not a face
                    this.ctx.shadowColor = '#00e0d0';
                } else if (npc.id === 'software') {
                    this.ctx.fillStyle = '#8dff7a'; // an INSTALL DISK — 2-Bit's green, paler: his kind of thing, not him
                    this.ctx.shadowColor = '#8dff7a';
                } else if (npc.id === 'audiomodule') {
                    this.ctx.fillStyle = '#ff66cc'; // BL-035: Studio 07 Soundboard console cartridge
                    this.ctx.shadowColor = '#ffe08a';
                } else if (npc.id === 'card') {
                    this.ctx.fillStyle = '#ffd866'; // a BATCH COMPILE punch-card / ROM slip
                    this.ctx.shadowColor = '#ffd866';
                } else if (npc.id === 'key') {
                    this.ctx.fillStyle = '#241c00'; // a KEY on a dark plate — the gold glyph carries the light
                    this.ctx.shadowColor = '#ffd24d';
                } else if (npc.id === 'lorefrag') {
                    this.ctx.fillStyle = '#9adfff'; // a scannable log fragment — pale archival ice
                    this.ctx.shadowColor = '#9adfff';
                } else if (npc.id === 'signpost') {
                    this.ctx.fillStyle = '#ffffff'; // Localhost welcome sign
                    this.ctx.shadowColor = '#ffffff';
                } else if (npc.id === 'mapitem') {
                    this.ctx.fillStyle = '#00ffff'; // a dropped Module (Denny's map)
                    this.ctx.shadowColor = '#00ffff';
                } else if (npc.id === 'citizen') {
                    this.ctx.fillStyle = '#b98cff'; // a Localhost refugee program
                    this.ctx.shadowColor = '#b98cff';
                } else if (npc.id === 'cadenza') {
                    this.ctx.fillStyle = '#ff66cc'; // the diva — a warm stage-light pink
                    this.ctx.shadowColor = '#ff66cc';
                } else if (npc.id === 'cache' || npc.id === 'cachehome') {
                    this.ctx.fillStyle = '#cfd8ff'; // the archivist — a pale, cold memory-blue
                    this.ctx.shadowColor = '#cfd8ff';
                } else if (npc.id === 'lostverse') {
                    this.ctx.fillStyle = '#ffe08a'; // a shard of Cadenza's fanfare — a warm gold note
                    this.ctx.shadowColor = '#ffe08a';
                } else if (npc.id === 'hydratia') {
                    this.ctx.fillStyle = '#0a2e2b'; // her cell is DEEP water — the droplet glyph carries the light
                    this.ctx.shadowColor = '#7ee8e0';
                } else if (npc.id === 'quantcy') {
                    this.ctx.fillStyle = '#d8b64a'; // banker's brass — a strongbox, not a packet
                    this.ctx.shadowColor = '#d8b64a';
                } else if (npc.id === 'shuntsocket') {
                    this.ctx.fillStyle = '#24081c'; // recessed fault-breaker well
                    this.ctx.shadowColor = '#ff55cc';
                } else if (npc.id === 'commons') {
                    const freed = (state.unlocked && state.unlocked.refugeesFreed) || 0;
                    const col = freed >= 3 ? '#61806b' : freed >= 1 ? '#556b5d' : '#4a5a50';
                    this.ctx.fillStyle = col;
                    this.ctx.shadowColor = col;
                } else if (npc.id === 'minegate') {
                    const mined = (state.unlocked && state.unlocked.refugeesMined) || 0;
                    const col = mined >= 3 ? '#523c3e' : mined >= 1 ? '#48434a' : '#4a5a50';
                    this.ctx.fillStyle = col;
                    this.ctx.shadowColor = col;
                } else {
                    this.ctx.fillStyle = '#00ff00';
                    this.ctx.shadowColor = '#00ff00';
                }
                // Buildings draw at PAD 0 so their nine cells fuse into one continuous
                // structure (padded cells read as a grid of squares, not a place).
                const basePad = (npc.id === 'commons' || npc.id === 'minegate') ? 0 : 2;
                this.ctx.fillRect(...this._cellRect(npc.x, npc.y, basePad, bordersOn));
                this.drawNpcFeatures(npc, state); // little 8-bit face/glyph so they aren't plain dots
                this.ctx.globalAlpha = 1; // reset after a possibly-faded apparition
            }
            // (BL-038: HUSH's status moved off the playfield canvas into #boss-status + #narrative-terminal.)
        }

        // Draw Snake
        const biteOnGrid = npcs && npcs.some(n => n.id === 'bite');
        for (let i = 0; i < snake.body.length; i++) {
            const segment = snake.body[i];
            // 2-Bit rides at state.biteIndex — normally the tail tip, but one cell
            // forward while a Module occupies the tail tip (see GameEngine.biteIndex).
            // -1 means don't draw his face here (he's on the grid, dropped off, etc.).
            const isBite = state.biteIndex >= 0 && i === state.biteIndex && !biteOnGrid;
            // A carried refugee rides a segment exactly like 2-Bit does — a real
            // passenger with a face, not a HUD label.
            const isRefugee = state.refugeeIndex >= 0 && i === state.refugeeIndex;
            if (isBite || isRefugee) {
                this.ctx.fillStyle = '#00ff00';
                this.ctx.shadowColor = '#00ff00';
                this.ctx.shadowBlur = Math.max(0, state.gear || 0) * 10; // the worm's own glow rides the live gear too
            } else {
                this.ctx.fillStyle = i === 0 ? P.head : P.body;
                this.ctx.shadowBlur = 0;
            }
            this.ctx.fillRect(...this._cellRect(segment.x, segment.y, 1, bordersOn));
            // The worm's head has no eyes (it's not a packet); passengers keep theirs.
            if (isBite) {
                // BL-042: 2-Bit's broker visor + chipped corner + antenna even while riding tail
                this.ctx.fillStyle = '#002a14';
                this.ctx.fillRect(segment.x + 3, segment.y + Math.floor(this.gridSize * 0.32), this.gridSize - 6, 4);
                this.ctx.fillStyle = '#7ef7b8';
                this.ctx.fillRect(segment.x + 4, segment.y + Math.floor(this.gridSize * 0.35), 4, 2);
                this.ctx.fillRect(segment.x + this.gridSize - 8, segment.y + Math.floor(this.gridSize * 0.35), 4, 2);
            } else if (isRefugee) {
                this.drawEyes(segment.x, segment.y, '#0a1a0a');
                // the bindle — they're still packed, even mid-ride
                this.ctx.fillStyle = '#0a1a0a';
                this.ctx.fillRect(segment.x + this.gridSize - 7, segment.y + 3, 4, 4);
            }
        }

        // BL-026: Spendable cargo (Keys & unfitted Install Disks) physically towed in wake behind tail.
        if (state.towedCargo && state.towedCargo.length && snake.body.length > 0) {
            const g = this.gridSize;
            this.ctx.save();
            this.ctx.shadowBlur = 0;
            const tail = snake.body[snake.body.length - 1];
            this.ctx.strokeStyle = 'rgba(0, 255, 204, 0.45)';
            this.ctx.lineWidth = 2;
            this.ctx.beginPath();
            this.ctx.moveTo(tail.x + g / 2, tail.y + g / 2);
            for (const c of state.towedCargo) {
                this.ctx.lineTo(c.x + g / 2, c.y + g / 2);
            }
            this.ctx.stroke();

            for (const c of state.towedCargo) {
                if (c.kind === 'key') {
                    this.ctx.fillStyle = '#241c00';
                    this.ctx.fillRect(...this._cellRect(c.x, c.y, 3, bordersOn));
                    this.drawNpcFeatures({ id: 'key', x: c.x, y: c.y }, state);
                } else if (c.kind === 'software') {
                    this.ctx.fillStyle = '#8dff7a';
                    this.ctx.fillRect(...this._cellRect(c.x, c.y, 3, bordersOn));
                    this.drawNpcFeatures({ id: 'software', x: c.x, y: c.y }, state);
                } else if (c.kind === 'audiomodule') {
                    this.ctx.fillStyle = '#ff66cc';
                    this.ctx.fillRect(...this._cellRect(c.x, c.y, 3, bordersOn));
                    this.drawNpcFeatures({ id: 'audiomodule', x: c.x, y: c.y }, state);
                }
            }
            this.ctx.restore();
        }

        // BL-020 / BL-034: Blinking directional triangles around the head, ONLY in legal move directions.
        if (state.textHold && snake.body.length > 0) {
            const dirs = Array.isArray(state.textHoldDirs) ? state.textHoldDirs : ['up', 'down', 'left', 'right'];
            const showHold = rm ? true : Math.floor(Date.now() / 320) % 2 === 0;
            if (showHold && dirs.length > 0) {
                const g = this.gridSize;
                const hx = snake.head.x + g / 2, hy = snake.head.y + g / 2;
                const dist = g / 2 + 5;
                const sz = 4;
                this.ctx.save();
                this.ctx.shadowBlur = 0;
                this.ctx.fillStyle = '#00ffcc';
                const triByDir = {
                    up:    [[hx, hy - dist - sz], [hx - sz, hy - dist + 1], [hx + sz, hy - dist + 1]],
                    down:  [[hx, hy + dist + sz], [hx - sz, hy + dist - 1], [hx + sz, hy + dist - 1]],
                    left:  [[hx - dist - sz, hy], [hx - dist + 1, hy - sz], [hx - dist + 1, hy + sz]],
                    right: [[hx + dist + sz, hy], [hx + dist - 1, hy - sz], [hx + dist - 1, hy + sz]],
                };
                for (const dirName of dirs) {
                    const pts = triByDir[dirName];
                    if (!pts) continue;
                    this.ctx.beginPath();
                    this.ctx.moveTo(pts[0][0], pts[0][1]);
                    this.ctx.lineTo(pts[1][0], pts[1][1]);
                    this.ctx.lineTo(pts[2][0], pts[2][1]);
                    this.ctx.closePath();
                    this.ctx.fill();
                }
                this.ctx.restore();
            }
        }

        // Shed-segment burst: the mass that "burst out of you" on a survivable hit,
        // flying outward and fading (red data debris).
        if (state.bursts && state.bursts.length) {
            for (const p of state.bursts) {
                const life = Math.max(0, p.life);
                this.ctx.globalAlpha = life;
                this.ctx.fillStyle = P.body;
                this.ctx.shadowColor = P.body;
                this.ctx.shadowBlur = 6;
                const sz = 2 + 6 * life;
                this.ctx.fillRect(p.x - sz / 2, p.y - sz / 2, sz, sz);
            }
            this.ctx.globalAlpha = 1;
        }

        // Reset shadow for performance
        this.ctx.shadowBlur = 0;

        // Heur's decontamination — Breakout played IN the sealed room: the signature
        // database (bricks), the scan-ping, and a clearance/goal banner, drawn over the
        // live snake so you can read the ball and your body-as-paddle together.
        if (state.heur) this.drawHeur(state, bordersOn);

        // THE COIL'S HELD BREATH (deaf-legible twin of the audio duck): approaching the
        // Kernel's body dims the room from the coil side and prints a signal readout —
        // the whole approach reads with the sound off.
        if (state.coilNear && state.coilNear.proximity > 0) {
            this.drawCoilNear(state.coilNear, rm);
        }

        // (Gate's citations and Heur's signature count moved OFF the canvas into the
        // top ribbon — see #boss-status / Game.refreshBossStatus. The play space
        // stays clean during boss encounters, per playtest.)

        // The route map — drawn on ITS OWN canvas in the bottom ribbon, not on this one.
        this.drawMinimap(worldManager, state);

        // Wilds-found HUD utilities: the gear meter (tachometer) and the sector readout.
        this.drawFoundHud(state);

        // Module install animation (in flight, on top)
        this.drawModuleLoad(state);

        // 2-Bit fitting the gearbox (over the room, under the overlays).
        this.drawGearInstall(state, rm);

        // Pause Overlay (or installed [D] Deck Editor / [G] Archived Logs / [M] Route Map sub-screens)
        if (state.gameState === 'PAUSED' && !state.isSuspended && state.deckEditor) {
            drawDeckEditor(this.ctx, this.canvas, state.deckEditor, rm);
        } else if (state.gameState === 'PAUSED' && !state.isSuspended && state.logArchive) {
            drawLogArchive(this.ctx, this.canvas, state.logArchive);
        } else if (state.gameState === 'PAUSED' && !state.isSuspended && state.pauseMap) {
            this.drawPauseMap(worldManager, state);
        } else if (state.isSuspended || state.gameState === 'PAUSED') {
            this.ctx.fillStyle = '#000000';
            this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
            
            this.ctx.strokeStyle = '#00ff00';
            this.ctx.lineWidth = 6;
            this.ctx.strokeRect(10, 10, this.canvas.width - 20, this.canvas.height - 20);
            
            this.ctx.fillStyle = '#00ff00';
            this.ctx.font = '16px "Press Start 2P", monospace';
            this.ctx.textAlign = 'center';
            this.ctx.fillText("=== SYSTEM DIAGNOSTIC ===", this.canvas.width / 2, 60);

            if (state.gameState === 'PAUSED' && !state.isSuspended && state.respawnLabel) {
                this.ctx.fillStyle = '#00aa77';
                this.ctx.font = '16px "Press Start 2P", monospace';
                this.ctx.fillText(`LOOPBACK: ${state.respawnLabel}`, this.canvas.width / 2, 86);
            }
            
            this.ctx.fillStyle = '#ff0000';
            this.ctx.font = '24px "Press Start 2P", monospace';
            this.ctx.fillText("THREAD SUSPENDED", this.canvas.width / 2, this.canvas.height / 2);

            this.ctx.fillStyle = '#00ff00';
            // (Every line below sets its own 16px font. A leftover 12px assignment sat
            // here drawing nothing — and was the only reason Render.test.js had to leave
            // PAUSED out of the §2.6 floor it pins.)

            const pulse = rm ? true : Math.floor(Date.now() / 500) % 2 === 0;

            // Cache's Save Function — offered from the REAL pause menu (not the Gate
            // Thread-Suspension cutscene) once she's granted it.
            if (state.gameState === 'PAUSED' && !state.isSuspended && state.unlocked && state.unlocked.saveFunction) {
                this.ctx.fillStyle = '#00ff00';
                this.ctx.font = '16px "Press Start 2P", monospace';
                const fileTag = state.activeSlot ? `  (FILE ${state.activeSlot})` : '';
                this.ctx.fillText(`[S] SAVE   [L] LOAD${fileTag}`, this.canvas.width / 2, this.canvas.height / 2 + 36);
            }
            // Save/Load confirmation toast (SAVED / LOADED / NO SAVE).
            if (state.saveFlash) {
                this.ctx.fillStyle = '#00ffcc';
                this.ctx.font = '16px "Press Start 2P", monospace';
                this.ctx.fillText(state.saveFlash, this.canvas.width / 2, this.canvas.height / 2 + 66);
            }
            // BL-043: Interactive Route Map & Map Markers in Pause ([M]).
            if (state.gameState === 'PAUSED' && !state.isSuspended && state.unlocked && (state.unlocked.mapModule || state.unlocked.mapPinsTool)) {
                const pinCount = state.mapPins ? Object.keys(state.mapPins).length : 0;
                const tag = !state.unlocked.mapModule
                    ? 'no map yet'
                    : (state.unlocked.mapPinsTool ? `${pinCount} pinned` : 'view');
                this.ctx.fillStyle = '#ffd24d';
                this.ctx.font = '16px "Press Start 2P", monospace';
                this.ctx.fillText(`[M] ROUTE MAP  (${tag})`, this.canvas.width / 2, this.canvas.height / 2 + 96);
            }
            // 2-Bit's installed BATCH COMPILE Deck Viewer & Editor ([D]).
            if (state.gameState === 'PAUSED' && !state.isSuspended && state.unlocked && state.unlocked.cardDeckUnlocked) {
                this.ctx.fillStyle = '#7ef7b8';
                this.ctx.font = '16px "Press Start 2P", monospace';
                const sum = state.deckSummary ? `  (${state.deckSummary})` : '';
                this.ctx.fillText(`[D] BATCH COMPILE DECK${sum}`, this.canvas.width / 2, this.canvas.height / 2 + 126);
            }
            // BL-029: Collected environmental lore logs archived in Pause ([G]).
            if (state.gameState === 'PAUSED' && !state.isSuspended && state.logArchiveCount && state.logArchiveCount.found > 0) {
                this.ctx.fillStyle = '#9adfff';
                this.ctx.font = '16px "Press Start 2P", monospace';
                this.ctx.fillText(`[G] ARCHIVED LOGS  (${state.logArchiveCount.found}/${state.logArchiveCount.total})`, this.canvas.width / 2, this.canvas.height / 2 + 156);
            }
            // THE INVENTORY (Zelda-style): everything you own, by name, in two columns —
            // UPGRADES left, MODULES right. Convention-standard equipment screen; the
            // pause menu is the diegetic System Diagnostic, so this is its device list.
            if (state.gameState === 'PAUSED' && !state.isSuspended && state.inventory) {
                const inv = state.inventory;
                const colY = 110, lineH = 24;
                this.ctx.font = '16px "Press Start 2P", monospace';
                this.ctx.textAlign = 'left';
                this.ctx.fillStyle = '#00885f';
                this.ctx.fillText('UPGRADES', 36, colY);
                this.ctx.fillStyle = '#00cc88';
                inv.upgrades.forEach((name, i) => this.ctx.fillText(name, 36, colY + (i + 1) * lineH));
                if (!inv.upgrades.length) { this.ctx.fillStyle = '#33554a'; this.ctx.fillText('- none -', 36, colY + lineH); }
                this.ctx.textAlign = 'right';
                this.ctx.fillStyle = '#00885f';
                this.ctx.fillText('MODULES', this.canvas.width - 36, colY);
                this.ctx.fillStyle = '#00cc88';
                inv.modules.forEach((name, i) => this.ctx.fillText(name, this.canvas.width - 36, colY + (i + 1) * lineH));
                if (!inv.modules.length) { this.ctx.fillStyle = '#33554a'; this.ctx.fillText('- none -', this.canvas.width - 36, colY + lineH); }
                this.ctx.textAlign = 'center';
            }

            this.ctx.fillStyle = '#00ff00';
            this.ctx.font = '16px "Press Start 2P", monospace';
            // Only prompt ESC when ESC actually resumes — i.e. genuinely PAUSED. During
            // the Gate cutscene (isSuspended but gameState==='DIALOG') ESC is dead, so
            // the "PRESS [ESC] TO RESUME" prompt would be a lie. (Steady under reduce-motion.)
            if (pulse && state.gameState === 'PAUSED') {
                this.ctx.fillText("PRESS [ESC] TO RESUME", this.canvas.width / 2, this.canvas.height - 60);
            }
            if (state.gameState === 'PAUSED') {
                this.ctx.fillStyle = '#00885f';
                this.ctx.font = '16px "Press Start 2P", monospace';
                this.ctx.fillText("[O] ACCESSIBILITY", this.canvas.width / 2, this.canvas.height - 34);
            }
        }

        // Room-crossing wipe: the 500ms TRANSITION freeze renders as black so a sector
        // swap reads as a deliberate load, not a dropped or duplicated frame.
        if (state.gameState === 'TRANSITION') {
            this.ctx.shadowBlur = 0;
            this.ctx.fillStyle = P.bg;
            this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        }

        // Death: the sim is frozen behind this. Dim the frame and prompt a restart, instead
        // of the old silent teleport-to-hub. (The frame behind the dim is the room you
        // will respawn IN, not where you died: die() has already reset the run and moved
        // you by the time this draws.)
        if (state.gameState === 'DEAD') {
            this.ctx.shadowBlur = 0;
            this.ctx.fillStyle = 'rgba(6, 0, 0, 0.72)';
            this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
            const midX = this.canvas.width / 2, midY = this.canvas.height / 2;
            this.ctx.fillStyle = '#ff0055';
            this.ctx.font = '20px "Press Start 2P", monospace';
            this.ctx.textAlign = 'center';
            this.ctx.fillText('SIGNAL LOST', midX, midY - 22);

            // The last-5 "continue" inputs — a quiet puzzle prompt. It fills in one slot
            // per respawn; spelling CACHE across five deaths summons the archivist.
            const code = ((state.deathCode || '').padEnd(5, '_')).slice(-5).split('').join(' ');
            this.ctx.fillStyle = '#00776a';
            this.ctx.font = '16px "Press Start 2P", monospace';
            this.ctx.fillText(code, midX, midY + 6);

            // The prompt waits out the input grace (GameEngine._continueKeyOk): the screen
            // never asks for a key it would ignore. One appearance, not a strobe.
            const ready = !((state.deathGraceMs || 0) > 0);
            if (ready && (rm || Math.floor(Date.now() / 500) % 2 === 0)) { // steady under reduce-motion
                this.ctx.fillStyle = '#00ffcc';
                this.ctx.font = '16px "Press Start 2P", monospace';
                this.ctx.fillText('PRESS ANY KEY TO CONTINUE', midX, midY + 36);
            }

            // HYDRATIA'S RECEIPT — the death screen's second voice. The Architect gloats
            // in the terminal; she reassures (what persisted) and coaches (cause-keyed
            // hint, escalating with repeat offenses). All >=16px, static (§2.6).
            if (state.deathReceipt) {
                const r = state.deathReceipt;
                this.ctx.font = '16px "Press Start 2P", monospace';
                this.ctx.fillStyle = '#69d0a8';
                this.ctx.fillText(r.line, midX, midY + 72);
                // plain stats, game-convention style — no 'kept'/'retained' framing
                this.ctx.fillStyle = '#3fa080';
                this.ctx.fillText(`${r.walls} WALLS BROKEN   ${r.mods} UPGRADES   ${r.modules} MODULES`, midX, midY + 96);
                this.ctx.fillStyle = '#cf8aa0';
                this.ctx.fillText(r.hint, midX, midY + 124);
            }
        }

        // Boot / title. Before Cache "builds" it (startScreenUnlocked) the boot screen is
        // the bare A-Dark-Room void with a faint prompt — preserving the stark cold open.
        // After, it's her placeholder title treatment, with a one-time walk-on cameo.
        if (state.gameState === 'START' && state.startMenu) {
            this.drawStartScreen(state); // green title + 3-file select menu
            if (state.titleCameoSprite) this.drawTitleCameoSprite(state.titleCameoSprite);
            if (state.hydratia) this.drawHydratia(state.hydratia, rm);
        } else {
            // Bare A-Dark-Room cold open (no save files yet): a faint prompt (kept dim to
            // preserve the stark opening, but legible-sized and steady under reduce-motion).
            if (state.gameState === 'START' && (rm || Math.floor(Date.now() / 600) % 2 === 0)) {
                this.ctx.shadowBlur = 0;
                this.ctx.fillStyle = 'rgba(0, 255, 204, 0.55)';
                this.ctx.font = '16px "Press Start 2P", monospace';
                this.ctx.textAlign = 'center';
                this.ctx.fillText('press any key', this.canvas.width / 2, this.canvas.height - 34);
                this.ctx.fillStyle = 'rgba(0, 255, 204, 0.4)';
                this.ctx.fillText('[O] accessibility', this.canvas.width / 2, this.canvas.height - 14);
            }
            // Hydratia haunts the bare cold open too (she predates your Start Screen).
            if (state.gameState === 'START' && state.hydratia) this.drawHydratia(state.hydratia, rm);
        }

        // Cadenza's DA CAPO Encore — the ring + call/progress banner, over the live room.
        if (state.gameState === 'ENCORE' && state.encore) this.drawEncore(state);

        // BATCH COMPILE — Dual Task-Manager + ASCII Hand card match screen.
        if (state.gameState === 'CARDS' && state.cardMatch) drawCardMatch(this.ctx, this.canvas, state.cardMatch, rm);

        // BL-045: Full-screen Chapter 1 completion & thank-you screen after Port 0 finale.
        if (state.chapter1Complete) this.drawChapter1Complete(state, rm);

        // Accessibility / Options overlay — drawn last, on top of everything.
        if (state.options) this.drawOptions(state);

        if (this._shaking) { this.ctx.restore(); this._shaking = false; } // settle the frame
    }

    // One coil wall: the Kernel's body as segmented deep-red blocks that creep slowly
    // along the edge (held perfectly still under reduce-motion — the menace is the
    // texture, not the strobe). `aperture` carves PORT 0's central port ({5,-5});
    // `released` is the post-finale state — the Kernel has let go of its own tail,
    // and the port stands OPEN: two blunt tail-ends flank a true gap in the ring.
    drawCoilWall(dir, rm, aperture, released) {
        const g = this.gridSize, W = this.canvas.width, H = this.canvas.height;
        const horizontal = (dir === 'up' || dir === 'down');
        const span = horizontal ? W : H;
        const thick = WALL; // match the quarantine wall band, so the coil fully covers it
        const seg = Math.round(g * 1.6), gap = 4, pitch = seg + gap;
        const rawCreep = rm ? 0 : Math.floor((Date.now() / 120) % pitch); // ~8px/s crawl
        // BL-040: Counterclockwise circulation around the entire world perimeter:
        //   bottom ('down') -> +x (right), right ('right') -> -y (up),
        //   top ('up') -> -x (left), left ('left') -> +y (down).
        const creep = (dir === 'down' || dir === 'left') ? rawCreep : (pitch - rawCreep) % pitch;
        this.ctx.save();
        this.ctx.shadowColor = '#ff2d6b';
        this.ctx.shadowBlur = 10;
        // aperture bounds (PORT 0): the central 5 cells stay open in the block run
        const mid = Math.floor(span / 2 / g) * g;
        const apLo = mid - 2 * g, apHi = mid + 3 * g;
        for (let s = -pitch + creep; s < span; s += pitch) {
            const lo = Math.max(0, s), hi = Math.min(span, s + seg);
            if (hi <= lo) continue;
            const segments = aperture
                ? [[lo, Math.min(hi, apLo)], [Math.max(lo, apHi), hi]].filter(([a, b]) => b > a)
                : [[lo, hi]];
            for (const [a, b] of segments) {
                this.ctx.fillStyle = '#8f0f2e';
                if (dir === 'up') this.ctx.fillRect(a, 0, b - a, thick);
                else if (dir === 'down') this.ctx.fillRect(a, H - thick, b - a, thick);
                else if (dir === 'left') this.ctx.fillRect(0, a, thick, b - a);
                else this.ctx.fillRect(W - thick, a, thick, b - a);
                // the belly line — each block reads as a body segment, not a brick
                this.ctx.fillStyle = '#ff2d6b';
                if (horizontal) this.ctx.fillRect(a + 2, dir === 'up' ? thick / 2 - 1 : H - thick / 2 - 1, Math.max(0, b - a - 4), 2);
                else this.ctx.fillRect(dir === 'left' ? thick / 2 - 1 : W - thick / 2 - 1, a + 2, 2, Math.max(0, b - a - 4));
            }
        }
        if (aperture) {
            this.ctx.shadowBlur = 0;
            if (released) {
                // POST-FINALE: the tail is RELEASED. A true gap — void, no seal, no
                // ring — flanked by the coil's two blunt tail-ends. The Ouroboros has
                // let go; Act II is on the other side.
                this.ctx.fillStyle = '#05050f';
                this.ctx.fillRect(apLo, 0, apHi - apLo, thick + 2);
                this.ctx.fillStyle = '#ff2d6b';
                this.ctx.fillRect(apLo - 4, 0, 4, thick);          // west tail-end, blunt cap
                this.ctx.fillRect(apHi, 0, 4, thick);              // east tail-end
                this.ctx.fillStyle = '#ff8a3d';
                this.ctx.font = '16px "Press Start 2P", monospace';
                this.ctx.textAlign = 'center';
                this.ctx.fillText('PORT 0 — OPEN', (apLo + apHi) / 2, thick + 18);
            } else {
                // PORT 0 — the sealed aperture in the coil: a dark port ringed in its
                // own light, named in ≥16px text. The door that matters.
                this.ctx.fillStyle = '#05050f';
                this.ctx.fillRect(apLo, 0, apHi - apLo, thick);
                this.ctx.strokeStyle = '#ff8a3d';
                this.ctx.lineWidth = 2;
                this.ctx.strokeRect(apLo + 1, 1, apHi - apLo - 2, thick);
                this.ctx.fillStyle = '#ff8a3d';
                this.ctx.font = '16px "Press Start 2P", monospace';
                this.ctx.textAlign = 'center';
                this.ctx.fillText('PORT 0', (apLo + apHi) / 2, thick + 18);
            }
        }
        this.ctx.restore();
    }

    // The coil-approach deaf twin: the room dims from the coil side(s) and a ≥16px
    // signal readout counts the world down toward the held breath.
    drawCoilNear(near, _rm) {   // nothing here oscillates, so reduce-motion has nothing to damp
        const W = this.canvas.width, H = this.canvas.height;
        const p = Math.max(0, Math.min(1, near.proximity));
        if (p <= 0) return;
        this.ctx.save();
        this.ctx.shadowBlur = 0;
        for (const dir of near.dirs) {
            const depth = (dir === 'up' || dir === 'down' ? H : W) * 0.45;
            let grad;
            if (dir === 'up') grad = this.ctx.createLinearGradient(0, 0, 0, depth);
            else if (dir === 'down') grad = this.ctx.createLinearGradient(0, H, 0, H - depth);
            else if (dir === 'left') grad = this.ctx.createLinearGradient(0, 0, depth, 0);
            else grad = this.ctx.createLinearGradient(W, 0, W - depth, 0);
            grad.addColorStop(0, `rgba(20, 2, 8, ${0.62 * p})`);
            grad.addColorStop(1, 'rgba(20, 2, 8, 0)');
            this.ctx.fillStyle = grad;
            this.ctx.fillRect(0, 0, W, H);
        }
        // the readout: how much of the world's signal is left
        const bars = 8;
        const lit = Math.max(0, Math.round(bars * (1 - p)));
        const meter = '[' + '#'.repeat(lit) + '-'.repeat(bars - lit) + ']';
        this.ctx.fillStyle = `rgba(255, 138, 160, ${0.55 + 0.45 * p})`;
        this.ctx.font = '16px "Press Start 2P", monospace';
        this.ctx.textAlign = 'center';
        this.ctx.fillText(`SIGNAL ${meter}${p > 0.6 ? '  THE COIL' : ''}`, W / 2, H - 12);
        this.ctx.restore();
    }

    // HUSH's status label — the deaf-legible half of its state machine, ≥16px, drawn
    // near the top of its room. Redundant by text + shape + motion (the sprite itself
    // is jaws-vs-restline, moving-vs-still).
    drawHushLabel(hush, state) {
        const asleep = hush.dormant || (state.unlocked && (state.unlocked.musicLayer || 0) >= 1);
        const W = this.canvas.width;
        this.ctx.save();
        this.ctx.shadowBlur = 0;
        this.ctx.textAlign = 'center';
        this.ctx.font = '16px "Press Start 2P", monospace';
        this.ctx.fillStyle = asleep ? '#8f8a92' : '#ff8aa8';
        this.ctx.fillText(asleep ? HUSH_LABELS.standby : HUSH_LABELS.onDuty, W / 2, 24);
        this.ctx.font = '16px "Press Start 2P", monospace';
        this.ctx.fillStyle = asleep ? '#6a6570' : '#cf8aa0';
        this.ctx.fillText(asleep ? HUSH_LABELS.standbySub : HUSH_LABELS.onDutySub, W / 2, 46);
        this.ctx.restore();
    }

    // Heur's decontamination — Breakout played IN the sealed room, over the live snake.
    // Draws the signature database (bricks — Heur's own wears its name and is unbreakable
    // until last), the scan-ping (a diamond notched with its heading), the far-door goal
    // tint, a read-head warning outline, and a ≥16px clearance/goal banner. The player's
    // BODY is the paddle (drawn by the normal snake pass). Reduce-motion holds glows steady.
    drawHeur(state, _bordersOn) {
        const h = state.heur;
        const g = this.gridSize;
        const W = this.canvas.width, H = this.canvas.height;
        const rm = !!state.reduceMotion;
        this.ctx.save();
        this.ctx.shadowBlur = 0;

        // SEALED DOORS (BUGLOG BL-010 B). Every door but the one you came in by is shut
        // for the fight, and until now nothing showed it: an open gap or a cracked wall
        // that simply bonked. Each gets a barred plate over its span — cross-hatched and
        // heavy-edged (shape, not colour alone, §2.6) — and the word, at 16px.
        for (const d of (h.sealedDoors || [])) {
            const along = d.end - d.start + g;
            const vert = d.dir === 'left' || d.dir === 'right';
            const px0 = d.dir === 'left' ? 0 : d.dir === 'right' ? W - g : d.start;
            const py0 = d.dir === 'up' ? 0 : d.dir === 'down' ? H - g : d.start;
            const pw = vert ? g : along, ph = vert ? along : g;
            this.ctx.fillStyle = '#0a2030';
            this.ctx.fillRect(px0, py0, pw, ph);
            this.ctx.strokeStyle = '#7fd4ff';
            this.ctx.lineWidth = 3;
            this.ctx.strokeRect(px0 + 1.5, py0 + 1.5, pw - 3, ph - 3);
            this.ctx.lineWidth = 2;
            this.ctx.beginPath();
            for (let t = 0; t < along; t += g) { // one X per cell of the span
                const cx0 = vert ? px0 : px0 + t, cy0 = vert ? py0 + t : py0;
                this.ctx.moveTo(cx0 + 3, cy0 + 3); this.ctx.lineTo(cx0 + g - 3, cy0 + g - 3);
                this.ctx.moveTo(cx0 + g - 3, cy0 + 3); this.ctx.lineTo(cx0 + 3, cy0 + g - 3);
            }
            this.ctx.stroke();
            this.ctx.fillStyle = '#7fd4ff';
            this.ctx.font = '16px "Press Start 2P", monospace';
            this.ctx.textAlign = d.dir === 'right' ? 'right' : d.dir === 'left' ? 'left' : 'center';
            const tx = d.dir === 'left' ? g + 6 : d.dir === 'right' ? W - g - 6 : d.start + along / 2;
            const ty = d.dir === 'up' ? g + 18 : d.dir === 'down' ? H - g - 4 : d.start + along / 2 + 8;
            this.ctx.fillText('SEALED', tx, ty);
        }

        // the signature database — blocks are w x h CELLS now (see _heurBuildBricks)
        for (const b of h.bricks) {
            const bw0 = (b.w || 1) * g, bh0 = (b.h || 1) * g;
            const [bx, by, bw, bh] = [b.c * g + 1, b.r * g + 1, bw0 - 2, bh0 - 2];
            if (b.forming) {
                // BEING WRITTEN (the Deletion Protocol): a hollow, dashed footprint that
                // blocks nothing yet — the same "not solid yet" grammar as Port 0's walls.
                this.ctx.strokeStyle = '#7fd4ff';
                this.ctx.lineWidth = 2;
                this.ctx.setLineDash([6, 5]);
                this.ctx.strokeRect(bx + 1, by + 1, bw - 2, bh - 2);
                this.ctx.setLineDash([]);
                continue;
            }
            if (b.heur) {
                // HEUR HIMSELF — brick-SHAPED, so he reads as part of his own database,
                // but a warm amber against the database's cold blue and marked with SEAL
                // PIPS instead of perforation. Shape + colour + a pip count that
                // extinguishes per hit, so the objective survives a colour-blind read
                // (§2.6) and the countdown is visible on the thing itself, not just the
                // ribbon.
                this.ctx.fillStyle = '#ffc46b';
                this.ctx.fillRect(bx, by, bw, bh);
                // (Sized off the BLOCK, not the cell: at 4x4 his initial is a real 16px+
                // glyph and the pips are finger-thick, instead of a 7px smudge.)
                const u = Math.min(bw0, bh0);
                this.ctx.fillStyle = '#3a2400';
                this.ctx.font = 'bold ' + Math.max(7, Math.floor(u * 0.32)) + 'px "Press Start 2P", monospace';
                this.ctx.textAlign = 'center';
                this.ctx.fillText('H', b.c * g + bw0 / 2, b.r * g + bh0 * 0.55);
                const seals = Math.max(0, b.hp || 0);
                const pipW = Math.max(2, Math.floor(u * 0.16));
                const gap = Math.max(1, Math.floor(u * 0.06));
                const span = seals * pipW + Math.max(0, seals - 1) * gap;
                let px = b.c * g + (bw0 - span) / 2;
                const py = b.r * g + bh0 - Math.max(3, Math.floor(u * 0.22));
                for (let s = 0; s < seals; s++) {
                    this.ctx.fillRect(px, py, pipW, Math.max(2, Math.floor(u * 0.12)));
                    px += pipW + gap;
                }
            } else {
                this.ctx.fillStyle = '#7fd4ff';
                this.ctx.fillRect(bx, by, bw, bh);
                // perforated texture (a11y: the same broken-wall cue as a cracked door)
                this.ctx.fillStyle = 'rgba(2, 8, 12, 0.85)';
                for (let x = bx + 3; x < bx + bw - 2; x += 6) this.ctx.fillRect(x, by + 1, 2, bh - 2);
            }
        }

        // the far-door goal seam glows faintly on the far wall (you'll leave there on a win)
        this.ctx.fillStyle = 'rgba(127, 212, 255, 0.10)';
        const band = g;
        if (h.far === 'right') this.ctx.fillRect(W - band, 0, band, H);
        else if (h.far === 'left') this.ctx.fillRect(0, 0, band, H);
        else if (h.far === 'down') this.ctx.fillRect(0, H - band, W, band);
        else this.ctx.fillRect(0, 0, W, band);

        // the scan-ping: a diamond wearing its heading as a notch (discrete steps only)
        const px = h.ping.c * g + g / 2, py = h.ping.r * g + g / 2;
        this.ctx.fillStyle = '#d84cff';
        this.ctx.shadowColor = '#d84cff';
        this.ctx.shadowBlur = rm ? 0 : 10;
        this.ctx.beginPath();
        this.ctx.moveTo(px, py - g * 0.4);
        this.ctx.lineTo(px + g * 0.4, py);
        this.ctx.lineTo(px, py + g * 0.4);
        this.ctx.lineTo(px - g * 0.4, py);
        this.ctx.closePath();
        this.ctx.fill();
        this.ctx.shadowBlur = 0;
        this.ctx.strokeStyle = '#2a002a';
        this.ctx.lineWidth = 2;
        this.ctx.beginPath();
        this.ctx.moveTo(px, py);
        this.ctx.lineTo(px + h.ping.dc * g * 0.4, py + h.ping.dr * g * 0.4);
        this.ctx.stroke();

        // read-head warning: a steady red outline on your head when the ping is closing in
        if (h.warnHead) {
            this.ctx.strokeStyle = '#ff3b3b';
            this.ctx.lineWidth = 3;
            this.ctx.strokeRect(state.headCell.x - 2, state.headCell.y - 2, g + 4, g + 4);
        }

        // (The objective banner + signature count moved to the top ribbon — see
        // #boss-status. In-room stays pure arena: bricks, ping, the read-head warning.)

        this.ctx.restore();
    }

    // Accessibility / Options overlay: Volume / Mute / Reduce Motion. Green-on-black, all text
    // at the 16px a11y minimum, reachable in ANY state. state.options = { index, settings }.
    drawOptions(state) {
        const W = this.canvas.width, H = this.canvas.height, midX = W / 2;
        const o = state.options, s = o.settings;
        this.ctx.save();
        this.ctx.shadowBlur = 0;
        this.ctx.globalAlpha = 1;
        this.ctx.fillStyle = 'rgba(3, 8, 6, 0.93)';
        this.ctx.fillRect(0, 0, W, H);
        this.ctx.strokeStyle = '#00ff88';
        this.ctx.lineWidth = 4;
        this.ctx.strokeRect(12, 12, W - 24, H - 24);

        this.ctx.textAlign = 'center';
        this.ctx.fillStyle = '#00ff88';
        this.ctx.shadowColor = '#00ff88';
        this.ctx.shadowBlur = 10;
        this.ctx.font = '24px "Press Start 2P", monospace';
        this.ctx.fillText('ACCESSIBILITY', midX, H * 0.24);
        this.ctx.shadowBlur = 0;

        const rows = [
            { label: 'VOLUME', value: s.muted ? 'MUTED' : Math.round(s.volume * 100) + '%' },
            { label: 'MUTE', value: s.muted ? 'ON' : 'OFF' },
            { label: 'REDUCE MOTION', value: s.reduceMotion ? 'ON' : 'OFF' },
        ];
        const top = H * 0.40, rowH = Math.max(34, Math.floor(H * 0.09));
        const lx = midX - Math.min(220, W * 0.42), rx = midX + Math.min(220, W * 0.42);
        this.ctx.font = '16px "Press Start 2P", monospace';
        for (let i = 0; i < rows.length; i++) {
            const y = top + i * rowH;
            const sel = i === o.index;
            this.ctx.textAlign = 'left';
            this.ctx.fillStyle = sel ? '#7dffb0' : '#00b36b';
            this.ctx.fillText((sel ? '> ' : '  ') + rows[i].label, lx, y);
            this.ctx.textAlign = 'right';
            this.ctx.fillStyle = sel ? '#00ffcc' : '#008f5c';
            this.ctx.fillText(rows[i].value, rx, y);
        }

        this.ctx.textAlign = 'center';
        this.ctx.font = '16px "Press Start 2P", monospace';
        this.ctx.fillStyle = '#00ffcc';
        this.ctx.fillText('up/down select    left/right adjust', midX, H - H * 0.17);
        this.ctx.fillStyle = '#00885f';
        this.ctx.fillText('[O] or [ESC] close', midX, H - H * 0.10);
        this.ctx.restore();
    }

    // Wilds-found HUD utilities. Both are found modules (see WILDS_MODULES): the GEAR
    // METER (a tachometer — brake/0..3 as pips) bottom-right, and the SECTOR READOUT (the
    // current room's network address) top-left. Only drawn once found, and only in play
    // (not on menus/dialog overlays that own the screen).
    drawFoundHud(state) {
        if (state.gameState !== 'PLAYING' && state.gameState !== 'ENCORE') return;
        const u = state.unlocked || {};
        const W = this.canvas.width, H = this.canvas.height;
        this.ctx.save();
        this.ctx.shadowBlur = 0;

        if (u.coordReadout) {
            // top-left address readout, e.g. "SECTOR 5,-3" — clear of the top-right minimap
            // and top-centre banners; nudged below any citation strip. Drawn on a small
            // dark plate in a soft amber (NOT the wall's cyan) so it stays legible against
            // the cyan wall band + its max-speed glow.
            const txt = `SECTOR ${state.roomX},${state.roomY}`;
            const yy = 26;
            this.ctx.textAlign = 'left';
            this.ctx.font = '16px "Press Start 2P", monospace';
            const w = this.ctx.measureText(txt).width;
            this.ctx.fillStyle = 'rgba(3, 8, 6, 0.75)';
            this.ctx.fillRect(12, yy - 15, w + 8, 20);
            this.ctx.fillStyle = '#ffc234';
            this.ctx.fillText(txt, 16, yy);
        }

        // Resonance Radar's room-entry secret echo: a symmetric inner sonar frame + >=16px
        // readout confirming an unbroken hidden seam is in THIS room without spoiling which
        // wall (buzz within 2 blocks of the perimeter to pinpoint it). Steady under reduceMotion.
        if ((state.secretEchoMs || 0) > 0) {
            const rm = !!state.reduceMotion;
            const eAlpha = rm ? 0.85 : Math.min(1, state.secretEchoMs / 600) * (0.55 + 0.45 * Math.abs(Math.sin(Date.now() / 180)));
            const pad = WALL + 6;
            this.ctx.save();
            this.ctx.strokeStyle = `rgba(0, 224, 208, ${0.75 * eAlpha})`;
            this.ctx.lineWidth = 2;
            this.ctx.setLineDash([8, 6]);
            this.ctx.strokeRect(pad, pad, W - 2 * pad, H - 2 * pad);
            this.ctx.setLineDash([]);
            const echoTxt = 'RESONANCE ECHO — HIDDEN SEAM';
            this.ctx.font = '16px "Press Start 2P", monospace';
            this.ctx.textAlign = 'center';
            const ew = this.ctx.measureText(echoTxt).width;
            const ey = 54;
            this.ctx.fillStyle = `rgba(3, 8, 6, ${0.82 * eAlpha})`;
            this.ctx.fillRect(W / 2 - ew / 2 - 6, ey - 15, ew + 12, 20);
            this.ctx.fillStyle = `rgba(0, 224, 208, ${eAlpha})`;
            this.ctx.fillText(echoTxt, W / 2, ey);
            this.ctx.restore();
        }

        // (The gear gauge moved OFF the canvas into the top ribbon, beside your Data —
        // see index.html #gear-display / Game.refreshGearDisplay. HUD stats live together.)

        // (The carried refugee shows AS a passenger on your tail — like 2-Bit — rather
        // than as a HUD label; see the snake loop's refugeeIndex face.)
        // The bounce ARG's listen window (§2.6 twin of the crack sound): Cache's back-up
        // daemon leans in for a beat after a crumple — letters typed now are HEARD.
        // Drawn only once the secret is PRIMED (you've heard 2-Bit's Cache gossip);
        // before that it read as inexplicable noise on every wall crumple.
        if ((state.argListenMs || 0) > 0 && state.argCuePrimed) {
            this.ctx.textAlign = 'center';
            this.ctx.font = '16px "Press Start 2P", monospace';
            this.ctx.fillStyle = '#00776a';
            this.ctx.fillText('. . . listening . . .', W / 2, H - 12);
        }
        this.ctx.restore();
    }

    // Draw a map-pin glyph (shape index -> shape) centred at (cx,cy) on the minimap.
    _drawPinGlyph(cx, cy, shape, color, target = this.ctx, r = 4) {
        const prev = this.ctx;
        this.ctx = target; // (the route map draws its pins on its own canvas)
        this.ctx.save();
        this.ctx.strokeStyle = color; this.ctx.fillStyle = color;
        this.ctx.lineWidth = 1.5;
        this.ctx.shadowBlur = 0;
        this.ctx.beginPath();
        if (shape === 0) { // diamond
            this.ctx.moveTo(cx, cy - r); this.ctx.lineTo(cx + r, cy); this.ctx.lineTo(cx, cy + r); this.ctx.lineTo(cx - r, cy); this.ctx.closePath(); this.ctx.fill();
        } else if (shape === 1) { // cross
            this.ctx.moveTo(cx - r, cy - r); this.ctx.lineTo(cx + r, cy + r); this.ctx.moveTo(cx + r, cy - r); this.ctx.lineTo(cx - r, cy + r); this.ctx.stroke();
        } else if (shape === 2) { // triangle
            this.ctx.moveTo(cx, cy - r); this.ctx.lineTo(cx + r, cy + r); this.ctx.lineTo(cx - r, cy + r); this.ctx.closePath(); this.ctx.fill();
        } else { // ring
            this.ctx.arc(cx, cy, r, 0, Math.PI * 2); this.ctx.stroke();
        }
        this.ctx.restore();
        this.ctx = prev;
    }

    // Cadenza's DA CAPO Encore overlay: the 8-node ring + a call/progress banner, drawn on
    // top of the live room so you can see your body draping the ring. Deaf-legible — every
    // node carries its NUMBER + a SHAPE state (outline / filled-ringing / cracked-X) + its
    // POSITION, never colour alone; the banner spells the progress and any broken take.
    // Reduce-motion holds all glows steady (nothing strobes).
    drawEncore(state) {
        const g = this.gridSize, W = this.canvas.width;
        const e = state.encore;
        const rm = !!state.reduceMotion;
        const numFont = 'bold ' + Math.max(12, Math.floor(g * 0.6)) + 'px "Press Start 2P", monospace';
        this.ctx.save();
        this.ctx.shadowBlur = 0;
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'middle';

        for (const n of e.nodes) {
            const cx = n.x + g / 2, cy = n.y + g / 2;
            const isNext = n.index === e.nextIndex;
            const deadLocked = n.dead && !e.verse;
            this.ctx.lineWidth = isNext ? 3 : 2;
            if (deadLocked) {
                // the hole in the song — a cracked, silent node
                this.ctx.strokeStyle = '#ff3b3b';
                this.ctx.strokeRect(n.x + 1, n.y + 1, g - 2, g - 2);
                this.ctx.beginPath();
                this.ctx.moveTo(n.x + 4, n.y + 4); this.ctx.lineTo(n.x + g - 4, n.y + g - 4);
                this.ctx.moveTo(n.x + g - 4, n.y + 4); this.ctx.lineTo(n.x + 4, n.y + g - 4);
                this.ctx.stroke();
            } else if (n.sounding) {
                // ringing — filled, with a steady glow (no strobe under reduce-motion)
                this.ctx.fillStyle = '#00ffcc';
                this.ctx.shadowColor = '#00ffcc';
                this.ctx.shadowBlur = rm ? 0 : 12;
                this.ctx.fillRect(n.x + 2, n.y + 2, g - 4, g - 4);
                this.ctx.shadowBlur = 0;
            } else if (n.eaten) {
                // struck but no longer sustained — a dim marker (the chord is slipping)
                this.ctx.strokeStyle = '#0c8f66';
                this.ctx.strokeRect(n.x + 2, n.y + 2, g - 4, g - 4);
            } else {
                // waiting to be sung
                this.ctx.strokeStyle = isNext ? '#ffcc00' : '#00885f';
                this.ctx.strokeRect(n.x + 2, n.y + 2, g - 4, g - 4);
            }
            // the NEXT note gets an outer ring so it reads without colour
            if (isNext && !deadLocked) {
                this.ctx.strokeStyle = '#ffcc00';
                this.ctx.lineWidth = 2;
                this.ctx.strokeRect(n.x - 2, n.y - 2, g + 4, g + 4);
            }
            // the note number (1-based) — legible on every state
            this.ctx.fillStyle = n.sounding ? '#04302a' : (deadLocked ? '#ff8a8a' : '#bff5e6');
            this.ctx.font = numFont;
            this.ctx.fillText(String(n.index + 1), cx, cy);
        }

        // Banner: who's singing + how much of the chord is held + any broken-take message.
        const bh = Math.max(44, Math.floor(g * 2.4));
        this.ctx.fillStyle = 'rgba(3, 8, 6, 0.82)';
        this.ctx.fillRect(0, 0, W, bh);
        this.ctx.fillStyle = '#ff66cc';
        this.ctx.font = '16px "Press Start 2P", monospace';
        this.ctx.fillText('CADENZA — DA CAPO', W / 2, 16);
        if (e.crackFlash > 0 && e.msg) {
            this.ctx.fillStyle = '#ff6b6b';
            this.ctx.fillText(e.msg, W / 2, 34);
        } else {
            this.ctx.fillStyle = '#00ffcc';
            const held = e.nodes.filter(n => n.sounding).length;
            this.ctx.fillText('HOLD THE CHORD   ' + e.nextIndex + ' / ' + e.total + '   [' + held + ' ringing]', W / 2, 34);
        }
        this.ctx.restore();
    }

    // Two little eyes on a cell (packets have faces; the worm's head doesn't).
    drawEyes(x, y, color) {
        const g = this.gridSize;
        const s = Math.max(2, Math.round(g / 7)); // eye size
        const ey = y + g * 0.34;
        this.ctx.shadowBlur = 0;
        this.ctx.fillStyle = color || '#0a0a0a';
        this.ctx.fillRect(x + g * 0.3 - s / 2, ey, s, s);
        this.ctx.fillRect(x + g * 0.7 - s / 2, ey, s, s);
    }

    // Simple 8-bit features per character so NPCs aren't plain squares.
    // ENVIRONMENT GLOW RIDES THE LIVE GEAR (owner direction): the neon breathes with
    // your momentum — gear 0 is a dull, dormant world; gear 3 is full bloom. (Replaces
    // the old permanent switch that flipped on at first max speed and never dimmed.)
    _frameGlow(state) {
        const P = this.pal || PAL8;
        return (Math.max(0, (state && state.gear) || 0) / 3) * P.glow;
    }

    drawNpcFeatures(npc, state) {
        const g = this.gridSize, x = npc.x, y = npc.y;
        this.ctx.shadowBlur = 0;
        if (npc.id === 'gate' || npc.id === 'gate3' || npc.id === 'gatefinal') {
            // BL-042: GATE — flared enforcer shoulder pauldrons, glowing cyan visor bar,
            // and a Firewall authority chevron across his chestplate (+ directional notch).
            this.ctx.fillStyle = '#003c7a';
            this.ctx.fillRect(x, y + 2, 3, Math.round(g * 0.38));
            this.ctx.fillRect(x + g - 3, y + 2, 3, Math.round(g * 0.38));
            this.ctx.fillStyle = '#001d3d';
            this.ctx.fillRect(x + 3, y + Math.floor(g * 0.28), g - 6, Math.max(4, Math.round(g * 0.22)));
            this.ctx.fillStyle = '#8ce8ff';
            this.ctx.fillRect(x + 5, y + Math.floor(g * 0.34), g - 10, 2);
            this.ctx.strokeStyle = '#001d3d';
            this.ctx.lineWidth = 2;
            this.ctx.beginPath();
            this.ctx.moveTo(x + 5, y + g * 0.62);
            this.ctx.lineTo(x + g / 2, y + g * 0.80);
            this.ctx.lineTo(x + g - 5, y + g * 0.62);
            this.ctx.stroke();
            if (npc.notch) {
                this.ctx.fillStyle = '#001d3d';
                const ncx = x + g / 2 + npc.notch.dx * (g / 2 - 3);
                const ncy = y + g / 2 + npc.notch.dy * (g / 2 - 3);
                this.ctx.fillRect(ncx - 2, ncy - 2, 4, 4);
            }
        } else if (npc.id === 'hush') {
            // BL-042: HUSH — bolted acoustic clamp chassis; open damper jaws awake, deadbolted bar asleep.
            const asleep = npc.dormant || (state && state.unlocked && (state.unlocked.musicLayer || 0) >= 1);
            this.ctx.fillStyle = '#2a1218';
            for (const [cx0, cy0] of [[x + 3, y + 3], [x + g - 5, y + 3], [x + 3, y + g - 5], [x + g - 5, y + g - 5]]) {
                this.ctx.fillRect(cx0, cy0, 2, 2);
            }
            if (asleep) {
                this.ctx.fillRect(x + 3, y + g / 2 - 2, g - 6, 4); // locked damper bar
                this.ctx.fillStyle = '#7ef7b8';
                this.ctx.fillRect(x + g / 2 - 2, y + g / 2 - 1, 4, 2); // allowlist standby LED
            } else {
                this.ctx.beginPath(); // upper jaw
                this.ctx.moveTo(x + 4, y + 4); this.ctx.lineTo(x + g - 4, y + 4); this.ctx.lineTo(x + g / 2, y + g / 2 - 1);
                this.ctx.closePath(); this.ctx.fill();
                this.ctx.beginPath(); // lower jaw
                this.ctx.moveTo(x + 4, y + g - 4); this.ctx.lineTo(x + g - 4, y + g - 4); this.ctx.lineTo(x + g / 2, y + g / 2 + 1);
                this.ctx.closePath(); this.ctx.fill();
                if (npc.notch) {
                    const cx = x + g / 2 + npc.notch.dx * (g / 2 - 3);
                    const cy = y + g / 2 + npc.notch.dy * (g / 2 - 3);
                    this.ctx.fillRect(cx - 2, cy - 2, 4, 4);
                }
            }
        } else if (npc.id === 'software') {
            // An INSTALL DISK — a diskette: metal shutter up top, a label below with a
            // line of writing on it. No eyes: it is hardware, not a character.
            this.ctx.fillStyle = '#0c3a12';
            this.ctx.fillRect(x + g * 0.3, y + 3, g * 0.4, g * 0.26);   // the shutter
            this.ctx.fillStyle = '#eaffe2';
            this.ctx.fillRect(x + 5, y + g * 0.55, g - 10, g * 0.3);    // the label
            this.ctx.fillStyle = '#0c3a12';
            this.ctx.fillRect(x + 7, y + g * 0.66, g - 14, 2);          // somebody wrote on it
        } else if (npc.id === 'audiomodule') {
            // BL-035: Studio 07 hardware module — dark fader track + gold slider cap + twin jack pins.
            this.ctx.fillStyle = '#2b081e';
            this.ctx.fillRect(x + g / 2 - 1.5, y + 4, 3, g - 8);
            this.ctx.fillStyle = '#ffe08a';
            this.ctx.fillRect(x + 5, y + g * 0.36, g - 10, 4);
            this.ctx.fillRect(x + 5, y + 3, 2, 2);
            this.ctx.fillRect(x + g - 7, y + 3, 2, 2);
        } else if (npc.id === 'card') {
            // A BATCH COMPILE CARD — notched ROM punch-card with ASCII header + two data bars.
            this.ctx.fillStyle = '#3b2400';
            this.ctx.beginPath(); // clipped top-right corner notch
            this.ctx.moveTo(x + g - 6, y + 2);
            this.ctx.lineTo(x + g - 2, y + 2);
            this.ctx.lineTo(x + g - 2, y + 6);
            this.ctx.closePath();
            this.ctx.fill();
            this.ctx.fillRect(x + 5, y + 6, g - 10, 3);  // ASCII art header strip
            this.ctx.fillRect(x + 5, y + 11, g - 12, 2); // stat bar 1
            this.ctx.fillRect(x + 5, y + 14, g - 10, 2); // stat bar 2
        } else if (npc.id === 'key') {
            // A KEY — bow, shaft, two teeth. The silhouette is the whole message.
            this.ctx.strokeStyle = '#ffd24d';
            this.ctx.lineWidth = 2.5;
            this.ctx.beginPath();
            this.ctx.arc(x + g * 0.3, y + g * 0.42, g * 0.17, 0, Math.PI * 2);
            this.ctx.stroke();
            this.ctx.fillStyle = '#ffd24d';
            this.ctx.fillRect(x + g * 0.45, y + g * 0.42 - 1.5, g * 0.43, 3); // shaft
            this.ctx.fillRect(x + g * 0.62, y + g * 0.42, 3, g * 0.3);        // teeth
            this.ctx.fillRect(x + g * 0.78, y + g * 0.42, 3, g * 0.22);
        } else if (npc.id === 'datacache') {
            // a '+' on the crate: mass in a box
            this.ctx.fillStyle = '#5a3a00';
            this.ctx.fillRect(x + g / 2 - 1, y + 5, 3, g - 10);
            this.ctx.fillRect(x + 5, y + g / 2 - 1, g - 10, 3);
        } else if (npc.id === 'uimodule') {
            // a diagnostic MODULE — a chip with contact pins + a tool glyph keyed to what
            // it grants (tachometer arc / address dots / map pins). NO eyes: it's hardware,
            // not a character.
            this.ctx.fillStyle = '#04302e';
            // chip contact pins along top & bottom
            for (let px = x + 5; px < x + g - 4; px += 4) {
                this.ctx.fillRect(px, y + 3, 2, 2);
                this.ctx.fillRect(px, y + g - 5, 2, 2);
            }
            const cxp = x + g / 2, cyp = y + g / 2;
            if (npc.grant === 'gearMeter' || npc.grant === 'redline') {
                // a tachometer needle in a dial — REDLINE is a gear-gauge part, so it
                // wears the gauge's glyph. (It fell through to the map pin: {2,2}
                // stopped granting 'gearMeter', which left this branch unreachable.)
                this.ctx.strokeStyle = '#04302e'; this.ctx.lineWidth = 2;
                this.ctx.beginPath(); this.ctx.arc(cxp, cyp + 2, g * 0.28, Math.PI, 0); this.ctx.stroke();
                this.ctx.beginPath(); this.ctx.moveTo(cxp, cyp + 2); this.ctx.lineTo(cxp + g * 0.18, cyp - g * 0.14); this.ctx.stroke();
            } else if (npc.grant === 'crumple2' || npc.grant === 'crumple3') {
                // a shock lattice: single zigzag strut for tier II, double reinforced
                // lattice for tier III (§2.6 shape progression).
                this.ctx.strokeStyle = '#04302e'; this.ctx.lineWidth = 2;
                const offsets = npc.grant === 'crumple3' ? [-2.5, 2.5] : [0];
                for (const dy of offsets) {
                    this.ctx.beginPath();
                    this.ctx.moveTo(cxp - g * 0.26, cyp + dy + g * 0.10);
                    this.ctx.lineTo(cxp - g * 0.09, cyp + dy - g * 0.10);
                    this.ctx.lineTo(cxp + g * 0.09, cyp + dy + g * 0.10);
                    this.ctx.lineTo(cxp + g * 0.26, cyp + dy - g * 0.10);
                    this.ctx.stroke();
                }
            } else if (npc.grant === 'coordReadout') {
                // an address ticker: three dots
                for (let i = -1; i <= 1; i++) this.ctx.fillRect(cxp + i * 5 - 1, cyp - 1, 3, 3);
            } else if (npc.grant === 'resonanceRadar') {
                // acoustic radar: emitter dot + two concentric sonar wave arcs
                this.ctx.fillRect(cxp - g * 0.22, cyp - 1.5, 3, 3);
                this.ctx.strokeStyle = '#04302e';
                this.ctx.lineWidth = 1.8;
                this.ctx.beginPath();
                this.ctx.arc(cxp - g * 0.2, cyp, g * 0.18, -Math.PI * 0.35, Math.PI * 0.35);
                this.ctx.stroke();
                this.ctx.beginPath();
                this.ctx.arc(cxp - g * 0.2, cyp, g * 0.34, -Math.PI * 0.35, Math.PI * 0.35);
                this.ctx.stroke();
            } else {
                // map pins: a pin + a dot
                this.ctx.fillRect(cxp - 1, cyp - g * 0.22, 2, g * 0.32);
                this.ctx.beginPath(); this.ctx.arc(cxp, cyp + g * 0.16, 2.5, 0, Math.PI * 2); this.ctx.fill();
            }
        } else if (npc.id === 'lorefrag') {
            // a '?' — a fragment worth reading
            this.ctx.fillStyle = '#123a4d';
            this.ctx.font = 'bold ' + Math.max(10, Math.floor(g * 0.6)) + 'px "Press Start 2P", monospace';
            this.ctx.textAlign = 'center';
            this.ctx.fillText('?', x + g / 2, y + g * 0.72);
        } else if (npc.id === 'mapitem') {
            // a tiny map grid
            this.ctx.fillStyle = '#004a5a';
            this.ctx.fillRect(x + g * 0.42, y + 4, 1.5, g - 8);
            this.ctx.fillRect(x + g * 0.62, y + 4, 1.5, g - 8);
            this.ctx.fillRect(x + 4, y + g * 0.45, g - 8, 1.5);
        } else if (npc.id === 'signpost') {
            // an exclamation on the sign
            this.ctx.fillStyle = '#222222';
            this.ctx.fillRect(x + g / 2 - 1, y + 4, 2, Math.round(g * 0.45));
            this.ctx.fillRect(x + g / 2 - 1, y + Math.round(g * 0.68), 2, 2);
        } else if (npc.id === 'lostverse') {
            // a little musical note — a shard of fanfare, NOT a face
            this.ctx.fillStyle = '#5a3a00';
            const sx = x + g * 0.6;
            this.ctx.fillRect(sx, y + g * 0.22, 2, g * 0.42);                 // stem
            this.ctx.fillRect(sx, y + g * 0.22, g * 0.16, 2);                 // flag
            this.ctx.fillRect(x + g * 0.34, y + g * 0.56, g * 0.24, g * 0.2); // note head
        } else if (npc.id === 'shuntsocket') {
            // Nibble's fault-breaker socket: orange corner brackets + a magenta 'X' slot
            // matching the Glitch's own X silhouette (§2.6 visual lock-and-key).
            this.ctx.strokeStyle = '#ff9e3d';
            this.ctx.lineWidth = 2;
            const b = 3, arm = Math.max(3, Math.floor(g * 0.24));
            for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
                const cx0 = sx > 0 ? x + b : x + g - b;
                const cy0 = sy > 0 ? y + b : y + g - b;
                this.ctx.beginPath();
                this.ctx.moveTo(cx0, cy0 + sy * arm);
                this.ctx.lineTo(cx0, cy0);
                this.ctx.lineTo(cx0 + sx * arm, cy0);
                this.ctx.stroke();
            }
            this.ctx.strokeStyle = '#ff55cc';
            this.ctx.lineWidth = 2;
            this.ctx.beginPath();
            this.ctx.moveTo(x + 6, y + 6); this.ctx.lineTo(x + g - 6, y + g - 6);
            this.ctx.moveTo(x + g - 6, y + 6); this.ctx.lineTo(x + 6, y + g - 6);
            this.ctx.stroke();
        } else if (npc.id === 'commons' || npc.id === 'minegate') {
            // EVOLVING 3x3 BUILDINGS (the intake stations are places, not people — no eyes
            // anywhere: architecture). Both start weathered and visibly transform with your
            // ledger (§2.6: shape + structure + light, never colour alone):
            //   * THE COMMONS repairs its roof, un-boards windows, lights warm panes, and
            //     sets out a second bench as `refugeesFreed` climbs (1..5).
            //   * THE DATA MINE bolts on pulley crossbars, twin exhaust stacks, furnace
            //     slits, and a stepping lift cage as `refugeesMined` climbs (1..5), plus
            //     an amber hopper-full lintel when the stockpile caps out.
            const bx = npc.bx ?? 1, by = npc.by ?? 1;
            const u = (state && state.unlocked) || {};
            const freed = u.refugeesFreed || 0;
            const mined = u.refugeesMined || 0;
            const rm = !!(state && state.reduceMotion);
            this.ctx.fillStyle = '#12251a';
            if (by === 0) {
                // roofline: Commons patches its missing right slab once >=2 residents move in
                if (!(npc.id === 'commons' && bx === 2 && freed < 2)) {
                    this.ctx.fillRect(x + 1, y + g - 7, g - 2, 4);
                }
                if (npc.id === 'commons') {
                    if (freed >= 4) {
                        this.ctx.fillStyle = '#8fb89a'; // restored continuous ridge cap
                        this.ctx.fillRect(x + 1, y + g * 0.35, g - 2, 3);
                    } else if (bx === 0) {
                        this.ctx.fillRect(x + 3, y + g * 0.35, g * 0.5, 3); // sagging ridge
                    }
                    if (freed >= 5 && bx === 2) { // warm hearth chimney
                        this.ctx.fillStyle = '#ffd875';
                        this.ctx.fillRect(x + g * 0.5, y + 2, 4, g * 0.35);
                    }
                } else {
                    // minegate roof: headframe at centre, exhaust stacks on the wings as shifts grow
                    if (bx === 0 && mined < 2) this.ctx.fillRect(x + 3, y + g * 0.35, g * 0.5, 3);
                    if (bx === 0 && mined >= 2) { // Deep Vein west exhaust stack
                        this.ctx.fillStyle = '#231c20';
                        this.ctx.fillRect(x + 5, y + 2, 5, g - 8);
                        this.ctx.fillStyle = '#ff7a33';
                        this.ctx.fillRect(x + 5, y + 2, 5, 2);
                    }
                    if (bx === 2 && mined >= 3) { // Compression-tier east exhaust stack
                        this.ctx.fillStyle = '#231c20';
                        this.ctx.fillRect(x + g - 10, y + 2, 5, g - 8);
                        this.ctx.fillStyle = '#ff7a33';
                        this.ctx.fillRect(x + g - 10, y + 2, 5, 2);
                    }
                    if (bx === 1) {
                        this.ctx.fillStyle = '#12251a';
                        this.ctx.fillRect(x + g / 2 - 2, y + 2, 4, g - 4); // headframe strut
                        if (mined >= 1) { // active pulley crossbar
                            this.ctx.fillRect(x + 3, y + 2, g - 6, 3);
                        }
                    }
                }
            } else if (by === 1) {
                if (bx === 0) { // left wall + window / furnace slits
                    this.ctx.fillRect(x + 2, y, 3, g);
                    if (npc.id === 'commons' && freed >= 1) {
                        this.ctx.fillStyle = '#ffd875'; // lit warm window
                        this.ctx.fillRect(x + 7, y + g * 0.25, 6, 6);
                    } else if (npc.id === 'minegate' && mined >= 2) {
                        this.ctx.fillStyle = '#ff6a2b'; // active furnace slit
                        this.ctx.fillRect(x + 7, y + g * 0.3, 6, 3);
                        if (mined >= 4) this.ctx.fillRect(x + 7, y + g * 0.6, 6, 3);
                    } else {
                        this.ctx.fillRect(x + 8, y + g * 0.3, 5, 4);
                    }
                } else if (bx === 2) { // right wall + boarded/restored window / furnace slits
                    this.ctx.fillRect(x + g - 5, y, 3, g);
                    if (npc.id === 'commons' && freed >= 3) {
                        this.ctx.fillStyle = '#ffd875'; // un-boarded lit window
                        this.ctx.fillRect(x + 6, y + g * 0.25, 6, 6);
                    } else if (npc.id === 'minegate' && mined >= 3) {
                        this.ctx.fillStyle = '#ff6a2b';
                        this.ctx.fillRect(x + 6, y + g * 0.3, 6, 3);
                        if (mined >= 5) this.ctx.fillRect(x + 6, y + g * 0.6, 6, 3);
                    } else {
                        this.ctx.fillRect(x + 4, y + g * 0.3, 6, 2);
                    }
                } else if (npc.id === 'commons' && freed >= 2) {
                    // warm porch lantern over the Commons door
                    this.ctx.fillStyle = '#ffe89e';
                    this.ctx.fillRect(x + g / 2 - 2, y + g - 6, 4, 4);
                } else if (npc.id === 'minegate') {
                    // the lift cable runs down the middle; active mines run an iron cage on it
                    this.ctx.fillRect(x + g / 2 - 1, y, 2, g);
                    if (mined >= 1) {
                        const stepIdx = rm ? 1 : ((state && state.mineBeat) || 0);
                        const cyOff = [2, 6, 11, 6][stepIdx % 4];
                        this.ctx.fillStyle = '#1c1618';
                        this.ctx.fillRect(x + g / 2 - 4, y + cyOff, 8, 6);
                        this.ctx.fillStyle = '#ff7a33';
                        this.ctx.fillRect(x + g / 2 - 2, y + cyOff + 2, 4, 2); // cage ore-lamp
                    }
                }
            } else {
                // ground floor: foundation line; the doorway at bottom-centre
                this.ctx.fillRect(x + 1, y + g - 5, g - 2, 3);
                if (bx === 1) {
                    this.ctx.fillRect(x + g / 2 - 4, y + 3, 8, g - 7); // the dark doorway
                    if (npc.id === 'minegate' && mined >= 1) {
                        const cap = 20 * (mined >= 2 ? 2 : 1);
                        if ((u.mineStockpile || 0) >= cap) { // hopper full indicator lintel
                            this.ctx.fillStyle = '#ffb833';
                            this.ctx.fillRect(x + g / 2 - 5, y + 1, 10, 3);
                        }
                    }
                } else if (bx === 0) {
                    this.ctx.fillRect(x + 3, y, 3, g - 4); // corner post
                    if (npc.id === 'commons') this.ctx.fillRect(x + 8, y + g - 9, g * 0.5, 3); // the bench
                } else {
                    this.ctx.fillRect(x + g - 6, y, 3, g - 4); // corner post
                    if (npc.id === 'commons' && freed >= 4) {
                        this.ctx.fillRect(x + 2, y + g - 9, g * 0.5, 3); // second welcome bench
                    }
                }
            }
        } else if (npc.id === 'hydratia') {
            // BL-042: HYDRATIA — full-cell water droplet + night-shift caretaker headband + specular arc.
            const r = g * 0.38, cy = y + g * 0.58;
            this.ctx.fillStyle = '#7ee8e0';
            this.ctx.beginPath();
            this.ctx.arc(x + g / 2, cy, r, 0, Math.PI * 2);
            this.ctx.fill();
            this.ctx.fillRect(x + g / 2 - g * 0.1, y + g * 0.03, g * 0.2, g * 0.25); // droplet tip
            this.ctx.fillStyle = '#e8ffff'; // caretaker kerchief brim
            this.ctx.fillRect(x + g / 2 - r * 0.72, cy - r * 0.62, r * 1.44, 2.5);
            this.ctx.fillStyle = '#0a3a36'; // shy wide eyes
            this.ctx.fillRect(x + g / 2 - 4.5, cy - 2, 3, 3);
            this.ctx.fillRect(x + g / 2 + 1.5, cy - 2, 3, 3);
        } else if (npc.id === 'quantcy') {
            // BL-042: QUANTCY — corner vault rivets, banker's gold monocle + chain, and combination dial.
            this.ctx.fillStyle = '#3a2c00';
            this.ctx.fillRect(x + 3, y + 3, 2, 2);
            this.ctx.fillRect(x + g - 5, y + 3, 2, 2);
            this.ctx.strokeStyle = '#3a2c00';
            this.ctx.lineWidth = 2;
            this.ctx.beginPath();
            this.ctx.arc(x + g / 2, y + g * 0.64, g * 0.22, 0, Math.PI * 2);
            this.ctx.stroke();
            this.ctx.fillRect(x + g / 2 - 1, y + g * 0.59, 2, g * 0.13); // keyhole
            this.ctx.fillRect(x + g / 2 - 5.5, y + g * 0.25, 3.5, 2);    // left narrow eye
            this.ctx.strokeStyle = '#fff3b0';                            // right-eye monocle!
            this.ctx.lineWidth = 1.5;
            this.ctx.beginPath();
            this.ctx.arc(x + g / 2 + 3.5, y + g * 0.26, 3, 0, Math.PI * 2);
            this.ctx.stroke();
            this.ctx.fillStyle = '#fff3b0';
            this.ctx.fillRect(x + g / 2 + 6, y + g * 0.28, 1.5, g * 0.24); // monocle chain
        } else if (npc.id === 'bite' || npc.id === 'shop') {
            // BL-042: 2-BIT — broker's crooked antenna, chipped top-right corner ("2-Bit"),
            // dark dealer shades with cyan glint (+ green stall awning stripe on 'shop').
            this.ctx.fillStyle = '#050505';
            this.ctx.fillRect(x + g - 5, y + 2, 4, 4); // missing corner bit!
            this.ctx.fillStyle = '#00ff88';
            this.ctx.fillRect(x + 5, y - 3, 2, 5);     // antenna mast
            this.ctx.fillRect(x + 4, y - 4, 4, 2);     // antenna tip
            if (npc.id === 'shop') {
                this.ctx.fillStyle = '#004d26';
                this.ctx.fillRect(x + 1, y + g - 4, g - 2, 3); // counter sill
            }
            this.ctx.fillStyle = '#002a14';
            this.ctx.fillRect(x + 3, y + Math.floor(g * 0.34), g - 6, 5); // dealer visor shades
            this.ctx.fillStyle = '#7ef7b8';
            this.ctx.fillRect(x + 4, y + Math.floor(g * 0.38), 4, 2);
            this.ctx.fillRect(x + g - 8, y + Math.floor(g * 0.38), 4, 2);
        } else if (npc.id === 'denny' || npc.id === 'denny2'
                   || npc.id === 'dennyfinal' || npc.id === 'dennyafter') {
            // BL-042: DENNY — anxious clerk eyebrows, office necktie, and miniature clipboard.
            this.drawEyes(x, y, '#4a2c00');
            this.ctx.fillStyle = '#4a2c00';
            this.ctx.fillRect(x + 4, y + Math.floor(g * 0.22), 4, 1.5);      // worried brow L
            this.ctx.fillRect(x + g - 8, y + Math.floor(g * 0.22), 4, 1.5);  // worried brow R
            this.ctx.fillRect(x + g / 2 - 1, y + Math.floor(g * 0.56), 2, Math.floor(g * 0.28)); // necktie
            this.ctx.fillStyle = '#fff5cc';
            this.ctx.fillRect(x + g - 6, y + Math.floor(g * 0.54), 4, 6);    // clipboard sheet
        } else if (npc.id === 'cadenza') {
            // BL-042: CADENZA — 3-point golden diva tiara / tuning-fork crown + acoustic collar.
            this.ctx.fillStyle = '#ffe08a';
            this.ctx.fillRect(x + 4, y - 2, g - 8, 3);
            this.ctx.fillRect(x + 4, y - 4, 2, 3);
            this.ctx.fillRect(x + g / 2 - 1, y - 5, 2, 4);
            this.ctx.fillRect(x + g - 6, y - 4, 2, 3);
            this.drawEyes(x, y + 1, '#3d0028');
            this.ctx.strokeStyle = '#ffe08a';
            this.ctx.lineWidth = 1.6;
            this.ctx.beginPath();
            this.ctx.arc(x + g / 2, y + g * 0.66, g * 0.20, 0.15 * Math.PI, 0.85 * Math.PI);
            this.ctx.stroke();
        } else if (npc.id === 'nibble') {
            // BL-042: NIBBLE — four gold contact-pin prongs ("4 bits = 1 nibble") + sly jagged grin.
            this.ctx.fillStyle = '#ffd27d';
            for (let p = 0; p < 4; p++) {
                this.ctx.fillRect(x + 3 + p * 4, y - 2, 2, 4);
            }
            this.drawEyes(x, y + 1, '#3d1000');
            this.ctx.strokeStyle = '#3d1000';
            this.ctx.lineWidth = 1.6;
            this.ctx.beginPath();
            this.ctx.moveTo(x + 5, y + g * 0.68);
            this.ctx.lineTo(x + g / 2 - 2, y + g * 0.76);
            this.ctx.lineTo(x + g / 2 + 2, y + g * 0.66);
            this.ctx.lineTo(x + g - 5, y + g * 0.74);
            this.ctx.stroke();
        } else if (npc.id === 'cache' || npc.id === 'cachehome') {
            // BL-042: CACHE — twin side tape-reel buns + round archivist spectacles + file tabs.
            this.ctx.fillStyle = '#8fa4d8';
            this.ctx.fillRect(x - 1, y + Math.floor(g * 0.26), 3, 6);     // left tape reel
            this.ctx.fillRect(x + g - 2, y + Math.floor(g * 0.26), 3, 6); // right tape reel
            this.ctx.strokeStyle = '#1b2848';
            this.ctx.lineWidth = 1.6;
            this.ctx.strokeRect(x + 3.5, y + Math.floor(g * 0.28), 5, 4.5);      // left lens
            this.ctx.strokeRect(x + g - 8.5, y + Math.floor(g * 0.28), 5, 4.5);  // right lens
            this.ctx.fillStyle = '#1b2848';
            this.ctx.fillRect(x + 8.5, y + Math.floor(g * 0.36), g - 17, 1.5);   // glasses bridge
            this.ctx.fillRect(x + 4, y + g - 5, g - 8, 2);                       // ROM folder hem
        } else if (npc.id === 'refugee') {
            // A refugee — a citizen face plus the bindle on their back (they're packed).
            this.drawEyes(x, y, '#0a1a0a');
            this.ctx.fillStyle = '#0a1a0a';
            this.ctx.fillRect(x + g - 7, y + 3, 4, 4);       // the bundle
            this.ctx.fillRect(x + g - 9, y + 6, 2, g * 0.3); // the stick
        } else {
            // Friendly Commons citizens — simple warm face + collar pip.
            this.drawEyes(x, y, '#1c0e33');
            this.ctx.fillStyle = '#1c0e33';
            this.ctx.fillRect(x + g / 2 - 2, y + g - 5, 4, 2);
        }
    }

    // A gentle pink pulse along the wall(s) facing Cadenza's sealed sector — the
    // VISIBLE half of her homing beacon (the audible half is the sonar ping). Amplitude
    // scales with proximity; the rhythm is slow and breath-like, echoing her sustained
    // tone. beacon = { proximity: 0..1, dx: sign toward her X, dy: sign toward her Y }.
    drawCadenzaPulse(beacon, W, H, rm) {
        const p = Math.max(0, Math.min(1, beacon.proximity));
        if (p <= 0) return;
        // Reduce-motion: hold the "breath" steady so the directional wall cue stays visible
        // (redundant coding) without pulsing.
        const breath = rm ? 0.85 : 0.5 + 0.5 * Math.sin(Date.now() / 600);
        const alpha = 0.22 + 0.72 * p * breath;                // a little more intense per playtest
        this.ctx.save();
        this.ctx.strokeStyle = `rgba(255, 102, 204, ${alpha})`;
        this.ctx.shadowColor = '#ff66cc';
        this.ctx.shadowBlur = 12 + 28 * p * breath;
        this.ctx.lineWidth = 8;
        const walls = [];
        if (beacon.dx > 0) walls.push([W - 3, 0, W - 3, H]);   // east
        else if (beacon.dx < 0) walls.push([3, 0, 3, H]);      // west
        if (beacon.dy > 0) walls.push([0, H - 3, W, H - 3]);   // south
        else if (beacon.dy < 0) walls.push([0, 3, W, 3]);      // north
        for (const [x0, y0, x1, y1] of walls) {
            this.ctx.beginPath();
            this.ctx.moveTo(x0, y0);
            this.ctx.lineTo(x1, y1);
            this.ctx.stroke();
        }
        this.ctx.restore();
    }

    // Warm-gold dashed musical-bar shimmer toward Cadenza's Lost Verse ({10,1}) —
    // distinct from Cadenza's solid pink pulse by both colour AND dashed bar texture (§2.6).
    drawVerseGlint(beacon, W, H, rm) {
        const p = Math.max(0, Math.min(1, beacon.proximity));
        if (p <= 0) return;
        const breath = rm ? 0.85 : 0.5 + 0.5 * Math.sin(Date.now() / 480);
        const alpha = 0.24 + 0.66 * p * breath;
        this.ctx.save();
        this.ctx.strokeStyle = `rgba(255, 224, 138, ${alpha})`;
        this.ctx.shadowColor = '#ffe08a';
        this.ctx.shadowBlur = rm ? 0 : 10 + 18 * p * breath;
        this.ctx.lineWidth = 5;
        this.ctx.setLineDash([10, 12]);
        const walls = [];
        if (beacon.dx > 0) walls.push([W - 5, 0, W - 5, H]);
        else if (beacon.dx < 0) walls.push([5, 0, 5, H]);
        if (beacon.dy > 0) walls.push([0, H - 5, W, H - 5]);
        else if (beacon.dy < 0) walls.push([0, 5, W, 5]);
        if (!walls.length) { // inside {10,1} itself: gentle golden bar-frame on all four edges
            walls.push([5, 0, 5, H], [W - 5, 0, W - 5, H], [0, 5, W, 5], [0, H - 5, W, H - 5]);
        }
        for (const [x0, y0, x1, y1] of walls) {
            this.ctx.beginPath();
            this.ctx.moveTo(x0, y0);
            this.ctx.lineTo(x1, y1);
            this.ctx.stroke();
        }
        this.ctx.setLineDash([]);
        this.ctx.restore();
    }

    // Static 1-room-out doorway jamb markers when orthogonally adjacent to Nibble ({11,-4}),
    // Quantcy ({7,-2}), or Cold Storage ({5,-4}) and a passable doorway connects the two:
    //   nibble  = heat-lamp orange awning brackets
    //   quantcy = banker's brass twin stanchions
    //   cache   = archival-ice frost ticks
    drawLandmarkThresholds(worldManager, W, H) {
        const rx = worldManager.currentRoomX, ry = worldManager.currentRoomY;
        const lm = worldManager.landmarks;
        const g = this.gridSize;
        const targets = [
            ['nibble', lm.nibble, '#ff9e3d'],
            ['quantcy', lm.quantcy, '#d8b64a'],
            ['cache', lm.cache, '#cfd8ff'],
        ];
        this.ctx.save();
        this.ctx.shadowBlur = 0;
        for (const [kind, pos, color] of targets) {
            if (!pos || Math.abs(rx - pos.x) + Math.abs(ry - pos.y) !== 1) continue;
            const dir = pos.x > rx ? 'right' : pos.x < rx ? 'left' : pos.y > ry ? 'down' : 'up';
            const wp = worldManager.getWeakPoint(rx, ry, dir);
            if (!wp) continue;
            const horizontal = (dir === 'up' || dir === 'down');
            const lo = wp.start - 6;
            const hi = wp.end + g + 2;
            const edge = dir === 'up' ? WALL + 3
                : dir === 'down' ? H - WALL - 7
                : dir === 'left' ? WALL + 3
                : W - WALL - 7;
            this.ctx.fillStyle = color;
            this.ctx.strokeStyle = color;
            this.ctx.lineWidth = 2;
            for (const c of [lo, hi]) {
                const px = horizontal ? c : edge;
                const py = horizontal ? edge : c;
                if (kind === 'nibble') {
                    // awning corner bracket
                    this.ctx.strokeRect(px, py, 5, 5);
                } else if (kind === 'quantcy') {
                    // twin brass stanchion rivets
                    this.ctx.fillRect(px, py, 3, 3);
                    this.ctx.fillRect(px + (horizontal ? 0 : 4), py + (horizontal ? 4 : 0), 3, 3);
                } else {
                    // three thin frost ticks
                    for (let t = 0; t < 3; t++) {
                        this.ctx.fillRect(
                            px + (horizontal ? t * 2 - 2 : 0),
                            py + (horizontal ? 0 : t * 2 - 2),
                            horizontal ? 1.5 : 5,
                            horizontal ? 5 : 1.5
                        );
                    }
                }
            }
        }
        this.ctx.restore();
    }

    // The two-beat install animation, straight from the pickup cell (the 3x3 corner
    // socket is GONE — see Game.startModuleLoad): the chip LIFTS off its floor cell and
    // condenses (phase 1), then FLIES up to the HUD corner in a little arc (phase 2) —
    // the same "up into your instruments" grammar the gearbox pips reuse. Under
    // reduce-motion each phase holds its endpoint instead of travelling: the chip sits
    // lifted, then sits at the HUD — two discrete states, no slide.
    drawModuleLoad(state) {
        const ml = state.moduleLoad;
        if (!ml) return;
        const g = this.gridSize;
        const rm = !!state.reduceMotion;
        const sx = ml.fromX + g / 2, sy = ml.fromY + g / 2;
        // It flies to where the map lives: off the bottom-left of the board, into the ribbon.
        const topX = 60, topY = this.canvas.height + 10;
        let cx, cy, size;
        if (ml.phase === 1) {
            const p = rm ? 1 : Math.min(1, ml.t / 500);
            cx = sx;
            cy = sy - 12 * p;               // lift off the floor cell
            size = g * (1 - 0.35 * p);      // condense for transit
        } else {
            const p = rm ? 1 : Math.min(1, ml.t / 600);
            cx = sx + (topX - sx) * p;
            cy = (sy - 12) + (topY - (sy - 12)) * p - Math.sin(p * Math.PI) * 30; // arc
            size = g * (0.65 - 0.25 * p);
        }
        this.ctx.shadowColor = '#00ffff';
        this.ctx.shadowBlur = 14;
        this.ctx.fillStyle = '#00ffff';
        this.ctx.fillRect(cx - size / 2, cy - size / 2, size, size);
        this.ctx.shadowBlur = 0;
        this.ctx.strokeStyle = '#004a5a';
        this.ctx.lineWidth = 1;
        this.ctx.strokeRect(cx - size / 2, cy - size / 2, size, size);
    }

    // 2-BIT FITS THE GEARBOX. Two beats over ~1s (see npcs.startGearInstall):
    //   CLAMP — four brackets close on his cell as he locks onto your tail.
    //   FIT   — three gear pips launch one at a time and arc up to the ribbon gauge,
    //           deliberately reusing drawModuleLoad's "flies up into your instruments"
    //           grammar, because that is already what installing a HUD tool looks like.
    //
    // §2.6 / reduce-motion: the beats, their audio, and the pip COUNT are identical either
    // way — under reduce-motion the brackets sit closed and each pip holds at its launch
    // cell instead of sliding, so the information (three gears, arriving one at a time) is
    // carried by discrete state rather than travel. Nothing here is colour-only.
    drawGearInstall(state, rm) {
        const gi = state.gearInstall;
        if (!gi) return;
        const g = this.gridSize;
        const cx = gi.x + g / 2, cy = gi.y + g / 2;
        const PIPS = 3, PIP_MS = 220;
        this.ctx.save();

        if (gi.phase === 1) {
            // CLAMP: brackets closing in on him.
            const p = Math.min(1, gi.t / 400);
            const reach = rm ? g * 0.55 : g * (1.5 - 0.95 * p);
            const arm = Math.max(3, Math.floor(g * 0.3));
            this.ctx.strokeStyle = '#00ffff';
            this.ctx.lineWidth = 2;
            this.ctx.shadowColor = '#00ffff';
            this.ctx.shadowBlur = 8;
            for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
                const bx = cx + sx * reach, by = cy + sy * reach;
                this.ctx.beginPath();
                this.ctx.moveTo(bx, by - sy * arm);
                this.ctx.lineTo(bx, by);
                this.ctx.lineTo(bx - sx * arm, by);
                this.ctx.stroke();
            }
            this.ctx.shadowBlur = 0;
        } else {
            // FIT: pips arcing up to the gauge in the top ribbon.
            const targetX = this.canvas.width - 42, targetY = 30;
            for (let i = 0; i < PIPS; i++) {
                const local = gi.t - i * PIP_MS;
                if (local < 0) continue;              // not launched yet
                const p = Math.min(1, local / PIP_MS);
                if (p >= 1) continue;                 // landed — the ribbon owns it now
                let px, py;
                if (rm) { px = cx; py = cy; }         // no travel: it holds, then arrives
                else {
                    px = cx + (targetX - cx) * p;
                    py = cy + (targetY - cy) * p - Math.sin(p * Math.PI) * 26; // the arc
                }
                const size = Math.max(4, g * 0.34);
                this.ctx.shadowColor = '#00ffff';
                this.ctx.shadowBlur = 12;
                this.ctx.fillStyle = '#00ffff';
                this.ctx.fillRect(px - size / 2, py - size / 2, size, size);
                this.ctx.shadowBlur = 0;
                this.ctx.fillStyle = '#004a5a';
                this.ctx.fillRect(px - size / 2 + 1, py - size / 2 + 1, size - 2, Math.max(1, size / 4));
            }
            // The socket he is drawing them from stays lit, so the source reads.
            this.ctx.strokeStyle = 'rgba(0, 255, 255, 0.5)';
            this.ctx.lineWidth = 2;
            this.ctx.strokeRect(gi.x + 2, gi.y + 2, g - 4, g - 4);
        }

        // A pip rack under his cell counts the gears in — the deaf/colour-blind twin of
        // the beeps, and it persists across both phases so the count is always readable.
        const rackY = gi.y + g + 6;
        const pw = Math.max(3, Math.floor(g * 0.22)), gap = Math.max(2, Math.floor(g * 0.1));
        const span = PIPS * pw + (PIPS - 1) * gap;
        let rx = cx - span / 2;
        for (let i = 0; i < PIPS; i++) {
            this.ctx.fillStyle = i < gi.pips ? '#00ffff' : 'rgba(0, 255, 255, 0.22)';
            this.ctx.fillRect(rx, rackY, pw, Math.max(2, Math.floor(g * 0.16)));
            rx += pw + gap;
        }
        this.ctx.restore();
    }

    // THE ROUTE MAP (Denny's Topology Map) — a small network of the sectors you have
    // visited and the boundaries you have opened, with the room you are in ringed.
    //
    // IT LIVES IN THE RIBBON NOW (owner, BUGLOG BL-015: "moved out of the play area"). It
    // was a translucent box in the top-right corner of the board: over the play field,
    // over whatever happened to be in that corner, and under the pause menu that
    // annotates it. It has its own canvas (#map-canvas, bottom ribbon, left of the
    // terminal) and a DOM label, so there is no sub-16px type on it either. `mapCtx` is
    // null where that element does not exist (the unit-test DOM) and then nothing draws.
    drawMinimap(worldManager, state) {
        // WHERE YOU HAVE BEEN is durable (unlocked.visitedRooms), not "whatever rooms are
        // cached": death and load both wipe the cache, which used to blank this whole
        // panel — and hide every Map Pin — until you had walked back through the world.
        // The cache is unioned in only so a room generated this run is never missing.
        const roomKeys = (worldManager && state.unlocked.mapModule)
            ? [...new Set([...(state.unlocked.visitedRooms || []), ...Object.keys(worldManager.rooms)])] : [];
        const show = roomKeys.length >= 2;
        if (this.mapPanel && this._mapShown !== show) {
            this._mapShown = show;
            this.mapPanel.classList.toggle('hidden', !show);
        }
        const ctx = this.mapCtx;
        if (!show || !ctx) return;

        const visited = new Set(roomKeys);
        const coords = roomKeys.map(k => k.split(',').map(Number));
        // Cache marks her sector on your map at the end of her Hub questline. Fold it into
        // the bounds (even if unvisited) so the marker sits in the right direction.
        const cacheLm = worldManager.landmarks && worldManager.landmarks.cache;
        const showCache = !!cacheLm && state.unlocked && state.unlocked.cacheStage >= 3;
        const boundsCoords = showCache ? [...coords, [cacheLm.x, cacheLm.y]] : [...coords];
        // THE LOCK LEDGER (BUGLOG BL-016): every door that is still locked, wherever it
        // is — visited or not, which is the point: it tells you where a key is worth
        // carrying. Hidden (Scanner) doors are never locked doors, so they never appear.
        const keyRe = /^(-?\d+,-?\d+)-(-?\d+,-?\d+)$/;
        const locks = [];
        const closedDoors = [];
        if (state.unlocked.lockMap && worldManager.stillLocked) {
            for (const wallKey of worldManager.stillLocked()) {
                const m = wallKey.match(keyRe);
                if (!m) continue;
                const a = m[1].split(',').map(Number), b = m[2].split(',').map(Number);
                locks.push([a, b]);
                boundsCoords.push(a, b);
            }
            if (worldManager.unopenedVisibleDoors) {
                for (const wallKey of worldManager.unopenedVisibleDoors(roomKeys)) {
                    const m = wallKey.match(keyRe);
                    if (!m) continue;
                    const a = m[1].split(',').map(Number), b = m[2].split(',').map(Number);
                    closedDoors.push([a, b]);
                    boundsCoords.push(a, b);
                }
            }
        }
        // RESONANCE RADAR ({10,5}): plots remaining uncollected Refugees, Install Disks,
        // and Keys across the Wilds so late-Act cleanup has crisp spatial leads.
        const radarTargets = [];
        if (state.unlocked && state.unlocked.resonanceRadar) {
            const u = state.unlocked;
            const up = state.upgrades || {};
            const delivered = new Set(u.refugeesDelivered || []);
            for (const rKey of REFUGEE_ROOMS) {
                if (delivered.has(rKey) || state.carriedRefugee === rKey) continue;
                const [rx, ry] = rKey.split(',').map(Number);
                radarTargets.push({ x: rx, y: ry, kind: 'refugee' });
                boundsCoords.push([rx, ry]);
            }
            const foundSoft = new Set(u.softwareFound || []);
            const softInstalled = (id) => {
                if (id === 'redline') return !!u.redline;
                if (id === 'lockMap') return !!u.lockMap;
                if (id === 'crumple') return (up.crumpleLevel || 0) > 0;
                return !!up[id];
            };
            for (const [id, def] of Object.entries(SOFTWARE)) {
                if (foundSoft.has(id) || softInstalled(id)) continue;
                const [sx, sy] = def.room.split(',').map(Number);
                radarTargets.push({ x: sx, y: sy, kind: 'software' });
                boundsCoords.push([sx, sy]);
            }
            const foundCad = new Set(u.cadenzaModulesFound || []);
            for (const [id, def] of Object.entries(CADENZA_MODULES)) {
                if (foundCad.has(id)) continue;
                const [cxm, cym] = def.room.split(',').map(Number);
                radarTargets.push({ x: cxm, y: cym, kind: 'audiomodule' });
                boundsCoords.push([cxm, cym]);
            }
            const foundKeys = new Set(u.keysFound || []);
            for (const kKey of KEY_ROOMS) {
                if (foundKeys.has(kKey)) continue;
                const [kx, ky] = kKey.split(',').map(Number);
                radarTargets.push({ x: kx, y: ky, kind: 'key' });
                boundsCoords.push([kx, ky]);
            }
        }
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        for (const [x, y] of boundsCoords) {
            minX = Math.min(minX, x); maxX = Math.max(maxX, x);
            minY = Math.min(minY, y); maxY = Math.max(maxY, y);
        }
        const cols = maxX - minX + 1, rows = maxY - minY + 1;
        const W = this.mapCanvas ? this.mapCanvas.width : 100, H = this.mapCanvas ? this.mapCanvas.height : 100;
        const pad = 5;
        // One cell per sector, as big as the panel allows (the whole 12 x 11 interior
        // still fits at 7px), centred in it.
        const cell = Math.max(4, Math.min(14, Math.floor(Math.min((W - pad * 2) / cols, (H - pad * 2) / rows))));
        const dot = cell >= 8 ? 4 : 3;
        const ox = Math.floor((W - cols * cell) / 2), oy = Math.floor((H - rows * cell) / 2);
        const gx = (x) => ox + (x - minX) * cell + cell / 2;
        const gy = (y) => oy + (y - minY) * cell + cell / 2;

        ctx.save();
        ctx.shadowBlur = 0;
        ctx.clearRect(0, 0, W, H);
        ctx.fillStyle = '#00140f';
        ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = '#00ffcc';
        ctx.lineWidth = 1;
        ctx.strokeRect(0.5, 0.5, W - 1, H - 1);

        // Edges: smashed-open boundaries between two VISITED rooms (so Gate's
        // pre-visit breach into an un-entered sector doesn't draw off the box).
        // Regex-match the key so negative room coordinates parse correctly.
        ctx.strokeStyle = '#00ff88';
        ctx.lineWidth = 2;
        for (const wallKey of worldManager.brokenWalls) {
            const m = wallKey.match(keyRe);
            if (!m || !visited.has(m[1]) || !visited.has(m[2])) continue;
            const [ax, ay] = m[1].split(',').map(Number);
            const [bx, by] = m[2].split(',').map(Number);
            ctx.beginPath();
            ctx.moveTo(gx(ax), gy(ay));
            ctx.lineTo(gx(bx), gy(by));
            ctx.stroke();
        }

        // Nodes: visited rooms. Safe Zones (Localhost) are a bigger GOLD node so they
        // stand out from the teal Wilds rooms.
        for (const [x, y] of coords) {
            const safe = (x === 5 && y === 0); // Localhost
            ctx.fillStyle = safe ? '#ffcc00' : '#00aa88';
            const d = safe ? dot + 2 : dot;
            ctx.fillRect(Math.round(gx(x) - d / 2), Math.round(gy(y) - d / 2), d, d);
        }

        // BL-032: Unopened ram-able visible doors on visited sectors (perpendicular amber bulkhead bar).
        for (const [a, b] of closedDoors) {
            const lx = (gx(a[0]) + gx(b[0])) / 2, ly = (gy(a[1]) + gy(b[1])) / 2;
            const horizBoundary = a[1] !== b[1]; // rooms stacked N/S -> boundary bar runs E/W
            ctx.strokeStyle = '#ff7744';
            ctx.lineWidth = 2;
            ctx.beginPath();
            if (horizBoundary) {
                ctx.moveTo(lx - 3, ly);
                ctx.lineTo(lx + 3, ly);
            } else {
                ctx.moveTo(lx, ly - 3);
                ctx.lineTo(lx, ly + 3);
            }
            ctx.stroke();
        }

        // Locked doors: a hollow gold square ON the boundary it locks, between the two
        // sectors (a different shape from every node, pin and ring on this panel).
        for (const [a, b] of locks) {
            const lx = (gx(a[0]) + gx(b[0])) / 2, ly = (gy(a[1]) + gy(b[1])) / 2;
            ctx.strokeStyle = '#ffd24d';
            ctx.lineWidth = 1;
            ctx.fillStyle = '#00140f';
            ctx.fillRect(Math.round(lx) - 2, Math.round(ly) - 2, 5, 5);
            ctx.strokeRect(Math.round(lx) - 1.5, Math.round(ly) - 1.5, 4, 4);
        }

        // Map-Pins annotations — the player's own marks on visited rooms (Map-Pins tool).
        // Only pinned rooms that are on the map (visited/in-bounds) are drawn.
        if (state.mapPins) {
            for (const key of Object.keys(state.mapPins)) {
                if (!visited.has(key)) continue;
                const [pxr, pyr] = key.split(',').map(Number);
                this._drawPinGlyph(gx(pxr), gy(pyr), state.mapPins[key], '#ffd24d', ctx, Math.max(2.5, cell / 2 - 0.5));
            }
        }

        // Resonance Radar pips — three distinct shapes + hues (§2.6: never colour-only):
        //   refugee  = lavender '+' cross
        //   software = disk-green hollow sonar circle
        //   key      = gold upward triangle
        if (radarTargets.length) {
            const pulseR = state.reduceMotion ? 0.9 : 0.55 + 0.45 * Math.abs(Math.sin(Date.now() / 450));
            const pr = Math.max(2.2, cell * 0.34);
            for (const t of radarTargets) {
                const tx = gx(t.x), ty = gy(t.y);
                ctx.save();
                ctx.lineWidth = 1.4;
                if (t.kind === 'refugee') {
                    ctx.strokeStyle = `rgba(213, 155, 255, ${0.55 + 0.45 * pulseR})`;
                    ctx.beginPath();
                    ctx.moveTo(tx - pr, ty); ctx.lineTo(tx + pr, ty);
                    ctx.moveTo(tx, ty - pr); ctx.lineTo(tx, ty + pr);
                    ctx.stroke();
                } else if (t.kind === 'software') {
                    ctx.strokeStyle = `rgba(141, 255, 122, ${0.55 + 0.45 * pulseR})`;
                    ctx.beginPath();
                    ctx.arc(tx, ty, pr, 0, Math.PI * 2);
                    ctx.stroke();
                } else if (t.kind === 'audiomodule') {
                    ctx.strokeStyle = `rgba(255, 102, 204, ${0.55 + 0.45 * pulseR})`;
                    ctx.strokeRect(tx - pr, ty - pr, pr * 2, pr * 2);
                } else {
                    ctx.fillStyle = `rgba(255, 210, 77, ${0.55 + 0.45 * pulseR})`;
                    ctx.beginPath();
                    ctx.moveTo(tx, ty - pr);
                    ctx.lineTo(tx + pr, ty + pr);
                    ctx.lineTo(tx - pr, ty + pr);
                    ctx.closePath();
                    ctx.fill();
                }
                ctx.restore();
            }
        }

        // Cache's marked sector — a blinking archival-blue diamond, even if you haven't
        // been there yet. "You have a place for her in your notes." (A shape, not the old
        // 6px 'C': nothing on this panel is type any more.)
        if (showCache) {
            const mx = gx(cacheLm.x), my = gy(cacheLm.y);
            const blink = state.reduceMotion ? 0.85 : 0.5 + 0.5 * Math.abs(Math.sin(Date.now() / 400));
            const r = Math.max(3, cell / 2);
            ctx.strokeStyle = `rgba(207, 216, 255, ${0.45 + 0.55 * blink})`;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(mx, my - r); ctx.lineTo(mx + r, my); ctx.lineTo(mx, my + r); ctx.lineTo(mx - r, my);
            ctx.closePath();
            ctx.stroke();
        }

        // The current room gets a white ring on top, so you can always find yourself.
        const px = gx(worldManager.currentRoomX), py = gy(worldManager.currentRoomY);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        const ring = Math.min(dot + 6, cell + 2); // encircles the gold node; never swallows a neighbour
        ctx.strokeRect(Math.round(px - ring / 2) + 0.5, Math.round(py - ring / 2) + 0.5, ring - 1, ring - 1);
        ctx.restore();
    }

    // BL-043: Interactive full-canvas Route Map & Map-Pin Placer inside the Pause Menu ([ESC] -> [M]).
    drawPauseMap(worldManager, state) {
        const ctx = this.ctx;
        const W = this.canvas.width, H = this.canvas.height;
        const u = (state && state.unlocked) || {};
        const pm = state.pauseMap || { cursor: { x: state.roomX || 0, y: state.roomY || 0 }, msg: '' };
        const cur = pm.cursor || { x: 0, y: 0 };
        const b = (worldManager && worldManager.bounds) || { minX: 0, maxX: 11, minY: -5, maxY: 5 };
        const cols = b.maxX - b.minX + 1;
        const rows = b.maxY - b.minY + 1;

        const roomKeys = worldManager
            ? [...new Set([...(u.visitedRooms || []), ...Object.keys(worldManager.rooms || {})])]
            : [...(u.visitedRooms || [])];
        const visited = new Set(roomKeys);

        ctx.save();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#030a08';
        ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = '#00ffcc';
        ctx.lineWidth = 4;
        ctx.strokeRect(10, 10, W - 20, H - 20);

        ctx.textAlign = 'center';
        ctx.font = '18px "Press Start 2P", monospace';
        ctx.fillStyle = '#00ffcc';
        ctx.fillText('=== TOPOLOGY ROUTE MAP ===', W / 2, 42);

        const mapAreaW = Math.max(160, Math.floor(W * 0.56));
        const mapAreaH = Math.max(160, H - 118);
        const cell = Math.max(12, Math.min(36, Math.floor(Math.min(mapAreaW / cols, mapAreaH / rows))));
        const ox = 28 + Math.max(0, Math.floor((mapAreaW - cols * cell) / 2));
        const oy = 60 + Math.max(0, Math.floor((mapAreaH - rows * cell) / 2));
        const gx = (x) => ox + (x - b.minX) * cell + cell / 2;
        const gy = (y) => oy + (y - b.minY) * cell + cell / 2;

        // Grid backdrop + outer Kernel coil frame
        ctx.fillStyle = '#00140f';
        ctx.fillRect(ox - 6, oy - 6, cols * cell + 12, rows * cell + 12);
        ctx.strokeStyle = '#8f0f2e';
        ctx.lineWidth = 3;
        ctx.strokeRect(ox - 6, oy - 6, cols * cell + 12, rows * cell + 12);

        // Faint uncharted grid cells
        ctx.strokeStyle = 'rgba(0, 255, 204, 0.10)';
        ctx.lineWidth = 1;
        for (let r = b.minY; r <= b.maxY; r++) {
            for (let c = b.minX; c <= b.maxX; c++) {
                ctx.strokeRect(Math.round(gx(c) - cell / 2) + 2, Math.round(gy(r) - cell / 2) + 2, cell - 4, cell - 4);
            }
        }

        // Open breached corridors between visited sectors
        const keyRe = /^(-?\d+,-?\d+)-(-?\d+,-?\d+)$/;
        if (worldManager && worldManager.brokenWalls) {
            ctx.strokeStyle = '#00ff88';
            ctx.lineWidth = Math.max(2, Math.floor(cell * 0.14));
            for (const wallKey of worldManager.brokenWalls) {
                const m = wallKey.match(keyRe);
                if (!m || !visited.has(m[1]) || !visited.has(m[2])) continue;
                const [ax, ay] = m[1].split(',').map(Number);
                const [bx, by] = m[2].split(',').map(Number);
                ctx.beginPath();
                ctx.moveTo(gx(ax), gy(ay));
                ctx.lineTo(gx(bx), gy(by));
                ctx.stroke();
            }
        }

        // Visited sector nodes
        const nodeSz = Math.max(6, Math.floor(cell * 0.42));
        for (const rKey of visited) {
            const [vx, vy] = rKey.split(',').map(Number);
            if (!Number.isFinite(vx) || !Number.isFinite(vy)) continue;
            const safe = vx === 5 && vy === 0;
            ctx.fillStyle = safe ? '#ffcc00' : '#00aa88';
            const d = safe ? nodeSz + 4 : nodeSz;
            ctx.fillRect(Math.round(gx(vx) - d / 2), Math.round(gy(vy) - d / 2), d, d);
        }

        // Lock Ledger: unopened visible doors + keyed vaults + harmonic lock
        if (u.lockMap && worldManager) {
            if (worldManager.unopenedVisibleDoors) {
                ctx.strokeStyle = '#ff7744';
                ctx.lineWidth = 3;
                for (const wallKey of worldManager.unopenedVisibleDoors(roomKeys)) {
                    const m = wallKey.match(keyRe);
                    if (!m) continue;
                    const a = m[1].split(',').map(Number), bb = m[2].split(',').map(Number);
                    const lx = (gx(a[0]) + gx(bb[0])) / 2, ly = (gy(a[1]) + gy(bb[1])) / 2;
                    const horiz = a[1] !== bb[1];
                    ctx.beginPath();
                    if (horiz) { ctx.moveTo(lx - 5, ly); ctx.lineTo(lx + 5, ly); }
                    else { ctx.moveTo(lx, ly - 5); ctx.lineTo(lx, ly + 5); }
                    ctx.stroke();
                }
            }
            if (worldManager.stillLocked) {
                for (const wallKey of worldManager.stillLocked()) {
                    const m = wallKey.match(keyRe);
                    if (!m) continue;
                    const a = m[1].split(',').map(Number), bb = m[2].split(',').map(Number);
                    const lx = (gx(a[0]) + gx(bb[0])) / 2, ly = (gy(a[1]) + gy(bb[1])) / 2;
                    ctx.fillStyle = '#00140f';
                    ctx.fillRect(Math.round(lx) - 4, Math.round(ly) - 4, 8, 8);
                    ctx.strokeStyle = '#ffd24d';
                    ctx.lineWidth = 2;
                    ctx.strokeRect(Math.round(lx) - 4, Math.round(ly) - 4, 8, 8);
                }
            }
        }

        // Cache landmark diamond (when cacheStage >= 3)
        const cacheLm = worldManager && worldManager.landmarks && worldManager.landmarks.cache;
        if (cacheLm && u.cacheStage >= 3) {
            const mx = gx(cacheLm.x), my = gy(cacheLm.y), r = Math.max(5, Math.floor(cell * 0.36));
            ctx.strokeStyle = '#cfd8ff';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(mx, my - r); ctx.lineTo(mx + r, my); ctx.lineTo(mx, my + r); ctx.lineTo(mx - r, my);
            ctx.closePath();
            ctx.stroke();
        }

        // Resonance Radar pips
        if (u.resonanceRadar) {
            const up = state.upgrades || {};
            const pr = Math.max(4, Math.floor(cell * 0.24));
            const delivered = new Set(u.refugeesDelivered || []);
            for (const rKey of REFUGEE_ROOMS) {
                if (delivered.has(rKey) || state.carriedRefugee === rKey) continue;
                const [rx, ry] = rKey.split(',').map(Number);
                const tx = gx(rx), ty = gy(ry);
                ctx.strokeStyle = '#d59bff'; ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(tx - pr, ty); ctx.lineTo(tx + pr, ty);
                ctx.moveTo(tx, ty - pr); ctx.lineTo(tx, ty + pr);
                ctx.stroke();
            }
            const foundSoft = new Set(u.softwareFound || []);
            const softInst = (id) => id === 'redline' ? !!u.redline : id === 'lockMap' ? !!u.lockMap : id === 'crumple' ? (up.crumpleLevel || 0) > 0 : !!up[id];
            for (const [id, def] of Object.entries(SOFTWARE)) {
                if (foundSoft.has(id) || softInst(id)) continue;
                const [sx, sy] = def.room.split(',').map(Number);
                ctx.strokeStyle = '#8dff7a'; ctx.lineWidth = 2;
                ctx.beginPath(); ctx.arc(gx(sx), gy(sy), pr, 0, Math.PI * 2); ctx.stroke();
            }
            const foundCad = new Set(u.cadenzaModulesFound || []);
            for (const [id, def] of Object.entries(CADENZA_MODULES)) {
                if (foundCad.has(id)) continue;
                const [cxm, cym] = def.room.split(',').map(Number);
                ctx.strokeStyle = '#ff66cc'; ctx.lineWidth = 2;
                ctx.strokeRect(gx(cxm) - pr, gy(cym) - pr, pr * 2, pr * 2);
            }
            const foundKeys = new Set(u.keysFound || []);
            for (const kKey of KEY_ROOMS) {
                if (foundKeys.has(kKey)) continue;
                const [kx, ky] = kKey.split(',').map(Number);
                const tx = gx(kx), ty = gy(ky);
                ctx.fillStyle = '#ffd24d';
                ctx.beginPath();
                ctx.moveTo(tx, ty - pr); ctx.lineTo(tx + pr, ty + pr); ctx.lineTo(tx - pr, ty + pr);
                ctx.closePath(); ctx.fill();
            }
        }

        // Player's placed Map Pins
        if (state.mapPins) {
            for (const key of Object.keys(state.mapPins)) {
                if (!visited.has(key)) continue;
                const [pxr, pyr] = key.split(',').map(Number);
                this._drawPinGlyph(gx(pxr), gy(pyr), state.mapPins[key], '#ffd24d', ctx, Math.max(4, Math.floor(cell * 0.34)));
            }
        }

        // Current Player Sector ring (white)
        const curRx = worldManager ? worldManager.currentRoomX : (state.roomX || 0);
        const curRy = worldManager ? worldManager.currentRoomY : (state.roomY || 0);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        const youBox = Math.max(10, cell - 6);
        ctx.strokeRect(Math.round(gx(curRx) - youBox / 2), Math.round(gy(curRy) - youBox / 2), youBox, youBox);

        // Selected Map Cursor reticle (bright gold brackets)
        const cxp = gx(cur.x), cyp = gy(cur.y);
        ctx.strokeStyle = '#ffd24d';
        ctx.lineWidth = 2.5;
        const cBox = Math.max(12, cell - 2);
        ctx.strokeRect(Math.round(cxp - cBox / 2), Math.round(cyp - cBox / 2), cBox, cBox);

        // Right-hand Inspector & Legend panel (>=16px font strictly enforced)
        if (W >= 720) {
            const sideX = ox + cols * cell + 28;
            let sy = oy + 14;
            const cKey = `${cur.x},${cur.y}`;
            const isVis = visited.has(cKey);
            const pinVal = state.mapPins ? state.mapPins[cKey] : undefined;

            ctx.textAlign = 'left';
            ctx.font = '16px "Press Start 2P", monospace';
            ctx.fillStyle = '#ffd24d';
            ctx.fillText(`SECTOR [${cur.x},${cur.y}]`, sideX, sy);
            sy += 26;
            ctx.fillStyle = isVis ? '#7ef7b8' : '#55776b';
            ctx.fillText(isVis ? 'STATUS: CHARTED' : 'STATUS: UNCHARTED', sideX, sy);
            sy += 26;

            const knownLabels = {
                '0,0': 'QUARANTINE HUB',
                '5,0': 'LOCALHOST (SAFE)',
                '8,3': 'SOUND TEST 07',
                '5,-4': 'COLD STORAGE',
                '7,-2': "QUANTCY'S TRUST",
                '11,-4': "NIBBLE'S BOUTIQUE",
                '9,4': 'HUSH CORRIDOR',
                '5,-5': 'PORT 0',
            };
            if ((isVis || (cKey === '5,-4' && u.cacheStage >= 3)) && knownLabels[cKey]) {
                ctx.fillStyle = '#00ffcc';
                ctx.fillText(knownLabels[cKey], sideX, sy);
                sy += 26;
            }

            ctx.fillStyle = '#ffd24d';
            const pinLabel = !u.mapPinsTool
                ? 'PINS: NOT FOUND'
                : (pinVal === undefined ? 'MARKER: NONE' : `MARKER: SHAPE ${pinVal + 1}/${Math.max(1, u.pinShapes || 1)}`);
            ctx.fillText(pinLabel, sideX, sy);
            sy += 36;

            ctx.fillStyle = '#00885f';
            ctx.fillText('LEGEND:', sideX, sy); sy += 24;
            ctx.fillStyle = '#ffffff';
            ctx.fillText('[] YOU   Gold: LOCALHOST', sideX, sy); sy += 24;
            if (u.lockMap) {
                ctx.fillStyle = '#ff7744';
                ctx.fillText('-  CLOSED DOOR / VAULT', sideX, sy); sy += 24;
            }
            if (u.resonanceRadar) {
                ctx.fillStyle = '#d59bff';
                ctx.fillText('+ LIFE  o TECH  ^ KEY', sideX, sy); sy += 24;
            }
            if (pm.msg) {
                sy += 12;
                ctx.fillStyle = '#00ffcc';
                ctx.fillText(pm.msg.slice(0, 26), sideX, Math.min(H - 54, sy));
            }
        }

        ctx.textAlign = 'center';
        ctx.font = '16px "Press Start 2P", monospace';
        ctx.fillStyle = '#00ff88';
        const hint = u.mapPinsTool
            ? '[ARROWS] CURSOR  [SPACE] MARK  [X] CLEAR  [M/ESC] BACK'
            : '[ARROWS] INSPECT SECTORS  [C] CENTER  [M / ESC] BACK';
        ctx.fillText(hint, W / 2, H - 20);
        ctx.restore();
    }

    // BL-045: Full-screen Chapter 1 victory & thank-you card after beating the Port 0 finale.
    drawChapter1Complete(state, rm) {
        const ctx = this.ctx;
        const W = this.canvas.width, H = this.canvas.height, midX = W / 2;
        const c = state.chapter1Complete || {};
        ctx.save();
        ctx.shadowBlur = 0;
        ctx.globalAlpha = 1;
        ctx.fillStyle = 'rgba(5, 5, 18, 0.96)';
        ctx.fillRect(0, 0, W, H);

        ctx.strokeStyle = '#ff2d6b';
        ctx.lineWidth = 4;
        ctx.strokeRect(12, 12, W - 24, H - 24);
        ctx.strokeStyle = '#2ef2c8';
        ctx.lineWidth = 2;
        ctx.strokeRect(20, 20, W - 40, H - 40);

        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffd24d';
        ctx.shadowColor = '#ffd24d';
        ctx.shadowBlur = rm ? 0 : 12;
        ctx.font = '24px "Press Start 2P", monospace';
        ctx.fillText('CHAPTER 1 COMPLETE', midX, Math.round(H * 0.17));
        ctx.shadowBlur = 0;

        ctx.fillStyle = '#2ef2c8';
        ctx.font = '16px "Press Start 2P", monospace';
        ctx.fillText('PORT 0 UNLATCHED  ·  16-BIT ERA ONLINE', midX, Math.round(H * 0.26));

        ctx.fillStyle = '#e8f4ff';
        ctx.fillText('Thank you for playing Chapter 1 of Ouroboros!', midX, Math.round(H * 0.40));
        ctx.fillStyle = '#b9d6ee';
        ctx.fillText('The Firewall has fallen, Cadenza\'s second channel', midX, Math.round(H * 0.49));
        ctx.fillText('is singing, and the sleeper around the world', midX, Math.round(H * 0.56));
        ctx.fillText('has finally let go of its own tail.', midX, Math.round(H * 0.63));

        ctx.fillStyle = '#7ef7b8';
        ctx.fillText(
            `${c.walls || 0} WALLS BREACHED  ·  ${c.upgrades || 0} MODS  ·  ${c.logs || 0}/${c.totalLogs || 10} LOGS`,
            midX,
            Math.round(H * 0.76)
        );
        ctx.fillStyle = '#ffd24d';
        ctx.fillText(
            `COMMONS: ${c.freed || 0} SETTLED   ·   DATA MINES: ${c.mined || 0} ASSIGNED`,
            midX,
            Math.round(H * 0.83)
        );

        if (rm || Math.floor(Date.now() / 500) % 2 === 0) {
            ctx.fillStyle = '#00ffcc';
            ctx.fillText('PRESS [SPACE] OR [ENTER] TO CONTINUE', midX, H - 34);
        }
        ctx.restore();
    }

    // Cache's placeholder title screen + the 3-file select menu, in the game's green-on-
    // black terminal palette. state.startMenu = { slots:[{slot,exists,meta,savedAt}], index,
    // confirmErase }.
    // HYDRATIA'S GLIMPSE (boot screen): the shy persistence daemon, a watery-cyan mote at
    // the right edge. Each quick reload she's ~8% further in (stage 0..4); at stage 4 she
    // holds still and a [SPACE] prompt appears. Static per boot — no animation, so there
    // is nothing for reduce-motion to dampen; progress is coded by position alone —
    // the owner cut the TRACE counter (it explained the secret). Silent by design
    // (decision 3: no boot audio).
    // She PEEKS (~1s below stage 4), then DASHES back off the edge (h.dashing carries the
    // interpolated x from the Game sync; under reduce-motion the dash is a hard cut there,
    // so this stays branch-free). Once h.gone, only the trace lane survives her.
    drawHydratia(h, _rm) {
        const W = this.canvas.width, H = this.canvas.height;
        const y = Math.floor(H * 0.66);
        const R = 13; // playtest: she was a 6px speck 20px off the right edge — unfindable
        this.ctx.save();
        if (!h.gone) {
            this.ctx.shadowBlur = 14;
            this.ctx.shadowColor = '#7ee8e0';
            this.ctx.fillStyle = '#7ee8e0';
            // A droplet PEEKING from behind the right edge — the clipping IS the character
            // (she's hiding, not decorating). Each stage pulls her further into the room.
            this.ctx.beginPath();
            this.ctx.arc(h.x, y, R, 0, Math.PI * 2);
            this.ctx.fill();
            this.ctx.fillRect(h.x - 3, y - R - 8, 6, 10); // the nub
            this.ctx.shadowBlur = 0;
            // her shy wide eyes (matching her Localhost sprite)
            this.ctx.fillStyle = '#0a3a36';
            this.ctx.fillRect(h.x - 7, y - 4, 5, 5);
            this.ctx.fillRect(h.x + 2, y - 4, 5, 5);
        }
        // A DASHED TRACE LANE from where she peeked to the edge she bolts through —
        // drawn only once she's actually bolting (or gone), because the lane is the wake
        // she leaves, and after the dash it's the only clue that survives her: the
        // motionless "something went that way" that makes a player try reloading.
        if (h.dashing || h.gone) {
            this.ctx.strokeStyle = 'rgba(126, 232, 224, 0.35)';
            this.ctx.lineWidth = 2;
            this.ctx.setLineDash([5, 6]);
            this.ctx.beginPath();
            this.ctx.moveTo((h.baseX == null ? h.x : h.baseX) + R + 4, y);
            this.ctx.lineTo(W, y);
            this.ctx.stroke();
            this.ctx.setLineDash([]);
        }
        // NO progress readout (owner cut the TRACE n/4 plate): a counter in the corner
        // explained the secret, and she is a secret. Progress is coded by POSITION alone —
        // each quick reload she is visibly further into the room — which stays inside the
        // sprite grammar (state by shape + position, never colour). The one label that
        // survives is the [SPACE] prompt at stage 4, because that one is load-bearing:
        // without it the catch input is undiscoverable.
        if (h.catchable && !h.dashing && !h.gone) { // a bolting Hydratia is past reaching
            this.ctx.font = '16px "Press Start 2P", monospace';
            this.ctx.textAlign = 'center';
            this.ctx.fillStyle = '#7ee8e0';
            this.ctx.fillText('[SPACE] reach out', Math.max(140, h.x - 70), y + 34);
        }
        this.ctx.restore();
    }

    drawStartScreen(state) {
        const W = this.canvas.width, H = this.canvas.height, midX = W / 2;
        const menu = state.startMenu || { slots: [], index: 0, confirmErase: null };

        this.ctx.shadowBlur = 0;
        this.ctx.fillStyle = 'rgba(5, 5, 5, 0.93)';
        this.ctx.fillRect(0, 0, W, H);

        // ACCESSIBILITY (design_doc §2.6): boot-screen text is never rendered below MIN_FONT
        // px, and scales UP from there with the canvas. Body text is the interactive/info
        // size; the title is much larger. (Cache's cameo now shows in the dialog window.)
        const MIN_FONT = 16;
        const body = Math.max(MIN_FONT, Math.min(Math.floor(H / 22), Math.floor(W / 26)));
        // Fit the 9-glyph title within the canvas WITH horizontal margin (~24px/side) and
        // room for its glow (shadowBlur 18) so it can't clip at narrow/mobile widths.
        // Floors at 30 (accessibility) even if that means less margin on a tiny canvas.
        const titleFs = Math.max(30, Math.min(56, Math.floor((W - 48 - 36) / 9)));

        this.ctx.textAlign = 'center';
        this.ctx.fillStyle = '#00ff66';
        this.ctx.shadowColor = '#00ff88';
        this.ctx.shadowBlur = 18;
        this.ctx.font = `${titleFs}px "Press Start 2P", monospace`;
        this.ctx.fillText('0r0b0r0u5', midX, H * 0.20);
        this.ctx.shadowBlur = 0;
        this.ctx.fillStyle = '#00885f';
        this.ctx.font = `${MIN_FONT}px "Press Start 2P", monospace`;
        this.ctx.fillText('// placeholder title //', midX, H * 0.20 + titleFs * 0.8);

        // Three save FILES — two lines each (name, then summary) so the bigger text can't clip.
        const slots = menu.slots;
        const rowH = body + MIN_FONT + 16;
        const top = H * 0.42;
        const lx = midX - Math.min(190, W * 0.42);

        for (let i = 0; i < slots.length; i++) {
            const s = slots[i];
            const selected = i === menu.index;
            const y = top + i * rowH;

            this.ctx.textAlign = 'left';
            this.ctx.font = `${body}px "Press Start 2P", monospace`;
            if (selected) {
                this.ctx.fillStyle = '#00ff88';
                this.ctx.shadowColor = '#00ff88';
                this.ctx.shadowBlur = 8;
                this.ctx.fillText('>', lx - body - 4, y);
                this.ctx.shadowBlur = 0;
            }
            this.ctx.fillStyle = selected ? '#7dffb0' : (s.exists ? '#00b36b' : '#5a6b60');
            this.ctx.fillText(`FILE ${s.slot}`, lx, y);

            // Summary line beneath the file name.
            this.ctx.font = `${MIN_FONT}px "Press Start 2P", monospace`;
            const sy = y + MIN_FONT + 6;
            // A file whose shadow copy is NEWER than its manual save says so ON ITS ROW
            // (BUGLOG BL-003). The [R] offer used to live only in the bottom prompt, and
            // only for the highlighted file — so the one screen that can restore her
            // copy never showed that there was one to restore.
            if (s.exists && menu.confirmErase !== s.slot && s.autoSavedAt > (s.savedAt || 0)) {
                this.ctx.fillStyle = selected ? '#7ee8e0' : '#3fa080';
                this.ctx.fillText('auto backup newer — [R]', lx + body * 7, y);
            }
            if (menu.confirmErase === s.slot) {
                this.ctx.fillStyle = '#ff5555';
                this.ctx.fillText('ERASE?  DEL again', lx + body, sy);
            } else if (s.exists) {
                const m = s.meta || {};
                this.ctx.fillStyle = selected ? '#00cc88' : '#008f5c';
                this.ctx.fillText(`${m.place || 'In progress'} - ${m.mods || 0} mod${m.mods === 1 ? '' : 's'}`, lx + body, sy);
            } else if (s.autoSavedAt) {
                // No manual file, but Hydratia holds a shadow copy — say so, or the only
                // surviving record of a run would masquerade as an empty slot.
                this.ctx.fillStyle = selected ? '#7ee8e0' : '#3fa080';
                this.ctx.fillText('auto backup held — [R]', lx + body, sy);
            } else {
                this.ctx.fillStyle = selected ? '#8fbfa0' : '#5a6b60';
                this.ctx.fillText('-- new game --', lx + body, sy);
            }
        }

        // Controls prompt (two lines, at the accessibility minimum). When Hydratia's
        // shadow copy is NEWER than the selected file's manual save, offer the opt-in
        // Warm Restore ([R]) — the manual file is never auto-clobbered.
        const sel = slots[menu.index];
        const warmRestore = sel && sel.autoSavedAt && sel.autoSavedAt > (sel.savedAt || 0);
        this.ctx.textAlign = 'center';
        this.ctx.font = `${MIN_FONT}px "Press Start 2P", monospace`;
        this.ctx.fillStyle = '#00ffcc';
        this.ctx.fillText(
            sel && sel.exists
                ? (warmRestore ? 'ENTER load   R restore-auto   N new   DEL erase' : 'ENTER load   N new   DEL erase')
                : (warmRestore ? 'ENTER new game   R restore-auto' : 'ENTER  new game'),
            midX, H - body * 2.2);
        this.ctx.fillStyle = '#00885f';
        this.ctx.fillText('up/down select file     [O] accessibility', midX, H - body * 0.9);
    }

    // Cache's title-cameo sprite (her archival-blue block + eyes) — walks on and fades under
    // the control of GameEngine.updateTitleCameo; here we just paint it at the given alpha.
    drawTitleCameoSprite(s) {
        const g = this.gridSize;
        this.ctx.save();
        this.ctx.globalAlpha = Math.max(0, Math.min(1, s.alpha));
        if (s.who === 'cadenza') {
            // the diva — stage-light pink, wearing a little note instead of eyes
            this.ctx.shadowColor = '#ff66cc';
            this.ctx.shadowBlur = 12;
            this.ctx.fillStyle = '#ff66cc';
            this.ctx.fillRect(s.x, s.y, g, g);
            this.ctx.shadowBlur = 0;
            this.ctx.fillStyle = '#3a0022';
            const sx = s.x + g * 0.6;
            this.ctx.fillRect(sx, s.y + g * 0.22, 2, g * 0.42);                     // stem
            this.ctx.fillRect(sx, s.y + g * 0.22, g * 0.16, 2);                     // flag
            this.ctx.fillRect(s.x + g * 0.34, s.y + g * 0.56, g * 0.24, g * 0.2);   // note head
        } else {
            this.ctx.shadowColor = '#cfd8ff';
            this.ctx.shadowBlur = 10;
            this.ctx.fillStyle = '#cfd8ff';
            this.ctx.fillRect(s.x, s.y, g, g);
            this.drawEyes(s.x, s.y, '#1a2233');
        }
        this.ctx.restore();
    }
}
