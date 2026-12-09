export class StateManager {
    constructor() {
        this.score = 0;
        this.gameState = 'START'; // 'START', 'PLAYING', 'DIALOG', 'SHOP', 'DEAD', 'PAUSED', 'TRANSITION', 'ENCORE'
        this.isSuspended = false;
        this.biteTopicsHeard = 0; // how many of 2-Bit's gossip topics you've heard (persists across deaths)
        this.unlocked = {
            ui: false,
            borders: false,
            biteProgress: 0,
            glitchesTelegraphed: false,
            maxSpeedReached: false,
            pauseMenu: false,
            wallBroken: false,
            tailRider: false,
            // Progression flags set ad-hoc during play. Declared here (default false) so
            // serialize() captures them AND a reset/load baseline can clear them — otherwise
            // a load that merges a save lacking a key can't turn a live-true flag back off.
            biteDroppedOff: false,   // 2-Bit has hopped off the tail in Localhost
            mapModule: false,        // Denny's Topology Map is installed (minimap online)
            dennyMet: false,         // bumped Denny
            dennySlipped: false,     // walked past Denny without meeting him
            dennyMapDropped: false,  // Denny has dropped his map item
            subSmashRevealed: false, // the Architect's sub-smash gloat has fired
            cadenzaFound: false, // set once Cadenza's sector is reached — silences her homing beacon
            cadenzaMet: false,   // she has actually been SPOKEN to (first-contact scene played).
                                 // Distinct from cadenzaFound (arrival/beacon): the beacon
                                 // resolves on entering the room, this gates her dialogue.
            cacheFound: false,  // set once you've spelled CACHE across death screens — she manifests in the Hub
            saveFunction: false, // Cache grants this (if you have the pause menu) — unlocks Save/Load
            // Cache's staged Hub conversation: 0 = not yet helped, 1 = Save Function granted,
            // 2 = spare-data gift given (Hub seeds data on respawn), 3 = directions given
            // (her sector is on your map and she stops manifesting in the Hub).
            cacheStage: 0,
            spareDataUnlocked: false,  // Cache's stage-2 gift: the Hub seeds spare Data on respawn
            startScreenUnlocked: false, // Cache builds the title screen when she grants Save (stage 1)
            // The DA CAPO Encore (Cadenza's music puzzle) and its Wilds gate.
            lostVerseFound: false,     // the Wilds shard that heals Cadenza's "dead note" — gates the Encore finale
            encoreComplete: false,     // the DA CAPO Encore is done (Music Layer 1 booted)
            musicLayer: 0,             // 0 = baseline silence; 1 = Cadenza's Locked Groove (booted at the Encore); 2 = +bassline (Beat 8 reboot); 3 later
            // Motion Carried — the world-state flip after the first real Gate confrontation:
            // the Architect's grip slips, and Glitches / villagers / room furniture start
            // moving on YOUR move-tick. One-way; never turns back off.
            motionCarried: false,
            hushTelegraphed: false,    // the one-time SYSTEM intercept on first entering HUSH's post awake
            hushStandbySeen: false,    // BL-038: one-time SYSTEM terminal announcement on entering HUSH's post asleep
            coilSeen: false,           // the Architect's one-time log on first reaching a boundary (coil) room
            // Beat 6+ — Nibble's black market and the corruption-handling capability.
            nibbleMet: false,          // bumped Nibble at her deep-Wilds stall
            shuntStashOpened: false,   // Nibble's {11,-3} Glitch-Shunt breaker unlatched by shoving a Glitch into it
            // Heur's Purge Cycle (the Body-Breakout). Owning the corrupted-Data module flags
            // you as an infection vector; the daemon intercepts you in the next open sector.
            purgeComplete: false,      // the mandatory decontamination has been survived
            bayRoom: null,             // {x,y} where Heur caught you — remembered as the Bay (Act 2 rematch site)
            // The north spine is climbed TWICE, on the same rooms, armed by two different
            // flags:
            //   EARLY CLIMB (ascentArmed) — the Denny rematch {5,-2} and the Gate Override
            //   {5,-3}. Armed just by reaching Localhost having met Gate, so the SECOND
            //   Gate run-in (and Motion Carried with it) lands at the ACT MIDPOINT, before
            //   the outer-Wilds detour. Previously these were gated on purgeComplete,
            //   which chained them behind Nibble + Heur and pushed the world's one
            //   world-wakes-up beat to two rooms before the act ended.
            //   LATE CLIMB (purgeComplete) — Heur's Bay {5,-1}, Cache's checkpoint {5,-4}
            //   and the Port 0 finale {5,-5}. Unchanged: the finale still requires the
            //   mandatory decontamination.
            ascentArmed: false,        // the early climb is live (rematch posts manned)
            dennyRematchIntroSeen: false, // one-shot intro-dialog guards for the Ascent's set-piece rooms
            gateOverrideIntroSeen: false,
            finaleIntroSeen: false,
            dennyRematchDone: false,   // the Fall-Through at {5,-2}
            gateRematchDone: false,    // the Override at {5,-3} — the SECOND Gate run-in (fires Motion Carried)
            checkpointOpen: false,     // Cache committed your save and unsealed the door north (also = checkpoint respawn armed)
            finaleDoorFound: false,    // the hidden Scanner door out of Cold Storage has been breached at least once
            finaleDone: false,         // Beat 8: the Port 0 paradox fired — Act I is over
            era16: false,              // the forced reboot's 16-bit graphics upgrade (set with finaleDone)
            // Wilds-found UI / Pause-Menu utilities (each a diagnostic module you pick up
            // out in the Wilds — see WILDS_MODULES / npcUiModule).
            gearMeter: false,          // HUD tachometer showing your current gear
            coordReadout: false,       // HUD sector-address readout (which room you're in)
            // Every sector you have ever entered ('x,y' keys). The route map draws from
            // THIS, never from the room cache: death and load both wipe that cache, so a
            // map derived from it forgot the whole world each time (and hid your Map Pins
            // until you walked back to each pinned room). Where you have been is progress.
            visitedRooms: [],
            // Sectors whose Architect route log has already printed ('x,y' keys). Durable:
            // a log he has muttered once is not muttered again on the next load.
            guidedSectors: [],
            mapPinsTool: false,        // the Pause-Menu annotation tool (mark rooms on your map)
            pinShapes: 0,              // how many pin SHAPES you've unlocked (the tool grants the first)
            modulesFound: [],          // 'x,y' room keys of Wilds UI modules already picked up (no respawn)
            resonanceRadar: false,     // Deep-Sleep Booth {10,5} QoL module: Route Map find pips + room secret echo + 2-cell wall sweep
            redline: false,            // gear-meter enhancement: greys out gears your mass can't reach (a disk 2-Bit installs)
            // --- 2-BIT'S SOFTWARE, KEYS AND LOCKS (content/items.js) ----------------------
            softwareFound: [],         // ids of install disks picked up — 2-Bit can fit these
            softwareAsked: false,      // his "bring me that disk" has played
            biteReactions: [],         // milestone reaction ids 2-Bit has delivered at his stall
            lockMap: false,            // the Lock Ledger: the route map marks doors that are still locked
            keys: 0,                   // keys carried (a locked door takes one, and keeps it)
            keysFound: [],             // 'x,y' rooms whose key has been taken (no respawn)
            keyTold: false,            // the first key explained itself
            lockTold: false,           // the first locked door explained itself
            // The CACHE death-screen ARG's bounce extension: a code completed OUTSIDE the
            // Hub (a Crumple bounce in the Wilds) latches here; the next Hub entry consumes
            // it and summons her.
            cachePending: false,
            // --- HYDRATIA (the shy persistence daemon, caught on the START screen) ------
            hydratiaFound: false,      // mirrored from SaveManager.hasHydratiaCaught() on run start
            hydratiaStallMet: false,   // her stall intro has played once
            hydratiaIdle: 0,           // BL-028: rotating night-shift remarks subtly hinting at waking The Kernel
            autosaveSafe: false,       // Auto-Commit: silent autosave on entering a safe zone
            autosaveDeath: false,      // Last Breath: autosave the instant before a death wipes the run
            autosaveEvery: false,      // Frequent Commit: autosave on every room-cross
            // --- CADENZA STUDIO 07 SOUNDBOARD (BL-030: post-Encore mixer) --------------
            cadenzaAfterSeen: false,   // first post-Encore remark played; opens Soundboard
            cadenzaIdle: 0,            // rotating Studio 07 booth greetings
            cadenzaModulesFound: [],   // BL-035: Studio 07 hardware modules picked up in the Wilds
            cadenzaModulesFitted: [],  // BL-035: Studio 07 hardware modules delivered to Cadenza
            musicStemMode: 0,          // 0=Unlocked Mix, 1=Bassline Solo, 2=Full 3-Stem Master, 3=Groove Muted
            musicTimbre: 'studio',     // 'studio' | 'velvet' | 'brass'
            musicMixMode: 0,           // 0=100% Standard, 1=135% Front-Row, 2=55% Backstage
            harmonicVaultOpened: false,// BL-036: {11,5} Harmonic Lock Chamber unsealed via exact sound pattern
            finaleScreenSeen: false,   // BL-045: full-screen Chapter 1 thank-you screen shown
            shuntPuzzlesSolved: [],    // BL-033: 'x,y' sector keys of unlatched Wilds Glitch Shunt breakers
            // --- THE REFUGEE ECONOMY (Localhost starts empty; the Wilds hold its people) -
            refugeesFreed: 0,          // delivered to THE COMMONS — repopulate the town, boost Quantcy
            refugeesMined: 0,          // delivered to THE DATA MINES — passive drip, the dark tally
            refugeesDelivered: [],     // origin 'x,y' room keys of delivered refugees (no respawn)
            mineFirst2BitDone: false,  // 2-Bit's one-time unease at the first mine delivery
            mineInsistDone: false,     // Hydratia's one-time insistence (post-catch)
            mineStockpile: 0,          // un-collected mined Data (off-body, death-proof, capped)
            // --- QUANTCY (the Wilds bank: active compounding investment) ----------------
            quantcyMet: false,         // his intro has played once
            quantcyIdle: 0,            // how many of Quantcy's rotating return-visit lines you've heard
            quantcyPrincipal: 0,       // deposited Data, held OFF-BODY in his vault (death-proof)
            quantcyYield: 0,           // accrued interest (float), claimable via withdrawal
            quantcyPayout: 0,          // withdrawn Data awaiting collection as motes at his vault
            quantcySectors: [],        // distinct 'x,y' sectors visited during the active deposit (no doorway pacing)
            // --- FIRST-CONTACT PROTOCOLS (a scene plays once, then compresses) -----------
            // EVERY unlocked key must be declared here: applySave and resetToNewGame merge
            // over these defaults, so an UNDECLARED key written at runtime survives Load
            // and New Game (the merge can't clear what it doesn't know about) and then gets
            // baked into the next save. tests/Sprint2.test.js has a grep-guard for this.
            heurMet: false,            // Heur's full intercept has played (re-entry = "Encore.")
            heurDeletionTold: false,   // his Deletion Protocol has been explained once (then the ribbon carries it)
            nibbleIdle: 0,             // how many of Nibble's rotating idle lines you've heard
            // --- BATCH COMPILE (the pre-Quarantine program-duel card game) -------------
            wildsCardsFound: [],       // 'x,y' sector keys of Wilds card pickups collected
            cardsOwned: [],            // owned Software card IDs (duplicates allowed up to 3x)
            hardwareOwned: [],         // owned Hardware component IDs (.HW / .BUS, unique)
            cardDeckUnlocked: false,   // 2-Bit granted the Starter Rig/Deck + Pause [D] Deck Editor
            cardTutorialDone: false,   // 2-Bit's interactive first-match BATCH COMPILE tutorial completed
            equippedHardware: { cpu: 'stock_386sx', ram: 'loose_simm_8mb', drive: 'floppy_48kb', bus: null },
            equippedDeck: [],          // Software card IDs installed on active Drive
            cardWins: {},              // opponentId -> win count
            mineMotesCollected: 0,     // total mined Data motes eaten (paces .BAK slag drops)
            mineSlagDrops: 0,          // count of .BAK corrupted slag cards rattled from the Mine
            mineRefineryDraws: 0,      // 5/5 Refinery motes since last Deep-Core Jackpot
            mineJackpotsWon: [],       // mythic 5/5 Refinery artifact IDs already pulled
            logsFound: []              // BL-029: 'x,y' sector keys of collected lore logs archived in Pause [G]
        };
        this.upgrades = {
            dataCompression: false,   // apples give +2 Data
            dataCompression2: false,  // apples give +3 Data (2-Bit's mine-gated stock tier, >= 3 miners)
            reinforcedSegments: false, // Glitch contact costs 1 segment, not 3
            pivot: false,             // press SHIFT for a safe 180 reversal
            scanner: false,           // sweep a wall to reveal its hidden weak points
            crumpleLevel: 0,          // survive hits by shedding+folding (0 = none, die on hit); higher = shed less
            corruptHandler: false,    // Nibble's Glitch Shunt: your head PUSHES corruption instead of biting into it
            salvage: false,           // Nibble's Salvage Claws: shed segments drop as re-collectible Data motes
            glitchWard: false         // Nibble's Scale Mods: absorb the FIRST Glitch bite in each room for free
        };
    }
    
    addScore(amount) {
        this.score += amount;
    }
    
    resetScore() {
        this.score = 0;
        // In true incremental fashion, we don't reset unlocks on death, just the ephemeral score.
        // Or maybe we do lose data? For now, keep unlocks persistent.
        
        // If UI was revealed, update the display
        const display = document.getElementById('score-value');
        if (display) display.innerText = this.score.toString();
    }
}
