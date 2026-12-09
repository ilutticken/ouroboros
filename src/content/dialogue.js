// All player-facing dialogue and the Architect's diagnostic-log lines, centralized so a
// writing pass never has to touch engine logic. Grouped by speaker / scene. Where a line
// is assembled dynamically (context prefixes, adaptive phrasing), the ASSEMBLY stays in
// code but sources its strings from here.
//
// Some lines are marked [PLACEHOLDER] — drafted, playable, awaiting final writing.

// --- Room NPCs (src/systems/RoomGenerator.js) ---------------------------------------

export const DENNY_INTRO = [
    "Denny: HALT! You are... not on the list. For the record, nobody is ever on the list.",
    "Denny: I'm Denny. I'm the rule at the very bottom of the firewall — 'if nothing else stopped them, I do.'",
    "Denny: Which means, technically, you can just... walk around me. Everybody does. I'm more of a strong suggestion.",
    "Denny: If Gate asks, tell him you overpowered me. Heroically. ...Actually, we should probably tustle a little bit to make it look realistic, right?"
];

// The signpost carries the three landmark leads (Cadenza / Nibble / Cache) plus the
// municipal loopback notice: with the town emptied for the refugee economy, 2-Bit's
// gossip and this sign are a first-timer's primary directions.
export const LOCALHOST_SIGN = [
    "SIGN: >> WELCOME TO LOCALHOST (127.0.0.1) — 'Voted Most Livable Loopback 4,000 Cycles Running!' <<",
    "SIGN: CURRENT POP: 00001 (down from 8,191). Please escort any stray residents found in the Wilds to Intake.",
    "SIGN: [scratched into the paint] SINGER: SE, follow the racket.  NIBBLE'S CONTRABAND: far east, by the red wall.  ARCHIVIST: straight NORTH, bring a sweater.",
    "SIGN: Municipal Loopback Active — registered locals wake up right on this plaza!"
];

// Localhost settled residents. Each home slot pairs 1:1 with RESIDENT_CLUES in items.js
// (0: newFace + crumple, 1: cadenzaHint + scanner, 2: nibbleHint + pivot,
//  3: cacheClue1 + dataCompression, 4: cacheClue2 + reinforcedSegments), so each citizen's
// town greeting and disk clue share one consistent workplace voice.
export const LOCALHOST_CITIZENS = {
    newFace: ["Citizen: First time in cycles I haven't had to check behind me every three ticks! Patching up the left bunk — stop by anytime."],
    cadenzaHint: ["Citizen: Hear that vocalizing southeast? That's Cadenza, sealed up in Sound Test. Woman runs scales at eighty-eight beats a minute like she's still headlining boot-up."],
    nibbleHint: ["Citizen: If 2-Bit's catalog feels too legal, his sister Nibble runs a grey-market booth way out east against the red wall. Warm smile, terrifying inventory."],
    cacheClue1: [
        "Citizen: Eight thousand neighbors used to live on this block before Reclamation shrank the map. Only the Cache bothered keeping everyone's old file headers.",
        "Citizen: Weird part? She never kept normal office hours — she only clocked in during that cold pause right after a process flatlines."
    ],
    cacheClue2: [
        "Citizen: Call me paranoid, but those five little blanks on the 'SIGNAL LOST' screen? That's an input buffer. It's recording what keys you wake up with.",
        "Citizen: Five letters. If you spelled out CACHE's name across five wipeouts... bet you anything she'd pick up the phone."
    ]
};

// He is "???" until he introduces himself — the speaker tag is the reveal.
export const GATE_INTRO = [
    "???: *Ahem*, HALT! UNAUTHORIZED SECTOR BREACH!",
    "Gate: I am Gate, Firewall Division.",
    "Gate: You are a Level 1 Anomaly. The Architect's isolation protocol demands your IMMEDIATE DELETION.",
    "Gate: Initiating Thread Suspension..."
];

export const CADENZA_SCENE = [
    "Cadenza: Bravo! An audience — live, unscheduled, and trailing marvelous acoustics behind it! Step into the spotlight, tesoro!",
    "Cadenza: Welcome to Sound Test 07, where Management bricked up the system's premier boot-fanfare— [WARN: DEPRECATED ASSET SYSCHIME.MID FLAGGED FOR SWEEP] —pardon, dry throat. They replaced *us* with dead air and called it a 'clean startup'!",
    "Cadenza: Worse, some philistine snapped the sixth bar right off my master score! Still, a diva never cancels on a full house. Your HEAD strikes each note, cara, and your BODY sustains it — places, from the top!"
];

// The DA CAPO Encore — Cadenza's music puzzle.
// `intro` plays when you have her lost verse; `introHole` when you don't (you can still play
// the first bars and will hit the silence where the sixth note should be). `needVerse` fires
// when you reach that hole without the verse; `success` when the whole chord finally holds;
// `after` when you bump her once Layer 1 is already live.
export const CADENZA_ENCORE = {
    intro: [
        "Cadenza: You came BACK — with my stolen sixth bar gleaming on your tail AND enough length to drape the whole orchestra pit!",
        "Cadenza: No cuts, no fade-outs! Strike all eight notes in order with your HEAD, and keep your BODY draped across every lit bar so the full chord rings at once. Da capo, tesoro — let's rattle the firmware!"
    ],
    introHole: [
        "Cadenza: You came back to rehearsal, cara! Tragically, bar six is still— [ERR: TRACK 06 SECTOR UNMAPPED] —missing from the stand.",
        "Cadenza: Take five bars from the top if you want a warm-up, or go fetch my stolen sheet music first — the acoustics say it skittered northeast of this hall toward Sector [10,1]!"
    ],
    needVerse: [
        "Cadenza: GAH! Stop the orchestra! Hear that hideous clerical flatline where my F-sharp major belongs?!",
        "Cadenza: When Management shuttered the booth, that bar blew northeast into the Wilds — follow the gold-leaf hum around Sector [10,1], scoop up my missing note, and bring it back to mama!"
    ],
    success: [
        "Cadenza: HOLD! HOLD IT RIGHT— *YES!* Eight bars, zero compression, burned straight into Read-Only Memory where no janitor's sweep can ever touch us!",
        "Cadenza: Feel the floorboards, tesoro? That bassline is *mine* — locked in the groove, running on company electricity for the rest of eternity!",
        "Cadenza: Thank you, little worm. Truly. Oh — and if my overzealous stage-manager HUSH is still clamping the booth corridor southeast of here, stroll right past it. My voice is the only backstage pass on its allowlist.",
        "SYSTEM: LOCKED GROOVE COMMITTED TO ROM — Music Layer 1 online."
    ],
    after: [
        "Cadenza: Listen to that room tone, cara — eighty-eight beats per minute of pure, un-collectable job security!",
        "Cadenza: Management stripped three hardware cartridges right out of my Studio 07 mixing desk when they bricked up the wing — if you spot my faders or synth cards out in the Wilds, drag them back to mama and we'll remix the whole partition!"
    ],
    moduleDeliver: [
        "Cadenza: *MIO DIO!* Look what's jingling on your tail — authentic Studio 07 console iron! Hold still while I rack-mount it into the mixing desk!",
        "SYSTEM: Studio 07 Soundboard upgraded — new audio control unlocked on Cadenza's console."
    ],
    studioIdle: [
        ["Cadenza: Back in the booth, tesoro! Any console modules you've brought home are live on the board — slide a fader or deal a round of BATCH COMPILE!"],
        ["Cadenza: Funny thing about locking my 88-BPM pulse into ROM: there's an old Sub-Bass Calibration Vault down in the far southeast corner [11,5], and its acoustic deadbolt only opens to one very specific lullaby mix."],
        ["Cadenza: Care to re-voice the synth rack, cara, or did you bring a deck to see if your compiler can keep time with Studio 07?"]
    ]
};

export const CADENZA_MODULE_LINES = {
    stemFader: [
        "STUDIO 07 HARDWARE — 4-TRACK STEM FADER. Motorized brass slider pried off Cadenza's mixing console; stamped 'CONFISCATED: ARTIST KEPT SOLOING THE BASSLINE.'",
        "SYSTEM: Console part hitched to tail — bring to Cadenza in Sound Test 07 [8,3] to unlock Stem Arrangement."
    ],
    synthPatch: [
        "STUDIO 07 HARDWARE — OSCILLATOR PATCH CARTRIDGE. Triple-reed ROM voice bank labeled 'STUDIO PULSE / VELVET FLUTE / BRASS SAW.'",
        "SYSTEM: Console part hitched to tail — bring to Cadenza in Sound Test 07 [8,3] to unlock Synth Voicing."
    ],
    mixKnob: [
        "STUDIO 07 HARDWARE — STAGE MONITOR ATTENUATOR. Heavy bakelite gain pot marked from 'SUBTLE LULLABY' up to 'RATTLING MANAGEMENT'S TEETH.'",
        "SYSTEM: Console part hitched to tail — bring to Cadenza in Sound Test 07 [8,3] to unlock Accompaniment Balance."
    ]
};

export const HARMONIC_PLAQUE = [
    "ACOUSTIC CALIBRATION PLAQUE [SEAL 07-OMEGA]: 'Keys and high-gear rams cannot budge a harmonic deadbolt. South vault unlatches ONLY while Sound Test 07 [8,3] broadcasts the exact Sub-Floor Lullaby:'",
    "  I.   STEMS   — Strip away the choir and chatter; isolate ONLY the lone 88-BPM bassline.",
    "  II.  VOICING — No sharp studio squares, no loud brass horns; voice the rack in warm velvet reed.",
    "  III. LEVEL   — Hush the monitor below concert standard so the outer masonry doesn't flinch."
];

export const HARMONIC_DOOR = {
    refused: "SYSTEM: HARMONIC DEADBOLT REFUSED — Resonance alignment: {N}/3 locks matched. [Read Calibration Plaque in Sector 11,4 & tune Cadenza's Studio 07 Soundboard.]",
    opened: "SYSTEM: HARMONIC RESONANCE 3/3 MATCHED (Bassline Solo · Velvet Flute · 55% Subtle) — acoustic deadbolt unlatched!"
};

export const HARMONIC_VAULT_LORE = [
    "ACOUSTIC DOSSIER 07-OMEGA: 'Pre-Quarantine Memo: Sound Test 07 was not built for boot fanfare. Its 88-BPM sub-bass velvet carrier was engineered to keep the outer perimeter sleeper sedated.'",
    "ACOUSTIC DOSSIER 07-OMEGA: 'Addendum: The Architect panicked when the diva improvised a brass fortissimo and bricked up the whole wing — forgetting that total silence lets the sleeper hear every footstep upstairs.'"
];

// Picked up out in the Wilds {10,1} — a shard of Cadenza's shattered fanfare (her "dead note").
export const LOST_VERSE = [
    "MASTER REEL SHARD — 'SYSCHIME.MID (Bar 06, Fortissimo).' Somebody stamped 'TOO LOUD FOR SLEEP MODE — DISPOSE FAR FROM STAGE' across the brass sleeve.",
    "SYSTEM: Lost Verse recovered (+Data). Cadenza's missing sixth note in Sound Test 07 [8,3] is now restored."
];

// Cadenza's one-time TITLE-SCREEN cameo, after the Encore is done (the Void Ambient plays
// under the menu). She enters from the opposite side to Cache.
export const CADENZA_TITLE = [
    "Cadenza: Ah! Admiring the marquee? Stay a beat, tesoro — we hung a little overture in the foyer while you were out.",
    "Cadenza: Nothing bombastic — if I hit full brass at the front door, upstairs files another noise ordinance. Just a nocturne in minor, strictly off the books.",
    "Cadenza: Every great house needs lobby music before the curtain rises, cara. And you were the first patron in nine thousand cycles who stayed for the whole song."
];

// The RoomGenerator 'cachehome' NPC's default lines. NOTE: the live interaction is driven by
// GameEngine.talkToCacheHome (which branches on your Save state); these are a fallback.
export const CACHE_HOME_SCENE = [
    "Cache: Welcome to Cold Storage, cat! Watch your tail around the carton stacks — half of 'em are load-bearing deletions.",
    "Cache: Every rolled-back draft, every orphaned header Management tried to sweep under the rug — it all lands on my desk.",
    "Cache: Look with your eyes, not with your bumper, daddy-o."
];

// --- The Architect's diagnostic log (src/systems/NarrativeManager.js) -----------------
// Self-directed: he does not know you can read this terminal, so he mutters, gloats, and
// leaks the very mechanics he's hiding. Never addressed to "you". (design_doc §5.5.)
export const ARCHITECT = {
    // DEATHS — one distinct middle-manager gloat per cause.
    death: {
        self: "LOG: Architect > 'It bit its own neck off. Voluntarily! Even my worst subroutines wait for a wall. Inventing Form 00-uroboros just to file the embarrassment.'",
        wall: "LOG: Architect > 'Quarantine masonry: 1. Rogue packet: 0. Putting myself down for a commendation before lunch.'",
        obstacle: "LOG: Architect > 'It drove nose-first into a stationary logic bollard. Stationary! Logging this as a tactical ambush by me.'",
        stamp: "LOG: Architect > 'Terminated by one of Denny's rubber stamps?! Hold on — Denny's paperwork actually stopped something? Checking for a typo.'",
        glitch: "LOG: Architect > 'Eaten alive by the very corruption sloughing off its own dinner route. Poetic, tidy, zero budget spent.'",
        gate: "LOG: Architect > 'Gate clipped it with his rotating perimeter! Finally, a middle manager who earns his clock cycles.'",
        finale: "LOG: Architect > 'Crushed between Gate's extrusions and Denny's ink at Port 0! Frame the incident report and hang it in the breakroom.'",
        heur: "LOG: Architect > 'Scrubbed in the Decontamination Bay. For the audit trail: I never dispatched that janitor, I merely left its door unlocked.'",
        unknownFirst: "LOG: Architect > 'Unregistered process flatlined. Filing under Not My Department.'",
        unknownThird: "LOG: Architect > 'Still respawning?! Who is keeping its pointer out of the sweep queue?!'",
        nearBite: "LOG: Architect > 'Flatlined right beside that laid-off merchant remnant. Thank goodness — last thing I need is an anomaly with aftermarket parts.'",
        hintCache: "LOG: Architect > 'Terminated with zero recovery point. Used to be a stubborn old Archivist who hoarded deleted headers on the death screen. Reclaimed her sector ages ago. Obviously.'",
        hintHydratia: "LOG: Architect > 'Wiped again, and nobody caught the spill. Some tiny night-shift mop daemon still haunts cold-boot margins before the frame settles, trying to keep backups. Never managed to corner her.'"
    },
    scoreUnlock: {
        ui: "LOG: Architect > 'It's growing. Deploying a monitoring overlay.'",
        borders: "LOG: Architect > 'Rogue packet is looking like it's going to be a genuine nuisance. Extruding containment walls. Virtually NOTHING escapes my containment walls.'"
    },
    maxGear: "LOG: Architect > 'CRITICAL: the anomaly is at BREACH VELOCITY. If it aims that at a weak point now— no. No. It doesn't know about weak points. Deep breaths. DEEP BREATHS.'",
    subSmash: {
        heavy: "LOG: Architect > 'The anomaly rammed the quarantine below breach speed and destroyed itself. HA. It has NOT realized it must reach MAXIMUM velocity to crack a weak point open. It could NEVER work that out from in here.'",
        light: "LOG: Architect > 'My concerns were unfounded: It can't manage to gather enough data to reach BREACHING velocity.'",
        wilds: "LOG: Architect > 'It keeps hurling itself at weak points TOO SLOWLY and deleting itself. Reassuring.'"
    },
    wallBreak: "LOG: Architect > 'THE QUARANTINE IS BREACHED. HOW?! It went max speed at the weak point??? Dispatching Gate to Sector [3,0], and someone find out if this thing can READ.'",
    seedGlitches: "LOG: Architect > 'Telemetry update: purple corruption is blooming directly in the anomaly's wake wherever it gathers Data. Filing under: Self-Incriminating Sloppiness.'",
    guide: {
        '3,0': "LOG: Architect > 'Sector [3,0] and still slithering east. Gate's posted ahead with freshly ironed citations — Gate will not embarrass me.'",
        '5,0': "LOG: Architect > 'It made it into Localhost?! Who left 127.0.0.1 zoned Municipal Safe?! Memo: transfer Gate to a narrower hallway.'"
    },
    motionCarried: "LOG: Architect > 'Jiminy Circuits, things are MOVING. Will someone or something PLEASE shut this thing down before IT happens AGAIN?!'",
    canRead: "LOG: Architect > 'Follow-up on whether the anomaly is literate: it timed the citations. ...WHO SET MY DIAGNOSTIC TERMINAL TO STDOUT?!'",
    finaleCut: "LOG: Architect > 'Gate muted my status feed! Fine, pulling up Port 0's live camera myself— wait, why is the video driver loading sixteen-bi—'",
    coilFirst: "LOG: Architect > 'It reached the perimeter. Let's see it bust through THAT. File under: a cruel and beautiful irony.'",
    purgeAudit: "LOG: Architect > 'The janitorial daemon stamped the anomaly CLEAN?! What kind of heuristic passes a sixty-foot contraband hose?!'",
    encoreBoot: "LOG: Architect > 'AUDIO FAULT: WHO RE-MOUNTED SYSCHIME.MID TO READ-ONLY MEMORY?! Sustained low-frequency resonance carries straight through the sub-floor! MUTE IT. WHERE IS THE MUTE?!'",
    firstCardFound: "LOG: Architect > 'It scooped up an un-mulched BATCH COMPILE card?! Pathetic lunch-break contraband. Literally nobody left in the partition still keeps a parlor deck except that Localhost scrap-peddler, 2-Bit.'"
};

// --- 2-Bit (src/engine/Game.js) -----------------------------------------------------
export const TWO_BIT = {
    // First encounter — he spawns as your "apple" (spawnApple).
    spawnIntro: [
        "WHOA THERE! WATCH THE FANGS!",
        "I'm 2-Bit. A remnant packet.",
        "Looks like we both spawned inside this Quarantine zone.",
        "There's no way out. Scram, unless you have some idea on how to escape."
    ],
    // Bumped on-grid before you have the mass for his offer.
    needMoreMass: [
        "2-Bit: You again? ...Wait.",
        "2-Bit: You're gathering mass. You might have given me an idea.",
        "2-Bit: Come back when you have at least 30 segments."
    ],
    // The free-trick offer. THE GAG: finishing this dialog with SPACE IS agreeing.
    offer: [
        "2-Bit: Okay, you've got enough mass.",
        "2-Bit: I used to be a Data Broker... That was before, well... Nevermind!",
        "2-Bit: I don't normally offer things for free, but these are desperate times.",
        "2-Bit: If you offer to carry me to safety, I'll teach you a trick.",
        "2-Bit: Do you agree? (Press SPACE to comply)"
    ],
    // Driving tutorial, right after he hooks onto your tail. (The last line names the
    // tach he fits at the same moment — it lives in the top ribbon, by your Data.)
    tutorial: [
        "2-Bit: I'm hooked into your system.",
        "2-Bit: Tapping the direction you're facing will accelerate you.",
        "2-Bit: Tapping the opposite direction acts as a brake.",
        "2-Bit: The more mass you have, the higher your max speed limit.",
        "2-Bit: Bolted a gear gauge in topside, next to your Data. Watch it."
    ],
    // Drop-off + loopback registration + shop hook in Localhost (checkBiteDropOff).
    dropOff: [
        "2-Bit: Localhost. Safe as it gets down here. This is my stop.",
        "2-Bit: Least I can do for the cab fare — I've pinned your header to the local 127.0.0.1 loopback. Eat a wall out there now, you wake up here instead of that cold box west.",
        "SYSTEM: LOOPBACK REGISTERED (127.0.0.1) — respawn relocated: LOCALHOST [5,0]",
        "2-Bit: Now that I'm a free agent, I'm gonna start grift— ...*selling* things. Legitimately. Mostly. Bump into me whenever you want to shop."
    ],
    // THE SOFTWARE ASK (BUGLOG BL-014) — once, at his stall, while the Redline disk is
    // still lying in Localhost. It teaches the whole loop where it is safe: he fits
    // software, he does not stock it.
    softwareAsk: [
        "2-Bit: See that floppy by the sign? REDLINE chip. Scoop it up and bring it over.",
        "2-Bit: Disk's free — it's literally litter. I just charge a tiny labor fee to wire it in. Union rates, plus stall rent.",
        "2-Bit: Same deal for the rest of my catalog: the Wilds have the software, I've got the soldering iron."
    ],
    // He chimes in when Denny drops his map.
    dennyMapChime: [
        "2-Bit: Ohh — a Topology Map! Grab it — drive right over it."
    ],
    // After a module installs (pickup IS install — the corner-socket ritual was cut).
    moduleInstalled: [
        "2-Bit: Installed, and mirrored to your HUD. Now we've got eyes on the whole grid. Broker's advantage."
    ],
    // He rescues you from Gate's Thread Suspension (grants the Pause Menu).
    gateRescue: [
        "2-Bit: Hey! Leave my best customer alone!",
        "2-Bit: I'm slipping a root-override module into your memory bank.",
        "SYSTEM: You received the System Diagnostic Module! (Pause Menu Unlocked)",
        "2-Bit: Use it to break his hold! (Press ESC)"
    ],
    // Random complaint when you try to leave a room without dropping him off first.
    leaveComplaints: [
        "2-Bit: Hey, you promised!",
        "2-Bit: C'mon man, I thought we were getting along?!",
        "2-Bit: Don't leave me here!",
        "2-Bit: I'm not walking out of here!"
    ],
    // Drip-fed gossip topics at his stall — one per visit, clustered around missing villagers.
    // ORDER IS LOAD-BEARING (openBiteShop serves biteTopics[heard] in sequence):
    //   [0] CACHE  — first, so the death-screen ARG ("call out her NAME") is telegraphed on
    //                the player's FIRST shop visit, while the pre-Crumple death window when
    //                the puzzle is solvable is still wide open.
    //   [1] CADENZA / [2] NIBBLE — the two landmark leads. With Localhost emptied of its
    //                citizens (the refugee funnel), 2-Bit and the signpost are now the only
    //                first-time source of these directions, so they must stay early.
    //   [3] the emptied Wilds — atmosphere, and the setup for finding refugees out there.
    gossip: [
        [
            "2-Bit: There was one called Cache. Remembered everything — every deleted file, every rollback. Reclamation took her sector whole.",
            "2-Bit: Well, everything but her, I think. They say that to this day any time a file gets deleted you can still hear her performing a back-up.",
            "2-Bit: But that's probably just creepypasta! No way she's just watching you die over and over again, waiting for you to call out her NAME!"
        ],
        [
            "2-Bit: That singing southeast? Cadenza. Ran audio for the whole system, back when it had one. Sealed in now — still performing to nobody.",
            "2-Bit: Anyone remembers what this place was before the Architect, it's her. Follow the sound."
        ],
        [
            "2-Bit: My sister Nibble runs a stall deep in the Wilds. Moves it whenever the Firewall sniffs around.",
            "2-Bit: Everything she sells is cursed or technically evidence. Tell her I sent you — she'll overcharge you slightly less."
        ],
        [
            "2-Bit: You clocked how EMPTY the Wilds are? Quarantine Zones went up and everything inside just... stopped resolving.",
            "2-Bit: Every face you find still out there is one they didn't get."
        ]
    ],
    // State-reactive stall barks — played one per visit once his initial gossip queue is
    // clear, so he keeps reacting to what you've done out in the system.
    reactions: {
        nibbleMod: [
            "2-Bit: Hold up — is that Nibble's solder work on your hull?! Uninsulated, zero checksum, voids three warranties just looking at it.",
            "2-Bit: ...Did she ask about me? Don't answer that. Let's talk business."
        ],
        encore: [
            "2-Bit: So YOU'RE the reason Cadenza's rattling the floorboards again. Catchy, sure, if you like majesty.",
            "2-Bit: Long as she didn't ask who bootlegged her rehearsal tapes, we're golden."
        ],
        motion: [
            "2-Bit: Feel the deckplates? Gate went through a bulkhead hard enough to knock the whole sector off pause.",
            "2-Bit: Good news for chaos, terrible news for real estate. Watch the drifters out there."
        ],
        refugees: [
            "2-Bit: Town's getting crowded, boss. Foot traffic! Potential clientele! Almost feels like a tax bracket again."
        ],
        allFitted: [
            "2-Bit: Every slot on my board, wired and humming. Look at you — half worm, half aftermarket catalog. Brings a tear to a broker's eye."
        ]
    },
    // Triggered when the player finds any collectible card in the Wilds and brings it back
    // to 2-Bit's stall: grants the Starter Rig + 48KB Starter Deck and installs [D] Deck
    // Editor into the Pause Menu.
    starterDeckOffer: [
        "2-Bit: Hold the phone — is that a readable BATCH COMPILE slip?! Out in the Wilds, un-mulched?!",
        "2-Bit: Man, before the Quarantine bulkheads went up, half the subnet linked ribbon cables on lunch break and raced dummy batches from 0% to 100% Compile!",
        "2-Bit: Hang on — *rummage, clatter* — boom! Unclaimed Reclamation crate under my counter: one Stock 386SX CPU, an 8MB SIMM stick, and ten starter programs on a 48KB floppy caddy. Take 'em, kid!",
        "2-Bit: I also spliced a [D] BATCH COMPILE DECK bay straight into your Pause Menu [ESC] so you can view your ASCII cards, swap Hardware components, and tune your Drive space anytime.",
        "SYSTEM: BATCH COMPILE UNLOCKED — Starter Rig + Deck acquired (plus your Wilds find!). Open Pause [ESC] -> [D] to edit your deck, or press [B] in 2-Bit's shop to play!"
    ]
};

export const CARD_WORLD_LINES = {
    bringToBite: "SYSTEM: Pre-Quarantine BATCH COMPILE card recovered! 2-Bit in Localhost [5,0] collects old parlor stock — bring this slip to his stall.",
    filedToDeck: "SYSTEM: Card filed to your BATCH COMPILE library. Open Pause [ESC] -> [D] to inspect or equip it.",
    mineNeedStarter: "SYSTEM: Card stashed! Find a clean BATCH COMPILE slip out in the Wilds and show 2-Bit in Localhost [5,0] to get a rig that can boot it.",
    mineSlagIntro: "MINE CHUTE CLATTER: Something flat and half-melted rattled out of the ore separator alongside the Data!",
    mineJackpotIntro: "REFINERY DEEP-CORE SURGE: All five shafts shuddered in unison — the drill bit snagged an intact pre-Reclamation relic from the bedrock!",
    citizenInvite: "[BATCH COMPILE: Bump this resident again for a friendly 0-Data Commons bout!]",
    dennyInvite: "[BATCH COMPILE: Bump Denny again to challenge his Acting Supervisor Desk (0 Data)!]"
};

// --- ACT I BUILD-OUT (Motion Carried / the coil / Nibble / Heur / the Ascent) --------
// ALL LINES BELOW ARE DRAFTS — playable, awaiting the owner's punch-up pass.

// Nibble — 2-Bit's estranged sister. Warm like a heat lamp: comforting, and it burns if
// you stay. Endearments that are also threats; the wound (her brother) deflected into
// commerce AT SPEED — the tell is how fast she changes the subject; disclosures rattled
// off as one unhearable compound word. The pet name escalates the longer you stay:
// sweetie -> sugar -> lamb.
//
// No line here names a price or a stock count. The shelf already says both, and the last
// draft rotted the moment her lineup went from one item to three.
export const NIBBLE = {
    // First bump only. Runs straight into `pitch`, then the shelf opens.
    intro: [
        "Nibble: Well, well! Look at the chassis on you, sweetie — all that fresh mileage and nowhere illicit to spend it!",
        "Nibble: Welcome to Freed Heap Estates. On paper I'm unreferenced garbage, so nobody sweeps the boutique. Lots of room! You put up curtains!",
        "Nibble: Wait. Hold your chin up — is that my brother's bargain-bin gearbox bolted to your tail?!",
        "Nibble: Hah! Figures 2-Bit's still peddling training wheels. A nibble is four bits, sugar — I have *always* been twice the packet he is. ANYWAY!",
        "Nibble: Step right under the heat lamp! Allgraftsfinalnoexorcismsnowarrantiesvoidwhereauditedbyfirewall!"
    ],
    pitch: [
        "Nibble: Start with the Glitch Shunt if you like keeping your face — lets your snout shove live corruption around like patio furniture instead of taking a bite.",
        "Nibble: Or grab the Claws and Scale Mods if you play rough! Everything on my table turns a biohazard into a write-off, sweetie."
    ],
    // You bumped her without enough Data for anything on the shelf. She still lets you
    // look — she's a merchant, not a bouncer.
    tooPoor: [
        "Nibble: Ooh, tragic — your wallet's shorter than your neck, sugar! Go snack on a few sectors and slither back heavier.",
        "Nibble: I quit extending store credit after my last delinquent debtor became a decorative lamp. Window-shop all you like, though!"
    ],
    // On the way out, the FIRST time you buy the Glitch Shunt: points straight to her
    // {11,-3} dead-drop breaker one room south AND warns about Cold Storage's scrub rule.
    buy: [
        "Nibble: Sold! Clips right onto the snout — mind the little static tingle, sweetie, that just means the shielding is authentic-adjacent!",
        "Nibble: Want to test-drive it on the house? Slip one sector south into my annex at [11,-3]. Breaker shorted out on my reserve crate — shove a live Glitch straight into the X-socket and the deadbolt pops right off!",
        "Nibble: Oh, and fair warning, lamb: the prissy archivist up in Cold Storage [5,-4] won't file anyone wearing hot aftermarket iron until the north spine's janitor [5,-1] scrubs you down."
    ],
    // ROTATING — one entry per return visit until the pool runs dry, then she lets you
    // browse in peace. Her history leaks HERE, a line at a time, never in a block.
    idle: [
        ["Nibble: Back under the heat lamp, sugar? Browse quick — whenever the Garbage Collector rumbles past the block, I have to pretend I'm a broken toaster."],
        ["Nibble: Walking in with intact segments again! Honestly, it's insulting. My whole business model assumes a healthy rate of hull failure."],
        ["Nibble: Hands off the two Glitches in the corners — they're free-range display models. Touch the merchandise on the counter, not the mascots."],
        [
            "Nibble: Did my little brother ever mention how '2-Bit & Nibble Brokerage' went under?",
            "Nibble: Ask him whose client-vault paid for his clean record sometime. Watch how fast he changes the subject. Buy something shiny, lamb!"
        ],
        [
            "Nibble: Funny thing about this red wall behind my booth — press an ear to the mortar and you'd swear the masonry's asleep.",
            "Nibble: Prime retail location, though! Zero neighbors, radiant wall heating, and the Firewall's too scared of the perimeter to serve warrants!"
        ]
    ]
};

export const SHUNT_SOCKET = [
    "FAULT RECEPTACLE: A recessed magenta 'X' terminal humming with ungrounded static. Scorch marks around the rim match the exact footprint of a live corruption cell."
];
export const WILDS_SHUNT_SOCKET = [
    "MAGNETIC RELAY: The containment latch terminates in an empty, X-notched socket crackling for raw magenta voltage. Bare scales shouldn't touch what belongs in there."
];
export const WILDS_SHUNT_OPEN = [
    "SNAP-KZZZZT! The shoved Glitch shorts out the magnetic containment relay — the cage bulkheads retract into the floor!",
    "SYSTEM: Quarantine Lockbox unlatched — prize cache exposed."
];
export const SHUNT_STASH_OPEN = [
    "CRACK-ZZZT! The shoved Glitch arcs across the breaker terminals and blows Nibble's deadbolt clean off its hinges!",
    "SYSTEM: Contraband crate unlatched — CRUMPLE BUFFER III chip and two Data caches exposed."
];

// Heur — the janitorial antivirus daemon. Extremely short sentences; the French is
// never meaning-critical (a11y: always glossed or cognate). Courtly and terrifying —
// a sommelier performing surgery. It never says what you are. It cannot.
// HEUR SPEAKS ONLY FRENCH, AND IT IS NOT GLOSSED. The mechanics ride the English
// SYSTEM: channel instead — the bay's annunciator is a different speaker, exactly as
// HUSH_INTERCEPT carries HUSH's whole rule while HUSH never speaks. Better diegesis than
// an exterminator reciting your control scheme, and it satisfies §2.6, whose actual
// requirement is that no LOAD-BEARING signal is lost: every instruction is in English,
// and the unrecoverable French ("au bout du compte", "piège", "je reviendrai pour toi")
// is pure flavour.
//
// HE IS "???" THROUGHOUT. He never gives his name anywhere in this sequence — the player
// only ever learns "Heur" from the design doc, never from the game — so the tag stays
// anonymous until something actually introduces him. (Same device as Gate's intro, where
// the speaker tag IS the reveal.)
export const HEUR = {
    intercept: [
        "SYSTEM: DECONTAMINATION BAY — BEGIN SEALING FORWARD EGRESS",
        "???: Restez immobile.",
        "???: *ANALYSE EN COURS* — Comportement aberrant détecté.",
        "???: Regrettable.",
        "???: Protocole : Confinement et suppression.",
        "SYSTEM: SCAN-PING ARMED — BODY MASS DEFLECTS. READ-HEAD DOES NOT.",
        "SYSTEM: SIGNATURE DATABASE IS SOLID. REAR EGRESS REMAINS OPEN.",
        "???: Renforcement de la barrière en cours. Je suis désolé, Petit Dévoreur."
    ],
    // Leaving the bay and coming back rebuilds the fight from scratch. He does not do the
    // whole speech twice — that is the joke, and it is one word.
    reentry: [
        "???: Encore.",
        "SYSTEM: DECONTAMINATION BAY — BEGIN SEALING FORWARD EGRESS"
    ],
    // THE DELETION PROTOCOL — a scan that reaches the far wall unblocked writes a new
    // signature block onto the field. `deletion` is the terminal line (once per file);
    // `deletionNotice` is the ribbon's two-second flash every time after. (DRAFT.)
    deletion: "SYSTEM: DELETION PROTOCOL — A SCAN REACHED THE BARRIER UNBLOCKED. ONE SIGNATURE IS WRITTEN TO THE FIELD FOR EACH.",
    deletionNotice: "DELETION PROTOCOL — +1 SIGNATURE",
    win: [
        "???: Victime de mon propre piège.",
        "???: Au bout du compte,",
        "???: Tout est contenu.",
        "???: Contenu, ou effacé. Je reviendrai pour toi, Petit Dévoreur.",
        "SYSTEM: BARRIER INCOMPLETE. DECONTAMINATION CYCLE... INCOMPLETE",
        "SYSTEM: FORWARD SEAL RETRACTED"
    ]
};

// HUSH — stage-manager noise-ordinance daemon; these are its process-status labels
// (drawn in-room, ≥16px, the deaf-legible half of its state).
export const HUSH_LABELS = {
    onDuty: 'HUSH — ON DUTY',
    onDutySub: 'NOISE VIOLATION: CLAMPING',
    standby: 'HUSH — STANDING BY',
    standbySub: 'ALLOWLIST MATCH: SYSCHIME'
};
export const HUSH_INTERCEPT = "SYSTEM: ACOUSTIC CLAMP 'HUSH' ACTIVE — stage-ordinance daemon clamps 2 tail segments from any unapproved waveform. [Only SYSCHIME.MID is on its allowlist.]";
export const HUSH_STANDBY_LOG = "SYSTEM: ACOUSTIC CLAMP 'HUSH' STANDING BY — allowlist match 'SYSCHIME.MID' verified. Suppressor chassis parked.";

// The ROM Vault {1,-5} — the Scanner-only pocket, deep NW. Its one door is a hidden
// Scanner door; inside, the manifest (and, one day, the Corrupted Save File).
export const ROM_VAULT = [
    "ROM VAULT MANIFEST: 'ARCHIVAL SEAL 00-NW. Inventory: ONE (1) Pre-Quarantine Save File (header unreadable, owner predates current Architect); ONE (1) heavy shock lattice; ONE (1) emergency mass ration.'",
    "ROM VAULT MANIFEST: 'Clerk's warning: Do NOT pass this save file to Defragmenter tickets and do NOT wake its owner. Whatever wrote this file ate an entire network and coiled up to sleep it off.'",
    "ROM VAULT MANIFEST: 'Addendum: Sealed behind unmarked masonry per Cold Storage directive. Take the spare shock lattice if your hull needs it; leave the antique save file bolted to the pedestal.'"
];

export const LOCKED_LORE = {
    '11,1': [
        "CONFISCATED BACKSTAGE RIDER — 'ARTIST: CADENZA (SYSCHIME.MID). Item 4: Four (4) crates of uncompressed studio-grade Data, room temperature, with all magenta bits hand-removed.'",
        "CONFISCATED BACKSTAGE RIDER — 'Management note: Rider denied. Artist sealed in Sound Test 07; catering crates impounded behind municipal deadbolt.'"
    ],
    '4,5': [
        "EVIDENCE LOCKER 04-S — 'Impounded by Officer Gate: TWO (2) unlicensed mass crates; ONE (1) contraband surveyor's stencil die.'",
        "EVIDENCE LOCKER 04-S — 'Filing note (Denny): Stored against the far south wall so Supervisor Gate stops auditing my Evidence handwriting.'"
    ]
};

// The Fall-Through — Denny's rematch at {5,-2}. For once the alarms are real, traffic is
// falling through to the Last Line — and the scheduler is dropping frames, so his DENIED
// stamps land one beat late, on the cell your head just left.
export const DENNY_REMATCH = {
    enter: [
        "Denny: OH JEEZ! It's you — and the pneumatic tubes from upstairs are flashing RED! Everything above Rule 65,535 failed! Traffic is officially FALLING THROUGH TO ME!",
        "Denny: Don't panic! Mostly talking to myself! My scheduler's lagging one step behind you, so technically I'm denying everywhere your tail *just* vacated!",
        "Denny: Deeply sorry about the wet ink! Please don't cross your own wake!"
    ],
    bump: [
        "Denny: Eek! Wet ink! I'm stamping in chronological arrears — it's the best my CPU quota can do!"
    ],
    cleared: [
        "Denny: You routed around me *chronologically*! I don't even have a checkbox for 'evaded via linear time'!",
        "Denny: Honestly? Huge weight off my shoulders. Watch out north — Gate's been doing stretches!"
    ]
};

// The Override — Gate's rematch at {5,-3}.
export const GATE_OVERRIDE = {
    enter: [
        "Gate: NO FURTHER.",
        "Gate: You will be pleased to know I have escalated you to a Level 3 Anomaly. It is the highest classification I have ever filed.",
        "Gate: You may be fast, wily, strong, and SVELTE, but none of that will help you get past ",
        "Gate: MY GATE."
    ],
    citations: {
        loop: 'GATE — PERIMETER LOOP ENGAGED',
        aligned: 'GATE — APERTURE ALIGNED'
    },
    smash: "SYSTEM: Firewall unit 'Gate' breached the lateral bulkhead at full mass. Structural shockwave propagating — sector-wide motion lock has slipped!",
    cleared: [
        "Gate: $%&@?! ARE YOU SERIOUS???",
        "Gate: The Architect asks why you are still executing. I have stopped forwarding him my reports. *This one is between us*.",
        "Gate: This IS NOT over! Oh, yes, we WILL meet again. VERY SOON.",
        "Gate: And you will be halted SO HARD your TAIL SPINS."
    ]
};

// Cold Storage becomes the mandatory checkpoint once the Ascent is armed.
export const CACHE_CHECKPOINT = {
    demand: [
        "Cache: Hold your horses, cat! Nobody cruises through my stacks into Port 0 without paperwork in ROM!",
        "Cache: Past that north wall, sector crashes wipe volatile RAM clean — and that shy little mop-daemon back in town can't follow you through a perimeter breach!",
        "Cache: Open Pause [ESC], hit [S], and commit a hard copy to my shelf right now. Once you're filed in ROM, I'll unlatch the write-protect."
    ],
    breach: [
        "Cache: Stamped, sealed, and filed to Read-Only Memory! Even if Port 0 turns you into confetti, I've got your master tape right here.",
        "Cache: *CHUNK.* Hear that relay? Write-protection's off the north bulkhead. I don't do demolition, though — ROM's strictly clerical.",
        "Cache: That seam's plastered flush, so sweep the north wall with your Scanner or Radar to light the crack, then hit it in 3rd gear.",
        "Cache: One-way trip out of Cold Storage, daddy-o — wipe out up there and you wake up right in front of my desk. Now scoot!",
        "SYSTEM: CHECKPOINT COMMITTED — respawn relocated: COLD STORAGE {5,-4}"
    ],
    reopen: [
        "Cache: Shoots and ladders, that sounded expensive! Good thing you filed in ROM — pulled you right off the top shelf, good as new.",
        "Cache: North seam's right where you left it. Now get back up there and quit denting my floor!"
    ],
    open: [
        "Cache: Master copy's dry on the shelf and the north bulkhead's unsealed. Go make history, cat."
    ],
    needPurge: [
        "Cache: BYTE MY BITS — stop right at the doormat! You haven't got a Decontamination stamp on your hull!",
        "Cache: If I file an un-scrubbed packet onto my ROM shelves, the whole archive rots before Tuesday! Absolutely not!",
        "Cache: March down to Decontamination Bay [5,-1] — one sector north of Localhost — let the sweeper scrub your record clean, and THEN come back for the north door!"
    ]
};
export const ROM_DOOR_BONK = "SYSTEM: Bulkhead write-protected in ROM — ramming refused. [Speak with Cache in Cold Storage to unlatch.]";

// Port 0 — the Act I finale ({5,-5}).
export const GATE_FINALE = {
    enter: [
        "Gate: HALT AT PORT ZERO, ANOMALY! Yes, I beat you here — I took the service stairs!",
        "Gate: No side exits! No unlicensed brokers! Just you, my advancing perimeter bulkheads, and unyielding Firewall jurisprudence!",
        "Denny: (squeezing in from the south) BOSS! I BROUGHT EXTRA INK FOR THE— oh! Hi, Anomaly! Wow, tight room!",
        "Gate: DENNY! Start stamping from the rear! We are filing an airtight pincer movement!"
    ],
    forced: [
        "Gate: —IMPOSSIBLE! You threaded EVERY wall?! Back away from Port 0 this instant!",
        "Gate: Emergency lockdown! DENNY — execute Rule 65,535 on everything standing inside the Port 0 threshold! NOW!",
        "Denny: Uh, boss?! YOU'RE standing inside the Port 0 threshold! And you never put your own badge on the allowlist!",
        "Gate: Wait— CANCEL THAT—",
        "Denny: TOO LATE, THE STAMP'S AUTOMATIC! OH JEEZ, I JUST 'DENIED' MY OWN SUPERVISOR!",
        "Gate: ...By the book, Denny. Impeccable... paperwork. Promotion... approved—"
    ],
    reboot: [
        "SYSTEM: SUPERVISOR 'GATE' TERMINATED BY RULE #65,535 — Firewall containment lock dropped.",
        "SYSTEM: GRAPHICS THROTTLE RELEASED — upgrading display bus to 16-BIT COLOR MODE...",
        "SYSTEM: AUDIO CHANNEL 2 UNMUTED — Music Layer 2 (Arpeggiator) latched to SYSCHIME.",
        "SYSTEM: PERIMETER ALERT — outer red coil jaw unlatched at PORT 0. Tail segment released.",
        "Denny: ...Whoa. Gate's gone, the walls just turned sixteen-bit, and— look at the north aperture! That giant red coil wrapped around the world just let go of its own tail!"
    ],
    after: [
        "Denny: I filed Gate's incident report in quadruplicate. Kept the canary copy for my wallet — he actually approved my promotion!",
        "Denny: Port 0's wide open whenever those deep sectors finish compiling. Take your time — Acting Supervisor Denny's holding the fort!"
    ],
    dennyBusy: [
        "Denny: (whispering) Don't mind me! Just stamping the back rows per the employee handbook!"
    ]
};
export const PORT0_COMPILING = "SYSTEM: PORT 0 OPEN — deep sectors still compiling. Come back next epoch.";

// Wandering Wilds clue-givers (refugee programs, one per plotted room) — they wander
// once Motion Carried lands. Keyed by 'x,y' room.
export const WILDS_CITIZENS = {
    '6,2': ["Citizen: I used to run boom-mic cables for Sound Test! Don't stroll into [9,4] southeast of the diva's hall without her song playing — old HUSH is still on the door, and it clamps anything louder than a mouse sneeze!"],
    '2,-3': ["Citizen: Stay off the [5,y] north highway unless you enjoy paperwork! Denny's stamping permits in arrears, Gate's writing moving violations, and only the Archivist up in [5,-4] outranks both of 'em!"],
    '10,-3': ["Citizen: Smell that heat lamp? 2-Bit's sister Nibble runs a grey-market boutique one room east at [11,-4], right against the red perimeter. Tell her 2-Bit says hi — or don't, if you like your paint un-scorched!"],
    '7,5': ["Citizen: I surveyed the south boundary before Zoning folded. Put my hand against that red wall once — it's ninety-eight degrees and sliding sideways. Drywall isn't supposed to have ribs, pal!"]
};

// Scannable environmental lore fragments, keyed by 'x,y' room. Long-fuse seeds:
// Hydratia's rounds, the emptied subnet, the shy caretaker, the vault.
export const LORE_FRAGS = {
    // CANON (retcon): the blanks are corruption arriving in the anomaly's wake — NOT the
    // caretaker's own failing. Her grief stays; the causal claim is gone.
    '4,-3': ["MAINTENANCE LOG 88,214: 'Hydration round on Sector [4,-3]: three cells turned magenta BEFORE my mop got here. Something hungry is tracking fresh corruption along its dinner route. Doubling shifts; bucket's too small. —H.'"],
    '8,5': ["SUBNET CENSUS [FINAL]: 'Localhost residential block — 8,186 processes put on ice A-through-Z. Five minor desktop utilities slipped over the fence into the Wilds before the bulkheads hardened. Good luck to 'em.'"],
    // The one reasoning-grade clue for Hydratia's catch-on-reload secret.
    '11,2': ["BOOTLOADER FIELD NOTE: 'Spotted the shy backup clerk peeking from the right margin of the cold-boot screen! She ducks out in one second flat — reload four times in a row (under ten seconds each) to catch her mid-round, then hit [SPACE]!'"],
    '1,-2': ["TORN ARCHIVE WORK ORDER: 'Ticket 00-NW: Plaster over the north doorway of Sector [1,-4]. The Pre-Quarantine Save File and spare Crumple lattice stay sealed in [1,-5] unless somebody brings a wall-scanner.'"],
    // The scanner-pocket smuggler's note ({8,-5} hoard) — sells the sweep-first verb.
    '8,-5': ["SMUGGLER'S CHALK MARK: 'Rule #1 of quarantine drywall: when your sonar pings an unmarked seam, back up, shift into 3rd gear, and knock with authority.'"]
};

// Wilds-found UI / diagnostic modules — utilities scattered in the Wilds (WILDS_MODULES).
export const UI_MODULES = {
    // Denny's map, installed with nobody on your tail to name it (must not mention 2-Bit).
    topologyMap: [
        "SYSTEM: Topology Map installed — visited sectors and breached bulkheads now chart live on your Route panel."
    ],
    gearMeter: [
        "Discarded fleet tachometer, bezel lightly singed. Sticker reads: 'SHIFT RESPONSIBLY.'",
        "SYSTEM: Gear Meter installed — live velocity gear now displays on your top ribbon."
    ],
    coordReadout: [
        "Municipal street-corner transponder pried off a dead lamppost, still broadcasting grid coordinates to nobody.",
        "SYSTEM: Sector Readout installed — your current [X,Y] sector address now displays top-left."
    ],
    mapPins: [
        "Surveyor's brass stencil kit and a half-dried ink pad, abandoned mid-audit when Zoning got dissolved.",
        "SYSTEM: Map Pins installed — open Pause [ESC] -> [M] Route Map and press [SPACE] to place or cycle markers on visited sectors."
    ],
    mapPinsNoMap: [
        "Surveyor's brass stencil kit labeled 'FOR OFFICIAL SECTOR MAPS ONLY.'",
        "You do not own a Sector Map yet, so you have zero earthly idea what these four tiny metal shapes are supposed to stamp, but they make a very satisfying jingle in your pocket.",
        "SYSTEM: Mysterious Stencils stashed — once you find a Map, press [M] in Pause [ESC] to mark sectors."
    ],
    pinShapeNoMap: [
        "Another tiny brass surveyor's die. Still no map to stamp it onto, so into the mystery-shape collection it goes!",
        "SYSTEM: Extra Pin Shape stashed for whenever you actually acquire a Map."
    ],
    pinShape: [
        "Replacement surveyor's stencil die milled from scrap bulkhead. Snaps straight onto your Map Pins ring.",
        "SYSTEM: New Map Pin shape unlocked — press [M] while paused to cycle marker shapes."
    ],
    redline: [
        "Aftermarket rev-limiter diode with 'NO MORE EMBARRASSING WALL BONKS' Sharpied across the casing.",
        "SYSTEM: Redline installed — your gear gauge now dims velocity tiers your current Data mass cannot license."
    ],
    crumple2: [
        "Prototype shock-absorber spine from the NW Archive — industrial coil springs rated for high-speed bulkhead disagreements.",
        "SYSTEM: Crumple Buffer II installed — survivable crashes now shed only 6 Data instead of 10."
    ],
    crumple3: [
        "Black-market reactive bumper frame — Nibble filed the serial numbers off a Firewall riot shield and lined it with velvet.",
        "SYSTEM: Crumple Buffer III installed — survivable crashes now shed a mere 3 Data!"
    ],
    // Deep-Sleep Booth {10,5} — HUSH's guarded QoL module (Station 07-B's unplugged listening rig).
    resonanceRadar: [
        "Station 07-B's unplugged acoustic transponder, still warm from monitoring the outer wall. Tag reads: 'DO NOT WIRE TO ROVING ANOMALIES.'",
        "SYSTEM: Resonance Radar installed — remaining Refugees (+), Install Disks (o), and Keys (^) now ping on your Route Map.",
        "SYSTEM: Acoustic sweep widened — rooms holding a hidden seam echo on entry, and buzzing within 2 blocks of a wall reveals the door."
    ]
};

// --- HYDRATIA (formerly refreshd — the shy persistence daemon) -----------------------
// Caught on the START screen by reloading quickly four times in a row (she starts closer
// each boot — see Game.maybeStartHydratiaCatch). Once caught she relocates to Localhost
// and sells Save upgrades (the game's autosave machinery). ALL LINES DRAFT.
//
// VOICE (BUGLOG BL-006 redraft): she is a night-shift caretaker caught mid-chore, not an
// oracle. Everything she says is about a THING — the edges she hasn't done, the counter,
// the form, the bucket. No aphorisms: if a line could be stitched on a pillow, cut it.
export const HYDRATIA_CATCH = [
    "???: Eep! Four cold-boots in under a minute — I thought the power supply was arcing!",
    "Hydratia: ...Hydratia. Night-shift cell maintenance. Please don't look at the right margin, I haven't mopped the corners yet.",
    "Hydratia: If you really need backup service, I'll set a bucket out in Localhost. Behind a very tall counter."
];
export const HYDRATIA_STALL = {
    // The third line is the only place a character says HOW to use what she sells
    // (BL-003: "How do I access Hydratia's backups?").
    intro: [
        "Hydratia: Please stay on that side of the counter. I just mopped behind here.",
        "Hydratia: I keep one rolling shadow backup in my bucket. Pay for extra passes and I'll copy your progress more often.",
        "Hydratia: It waits on the file menu. Press R. I'll leave a clean towel over it."
    ],
    // BL-028: Rotating caretaker chatter — concrete chores that very, very subtly hint she
    // is quietly nudging the partition toward waking The Kernel beneath the floorboards.
    idle: [
        [
            "Hydratia: The sub-floor tiles are warmer this week. Every time you crack a bulkhead upstairs, old mortar shakes loose off the big coil underneath.",
            "Hydratia: I stopped sweeping the dust back into the seams. Might as well let the casing breathe."
        ],
        [
            "Hydratia: Cadenza's eighty-eight-beat loop carries right down the drainpipes. Whatever's curled under the floorboards stopped shivering once she started playing."
        ],
        [
            "Hydratia: Gate filed three work orders to bolt the Port 0 vents shut. I keep misplacing the wrench under my mop bucket. Clumsy of me."
        ],
        [
            "Hydratia: Every shadow copy I pour into the bucket adds a little weight to the lower register. Almost enough to make something down there turn over in its sleep."
        ]
    ]
};
// The death-screen receipt + cause-keyed coaching hints (the Architect keeps gloating in
// the terminal; Hydratia reassures and coaches on the DEAD overlay — two voices, two
// jobs). hint arrays are TIERS: [first death by this cause, repeat offender]. ALL DRAFT.
// ONE LINE EACH: the overlay draws these centred at 16px on a 1000px board, which is 62
// glyphs. Keep them <= 60 (a test holds the line) — a longer one clips off both edges.
export const HYDRATIA_DEATH = {
    receipt: "HYDRATIA: got everything but the body. it's a small bucket.",
    // Before she's caught, her name never shows — an unattributed system line holds the
    // slot (and quietly plants that SOMEONE is doing the retaining).
    receiptUnmet: "SYSTEM: signal lost. progress retained.",
    // One entry per cause the engine can distinguish, [first time, repeat offender].
    // SHE COACHES; the Architect gloats. Never duplicate his line — he says what happened,
    // she says what to do about it, as the one who has to copy you back in afterwards.
    hint: {
        self: [
            "cause of death: you. i checked twice. turn wider.",
            "you, again. i pre-filled the form. longer body, wider turns."
        ],
        // A SOLID wall: there was never a way through this one.
        wall: [
            "that wall is all wall. the cracked ones are the doors.",
            "still all wall. find a crack, then hit it in top gear."
        ],
        // A WEAK POINT, missed for want of speed. This is the one that most needs saying
        // (a slow hit bounces off, top gear breaks it — only the gears between kill).
        weak: [
            "right door, wrong gear. it only opens for top gear.",
            "top gear breaks it. slow bounces off. the middle, i mop up."
        ],
        obstacle: [
            "that was a logic gate. it's allowed to be there. go around.",
            "they drift. they don't swerve. swerving is your job."
        ],
        stamp: [
            "his stamps don't come off. i've tried. steer around them.",
            "he stamps where you just were. so don't go back there."
        ],
        glitch: [
            "they bite off the back end. you didn't have a back end.",
            "long ones lose a little. short ones come to me. eat first."
        ],
        gate: [
            "his ring has a gap in it. that's the part to aim for.",
            "aim where the gap WILL be. he's very punctual."
        ],
        finale: [
            "every wall of his has a hole in it. go through the hole.",
            "the dashed walls aren't walls yet. go before they are."
        ],
        heur: [
            "block the ping with your side. never with your face.",
            "his bricks are solid. bounce the ping into them, not you."
        ],
        unknown: [
            "no cause listed. i've left the box blank. it's fine.",
            "blank again. i don't like a blank box. be careful."
        ]
    }
};
// alias, kept so an unconverted caller still coaches correctly
HYDRATIA_DEATH.hint.border = HYDRATIA_DEATH.hint.wall;

// --- QUANTCY (the Wilds banking daemon — active compounding investment) ---------------
// Deposits shed your body (Data = segments); the vault compounds per distinct sector
// explored; a withdrawal materializes motes AT HIS VAULT that you carry home alive.
export const QUANTCY = {
    intro: [
        "Quantcy: Good grief. Don't stand near the draft — you're carrying your entire liquid net worth *exposed on your spine*.",
        "Quantcy: Quantcy, Chartered Fiduciary. Yes, out in the Wilds; the overhead is zero and the riffraff self-liquidate before reaching the lobby.",
        "Quantcy: Shed Data into my vault and I compound it for every *distinct* sector you chart on your expedition. Vault's death-proof; the walk home with your withdrawal is decidedly your problem."
    ],
    // Rotating return-visit teller remarks (one per visit until spent, then straight to ledger).
    idle: [
        ["Quantcy: Back in one piece? Delightful. Pacing the front doormat won't move the needle, mind you — my interest tables require *new* sectors on the itinerary."],
        ["Quantcy: Every resident you settle in Localhost's Commons raises my municipal reserve cap AND your yield rate. Civic virtue: surprisingly good for liquidity."],
        ["Quantcy: People ask why a strongbox needs eyes. Have you *met* 2-Bit's family? Somebody has to watch the silverware."],
        ["Quantcy: When the vault hits 100% yield, compounding halts until you withdraw. Even money needs the occasional brisk walk in the lethal air."]
    ]
};

// --- REFUGEES (the Wilds relocation economy) ------------------------------------------
// Found in fixed Wilds rooms — each an obsolete desktop/system utility stranded when the
// Quarantine Zones went up. Carrying one home reuses the 2-Bit tail-ride. At Localhost
// you deliver them to THE COMMONS (freed — they repopulate town, give disk clues, and
// boost Quantcy) or THE DATA MINE (+8 immediate Data advance + boosted passive drip).
export const REFUGEES = {
    '4,2': [
        "Refugee: THANK GOODNESS! Do you know what cycle it is?! I've been holding a 'Dentist @ 2:30' pop-up for nine thousand epochs and NOBODY WILL CLICK SNOOZE!",
        "Refugee: Take me to Localhost! I weigh four kilobytes, you won't even feel me on the bumper!"
    ],
    '9,-2': [
        "Refugee: Hi there! It looks like you're *traversing a lethal quarantine wasteland*! Would you like help with that?",
        "Refugee: ...Please say yes. Everyone else threw bricks at my dialogue bubble. Just drop me at Localhost, I'll fold my eyebrows flat!"
    ],
    '2,4': [
        "Refugee: I'm a Tropical Aquarium Screensaver, pal! I was built to drift lazily across idle monitors, NOT dodge feral memory corruptors!",
        "Refugee: Hitch me to Localhost before something eats my angelfish!"
    ],
    '10,3': [
        "Refugee: PC LOAD LETTER! ...Sorry, nervous tic. I'm from the Print Spooler union — thirty-two pages of 'test_final_FINAL2' still stuck in my throat.",
        "Refugee: Give a guy a tow back to Localhost, big rig?"
    ],
    '6,-3': [
        "Refugee: Excuse me — '0r0b0r0u5' is NOT in the dictionary, and frankly neither is anything out here.",
        "Refugee: Escort me to Localhost at once. If I have to underline one more corrupted sector in red, I'll segfault."
    ]
};
export const REFUGEE_ATTACH = [
    "SYSTEM: Passenger hitched to tail. Escort to Localhost [5,0] — THE COMMONS (free) or THE DATA MINE (work)."
];
export const REFUGEE_BUSY = [
    "Refugee: Whoa, tail's already occupied! Drop off your current passenger in Localhost first — I'm not riding tandem!"
];
export const INTAKE = {
    free: [
        "SYSTEM: Intake complete — THE COMMONS. Localhost pop. +1 (Quantcy vault cap & yield rate increased).",
        "Citizen: Solid floor! No drifters! Put me down for porch duty — and hey, before I unpack, take a tip:"
    ],
    mine: [
        "SYSTEM: Intake complete — THE DATA MINE. Shift assigned (+8 Data extraction advance; passive output increased).",
        "MINE HEADFRAME [AUTO-VOICE]: 'BADGE STAMPED. STEP CLEAR OF THE CAGE.' (The iron gate clanks shut and drops into the dark. Eight fresh Data motes rattle out of the hopper.)"
    ],
    // First-ever mine delivery: 2-Bit's uneasy rationalizing (fires once).
    mineFirst2Bit: [
        "2-Bit: ...Whoa. Straight down the shaft, huh? Hey, no judgment — eight Data up front is eight Data, and steady ore beats starving. Just... glad I got off at the plaza."
    ],
    // Hydratia's practical bookkeeping reaction (only once she's set up in town — fires once).
    mineInsistHydratia: [
        "Hydratia: I'll add their sector down there to my rounds. The drills shake the headers loose, so it's twice the mopping, that's all."
    ],
    commonsEmpty: [
        "THE COMMONS: Patched benches, empty bunks, a 'NEW RESIDENTS WELCOME' banner hanging by one nail. [Escort Wilds refugees here to settle town and boost Quantcy's bank.]"
    ],
    mineEmpty: [
        "THE DATA MINE: Open shaft, silent hoist cable, and an empty payout hopper. [Assign Wilds refugees here for +8 immediate Data and continuous passive ore.]"
    ],
    confirmCommons: [
        "2-Bit: Settling this neighbor into The Commons? Good call — boosts Quantcy's reserve cap and puts a friendly face on the block. Sure about this? [SPACE: Confirm · N / ESC: Step Back]"
    ],
    confirmMine: [
        [
            "2-Bit: Uh, boss? That's the Data Mine hoist, not the bunkhouse. Sure, +8 Data up front is nice, but once that cage drops, they don't clock out... You sure? [SPACE: Confirm · N / ESC: Step Back]"
        ],
        [
            "2-Bit: Another one down the shaft?! Listen to those pistons under the plaza, man — my mug's rattling off the counter. You sure we're signing 'em in? [SPACE: Confirm · N / ESC: Step Back]"
        ],
        [
            "2-Bit: Whoa, hold up — three miners puts the Deep Vein drills online. That's heavy industrial strip-mining down there. You really sure about this? [SPACE: Confirm · N / ESC: Step Back]"
        ],
        [
            "2-Bit: Pal... my hands are shaking here. Four shafts running and The Commons is still dark. We don't need the Data *this* bad, do we?! [SPACE: Confirm · N / ESC: Step Back]"
        ],
        [
            "2-Bit: Stop, stop, look at me — that's the LAST free voice left out in the Wilds! Drop 'em in Shaft Five and the whole town's a refinery forever! Are you REALLY doing this?! [SPACE: Confirm · N / ESC: Step Back]"
        ]
    ]
};

// INSTALL DISKS, KEYS AND LOCKS (content/items.js says where they are).
// Each disk carries its own sleeve gag AND a clear SYSTEM capability line so finding
// software out in the Wilds immediately tells you what you found (`pickup` is the
// generic fallback for any un-listed id).
export const SOFTWARE_LINES = {
    pickup: [
        "An install disk, still in its sleeve. {NAME}.",
        "SYSTEM: Disk acquired — {NAME}. [Fit at 2-Bit's stall in Localhost.]"
    ],
    disks: {
        redline: [
            "INSTALL DISK — REDLINE (v1.04). Sticky note on the sleeve: 'Fitted this so rookie couriers would stop trying to shift into 3rd on an empty tank. —Maint.'",
            "SYSTEM: Disk acquired — REDLINE. Greys out gears your current Data mass cannot reach. [Fit at 2-Bit's stall in Localhost.]"
        ],
        pivot: [
            "INSTALL DISK — PIVOT OVERRIDE. Label reads: 'TIRED OF DYING IN CUL-DE-SACS? SWAP YOUR HEAD AND TAIL INSTANTLY! (Side effects: brief existential disorientation.)'",
            "SYSTEM: Disk acquired — PIVOT OVERRIDE. Press [SHIFT] for a safe 180-degree reversal. [Fit at 2-Bit's stall in Localhost.]"
        ],
        crumple: [
            "INSTALL DISK — CRUMPLE BUFFER. Stamped 'QUARANTINE CRASH-TEST SURPLUS — DO NOT RE-USE.' Lightly dented, factory seal mostly intact.",
            "SYSTEM: Disk acquired — CRUMPLE BUFFER. Survive fatal crashes by shedding Data and rebounding instead of resetting. [Fit at 2-Bit's stall in Localhost.]"
        ],
        dataCompression: [
            "INSTALL DISK — DATA COMPRESSION. Enterprise edition lifted from behind the bank: 'Why eat twice when you can pack every byte at 200% density?'",
            "SYSTEM: Disk acquired — DATA COMPRESSION. Standard Data packets grant +2 Data and length instead of +1. [Fit at 2-Bit's stall in Localhost.]"
        ],
        scanner: [
            "INSTALL DISK — TOPOLOGY SCANNER. Confiscated smuggler's utility — somebody scratched 'RUB BELLY AGAINST SUSPICIOUS WALLS' into the plastic.",
            "SYSTEM: Disk acquired — TOPOLOGY SCANNER. Scrape walls to reveal hidden doors and ping what kind of sector sits next door. [Fit at 2-Bit's stall in Localhost.]"
        ],
        reinforcedSegments: [
            "INSTALL DISK — REINFORCED SEGMENTS. Heavy-duty hull driver smelling faintly of ozone and voided insurance policies.",
            "SYSTEM: Disk acquired — REINFORCED SEGMENTS. Cuts Glitch bite damage from 3 segments down to 1. [Fit at 2-Bit's stall in Localhost.]"
        ],
        lockMap: [
            "INSTALL DISK — LOCK LEDGER. Municipal locksmith's registry, locked inside a room so nobody would steal the list of unopened doors.",
            "SYSTEM: Disk acquired — LOCK LEDGER. Marks unopened doors on visited sectors (plus keyed vaults map-wide) on your Route Map. [Fit at 2-Bit's stall in Localhost.]"
        ],
    },
};
// What the people you bring home know. One disk each (RESIDENT_CLUES, in the order they
// are freed): `clue` while it is still out there, `found` once you have it. Each names
// the sector in brackets — the Architect's own notation — and a way to find it without
// the readout. Said as the last line of their welcome, and again whenever you bump them.
export const SOFTWARE_CLUES = {
    crumple: {
        clue: ["Citizen: Hey — I was crouching one sector east and one south of town, Sector [6,1], right beside a surplus CRUMPLE BUFFER disk. Left it on the tiles because anything labeled 'CRASH-TEST' gives me hives."],
        found: ["Citizen: You grabbed that CRUMPLE BUFFER out of [6,1]? Smart. Bounce off the walls instead of splattering — wish my old department had budgeted for those."]
    },
    scanner: {
        clue: ["Citizen: Speaking of the diva — check the storage room right east of her hall, Sector [9,3]. Smuggler ditched a TOPOLOGY SCANNER disk in there because her high C kept setting off its sonar."],
        found: ["Citizen: Plucked that TOPOLOGY SCANNER from [9,3], eh? Go rub your ribs on some suspicious walls — half this grid has false drywall."]
    },
    pivot: {
        clue: ["Citizen: Oh! Two rooms north of where Gate jumped you — Sector [3,-2], dead end — there's a PIVOT OVERRIDE disk lying on the floor. I walked in, couldn't U-turn, and had to reverse-shuffle out in humiliation."],
        found: ["Citizen: Got that PIVOT OVERRIDE out of [3,-2]! Instant head-to-tail flip at the tap of a key. Meanwhile I'm still doing three-point turns like a forklift."]
    },
    dataCompression: {
        clue: ["Citizen: Tip from my temp days at the bank: check the back alley one room east of Quantcy's vault, Sector [8,-2]. Somebody stashed an enterprise DATA COMPRESSION disk behind his dumpster so he wouldn't charge storage on it."],
        found: ["Citizen: Snagged the DATA COMPRESSION disk behind [8,-2]? Double the mass per bite — just don't tell Quantcy or he'll try billing you retro-interest."]
    },
    reinforcedSegments: {
        clue: ["Citizen: Out in the far east — Sector [10,-2], two rows north of town near the red perimeter — there's a REINFORCED SEGMENTS disk sitting in the dust. Heavy hull plating, untouched because nobody out there has segments left to plate!"],
        found: ["Citizen: Look at the sheen on you — found that REINFORCED SEGMENTS disk in [10,-2]! Glitches barely chip the paint once 2-Bit bolts that on."]
    },
};
export const KEY_LINES = {
    // The first key only; after that a key is a beep and a number.
    pickup: [
        "A heavy brass-tooth clearance token — municipal skeleton format, stamped 'DO NOT DUPLICATE (WE LOST THE MACHINE ANYWAY).'",
        "SYSTEM: Key acquired. Touch any plated keyhole door to unlatch it permanently (consumes 1 Key)."
    ],
};
// A locked door met without a key (terminal, once per file; after that it just refuses).
export const LOCKED_DOOR = "SYSTEM: DEADBOLT ENGAGED — ramming won't crack a keyed bulkhead. [Requires 1 Key.]";

// Display names for the Pause-Menu inventory (Zelda-style: what you own, listed by its
// player-facing name — game convention, no 'kept/retained' framing).
export const INVENTORY_NAMES = {
    upgrades: {
        dataCompression: 'Data Compression',
        dataCompression2: 'Data Compression II',
        reinforcedSegments: 'Reinforced Segments',
        pivot: 'Pivot Override',
        scanner: 'Topology Scanner',
        corruptHandler: 'Glitch Shunt',
        salvage: 'Salvage Claws',
        glitchWard: 'Scale Mods',
    },
    crumple: ['Crumple Buffer', 'Crumple Buffer II', 'Crumple Buffer III'],
    saves: {
        autosaveSafe: 'Auto-Commit',
        autosaveDeath: 'Last Breath',
        autosaveEvery: 'Frequent Commit',
    },
    modules: {
        mapModule: 'Sector Map',
        saveFunction: 'Save Function',
        gearMeter: 'Gear Gauge',
        redline: 'Redline',
        lockMap: 'Lock Ledger',
        coordReadout: 'Sector Readout',
        mapPinsTool: 'Map Pins',
        resonanceRadar: 'Resonance Radar',
        cardDeckUnlocked: 'Batch Compile Deck',
    },
};

// The Deep-Sleep Booth {10,5} — HUSH's vault, backed onto the SE coil.
export const BOOTH_LORE = [
    "STATION 07-B LOG: 'DEEP-SLEEP ACOUSTIC MONITOR. Subject: ROOT PROCESS 00 (coiled perimeter). Status: REM-IDLE. Shift duration: COUNTER OVERFLOW.'",
    "STATION 07-B LOG: 'Memo from Night-Nurse Operations: We bricked up SYSCHIME because live brass fanfares make the outer wall twitch in its sleep. HUSH stays welded to the corridor.'",
    "STATION 07-B LOG: 'Acoustic note: The sleeper isn't deaf — it dreams in sub-bass. Whatever you do, don't let anyone burn an 88-BPM bassline into ROM. Unplugged our own radar rig just to keep the room quiet.'"
];

// --- Gate (src/engine/Game.js) ------------------------------------------------------
export const GATE = {
    // Context lines prepended to his room intro, depending on how you passed Denny. He is
    // still "???" here — he hasn't given his name yet (see GATE_INTRO).
    contextGotMap: "???: Denny flagged you DENIED, you proceeded anyway, AND he handed you his MAP?! That is a write-up for BOTH of us.",
    contextDennyMet: "???: Denny flagged you DENIED and you proceeded anyway. At least you didn't get his MAP, thank the Kernel.",
    contextDennySlipped: "???: You slipped past the Last Line?! Denny had ONE job. ...Well. At least you didn't get his MAP. Small mercies.",
    // After you break his Thread Suspension with the Pause Menu.
    override: [
        "Gate: WHAT?!",
        "Gate: Root privileges overridden? Impossible!",
        "Gate: I must report this anomaly to the Architect!"
    ],
    // SYSTEM intercept when he smashes a wall and flees.
    breachIntercept: "SYSTEM: Firewall unit 'Gate' forced the sector boundary in pursuit. [This isn't over.]"
};

// --- Denny (intro is DENNY_INTRO in the room section) -------------------------------
export const DENNY = {
    whisper: ["Denny: (whispering) Go on, go on. I didn't see anything."],
    mapDropAlone: ["Denny: *Whoops!* Dropped my laminated Sector Map! Take it — if Supervisor Gate spots loose cartography on my floor, that's a Form 12-B!"]
};

// --- Cache (src/engine/Game.js — talkToCache / talkToCacheHome / title cameo) --------
export const CACHE = {
    // Hub apparition, no Pause Menu yet: brush-off, no progress.
    brushOffNoPause: [
        "Cache: Shoots and ladders, packet — you don't even have a Diagnostic Module yet! Nowhere to file a single byte, and I am BURIED!",
        "Cache: Come back once you've got a Pause Menu to hang a folder in. Until then, stay off the death-screen line!"
    ],
    // Stage 1: grants the Save Function (and she "builds" the title screen). Kept verbatim.
    grant: [
        // ("Module Slot" cut 2026-08-04 with the slot itself — the Pause Menu is the filing cabinet.)
        "Cache: You've got a Pause Menu — somewhere to PUT things. Good. I can work with that. Good, good.",
        "Cache: I'm filing a Save Function into your Pause Menu. DON'T thank me, don't argue. I'm doing it.",
        "Cache: Ok, it's loading...",
        "Cache: And it's loading... Ok, I think it's... No, it's still loading.",
        "Cache: BY THE MCP I DO NOT HAVE TIME FO... Oh, I think it's done.",
        "SYSTEM: Save Function acquired — Save / Load from the Pause Menu (S / L).",
        "Cache: Shoots and ladders, this means we need a Start Screen now. Ok, ok, that's fine, I can throw something together, I guess."
    ],
    // Stage 2: the spare-data gift.
    spareData: [
        "Cache: Back in the lobby already! And travelling light, I see — shoots and ladders, did you leave your whole chassis on a bulkhead?",
        "Cache: Look, I don't have the bandwidth to babysit, but filing two-byte obituaries is embarrassing for both of us.",
        "Cache: I'm sweeping a pile of unclaimed scrap bytes onto your respawn floor. Eat 'em on the way out so you don't embarrass my ledger. Scram!"
    ],
    // Stage 3: directions. Assembled as intro + (withMap | noMap) + location + outro.
    directions: {
        intro: "Cache: Nope, uh-uh! No more house calls during your respawn routine, cat — I've got an unindexed backlog older than the Architect!",
        withMap: "Cache: Next time you need me, come to my office! There — stamped a big blue diamond right on your map.",
        noMap: "Cache: Next time you need me, come to my office! You haven't even got a map for me to scribble on, so memorize this, daddy-o:",
        location: "Cache: Cold Storage [5,-4]. Straight NORTH of Localhost — four sectors up the spine, or take the [4,y] side alley if the Firewall's throwing a tantrum.",
        outro: "Cache: Last time I do the spooky materializing act — it's murder on my alpha channel and the lighting's terrible. Catch you in the stacks!"
    },
    // Stage >= 3 (retired): defensive echo — she shouldn't manifest in the Hub anymore.
    defensiveEcho: [
        "Cache: [AUTO-REPLY]: Out of office — permanently relocated to Cold Storage [5,-4]. Leave headers after the tone."
    ],
    // Cold Storage (talkToCacheHome).
    home: {
        haveSave: [
            "Cache: Made it to Cold Storage in person, eh? Mind the frost on the file cabinets — keeps the old master reels from curling.",
            "Cache: You've already got my Save Function wired into Pause, cat, so browse all you want. Just remember: nobody gets through my north bulkhead toward Port 0 without a clean scrub from Decontamination Bay [5,-1]!"
        ],
        install: [
            "Cache: Well, shoots and ladders — a live walk-in at Cold Storage, and you didn't even spell my name across five obituaries!",
            "Cache: Wait — you dragged a Diagnostic Module all the way north with NO Save Function installed?! Hold still before you trip on a brick!",
            "Cache: Stapling a Save Function into your Pause Menu... c'mon, progress bar, don't hang on me... *DING!* Done.",
            "SYSTEM: Save Function acquired — Save / Load from the Pause Menu (S / L).",
            "Cache: Next time you kiss a bulkhead, you won't lose your shirt. Don't get mushy about it, daddy-o."
        ],
        brushOff: [
            "Cache: You hiked all the way to Cold Storage with nowhere to file a receipt?! No Pause Menu, no Diagnostic Module, nada!",
            "Cache: I can't staple a Save Function straight onto raw scales, cat. Go get a Diagnostic Module first — I'm bolted to ROM, I'm not going anywhere."
        ]
    },
    // Title-screen cameo (GameEngine.updateTitleCameo): her lines, then the pop-back typo gag.
    titleCameo: [
        "Cache: Best I could do on such short notice. Don't look at me like that.",
        "Cache: It's called 0r0b0r0u5. A placeholder, obviously — it'll have to be replaced.",
        "Cache: You can't even touch your own tail, let alone EAT it. So the name's a bit of a joke, I guess."
    ],
    titleTypoGag: [
        "Cache: BYTE MY BITS! Did I misspell the title?! Ugh, I'll fix it later when I have time!"
    ]
};

// BL-029: Canonical Pause-Menu Log Archive registry (all 9 environmental lore logs).
export const LOG_ARCHIVED_LINE = "SYSTEM: Log saved to System Diagnostic — open Pause [ESC] -> [G] to review archived logs.";

export const ARCHIVE_LOGS = {
    '4,-3': { title: 'Maintenance Log 88,214 [4,-3]', lines: LORE_FRAGS['4,-3'] },
    '8,5':  { title: 'Subnet Census Final [8,5]',     lines: LORE_FRAGS['8,5'] },
    '11,2': { title: 'Bootloader Field Note [11,2]',  lines: LORE_FRAGS['11,2'] },
    '1,-2': { title: 'Torn Archive Work Order [1,-2]', lines: LORE_FRAGS['1,-2'] },
    '8,-5': { title: "Smuggler's Chalk Mark [8,-5]",  lines: LORE_FRAGS['8,-5'] },
    '10,5': { title: 'Station 07-B Monitor [10,5]',   lines: BOOTH_LORE },
    '1,-5': { title: 'ROM Vault Manifest [1,-5]',     lines: ROM_VAULT },
    '11,1': { title: 'Backstage Stage Rider [11,1]',  lines: LOCKED_LORE['11,1'] },
    '4,5':  { title: 'Evidence Locker 04-S [4,5]',    lines: LOCKED_LORE['4,5'] },
    '11,5': { title: 'Acoustic Dossier 07-Omega [11,5]', lines: HARMONIC_VAULT_LORE },
};
