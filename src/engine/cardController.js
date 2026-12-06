// BATCH COMPILE — Engine Integration Mixin (Match Controller, Pause Deck Editor,
// Wilds Card Pickups, Starter Deck Grant, & Data Mine Slag / Jackpot Drops).
//
// Mixed onto GameEngine.prototype alongside EncounterMethods, BootMethods, and NpcMethods.

import {
    HARDWARE_CARDS,
    SOFTWARE_CARDS,
    PLAYER_STARTER_HARDWARE,
    PLAYER_STARTER_DECK,
    MINE_SLAG_POOL,
    MINE_JACKPOT_POOL,
    CARD_OPPONENTS,
    CARD_TUTORIAL_STEPS,
    getCardDef,
} from '../content/cards.js';
import {
    MAX_COPIES_PER_CARD,
    computeDeckKB,
    countCards,
    validateLoadout,
    ensureValidPlayerLoadout,
    createMatch,
    launchCard,
    closeProcess,
    performLiveShunt,
    endCycle,
    runAiTurn,
    drainMatchFeed,
} from '../systems/CardEngine.js';
import { CARD_WORLD_LINES, ARCHITECT } from '../content/dialogue.js';

export const CardMethods = {

    // --- COLLECTION & STARTER KIT HELPERS -------------------------------------------

    grantCardToCollection(kind, id) {
        const u = this.state.unlocked;
        if (!Array.isArray(u.cardsOwned)) u.cardsOwned = [];
        if (!Array.isArray(u.hardwareOwned)) u.hardwareOwned = [];

        if (kind === 'hardware' || HARDWARE_CARDS[id]) {
            if (!HARDWARE_CARDS[id]) return false;
            if (!u.hardwareOwned.includes(id)) {
                u.hardwareOwned.push(id);
                return true;
            }
            return false;
        }

        if (!SOFTWARE_CARDS[id] || SOFTWARE_CARDS[id].tokenOnly) return false;
        const cur = u.cardsOwned.filter(cid => cid === id).length;
        if (cur >= MAX_COPIES_PER_CARD) return false;
        u.cardsOwned.push(id);
        return true;
    },

    grantStarterDeck() {
        const u = this.state.unlocked;
        if (!Array.isArray(u.cardsOwned)) u.cardsOwned = [];
        if (!Array.isArray(u.hardwareOwned)) u.hardwareOwned = [];

        // Grant starter motherboard components while preserving any Wilds hardware already found.
        for (const hwId of Object.values(PLAYER_STARTER_HARDWARE)) {
            if (hwId && !u.hardwareOwned.includes(hwId)) {
                u.hardwareOwned.push(hwId);
            }
        }

        // Ensure starter deck software copies are present alongside any Wilds/Mine finds.
        const starterCounts = countCards(PLAYER_STARTER_DECK);
        const ownedCounts = countCards(u.cardsOwned);
        for (const [cid, need] of Object.entries(starterCounts)) {
            const have = ownedCounts[cid] || 0;
            for (let k = have; k < need; k++) {
                u.cardsOwned.push(cid);
            }
        }

        u.equippedHardware = { ...PLAYER_STARTER_HARDWARE };
        u.equippedDeck = [...PLAYER_STARTER_DECK];
        u.cardDeckUnlocked = true;
        u.pauseMenu = true; // guarantee Pause Menu is online to host [D] Deck Editor
    },

    deckSummaryTag() {
        const u = this.state.unlocked;
        const { hardware, deck } = ensureValidPlayerLoadout(u);
        const cap = (HARDWARE_CARDS[hardware.drive] || HARDWARE_CARDS.floppy_48kb).diskCap;
        const kb = computeDeckKB(deck);
        return `${kb}/${cap} KB · ${deck.length} PROGS`;
    },

    // --- WILDS CARD PICKUPS & DATA MINE DROPS ---------------------------------------

    npcCard(npc) {
        const u = this.state.unlocked;
        const roomKey = npc.roomKey || `${this.worldManager.currentRoomX},${this.worldManager.currentRoomY}`;
        this.npcs = this.npcs.filter(n => n !== npc);
        if (!Array.isArray(u.wildsCardsFound)) u.wildsCardsFound = [];
        if (!u.wildsCardsFound.includes(roomKey)) u.wildsCardsFound.push(roomKey);

        const def = getCardDef(npc.cardId);
        if (!def) return;
        this.grantCardToCollection(npc.cardKind, npc.cardId);
        this.audio.playMaterialize();

        const isHw = !!def.slot;
        const artInline = Array.isArray(def.art) ? def.art.map(s => s.trim()).join('  ') : '';
        const header = isHw
            ? `FOUND HARDWARE CARD: ${def.name} [${def.slot.toUpperCase()}] — ${def.desc}`
            : `FOUND PROGRAM CARD: ${def.name} (${def.kb}KB · ${def.install}cy · ${def.ram}MB [${def.tag}]) — ${def.desc}`;

        const firstEverCard = !u.cardDeckUnlocked && u.wildsCardsFound.length === 1;
        const dialogLines = [
            `${header}  ${artInline ? `{ ${artInline} }` : ''}`,
            `"${def.flavor}"`,
        ];
        if (u.cardDeckUnlocked) {
            dialogLines.push(CARD_WORLD_LINES.filedToDeck);
        } else if (!firstEverCard) {
            dialogLines.push(CARD_WORLD_LINES.bringToBite);
        }

        this.state.gameState = 'DIALOG';
        this.dialogManager.start(dialogLines, () => {
            this.state.gameState = 'PLAYING';
            // BL-021: On your first Wilds card pickup, the Architect snidely mutters
            // about obsolete parlor cards and accidentally points you to 2-Bit!
            if (firstEverCard && this.narrative) {
                this.narrative.printMessage(ARCHITECT.firstCardFound);
            }
        });
    },

    // Called when eating a `mote.mine` at Localhost's Data Mine gate.
    // Returns true if a card rattled out of the chute and opened a dialog.
    maybeDropMineCard() {
        if (this.state.gameState !== 'PLAYING') return false;
        const u = this.state.unlocked;
        u.mineMotesCollected = (u.mineMotesCollected || 0) + 1;

        // 1. 5/5 FULL REFINERY DEEP-CORE JACKPOT (~3.5% roll, ceiling at 28 motes)
        if ((u.refugeesMined || 0) >= 5) {
            if (!Array.isArray(u.mineJackpotsWon)) u.mineJackpotsWon = [];
            const remainingJackpots = MINE_JACKPOT_POOL.filter(j => !u.mineJackpotsWon.includes(j.id));
            if (remainingJackpots.length > 0) {
                u.mineRefineryDraws = (u.mineRefineryDraws || 0) + 1;
                if (Math.random() < 0.035 || u.mineRefineryDraws >= 28) {
                    const pick = remainingJackpots[0];
                    u.mineRefineryDraws = 0;
                    u.mineJackpotsWon.push(pick.id);
                    this.grantCardToCollection(pick.kind, pick.id);
                    const def = getCardDef(pick.id);
                    this.audio.playMaterialize();
                    this.state.gameState = 'DIALOG';
                    this.dialogManager.start([
                        CARD_WORLD_LINES.mineJackpotIntro,
                        `DEEP-CORE RELIC: ${def.name} — ${def.desc}`,
                        u.cardDeckUnlocked ? CARD_WORLD_LINES.filedToDeck : CARD_WORLD_LINES.mineNeedStarter,
                    ], () => { this.state.gameState = 'PLAYING'; });
                    return true;
                }
            }
        }

        // 2. CORRUPTED .BAK SLAG CHUTE (1..5 miners: up to 2 copies per slag card)
        const ownedCounts = countCards(u.cardsOwned || []);
        const availSlag = MINE_SLAG_POOL.filter(id => (ownedCounts[id] || 0) < 2);
        if (availSlag.length === 0) return false;

        const dropsSoFar = u.mineSlagDrops || 0;
        const minMoteGate = dropsSoFar * 8 + 5;
        if (u.mineMotesCollected < minMoteGate) return false;

        const pityHit = u.mineMotesCollected >= dropsSoFar * 10 + 10;
        if (pityHit || Math.random() < 0.14) {
            const pickId = availSlag[dropsSoFar % availSlag.length];
            u.mineSlagDrops = dropsSoFar + 1;
            this.grantCardToCollection('software', pickId);
            const def = SOFTWARE_CARDS[pickId];
            this.audio.playCorruptHit();
            this.state.gameState = 'DIALOG';
            this.dialogManager.start([
                CARD_WORLD_LINES.mineSlagIntro,
                `CORRUPTED SLAG: ${def.name} (${def.kb}KB · ${def.install}cy · ${def.ram}MB [${def.tag}]) — ${def.desc}`,
                u.cardDeckUnlocked ? CARD_WORLD_LINES.filedToDeck : CARD_WORLD_LINES.mineNeedStarter,
            ], () => { this.state.gameState = 'PLAYING'; });
            return true;
        }
        return false;
    },

    // --- PAUSE-MENU DECK & HARDWARE EDITOR ([ESC] -> [D]) ---------------------------

    openDeckEditor() {
        if (!this.state.unlocked.cardDeckUnlocked) return;
        const { hardware, deck } = ensureValidPlayerLoadout(this.state.unlocked);
        this.deckEditorOpen = true;
        this._deckEdit = {
            pane: 'soft',
            hwIndex: 0,
            softIndex: 0,
            hardware: { ...hardware },
            deck: [...deck],
            statusMsg: '',
            discardArmed: false,
        };
        this.audio.playBeep();
    },

    closeDeckEditor() {
        if (!this.deckEditorOpen || !this._deckEdit) {
            this.deckEditorOpen = false;
            return;
        }
        const u = this.state.unlocked;
        const ed = this._deckEdit;
        const v = validateLoadout(ed.hardware, ed.deck, u.cardsOwned, u.hardwareOwned);
        if (v.valid) {
            u.equippedHardware = { ...ed.hardware };
            u.equippedDeck = [...ed.deck];
            this.deckEditorOpen = false;
            this._deckEdit = null;
            this.audio.playBeep();
            this.flashSave('DECK LOADOUT SAVED');
            return;
        }
        if (ed.discardArmed) {
            // Second ESC/D discards invalid draft and returns cleanly to Pause.
            this.deckEditorOpen = false;
            this._deckEdit = null;
            this.audio.playDoot();
            return;
        }
        ed.discardArmed = true;
        ed.statusMsg = `${v.reason} — FIX OR [ESC] AGAIN TO REVERT`;
        this.audio.playDenied();
    },

    _deckEditorLists() {
        const u = this.state.unlocked;
        const ed = this._deckEdit;
        if (!ed) return { hwItems: [], softItems: [] };

        const slotOrder = { cpu: 0, ram: 1, drive: 2, bus: 3 };
        const ownedHw = [...new Set([...Object.values(PLAYER_STARTER_HARDWARE).filter(Boolean), ...(u.hardwareOwned || [])])]
            .filter(id => HARDWARE_CARDS[id])
            .sort((a, b) => (slotOrder[HARDWARE_CARDS[a].slot] ?? 9) - (slotOrder[HARDWARE_CARDS[b].slot] ?? 9));

        const hwItems = ownedHw.map(id => {
            const slot = HARDWARE_CARDS[id].slot;
            return { id, slot, equipped: ed.hardware[slot] === id };
        });

        const ownedCounts = countCards(u.cardsOwned || []);
        const deckCounts = countCards(ed.deck || []);
        const allSoftIds = Object.keys(ownedCounts).filter(id => SOFTWARE_CARDS[id] && !SOFTWARE_CARDS[id].tokenOnly);
        const softItems = allSoftIds.map(id => ({
            id,
            owned: Math.min(MAX_COPIES_PER_CARD, ownedCounts[id] || 0),
            inDeck: deckCounts[id] || 0,
        }));

        return { hwItems, softItems };
    },

    getDeckEditorRenderState() {
        if (!this.deckEditorOpen || !this._deckEdit) return null;
        const u = this.state.unlocked;
        const ed = this._deckEdit;
        const { hwItems, softItems } = this._deckEditorLists();
        const validation = validateLoadout(ed.hardware, ed.deck, u.cardsOwned, u.hardwareOwned);
        return {
            pane: ed.pane,
            hwIndex: Math.max(0, Math.min(ed.hwIndex, Math.max(0, hwItems.length - 1))),
            softIndex: Math.max(0, Math.min(ed.softIndex, Math.max(0, softItems.length - 1))),
            hwItems,
            softItems,
            validation,
            statusMsg: ed.statusMsg,
        };
    },

    handleDeckEditorKey(e) {
        if (!this.deckEditorOpen || !this._deckEdit) return;
        const ed = this._deckEdit;
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Tab'].includes(e.key)) {
            e.preventDefault();
        }
        if (e.repeat && (e.key === ' ' || e.key === 'Enter' || e.key === 'd' || e.key === 'D' || e.key === 'r' || e.key === 'R')) {
            return;
        }

        if (e.key === 'd' || e.key === 'D') {
            this.closeDeckEditor();
            return;
        }
        if (e.key === 'Tab') {
            ed.pane = ed.pane === 'hw' ? 'soft' : 'hw';
            ed.statusMsg = '';
            this.audio.playBeep();
            return;
        }
        if (e.key === 'r' || e.key === 'R') {
            ed.hardware = { ...PLAYER_STARTER_HARDWARE };
            ed.deck = [...PLAYER_STARTER_DECK];
            ed.discardArmed = false;
            ed.statusMsg = 'RESET TO STARTER 48KB PRESET';
            this.audio.playBeep();
            return;
        }

        const { hwItems, softItems } = this._deckEditorLists();
        ed.discardArmed = false;

        if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
            if (ed.pane === 'hw' && hwItems.length) {
                ed.hwIndex = (ed.hwIndex - 1 + hwItems.length) % hwItems.length;
            } else if (ed.pane === 'soft' && softItems.length) {
                ed.softIndex = (ed.softIndex - 1 + softItems.length) % softItems.length;
            }
            ed.statusMsg = '';
            return;
        }
        if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
            if (ed.pane === 'hw' && hwItems.length) {
                ed.hwIndex = (ed.hwIndex + 1) % hwItems.length;
            } else if (ed.pane === 'soft' && softItems.length) {
                ed.softIndex = (ed.softIndex + 1) % softItems.length;
            }
            ed.statusMsg = '';
            return;
        }

        const adjustSoft = (delta) => {
            const item = softItems[ed.softIndex];
            if (!item) return;
            const def = SOFTWARE_CARDS[item.id];
            if (delta > 0) {
                if (item.inDeck >= item.owned) {
                    ed.statusMsg = `ALL OWNED COPIES (${item.owned}) ALREADY IN DRIVE`;
                    this.audio.playDenied();
                    return;
                }
                const cap = (HARDWARE_CARDS[ed.hardware.drive] || HARDWARE_CARDS.floppy_48kb).diskCap;
                const curKb = computeDeckKB(ed.deck);
                if (curKb + def.kb > cap) {
                    ed.statusMsg = `NOT ENOUGH DISK SPACE (NEED ${def.kb} KB, FREE ${Math.max(0, cap - curKb)} KB)`;
                    this.audio.playDenied();
                    return;
                }
                ed.deck.push(item.id);
                ed.statusMsg = `ADDED ${def.name}`;
                this.audio.playBeep();
            } else if (delta < 0) {
                const pos = ed.deck.indexOf(item.id);
                if (pos === -1) {
                    this.audio.playDenied();
                    return;
                }
                ed.deck.splice(pos, 1);
                ed.statusMsg = `REMOVED ${def.name}`;
                this.audio.playDoot();
            }
        };

        if (ed.pane === 'soft' && (e.key === 'ArrowRight' || e.key === '+' || e.key === '=')) {
            adjustSoft(1);
            return;
        }
        if (ed.pane === 'soft' && (e.key === 'ArrowLeft' || e.key === '-')) {
            adjustSoft(-1);
            return;
        }

        if (e.key === ' ' || e.key === 'Enter') {
            if (ed.pane === 'hw') {
                const item = hwItems[ed.hwIndex];
                if (!item) return;
                if (item.slot === 'bus' && ed.hardware.bus === item.id) {
                    ed.hardware.bus = null;
                    ed.statusMsg = `UNEQUIPPED ${HARDWARE_CARDS[item.id].name}`;
                } else {
                    ed.hardware[item.slot] = item.id;
                    ed.statusMsg = `EQUIPPED ${HARDWARE_CARDS[item.id].name}`;
                }
                this.audio.playBeep();
            } else {
                const item = softItems[ed.softIndex];
                if (!item) return;
                const cap = (HARDWARE_CARDS[ed.hardware.drive] || HARDWARE_CARDS.floppy_48kb).diskCap;
                const curKb = computeDeckKB(ed.deck);
                const def = SOFTWARE_CARDS[item.id];
                if (item.inDeck < item.owned && curKb + def.kb <= cap) {
                    adjustSoft(1);
                } else if (item.inDeck > 0) {
                    // Cycle back down to 0 copies so Space cleanly toggles!
                    ed.deck = ed.deck.filter(cid => cid !== item.id);
                    ed.statusMsg = `CLEARED ${def.name} FROM DRIVE`;
                    this.audio.playDoot();
                } else {
                    adjustSoft(1); // triggers clear "NOT ENOUGH DISK SPACE" feedback
                }
            }
        }
    },

    // --- LIVE BATCH COMPILE MATCH CONTROLLER (gameState === 'CARDS') ----------------

    startCardMatch(opponentId = 'bite', ante = 0, forceTutorial = false) {
        const u = this.state.unlocked;
        if (!u.cardDeckUnlocked) this.grantStarterDeck();
        if (!u.cardWins || typeof u.cardWins !== 'object') u.cardWins = {};

        const isTutorial = !!(forceTutorial || (!u.cardTutorialDone && opponentId === 'bite' && ante === 0));
        const loadout = ensureValidPlayerLoadout(u);
        const alreadyBeat = !!(u.cardWins[opponentId] > 0);
        const match = createMatch(loadout, opponentId, { ante, alreadyBeat, tutorial: isTutorial });

        this.cardUi = {
            match,
            zone: 'hand',
            index: 0,
            flashMsg: '',
            coachBanner: '',
            tutorialStep: isTutorial ? 1 : 0,
            helpOpen: false,
            aiPending: false,
            aiDelayMs: 0,
            rewardCardId: null,
            payout: 0,
            resolved: false,
        };
        this.state.gameState = 'CARDS';
        this.audio.playBeep();

        if (isTutorial) {
            drainMatchFeed(match); // clear boot noise so 2-Bit's Lesson 1 leads cleanly
            this._announceTutorialStep(1);
        } else {
            this._flushCardFeed();
        }
    },

    _flushCardFeed() {
        if (!this.cardUi || !this.cardUi.match || !this.narrative || !this.narrative.appendInstant) return;
        const items = drainMatchFeed(this.cardUi.match);
        for (const item of items) {
            this.narrative.appendInstant(item.text);
        }
    },

    _announceTutorialStep(step) {
        if (!this.cardUi) return;
        this.cardUi.tutorialStep = step;
        const spec = CARD_TUTORIAL_STEPS[step];
        if (!spec) {
            this.cardUi.coachBanner = '';
            return;
        }
        this.cardUi.coachBanner = spec.banner;
        if (this.narrative && this.narrative.appendInstant) {
            this.narrative.appendInstant(spec.log);
        }
        // Auto-focus the exact card this lesson teaches so [SPACE] just works!
        const hand = this.cardUi.match.rigs.local.hand;
        if (step === 1) {
            const i = hand.indexOf('hello_world');
            if (i !== -1) { this.cardUi.zone = 'hand'; this.cardUi.index = i; }
        } else if (step === 3) {
            const i = hand.indexOf('cron_worker');
            if (i !== -1) { this.cardUi.zone = 'hand'; this.cardUi.index = i; }
        } else if (step === 4) {
            const i = hand.indexOf('task_kill');
            if (i !== -1) { this.cardUi.zone = 'hand'; this.cardUi.index = i; }
        }
    },

    updateCardMatch(dt) {
        if (this.state.gameState !== 'CARDS' || !this.cardUi || !this.cardUi.aiPending) return;
        this.cardUi.aiDelayMs = Math.max(0, (this.cardUi.aiDelayMs || 0) - dt);
        if (this.cardUi.aiDelayMs <= 0) {
            this._completePendingAiTurn();
        }
    },

    _completePendingAiTurn() {
        if (!this.cardUi || !this.cardUi.match || !this.cardUi.aiPending) return;
        const ui = this.cardUi;
        const match = ui.match;
        ui.aiPending = false;
        ui.aiDelayMs = 0;

        if (!match.winner && match.turn === 'remote') {
            runAiTurn(match);
            this._flushCardFeed();
            this._resolveMatchOutcomeIfEnded();
        }
        if (!match.winner) {
            // Advance guided tutorial lessons as cycles turn over!
            if (ui.tutorialStep === 2 && match.cycle === 2) {
                this._announceTutorialStep(3);
            } else if (ui.tutorialStep === 3 && match.cycle === 3) {
                this._announceTutorialStep(4);
            } else if (ui.tutorialStep === 4 && match.cycle >= 4) {
                this.state.unlocked.cardTutorialDone = true;
                match.tutorial = false;
                this._announceTutorialStep(5);
            } else if (ui.tutorialStep === 5 && match.cycle >= 5) {
                ui.tutorialStep = 0;
                ui.coachBanner = '';
            }
            ui.index = Math.max(0, Math.min(ui.index, Math.max(0, this._zoneItemCount(match, ui.zone) - 1)));
            this.audio.playDoot();
        }
    },

    getCardMatchRenderState() {
        if (this.state.gameState !== 'CARDS' || !this.cardUi) return null;
        return {
            ...this.cardUi,
            canShunt: this.state.score >= 3,
        };
    },

    _resolveMatchOutcomeIfEnded() {
        if (!this.cardUi || this.cardUi.resolved) return;
        const match = this.cardUi.match;
        if (!match || !match.winner) return;

        this.cardUi.resolved = true;
        this._flushCardFeed();
        const u = this.state.unlocked;
        if (!u.cardWins || typeof u.cardWins !== 'object') u.cardWins = {};
        if (match.opponentId === 'bite') u.cardTutorialDone = true;

        if (match.winner === 'local') {
            const prevWins = u.cardWins[match.opponentId] || 0;
            u.cardWins[match.opponentId] = prevWins + 1;

            const opp = CARD_OPPONENTS[match.opponentId];
            if (prevWins === 0 && opp && opp.reward) {
                const added = this.grantCardToCollection(opp.reward.kind, opp.reward.id);
                if (added) this.cardUi.rewardCardId = opp.reward.id;
            }

            if (match.ante > 0) {
                const pot = match.ante * 2;
                this.cardUi.payout = pot;
                const beforeLen = (this.dataMotes || []).length;
                const head = this.snake && this.snake.head;
                const ax = head ? head.x : Math.floor(this.canvas.width / 2 / this.gridSize) * this.gridSize;
                const ay = head ? head.y : Math.floor(this.canvas.height / 2 / this.gridSize) * this.gridSize;
                this._seedMotesAround(ax, ay, pot, 'salvage');
                const placed = (this.dataMotes || []).length - beforeLen;
                const rem = Math.max(0, pot - placed);
                if (rem > 0) {
                    this.state.addScore(rem);
                    this.growSnake(rem);
                    this.refreshScore();
                }
            }
            this.audio.playMaterialize();
        } else {
            this.audio.playDenied();
        }
    },

    finishCardMatch(_forfeited = false) {
        this.cardUi = null;
        if (this.state.gameState === 'CARDS') {
            this.state.gameState = 'PLAYING';
        }
        this.audio.playDoot();
    },

    _zoneItemCount(match, zone) {
        const local = match.rigs.local;
        const remote = match.rigs.remote;
        switch (zone) {
            case 'hand': return Math.max(1, local.hand.length);
            case 'ram': return Math.max(1, local.ram.length);
            case 'queue': return Math.max(1, local.queueSlots);
            case 'hw': return 4;
            case 'remoteRam': return Math.max(1, remote.ram.length + remote.queue.length);
            case 'remoteHw': return 4;
            default: return 1;
        }
    },

    handleCardMatchKey(e) {
        if (!this.cardUi || !this.cardUi.match) return;
        const ui = this.cardUi;
        const match = ui.match;

        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Tab'].includes(e.key)) {
            e.preventDefault();
        }
        if (e.repeat && !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
            return;
        }

        // Match finished: Space / Enter / Escape closes modal back to overworld.
        if (match.winner) {
            if (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape') {
                this.finishCardMatch(false);
            }
            return;
        }

        // Toggle [?] Rules Quick-Reference overlay anytime
        if (ui.helpOpen) {
            ui.helpOpen = false;
            this.audio.playBeep();
            return;
        }
        if (e.key === '?' || e.key === '/' || e.key === 'h' || e.key === 'H') {
            ui.helpOpen = true;
            this.audio.playBeep();
            return;
        }

        if (e.key === 'Escape') {
            this.finishCardMatch(true);
            return;
        }

        // While Opponent's 750ms turn beat is playing, Space/Enter/E fast-forwards it cleanly.
        if (ui.aiPending) {
            if (e.key === ' ' || e.key === 'Enter' || e.key === 'e' || e.key === 'E') {
                this._completePendingAiTurn();
            }
            return;
        }

        ui.flashMsg = '';
        const zones = ['hand', 'ram', 'queue', 'hw', 'remoteRam', 'remoteHw'];

        if (e.key === 'Tab') {
            const cur = Math.max(0, zones.indexOf(ui.zone));
            const next = (cur + (e.shiftKey ? zones.length - 1 : 1)) % zones.length;
            ui.zone = zones[next];
            ui.index = 0;
            this.audio.playBeep();
            return;
        }

        // Directional navigation across Hand, Active RAM, Queue, Hardware, & Remote Rack
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
            const cnt = this._zoneItemCount(match, ui.zone);
            ui.index = (ui.index - 1 + cnt) % cnt;
            return;
        }
        if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
            const cnt = this._zoneItemCount(match, ui.zone);
            ui.index = (ui.index + 1) % cnt;
            return;
        }
        if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
            if (ui.zone === 'hand') { ui.zone = match.rigs.local.queue.length ? 'queue' : 'ram'; ui.index = 0; }
            else if (ui.zone === 'queue') { ui.zone = 'ram'; ui.index = Math.max(0, match.rigs.local.ram.length - 1); }
            else if (ui.zone === 'ram') {
                if (ui.index > 0) ui.index--;
                else { ui.zone = 'hw'; ui.index = 0; }
            } else if (ui.zone === 'remoteRam') {
                if (ui.index > 0) ui.index--;
                else { ui.zone = 'remoteHw'; ui.index = 0; }
            }
            return;
        }
        if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
            if (ui.zone === 'hw') { ui.zone = 'ram'; ui.index = 0; }
            else if (ui.zone === 'ram') {
                if (ui.index + 1 < match.rigs.local.ram.length) ui.index++;
                else { ui.zone = 'queue'; ui.index = 0; }
            } else if (ui.zone === 'queue') { ui.zone = 'hand'; ui.index = 0; }
            else if (ui.zone === 'remoteHw') { ui.zone = 'remoteRam'; ui.index = 0; }
            else if (ui.zone === 'remoteRam') {
                const cnt = this._zoneItemCount(match, 'remoteRam');
                if (ui.index + 1 < cnt) ui.index++;
                else { ui.zone = 'hand'; ui.index = 0; }
            }
            return;
        }

        // Tutorial guard helper on Hand launches so lessons 1, 3, and 4 stay crystal clear
        const checkTutorialLaunch = (hIdx) => {
            const cid = match.rigs.local.hand[hIdx];
            if (ui.tutorialStep === 1 && cid !== 'hello_world') {
                const want = match.rigs.local.hand.indexOf('hello_world');
                if (want !== -1) { ui.zone = 'hand'; ui.index = want; }
                ui.flashMsg = 'TUTORIAL 1/5: Launch HELLO_WORLD.COM [1] first (0cy -> runs in RAM right away)!';
                this.audio.playDenied();
                return false;
            }
            if (ui.tutorialStep === 3 && cid !== 'cron_worker') {
                const want = match.rigs.local.hand.indexOf('cron_worker');
                if (want !== -1) { ui.zone = 'hand'; ui.index = want; }
                ui.flashMsg = 'TUTORIAL 3/5: Launch CRON_WORKER.EXE (+11%/cy, 1cy Queue install)!';
                this.audio.playDenied();
                return false;
            }
            if (ui.tutorialStep === 4 && match.rigs.local.ram.some(p => p.isBloat) && cid !== 'task_kill') {
                const want = match.rigs.local.hand.indexOf('task_kill');
                if (want !== -1) { ui.zone = 'hand'; ui.index = want; }
                ui.flashMsg = 'TUTORIAL 4/5: Launch TASK_KILL.BAT to purge 2-Bit\'s [BLOAT!] pop-up Trap-free!';
                this.audio.playDenied();
                return false;
            }
            return true;
        };

        const afterPlayerAction = () => {
            this._flushCardFeed();
            if (ui.tutorialStep === 1 && match.rigs.local.ram.some(p => p.cardId === 'hello_world')) {
                this._announceTutorialStep(2);
            } else if (ui.tutorialStep === 3 && match.rigs.local.queue.some(q => q.cardId === 'cron_worker')) {
                ui.coachBanner = 'TUTORIAL 3/5: CRON_WORKER is in QUEUE 1! Now press [E] to compile & advance its install!';
            } else if (ui.tutorialStep === 4 && !match.rigs.local.ram.some(p => p.isBloat)) {
                ui.coachBanner = 'TUTORIAL 4/5: Pop-up destroyed with zero Trap! Press [E] to compile (+16%/cy now)!';
            }
            this._resolveMatchOutcomeIfEnded();
        };

        // Direct hotkey [1]..[6] launches Hand card 1..6
        if (/^[1-6]$/.test(e.key)) {
            const hIdx = Number(e.key) - 1;
            if (hIdx < match.rigs.local.hand.length) {
                ui.zone = 'hand';
                ui.index = hIdx;
                if (!checkTutorialLaunch(hIdx)) return;
                const res = launchCard(match, 'local', hIdx);
                if (!res.ok) {
                    ui.flashMsg = res.reason;
                    this.audio.playDenied();
                } else {
                    ui.index = Math.max(0, Math.min(ui.index, match.rigs.local.hand.length - 1));
                    this.audio.playBeep();
                    afterPlayerAction();
                }
            }
            return;
        }

        // [L] launches focused TASK_KILL.BAT specifically in enemy-queue Lag mode
        if (e.key === 'l' || e.key === 'L') {
            if (ui.zone === 'hand' && match.rigs.local.hand[ui.index] === 'task_kill') {
                if (ui.tutorialStep === 4 && match.rigs.local.ram.some(p => p.isBloat)) {
                    ui.flashMsg = 'TUTORIAL 4/5: Press [SPACE] on TASK_KILL.BAT to purge the [BLOAT!] in your RAM!';
                    this.audio.playDenied();
                    return;
                }
                const res = launchCard(match, 'local', ui.index, { targetMode: 'lag' });
                if (!res.ok) {
                    ui.flashMsg = res.reason;
                    this.audio.playDenied();
                } else {
                    ui.index = Math.max(0, Math.min(ui.index, match.rigs.local.hand.length - 1));
                    this.audio.playBeep();
                    afterPlayerAction();
                }
            }
            return;
        }

        // [SPACE] / [ENTER] — Launch focused Hand card (never auto-triggers a Bloat trap!)
        if (e.key === ' ' || e.key === 'Enter') {
            if (ui.zone === 'hand') {
                if (!checkTutorialLaunch(ui.index)) return;
                const res = launchCard(match, 'local', ui.index);
                if (!res.ok) {
                    ui.flashMsg = res.reason;
                    this.audio.playDenied();
                } else {
                    ui.index = Math.max(0, Math.min(ui.index, match.rigs.local.hand.length - 1));
                    this.audio.playBeep();
                    afterPlayerAction();
                }
            } else if (ui.zone === 'ram') {
                const proc = match.rigs.local.ram[ui.index];
                if (proc && proc.isBloat) {
                    ui.flashMsg = 'BLOATWARE: [X] DISMISS (FIRES TRAP) OR [F] FORCE-QUIT (1 LAUNCH)';
                    this.audio.playDenied();
                } else if (proc) {
                    if (ui.tutorialStep >= 1 && ui.tutorialStep <= 4) {
                        ui.flashMsg = 'TUTORIAL: Keep your workhorse running in RAM for now!';
                        this.audio.playDenied();
                        return;
                    }
                    closeProcess(match, 'local', proc.uid, 'voluntary');
                    ui.index = Math.max(0, Math.min(ui.index, match.rigs.local.ram.length - 1));
                    this.audio.playDoot();
                    afterPlayerAction();
                }
            }
            return;
        }

        // [X] — Close friendly RAM process OR Dismiss [BLOAT] for free (fires Trap)
        if (e.key === 'x' || e.key === 'X') {
            if (ui.zone === 'ram') {
                const proc = match.rigs.local.ram[ui.index];
                if (proc) {
                    if (ui.tutorialStep === 4 && proc.isBloat) {
                        ui.flashMsg = 'TUTORIAL 4/5: Don\'t tip 2-Bit +5%! Launch TASK_KILL.BAT from your Hand instead!';
                        this.audio.playDenied();
                        return;
                    }
                    const res = closeProcess(match, 'local', proc.uid, proc.isBloat ? 'dismiss' : 'voluntary');
                    if (!res.ok) {
                        ui.flashMsg = res.reason;
                        this.audio.playDenied();
                    } else {
                        ui.index = Math.max(0, Math.min(ui.index, match.rigs.local.ram.length - 1));
                        if (proc.isBloat) this.audio.playCorruptHit();
                        else this.audio.playDoot();
                        afterPlayerAction();
                    }
                }
            }
            return;
        }

        // [F] — Force-Quit enemy [BLOAT] cleanly for 1 Launch
        if (e.key === 'f' || e.key === 'F') {
            const localRam = match.rigs.local.ram;
            const target = (ui.zone === 'ram' && localRam[ui.index] && localRam[ui.index].isBloat)
                ? localRam[ui.index]
                : localRam.find(p => p.isBloat);
            if (!target) {
                ui.flashMsg = 'NO [BLOAT] PROCESS IN YOUR RAM TO FORCE-QUIT';
                this.audio.playDenied();
                return;
            }
            const res = closeProcess(match, 'local', target.uid, 'force');
            if (!res.ok) {
                ui.flashMsg = res.reason;
                this.audio.playDenied();
            } else {
                ui.index = Math.max(0, Math.min(ui.index, localRam.length - 1));
                this.audio.playBeep();
                afterPlayerAction();
            }
            return;
        }

        // [U] — Emergency Live Shunt (Hustler Ante rule: shed 3 real snake segments -> +10% Compile)
        if (e.key === 'u' || e.key === 'U') {
            if (match.ante <= 0) {
                ui.flashMsg = 'LIVE SHUNT ONLY ACTIVE IN ANTE MATCHES';
                this.audio.playDenied();
                return;
            }
            if (this.state.score < 3) {
                ui.flashMsg = 'NEED >= 3 LIVE DATA SEGMENTS TO SHUNT';
                this.audio.playDenied();
                return;
            }
            const res = performLiveShunt(match);
            if (!res.ok) {
                ui.flashMsg = res.reason;
                this.audio.playDenied();
            } else {
                this.state.score -= 3;
                this.spendData(3);
                this.refreshScore();
                this.audio.playCorruptHit();
                afterPlayerAction();
            }
            return;
        }

        // [E] — End Cycle (ticks YOUR RAM + ROT now, then paces Opponent AI turn across 750ms!)
        if (e.key === 'e' || e.key === 'E') {
            if (ui.tutorialStep === 1 && match.rigs.local.launchesLeft > 0) {
                ui.flashMsg = 'TUTORIAL 1/5: Launch HELLO_WORLD.COM [1] or [SPACE] before ending your turn!';
                this.audio.playDenied();
                return;
            }
            if (ui.tutorialStep === 3 && match.rigs.local.launchesLeft > 0) {
                ui.flashMsg = 'TUTORIAL 3/5: Launch CRON_WORKER.EXE into your Queue before pressing [E]!';
                this.audio.playDenied();
                return;
            }
            if (ui.tutorialStep === 4 && match.rigs.local.ram.some(p => p.isBloat) && match.rigs.local.launchesLeft > 0) {
                ui.flashMsg = 'TUTORIAL 4/5: Use TASK_KILL.BAT to clear 2-Bit\'s pop-up before pressing [E]!';
                this.audio.playDenied();
                return;
            }

            endCycle(match);
            this._flushCardFeed();
            this._resolveMatchOutcomeIfEnded();
            if (!match.winner && match.turn === 'remote') {
                ui.aiPending = true;
                ui.aiDelayMs = 750;
                this.audio.playBeep();
            }
        }
    },
};
