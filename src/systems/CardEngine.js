// BATCH COMPILE — Pure Headless State Machine & Deck Validator.
//
// Zero DOM / Canvas dependencies so every rule (Disk KB cap, Install Queue & 99% LOW RAM
// hang, [BLOAT] On-Close traps vs Force-Quit, stochastic d4 ROT rolls & SEGFAULTs,
// Hardware passives, and AI opponent turns) can be unit-tested deterministically.

import {
    HARDWARE_CARDS,
    SOFTWARE_CARDS,
    PLAYER_STARTER_HARDWARE,
    PLAYER_STARTER_DECK,
    CARD_OPPONENTS,
} from '../content/cards.js';

export const MIN_DECK_CARDS = 8;
export const MAX_HAND_SIZE = 6;
export const MAX_COPIES_PER_CARD = 3;
export const WIN_COMPILE = 100;

export function resolveHardware(hwIds = {}) {
    const cpu = HARDWARE_CARDS[hwIds.cpu] || HARDWARE_CARDS[PLAYER_STARTER_HARDWARE.cpu];
    const ram = HARDWARE_CARDS[hwIds.ram] || HARDWARE_CARDS[PLAYER_STARTER_HARDWARE.ram];
    const drive = HARDWARE_CARDS[hwIds.drive] || HARDWARE_CARDS[PLAYER_STARTER_HARDWARE.drive];
    const bus = (hwIds.bus && HARDWARE_CARDS[hwIds.bus]) ? HARDWARE_CARDS[hwIds.bus] : null;
    return { cpu, ram, drive, bus };
}

export function computeDeckKB(deckIds = []) {
    let kb = 0;
    for (const id of deckIds) {
        const def = SOFTWARE_CARDS[id];
        if (def) kb += def.kb;
    }
    return kb;
}

export function countCards(cardIds = []) {
    const counts = {};
    for (const id of cardIds) {
        counts[id] = (counts[id] || 0) + 1;
    }
    return counts;
}

export function validateLoadout(hwIds, deckIds, ownedSoftware = null, ownedHardware = null) {
    const hw = resolveHardware(hwIds);
    if (ownedHardware) {
        const hwSet = new Set(ownedHardware);
        for (const slot of ['cpu', 'ram', 'drive', 'bus']) {
            const pick = hwIds && hwIds[slot];
            if (pick && !hwSet.has(pick)) {
                return { valid: false, kb: computeDeckKB(deckIds), cap: hw.drive.diskCap, reason: `UNOWNED HARDWARE: ${pick}` };
            }
        }
    }
    const cleanDeck = (deckIds || []).filter(id => SOFTWARE_CARDS[id] && !SOFTWARE_CARDS[id].tokenOnly);
    const kb = computeDeckKB(cleanDeck);
    const cap = hw.drive.diskCap;
    if (cleanDeck.length < MIN_DECK_CARDS) {
        return {
            valid: false,
            kb,
            cap,
            count: cleanDeck.length,
            reason: `NEED >= ${MIN_DECK_CARDS} PROGRAMS (${cleanDeck.length}/${MIN_DECK_CARDS})`,
        };
    }
    if (kb > cap) {
        return {
            valid: false,
            kb,
            cap,
            count: cleanDeck.length,
            reason: `DISK OVERFLOW: ${kb} / ${cap} KB`,
        };
    }
    const deckCounts = countCards(cleanDeck);
    for (const [id, n] of Object.entries(deckCounts)) {
        if (n > MAX_COPIES_PER_CARD) {
            return { valid: false, kb, cap, count: cleanDeck.length, reason: `MAX ${MAX_COPIES_PER_CARD}x PER PROGRAM` };
        }
        if (ownedSoftware) {
            const ownedCounts = countCards(ownedSoftware);
            if (n > (ownedCounts[id] || 0)) {
                return { valid: false, kb, cap, count: cleanDeck.length, reason: `NOT ENOUGH COPIES: ${SOFTWARE_CARDS[id].name}` };
            }
        }
    }
    return { valid: true, kb, cap, count: cleanDeck.length, reason: 'LOADOUT READY' };
}

export function ensureValidPlayerLoadout(unlocked) {
    const hwIds = Object.assign({}, PLAYER_STARTER_HARDWARE, (unlocked && unlocked.equippedHardware) || {});
    const deckIds = Array.isArray(unlocked && unlocked.equippedDeck) && unlocked.equippedDeck.length
        ? [...unlocked.equippedDeck]
        : [...PLAYER_STARTER_DECK];
    const check = validateLoadout(hwIds, deckIds);
    if (check.valid) return { hardware: hwIds, deck: deckIds };
    return { hardware: { ...PLAYER_STARTER_HARDWARE }, deck: [...PLAYER_STARTER_DECK] };
}

function shuffleInPlace(arr, rng) {
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        const tmp = arr[i];
        arr[i] = arr[j];
        arr[j] = tmp;
    }
    return arr;
}

function makeRig(side, name, hwIds, deckIds, rng) {
    const hardware = resolveHardware(hwIds);
    const drivePile = shuffleInPlace([...deckIds], rng);
    return {
        side,
        name,
        compile: 0,
        rot: 0,
        hardware,
        maxRam: hardware.ram.maxRam,
        queueSlots: hardware.drive.queueSlots,
        launchesLeft: hardware.cpu.launches,
        launchesUsedThisCy: 0,
        hand: [],
        drivePile,
        discardPile: [],
        ram: [],
        queue: [],
    };
}

export function usedRam(rig) {
    let used = 0;
    for (const p of rig.ram) used += p.mb;
    return used;
}

export function freeRam(rig) {
    return Math.max(0, rig.maxRam - usedRam(rig));
}

export function processLiveRate(match, side, proc) {
    if (proc.isBloat) return 0;
    if (proc.bitFlipped) return 0;
    const def = SOFTWARE_CARDS[proc.cardId];
    if (!def) return 0;
    const rig = match.rigs[side];
    const enemy = match.rigs[side === 'local' ? 'remote' : 'local'];
    let rate = (def.rate || 0) + (proc.bonusRate || 0);
    if (def.bonusIfEnemyBloat && enemy.ram.some(p => p.isBloat)) {
        rate += def.bonusIfEnemyBloat;
    }
    if (def.evenCycleBonus && match.cycle % 2 === 0) {
        rate += def.evenCycleBonus;
    }
    if (def.cleanBonus && rig.rot === 0) {
        rate += def.cleanBonus;
    }
    if (def.perEnemyRotBonus) {
        rate += Math.min(8, enemy.rot * def.perEnemyRotBonus);
    }
    return Math.max(0, rate);
}

function logEvent(match, msg) {
    match.logs.push(msg);
    if (match.logs.length > 24) match.logs.shift();
    match.lastEvent = msg;
    if (Array.isArray(match.feed)) {
        match.feed.push({ kind: 'sys', text: `>> ${msg}` });
    }
}

export function pushBark(match, text) {
    if (!text) return;
    match.bark = text;
    if (!match.tutorial && Array.isArray(match.feed)) {
        match.feed.push({ kind: 'bark', text });
    }
}

export function drainMatchFeed(match) {
    if (!match || !Array.isArray(match.feed)) return [];
    const out = match.feed.splice(0, match.feed.length);
    return out;
}

function checkWin(match) {
    if (match.winner) return true;
    if (match.rigs.local.compile >= WIN_COMPILE && match.rigs.remote.compile >= WIN_COMPILE) {
        // Active turn rig wins ties; otherwise higher %.
        match.winner = match.rigs.local.compile >= match.rigs.remote.compile ? 'local' : 'remote';
    } else if (match.rigs.local.compile >= WIN_COMPILE) {
        match.winner = 'local';
    } else if (match.rigs.remote.compile >= WIN_COMPILE) {
        match.winner = 'remote';
    }
    if (match.winner) {
        match.rigs[match.winner].compile = Math.min(WIN_COMPILE, match.rigs[match.winner].compile);
        const opp = CARD_OPPONENTS[match.opponentId];
        logEvent(match, `${match.rigs[match.winner].name} REACHED 100% COMPILE!`);
        if (opp && opp.barks) {
            if (match.winner === 'local') {
                const lines = match.alreadyBeat ? (opp.barks.rematchWin || opp.barks.win) : opp.barks.win;
                const line = Array.isArray(lines) ? lines[0] : lines;
                match.bark = line;
                if (Array.isArray(match.feed) && line) match.feed.push({ kind: 'bark', text: line });
            } else {
                const lines = opp.barks.lose;
                const line = Array.isArray(lines) ? lines[0] : lines;
                match.bark = line;
                if (Array.isArray(match.feed) && line) match.feed.push({ kind: 'bark', text: line });
            }
        }
        return true;
    }
    return false;
}

function addCompile(match, side, delta) {
    const rig = match.rigs[side];
    rig.compile = Math.max(0, rig.compile + delta);
    checkWin(match);
}

export function drawCards(match, side, count) {
    const rig = match.rigs[side];
    let drawn = 0;
    for (let i = 0; i < count; i++) {
        if (rig.hand.length >= MAX_HAND_SIZE) break;
        if (rig.drivePile.length === 0 && rig.discardPile.length > 0) {
            rig.drivePile = shuffleInPlace([...rig.discardPile], match.rng);
            rig.discardPile = [];
            rig.rot += 1;
            logEvent(match, `${rig.name} RE-INDEXED DRIVE (+1 ROT disk wear).`);
        }
        if (rig.drivePile.length === 0) break;
        rig.hand.push(rig.drivePile.pop());
        drawn++;
    }
    return drawn;
}

function spawnBloatGhost(match, ownerSide) {
    const targetSide = ownerSide === 'local' ? 'remote' : 'local';
    const targetRig = match.rigs[targetSide];
    if (freeRam(targetRig) < 2) return;
    targetRig.ram.push({
        uid: match.nextUid++,
        cardId: 'ping_flood',
        name: 'COIL_ECHO.BLOAT',
        mb: 2,
        tag: 'BLOAT',
        isBloat: true,
        ownerSide,
        trapKind: 'victim_rot',
        trapVal: 1,
        trapText: 'Victim takes +1 ROT',
        faults: 0,
        bitFlipped: false,
        bonusRate: 0,
        tokenOnly: true,
    });
    logEvent(match, `SUBFLOOR_COIL uploaded 2 MB COIL_ECHO [BLOAT] to ${targetRig.name}!`);
}

function crashProcess(match, side, procIdx, reason = 'SEGFAULT') {
    const rig = match.rigs[side];
    const [proc] = rig.ram.splice(procIdx, 1);
    if (!proc) return;
    const def = SOFTWARE_CARDS[proc.cardId];
    if (!proc.tokenOnly && def && !def.tokenOnly) {
        const ownerRig = match.rigs[proc.ownerSide || side];
        ownerRig.discardPile.push(proc.cardId);
    }
    logEvent(match, `${reason}: ${proc.name} crashed out of ${rig.name} RAM!`);
    if (def && def.onCrashSelfCompile && !proc.isBloat) {
        addCompile(match, side, def.onCrashSelfCompile);
        logEvent(match, `${proc.name} crash payout: +${def.onCrashSelfCompile}% Compile!`);
    }
    if (!proc.isBloat && rig.hardware.bus && rig.hardware.bus.passiveId === 'segfault_ghost') {
        spawnBloatGhost(match, side);
    }
}

function bootProgramIntoRam(match, ownerSide, cardId) {
    const def = SOFTWARE_CARDS[cardId];
    if (!def) return false;
    const ownerRig = match.rigs[ownerSide];
    const enemySide = ownerSide === 'local' ? 'remote' : 'local';
    const enemyRig = match.rigs[enemySide];

    if (def.tag === 'BLOAT') {
        if (freeRam(enemyRig) < def.ram) return false;
        enemyRig.ram.push({
            uid: match.nextUid++,
            cardId,
            name: def.bloatName || def.name,
            mb: def.ram,
            tag: 'BLOAT',
            isBloat: true,
            ownerSide,
            trapKind: def.trapKind || 'victim_lose_compile',
            trapVal: def.trapVal || 3,
            trapText: def.trapText || 'Trap fires on free dismiss',
            faults: 0,
            bitFlipped: false,
            bonusRate: 0,
            tokenOnly: !!def.tokenOnly,
        });
        if (def.lagEnemyQueueOnBoot && enemyRig.queue.length > 0) {
            enemyRig.queue[0].target += def.lagEnemyQueueOnBoot;
            logEvent(match, `${def.name} lagged ${enemyRig.name}'s Queue +${def.lagEnemyQueueOnBoot} cy!`);
        }
        const opp = CARD_OPPONENTS[match.opponentId];
        logEvent(match, `${ownerRig.name} uploaded ${def.name} (${def.ram} MB [BLOAT]) to ${enemyRig.name}!`);
        if (ownerSide === 'remote' && opp && opp.barks && opp.barks.bloat) {
            pushBark(match, opp.barks.bloat);
        }
        return true;
    }

    if (freeRam(ownerRig) < def.ram) return false;
    const proc = {
        uid: match.nextUid++,
        cardId,
        name: def.name,
        mb: def.ram,
        tag: def.tag,
        isBloat: false,
        ownerSide,
        faults: def.selfFaultOnBoot || 0,
        bitFlipped: false,
        bonusRate: 0,
        tokenOnly: !!def.tokenOnly,
    };
    ownerRig.ram.push(proc);
    logEvent(match, `${ownerRig.name} booted ${def.name} (${def.ram} MB).`);

    if (def.scrubRotOnBoot) {
        ownerRig.rot = Math.max(0, ownerRig.rot - def.scrubRotOnBoot);
    }
    if (def.drawOnBoot) {
        drawCards(match, ownerSide, def.drawOnBoot);
    }
    if (def.hasteQueueOnBoot && ownerRig.queue.length > 0) {
        ownerRig.queue[0].progress += def.hasteQueueOnBoot;
    }
    if (def.enemyRotOnBoot) {
        enemyRig.rot += def.enemyRotOnBoot;
    }
    if (def.selfRotOnBoot) {
        ownerRig.rot += def.selfRotOnBoot;
    }
    return true;
}

export function tryBootReadyQueue(match, primarySide = 'local') {
    const order = primarySide === 'local' ? ['local', 'remote'] : ['remote', 'local'];
    let changed = true;
    let guard = 0;
    while (changed && guard < 16 && !match.winner) {
        changed = false;
        guard++;
        for (const side of order) {
            const rig = match.rigs[side];
            for (let i = 0; i < rig.queue.length; i++) {
                const item = rig.queue[i];
                if (item.progress < item.target) continue;
                if (bootProgramIntoRam(match, side, item.cardId)) {
                    rig.queue.splice(i, 1);
                    i--;
                    changed = true;
                } else {
                    item.hungLowRam = true;
                }
            }
        }
    }
}

export function beginTurn(match, side, isOpeningTurn = false) {
    if (match.winner) return;
    match.turn = side;
    const rig = match.rigs[side];
    rig.launchesLeft = rig.hardware.cpu.launches;
    rig.launchesUsedThisCy = 0;

    // 1. Advance Install Queue (unless Pagefile Swap Thrash >8MB is active).
    const thrashing = rig.hardware.ram.passiveId === 'swap_thrash' && usedRam(rig) > 8;
    if (thrashing && rig.queue.length > 0) {
        logEvent(match, `${rig.name} SWAP THRASH (>8 MB): Install Queue paused!`);
    } else {
        for (const item of rig.queue) {
            item.progress += 1;
        }
    }
    tryBootReadyQueue(match, side);

    // 2. Read Head (Draw 1 card from Cycle 2 onward so Cycle 1 stays at openingHand).
    if (!isOpeningTurn && match.cycle >= 2) {
        drawCards(match, side, 1);
    }
}

export function createMatch(playerLoadout, opponentId = 'bite', opts = {}) {
    const rng = opts.rng || Math.random;
    const isTutorial = !!opts.tutorial;
    const opp = CARD_OPPONENTS[opponentId] || CARD_OPPONENTS.bite;
    const pHw = isTutorial
        ? PLAYER_STARTER_HARDWARE
        : ((playerLoadout && playerLoadout.hardware) || PLAYER_STARTER_HARDWARE);
    const pDeck = isTutorial
        ? PLAYER_STARTER_DECK
        : ((playerLoadout && playerLoadout.deck && playerLoadout.deck.length >= MIN_DECK_CARDS)
            ? playerLoadout.deck
            : PLAYER_STARTER_DECK);

    const match = {
        opponentId: opp.id,
        opponentTitle: opp.title,
        opponentStyle: opp.style,
        ante: opts.ante || 0,
        alreadyBeat: !!opts.alreadyBeat,
        tutorial: isTutorial,
        tauntIdx: 0,
        shuntUsed: false,
        cycle: 1,
        turn: 'local',
        winner: null,
        nextUid: 1,
        rng,
        logs: [],
        feed: [],
        lastEvent: 'RIBBON LINK ESTABLISHED — RACE TO 100% COMPILE.',
        bark: (opp.barks && opp.barks.open) || '',
        rigs: {
            local: makeRig('local', 'LOCAL RIG', pHw, pDeck, rng),
            remote: makeRig('remote', opp.name, opp.hardware, opp.deck, rng),
        },
    };

    if (!isTutorial && opp.barks && opp.barks.open) {
        match.feed.push({ kind: 'bark', text: opp.barks.open });
    }

    // Pre-match Hardware passives (e.g. 2-Bit's pre-loaded NEON_SIGN.SCR).
    for (const side of ['local', 'remote']) {
        const rig = match.rigs[side];
        if (rig.hardware.ram.passiveId === 'preloaded_neon') {
            bootProgramIntoRam(match, side, 'neon_sign_token');
        }
        if (!isTutorial) {
            drawCards(match, side, rig.hardware.drive.openingHand || 4);
        }
    }

    if (isTutorial) {
        match.rigs.local.hand = ['hello_world', 'cron_worker', 'task_kill', 'turbo_macro'];
        match.rigs.local.drivePile = ['heavy_linker', 'cron_worker', 'disk_cleanup', 'ping_flood', 'hello_world', 'task_kill'];
        match.rigs.remote.hand = ['packet_scalper', 'shareware_nag', 'cracked_wizard', 'bulk_upload'];
        match.rigs.remote.drivePile = ['golden_chute', 'siphon_tap', 'fast_buck', 'packet_scalper'];
    }

    beginTurn(match, 'local', true);
    return match;
}

function executeInstant(match, side, def, opts = {}) {
    const rig = match.rigs[side];
    const enemySide = side === 'local' ? 'remote' : 'local';
    const enemy = match.rigs[enemySide];

    switch (def.instant) {
        case 'task_kill': {
            const bloats = rig.ram.filter(p => p.isBloat);
            const wantLag = opts.targetMode === 'lag' || (bloats.length === 0 && enemy.queue.length > 0);
            if (wantLag && enemy.queue.length > 0) {
                const qItem = (opts.targetUid && enemy.queue.find(q => q.uid === opts.targetUid)) || enemy.queue[0];
                qItem.target += 1;
                const qDef = SOFTWARE_CARDS[qItem.cardId];
                logEvent(match, `TASK_KILL lagged ${qDef ? qDef.name : 'enemy install'} (+1 cy)!`);
            } else if (bloats.length > 0) {
                const target = (opts.targetUid && bloats.find(b => b.uid === opts.targetUid))
                    || bloats.slice().sort((a, b) => b.mb - a.mb)[0];
                const idx = rig.ram.indexOf(target);
                rig.ram.splice(idx, 1);
                if (!target.tokenOnly) {
                    const sender = match.rigs[target.ownerSide || enemySide];
                    sender.discardPile.push(target.cardId);
                }
                logEvent(match, `TASK_KILL purged ${target.name} cleanly (Trap bypassed)!`);
                tryBootReadyQueue(match, side);
            } else {
                addCompile(match, side, 4);
                logEvent(match, `TASK_KILL cleared idle threads (+4% Compile).`);
            }
            break;
        }
        case 'turbo_macro': {
            const candidates = rig.ram.filter(p => !p.isBloat);
            if (candidates.length === 0) {
                addCompile(match, side, 6);
                logEvent(match, `TURBO_MACRO overclocked bare bus (+6% Compile).`);
            } else {
                const target = (opts.targetUid && candidates.find(p => p.uid === opts.targetUid))
                    || candidates.slice().sort((a, b) => processLiveRate(match, side, b) - processLiveRate(match, side, a))[0];
                const burst = Math.max(5, processLiveRate(match, side, target));
                addCompile(match, side, burst);
                target.faults += 1;
                logEvent(match, `TURBO_MACRO fired ${target.name} (+${burst}% Compile, +1 Fault)!`);
                if (target.faults >= 2 && !match.winner) {
                    const idx = rig.ram.indexOf(target);
                    if (idx !== -1) crashProcess(match, side, idx, 'SEGFAULT');
                    tryBootReadyQueue(match, side);
                }
            }
            break;
        }
        case 'fast_buck': {
            addCompile(match, side, 8);
            rig.rot += 1;
            logEvent(match, `${rig.name} ran FAST_BUCK (+8% Compile, +1 ROT).`);
            break;
        }
        case 'siphon_tap': {
            const amt = enemy.compile > rig.compile ? 6 : 4;
            const drained = Math.min(enemy.compile, amt);
            enemy.compile -= drained;
            addCompile(match, side, amt);
            logEvent(match, `${rig.name} siphoned +${amt}% Compile (${enemy.name} -${drained}%)!`);
            break;
        }
        case 'fork_burst': {
            const friendlyCount = rig.ram.filter(p => !p.isBloat).length;
            const gain = Math.max(5, friendlyCount * 4);
            addCompile(match, side, gain);
            logEvent(match, `FORK_BURST multiplied ${friendlyCount} process(es) (+${gain}% Compile)!`);
            break;
        }
        case 'raw_write': {
            addCompile(match, side, 11);
            enemy.rot += 3;
            rig.rot += 2;
            logEvent(match, `RAW_WRITE: +11% Compile, +3 enemy ROT, +2 self ROT!`);
            break;
        }
        default:
            addCompile(match, side, 4);
            break;
    }
}

export function launchCard(match, side, handIdx, opts = {}) {
    if (match.winner) return { ok: false, reason: 'MATCH OVER' };
    if (match.turn !== side) return { ok: false, reason: 'NOT YOUR CYCLE' };
    const rig = match.rigs[side];
    if (rig.launchesLeft < 1) return { ok: false, reason: 'NO LAUNCHES LEFT — PRESS [E] END CYCLE' };
    if (handIdx < 0 || handIdx >= rig.hand.length) return { ok: false, reason: 'INVALID CARD' };

    const cardId = rig.hand[handIdx];
    const def = SOFTWARE_CARDS[cardId];
    if (!def) return { ok: false, reason: 'CORRUPT CARD ID' };

    const enemySide = side === 'local' ? 'remote' : 'local';
    const enemyRig = match.rigs[enemySide];

    // Validate capacity BEFORE spending the Launch action!
    if (def.install === 0 && def.ram === 0 && def.instant) {
        rig.hand.splice(handIdx, 1);
        rig.discardPile.push(cardId);
        executeInstant(match, side, def, opts);
    } else if (def.install === 0) {
        const targetRig = def.tag === 'BLOAT' ? enemyRig : rig;
        if (freeRam(targetRig) >= def.ram) {
            rig.hand.splice(handIdx, 1);
            bootProgramIntoRam(match, side, cardId);
            tryBootReadyQueue(match, side);
        } else if (rig.queue.length < rig.queueSlots) {
            rig.hand.splice(handIdx, 1);
            rig.queue.push({
                uid: match.nextUid++,
                cardId,
                progress: 0,
                target: 0,
                hungLowRam: true,
            });
            logEvent(match, `${def.name} queued at 99% — LOW RAM (free ${def.ram} MB to finish boot).`);
        } else {
            return {
                ok: false,
                reason: def.tag === 'BLOAT'
                    ? 'REMOTE RAM & YOUR QUEUE FULL'
                    : `LOW RAM (NEED ${def.ram} MB) — END TASK [X] FIRST`,
            };
        }
    } else {
        if (rig.queue.length >= rig.queueSlots) {
            return { ok: false, reason: `INSTALL QUEUE FULL (${rig.queueSlots}/${rig.queueSlots})` };
        }
        rig.hand.splice(handIdx, 1);
        rig.queue.push({
            uid: match.nextUid++,
            cardId,
            progress: 0,
            target: def.install,
            hungLowRam: false,
        });
        logEvent(match, `${rig.name} mounted ${def.name} in Install Queue (${def.install} cy).`);
    }

    rig.launchesLeft -= 1;
    rig.launchesUsedThisCy += 1;

    // CPU Launch passives
    if (rig.hardware.cpu.passiveId === 'hot_solder' && def.install === 0 && !match.winner) {
        addCompile(match, side, 3);
        logEvent(match, `HOT SOLDER (+3% Compile on 0-cy Launch)!`);
    }
    if (rig.hardware.cpu.passiveId === 'dual_scorch' && rig.launchesUsedThisCy === 2 && !match.winner) {
        rig.rot += 2;
        logEvent(match, `SCORCHED OC: 2nd Launch injected +2 ROT!`);
    }

    checkWin(match);
    return { ok: true };
}

function fireBloatTrap(match, victimSide, proc) {
    const victim = match.rigs[victimSide];
    const ownerSide = proc.ownerSide || (victimSide === 'local' ? 'remote' : 'local');
    const owner = match.rigs[ownerSide];
    switch (proc.trapKind) {
        case 'owner_gain_compile':
            addCompile(match, ownerSide, proc.trapVal);
            logEvent(match, `TRAP FIRED (${proc.name}): ${owner.name} gained +${proc.trapVal}% Compile!`);
            break;
        case 'victim_lose_compile':
            victim.compile = Math.max(0, victim.compile - proc.trapVal);
            logEvent(match, `TRAP FIRED (${proc.name}): ${victim.name} lost -${proc.trapVal}% Compile!`);
            break;
        case 'victim_rot':
            victim.rot += proc.trapVal;
            logEvent(match, `TRAP FIRED (${proc.name}): ${victim.name} took +${proc.trapVal} ROT!`);
            break;
        case 'lag_queue':
            if (victim.queue.length > 0) victim.queue[0].target += proc.trapVal;
            drawCards(match, ownerSide, 1);
            logEvent(match, `TRAP FIRED (${proc.name}): Queue lagged +1 cy & ${owner.name} drew 1!`);
            break;
        default:
            break;
    }
}

// mode: 'voluntary' | 'dismiss' (free bloat dismiss, triggers trap) | 'force' (1 Launch, skips trap)
export function closeProcess(match, side, procUid, mode = 'voluntary') {
    if (match.winner) return { ok: false, reason: 'MATCH OVER' };
    if (match.turn !== side) return { ok: false, reason: 'NOT YOUR CYCLE' };
    const rig = match.rigs[side];
    const idx = rig.ram.findIndex(p => p.uid === procUid);
    if (idx === -1) return { ok: false, reason: 'PROCESS NOT IN YOUR RAM' };
    const proc = rig.ram[idx];

    if (proc.isBloat) {
        if (mode === 'force') {
            if (rig.launchesLeft < 1) {
                return { ok: false, reason: 'NEED 1 LAUNCH TO FORCE-QUIT (OR [X] DISMISS WITH TRAP)' };
            }
            rig.launchesLeft -= 1;
            rig.ram.splice(idx, 1);
            if (!proc.tokenOnly) {
                const owner = match.rigs[proc.ownerSide || (side === 'local' ? 'remote' : 'local')];
                owner.discardPile.push(proc.cardId);
            }
            logEvent(match, `${rig.name} Force-Quit ${proc.name} cleanly (1 Launch spent).`);
        } else {
            rig.ram.splice(idx, 1);
            if (!proc.tokenOnly) {
                const owner = match.rigs[proc.ownerSide || (side === 'local' ? 'remote' : 'local')];
                owner.discardPile.push(proc.cardId);
            }
            fireBloatTrap(match, side, proc);
        }
        tryBootReadyQueue(match, side);
        checkWin(match);
        return { ok: true };
    }

    // Friendly process voluntary END TASK (always 0 Launches).
    rig.ram.splice(idx, 1);
    const def = SOFTWARE_CARDS[proc.cardId];
    if (!proc.tokenOnly && def && !def.tokenOnly) {
        rig.discardPile.push(proc.cardId);
    }
    logEvent(match, `${rig.name} closed ${proc.name} (+${proc.mb} MB freed).`);
    if (def && def.onCloseSelfCompile) {
        addCompile(match, side, def.onCloseSelfCompile);
        logEvent(match, `${proc.name} On-Close burst: +${def.onCloseSelfCompile}% Compile!`);
    }
    tryBootReadyQueue(match, side);
    checkWin(match);
    return { ok: true };
}

export function performLiveShunt(match) {
    if (match.winner) return { ok: false, reason: 'MATCH OVER' };
    if (match.turn !== 'local') return { ok: false, reason: 'NOT YOUR CYCLE' };
    if (match.ante <= 0) return { ok: false, reason: 'LIVE SHUNT ONLY ACTIVE IN ANTE BOUTS' };
    if (match.shuntUsed) return { ok: false, reason: 'LIVE SHUNT ALREADY USED THIS MATCH' };
    match.shuntUsed = true;
    addCompile(match, 'local', 10);
    logEvent(match, 'EMERGENCY LIVE SHUNT: Shed 3 real tail segments -> +10% Compile!');
    return { ok: true };
}

function resolveRotStep(match, side) {
    const rig = match.rigs[side];
    if (rig.rot <= 0 || match.winner) return;

    // 0x00_TAIL_EATER.SYS mythic override: converts self ROT into +5% Compile/stack!
    if (rig.ram.some(p => !p.isBloat && SOFTWARE_CARDS[p.cardId] && SOFTWARE_CARDS[p.cardId].invertSelfRot)) {
        const harvested = Math.min(rig.rot, 6);
        const gain = harvested * 5;
        rig.rot = Math.max(0, rig.rot - 1);
        addCompile(match, side, gain);
        logEvent(match, `0x00_TAIL_EATER ate ${harvested} ROT -> +${gain}% Compile!`);
        return;
    }

    const opp = CARD_OPPONENTS[match.opponentId];
    if (opp && opp.barks && opp.barks.rot && rig.rot >= 2) {
        pushBark(match, opp.barks.rot);
    }

    const stacks = rig.rot;
    let eccShieldAvail = rig.hardware.ram.passiveId === 'ecc_interest';

    for (let i = 0; i < stacks; i++) {
        if (match.winner || rig.rot <= 0) break;
        if (eccShieldAvail) {
            eccShieldAvail = false;
            rig.rot = Math.max(0, rig.rot - 1);
            logEvent(match, `${rig.name} ECC RAM scrubbed 1st ROT roll!`);
            continue;
        }
        const roll = 1 + Math.floor(match.rng() * 4);
        const targets = rig.ram.filter(p => !p.isBloat);
        if (roll === 1) {
            logEvent(match, `${rig.name} ROT d4=[1]: Static hiss (ROT persists).`);
        } else if (roll === 2) {
            rig.compile = Math.max(0, rig.compile - 4);
            rig.rot = Math.max(0, rig.rot - 1);
            logEvent(match, `${rig.name} ROT d4=[2]: Buffer chew (-4% Compile, -1 ROT).`);
        } else if (roll === 3) {
            rig.rot = Math.max(0, rig.rot - 1);
            if (targets.length > 0) {
                const pick = targets[Math.floor(match.rng() * targets.length)];
                pick.bitFlipped = true;
                logEvent(match, `${rig.name} ROT d4=[3]: Bit-flip muted ${pick.name} next cy (-1 ROT)!`);
            } else {
                rig.compile = Math.max(0, rig.compile - 2);
                logEvent(match, `${rig.name} ROT d4=[3]: Stray bit-flip (-2% Compile, -1 ROT).`);
            }
        } else {
            // roll === 4: Heap Fault (ROT does NOT decay!)
            if (targets.length > 0) {
                const pick = targets[Math.floor(match.rng() * targets.length)];
                pick.faults += 1;
                if (pick.faults >= 2) {
                    const idx = rig.ram.indexOf(pick);
                    if (idx !== -1) crashProcess(match, side, idx, 'ROT d4=[4] SEGFAULT');
                    tryBootReadyQueue(match, side);
                } else {
                    logEvent(match, `${rig.name} ROT d4=[4]: Heap Fault on ${pick.name} (1/2 Faults, ROT stays)!`);
                }
            } else {
                rig.compile = Math.max(0, rig.compile - 3);
                logEvent(match, `${rig.name} ROT d4=[4]: Unhandled bus fault (-3% Compile, ROT stays)!`);
            }
        }
    }
}

export function endCycle(match) {
    if (match.winner) return;
    const side = match.turn;
    const rig = match.rigs[side];
    const enemySide = side === 'local' ? 'remote' : 'local';
    const enemy = match.rigs[enemySide];

    // 1. Hardware End-of-Turn Passives
    if (rig.hardware.cpu.passiveId === 'clean_clock' && rig.rot === 0 && !rig.ram.some(p => p.isBloat)) {
        addCompile(match, side, 2);
    }
    if (rig.hardware.cpu.passiveId === 'hot_solder' && match.cycle >= 5 && match.cycle % 2 === 1) {
        rig.rot += 1;
    }
    if (rig.hardware.ram.passiveId === 'ecc_interest') {
        const interest = Math.min(3, freeRam(rig));
        if (interest > 0) addCompile(match, side, interest);
    }
    if (rig.hardware.bus && rig.hardware.bus.passiveId === 'downbeat_88' && match.cycle % 3 === 0) {
        const workCount = rig.ram.filter(p => !p.isBloat && p.tag === 'WORK').length;
        if (workCount > 0) {
            const bonus = workCount * 3;
            addCompile(match, side, bonus);
            logEvent(match, `SYSCHIME_88 DOWNBEAT: +${bonus}% bonus Compile!`);
        }
    }
    if (match.winner) return;

    // 2. Active RAM Process Ticks
    let totalTickGain = 0;
    for (const proc of [...rig.ram]) {
        if (match.winner) break;
        if (proc.isBloat) continue;
        const def = SOFTWARE_CARDS[proc.cardId];
        if (!def) continue;

        if (proc.bitFlipped) {
            proc.bitFlipped = false;
            logEvent(match, `${proc.name} recovered from Bit-Flip (0% this cy).`);
        } else {
            const rate = processLiveRate(match, side, proc);
            if (rate > 0) {
                totalTickGain += rate;
                addCompile(match, side, rate);
            }
            if (def.compoundPerCy) {
                proc.bonusRate = (proc.bonusRate || 0) + def.compoundPerCy;
            }
        }

        if (def.scrubRotPerCy) {
            rig.rot = Math.max(0, rig.rot - def.scrubRotPerCy);
        }
        if (def.healFaultPerCy) {
            const hurt = rig.ram.find(p => !p.isBloat && p.faults > 0);
            if (hurt) hurt.faults -= 1;
        }
        if (def.hasteQueuePerCy && rig.queue.length > 0) {
            rig.queue[0].progress += def.hasteQueuePerCy;
            tryBootReadyQueue(match, side);
        }
        if (def.bothRotPerCy) {
            rig.rot += def.bothRotPerCy;
            enemy.rot += def.bothRotPerCy;
        }
        if (def.selfRotPerCy) {
            rig.rot += def.selfRotPerCy;
        }
        if (def.enemyRotPerCy) {
            enemy.rot += def.enemyRotPerCy;
        }
    }
    if (totalTickGain > 0 && !match.winner) {
        logEvent(match, `${rig.name} compiled +${totalTickGain}% (${rig.compile}%).`);
    }
    if (checkWin(match)) return;

    // 3. Stochastic ROT Rolls
    resolveRotStep(match, side);
    if (checkWin(match)) return;

    // 4. Advance Turn / Cycle
    if (side === 'local') {
        beginTurn(match, 'remote', match.cycle === 1);
    } else {
        match.cycle += 1;
        beginTurn(match, 'local', false);
    }
}

// --- SMART ARCHETYPE AI FOR REMOTE RIG ----------------------------------------------
function scoreAiCard(match, cardId) {
    const def = SOFTWARE_CARDS[cardId];
    if (!def) return -999;
    const ai = match.rigs.remote;
    const pl = match.rigs.local;
    const fRam = freeRam(ai);

    // Check immediate lethal bursts!
    if (def.instant === 'fast_buck' && ai.compile + 8 >= WIN_COMPILE) return 500;
    if (def.instant === 'raw_write' && ai.compile + 11 >= WIN_COMPILE) return 500;
    if (def.instant === 'siphon_tap') {
        const gain = pl.compile > ai.compile ? 6 : 4;
        if (ai.compile + gain >= WIN_COMPILE) return 500;
        return pl.compile > ai.compile ? 18 : 11;
    }
    if (def.instant === 'turbo_macro') {
        const best = ai.ram.filter(p => !p.isBloat).sort((a, b) => processLiveRate(match, 'remote', b) - processLiveRate(match, 'remote', a))[0];
        if (!best) return ai.compile + 6 >= WIN_COMPILE ? 500 : 7;
        const burst = processLiveRate(match, 'remote', best);
        if (ai.compile + burst >= WIN_COMPILE) return 500;
        const crashBonus = (best.faults === 1 && SOFTWARE_CARDS[best.cardId]?.onCrashSelfCompile) || 0;
        return burst + crashBonus - (best.faults === 1 ? 6 : 1);
    }
    if (def.instant === 'fork_burst') {
        const gain = Math.max(5, ai.ram.filter(p => !p.isBloat).length * 4);
        if (ai.compile + gain >= WIN_COMPILE) return 500;
        return gain + 2;
    }
    if (def.instant === 'task_kill') {
        if (ai.ram.some(p => p.isBloat)) return 32;
        if (pl.queue.length > 0) return 19;
        return 6;
    }
    if (def.instant === 'raw_write') {
        return 21 - ai.rot * 1.5;
    }

    if (def.tag === 'BLOAT') {
        if (freeRam(pl) < def.ram && ai.queue.length >= ai.queueSlots) return -50;
        if (freeRam(pl) < def.ram) return 6;
        return 16 + def.ram * 4 + (pl.queue.length > 0 ? 5 : 0);
    }

    if (def.install > 0 && ai.queue.length >= ai.queueSlots) return -50;
    if (def.install === 0 && fRam < def.ram) return -20;

    const horizon = Math.max(1, 4 - def.install);
    let val = (def.rate || 0) * horizon;
    if (def.compoundPerCy) val += def.compoundPerCy * 3;
    if (def.scrubRotPerCy || def.scrubRotOnBoot) val += ai.rot * 5;
    if (def.enemyRotOnBoot || def.enemyRotPerCy) val += 7;
    if (def.selfRotPerCy || def.selfRotOnBoot) val -= ai.rot * 2;
    return val;
}

export function runAiTurn(match) {
    if (match.winner || match.turn !== 'remote') return;
    const ai = match.rigs.remote;
    const feedBefore = match.feed ? match.feed.length : 0;

    // Scripted Tutorial AI on Cycles 1..3 so every lesson lands cleanly on cue!
    if (match.tutorial && match.cycle <= 3) {
        const wanted = match.cycle === 1 ? 'packet_scalper'
            : match.cycle === 2 ? 'shareware_nag'
            : 'cracked_wizard';
        const wIdx = ai.hand.indexOf(wanted);
        if (wIdx !== -1 && ai.launchesLeft > 0) {
            launchCard(match, 'remote', wIdx);
        }
        if (!match.winner) endCycle(match);
        return;
    }

    // 1. If a ready heavyweight is hung at 99% LOW RAM, free weak friendly processes or mild bloat.
    const hung = ai.queue.find(q => q.hungLowRam && SOFTWARE_CARDS[q.cardId] && SOFTWARE_CARDS[q.cardId].tag !== 'BLOAT');
    if (hung) {
        const needed = SOFTWARE_CARDS[hung.cardId].ram;
        // Close Golden Chute or Hello World first (they even pay compile on close!).
        const closable = ai.ram
            .filter(p => !p.isBloat && (SOFTWARE_CARDS[p.cardId]?.rate || 0) < (SOFTWARE_CARDS[hung.cardId].rate || 0))
            .sort((a, b) => (SOFTWARE_CARDS[a.cardId]?.rate || 0) - (SOFTWARE_CARDS[b.cardId]?.rate || 0));
        while (freeRam(ai) < needed && closable.length > 0 && !match.winner) {
            const victim = closable.shift();
            closeProcess(match, 'remote', victim.uid, 'voluntary');
        }
    }

    // 2. Spend available Launches smartly.
    let safety = 0;
    while (ai.launchesLeft > 0 && !match.winner && safety < 6) {
        safety++;
        // If TASK_KILL is in hand and AI has bloat, play it first!
        const tkIdx = ai.hand.indexOf('task_kill');
        if (tkIdx !== -1 && ai.ram.some(p => p.isBloat)) {
            launchCard(match, 'remote', tkIdx, { targetMode: 'bloat' });
            continue;
        }

        // Score all playable cards in hand.
        let bestIdx = -1;
        let bestScore = -10;
        for (let i = 0; i < ai.hand.length; i++) {
            const sc = scoreAiCard(match, ai.hand[i]);
            if (sc > bestScore) {
                bestScore = sc;
                bestIdx = i;
            }
        }

        // If RAM is choked by player [BLOAT] and hand cards can't fit, Force-Quit bloat!
        const bloats = ai.ram.filter(p => p.isBloat);
        if (bestScore < 5 && bloats.length > 0) {
            closeProcess(match, 'remote', bloats[0].uid, 'force');
            continue;
        }

        if (bestIdx !== -1 && bestScore > 0) {
            const res = launchCard(match, 'remote', bestIdx);
            if (!res.ok) {
                if (bloats.length > 0) {
                    closeProcess(match, 'remote', bloats[0].uid, 'force');
                } else {
                    break;
                }
            }
        } else {
            break;
        }
    }

    if (!match.winner) {
        endCycle(match);
    }

    // Emit rotating smack-talk in #narrative-terminal if no special bloat/rot bark fired this turn.
    if (!match.winner && !match.tutorial && Array.isArray(match.feed)) {
        const hadBark = match.feed.slice(feedBefore).some(e => e.kind === 'bark');
        const opp = CARD_OPPONENTS[match.opponentId];
        const taunts = opp && opp.barks && opp.barks.taunts;
        if (!hadBark && Array.isArray(taunts) && taunts.length > 0 && match.cycle % 2 === 0) {
            const line = taunts[match.tauntIdx % taunts.length];
            match.tauntIdx = (match.tauntIdx || 0) + 1;
            pushBark(match, line);
        }
    }
}
