// BATCH COMPILE — Canvas Renderer for Match Table & Pause-Menu Deck Editor.
//
// Strictly honours all Ouroboros rendering & §2.6 accessibility laws:
//   - Every font assignment is >= 16px (never sub-16px).
//   - Every ctx.save() is paired with ctx.restore().
//   - Every geometry call uses finite numbers (safe across 1000x560 and 400x400 test canvases).
//   - Redundant coding everywhere: bracket tags ([WORK], [UTIL], [BLOAT], [ROT], [OC], [HW]),
//     '!' trap prefix, '~' ROT glyph, '*1' Fault counter, and ASCII card portraits.
//   - Respects reduceMotion (no strobes, no card-bob offset when reduceMotion is active).

import { HARDWARE_CARDS, SOFTWARE_CARDS, CARD_RULES_LINES, getCardDef } from '../content/cards.js';
import { usedRam, processLiveRate } from '../systems/CardEngine.js';

const MONO_16 = 'bold 16px Consolas, "Courier New", monospace';
const PIXEL_16 = '16px "Press Start 2P", monospace';
const PIXEL_20 = '20px "Press Start 2P", monospace';

const TAG_COLORS = {
    WORK: '#00ff99',
    UTIL: '#55ddff',
    BLOAT: '#ffcc33',
    ROT: '#ff66dd',
    OC: '#ff9944',
    HW: '#aaffaa',
};

function makeBar(val, max, width = 10) {
    const safeMax = Math.max(1, max || 1);
    const clamped = Math.max(0, Math.min(safeMax, val || 0));
    const filled = Math.round((clamped / safeMax) * width);
    return '[' + '#'.repeat(filled) + '-'.repeat(Math.max(0, width - filled)) + ']';
}

function trunc(str, maxChars) {
    const s = String(str || '');
    if (maxChars <= 0) return '';
    if (s.length <= maxChars) return s;
    return maxChars <= 2 ? s.slice(0, maxChars) : s.slice(0, maxChars - 1) + '…';
}

function wrapLines(str, maxChars, maxLines = 2) {
    const words = String(str || '').split(/\s+/).filter(Boolean);
    const lines = [];
    let cur = '';
    for (const w of words) {
        if (!cur) {
            cur = w;
        } else if (cur.length + 1 + w.length <= maxChars) {
            cur += ' ' + w;
        } else {
            lines.push(cur);
            cur = w;
            if (lines.length >= maxLines - 1) break;
        }
    }
    if (cur && lines.length < maxLines) {
        const idx = words.indexOf(cur.split(' ')[0]);
        if (lines.length === maxLines - 1 && idx !== -1) {
            // Append remaining words truncated on the final line
            const playedWords = lines.join(' ').split(/\s+/).filter(Boolean).length;
            const tail = words.slice(playedWords).join(' ');
            lines.push(trunc(tail, maxChars));
        } else {
            lines.push(trunc(cur, maxChars));
        }
    }
    return lines;
}

function drawAsciiPortrait(ctx, art, x, y, w, h, color = '#00ff99') {
    ctx.save();
    ctx.fillStyle = '#020c08';
    ctx.fillRect(x, y, Math.max(0, w), Math.max(0, h));
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, Math.max(1, w - 1), Math.max(1, h - 1));
    ctx.font = MONO_16;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    const lines = Array.isArray(art) && art.length ? art : [' .--------. ', ' |  CARD  | ', ' |  DATA  | ', " '--------' "];
    const startY = y + 20;
    for (let i = 0; i < Math.min(4, lines.length); i++) {
        ctx.fillText(lines[i], x + w / 2, startY + i * 18);
    }
    ctx.restore();
}

function resolveFocusedDetails(match, ui) {
    const zone = (ui && ui.zone) || 'hand';
    const idx = (ui && ui.index) || 0;
    const local = match.rigs.local;
    const remote = match.rigs.remote;

    if (zone === 'hand') {
        const cid = local.hand[idx];
        const def = SOFTWARE_CARDS[cid];
        if (!def) {
            return {
                title: 'HAND EMPTY',
                subtitle: 'Press [E] to End Cycle and compile your running RAM processes.',
                hint: '[E] End Cycle   [ARROWS/TAB] Inspect Board',
                art: null,
                color: '#00cc88',
            };
        }
        const costTxt = `${def.kb}KB · ${def.install}cy · ${def.ram}MB [${def.tag}]`;
        let hint = local.launchesLeft > 0 ? '[SPACE] Launch Program' : 'No Launches left — Press [E] End Cycle';
        if (def.instant === 'task_kill' && local.launchesLeft > 0) {
            hint = '[SPACE] Purge Bloat (Clean)   [L] Lag Enemy Queue (+1 cy)';
        }
        return {
            title: `${def.name}  (${costTxt})`,
            subtitle: def.desc,
            hint,
            art: null, // already visible on the focused Hand card below
            color: TAG_COLORS[def.tag] || '#00ff99',
        };
    }

    if (zone === 'ram') {
        const proc = local.ram[idx];
        if (!proc) {
            return { title: 'LOCAL RAM SLOT EMPTY', subtitle: 'Launch software from your Hand to allocate RAM.', hint: '[TAB] Back to Hand', art: null, color: '#00aa77' };
        }
        const def = SOFTWARE_CARDS[proc.cardId];
        if (proc.isBloat) {
            return {
                title: `! ${proc.name} [BLOAT · ${proc.mb}MB]`,
                subtitle: `Enemy bloatware choking ${proc.mb} MB (0%/cy). Trap on free dismiss: ${proc.trapText}.`,
                hint: `[X] Dismiss Free (Fires Trap!)   [F] Force-Quit (${local.launchesLeft > 0 ? '1 Launch — Clean' : 'Need 1 Launch'})`,
                art: def ? def.art : null,
                color: TAG_COLORS.BLOAT,
            };
        }
        const live = processLiveRate(match, 'local', proc);
        const status = proc.bitFlipped ? 'BIT-FLIPPED (0% this cy)' : `+${live}%/cy · Faults: ${proc.faults}/2`;
        return {
            title: `${proc.name} [${proc.tag} · ${proc.mb}MB] — ${status}`,
            subtitle: def ? def.desc : '',
            hint: '[X] Voluntary End Task (0 Launches — frees RAM immediately)',
            art: def ? def.art : null,
            color: TAG_COLORS[proc.tag] || '#00ff99',
        };
    }

    if (zone === 'queue') {
        const q = local.queue[idx];
        if (!q) {
            return { title: 'INSTALL QUEUE OPEN SLOT', subtitle: 'Programs with 1+ cy Install Time tick +1 bar at the start of each cycle.', hint: '[TAB] Next Zone', art: null, color: '#00aa77' };
        }
        const def = SOFTWARE_CARDS[q.cardId];
        const status = q.hungLowRam ? `HUNG AT 99% — LOW RAM (free ${def ? def.ram : '?'} MB!)` : `Installing: ${q.progress}/${q.target} cy`;
        return {
            title: `${def ? def.name : q.cardId} — ${status}`,
            subtitle: def ? def.desc : '',
            hint: q.hungLowRam ? 'Focus Active RAM and press [X] to free MB!' : 'Auto-advances +1 cy each turn.',
            art: def ? def.art : null,
            color: '#55ddff',
        };
    }

    if (zone === 'hw' || zone === 'remoteHw') {
        const rig = zone === 'hw' ? local : remote;
        const slots = ['cpu', 'ram', 'drive', 'bus'];
        const slot = slots[idx % 4];
        const hw = rig.hardware[slot];
        if (!hw) {
            return {
                title: `${rig.name} [${slot.toUpperCase()}: EMPTY EXPANSION]`,
                subtitle: 'No .BUS expansion card installed in this motherboard slot.',
                hint: 'Find .BUS relics in Vaults or the Deep Refinery; equip in Pause [D].',
                art: null,
                color: '#77aa99',
            };
        }
        return {
            title: `${hw.name} [${slot.toUpperCase()} COMPONENT]`,
            subtitle: hw.desc,
            hint: hw.flavor,
            art: hw.art,
            color: TAG_COLORS.HW,
        };
    }

    if (zone === 'remoteRam') {
        const totalRam = remote.ram.length;
        if (idx < totalRam) {
            const proc = remote.ram[idx];
            const def = SOFTWARE_CARDS[proc.cardId];
            const live = proc.isBloat ? 0 : processLiveRate(match, 'remote', proc);
            return {
                title: `REMOTE: ${proc.name} [${proc.tag} · ${proc.mb}MB · +${live}%/cy]`,
                subtitle: proc.isBloat ? `Your uploaded Bloatware! Trap: ${proc.trapText}.` : (def ? def.desc : ''),
                hint: `Faults: ${proc.faults}/2${proc.bitFlipped ? ' · BIT-FLIPPED' : ''}`,
                art: def ? def.art : null,
                color: TAG_COLORS[proc.tag] || '#00ff99',
            };
        }
        const q = remote.queue[idx - totalRam];
        const def = q && SOFTWARE_CARDS[q.cardId];
        if (def) {
            return {
                title: `REMOTE INSTALL: ${def.name} (${q.progress}/${q.target} cy -> ${def.ram}MB)`,
                subtitle: def.desc,
                hint: 'Play TASK_KILL.BAT [L] to add +1 cy lag to this install!',
                art: def.art,
                color: '#ff9944',
            };
        }
    }

    return {
        title: 'BATCH COMPILE',
        subtitle: match.lastEvent || '',
        hint: '[ARROWS/TAB] Focus   [SPACE] Launch   [E] End Cycle',
        art: null,
        color: '#00ff99',
    };
}

export function drawCardMatch(ctx, canvas, uiState, reduceMotion = false) {
    if (!uiState || !uiState.match) return;
    const match = uiState.match;
    const W = canvas.width;
    const H = canvas.height;
    const midX = Math.floor(W / 2);
    const local = match.rigs.local;
    const remote = match.rigs.remote;
    const zone = uiState.zone || 'hand';
    const focusIdx = uiState.index || 0;

    ctx.save();
    ctx.shadowBlur = 0;
    ctx.textBaseline = 'alphabetic';

    // CRT Terminal Backdrop + Double Frame
    ctx.fillStyle = '#020806';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#00cc88';
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, Math.max(2, W - 8), Math.max(2, H - 8));

    // --- 1. TOP HEADER BAND (Compile % Bars + Rig Hardware Chips + ROT) ------------
    const headerH = 74;
    ctx.fillStyle = '#051610';
    ctx.fillRect(6, 6, Math.max(2, W - 12), headerH - 6);
    ctx.strokeStyle = '#007755';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(6, headerH);
    ctx.lineTo(W - 6, headerH);
    ctx.moveTo(midX, 6);
    ctx.lineTo(midX, 296);
    ctx.stroke();

    const maxPaneChars = Math.max(18, Math.floor((midX - 24) / 9.8));

    // Local Header Row 1
    ctx.font = MONO_16;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#00ff99';
    const localLine1 = `LOCAL [YOU]  ${makeBar(local.compile, 100, 12)} ${String(local.compile).padStart(3, ' ')}%`;
    ctx.fillText(trunc(localLine1, maxPaneChars), 14, 28);

    // Remote Header Row 1
    ctx.fillStyle = '#ffcc55';
    const remName = trunc(remote.name, 10).padEnd(10, ' ');
    const remoteLine1 = `[${remName.trim()}] ${makeBar(remote.compile, 100, 10)} ${String(remote.compile).padStart(3, ' ')}%  CY:${match.cycle}`;
    ctx.fillText(trunc(remoteLine1, maxPaneChars), midX + 12, 28);

    // Hardware Chips Row 2 (Local & Remote)
    const slots = ['cpu', 'ram', 'drive', 'bus'];
    const drawHwRow = (rig, startX, isLocal) => {
        let cx = startX;
        const zName = isLocal ? 'hw' : 'remoteHw';
        for (let i = 0; i < slots.length; i++) {
            const s = slots[i];
            const hw = rig.hardware[s];
            const label = s === 'cpu' ? `CPU:${hw ? hw.short : '--'}`
                : s === 'ram' ? `RAM:${hw ? hw.short : '--'}`
                : s === 'drive' ? `DRV:${hw ? hw.short : '--'}`
                : `BUS:${hw ? hw.short : '--'}`;
            const focused = zone === zName && focusIdx === i;
            const tagTxt = focused ? `>[${label}]` : `[${label}]`;
            ctx.fillStyle = focused ? '#ffffff' : (hw ? '#77ddbb' : '#446658');
            ctx.fillText(tagTxt, cx, 56);
            cx += (tagTxt.length + 1) * 9.6;
        }
        const rotTxt = rig.rot > 0 ? `~ROT:${rig.rot}` : 'ROT:0';
        ctx.fillStyle = rig.rot > 0 ? '#ff66dd' : '#558877';
        ctx.fillText(rotTxt, Math.max(startX, (isLocal ? midX : W) - 78), 56);
    };
    drawHwRow(local, 14, true);
    drawHwRow(remote, midX + 12, false);

    // --- 2. DUAL ACTIVE RAM & INSTALL QUEUE PANES (y = 76 .. 296) ------------------
    const paneBottom = Math.min(296, Math.max(180, H - 264));

    // Subheaders
    const lUsed = usedRam(local);
    const rUsed = usedRam(remote);
    ctx.font = MONO_16;
    ctx.fillStyle = '#00cc88';
    const lnchTxt = `LNCH:${local.launchesLeft}/${local.hardware.cpu.launches}`;
    ctx.fillText(
        trunc(`ACTIVE RAM ${makeBar(lUsed, local.maxRam, 8)} ${lUsed}/${local.maxRam}MB  ${lnchTxt}  DRV:${local.drivePile.length}`, maxPaneChars),
        14,
        98
    );
    ctx.fillStyle = '#ddaa44';
    ctx.fillText(
        trunc(`REMOTE RAM ${makeBar(rUsed, remote.maxRam, 8)} ${rUsed}/${remote.maxRam}MB  HND:${remote.hand.length} DRV:${remote.drivePile.length}`, maxPaneChars),
        midX + 12,
        98
    );

    // Local RAM Process Rows (up to 4 visible with auto-window around focus)
    const maxRamRows = 4;
    const lStart = zone === 'ram' ? Math.max(0, Math.min(focusIdx - (maxRamRows - 1), local.ram.length - maxRamRows)) : 0;
    if (local.ram.length === 0) {
        ctx.fillStyle = zone === 'ram' ? '#ffffff' : '#3d6656';
        ctx.fillText(zone === 'ram' ? '> [ -- NO ACTIVE PROCESSES IN RAM -- ]' : '  [ -- NO ACTIVE PROCESSES IN RAM -- ]', 14, 126);
    } else {
        for (let row = 0; row < Math.min(maxRamRows, local.ram.length - lStart); row++) {
            const idx = lStart + row;
            const p = local.ram[idx];
            const ry = 124 + row * 24;
            const focused = zone === 'ram' && focusIdx === idx;
            if (focused) {
                ctx.fillStyle = '#0d2b20';
                ctx.fillRect(10, ry - 16, Math.max(2, midX - 18), 22);
            }
            const prefix = focused ? '>' : (p.isBloat ? '!' : ' ');
            const live = p.isBloat ? 0 : processLiveRate(match, 'local', p);
            const rateStr = p.isBloat ? ' 0%/cy' : (p.bitFlipped ? 'FLIP0%' : `+${live}%/cy`);
            const faultStr = p.faults > 0 ? ` *${p.faults}` : '';
            const tagStr = p.isBloat ? '[BLOAT!]' : `[${p.tag}]`;
            const line = `${prefix} ${trunc(p.name, 16).padEnd(16, ' ')} ${p.mb}MB ${rateStr.padStart(7, ' ')} ${tagStr}${faultStr}`;
            ctx.fillStyle = focused ? '#ffffff' : (TAG_COLORS[p.tag] || '#00ff99');
            ctx.fillText(trunc(line, maxPaneChars), 14, ry);
        }
    }

    // Remote RAM Process Rows
    const rStart = zone === 'remoteRam' ? Math.max(0, Math.min(focusIdx - (maxRamRows - 1), Math.max(0, remote.ram.length - maxRamRows))) : 0;
    if (remote.ram.length === 0) {
        ctx.fillStyle = (zone === 'remoteRam' && focusIdx === 0 && remote.queue.length === 0) ? '#ffffff' : '#4a4433';
        ctx.fillText('  [ -- REMOTE RAM IDLE -- ]', midX + 12, 126);
    } else {
        for (let row = 0; row < Math.min(maxRamRows, remote.ram.length - rStart); row++) {
            const idx = rStart + row;
            const p = remote.ram[idx];
            const ry = 124 + row * 24;
            const focused = zone === 'remoteRam' && focusIdx === idx;
            if (focused) {
                ctx.fillStyle = '#261e0a';
                ctx.fillRect(midX + 8, ry - 16, Math.max(2, midX - 18), 22);
            }
            const prefix = focused ? '>' : (p.isBloat ? '!' : ' ');
            const live = p.isBloat ? 0 : processLiveRate(match, 'remote', p);
            const rateStr = p.isBloat ? ' 0%/cy' : (p.bitFlipped ? 'FLIP0%' : `+${live}%/cy`);
            const faultStr = p.faults > 0 ? ` *${p.faults}` : '';
            const line = `${prefix} ${trunc(p.name, 16).padEnd(16, ' ')} ${p.mb}MB ${rateStr.padStart(7, ' ')} [${p.tag}]${faultStr}`;
            ctx.fillStyle = focused ? '#ffffff' : (p.isBloat ? '#55ddff' : (TAG_COLORS[p.tag] || '#ffcc55'));
            ctx.fillText(trunc(line, maxPaneChars), midX + 12, ry);
        }
    }

    // Install Queues at bottom of both panes (y = 232 .. 288)
    ctx.strokeStyle = '#004d38';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(10, 224);
    ctx.lineTo(W - 10, 224);
    ctx.stroke();

    for (let s = 0; s < Math.min(3, local.queueSlots); s++) {
        const q = local.queue[s];
        const qy = 244 + s * 22;
        const focused = zone === 'queue' && focusIdx === s;
        if (focused) {
            ctx.fillStyle = '#0d2b20';
            ctx.fillRect(10, qy - 16, Math.max(2, midX - 18), 20);
        }
        const pfx = focused ? '>' : ' ';
        if (!q) {
            ctx.fillStyle = focused ? '#ffffff' : '#355c4d';
            ctx.fillText(trunc(`${pfx} QUEUE ${s + 1}: [ -- OPEN -- ]`, maxPaneChars), 14, qy);
        } else {
            const def = SOFTWARE_CARDS[q.cardId];
            const bar = makeBar(q.progress, Math.max(1, q.target), 3);
            const stateTxt = q.hungLowRam
                ? `99% LOW RAM (${def ? def.ram : '?'}MB)`
                : `${q.progress}/${q.target}cy -> ${def ? def.ram : 0}MB`;
            ctx.fillStyle = focused ? '#ffffff' : (q.hungLowRam ? '#ffcc33' : '#55ddff');
            ctx.fillText(trunc(`${pfx} INST: ${trunc(def ? def.name : q.cardId, 15)} ${bar} ${stateTxt}`, maxPaneChars), 14, qy);
        }
    }

    for (let s = 0; s < Math.min(2, remote.queueSlots); s++) {
        const q = remote.queue[s];
        const qy = 244 + s * 22;
        const remFocusIdx = remote.ram.length + s;
        const focused = zone === 'remoteRam' && focusIdx === remFocusIdx;
        const pfx = focused ? '>' : ' ';
        if (!q) {
            ctx.fillStyle = '#443d2b';
            ctx.fillText(trunc(`${pfx} REM Q${s + 1}: [ -- OPEN -- ]`, maxPaneChars), midX + 12, qy);
        } else {
            const def = SOFTWARE_CARDS[q.cardId];
            const bar = makeBar(q.progress, Math.max(1, q.target), 3);
            const stateTxt = q.hungLowRam ? 'ARMED (WAIT RAM)' : `${q.progress}/${q.target}cy -> ${def ? def.ram : 0}MB`;
            ctx.fillStyle = focused ? '#ffffff' : '#ffaa44';
            ctx.fillText(trunc(`${pfx} INST: ${trunc(def ? def.name : q.cardId, 15)} ${bar} ${stateTxt}`, maxPaneChars), midX + 12, qy);
        }
    }

    // --- 3. INSPECTOR & LIVE TELEMETRY STRIP (y = 296 .. 374) ----------------------
    const inspY = paneBottom;
    const inspH = 78;
    ctx.fillStyle = '#071a14';
    ctx.fillRect(6, inspY, Math.max(2, W - 12), inspH);
    ctx.strokeStyle = '#00aa77';
    ctx.lineWidth = 2;
    ctx.strokeRect(6, inspY, Math.max(2, W - 12), inspH);

    const details = resolveFocusedDetails(match, uiState);
    let textX = 14;
    if (details.art && W >= 700) {
        drawAsciiPortrait(ctx, details.art, 12, inspY + 3, 134, inspH - 6, details.color);
        textX = 156;
    }
    const inspChars = Math.max(20, Math.floor((W - textX - 16) / 9.7));
    ctx.font = MONO_16;
    ctx.textAlign = 'left';
    ctx.fillStyle = details.color || '#00ff99';
    ctx.fillText(trunc(`>> ${details.title}`, inspChars), textX, inspY + 23);

    ctx.fillStyle = '#cceee0';
    ctx.fillText(trunc(details.subtitle, inspChars), textX, inspY + 46);

    const statusMsg = uiState.flashMsg
        || uiState.coachBanner
        || (uiState.aiPending ? `>> ${remote.name} IS EXECUTING TURN... (SPACE TO FAST-FORWARD) <<` : '')
        || (local.launchesLeft === 0 && match.turn === 'local' ? '>> LAUNCH SPENT (0/1) — PRESS [E] TO RUN COMPILE CYCLE! <<' : '')
        || details.hint
        || match.lastEvent;
    const highlightBanner = !!(uiState.flashMsg || uiState.coachBanner || uiState.aiPending || local.launchesLeft === 0);
    ctx.fillStyle = highlightBanner ? '#ffd24d' : '#77ccaa';
    ctx.fillText(trunc(statusMsg, inspChars), textX, inspY + 68);

    // --- 4. BOTTOM ASCII HAND TRAY (y = 378 .. 528) --------------------------------
    const handTop = inspY + inspH + 6;
    const handH = Math.max(90, H - handTop - 32);
    const maxVisibleCards = W >= 860 ? 4 : 2;
    const handLen = local.hand.length;
    let winStart = 0;
    if (handLen > maxVisibleCards) {
        const anchor = zone === 'hand' ? focusIdx : 0;
        winStart = Math.max(0, Math.min(anchor - (maxVisibleCards - 1), handLen - maxVisibleCards));
    }
    const slotsToDraw = Math.max(1, Math.min(maxVisibleCards, Math.max(maxVisibleCards, handLen)));
    const gap = 12;
    const cardW = Math.max(80, Math.floor((W - 28 - gap * (slotsToDraw - 1)) / slotsToDraw));

    for (let v = 0; v < slotsToDraw; v++) {
        const hIdx = winStart + v;
        const cardX = 14 + v * (cardW + gap);
        const cid = local.hand[hIdx];
        const def = cid ? SOFTWARE_CARDS[cid] : null;
        const isFocused = zone === 'hand' && focusIdx === hIdx && !!def;
        const lift = (isFocused && !reduceMotion) ? -4 : 0;
        const cardY = handTop + lift;

        if (!def) {
            ctx.strokeStyle = '#18382c';
            ctx.lineWidth = 1;
            ctx.strokeRect(cardX, cardY, cardW, handH);
            ctx.font = MONO_16;
            ctx.fillStyle = '#285242';
            ctx.textAlign = 'center';
            ctx.fillText('[ EMPTY SLOT ]', cardX + cardW / 2, cardY + handH / 2);
            continue;
        }

        const tagCol = TAG_COLORS[def.tag] || '#00ff99';
        ctx.fillStyle = isFocused ? '#0a261c' : '#04120d';
        ctx.fillRect(cardX, cardY, cardW, handH);
        ctx.strokeStyle = isFocused ? '#ffffff' : tagCol;
        ctx.lineWidth = isFocused ? 3 : 1.5;
        ctx.strokeRect(cardX, cardY, cardW, handH);

        const cardChars = Math.max(10, Math.floor((cardW - 12) / 9.7));
        ctx.font = MONO_16;
        ctx.textAlign = 'left';
        ctx.fillStyle = isFocused ? '#ffffff' : tagCol;
        const prefix = isFocused ? `>[${hIdx + 1}]` : `[${hIdx + 1}]`;
        ctx.fillText(trunc(`${prefix} ${def.name}`, cardChars), cardX + 6, cardY + 20);

        // 4-line ASCII art portrait inside card
        if (handH >= 122) {
            drawAsciiPortrait(ctx, def.art, cardX + 8, cardY + 24, Math.max(20, cardW - 16), 76, tagCol);
        }

        // Plain-English 2-line bottom stats
        let timingLine;
        if (def.install === 0 && def.ram === 0 && def.instant) {
            timingLine = 'INSTANT · 0 MB';
        } else if (def.tag === 'BLOAT') {
            timingLine = def.install > 0 ? `WAIT ${def.install}cy->FOE ${def.ram}M` : `ENEMY RAM: ${def.ram} MB`;
        } else if (def.install === 0) {
            timingLine = `NOW · RAM: ${def.ram} MB`;
        } else {
            timingLine = `WAIT ${def.install}cy · ${def.ram} MB`;
        }
        const roleLine = def.rate
            ? `+${def.rate}%/cy [${def.tag}]`
            : (def.tag === 'BLOAT' ? 'TRAP! [BLOAT]' : `EFFECT [${def.tag}]`);

        ctx.textAlign = 'left';
        if (handH >= 134) {
            ctx.fillStyle = '#cceee0';
            ctx.fillText(trunc(timingLine, cardChars), cardX + 6, cardY + handH - 26);
            ctx.fillStyle = tagCol;
            ctx.fillText(trunc(roleLine, cardChars), cardX + 6, cardY + handH - 8);
        } else {
            ctx.fillStyle = '#cceee0';
            ctx.fillText(trunc(`${timingLine} ${roleLine}`, cardChars), cardX + 6, cardY + handH - 10);
        }
    }

    // Hand scroll indicators if >4 cards
    if (winStart > 0) {
        ctx.font = MONO_16;
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'left';
        ctx.fillText('<', 3, handTop + handH / 2);
    }
    if (winStart + maxVisibleCards < handLen) {
        ctx.font = MONO_16;
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'right';
        ctx.fillText('>', W - 3, handTop + handH / 2);
    }

    // --- 5. FOOTER CONTROLS BAR ----------------------------------------------------
    ctx.font = MONO_16;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#66bb99';
    const shuntHint = (match.ante > 0 && !match.shuntUsed && uiState.canShunt) ? '  [U] Shunt' : '';
    const footer = `[ARROWS/TAB] Focus  [1-6/SPACE] Launch  [X] Close  [F] Force-Quit  [E] Compile  [?] Rules${shuntHint}  [ESC]`;
    ctx.fillText(trunc(footer, Math.max(24, Math.floor((W - 20) / 9.7))), midX, H - 10);

    // --- 5b. [?] QUICK RULES OVERLAY -----------------------------------------------
    if (uiState.helpOpen && !match.winner) {
        ctx.fillStyle = 'rgba(0, 8, 5, 0.92)';
        ctx.fillRect(0, 0, W, H);
        const rW = Math.min(W - 28, 920);
        const rH = Math.min(H - 28, 440);
        const rx = Math.floor((W - rW) / 2);
        const ry = Math.floor((H - rH) / 2);

        ctx.fillStyle = '#04140e';
        ctx.fillRect(rx, ry, rW, rH);
        ctx.strokeStyle = '#00ffcc';
        ctx.lineWidth = 3;
        ctx.strokeRect(rx, ry, rW, rH);

        ctx.font = PIXEL_16;
        ctx.textAlign = 'center';
        ctx.fillStyle = '#00ffcc';
        ctx.fillText('=== HOW TO PLAY BATCH COMPILE ===', rx + rW / 2, ry + 36);

        ctx.font = MONO_16;
        ctx.textAlign = 'left';
        const lineMax = Math.max(24, Math.floor((rW - 36) / 9.7));
        let lineY = ry + 72;
        for (const rule of CARD_RULES_LINES) {
            const wrapped = wrapLines(rule, lineMax, 2);
            ctx.fillStyle = '#d4f7ea';
            for (const wl of wrapped) {
                if (lineY < ry + rH - 46) {
                    ctx.fillText(wl, rx + 18, lineY);
                    lineY += 23;
                }
            }
            lineY += 6;
        }

        ctx.font = PIXEL_16;
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffd24d';
        ctx.fillText('PRESS ANY KEY TO RESUME', rx + rW / 2, ry + rH - 20);
    }

    // --- 6. END-OF-MATCH MODAL BANNER (IF WINNER DECIDED) --------------------------
    if (match.winner) {
        ctx.fillStyle = 'rgba(0, 6, 4, 0.86)';
        ctx.fillRect(0, 0, W, H);

        const boxW = Math.min(W - 32, 760);
        const boxH = Math.min(H - 32, 340);
        const bx = Math.floor((W - boxW) / 2);
        const by = Math.floor((H - boxH) / 2);
        const won = match.winner === 'local';
        const borderCol = won ? '#00ff99' : '#ff4466';

        ctx.fillStyle = '#04140e';
        ctx.fillRect(bx, by, boxW, boxH);
        ctx.strokeStyle = borderCol;
        ctx.lineWidth = 4;
        ctx.strokeRect(bx, by, boxW, boxH);

        ctx.font = PIXEL_20;
        ctx.textAlign = 'center';
        ctx.fillStyle = borderCol;
        ctx.fillText(won ? '100% COMPILED — VICTORY' : 'REMOTE 100% — DEFEAT', bx + boxW / 2, by + 44);

        ctx.font = MONO_16;
        ctx.fillStyle = '#cceee0';
        const maxModalChars = Math.max(24, Math.floor((boxW - 40) / 9.8));
        const barkLines = wrapLines(match.bark || '', maxModalChars, 2);
        barkLines.forEach((ln, i) => {
            ctx.fillText(ln, bx + boxW / 2, by + 80 + i * 22);
        });

        if (uiState.rewardCardId) {
            const rDef = getCardDef(uiState.rewardCardId);
            if (rDef) {
                const artW = 144;
                const artX = bx + 28;
                const artY = by + 132;
                drawAsciiPortrait(ctx, rDef.art, artX, artY, artW, 84, '#ffd24d');
                ctx.textAlign = 'left';
                ctx.fillStyle = '#ffd24d';
                const rwChars = Math.max(16, Math.floor((boxW - artW - 64) / 9.8));
                ctx.fillText(trunc(`NEW CARD ACQUIRED: ${rDef.name}`, rwChars), artX + artW + 16, artY + 24);
                ctx.fillStyle = '#cceee0';
                const rLines = wrapLines(rDef.desc, rwChars, 2);
                rLines.forEach((ln, i) => ctx.fillText(ln, artX + artW + 16, artY + 48 + i * 22));
            }
        } else if (won && uiState.payout > 0) {
            ctx.textAlign = 'center';
            ctx.fillStyle = '#ffd24d';
            ctx.fillText(`TABLE POT WON: +${uiState.payout} DATA SPILLED TO FLOOR`, bx + boxW / 2, by + 178);
        } else {
            ctx.textAlign = 'center';
            ctx.fillStyle = '#77aa99';
            ctx.fillText(
                won ? `FINAL SCORE: YOU 100% — ${remote.name} ${remote.compile}%` : `FINAL SCORE: ${remote.name} 100% — YOU ${local.compile}%`,
                bx + boxW / 2,
                by + 178
            );
        }

        ctx.textAlign = 'center';
        ctx.font = PIXEL_16;
        ctx.fillStyle = '#00ffcc';
        ctx.fillText('PRESS [SPACE] TO UNPLUG', bx + boxW / 2, by + boxH - 28);
    }

    ctx.restore();
}

// --- PAUSE-MENU DECK & HARDWARE COMPONENT EDITOR -----------------------------------
export function drawDeckEditor(ctx, canvas, ed, _reduceMotion = false) {
    if (!ed) return;
    const W = canvas.width;
    const H = canvas.height;
    const midX = Math.floor(W / 2);

    ctx.save();
    ctx.shadowBlur = 0;
    ctx.textBaseline = 'alphabetic';

    ctx.fillStyle = '#020906';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#00ff88';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, Math.max(2, W - 16), Math.max(2, H - 16));

    // Header + Live Disk KB Bar
    ctx.font = PIXEL_16;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#00ff88';
    ctx.fillText('=== BATCH COMPILE // RIG & DRIVE ===', midX, 38);

    const v = ed.validation || { valid: true, kb: 0, cap: 48, count: 0, reason: 'READY' };
    ctx.font = MONO_16;
    ctx.fillStyle = v.valid ? '#00ffcc' : '#ffaa44';
    const diskLine = `DISK: ${makeBar(v.kb, v.cap, 14)} ${v.kb}/${v.cap} KB   PROGRAMS: ${v.count} (MIN 8)   [${ed.statusMsg || v.reason}]`;
    ctx.fillText(trunc(diskLine, Math.max(24, Math.floor((W - 36) / 9.7))), midX, 66);

    ctx.strokeStyle = '#006648';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(12, 78);
    ctx.lineTo(W - 12, 78);
    ctx.stroke();

    const splitX = Math.floor(W * 0.39);
    const listTop = 104;
    const inspTop = Math.max(230, H - 196);
    const maxRows = Math.max(3, Math.floor((inspTop - listTop - 12) / 24));

    ctx.beginPath();
    ctx.moveTo(splitX, 78);
    ctx.lineTo(splitX, inspTop);
    ctx.stroke();

    // Left Pane: Owned Hardware Components (.HW / .BUS)
    ctx.font = MONO_16;
    ctx.textAlign = 'left';
    ctx.fillStyle = ed.pane === 'hw' ? '#ffffff' : '#00aa77';
    ctx.fillText(ed.pane === 'hw' ? '>> MOTHERBOARD HARDWARE [TAB]' : '   MOTHERBOARD HARDWARE [TAB]', 18, 98);

    const hwList = ed.hwItems || [];
    const hwStart = Math.max(0, Math.min((ed.hwIndex || 0) - (maxRows - 1), Math.max(0, hwList.length - maxRows)));
    const hwChars = Math.max(14, Math.floor((splitX - 28) / 9.7));
    for (let r = 0; r < Math.min(maxRows, hwList.length - hwStart); r++) {
        const idx = hwStart + r;
        const item = hwList[idx];
        const def = HARDWARE_CARDS[item.id];
        if (!def) continue;
        const ry = listTop + 22 + r * 24;
        const focused = ed.pane === 'hw' && ed.hwIndex === idx;
        if (focused) {
            ctx.fillStyle = '#0e2d21';
            ctx.fillRect(14, ry - 16, Math.max(2, splitX - 22), 22);
        }
        const eq = item.equipped ? '[EQ]' : '[--]';
        const slotTag = def.slot.toUpperCase().padEnd(3, ' ');
        const line = `${focused ? '>' : ' '}${eq} ${slotTag} ${def.name}`;
        ctx.fillStyle = focused ? '#ffffff' : (item.equipped ? '#00ff99' : '#77aa99');
        ctx.fillText(trunc(line, hwChars), 18, ry);
    }

    // Right Pane: Owned Software Programs
    ctx.fillStyle = ed.pane === 'soft' ? '#ffffff' : '#00aa77';
    ctx.fillText(ed.pane === 'soft' ? '>> SOFTWARE DRIVE LIBRARY [SPACE/+/-]' : '   SOFTWARE DRIVE LIBRARY', splitX + 14, 98);

    const softList = ed.softItems || [];
    const sStart = Math.max(0, Math.min((ed.softIndex || 0) - (maxRows - 1), Math.max(0, softList.length - maxRows)));
    const softChars = Math.max(18, Math.floor((W - splitX - 28) / 9.7));
    for (let r = 0; r < Math.min(maxRows, softList.length - sStart); r++) {
        const idx = sStart + r;
        const item = softList[idx];
        const def = SOFTWARE_CARDS[item.id];
        if (!def) continue;
        const ry = listTop + 22 + r * 24;
        const focused = ed.pane === 'soft' && ed.softIndex === idx;
        if (focused) {
            ctx.fillStyle = '#0e2d21';
            ctx.fillRect(splitX + 8, ry - 16, Math.max(2, W - splitX - 22), 22);
        }
        const cnt = `[${item.inDeck}/${item.owned}]`;
        const stats = `${String(def.kb).padStart(2, ' ')}KB ${def.install}cy ${def.ram}MB [${def.tag}]`;
        const line = `${focused ? '>' : ' '}${cnt} ${trunc(def.name, 19).padEnd(19, ' ')} ${stats}`;
        ctx.fillStyle = focused ? '#ffffff' : (item.inDeck > 0 ? (TAG_COLORS[def.tag] || '#00ff99') : '#55776b');
        ctx.fillText(trunc(line, softChars), splitX + 14, ry);
    }

    // Bottom Inspector Card Preview + ASCII Portrait
    ctx.fillStyle = '#061812';
    ctx.fillRect(12, inspTop, Math.max(2, W - 24), Math.max(2, H - inspTop - 42));
    ctx.strokeStyle = '#00aa77';
    ctx.lineWidth = 2;
    ctx.strokeRect(12, inspTop, Math.max(2, W - 24), Math.max(2, H - inspTop - 42));

    const activeId = ed.pane === 'hw'
        ? (hwList[ed.hwIndex] && hwList[ed.hwIndex].id)
        : (softList[ed.softIndex] && softList[ed.softIndex].id);
    const activeDef = activeId ? getCardDef(activeId) : null;

    if (activeDef) {
        const isHw = !!activeDef.slot;
        const col = isHw ? TAG_COLORS.HW : (TAG_COLORS[activeDef.tag] || '#00ff99');
        let descX = 24;
        if (W >= 640) {
            drawAsciiPortrait(ctx, activeDef.art, 22, inspTop + 14, 152, 90, col);
            descX = 190;
        }
        const dChars = Math.max(20, Math.floor((W - descX - 24) / 9.7));
        ctx.font = MONO_16;
        ctx.textAlign = 'left';
        ctx.fillStyle = col;
        const meta = isHw
            ? `[${activeDef.slot.toUpperCase()} HARDWARE COMPONENT]`
            : `[${activeDef.tag}]  Disk: ${activeDef.kb} KB · Install: ${activeDef.install} cy · RAM: ${activeDef.ram} MB`;
        ctx.fillText(trunc(`${activeDef.name}  —  ${meta}`, dChars), descX, inspTop + 32);

        ctx.fillStyle = '#d4f7ea';
        const dLines = wrapLines(activeDef.desc, dChars, 2);
        dLines.forEach((ln, i) => ctx.fillText(ln, descX, inspTop + 58 + i * 22));

        ctx.fillStyle = '#77bbaa';
        ctx.fillText(trunc(`"${activeDef.flavor}"`, dChars), descX, inspTop + 108);
    }

    // Footer Controls
    ctx.font = MONO_16;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#00cc88';
    const foot = '[TAB] HW/Soft   [ARROWS] Navigate/Adjust   [SPACE] Equip/Toggle   [R] Starter Preset   [D/ESC] Save & Back';
    ctx.fillText(trunc(foot, Math.max(24, Math.floor((W - 24) / 9.7))), midX, H - 18);

    ctx.restore();
}

// --- PAUSE-MENU ARCHIVED LOGS READER ([ESC] -> [G], BL-029) ------------------------
export function drawLogArchive(ctx, canvas, arch) {
    if (!arch) return;
    const W = canvas.width;
    const H = canvas.height;
    const midX = Math.floor(W / 2);

    ctx.save();
    ctx.shadowBlur = 0;
    ctx.textBaseline = 'alphabetic';

    ctx.fillStyle = '#02090c';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#9adfff';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, Math.max(2, W - 16), Math.max(2, H - 16));

    ctx.font = PIXEL_16;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#9adfff';
    ctx.fillText(`=== SYSTEM DIAGNOSTIC // ARCHIVED LOGS (${arch.entries.length}/${arch.total}) ===`, midX, 42);

    const splitX = Math.floor(W * 0.38);
    ctx.strokeStyle = '#2d5c73';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(12, 62);
    ctx.lineTo(W - 12, 62);
    ctx.moveTo(splitX, 62);
    ctx.lineTo(splitX, H - 46);
    ctx.stroke();

    const entries = arch.entries || [];
    const sel = Math.max(0, Math.min(arch.index || 0, Math.max(0, entries.length - 1)));
    const leftChars = Math.max(12, Math.floor((splitX - 28) / 9.7));

    ctx.font = MONO_16;
    ctx.textAlign = 'left';
    for (let i = 0; i < entries.length; i++) {
        const ey = 92 + i * 28;
        if (ey > H - 62) break;
        const focused = i === sel;
        if (focused) {
            ctx.fillStyle = '#0c2736';
            ctx.fillRect(14, ey - 17, Math.max(2, splitX - 22), 24);
        }
        ctx.fillStyle = focused ? '#ffffff' : '#7ec4e6';
        ctx.fillText(trunc(`${focused ? '>' : ' '} ${entries[i].title}`, leftChars), 18, ey);
    }

    const active = entries[sel];
    if (active) {
        const rightX = splitX + 18;
        const rightChars = Math.max(18, Math.floor((W - rightX - 22) / 9.7));
        ctx.fillStyle = '#ffd24d';
        ctx.fillText(trunc(active.title.toUpperCase(), rightChars), rightX, 94);

        let ry = 130;
        for (const para of (active.lines || [])) {
            const wrapped = wrapLines(para, rightChars, 6);
            ctx.fillStyle = '#dff5ff';
            for (const wl of wrapped) {
                if (ry < H - 64) {
                    ctx.fillText(wl, rightX, ry);
                    ry += 24;
                }
            }
            ry += 14;
        }
    }

    ctx.font = MONO_16;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#7ec4e6';
    ctx.fillText('[UP / DOWN] Select Log     [G / ESC] Back to System Diagnostic', midX, H - 18);

    ctx.restore();
}
