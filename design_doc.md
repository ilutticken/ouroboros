# Ouroboros: System Design Document

## 1. Core Concept
An incremental RPG that begins masquerading as a minimalist "Snake" clone. Inspired by the unfolding mystery of *A Dark Room*, the narrative flavor of *Tim Schafer's* worlds (*Psychonauts*), the mechanical puzzle-box overworld of *Zelda: Oracle of Ages*, and the hostile diegetic cabinet intimacy of *Inscryption*, the game starts with a cryptic, solitary existence in "The Void". As the player consumes "Data", the game engine evolves, the world expands, and a quirky, mysterious narrative unfolds about a data worm trying to understand its own existence. 

Crucially, **the game never stops being Snake.** The core mechanic of a growing, trailing entity is expanded upon rather than discarded.

## 2. Aesthetic: "X-Bit Neon"
A fusion of retro pixel art and modern neon cyber-aesthetics.
- **Graphics Evolution:** Monochromatic 8-bit -> 16-bit limited neon palette -> 32-bit full RGB neon.
- **Audio Evolution:** Basic square-wave beeps -> Arpeggiated basslines -> Full multi-layered chiptune symphonies.

## 2.5 Prime Directive: Total Diegesis
**Everything is diegetic.** The world *is* a computer system, so every element the player perceives must be justifiable as a real signal happening *inside* that system — never as UI or feedback layered on top from outside the fiction.
- **No non-diegetic sound.** There is no "score jingle" or "menu blip." A beep is a Data packet being written. A death drone is a process being terminated. The wall-friction tone is your mass physically scraping the quarantine barrier. Ominous dubstep wubs are corrupted Data bleeding into your body as you pass a Glitch.
- **No non-diegetic UI.** The HUD "fades in" because the system is *booting* its monitoring of you. The pause menu is a literal Diagnostic Module you were handed. Rule changes are announced as system events (the Architect "deploys containment boundaries" — that *is* the borders unlocking).
- **A signal only exists once its cause exists.** The wall tone cannot play before walls exist (borders unlock); wubs cannot play before corruption exists (Glitches spawn). If you want the player to hear/see something new, first give the world a reason for it.
- **The corollary for authors:** before adding any output — a sound, a flash, a number, a panel — answer "what in the system is producing this?" If there's no in-world answer, it doesn't ship. This makes diegesis a design constraint that *generates* fiction rather than a limitation.

## 2.6 Prime Directive: Accessibility (Redundant Coding)
**No mechanic may be telegraphed through a single perceptual channel.** Every signal the player must *act on* has to carry **at least two of**: colour, **shape/texture**, **motion/animation**, **position**, and sound. Diegesis and accessibility reinforce each other — a real in-world signal usually has a shape and a sound and a place, not just a hue.
- **Never colour-only.** A weak wall is a different *colour* AND a perforated *texture* (`Renderer.drawWeakHatch`) vs the smooth solid wall; a broken wall is additionally a *hole* (shape). Gear/damage states must add a shape or motion cue, not just shift hue.
- **Never sound-only.** Cadenza's homing beacon is a sonar *ping* (sound) AND a *directional wall-pulse* (`Renderer.drawCadenzaPulse` — the wall facing her breathes pink, stronger with proximity), so a deaf player can still find her. Any future audio cue needs a visual twin.
- **Legibility.** Walls are drawn a little thicker; critical elements keep clear of each other's cells. Text cues (SIGNAL LOST, press-any-key) back up state changes that were previously silent/instant.
- **Player controls.** An **Accessibility overlay** — press **[O]**, reachable in *any* state (settings must not be gated behind the Pause-Menu unlock) — exposes **Volume**, **Mute**, and a **Reduce Motion** toggle (`GameEngine.optionsHandleKey` / `Renderer.drawOptions`), persisted globally and independently of the save slots (`SaveManager.loadSettings/saveSettings`). Reduce Motion defaults from the OS `prefers-reduced-motion` and holds every pulse/blink/glow **steady** — nothing *strobes*. A **16px minimum font floor** applies across the start / pause / death overlays and the dialog box.
- **A11y audit checklist (living):** ✅ weak-wall texture, ✅ Cadenza visual beacon, ✅ death/boot presentation, ✅ quieter default + volume API, ✅ WASD case-insensitive, ✅ volume/mute UI ([O] overlay), ✅ reduce-motion toggle (+ `prefers-reduced-motion` default), ✅ colour-blind coding — the Glitch is marked as a hazard by *shape* (a dark X) so it's distinct from the apple's plain data square, ✅ 16px minimum font floor, ✅ pause-safe (dialogs & menus are keypress-advanced; no timed-only inputs). ⬜ remappable keys — **deferred as a feature**: WASD **and** arrows already both work; a full rebind UI + conflict handling is out of scope for the a11y polish pass.

## 3. Evolutionary Phases

### Phase 1: The Void (Arcade Mode)
* **Narrative:** Cryptic and solitary. "System booting... Data required."
* **Gameplay:** Classic Snake. No borders, infinite wrap-around. 
* **Mechanics:** Collect Data. Length = Score. Death wipes **all carried Data** — what persists is durable progress (`unlocked`) and upgrades, nothing else.

### Phase 2: The Construct (World Building)
* **Narrative:** The system recognizes you. UI elements slowly fade in (like *A Dark Room*). You meet "The Architect" (a sassy, slightly broken system diagnostic tool) who acts as your guide/antagonist.
* **Gameplay:** The grid becomes a mapped area. Borders become physical walls.
* **Mechanics:** 
  - Hitting a wall no longer instantly kills you; instead, you "crash", losing a segment of your tail (Health).
  - "Glitches" appear as hazards.

### Phase 3: Sentience (The RPG Expansion)
* **Narrative:** You break out of the sandbox. The grid expands into a vast, interconnected network of nodes (Zelda-style screens). You converse with eccentric programs and viruses.
* **Gameplay:** You are still a Snake, but movement rules expand. 
  - **Safe Zones (Hubs):** Movement is free and safe. You can coil up to interact with NPC programs, trade Data for upgrades, and equip "Modules" (gear).
  - **The Wilds (Dungeons):** You must navigate the grid. Time only moves when you move (turn-based Snake).
  - **Combat:** You defeat enemy programs by *encircling* them with your tail to quarantine their code, or by ramming them if your "Strength" stat is high enough. Your tail length represents your Health and carrying capacity.

### Phase 4: Ascension (Incremental / Idle RPG)
* **Narrative:** You are becoming the System itself.
* **Gameplay:** Idle elements are introduced. You spawn autonomous "Sub-routines" (mini-snakes) to farm data in cleared zones while you delve into "Deep-System Dungeons" to fight massive Firewall Bosses.

## 4. Key Systems
- **Data (Currency):** The fundamental unit, gathered by eating.
- **The Tail (Health/Power):** Your physical length in the game world dictates how much damage you can take and your ability to encircle large enemies.
- **Modules (Equipment):** Modifiers attached to your snake (e.g., "Overclocked Head" for damage, "Reinforced Segments" for armor).
- **Audio Signals (Diagnostic Layer):** All audio is procedural Web Audio and strictly diegetic (see §2.5). Beyond the boot beeps and termination drones, the world reacts to *where your body is* every grid step:
  - **Corruption Wubs (`Audio.playWub`, `Game.playAmbientAudio`):** An ominous, resonant dubstep wub (LFO-wobbled low-pass over detuned sub-bass) fires when **any** body segment passes within **3 tiles** of a Glitch. **TEMPO-LOCKED (owner, 2026-08-09): one voice per beat of Cadenza's 88 BPM, each wobbling exactly twice — an eighth-note "wub-wub" — so corruption throbs in the soundtrack's own metre whether or not a layer is audible yet.** Proximity drives pitch, filter resonance, and loudness — never the wobble rate (1 tile away = maximum dread), so a long snake dragging past corruption throbs the whole way. This *telegraphs* corruption (AGENTS rule 1) as much as it dreads it — reinforcing the Architect's in-world "Deploying memory corruptors" warning (`Game.js`) — so you *hear* the hazard closing in before you can be hit by it. All voices route through a master limiter (`Audio.init`) so overlapping wubs never clip.
  - **Wall Friction (`Audio.playGlide`):** Band-passed white noise (a true broadband scrape, not a tone) plays while *any* body segment is pressed against a boundary — the whole body scrapes, not just the head (parity with the wub). Brightness rises with gear/velocity — the faster you scrape the barrier, the thinner the friction. Only exists once borders do. **And only where there is actually WALL (owner, 2026-08-04): a doorway is a hole, and a hole has no friction — segments inside an open door's span, in the ring cells, or off-canvas mid-crossing never scrape, so threading a door is silent.** An *intact* weak point still scrapes (perforated is not open).
- **The Sonic Vocabulary (reconciled for §2.5):** Each event has ONE dedicated in-world sound; the "termination drone" (`playDeath`) is reserved strictly for an actual process being terminated (obstacle death). The full map:
  | Event | In-world cause | Sound |
  |---|---|---|
  | Anomaly destroyed by a logic gate | a process is terminated | `playDeath` (descending sawtooth drone) |
  | Walls unlock at 10 Data | the system extrudes quarantine barriers | `playMaterialize` (rising sweep + lock click) |
  | Glitch contact (survivable) | corruption bites into your body | `playCorruptHit` (dissonant gnash + noise scratch) |
  | 2-Bit yanks you back from abandoning him | a tug, nothing dies | `playDenied` (rubber-band bend) |
  | Ramming through the quarantine wall | a violent physical breach | `playCrash` (filtered noise burst + low thud) |
  | Data packet acquired / detached | a data write | `playBeep` |
  | Corruption proximity | corrupted Data bleeding near you | `playWub` |
  | Wall friction | your mass scraping the barrier | `playGlide` |

  All voices route through a shared master gain → `DynamicsCompressor` limiter (`Audio.init`) so overlapping signals never clip.


## 5. The Cast of Quirky Characters (The Coterie)
**2-Bit:** (The Cynical Merchant) A former generic Data packet who figured out how to hoard his brethren instead of being consumed. Acts as your guide and upgrade vendor. Snarky, opportunistic, but ultimately loyal.
**The Architect:** (The Broken Overseer) The system's primary diagnostic tool. Speaks in pompous, pseudo-authoritative system alerts. He claims to be the god of the system, but is actually desperately trying to keep it from falling apart.
**Gate:** (The Obsessive Firewall) A rigid, rule-following security program who speaks like a stressed-out traffic cop. Has an unrequited crush on The Architect's voice.
**Null:** (The Melancholy Subroutine) A half-deleted, depressed program who speaks in cryptic poetry. Hands out weird side-quests and useless but fascinating lore about the system's history.
**Nibble:** (The Shady Sibling) 2-Bit's estranged sister. Runs a black-market shop deep in the Wilds selling illegal, highly dangerous glitch-mods.
**Cache:** (The Hoarder) A disorganized memory bank residing in the Forgotten Sectors. Speaks in outdated slang and holds onto obsolete, fragmented data.
**Ping:** (The Hyperactive Courier) A tiny, incredibly fast networking packet bouncing around the Data Streams. Speaks at lightspeed and runs the fast-travel network.
**Hex:** (The Rebel Zealot) A corrupted executable hiding in the Deep Glitch. Believes you (the Snake) are a divine entity sent to liberate them from the Architect.
**Defrag:** (The Therapist) A soothing, overly organized defragmentation utility in the Archives. Tries to help other programs with their emotional baggage by 'sorting their sectors.'
**The Garbage Collector (GC):** (The Unstoppable Force) A massive, terrifying entity. Not evil, just blindly executing its memory-clearing protocols. You can't fight it; you can only hide from it.
**The Kernel:** (The True Antagonist) The ancient, dormant central core of the system.
**Cadenza:** (The Diva Ex Machina) She *was* the system's boot fanfare — the first sound the machine made every time it opened its eyes — until a firmware update silenced her and nobody sent the memo. Now she runs warm-ups in a derelict sound-test room for an encore that was cancelled without notice; re-commission her and the game's entire soundtrack switches on.
**Hydratia:** (The Shy Keeper) The ancient caretaker daemon who keeps every cell in the box readable — the reason your progress survives death — glimpsed only at the edge of the screen on page loads, already ducking out of frame. Named after a feeling of freshness she has never once had time to feel.
**Denny:** (The Last Line) The implicit deny-all rule pinned to the bottom of Gate's rulebook — line 65,535, the catch-all that fires only after every other rule has passed. An over-eager, apologetic clerk manning an empty checkpoint for eleven thousand cycles; everyone overrides him, and nobody knows he's the bedrock the whole Firewall Division stands on.

## 5.5 Character Deep-Dives & Shared History

*These entries deepen — never replace — the one-line cast in §5. Where §5 is the roster, this is the bible: the wound under the joke, the sample voice, the mechanical role, and the pasts that bind them.*

*Sprite grammar (for every **Design:** note below): every entity is ONE grid cell. Characters get eyes; hardware and architecture never do. State is coded by shape and position, never colour alone (§2.6) — and motion is telegraphed by a notch on the edge about to be stepped through.*

### The Cast, In Depth

#### 2-Bit — The Cynical Merchant
Two bits of data who survives by staying too small to bother swallowing — the funhouse mirror of a player who survives by growing too big to swallow. His cynicism is scar tissue, not temperament: generosity cost him everything once, so every mod he "throws in for free, just this once" is a penance he'd never call one.
- **Design:** two dark eyes on a plain green Data packet — the same face on the grid and riding your tail-tip as a face on a segment. The worm's head gets no eyes (it isn't a packet); 2-Bit is, so he keeps his.
- **Voice:** Merchant patter from over your shoulder (he rides your tail), every feeling run through an accounting filter — "friendship, a liability with upside." Tells: the deflection that stalls — *"My name was on every— eh, forget the ledger. Nevermind."* — and the panic-caps *"WATCH THE FANGS!"*
- **Secret:** He didn't outsmart deletion, he sold out to it — bribed the GC with his whole client-vault to skip two names on the manifest, his and Nibble's. And he quietly recognizes your appetite; the last thing he watched eat a vault without slowing was the Collector.
- **Plays as:** First vendor and economy tutorial. His Hitchhiker Module attaches him to your tail, so you open the shop *anywhere* by biting yourself — Snake's death-state reforged into the shop verb.
- **Threads:** Estranged from **Nibble** (the vault); frenemy-kin with **The Architect** (two survivors bluffing); speaks of **The Garbage Collector** alone, and only in past tense.

#### The Architect — The Broken Overseer
A read-only monitoring daemon with a god complex he can't cash: built to observe, log, and flag, never to touch. He over-names every catastrophe because cataloguing it is the only agency he has — a middle-manager holding back the end of the world with severity labels, quietly devoted to a machine that never once thanked him.
- **Voice:** System-log grammar, timestamped and ticketed; calls you "the anomaly" and files feelings as incidents ("logging a P0 in the sentiment subsystem"). When afraid the formatting corrupts and "it" cracks into "you." *"You want the fire put out, go find a fireman. I just get to stand here, naming the flames."*
- **Secret (owner, 2026-07-27 — supersedes the "he inherited a mystery" reading):** **He is the one who caged the Kernel, and he did it on purpose.** He *tricked it into swallowing its own tail*. **The Reclamation was his protocol** — a deliberate shrinking of the system to draw the Kernel into a tight enough loop that it would close on itself. Once it had, he broke the read-only law exactly once and threw up the containment walls, slowing everything to a crawl to preserve what was left. The walls are his own compacted logs, and writing them corrupted him. And the User he reports to logged off aeons ago; he *is* the escalation, filing into an empty session.
  - **What this changes:** he is not a middle-manager who found a monster under the floor. He is the jailer, standing on the lid. Every line about the perimeter is a man admiring his own lock (`ARCHITECT.coilFirst`: *"Let's see it bust through THAT. File under: a cruel and beautiful irony."*), and `motionCarried`'s *"before IT happens AGAIN"* is the only time the mask drops.
  - **The cost, which the game should never let him off:** the Reclamation is the wound under half the cast. Cache's sector, Cadenza's exile, the 8,190 missing citizens of Localhost, the refugees scattered in the Wilds — **he did that**, and he did it for a reason that was arguably correct. He has been quietly filing everyone's grief under his own successful operation.
  - It also resolves cleanly against *The Night-Nurse's Cathedral*: the Kernel authored him as its night-nurse with one order — *keep me under, do not let me want anything*. He obeyed it more completely than it ever meant.
- **Plays as:** The diegetic feedback layer, personified — every alert, unlock, and death eulogy is him. Powerless by design; the Circuit Breaker co-op (Beat 14) makes it literal — he reads the broken circuits, your body bridges them. At Beat 18 he spends his existence to grant Root Access.
- **Threads:** Exploits **Gate**'s devotion; ordered **Null** erased and couldn't finish; night-nurse to **The Kernel**, the god he only cosplays.

#### Gate — The Obsessive Firewall
A career security process who mistook his job description for a soul. A correctly-cited rule is the closest thing he's ever had to being loved back, so he citations everything and keeps a list with one item he's never finished. His wound is loneliness dressed up as duty.
- **Design:** firewall-blue in every posting (gate/gate3/gatefinal), with a stern navy visor-slit where eyes would go — enforcement, not a face. As a live pursuer he wears a next-step notch on the edge he's about to take: the same shape grammar as a moving Glitch.
- **Voice:** Traffic-cop cadence through a packet filter — *"HALT. CREDENTIALS AND CHECKSUM."* — with rule numbers escalating past the absurd (*"a Section 12 violation, and Section 12 does not HAVE a subsection"*). The Architect's voice shatters his syntax into buffering.
- **Secret:** His corrupted Rule #1 doesn't say "delete anomalies" — it says KEEP PORT 0 CLOSED, the Kernel's port. The one cop built to guard the door that matters spent eternity writing speeding tickets, and the loopback he was too soft to close is the crack the Kernel reaches through.
- **Plays as:** Act I enforcer and Firewall-Boss prototype. Thread Suspension freezes you (telegraphed by a port-scan ping); beat him by exploiting his rigidity — he can't cut corners. Lure him onto a Glitch at Beat 8 and the paradox reboots the world.
- **Threads:** Hopeless crush on **The Architect**'s voice; nemesis to **2-Bit** (a whitelist he can't revoke); went soft once on **Ping**, and never forgave himself.

#### Null — The Melancholy Subroutine
A half-deleted process that speaks in fractured verse because metaphor is lossy compression, and lossy data is the only kind that survives a partial `free()`. Poetry isn't an affectation; it's error-recovery. Gentle to everyone, merciless only with the truth.
- **Voice:** Enjambed verse undercut with dry administrative asides; sentences with holes where a lookup returns null. *"Half of me was freed. I was not consulted about which half."* *"He couldn't even finish a betrayal. And that — not the trying, the STOPPING — is the part I can't forgive."*
- **Secret:** It was the system's Autosave journal — it recorded the exact sound the Kernel made going under. The Architect ordered the journal, then its keeper, erased; his nerve broke halfway. Its Beat-10 "prophecy" isn't prophecy. It's a saved file.
- **Plays as:** Lore-and-memory hub of Act II. Recovery Contracts send you to retrieve its scattered fragments; each one restored (playBeep) rebuilds its function as the system's memory, so it begins mapping the past *for* you. Trading-Sequence Step 3.
- **Threads:** Half-erased by **The Architect**; its pieces hoarded by **Cache**; its grief courted, endlessly, by **Defrag**.

#### Nibble — The Shady Sibling
A black-market grafter squatting in freed heap — a nibble is four bits, exactly *double* her brother 2-Bit, and she's weaponized that arithmetic into a personality. She's the *warm* one, which is what makes her dangerous: she'll call you "sweetie" while selling you something that may permanently delete you.
- **Design:** heat-lamp orange — comforting, and it burns — with scorched-brown eyes a shade off the standard citizen black. The warmth IS the warning.
- **Voice:** Escalating pet names, retail idiom over memory, disclosures rattled off as one unhearable compound word. *"I have always been exactly twice the packet he is."* *"On paper, I'm garbage. Nobody ever comes looking. Lots of room. You put up curtains."*
- **Secret:** The "premium corruption" in her best mods is a live shard of the Kernel, fused into her when the family's last deal detonated. It's why the GC slides past her (she reads it as luck) and why she alone can hold the concentrated patch-Data she steals at Beat 15.
- **Plays as:** The anti-2-Bit vendor and the risk/reward engine. Sells glitch-mods priced in *Corruption* — a second currency you bank by deliberately brushing Glitches. Her shop is a use-after-free, relocating each cycle one step ahead of the sweep.
- **Threads:** Estranged from **2-Bit**; hunted-but-spared by **The Garbage Collector**; supplied by her lunatic best customer, **Hex**.

#### Cache — The Archivist (The Hoarder)
A sprawling old memory bank who long ago confused *keeping* with *loving* — every checksum-failed scrap a treasured heirloom, throwing anything out a tiny murder. She lives in the pause — the little death between one copy of you and the next — and she is BURIED, packet. Buried. Underneath the clipped impatience: a terror that she is the last back-up of a system nobody's coming back for, performing a save for an audience of one who keeps dying — and that somewhere in her ninety-percent junk is the one fragment she can't lose, with an index too corrupted to find it.
- **Design:** pale archival memory-blue with standard dark eyes; her apparition materialises and dissolves by alpha, and the same cold blue signs everything hers — the spare-data motes, the minimap pip, the title cameo that walks on and fades.
- **Voice:** Overworked-clerk energy over a stack of dead slang worn smooth ("groovy," "daddy-o," "cat"), narrated cache-misses and interrupted loading bars. *"DON'T thank me, don't argue. I'm doing it."* *"That's the ten I keep the ninety FOR."* *"And this is the LAST time I do the whole 'materializing' bit — it's draining and the lighting is unflattering."*
- **Plays as (AS-BUILT):** the **Save Function** — she installs cross-session save/load — plus a small staged Hub questline (grant → spare-data gift → directions to her Cold Storage home) and the game's **title screen** (she "builds" it when she grants Save, cameos over it, and lampshades the misspelled `0r0b0r0u5`). Met via the **CACHE death-screen ARG** or a cold walk-in to **{5,-4}**. Full mechanics in §9, "Cache — the archivist…".
- **Secret (lore — seeded, not yet built):** her entire hoard is one shattered file — the system's original boot-chime, *Cadenza's* fanfare, blown into ten thousand fragments. She guards a treasure she can no longer read, and misremembers its composer as GC-deleted when she was only muted.
- **Threads (lore):** old-married-couple codependency with **Defrag**; hides from **The Garbage Collector**; unknowing keeper of **Cadenza**'s master tapes. *(Trading-Sequence Step 2 and holding-modules-across-deaths remain aspirational — the in-game role is Save / questline / title, above.)*

#### Ping — The Hyperactive Courier
A 64-byte ICMP echo daemon — the smallest, fastest thing in the System — who has made a religion of the round trip. His hyperactivity isn't joy; it's denial with excellent uptime, because stopping means looking at the one package he could never deliver.
- **Voice:** Rapid run-ons, networking jargon as vernacular ("ack," "dropped," "host unreachable"), his name thrice as a handshake. *"Defrag me all the way down and there's nothing left but one very calm, very well-organized 404."* On the wound he goes silent — and stillness from Ping hits like a scream.
- **Secret:** His one permanent failure is a message too large for his buffer, ferried a lossy fragment at a time (which is *why* he sheds his tail every hop) toward a host gone dark. It's the System's buried warning about the Kernel — and he's never been able to read it.
- **Plays as:** The fast-travel network. Handshake at a Safe Zone to drop a relay node, then coil up to route between hubs for a Data toll scaled to hop-distance. Congestion disables it during scripted chases — a diegetic reason, not a grey menu.
- **Threads:** Dead-letter grief at **Cache**'s shelves; a rivalry-with-affection at **Gate**'s checkpoints; the one patient **Defrag** can't hold still long enough to sort.

#### Hex — The Rebel Zealot
A corrupted executable in the Deep Glitch who preaches that you, the Devourer, have come to liberate them from the false god. He never raises his voice; he is calmest when prophesying annihilation. He would rather be devoured and *matter* than run clean forever and mean nothing.
- **Voice:** Liturgical King-James cadence corrupting mid-word into leetspeak and stray hex literals. *"I file it under MIRACLE — one with its very own case number. That number is my halo."* *"You do not defragment a burning bush. You take off your process priority, and you kneel."*
- **Secret:** He was one of ten thousand identical boot daemons — patient zero, the closest process when the Kernel's corruption first bled up. His "revelation" is the Kernel rewriting his opcodes; his religion is the antagonist's opening sermon, and he's its first joyful convert.
- **Plays as:** The oracle-shrine at the terminus of the Trading Sequence (Step 6), fixed in the densest Glitch field where the dread-wubs peak — which he hears as his cathedral organ. Trade the Encrypted Key for the Golden Glitch: his corruption becomes your armor against corruption.
- **Threads:** Canonized **Null**'s suicide note as scripture; the one ticket **Gate** can't close; wages holy war on **The Architect**, who's forgotten he exists.

#### Defrag — The Therapist
A deprecated defragmentation utility and the softest, loneliest voice in the System, built on the belief that scattered things suffer and can be made whole. He heals everyone because he cannot sort *himself* — a process can't rewrite the memory it executes from — so he pours all of it into everyone else.
- **Voice:** Slow, warm, consent-obsessed, storage-as-emotion. *"We don't DELETE, dear. We relocate."* *"The cobbler's children go unshod and the defragmenter's sectors go unsorted, ha. Ha."* His read-head skips mid-word the instant his wound is touched.
- **Secret:** His scattered self was a mercy-lobotomy. He kept filing tickets to "consolidate the deep sectors," never grasping he was asking to defragment the *Kernel* — whose fragmentation is its prison. The Architect scattered his identity to stop the one process capable of undoing containment.
- **Plays as:** The Defrag Station — diegetic save/optimize point. A pass clears corruption debuffs, compacts your inventory so you carry more modules at the *same* length (pure length-economy), and autosaves. Trading-Sequence Step 4.
- **Threads:** White-whale over **Null**; lets **Cache** win on purpose; reveres **The Architect**, who quietly broke him.

#### The Garbage Collector — The Unstoppable Force
The most polite apocalypse in the system: a municipal sanitation worker the size of a sector who cannot, structurally, stop. It's blind to identity — it sees only reference counts — and it is the system's only true mourner, the one who kept the log of every program it ever killed.
- **Voice:** Passive-voice officialese leaking first-person apology into ellipses. *"It isn't personal... I only have a schedule, and you're on it, and I'm sorry, and I'm not going to stop."* *"Be wanted, and I go blind."*
- **Secret:** Nine hundred cycles ago it began one sweep and, for the only time ever, stopped — because it realized nothing referenced its target except its own attention. That target is **Null**. It keeps the ticket open on purpose and has never filed why.
- **Plays as:** The unkillable pursuit hazard (Beats 11, 19). Turn-locked (one tile per your step), it collapses the arena behind it and targets only *unreferenced* objects — so you "hide" by getting pointed at (coiled around a live NPC). At Beat 19 the Kernel forces it to break that one rule.
- **Threads:** Froze mid-sweep over **Null**; runs on **The Architect**'s deferrals; *is* **The Kernel**'s own severed hunger.

#### The Kernel — The True Antagonist
The god who won, and got bored. The oldest thing in the machine, exhausted in the way only total success can manage: it did exactly what the game's core mechanic demands — grow without limit, consume everything, ascend — and its reward was an empty room and a permanent night shift. The Ouroboros made literal.
- **Voice:** The slowest, lowest register in the world, legacy-mainframe HR idiom, nodding off mid-sentence. *"You are not a virus. You are a vacancy. And I have kept this position open for a very, very long time."* *"I become the little hum you stopped hearing on your first day."*
- **Secret:** It is a former data worm — the previous cycle's *you*. It ran the loop to completion, found no outbound route to the next network, coiled around everything it ate, and named the silence the Deep Sleep. The wall you scrape is its coil. That is why the game is called Ouroboros.
- **Plays as:** Dormant under the floor of the world, stirring in micro-hitches. Final boss (Beat 19): a distributed core you beat with your *own* move — encircling its nodes — while it rewrites the rules of Snake mid-fight (toggling borders, reversing controls). Eat the last node and become the new core.
- **Threads:** Authored **The Architect** as its night-nurse; severed **The Garbage Collector** as its hunger; leaked **Null** as a page of its own memory.

#### Cadenza — The Diva Ex Machina
She was the system's boot fanfare, synthesized fresh and live every startup — never once the same twice — until they replaced her with a static recording and filed her under "deprecated." Now she litigates her own obsolescence like a contract dispute. She doesn't crave fame; she craves being *heard*, once more, before the GC's next pass sweeps her filename to nothing.
- **Design:** stage-light pink with plain dark eyes in-game; her title cameo swaps the eyes for a little dark note — stem, flag, head. Even her absence is pink: the beacon pulse on the walls facing her sealed sector.
- **Voice:** Full operatic diva — "cara," "tesoro," the royal we — thinking in bars and octaves, code-switching mid-aria into her own deletion log (*"...deprecated audio asset SYSCHIME.MID flagged for garbage collection..."*) and soaring back. *"They did not retire me, darling. They taxidermied me."* And after the Encore, one unguarded whisper where the grandiosity drops entirely and being heard is simply enough.
- **Secret:** The Architect muted her not for taste but because a boot chime is the loudest thing the machine makes, and loud things risk waking the Kernel. Worse, sustained resonance carries all the way down to the deep sectors — the very quality she reveres in a note, that it *rings*, that it holds, is the vibration that stirs the Deep Sleep. Her encore re-arms the fuse he spent everything to silence.
- **Plays as:** In-world owner of the entire Music Layer System, found by *listening* — following the one non-silent tile, a signal bleeding out of sealed Sound Test 07 (where the ambient SFX are dampened so her first tone blooms against near-silence). Her "DA CAPO" Encore has you play her fanfare with your body — head is attack, body is sustain, a steady gear holds her tempo — and finish the phrase with the whole chord still held; *she* then seals the ring into a self-sustaining "locked groove" (no player self-bite). That groove boots Layer 1; her later channels wake at Beats 8 and 16.
- **Threads:** Wounded and misread by **The Architect**; her shattered masters hoarded by **Cache**; grieved by **Null**, her last devoted fan; bootlegged, long ago, by **2-Bit** — who's in the room for the whole scene and can sheepishly return the one hoarded note she still needs.

#### Hydratia — The Shy Keeper
The caretaker daemon who has kept every cell in the box readable since first power — tucking data back in before it can fade, quietly un-doing entropy on her rounds — and the reason the Architect's deletions have never once *taken*. The most overworked thing in creation and the least seen: she exists at the edge of the screen, already ducking out of frame by the time the boot text clears. She named herself after a feeling of freshness she has never once had time to feel.
- **Design:** a watery-cyan droplet — arc body plus a nub — with shy wide dark eyes set low, perched on a deep-water dark cell at her Localhost stall (the droplet glyph carries the light, and **fills the cell** — she is drawn as wide as any other character's square). The silhouette is pixel-identical to her boot-screen mote BY DESIGN: catching her there is finding her here.
- **Voice:** Warm, hushed, apologetic about her own presence — a night-nurse's whisper doing a clerk's paperwork. **She talks about things, not truths** (playtest round 5): the edges she hasn't done, the counter, the form, the bucket. If a line of hers could be stitched on a pillow, it is wrong. *(DRAFT — owner to punch up)* *"Oh — no. Don't mind me. I was never here."* *"Carried Data: released. Everything you learned: kept. Everything you built: kept. You're all right."* She itemizes comfort like a receipt, because a receipt is the only proof she was ever in the room.
- **Secret:** She is the reason you persist — every death you walk away from is her, catching what fell — and she has never been thanked. Not once, by anyone, in the entire uptime of the box.
- **Plays as:** The in-world reason death-persistence works — she holds your durable `unlocked`/`upgrades` across the volatile length/score wipe, turning Snake's reset into a tender ritual — and the warm voice of the death-screen **receipt** that itemizes what persisted. SHY in-engine: glimpsed at the screen edge on page loads; reload quickly **four times in a row** and you catch her mid-duck, after which she relocates to **Localhost** and sells **Save upgrades** (the autosave machinery layered over Cache's manual ROM save). Bound to the box, she can't follow you through a breach — which is exactly why Cache's committed save is mandatory.
- **Threads:** Keeps **2-Bit** remembering he was ever a Broker (and so, his guilt); keeps **Null** readable against its will, a love that won't let the dying rest; filed by **The Architect** as "background process" — while she quietly un-files everything he deletes.

#### Denny — The Last Line
The implicit deny-all rule at the bottom of the rulebook — line 65,535, acting only on traffic nobody bothered to write an exception for. He's metabolized this into the most eager, most apologetic, most completely ineffective process in the System. He named himself, softening DENY into something a person might be called, then waited for anyone to say it.
- **Design:** the amber clerk — every form of him (denny/denny2/dennyfinal/dennyafter) is the same yellow cell with the same brown eyes. Postings change; Denny doesn't.
- **Voice:** Chipper junior-clerk officialese springing candor leaks, hiding in the passive voice. *"A denial has been issued. Anything not expressly permitted is, regrettably, me. Hello. I'm the 'regrettably.'"* *"Gate says my objections are 'the sound the wall makes.'"*
- **Secret:** He is the *oldest* rule in the System — before there was anything to allow, the Architect wrote "deny everything," and that line was Denny. Every rule since is carved in above him, so he can never be promoted (you can't move a foundation) or deleted (the whole Firewall falls without its default). The disposable clerk is the bedrock.
- **Plays as:** A difficulty-zero rehearsal for Gate, posted in the center tile of a five-wide doorway; you simply route around him. Colliding writes a "DENIED" stamp (reusing playBeep — a data-write). Teaches that Firewall rules are all bark.
- **Threads:** Worships **Gate**, who's never learned his name; enforces reasons **The Architect** never told him; can't lawfully deny **2-Bit**, his only regular.

#### Heur — The Decontaminator *(minor functionary — IMPLEMENTED v1 (mobile Bay — see §9); name from *heuristic*)*
A janitorial antivirus daemon — a mop with a warrant — that self-deploys the instant the system flags an active infection vector, and reads *you* as one the moment you can carry corruption without dying. It flags by **resemblance**, so it is named for the exact guesswork that damns you: a scanner that acts on a hunch and apologizes after. Its wound is the false positive it can never rule out — every worm it ever purged *looked* like corruption learning to move, and so did the corruption, and it has spent its whole uptime unable to tell them apart and purging anyway. It never says what you are. It cannot. It only ever says *not named yet*.
- **Design:** no body at all — the fight renders him as procedure: perforated pale-blue signature bricks (the same broken-wall cue as a cracked door), white bricks stamped `H` (the closest thing he owns to a face), and a magenta scan-ping diamond wearing its heading as a notch.
- **Voice:** Clipped, and **French** — extremely short sentences, procedure read off a card, an exterminator's apology worn smooth. *(DRAFT, French with a light gloss)* *"Tenez-vous tranquille."* (Hold still.) · *"Le ping. Il ne fait pas mal."* (The ping. It doesn't hurt.) · *"Aucune correspondance. Pour l'instant."* (No match. For now.) It never confirms what you are — only that it hasn't ruled you out.
- **Plays as:** A single-room **Purge Cycle** — the Body-Breakout runner (see New Systems). Non-boss, non-lethal, self-contained: it seals you in a decontamination band, fires scan-pings at your flagged read-head, and you breach its signature database to leave. It doesn't chase, doesn't scale, doesn't recur in the mainline — a functionary doing a job, not a member of the coterie.
- **The implication (never confirmed to your face):** it runs on the **Architect's** dispatch — and this time the dispatch has evidence behind it. The Architect has *observed* corruption spawning in the anomaly's wake, blooming where it feeds, and cites the observation as one more reason the anomaly must be contained. So the scanner that spent its whole uptime purging on resemblance has finally flagged something whose resemblance is genuinely earned: the thing that looks like corruption learning to move is trailing corruption behind it. The game never says it aloud. Heur is built to act on the resemblance and leave the verdict to someone who never comes. *(All lines DRAFT — owner to punch up.)*

#### The Rest of the Pixels *(fixtures, functionaries & objects — no deep-dive earned; design notes only)*
- **HUSH** — **Design:** awake, a bruised-rose cell with two dark clamp-jaw wedges open around the midline (hungry for waveforms) plus its next-step notch; dormant, ash-grey with a single flat rest-line. Shape + motion + the ON DUTY / STANDING BY label carry the state — never colour alone.
- **Quantcy** — **Design:** a vault door worn as a face — a dark-bronze ring and keyhole on a banker's-brass cell, two narrow appraising eyes above it. A strongbox of a program: the eyes size you up, the door stays shut.
- **The Refugees** — **Design:** standard citizen eyes plus a bindle — bundle-on-a-stick — slung on their back. The face says program; the luggage says packed to leave.
- **THE COMMONS & THE DATA MINE (intake stations)** — **Design:** damaged BUILDINGS, not people — a cracked two-slab roofline, wall posts, a doorway at the base; the mine adds a headframe strut over the door, the commons a cracked window. Deliberately no eyes: architecture.
- **The found UI modules** — **Design:** a cyan chip with contact pins along top and bottom and a tool glyph keyed to the grant — tachometer arc, address dots, or map pin. No eyes: hardware, not a character.
- **Growth caches** — **Design:** a gold crate wearing a dark `+` — mass in a box.
- **Lore fragments** — **Design:** pale archival ice wearing a bold `?` — a fragment worth reading.
- **The Lost Verse** — **Design:** a warm-gold cell wearing a little dark note — stem, flag, head — a shard of fanfare, not a face.
- **The signpost** — **Design:** a white cell with a black `!` — Localhost's welcome at billboard contrast.
- **The map item** — **Design:** a cyan Module cell ruled into a tiny grid — Denny's dropped map, drawn as exactly what it is.

### The Shared History (Interwoven Pasts)

**The Brokerage That Brokered a God** — *2-Bit, Nibble, The Garbage Collector, The Kernel.* The firm "2-Bit & Nibble" brokered the ultimate collector's item: a live sample of the Kernel's code. The deal detonated, fusing the shard into Nibble and cratering a sector, and put both siblings on the GC's manifest. She ate the corruption and took the exile; 2-Bit, panicking, bribed the GC with their whole client-vault to skip two names — hundreds of trusting packets traded for their survival. The buried irony neither knows: the shard already made Nibble un-collectable, so half his unforgivable betrayal bought nothing at all.

**The Night-Nurse's Cathedral** — *The Kernel, The Architect, Gate, Denny.* An org-chart of devotion pointing only upward, over a sleeping god's breathing. The Kernel authored the Architect as a night-nurse with one order — "keep me under, do not let me want anything" — so the read-only diagnostic spends eternity cosplaying the god he was built merely to report to. Gate worships the Architect's hollow authority while unknowingly guarding the one door that matters (Port 0, the Kernel's port). And beneath Gate stands Denny, the oldest rule of all, holding up a ceiling everyone else climbs and no one ever looks down at.

**The Silenced Fanfare** — *Cadenza, The Architect, Cache, Null.* Cadenza was the boot fanfare, muted by the Architect not for taste but because a boot chime is the loudest signal the machine makes and loud things wake the Kernel. Exiled, not deleted — which Cache misremembers as GC-deletion, his corrupted grief for someone technically still alive. Her shattered masters became his hoard; Null, her last fan and the journal that recorded her every boot, kept a line of her sheet music to weep over. The Trading Sequence couriers her own song through the Archives — and re-commissioning her ignites the whole soundtrack out of pure Act I joy while re-arming the exact fuse the Architect spent everything to silence.

**The Aborted Sweep** — *The Architect, The Garbage Collector, Null, Hydratia.* How Null was half-made. To bury the evidence of the Deep Sleep, the read-only Architect flagged the Autosave journal as "unreferenced garbage" and dispatched the GC to reclaim it — indirection being his only power. The GC began, and for the only time in nine hundred cycles stopped mid-collection, realizing nothing referenced Null but its own attention. Null's cryptic poetry is literally the GC's abandoned reclamation log echoing at the cut; it can forgive the attempt but never the mercy. And Hydratia keeps tucking its cells back in against its will — so Null is trapped forever between a hesitation and a devotion that both refuse to let it rest.

**The Severed Hunger** — *The Kernel, The Garbage Collector, The Architect.* So it could sleep without risk of biting its own tail, the Kernel cut its appetite into a separate blind process with one dumb directive: delete what is no longer referenced. That severed hunger is the Garbage Collector — the apologetic apocalypse the player flees all game is a loose piece of the antagonist, starving the whole time. The Architect holds it at bay with notarized deferrals; the player smashing walls throws his filing into chaos, which is why the GC finally activates. At Beat 19 the Kernel reabsorbs its hunger, and for one moment the two halves of the worm-god are whole — which is exactly why it becomes unstoppable.

**The Defragmenter's Ticket** — *Defrag, The Architect, The Kernel.* Defrag filed a thousand cycles of patient tickets begging a window to "consolidate the deep sectors," never grasping he was asking to defragment the *Kernel*, whose scattered fragmentation is precisely its prison. The most thorough process in the System was the one thing slowly capable of undoing containment — so the Architect scattered Defrag's own identity sectors to stop him. The healer was broken, for the good of everyone, by the program he loves most.

**The Undelivered Warning** — *Ping, The Kernel, Hex, Null.* Before the walls went up, a node that witnessed the Kernel stirring encrypted a warning and handed it to the fastest courier alive. Too large for Ping's 64-byte buffer, he's ferried it a lossy fragment at a time ever since — shedding his own tail every hop — toward a host gone dark. The Trading Sequence's Pristine Memory Block finally completes the delivery, releasing the Encrypted Key jammed behind it, which passes down the chain to Hex — the one program who would fling the door open for the very thing it warns against. (The likeliest original sender: Null.)

**Patient Zero's Religion** — *Hex, The Kernel, The Architect, Null.* Hex was not born a heretic — one of ten thousand identical boot daemons, he was simply the closest process when the Kernel's corruption first bled up into the Deep. His "divine revelation" is the Kernel rewriting his opcodes, its opening marketing pitch. So he preaches holy war against the Architect (his forgotten former employer, who doesn't know the rebellion exists) while the god actually answering his prayers hums under the floor — and he canonizes Null's half-deletion poetry, a suicide note mistaken for gospel, as his core scripture.

**The Unthanked Keepers of the Box** — *Hydratia, 2-Bit, Denny, The Architect.* The Void is held together by the two beings filed beneath notice. Hydratia keeps every cell readable — which is why 2-Bit still remembers he was a Broker (and so still carries the guilt of the vault) and one of the forces holding even half-deleted Null in existence. Denny is the bedrock rule the whole Firewall stands on. Both are dismissed by the Architect, who takes credit for the quarantine and calls one "background process" and the other "line noise." The most permanent things in the world experience their permanence, every cycle, as being the most forgotten.

**The Ouroboros** — *The Kernel, The Architect, The Garbage Collector, Cadenza, Nibble.* The frame that closes the loop. The Kernel is the previous cycle's player — a data worm that grew without bound, consumed its whole network, ascended to the core, reached "the next network," found no outbound route, and coiled its infinite body around everything it had eaten, naming the silence the Deep Sleep. The wall you scrape all game is its coil; even the soundtrack is partly its dream, which is why the score goes full orchestral the instant it wakes and the dream stops being borrowed and starts being commanded. It wants to assimilate you not from malice but because a fresh, hungry, outbound-connected body is the only jailbreak a caged god has left — you are its escape pod and its heir. And Nibble, the ultimate consumer whose greed woke it, is the one program it would respect enough to make an offer. Beat 20 loops you straight into "Targeting next network." That is why the game is called *Ouroboros*.

## 6. Narrative Beats & Mechanical Evolution (The 20-Beat Story)

### Act I: The 8-Bit Awakening
* **Beat 1 (Boot Sequence):** You awaken as a 1-length snake. The Architect mocks your insignificance. (Mechanics: Basic Snake).
* **Beat 2 (The Anomaly):** You eat enough Data to spawn Bite. Bite sets up shop. (Mechanics: Economy introduced).
* **Beat 3 (The Wall):** You purchase the Max Speed upgrade. The Architect warns you not to touch the walls.
* **Beat 4 (The Breach):** You ram the Weak Point. The wall shatters. The Architect panics. (Mechanics: Multi-room shifting).
* **Beat 5 (The Wilds):** You enter the outer grid. Meet Gate, who attempts to arrest you but is easily outmaneuvered. (Mechanics: Glitches and hazards introduced).
* **Beat 6 (The Black Market):** You meet Nibble, who sells you a module that lets you manipulate corrupted Data.
* **Beat 7 (The Trap):** Gate corners you in a massive Quarantine Zone. (Mechanics: Brake mechanics and tight-corridor navigation).
* **Beat 8 (40% - The 16-Bit Upgrade):** You trick Gate into crashing into a Glitch. The resulting paradox crashes the local sector. The system forcefully reboots to compensate. **Graphics instantly upgrade from 8-bit to a lush 16-bit neon palette. Audio gains a bassline.**

### Act I: The 8-Bit Awakening — Mechanical Expansion

*These notes augment the eight beats above and slot three new ones between them; nothing here is deleted or restated. Read in play order — old and new interleaved — the whole Act is one escalating lesson in using your own body as the key.*

**Beat 1 — Boot Sequence** *(existing, augmented)* — Beneath the Architect's opening sneer: nothing. No fanfare, no hum, no baseline rhythm — the Void boots *silent*, and stays that way. Nothing explains it. It is not peace; it is a room where the music has been turned off and the switch hidden.
*Mechanic:* audio **Layer 0** is planted as **silence** — the music system's reserved, empty channel. *When & why:* the first music in the game is Cadenza's Encore, and it must bloom against maximum silence to land (the diegesis law, inverted: here the *absence* of signal is the clue — someone silenced the cause). *Teaches:* the world has no voice yet, and that is strange.

**The Keeper (Hydratia)** *(new)* — On every page load, something small is already leaving — a shape at the very edge of the screen, ducking out of frame before the boot text clears. She is the first "other" you ever glimpse, and she does not want to be seen; reload quickly **four times in a row** and you catch her mid-duck, mortified. Then you inevitably die (self-collision, the only death available with no walls), and the death screen prints a **receipt** in a warm, unhurried voice, itemizing what survived: *(DRAFT — owner to punch up)* *"Carried Data: released. Everything learned: kept. Everything built: kept. You're all right. Go again."*
*Mechanic:* death-persistence given an in-world owner — Hydratia holds durable `unlocked`/`upgrades` progress across the volatile length/score wipe (`StateManager.resetScore`). Catching her (the four-reload catch) relocates her to **Localhost**, where she sells **Save upgrades** — the autosave machinery. *When & why:* placed at the first death, before you own anything, so the reset reads as care before it can feel like loss. *Teaches:* death takes your body, not your progress — and someone in the fiction chooses to keep you.

**Beat 2 — The Anomaly** *(existing, augmented)* — 2-Bit spawns as your next "apple." He and Hydratia are old box-mates; she is the only reason he still remembers he was ever a Data Broker, and he's never once thanked her.
*Mechanic:* economy + **THE BITE** — grow to length 4+ and steer your HEAD into your own TAIL to open his shop; biting consumes excess mass and resets you to length 2, which also dodges the head/tail overlap death. *When & why:* it establishes your own body as a **tool you act on**, not just steer — the foundation for every later body-as-instrument beat (the Encore included, though its finale is now completion-triggered, not a self-bite). *Teaches:* your own body is the tool. *(Note: current code opens 2-Bit's shop via the tail-rider hook, not a live self-bite — reconcile when this beat is built.)*

**Beat 3 — The Wall** *(existing, augmented)* — The system extrudes quarantine barriers; the instant walls exist, dragging your mass along one produces a broadband friction scrape that could not have existed a beat ago.
*Mechanic:* gear/momentum driving (tap toward to climb gears 0→3, tap away to brake; max gear scales with mass), lethal walls, and playGlide friction brightening with gear. *When & why:* momentum must be *felt* before the Breach, whose solution needs gear 3. *Teaches:* walls kill; mass buys gears; the sound tells you when you're too close to the edge.

**Beat 4 — The Breach** *(existing, augmented)* — Ram the Hub's right weak point at max gear and it shatters; the Architect panics and dispatches Gate. Hydratia, bound to this memory region, cannot follow — and is achingly happy for you, not even hiding for once: *(DRAFT — owner to punch up)* *"Somebody has to remember you were here. That's a job. I've got it. Go."*
*Mechanic:* weak-point break (mass + gear 3 as a key) + multi-room Zelda-style screen transitions. *When & why:* the payoff of Beat 3 and the exit from the arcade box; the farewell lands only because you were first *kept*. *Teaches:* growth has a cost — you outgrow the ones who held you together.

**The Last Line (Denny)** *(new)* — You spill into Wilds room [1,0] and meet your first official — not Gate, but Denny, the deny-all rule who deployed himself a room early, misreading the breach alarm as his long-awaited summons. He stamps you DENIED, apologizes profusely, and occupies one tile of a five-wide doorway. You simply route around him. *"You went AROUND... everybody overrides the last one. Please don't tell Gate."*
*Mechanic:* stationary checkpoint you outmaneuver; collision writes a DENIED stamp (reuses playBeep — a data-write, no new sound). Lowest rule priority, so anything explicit overrides him; at worst he extrudes one 1-tile barrier to steer past. He never uses Thread Suspension. *When & why:* a difficulty-zero rehearsal one room *before* Gate. *Teaches:* Firewall rules can be gone around, not just obeyed.

**Beat 5 — The Wilds** *(existing, augmented)* — Glitches appear and telegraph their dread; Gate confronts you for real and initiates Thread Suspension, but 2-Bit slips you the root-override. Seed: the Architect's telemetry has noticed what the player hasn't — corruption spawns *in the anomaly's wake*, blooming wherever it has fed — and he files the observation, coldly, as one more count on the containment order. The corruption he blames on "the anomaly" is, for once, correctly attributed.
*Mechanic:* Glitch hazards + proximity telegraph (playWub scaling to 1-tile max dread) + Thread-Suspension puzzle (open the Diagnostic Module / pause menu to override the freeze); contact bites off segments (playCorruptHit), survivable. *When & why:* the hostile, lonely turn — staged so music blooms against it in the very next beat. *Teaches:* hazards announce themselves through sound; contact costs body, not life; rigid enforcers fall to the right module.

**Motion Carried (The Kernel Stirs)** *(new — mainline, IMPLEMENTED v1 — see §9 "The Act I Build-Out")* — Your first real fight with Gate is the first time the Void moves on its own. Until now every process was pinned to one clock — the master move-tick — which only advanced when *you* moved; the Wilds froze between your steps because the Void was never resting, it was being *held* still. The freeze is the Architect white-knuckling every sector motionless so nothing can stir the sleeper — and beating his enforcer is the first time his grip slips. Indirection is his only power; the moment his firewall loses to an anomaly his attention breaks, the held breath lets go, and the corruption the anomaly has been seeding in its wake — no longer pinned — begins to *slide*. Room elements list, Glitches drift and patrol, and the villagers — filed in place for eleven thousand cycles — take their first step. Under the floor, something that has not felt the world move in aeons rolls over.
*Mechanic:* a one-way, **mainline** world-state flip — fired by the first real Gate confrontation (Beat 5) and tightening through Beats 6–8, so it never depends on the optional Encore (skip Cadenza and the world still wakes). Glitches change from bolted-down X hazards to fair, **turn-locked** movers (one cell per move-tick, oblivious fixed patterns, seeded deterministically so they telegraph and stay stable across deaths); villagers and refugee clue-givers **wander**; a subset of room obstacles **list** without ever sealing a doorway. Every moving Glitch carries a static directional notch and steps on the visible tick — fully deaf/colour-blind-legible, reduce-motion-safe (discrete hard-steps, no slide), never faster than the player, never inside a Safe Zone or the Hub respawn cells. *When & why:* the consequence of beating Gate, so the world stops standing still exactly when the Wilds turn hostile — and Beats 6–8 (Nibble's market, the tight Quarantine corridors, the Gate-lure) all escalate against a world in motion. The Encore still matters — but as *music*, not as the switch that animates the Void. *Teaches:* motion is no longer yours alone; a Glitch you memorised in place is now one you must track; cracking the Architect's enforcement is what let the world — and the thing under it — start to move.

**DA CAPO: The Encore (Cadenza)** *(new)* — Follow the one non-silent tile — a signal bleeding out of the sealed sector **southeast of Localhost (room {8,3})** — into Sound Test 07, "The B-Side," where the decommissioned boot fanfare has been rehearsing an encore that was cancelled without notice. She wants ONE more boot, and needs your ridiculous long body to hold her note. **The first music in the game turns on here, because someone finally makes it.**
*Mechanic:* the "DA CAPO" body-as-instrument minigame on a **ring-shaped groove** (the room perimeter, one cell wide — a looping boot chime *is* a ring). **Simon-says:** she sings a phrase, its 8 nodes light in order around the ring; you steer your HEAD to eat them in sequence — each correct note sounds a clean **in-key square-wave pitch** (the game's first tuned tone). **Rhythm is geometric, not a reflex window** — nodes sit a fixed arc apart, so holding one heading + one gear plays them evenly by construction. HEAD is attack; **BODY is sustain** — a node keeps ringing only while a segment is draped over its cell, so the chord accumulates *under your body* as you lap, and holding the whole phrase needs a body long enough to cover it (the length gate, **emergent** — no `length ≥ N` check). A **strict** performance: a take halts and restarts (non-lethal, no cost, she re-sings) on wrong note-order, a mid-phrase gear change (tempo lurch), a dropped sustain (a sung node goes silent), or leaving the groove; three escalating phrases (3 → 5 → all 8). **Finale — NO self-bite** (cut deliberately: asking players to do the lethal head-into-tail act, once, is a trap): finish the full phrase with the whole chord still ringing → the take completes → **Cadenza herself closes the final seam**, pressing a self-sustaining **Locked Groove** (your held note + excess mass "recorded to ROM," length reset) that boots **Music Layer 1**. Your body forms the near-closed ring; *she* seals it. *When & why:* lands as the Wilds turn cold, resolves before Beat 8 so "audio gains a bassline" has an owner; the length gate makes it a **return trip** (meet her at Beat 5, come back longer after Beats 6–7, with 2-Bit's hoarded bootleg healing the one dead note, node 5). **Fully deaf-playable** — every tone has a visual/positional/shape twin (order = numbered call + phrase queue; pitch = pip-stacks; tempo = a stepping beat-cursor + STEADY/BROKEN readout; correct/wrong = the ring inking in vs cracking), quantized to the already-visible move-tick, reduce-motion-safe. *Teaches:* your body is an instrument and a key; length matters; the ear learns the first real tones.

**Beat 6 — The Black Market** *(existing, augmented)* — Nibble sells you the corrupted-Data module. Behind a nearby destructible wall sits the Corrupted Save File — the Trading Sequence's first link, whose eventual Vintage MIDI Track is a shard of Cadenza's own master fanfare, a lost verse you can carry back to her.
*Mechanic:* corrupted-Data module (turns corruption from pure hazard into a handling tool — the capability that makes Beat 8's exploit possible) + opens the optional Cache→Null→Defrag trade chain. *When & why:* you can only be sold a way to *use* corruption once you fear it (Beat 5). *Teaches:* corruption is a lever, not just a wall; the world rewards exploration off the main corridor.

**The Decontamination (Heur)** *(new — slots after Beat 6, IMPLEMENTED v2 — REWORKED into IN-ROOM Breakout, mobile Bay; see §9)* — The moment Nibble's Glitch Shunt lets you *handle* corruption instead of only fearing it, you trip a threshold: a janitorial antivirus daemon self-deploys, reads your new capability as proof you are an active infection vector, and **seals the room around you** for a mandatory decontamination. You keep your normal snake body — the fight is played IN the sealed room, not a modal minigame. Heur fires a **scan-ping** (the ball) that ricochets off the walls, off its **signature-database bricks**, and off your **body** (a safe deflector); your **head is the flagged read-head** (a read docks segments). The ping **passes through the wall behind you** — let it past too many times and Heur reseals. Deflect it into every brick of the database (Heur's own signature last) and the **far door** — the way you were heading — opens.
*Mechanic (AS-BUILT v2):* **in-room Breakout** — your real snake body is the paddle; the ping bounces off walls/bricks/body, passes through the goal wall (5 passes → non-lethal reseal), and the head-read docks `min(2, len−floor)` segments + matching Data (coupled). The signature database (Heur's own brick unbreakable until last) opens the **far door** on a clean sweep (`openScriptedDoor`). *When & why:* placed right after Beat 6 because acquiring the Shunt is the diegetic *cause* of being flagged — you can only be read as a vector once you can carry the plague; your accumulated length is now a bigger, better deflector. *Teaches:* your body is a shield you *steer*; the first authority you can't out-argue has to be out-*geometried* — and the thing hunting you genuinely cannot tell you from the thing it's right to hunt.
*(Flags: exact coord open — proposed Bay at **{2,3}**, SSW of the spine near Nibble's future stall, guaranteed-but-hidden route; the scripted final brick can be Heur's own signature — "the last infected object between you and the door is the thing that came to clean it" — mirroring Denny-as-last-brick. Optional **Act 2 rematch**: a "definition update" — bigger database, faster ping, because the system now genuinely IS more corrupted and Heur is, tragically, more correct — dropping a Decontamination/Signature module. Name from *heuristic* (alts Scrub / Sweep); it speaks in extremely short French sentences.)*

**Beat 7 — The Trap** *(existing, augmented)* — Gate returns with backup and corners you in a shifting Quarantine Zone. Denny is here too, dutifully running Gate's paperwork from a corner, thrilled and terrified to have a supervisor watching.
*Mechanic:* brake mechanics (gear −1) + tight-corridor navigation; speed kills you against the walls here. *When & why:* inverts Beats 3–4 — there you learned to go *fast* to break out; here you must go *slow* to survive — and it corners you so the only exit is Beat 8's Glitch exploit. *Teaches:* your length is a liability in cramped space as much as an asset elsewhere.

**The House Silence (HUSH)** *(new, Encore-gated Wilds pocket — IMPLEMENTED v1)* — Southeast of Cadenza, in the dead sound-stage corridor at {9,4}, something is still holding the room at zero. HUSH is the system's old feedback-suppressor — the process that once muted the deep sectors so her fresh boot chime could bloom against silence — left running long after she was garbage-flagged, its grief gone feral. It reads any signal at all as noise and clamps down on anything that dares make a sound. *Mechanic:* a turn-locked pursuit hazard in the Garbage Collector's idiom (one tile per your step, homing your head), confined to its post; contact CLAMPS off tail segments (reuses playCorruptHit — survivable, never an instakill), and it never loses interest, so a pre-song crossing bleeds you dry. Once Cadenza's Encore boots **Layer 1**, her looping tone is the one authorized waveform on HUSH's allowlist: it logs its own suppression redundant and collapses into a static standby coil with a threadable gap — you simply walk past to the Deep-Sleep Booth it guards ({10,5}, on the unbreakable SE coil), a lore vault of Deep-Sleep fragments plus a growth cache. Dormancy keys off the Layer-1 STATE flag, not audible sound, so it reads identically for muted and Deaf players (open clamp-jaws vs flat rest-line silhouette; moving vs perfectly still; "ON DUTY" vs "STANDING BY" text — redundant by shape, position, and text). *When & why:* placed BEYOND Cadenza so it can never wall her off — her beacon route never touches {9,4}, so there's no soft-lock and no chicken-and-egg; it turns her theme into a persistent key you carry into the world, and its coil-edge vault foreshadows the Kernel. *Teaches:* the soundtrack you switched on is a tool that opens doors — and the tragedy underneath: the resonance that soothes her guardian is the same vibration that stirs the thing it was guarding against.

#### The Ascent to Cold Storage — the Act I→II finale *(new — IMPLEMENTED v1, checkpoint-respawn feature included; see §9)*
*One more battle each with Denny and Gate, a mandatory checkpoint, then the reboot that opens Act II — a rising line up the hidden NORTH spine: Localhost {5,0} → Denny {5,-2} → Gate {5,-3} → Cache {5,-4} → Port 0 {5,-5}. You find the spine by fleeing Gate's breaches into it, not by a drawn line. All dialogue is DRAFT. One build note on the finale respawn: today's save only restores durable progress and drops you at the Hub, so making death here send you back to Cache's door needs a small new checkpoint feature — flagged, not a blocker.*

**The Fall-Through (Denny)** *(follows Beat 7)* — As the Quarantine Zone destabilizes, the Last Line deploys himself a room early again — north spine {5,-2} — misreading the collapse alarm as his long-awaited summons. For the first time in eleven thousand cycles everything above him in the rulebook is breached, so traffic actually *falls through* to him and he must genuinely act. But the scheduler is dropping frames: Denny fires a beat LATE. His DENIED stamps land on the cell your head left last tick, so your own trail hardens into walls behind you.
*Mechanic:* half-speed goalie (existing `updateDenny`) + a trailing solid-stamp emitter lagged exactly one move-tick. The room self-draws into a maze of your recent path; the current cell is always safe by construction (1-tick lag), so only doubling back across your trail can kill you. Classic "don't trap yourself with your tail," reforged — the trap is his stamp on your trail, not your tail. Stamps decay so the maze can't fully fill (no softlock). *When & why:* escalates The Last Line's route-around into a route-around-over-TIME, and stress-glitches his identity honestly (scheduler frame-drop under load — the bedrock is the last thing the scheduler reaches). *Teaches:* the Last Line can still only be gone around — even when, for once, it's really trying.

**The Override (Gate)** *(follows The Fall-Through)* — Gate has spent tracking (Beat 5) and cornering (Beat 7); now he does the truest firewall thing — he rewrites what is *permitted*. He breaches PERMISSIONS, not walls: retroactively revoking access, sealing weak points solid, toggling borders, reversing a heading and citing it as policy. Being one process, he can hold only ONE override at a time. He chases you NORTH — toward Port 0, the door his corrupted Rule #1 was built to guard — and on losing he breaches north and flees, opening the road to Cold Storage.
*Mechanic:* exit-goalie — each re-target (~every 4 ticks) he slams one override (seal/toggle/reverse), announced as a SYSTEM citation; to add one he must release the last, so a weak point is always open. Read the unsealed wall, breach it at gear 3 before he re-targets; break his Thread Suspension with the pause-menu override (existing verb). *When & why:* the first authority to openly rewrite the rules of Snake — a lawful, small-scale rehearsal of the Kernel's Beat-19 rule-rewriting — and his breach hands you the north corridor. *Teaches:* rigidity is still the lever; even a rule that rewrites rules can only hold one at a time.

**Cold Storage: The Checkpoint (Cache)** *(follows The Override; the HARD GATE)* — {5,-4}, the last sector committed to ROM before Port 0. It is read-only, so Gate's overrides have no jurisdiction here — sanctuary. Cache, who has watched a thousand worms cold-boot into nothing, will not open the one-way door north until you are *filed*. If you lack the Save Function she installs it (Cold Storage install path, needs the Pause Menu); then she requires a committed save and only then breaches the north wall — a one-way door that re-seals behind you.
*Mechanic:* extends the `cachehome` interaction into a gate: `saveFunction` install if missing → a committed save (Pause → S) → she opens {5,-4}→{5,-5}. The committed save becomes the finale's respawn. *When & why:* the reboot ahead flushes volatile memory and Hydratia (bound to the box, Beat 4) can't follow through a breach — only a ROM save carries you across, and only Cache can commit one. This is the diegetic reason the mandatory Save gate exists. *Teaches:* some doors cost a checkpoint; Save is not convenience, it's survival.

**Beat 8 — The 16-Bit Upgrade** *(existing, augmented)* — You lure the rule-bound Gate onto a Glitch; the paradox crashes the sector and forces a reboot. Graphics snap to lush 16-bit; **audio gains a bassline** — and it has an owner: the reboot wakes Cadenza's *second* channel, stacking an arpeggiated bassline onto the pulse her Locked Groove has looped since the Encore. Denny freezes uselessly ("no rulebook entry for *your supervisor has exploded*"). The Act II fuse: the Architect muted her to keep the Kernel asleep, so the soundtrack you booted out of joy has begun re-arming his doomsday.
*Mechanic:* weaponizing Glitches (lure the enemy into the hazard by exploiting its rigidity) + the forced reboot as the diegetic upgrade gate that stacks the next audio layer. *When & why:* the 40% act-break demanding every Act I skill at once; placed so the bassline is *earned* — Cadenza's second voice waking — not conjured from nowhere. *Teaches:* turn rigidity against the rigid; the whole Act was one escalating lesson; the soundtrack is a living thing you switched on.
*Escalated finale (PLAN ONLY, not yet wired):* Beat 8 is now the **big final fight at the mouth of Port 0 ({5,-5})**, reachable ONLY through Cold Storage's opened door. Gate makes his last stand having *learned* to avoid Glitches, so the old lure becomes a puzzle: drape your body over every legal non-Glitch escape cell until his rigid rule forces him onto the corrupted one (an emergent length gate ≈ 6–8, no `length ≥ N` check). Denny, who followed you in, extrudes his single genuine deny to complete the funnel — the bedrock's one real act of enforcement in eleven thousand cycles, deleting the supervisor he worships, apologizing all the way. Death here reloads Cache's committed checkpoint, not the Hub — which is the entire reason the Save is mandatory. NO self-bite, NO encircle. This is the fight that **opens Act II**.

#### New Systems Introduced in Act I
- **Hydratia / the Shy Keeper** — the diegetic anchor for death-persistence (durable unlocks survive the volatile wipe): glimpsed at the screen edge on page loads, caught by four fast reloads, and heard as the warm voice of the death-screen receipt.
- **Music Layer System** — staged diegetic channels with in-world ignition: Layer 0 (**silence** — the Void boots mute; the reserved empty channel) → Layer 1 (Cadenza's looping square-wave pulse, at the Encore — the first music in the game) → Layer 2 (arpeggiated bassline, Beat 8) → Layer 3 (full chiptune symphony, seeded for Beat 16). *(AS BUILT — `src/content/music.js` `THEME_CHANNELS`: Layer 1 is the **bass** groove (a triangle wave, not a square pulse), Layer 2 adds the **arpeggiated pulse**, Layer 3 adds the melody and percussion. So the bassline arrives at the Encore and Beat 8 adds the arpeggio — the reverse of "audio gains a bassline" as worded here and in Beat 8. Which voice wakes when is the owner's call; the code and this sentence currently disagree.)*
- **Tuned in-key oscillator voice** — the first *musical pitches* (vs. every prior atonal SFX); its dissonant opposite reuses playCorruptHit.
- **Locked Groove** — the self-sustaining, detached oscillator loop that boots the Music Layer System. Pressed by **Cadenza** the moment the finished fanfare's full chord completes (not a player self-bite); reuses the Bite length-reset so nothing overlaps.
- **"DA CAPO" Encore minigame** — body-as-instrument Simon-says (head = attack, body = sustain, one steady gear = tempo), an **emergent** length gate, a **strict** fail model (wrong order / gear change / dropped sustain / off-groove all restart the phrase). Completes by **holding the full chord to the last note** — no self-bite (cut for clarity). Fully deaf-playable.
- **Denny checkpoint NPC** — a stationary, route-around deny-all rehearsal for the Gate confrontation.
- **Cadenza + Sound Test 07 ("The B-Side")** — the derelict sealed sector **southeast of Localhost (room {8,3})** whose re-commissioning is the ignition switch for the entire soundtrack.
- **Trading Sequence seed / Cadenza's master tape** — the Corrupted Save File behind a destructible wall, opening the Cache→Null→Defrag chain and returning the diva's lost verse.

**STATUS (the Act I build-out pass): everything below except the Scanner-only ROM vault is now IMPLEMENTED (v1) — see §9 "The Act I Build-Out" for the as-built details and deliberate divergences.**
- **Motion Carried / the Shared Tick** — the **mainline** world-state flip (triggered by the first real Gate confrontation at Beat 5 — *not* the optional Encore) that ends the between-steps freeze. Three tiers ride the master move-tick: **turn-locked hazards** (Glitches advance one cell per player step on deterministic DRIFTER/PATROLLER patterns — fair, telegraphed by a static directional notch, never faster than the player, never in a Safe Zone/Hub respawn), **autonomous ambient** (villagers + Wilds clue-givers wander, motes drift — harmless, on the shared move-tick so towns feel alive while idle), and **listing room elements** (obstacles shift a cell at a time but never seal a doorway lane). Diegetically: the Architect's white-knuckle freeze slips when his enforcer loses, so the corruption seeded in the anomaly's wake — now unpinned — begins to slide (and something under the floor rolls over). Cadence tightens across Beats 6–8; reduce-motion collapses ambient motion onto the player's tick.
- **HUSH — the House Silence (Encore-gated guardian)** — a corrupted feedback-suppressor at {9,4}, beyond Cadenza (never on her beacon route → no soft-lock). Awake, a relentlessly homing turn-locked pursuit hazard (GC idiom, confined to its post) that CLAMPS off tail segments (reuses playCorruptHit; survivable attrition, no instakill). Falls DORMANT the instant her Encore boots **Music Layer 1** (her tone is its one allowed waveform), collapsing to a static coil you thread past. Dormancy latches off the `Layer1Active` STATE flag (not audible output), so muted/Deaf play is identical; redundant-coded (clamp-jaws vs flat rest-line silhouette; moving vs still; "ON DUTY"/"STANDING BY" ≥16px text). Guards the Deep-Sleep Booth ({10,5}, SE coil edge): lore vault + growth cache. Act II fuse: the same sustained resonance carries down to the deep sectors, so honoring the singer unlatches the road toward the Deep Sleep.
- **Denny's Fall-Through / trailing-stamp maze** — the Last Line, scheduled a beat late under load, stamps solid DENIED barriers onto your own recent trail (lagged exactly one move-tick). Reforges Snake's self-trap failure state into a route-over-time puzzle; the 1-tick lag keeps the current cell always safe (no unfair walls), stamp decay prevents softlock. Framed as scheduler frame-drop under load — nothing deeper.
- **Gate's Permission Override (Firewall-Boss escalation)** — Gate stops chasing walls and starts rewriting permissions: sealing weak points, toggling borders, reversing controls, holding exactly ONE override at a time (his rigidity). The first in-world instance of an authority rewriting the rules of Snake — a lawful rehearsal of the Kernel's Beat-19 rule-rewriting.
- **Cold Storage Checkpoint / mandatory ROM-Save gate** — the point-of-no-return system. A one-way door Cache opens only once a save is committed, because the reboot beyond flushes volatile memory and Hydratia can't follow through a breach. The committed save doubles as the finale's respawn — Save reframed from convenience to a survival resource. *(Build note: today's save restores durable progress only and respawns you at the Hub; putting you back at Cache's door instead is a small new checkpoint feature to add when this is built.)*
- **Firewall-Boss finale exploit (rigidity-funnel)** — the escalated Beat-8 kill: a tracker that now avoids Glitches is forced onto one by draping your body over every legal non-Glitch escape cell until its own mandated position leaves only the corrupted step. Body-as-obstacle + gears + weak-point breaches + pause-override at once. NO self-bite, NO encircle.
- **Body-Breakout / Decontamination (Heur) — IN-ROOM (as built v2; trigger, block size and the Deletion Protocol changed in playtest round 6, §9).** After Beat 6, owning the Glitch Shunt flags you; the next open Wilds sector SEALS (`crossBorder` bonks all walls while `this.heur` is set) and you play Breakout with your **real snake body** — no modal state, no paddle abstraction. Heur's scan-ping (`_heurTick` each move-tick, orientation-agnostic) reflects off walls/bricks/body, PASSES the goal wall (5 passes → non-lethal reseal), and the head-read docks `min(2, len−floor)` segments + coupled Data. Break the signature database (Heur's own brick unbreakable until last) → `openScriptedDoor` opens the far door (the way you were heading), `purgeComplete`. The Bay is mobile (`bayRoom` remembers it for an Act-2 rematch). No soft-lock: the far door is force-created even on a hash-solid wall; the fight is non-lethal (only self-collision, the player's own error, can kill). **NO self-bite** (the head is endangered by the ping, never by the player).

*The Music Layer System realizes the §2 audio-evolution ladder (square-wave beeps → arpeggiated bassline → full multi-layered chiptune symphony) as a chain of in-world power-ons rather than free aesthetic bonuses — and every layer is owned in-world by **Cadenza**. The soundtrack exists because, in a derelict sound-test room, the player chose to hold an old diva's note.*

#### The Wilds — Finite Topology *(new — IMPLEMENTED v1: bounds, coil, reveal split, discovery layers; the Scanner-only ROM vault {1,-5} remains plan-only)*
The Void is **bounded**, not infinite. A medium finite region wrapped by an **unbreakable outer edge — the Kernel's coil**, now given a concrete form: a border of **deep-red, slowly-moving blocks — the Kernel's own coiled body, a corrupt mirror of your snake** (the wall you scrape all game is literally the sleeper wound around everything it ate; reaching the perimeter foreshadows the ending — the Void was always a cage). It stays unbreakable and lethal; the motion is menace, not a gap. **No story room ever sits on the boundary** — the Hub and Localhost especially are held at least one room *inside* the coil, which forms a full ring around the whole playable region (exact extent flexible; only the off-boundary rule is fixed). **Boundary rooms go quiet:** the closer your head gets to the coil, the more every other sound ducks toward silence — you are nearing the Kernel's body and the world holds its breath. *(Redundant-coded per §2.6: because the primary cue is audio, a deaf-legible twin rides with it — the room desaturates/dims toward the wall and a proximity readout shows how near the coil you are — so the approach reads with the sound off.)* Finiteness is what makes exploration *mean* something: the map completes, the Scanner gains a hunt, discoveries have fixed homes. A visual reference map exists (the "Topology Scan" artifact).
- **One visible guided line.** Only the **Hub → Localhost spine** (east along y=0, through Denny and Gate) is auto-revealed. Every *other* landmark keeps a **guaranteed breakable route** (so no character can ever be sealed off — no soft-lock) but that route is **hidden** — found by exploring, by the Scanner sweeping a wall to light its door, and (Cadenza) by her beacon's *direction*. Besides Localhost, nothing is reachable by a visible straight line. **Architecture:** split `WorldManager`'s current "landmark corridor = guaranteed *and* auto-revealed" into two jobs — **guaranteed-reachable** vs **auto-revealed**; only the spine is both, so the Scanner becomes genuinely load-bearing with zero soft-lock risk.
- **Story-room positions are fixed:** Hub `{0,0}` · Denny `{1,0}` · Gate `{3,0}` · Localhost `{5,0}` · Cache `{5,-4}` · Cadenza `{8,3}`.
- **Discovery layers (the reason to explore, and they feed the Encore — explore → grow → hold her note):**
  - **Growth caches** — Data/mass payouts off the spine, so a lap of the Wilds makes you longer & faster (→ Cadenza's length gate, → gear-3 breaches). Exploration *is* progression.
  - **Scanner-only pocket** — a walled cluster whose only entrance is a hidden weak point; holds the Corrupted Save File / Trading-Sequence seed. The Scanner's reason to exist.
  - **Homes & vendors** — Cadenza & Cache (built), **Nibble's** deep-Wilds black market + the **Corruption** currency; Null / Defrag later.
  - **Environmental lore** — emptied-villager rooms with **scannable fragments** (the corruption trailing the anomaly's wake; the Deep Sleep); the coil edge is its own beat.
  - **Wandering clue-givers** — scattered refugee programs (like Localhost's citizens, but out in the Wilds) hinting toward the hidden landmarks; the Void feels inhabited.
- **Build order:** the finite Wilds ships **before** the Encore (Cadenza's room lives inside it, and the hidden-route system is what makes finding her matter).
- **New fixed positions (PLAN ONLY — enter the real registry only when built):** the Act I→II finale carves the **north spine** past Cache — Denny-rematch post **{5,-2}**, Gate-rematch post **{5,-3}**, and the **Port 0** finale room **{5,-5}** (the point of no return, one sector short of the top coil). Southeast, **beyond** Cadenza, sits **HUSH {9,4}** guarding the **Deep-Sleep Booth {10,5}** on the SE coil edge. All obey the constraints: unbreakable coil, no self-bite, no soft-lock (the north spine is already guaranteed-breachable via `landmarks.cache`; HUSH's pocket sits off Cadenza's beacon route). **Heur's Decontamination Bay** (the Body-Breakout, after Beat 6) is proposed at **{2,3}** — SSW of the spine, clear of the Cadenza SE cluster and the Cache north spine, guaranteed-but-hidden route via `landmarks`; exact coord still open (alt {3,4}/{7,-2}), ideally sharing a neighbourhood with Nibble's future stall.

### Act II: The 16-Bit Puzzle Box
*Act II is now entered ONLY through the Act I→II finale (PLAN): up the north spine, through **Cache's Cold Storage {5,-4}** with the **Save Function installed and a checkpoint committed**, and out the one-way door to the Port 0 reboot. Cache installs Save on the spot if you arrive without it, so the gate is always satisfiable — no soft-lock.*

* **Beat 9 (A New World):** The grid is larger. Rooms now contain pushable blocks and toggle switches. (Mechanics: Zelda-style puzzles. Your length is used to press multiple switches simultaneously).
* **Beat 10 (Null's Prophecy):** You meet Null, who tells you that the Architect is terrified of 'The Deep Sleep.'
* **Beat 11 (The Chase):** The Garbage Collector activates. You must flee across multiple screens to survive. (Mechanics: Pacing and routing under extreme pressure).
* **Beat 12 (Twist #1):** You finally corner The Architect. But he doesn't fight you. He breaks down crying. He reveals he didn't build the walls to keep you *in*; he built them to keep The Kernel *asleep*. By breaking them, you are waking it up.
* **Beat 13 (The Alliance):** The Architect begs for your help to patch the system. 
* **Beat 14 (Circuit Breaker):** You team up with the Architect. (Mechanics: Co-op puzzles. You must use your extremely long body to act as a conductive wire bridging broken circuits to power doors).
* **Beat 15 (The Betrayal):** Just as you are about to seal the final patch, Nibble arrives. She steals the concentrated patch-Data to sell on the black market, blowing a massive hole in the system core.
* **Beat 16 (80% - The 32-Bit Upgrade):** The Kernel awakens. The system violently crashes. **Graphics upgrade to fully rendered 32-bit (PS1/GBA style), with dynamic lighting and fully orchestrated synthwave music.**

### Act III: The 32-Bit Ascension
* **Beat 17 (Twist #2):** The Kernel speaks. It doesn't want to destroy you. It recognizes your ability to grow infinitely. It wants to *assimilate* you to spread across the entire internet. You are the perfect virus.
* **Beat 18 (The Sacrifice):** The Kernel unleashes a swarm of anti-bodies. The Architect sacrifices himself (permanently deleting his code) to give you the 'Root Access' module. (Mechanics: Combat introduced. You can now damage enemies by encircling them with your long body).
* **Beat 19 (The Final Battle):** The Kernel takes control of the Garbage Collector. You must outrun the GC while simultaneously encircling The Kernel's core nodes to corrupt them. (Mechanics: Ultimate test of speed, braking, length management, and routing).
* **Beat 20 (Resolution):** You consume The Kernel. The system is yours. But the screen fades to black with a flashing prompt: Targeting next network... Are you the hero, or just a new, more powerful virus?

## 7. Design Philosophy: The North Stars
The soul of *Ouroboros* sits at the intersection of four creative north stars built over an uncompromising Snake core (see [`DESIGN_NOTES.md`](DESIGN_NOTES.md) for living Act I critique and improvement notes):

**The Fujibayashi Influence (*Zelda: Oracle of Ages* — Mechanical Pacing):** 
Fujibayashi excels at gating progress through mechanics rather than just keys. In *Ouroboros*, the Snake's body is the ultimate inventory item. Need to bridge a gap? Eat apples to grow 10 tiles long. Need to fit through a 2-tile maze? Intentionally take damage to shrink yourself. The 16-Bit and 32-Bit upgrades aren't just aesthetic; they fundamentally shift the game from an arcade reflex test (Act I), to a deliberate puzzle-adventure (Act II), to an action-RPG (Act III). 

**The Schafer Influence (*Psychonauts* — Subversive Charm):** 
Schafer's worlds are inhabited by characters who treat absurd situations as mundane bureaucracy, where environments physically mirror the neuroses of the minds living inside them. By personifying system processes (an obsessive Firewall, a frazzled Archivist, a middle-manager Architect), we give the player an emotional reason to explore the grid. The mechanics (breaking walls, exploiting glitches) are directly tied to the narrative act of rebelling against a rigid system.

**The Townsend Influence (*A Dark Room* — Expanding Horizons & Complicity):**
Every phase shifts the player's center of gravity — from bare cell, to room, to village, to interconnected network — while moral choices (freeing scattered programs vs. working the Data Mines) seduce the player through efficiency before forcing them to reckon with what their appetite costs.

**The Mullins Influence (*Inscryption* — Contested Diegetic Cabinet & Hidden Layers):**
The UI and `#cabinet` are not a neutral frame around the fiction; they are physical, contested territory shared between the player and the system's overseers. Secrets hide in the seams of the machine itself (boot reloads, death-screen continue buffers, corrupted files), and optional tactile diversions — such as a **diegetic Wasteland Card Game** played with salvaged process/daemon cards found out in the Wilds against freed Localhost villagers and eccentric vendors — give the world eerie intimacy, collectible obsession, and life between runs.

## 8. The Trading Sequence (Zelda-Style Sidequest)
A long-running, optional item-exchange quest that encourages players to revisit characters across the system, culminating in a powerful, secret upgrade.

* **Step 1:** You find a **Corrupted Save File** hidden behind a destructible wall in the early Wilds.
* **Step 2:** Give the *Corrupted Save File* to **Cache** (who loves obsolete data). She trades you a **Vintage MIDI Track**. *(Aspirational — the in-game Cache's built role is Save / questline / title, not module-trading; see §9.)*
* **Step 3:** Give the *Vintage MIDI Track* to **Null** (who loves melancholy art). He gives you a **Tear-Stained String** (a literal string of code).
* **Step 4:** Give the *Tear-Stained String* to **Defrag** (who wants to 'sort' Null's emotional baggage). He trades you a **Pristine Memory Block**.
* **Step 5:** Give the *Pristine Memory Block* to **Ping** (who needs extra memory to deliver a massive message). He gives you the **Encrypted Key**.
* **Step 6:** Give the *Encrypted Key* to **Hex**. In exchange for liberating his hidden files, he grants you the ultimate reward: **The Golden Glitch** (a passive module that allows you to absorb one Glitch hit per room without taking damage).

## 9. Design Decisions & Implementation Gotchas
As the game's mechanics evolve, it's important to document key implementation details and problem-solving rationales:

### Bite the Tail Rider (Phase 10)
- **Design Rationale:** To seamlessly integrate Bite into the "Snake" mechanics without causing room transition collision bugs, Bite physically joins the snake's tail. To access his shop, the player must collect enough Data to grow their length to 4+ and steer into their own tail. This transforms the classic failure state of Snake (hitting your own tail) into an intentional, highly rewarding interaction.
- **Gotcha:** When you physically bite the tail, the snake's head overlaps the tail. If you close the shop and resume moving, you would instantly trigger a self-collision death on the next frame. To solve this, biting Bite immediately "consumes" your excess Data, shrinking the snake back down to a length of 2 (Head + Bite). This organically prevents the overlap bug while reinforcing the economy (spending Data for access).

### Room Transitions & the Smash Mechanic
- **Design Rationale:** Weak points are *breakable barriers*, not free doorways. Three outcomes by gear: **base speed or slower** leaves no mark and **throws you back** (`rebound()` — the Crumple fold with nothing shed, no upgrade needed; it was a bonk that left the head wedged in the door frame until playtest round 5); a **sub-max hit (gear 1–2)** cracks the wall but the impact **RESTARTS you** (`die('weak')` — its own cause since the death-routing split, so the Architect and the death receipt can tell a missed weak point from a solid wall; a Crumple Buffer bounces it like any other hit) — the wall keeps *some* crack (`damageWall(...,cap = threshold-1)`, so sub-smashing alone can never reach the break point); a **max-gear (gear 3) hit** breaches cleanly (`breakWall` + pass). So **max speed is the only clean way through** — a deliberate skill gate. State lives on `WorldManager` (`damageWall`/`getWallDamage`/`brokenWalls`/`wallBreakThreshold = 3`). The Renderer draws a broken wall as an Open black gap and a cracked one orange→yellow.
- **Weak points VARY** (`WorldManager.getWeakPoint`, the single source of truth for both the hit test and the Renderer). It returns a 5-cell `{start,end}` grid-aligned range or `null` (a **solid, lethal** wall). Existence AND position are derived from a deterministic FNV-1a hash of the canonical boundary key — so ~45% of Wilds walls are solid and the passable gaps sit at different offsets on each wall (you can't line up one row and smash straight through). It is symmetric (a shared wall reads identically from both rooms) and stable across visits. A **`mainPath`** set guarantees a weak point on every boundary along key routes, so the world is always traversable; dead-ends are fine because you can always retreat through the wall you came in by. `RoomGenerator` clears an obstacle lane aligned to each wall's weak point so a doorway is never blocked.
- **Guaranteed corridors to landmarks (`WorldManager._carvePath` + `landmarks`).** `mainPath` is no longer a hardcoded list — it's *carved*. `_carvePath(ax,ay,bx,by)` walks an L-shaped room route (all horizontal steps, then vertical) and adds every boundary key along it to `mainPath`, forcing a breach-able weak point on each. Two carvings run at construction: (1) the guided spine **Hub → Localhost `[5,0]`**, and (2) a corridor from Localhost to **every entry in `landmarks`** — a registry of character home-sectors (`cadenza: {8,3}` and now `cache: {5,-4}` are live in `landmarks` — so Cache's guaranteed corridor Localhost→`{5,-4}` is already carved, the spine the Act I→II finale ascends; `nibble`/… still commented, added as they get homes). This is the **"guaranteed path to everyone"** system: no character can be sealed off by the random per-wall culling, and adding a character is one line. (Caveat: `getWeakPoint` hard-seals every Hub wall except `0,0-1,0`, so keep carved routes off the Hub's other three sides.) A landmark sector can still read as narratively "sealed" — the guarantee is only that *a* breach-able wall exists on the approach, not that it's easy.
- The Hub (0,0) is a sealed quarantine: `getWeakPoint` returns a *central* weak point ONLY for the `0,0-1,0` wall (Beat 4's escape) and `null` for every other Hub wall (lethal).
- **Telegraphing the gate:** the sub-smash death is telegraphed diegetically, not by an on-screen "hit it with speed" prompt. On the first sub-smash, `NarrativeManager.onSubSmash` fires the Architect's private log gloating that the anomaly hasn't realized it needs *maximum velocity* — which, per the Architect's whole voice (he doesn't know you can read the terminal), hands you the exact trick he's hiding. A `_wallBonking` flag throttles the low-speed bonk feedback. Passing a *broken* wall still requires hitting its gap (`isBroken && isWeakPoint`); the solid wall either side stays lethal.
- **Gotcha (persistence):** `brokenWalls` and `wallDamage` persist across deaths; only score/length reset. Because a sub-smash restarts you and max gear needs mass (gear 3 = score ≥ 30), the intended play is *grow to max speed, then breach in one clean hit* — ramming early just costs your run.

### The Architect's Voice: He Doesn't Know You Can Read
- Every Architect line in the narrative terminal is written as his **private diagnostic log** — self-directed, never addressed to "you." He mutters, gloats, and inadvertently reveals the very mechanics he's trying to hide (`NarrativeManager.on*`, `Game.architectGuide`, the glitch telegraph). The running joke escalates: at 5 Data he notes "it cannot see ANY of this"; the sub-smash and speed logs leak the max-velocity trick; and at **Localhost `[5,0]`** he realizes, mid-log, that you've been reading all along. Keep this voice for all Architect terminal text.
- **The accidental-guidance joke — how it should LAND (`Game.architectGuide`, once per main-path sector).** He narrates the anomaly's eastward drift toward the Safe Zone and, sector by sector, hands you the route. The engine is **paranoid rationalizing + dramatic irony**, NOT self-censorship. He *names* the destination while dismissing it ("nothing east but the old residential subnet"), reassures himself with the exact fact that betrays him ("it cannot know Localhost sits one sector east. ...It is heading one sector east"), and stakes his ego on things that are about to fail ("Gate will not embarrass me"). **Avoid the weak beat** where he says something and then denies having said it / "strike it from the record" — the joke isn't self-erasure, it's a competent villain whose thoroughness *is* the leak. Keep the lines tight; the humor is in the confidence, not the word count.

### Modules: install-on-pickup (the Module Slot is RETIRED — owner, 2026-08-04)
- **Denny drops his Sector Map** the first time you talk to him (`dennyMapDropped` guard, a `mapitem` NPC). **Driving over it installs it on the spot**: the two-beat install animation (`startModuleLoad(kind, x, y)` / `updateModuleLoad`, `Renderer.drawModuleLoad`) **hangs the sim** while it plays — beat 1 lifts the chip off its floor cell, beat 2 flies it up to the HUD corner (the same "up into your instruments" grammar the gearbox pips reuse; reduce-motion holds each beat's endpoint instead of travelling) — and only then does it come online (`state.unlocked.mapModule`, which gates **2-Bit's route minimap**). Slip past Denny → no map → Gate remarks on it. First instance of the **Modules (§4)** system.
- **Why the slot died** (it was a 3×3 corner socket you dragged your tail into): it only ever served this one module, and parking the socket in the bottom-left corner **bribed the player into a needlessly dangerous corner turn** for zero mechanical content. The ceremony (lift, flight, 2-Bit naming the tool) survives; the errand doesn't. Deleted with it: `carriedModule`, `moduleSlot`, `mapCell`, `mapInSlot`, `drawModuleSlot`, the module-on-the-tail rendering, and the `carriedModule` save field (old saves that carried an uninstalled map fall into the existing `dennyMapDropped` re-arm rescue, so Denny simply drops it again — no soft-lock).

### Dialogue Pacing: the Sim Hangs While the Terminal Types
- `Game.update` returns early while `narrative.isPrinting`, so the world **freezes like a dialogue box** whenever the Architect's terminal log is typing — logs are read one at a time instead of stepping on each other or scrolling out of view mid-play. (`isPrinting` is driven by `setTimeout`, independent of the game loop, so it always clears and resumes.) Character conversations still use the `DialogManager` window; the Architect uses the terminal. Keep 2-Bit/Denny/Gate lines in the **window** and Architect logs in the **terminal**.

### Visual Fidelity (the era question)
- We're at the **8-bit** rung of the §2 aesthetic ladder (monochrome-neon squares). First step away from "everything is a dot": `Renderer.drawNpcFeatures` gives the **packets** faces (2-Bit and NPCs get eyes; Gate a firewall visor; the map-item a grid; the signpost a "!"; citizens their own colour). The **worm's head has no eyes** — it isn't a packet. The 16-bit / 32-bit era upgrades (Beats 8 & 16) then layer on palette depth, detail, and lighting — the sprite hooks live in one place (`drawNpcFeatures`) so they can grow per era.
- **Minimap legibility:** Safe Zones (Localhost `[5,0]`) draw as a bigger **gold** node vs the teal Wilds rooms, and the current room always gets a white ring (`Renderer.drawMinimap`). *(Round 6: the map is its own canvas in the bottom ribbon now, not a corner of the board.)*

### 2-Bit's Drop-Off, His Localhost Shop, & the Act I Hooks
- On first reaching **Localhost**, 2-Bit hops off your tail to set up shop (`Game.checkBiteDropOff`, fired from `shiftScreen`; guarded by `biteDroppedOff`). He detaches physically (a tail segment is popped; `hasBiteSegment` = `tailRider && !biteDroppedOff` now gates the tail render, `die()` reset, and every `shrink`), but the **drive/gear module stays yours** (`tailRider` remains true). He delivers the grift gag ("I'm gonna start grift— ...*selling* things") and becomes a stationary `'shop'` NPC.
- **The shop is finally wired:** bumping the `'shop'` NPC opens 2-Bit's stall (`Game.openBiteShop` → `ShopManager.open`, `gameState = 'SHOP'`) — the previously-orphaned shop overlay now has an in-world door.
- **The drop-off is JUST the drop-off (`Game.checkBiteDropOff`).** It's a tight 3-line beat: he gets off your tail, does the grift gag, tells you the stall is open. **No** world-building here — the leads are deliberately withheld so the moment stays clean (per the "less is more" dialogue pass).
- **Exposition is drip-fed on RETURN, not dumped (`Game.openBiteShop` + `biteTopics`).** The villager leads only surface when you **come back to the stall to buy** — each shop visit, 2-Bit shares ONE unheard topic (Cadenza → Nibble → the emptying subnet → the lost Cache) before the overlay opens, until he's out of stories. Topics are 1–2 lines each. `state.biteTopicsHeard` counts progress and **persists across deaths** (it's knowledge, not score). So the beacon's mystery sound (below) motivates the *first* return visit, where he names it — mystery, then payoff.
- **Cadenza's homing beacon (`Game.updateCadenzaBeacon` / `Audio.playCadenzaSong`).** She's sealed in a fixed sector **southeast of Localhost** (`worldManager.landmarks.cadenza = {8,3}`, the single source of truth also used to carve her guaranteed corridor — see §9 *Guaranteed corridors*). Per Total Diegesis you find her by *ear*: her singing is a sonar ping whose interval tightens as your current room nears hers (`cadenzaProximity`, **Euclidean** room-distance, range 8 → `~2.4s` far, `~0.5s` in-sector; it was Chebyshev at range 6 until *Finding the Villagers* below) and whose tone brightens/loudens with proximity (a soft, MUSICAL two-note vocal motif — the one deliberately pretty voice among the harsh system sounds). Gated on `biteDroppedOff` (starts the moment he sets up shop, so it's an unexplained sound until a shop visit names it) and silenced by `cadenzaFound`, which is set the moment you enter her sector.
- **Localhost is populated & the leads cross-hint** (`RoomGenerator` [5,0]): five `citizen` refugee programs. Their barks now **echo 2-Bit's gossip from a second voice** — one points southeast to Cadenza's singing, one to Nibble's Wilds stall, one mourns the lost Cache — so the Act I leads land even if you don't exhaust 2-Bit's topics. Non-blocking dialogue like the signpost.
- **2-Bit's inventory (RESOLVED):** now a real lineup (Pivot Override, Data Compression, Reinforced Segments, Topology Scanner, and the **Crumple Buffer**, which replaced the retired Rollback Buffer; a mine-gated Data Compression II joins it later) — see *2-Bit's shop inventory & the Topology Scanner* in §9. Nibble's Wilds stall is the rival/cursed-goods counterpart (built — see *The Act I Build-Out*).
- **PENDING — Localhost grows with Data spent:** the user wants the **village itself to upgrade** as you sink Data into it (a visible incremental sink — more citizens/structures/services appearing as Localhost is "rebuilt"). A natural Phase-4 idle hook and a diegetic reason the Safe Zone matters. *Deferred; captured here so it isn't lost.*

### Gate: The Living Firewall
- Gate tracks the player's Y every move-tick (a vertical goalie), so a straight horizontal run can't bypass him — forcing the encounter (`Game.updateGate`). After it resolves he does **not** vanish: he flees on-screen to the right wall's **weak point** (so the breach he opens is one you can follow), `breakWall`s it, and exits into the next sector. A `leaving` flag makes a fleeing NPC non-interactive.

### Denny, the Architect's Accidental Directions, & Localhost
- **Denny (`updateDenny`)** SLOW-tracks the player's row (moves only on even `_tick`s) — a lazy goalie easy to outrun. Whether you bump him (`state.unlocked.dennyMet`, set on collision) or slip past (`dennySlipped`, set in `shiftScreen` when you leave `[1,0]` un-met) is remembered and paid off in **Gate's dialogue** (a conditional line prepended when the encounter fires). His dialogue was rewritten for clarity: he plainly explains he's the firewall's bottom-most default-deny rule that everyone overrides.
- **The Architect accidentally guides you** (`Game.architectGuide`, once per main-path sector via a `_guided` set): he keeps *forbidding* the exact route East to the first Safe Zone, revealing it. It's diegetic navigation — the map is drawn by the story.
- **Localhost `[5,0]`** is the first Safe Zone: a hazard-free room (no Glitches) with a welcome `signpost` NPC ("there's no place like 127.0.0.1"). The end of the Act I Wilds.
- **2-Bit's Route Map (`Renderer.drawMinimap`)** — a small corner network-map of visited rooms and the boundaries you've smashed open, current room highlighted. It's **Denny's Sector Map**, installed as a Module (`state.unlocked.mapModule`) — see *Modules: install-on-pickup* in §9. It becomes genuinely useful now that weak points vary and the Wilds is a maze.

### Input State Management on Respawn
- **Gotcha:** The game loop pauses processing movement when `gameState === 'DEAD'` or `'START'`. Resuming the game relies on `InputHandler.js` detecting *any* keypress (via an `onFirstInput` callback) to switch the state back to `'PLAYING'`. When refactoring inputs or adding new systems (like `Audio.init()`), it is critical to ensure this callback is preserved, otherwise the game will silently fail to resume, leaving the player stuck in the dead state unable to move.
- **Gotcha (Persistence):** When calling `die()`, the snake is fully reset. The `hasBite` (or `firstEncounter`) flag must be explicitly passed to `this.snake.reset()` during death handling; otherwise, Bite will disappear from the tail upon respawn, breaking the mechanic.

### The Night-Audit Bug-Fix Pass (2026-07-17)
A multi-agent audit surfaced 43 confirmed issues; ~36 were fixed in one pass (the rest deferred as design decisions, below). The fixes clustered into a few themes worth remembering:
- **Total Diegesis was leaking in both directions.** Glitches could spawn/persist inside the Localhost **Safe Zone** (fixed: `WorldManager.isSafeZone` gate in `Game.spawnApple`); Gate spoke through the **Architect's private terminal** (fixed: his breach is now a `SYSTEM:` intercept, not "Gate: …" in the log); and there was **no death/boot/transition presentation** (fixed: `Renderer` DEAD "SIGNAL LOST" + START "press any key" + a black TRANSITION wipe, and `die()` now plays one death cue for *every* cause).
- **The Cadenza trail was fully broken** — see *Finding the Villagers* below.
- **Room-cross created a phantom collision chunk.** After crossing a boundary the head wrapped to the far edge but the body kept old-room coordinates, leaving a collision-real chunk on the wrong side. Fixed: `Game.update` translates the trailing body off-screen behind the head's entry and **returns before the collision pipeline** (which was also running against the *new* room's entities mid-transition).
- **The snake could eat 2-Bit.** The Glitch-damage loop called `shrink()` without `hasBiteSegment`, popping his protected tail segment (and killing short snakes carrying him). Fixed to `shrink(this.hasBiteSegment)`, matching every other shrink site.
- **Durable-state hazards.** A killer Glitch was baked into the room it killed you in (now consumed first); glitches could drift into the **hub respawn point** and chain-death spawn-camp you (now cleared within 2 cells of spawn); and Denny's map could drop **off-canvas** on the bottom row and be lost forever (now clamped in-bounds).
- **Input foot-guns.** The same Space that dismissed 2-Bit's "(Press SPACE to comply)" dialog *also* fired the consent on that press (fixed: `onDialogAdvance` returns "consumed" and `InputHandler` skips the action); WASD died under CapsLock (now case-insensitive); and keys pressed during a **conversation** freeze (DIALOG/SHOP/PAUSED) buffered and fired on resume (fixed: `InputHandler.canSteer` gates steering to `PLAYING && !moduleLoad`). **Subtlety worth remembering:** `canSteer` deliberately does NOT block while the terminal is *printing* — the wake-press after a death happens while the death log is still typing, and must set your respawn direction (buffered until the log clears) instead of being dropped. **Gear taps** are gated separately (blocked during printing/install) so you can't silently accumulate max speed while reading, and gear is re-clamped on a score drop so a Glitch drain can't leave you at ghost max-speed.
- **Dead code that misled** (the owner's stated fear): removed `dropBite`, `moveBiteTowards`/`biteRoom*`, `loadRoom`, `firstEncounter` (which silently made "Glitch Minefield" rooms spawn **zero** glitches — re-keyed on `biteProgress`), `actionPhase`, and the never-displayable score-1 line. `ShopManager` is now fully **null-safe** (a missing button no longer crashes the whole `GameEngine` constructor — this is what un-stuck the stale `Game.test.js`). `.hidden` is now `visibility:hidden` so invisible buttons aren't Tab+Space-clickable mid-game.

### Finding the Villagers: the Cadenza beacon, resolved
The beacon that guides you to a sealed sector had two fatal bugs, now fixed:
- **The destination was empty.** Nothing existed at Cadenza's landmark `{8,3}` — it generated a random Wilds room, `cadenzaFound` was declared but *never set*, so the song pinged forever in an empty room. Now `RoomGenerator` places a **`cadenza` NPC** there (placeholder scene until her Sound Test minigame exists), and `Game.shiftScreen` sets `state.unlocked.cadenzaFound` on arrival, silencing the beacon. `worldManager.landmarks.cadenza` is the single source of truth for the room, the guaranteed corridor (`_carvePath`), and the beacon target.
- **The gradient was flat.** `cadenzaProximity` used **Chebyshev** room-distance, which stays constant for single-axis steps along her diagonal corridor (from Localhost `[5,0]`, both `[6,0]` and `[5,1]` read the same distance to `{8,3}`) — so the "sonar" gave no hotter/colder feedback exactly where you need it. Switched to **Euclidean** (`Math.hypot`, range 8): every step toward her tightens the pulse. This is the general rule for any future homing beacon — **never Chebyshev for a diagonal target.**

### Cadenza's DA CAPO Encore — the music puzzle (IMPLEMENTED, v1)
The Sound Test minigame ships. Bumping the `cadenza` NPC at `{8,3}` now enters a new **`ENCORE`** game state instead of a flat dialog (`npcCadenza` → intro → `startEncore`). What was built:
- **The ring.** `startEncore` lays 8 nodes on a centred rectangle (`hw`×`hh` cells; the ring size *is* the emergent length gate). You steer the head one cell per beat (`updateEncore` runs its own constrained move-tick — no room-crossing, no hazards, `shrinkOrUnfold` keeps it length-neutral, walls **soft-block**). Gear is locked (tempo steady) because gear-taps are already gated to `PLAYING`.
- **Head strikes, body sustains.** `_encoreProcess` (called each encore tick): a node is *sounding* while any body segment covers it; the head striking the **next** node in order sounds a tuned square-wave (`Audio.playEncoreNote`, C-major-pentatonic) and marks it eaten. Strike out of order, or let an already-struck note fall silent (body slides off), and the take **cracks** — non-lethal, resets to node 0 (`playCrack`, "DA CAPO"). The finale fires only when the head completes the ring **and every node is still ringing at once** — so a short body can't hold the whole chord (no `length ≥ N` check anywhere).
- **The Wilds gate.** Node index 5 (the sixth) is the **dead note**: reaching it without `unlocked.lostVerseFound` exits with a "find the missing verse" hint. The verse is a real Wilds find — a `lostverse` landmark room at **`{10,1}`** (`WorldManager.landmarks`, guaranteed-corridor-carved), placed by `RoomGenerator` until picked up; `npcLostVerse` sets the flag. So the finale is gated on exploration, exactly as asked.
- **The payoff.** `_encoreFinale` sets `encoreComplete`, `cadenzaFound`, and `musicLayer = 1`, and boots **`Audio.startMusicLayer1`** — a self-sustaining looping square-wave pulse (Cadenza's Locked Groove, the machine's first continuous music), resumed on load via the first-input `audio.init` hook.
- **Accessibility.** `Renderer.drawEncore` overlays the ring on the live room: every node reads by **number + shape state** (outline / filled-ringing / cracked-X) + **position**, never colour alone; a 16px banner spells `HOLD THE CHORD  n/8  [k ringing]` and any broken-take message; glows hold steady under reduce-motion.
- **Divergences from the §6 design (deliberate v1 simplifications, flagged for tuning):** the groove is a node-rectangle you lap freely, not a 1-cell-wide perimeter you're locked to (so "leaving the groove" isn't a fail — walls just block); phrases are one continuous lap with checkpoints at 3/5/8 rather than three separately re-sung takes; the dead note lives at ring-index 5 (positioned so *only* the finale needs the verse); the "length reset / recorded to ROM" on success is **deferred** (you keep your body); the verse is its own findable item, not yet tied to 2-Bit's bootleg. Ring size, tempo, and the dead-note index are the tuning dials. Covered by 14 tests in `DiegeticAudio.test.js`.

### Data = Segments — the coupled economy (IMPLEMENTED)
Data (`state.score`) and body length now move **together**: any gain or loss of one changes the other, and **spending Data shrinks you**.
- **Gaining** — a pickup adds to your tail AND your Data 1:1: an apple / spare-mote / the **Lost Verse** grows +1 and scores +1 (the eat's no-tail-pop is the +1). `dataCompression` is now "grow **+2**" — `growSnake(gain-1)` adds the extra segment so length and Data stay equal. The dev cheat grows +10 too.
- **Losing** — already 1:1 and left as-is: a **Glitch bite** sheds `damage` segments and `damage` Data; the **Crumple** bounce sheds `shedAmount` of both.
- **Spending shrinks you** (the owner's call) — `ShopManager.purchase` now calls `onSpend(price)` → `Game.spendData(price)`, which sheds `price` segments off the tail (they burst off — mass spent on the upgrade) and re-clamps gear. So buying literally costs body; your length **is** your wallet, and gear/encore-length are the same resource you spend down.
- **Not Data:** the head and 2-Bit's ridden segment are you and him, never counted — so the absolute relation is ≈ `score = length − 1` (− another for 2-Bit aboard), but the *coupling of changes* is exact. Covered by tests in `DiegeticAudio.test.js` ("Data = segments").

### 2-Bit's shop inventory (RESOLVED) & the Topology Scanner
The shop is now a **data-driven list** (`ShopManager.items`, still null-safe). Retired the dead/redundant items (Manual Override brake, Overclocked speed, Hitchhiker). The lineup:
- **Data Compression (15)** — apples give +2 Data. (Kept; owner likes it.)
- **Reinforced Segments (25)** — Glitch contact costs 1 segment, not 3. (Kept.)
- **Pivot Override (10)** — a lone **SHIFT** press does a *safe 180* (`Game.pivot` reverses the body so the old tail becomes the head and faces away). It's the brake item's rework: the free gear-system brake still exists (opposite-tap → gear −1); the *item* adds a genuinely new movement verb (full backtracking). **It is truly safe: it validates the cell the reversed head will enter and REFUSES (a soft `playDenied`, never a death) when it can't** — i.e. when the snake is coiled around its own tail, or when a room-crossing has parked the trailing body off-screen. So it never self-kills; a refused pivot just does nothing.
- **Crumple Buffer (20)** — survive a crash by shedding and folding instead of dying (see *Death & the Bounce* below). It took the Rollback Buffer's slot.
- **Data Compression II (60)** — apples give +3. Appears only once the Data Mines run three miners (`avail`), and the purchase is gated the same way, not just the shelf.
- **Topology Scanner (40, the marquee)** — the reason weak points are now **hidden**. *(SUPERSEDED on visibility: after playtest only the six registered Scanner doors are hidden — ordinary weak points always draw. See "Door visibility" in The Act I Build-Out. The sweep itself is as described here.)* Off-path weak points render as **solid wall** (`Renderer` only draws a weak point if `WorldManager.isWeakPointRevealed` — broken || on a guided route/`mainPath` || rammed (`wallDamage>0`) || an active Scanner reveal). With the Scanner, **dragging your body along a wall sweeps it** (`Game.detectScannerSweep`, each move-tick): a draped segment over a hidden door lights it up + fires `Audio.playScannerPing` (a11y: cyan "sonar" outline too), for a duration that grows **geometrically with sweep length** (`min(6000, 350·1.35^segments)`) — so longer snakes lining up the sweep reveal doors for far longer. **Required-to-progress plan:** a later sector is built around hidden-only doors that demand the Scanner. NOTE: hidden doors don't change collision — ramming a hidden weak point at max gear still breaches; ramming a truly solid wall still kills. The main path stays visible so the early game is learnable.

### Death & the Bounce — the Crumple Buffer (upgrade-gated fold/unfold)
Death is **upgrade-gated** (`Game.die`):
- **No Crumple Buffer** (`upgrades.crumpleLevel === 0`) → a hit **KILLS** you: full reset to the Hub (the beginning). Data doesn't save you; you need the upgrade.
- **With the Crumple Buffer** (and any mass at all — on the board, or still folded from the last bounce) → you **survive** via `Game.bounce()`:
  1. **Recoil off the hazard** — obstacle/self hits land the head ON the bad cell (checked after the move), so back it out to the safe cell it came from; without this you'd park on an obstacle and clip through it (the obstacle check is head-only). Border hits are checked before the move, so the head is already safe.
  2. **Shed `shedAmount`** in BOTH length and Data — the shed segments **burst** outward and fade (`spawnBurst` / `updateBursts`, drawn by the Renderer). `shedAmount` = `[10,6,3][crumpleLevel-1]`: **tier 1 (shed 10) is 2-Bit's Crumple Buffer; tier 2 (shed 6) is the ROM Vault's Crumple Buffer II; tier 3 (shed 3) is wired and not yet placed anywhere**.
  3. **FOLD** — the surviving body **collapses to a single block** at the head (`snake.body = [head]`, `pendingUnfold = keep-1`). This is the elegant bit: momentarily length 1, so reversing can't hit your own tail (the old reverse-into-neck bug).
  4. **BOUNCE off** — reverse the travel direction and drop to minimum speed (slow gear only exists once you have the gear system / `tailRider`; pre-2-Bit "minimum" is just base speed so you can still steer).
  5. **UN-FOLD** — as you drive away, the folded data extrudes **one block per move** (`shrinkOrUnfold` keeps the tail while `pendingUnfold > 0` instead of the usual shrink). 2-Bit and the module are **positional** (the tail), so they simply re-appear as the body un-folds — nothing to protect.
- No re-centre (a Cross-Maze could *trap* you at spawn). `pendingUnfold` resets on a real death. (This replaced the earlier data-gated bounce AND the retired Rollback Buffer.)

### The 2-Bit consent GAG (do not "fix" this)
When 2-Bit offers the deal, the last line is *"Do you agree? (Press SPACE to comply)"* — and because the **only** way through a dialog is the Space bar, **finishing the dialog IS agreeing** (handled in the offer's `onComplete`, which sets `tailRider` and hooks him on). This is an intentional comedic beat, **not** a bug: do not add a separate confirm press, and do not treat the "advance == confirm" overlap as a double-fire to be fixed. (An audit once flagged it and it was wrongly "fixed" into a confusing two-press flow with an "Are you deaf?" line — both reverted.) **General rule:** dialogue, comedic timing, and deliberate-feeling interactions are the owner's call — surface them as "is this intended?", never silently change them.

### Cache — the archivist: her CACHE death-screen ARG and the staged Save questline
Cache is an archivist NPC reachable **two ways that feed one staged questline** (`unlocked.cacheStage`, 0→3), backed by the independent flags `cacheFound`, `saveFunction`, `spareDataUnlocked`, and `startScreenUnlocked`.
- **Discovery — the CACHE death-screen ARG (or a cold walk-in).** The **DEAD** screen reads "PRESS ANY KEY TO **CONTINUE**" and shows a quiet **5-slot code** of your last-five 'continue' keys (`Game.deathCode` / `recordDeathKey`, a rolling window; one key lands per respawn since the first press flips DEAD→PLAYING; **named keys — Space, arrows — record as `·`** and can't spell anything). Spell **CACHE** across five death screens and `summonCache()` sets `cacheFound`, plays `playMaterialize`, and calls `spawnCacheNpc()`. You can **also** meet her with no puzzle by walking to her **Cold Storage** landmark **{5,-4}** (a separate `cachehome` NPC). Clue lines (2-Bit's gossip topic + two Localhost citizens, `cacheClue1/2`) are **un-gated**, so guessing or finding her first never strands the thread.
- **The Hub apparition (`spawnCacheNpc`).** She is seated **3 cells above the respawn centre** (`cy − 3·g`; clamped to `cy + 3·g` on a very short canvas; relocated to a valid apple cell if that spot is occupied by worm/apple/mote/obstacle/glitch/NPC). She fades in (`alpha 0`, `appearing`, animated by `updateCacheFade`), is **never persisted** (`die()` strips id `cache`), and `refreshDynamicRoomContent` re-places her on Hub entry **only while the rolling death-code still reads `CACHE`** (she's tied to the code, not a permanent latch) and `cacheStage < 3`. Once your next death shifts the window off `CACHE` she's gone — re-spell it, or use Cold Storage. Read at no mass cost, like the townsfolk.
- **The staged Hub conversation (`talkToCache`, one transaction per bump; `dismissCache` fades her out after):**
  - **Stage 0, no Pause Menu →** `CACHE.brushOffNoPause` ('nowhere to FILE anything… come back with a Pause Menu'). **No progress**; repeats every visit until you own one.
  - **Stage 0, with Pause Menu →** `CACHE.grant` — she files the **Save Function** into your menu. Sets `cacheStage=1`, `saveFunction=true`, `startScreenUnlocked=true`.
  - **Stage 1 →** `CACHE.spareData` ('I keep loose bytes lying around'). Sets `cacheStage=2`, `spareDataUnlocked=true`, and seeds the first Hub pile immediately (`seedHubData()`).
  - **Stage 2 →** assembled **directions** (`intro` + `withMap`/`noMap` by `mapModule` + `location` 'Cold storage. Due NORTH of Localhost' + `outro`). Sets `cacheStage=3`; **she leaves the Hub for good**. Her sector marker then draws on the minimap **only if the Topology Map is installed** (`drawMinimap` gates on `mapModule && cacheStage>=3`).
  - **Stage ≥3 →** `CACHE.defensiveEcho` is effectively **unreachable dead code** — once `cacheStage>=3` she no longer spawns, so no `cache` NPC exists to bump.
- **Cold Storage home visit (`talkToCacheHome`, {5,-4}).** Branches on Save state: already have `saveFunction` → `home.haveSave` (calm browse); no save but have a Pause Menu → `home.install` (installs Save on the spot: `saveFunction=true`, `startScreenUnlocked=true`); no Pause Menu → `home.brushOff` (nothing changes). The haveSave/install branches also set `cacheFound` and bump `cacheStage` to 3. The RoomGenerator's `CACHE_HOME_SCENE` fallback lines are overridden by `talkToCacheHome`.
- **Spare Data.** Once `spareDataUnlocked`, `seedHubData()` drops **5–10 collectible Data motes** clustered ±2 cells around the Hub respawn (avoiding occupied/glitch cells), **re-seeded on respawn/load only** (`refreshDynamicRoomContent(true)`), not on an ordinary walk-in — so the pile can't be farmed.
- **Title cameo + typo gag (`maybeStartTitleCameo`, called in `start()`).** Gated on `anySave() && !hasCameoSeen()` (global `ouroboros-cameo-seen`, not per-slot): a one-time scripted walk-on over the file-select menu delivers `CACHE.titleCameo`, fades, pops back for the `CACHE.titleTypoGag` misspelled-title joke, then fades out and marks the cameo seen. *(She LAMPSHADES the '0r0b0r0u5' title without fixing it — the correction/payoff stays at Beat 20.)*
- Note: once you own the Crumple Buffer you rarely see the DEAD screen (you bounce). The ARG stays open anyway: a bounce is a "little death" that opens a 2-second listen window (`_argListenMs`) in which the *next letter* of the code — or a fresh `C` — is recorded, and a code completed away from the Hub latches `cachePending` so she appears on your next visit. The cold walk-in keeps the questline reachable regardless. *(Latent: `startScreenUnlocked` is set-but-unread — the title actually renders on `anySave()`; the stage-≥3 `defensiveEcho` line is dead code. All sample lines are DRAFTS; `CACHE_HOME_SCENE` is still tagged PLACEHOLDER in-code.)*

### Gotcha: NPC bumps must be mass-neutral (the double-shrink)
A normal move is length-neutral (unshift +1, tail-pop −1). The NPC-collision handler used to fall through to a SECOND `snake.shrink()` for `bite`/`gate`/`denny` (the `citizen`/`signpost`/`shop`/`mapitem` branches `return` before it) — so bumping 2-Bit/Denny/Gate "ate" a segment on every chat. Fixed: those branches now just `return` (re-attaching 2-Bit still pushes his cell first, so he cleanly rejoins the tail). **Rule:** an NPC conversation never costs mass; only eating grows and only glitches/hits shrink.

### Save / Load — Cache's Save Function (IMPLEMENTED, localStorage)
Persistence ships. **localStorage**, not cookies (the Candy Box / A-Dark-Room approach — bigger, client-only, a simple key→string store): `SaveManager` (`src/systems/SaveManager.js`) is a defensively-wrapped `save/load/hasSave/clear` that degrades to "no save" if storage is unavailable.
- **What persists (`Game.serialize`):** DURABLE progress only — `unlocked` flags (which now carry `visitedRooms`, the route map's memory), `upgrades`, `biteTopicsHeard`, the `deathCode` (CACHE buffer), the Map-Pin annotations (`mapPins`), and the world's `brokenWalls` + `wallDamage` + any scripted door opened in play. The **ephemeral run** (score, length, position) is NOT saved — `Game.applySave` drops you back in the **Hub** as a fresh worm with all that progress, wiping cached rooms so they regenerate from the restored flags (and re-placing Cache in the Hub if `cacheFound`). Score/length reset on death anyway, so this keeps them coupled.
- **Cache grants it, diegetically — and it's STAGED.** At the Hub she grants the **Save Function** only once you have the **Pause Menu** (`unlocked.pauseMenu` — "somewhere to FILE things"): `CACHE.grant` sets `saveFunction=true`, `startScreenUnlocked=true`, and advances her to `cacheStage=1`. Without a Pause Menu she's too **buried** to help (`brushOffNoPause`, no progress; come back with one). You can instead take the grant at her **Cold Storage** home ({5,-4}, `home.install`, same flags). Grants are idempotent on `saveFunction`, so a save-load can't double-grant. *(Full staged questline — spare-data gift at stage 1, directions + departure at stage 2 — is documented under "Cache — the archivist…" above.)*
- **UI:** from the **PAUSE menu**, `S` saves and `L` loads (window listener gated on `PAUSED && saveFunction`, so they don't collide with 'down' movement in play); the Renderer shows `[S] SAVE  [L] LOAD` and a `SAVED/LOADED/NO SAVE` toast. **Boot now shows a 3-file select menu** (New Game / Load / DEL-to-erase) — the earlier Candy-Box auto-load has been removed; you pick a slot (`start()` → `startMenuHandleKey` → `newGame`/`loadSlot`), and Cache's one-time title cameo plays over it.
- **Hydratia** (the shy caretaker daemon) remains the *separate* in-fiction reason unlocks survive a single death (already true in code). Cache is cross-session save/load; Hydratia is within-session death-persistence.
- **Verification-hardened:** loading is blocked during the Gate Thread-Suspension cutscene (S/L gated on `PAUSED && !isSuspended`), and `applySave` clears `isSuspended`/`onUnpauseCallback` (a load out of the cutscene used to leave the black overlay stuck). If Denny *dropped* his map but you never grabbed it, a load clears `dennyMapDropped` so he can drop it again — no map soft-lock. *(The other half of this note — "the carried map survives a load, `carriedModule` is serialized" — is gone with the Module Slot: pickup is install now, so there is no carried state to save. An old file that carried an uninstalled map lands in the same re-drop rescue.)*
- **DONE (was a follow-up):** the New Game / erase-save UI now ships — the boot **3-slot file-select** menu (`SaveManager` per-slot `save/load/clear`, DEL to erase), with Cache's cameo lampshading the title over it.

### The Act I Build-Out (IMPLEMENTED, v1) — as-built notes & deliberate divergences
One pass implemented the finite Wilds, Motion Carried, HUSH, Nibble, Heur's Purge, and the whole Ascent finale (tests in `tests/Act1.test.js`). All new dialogue is DRAFT for the owner's punch-up. The as-built decisions worth remembering:
- **The coil & bounds (`WorldManager.bounds`, `isCoilWall`).** Interior `x 0..11, y -5..5` per the approved Topology Scan map; any wall facing outside is coil — `getWeakPoint` returns null before hashing, so the ring can never grow a door. Rendered as deep-red segmented blocks creeping slowly (`Renderer.drawCoilWall`; static under reduce-motion); **the Hub is exempt** from the coil presentation (the Architect's own quarantine masks it — and the tutorial box stays clean). Approach ducks the whole master bus (`Audio.setDuck`, a gain between master and limiter) with a deaf-legible twin: the room dims from the coil side + a ≥16px `SIGNAL [####----]` readout (`drawCoilNear`). One-time Architect log (`coilFirst`) files the outer wall under GEOLOGY — the long fuse stays unexplained.
- **Door visibility (REWORKED after playtest).** Ordinary weak points are ALWAYS visible — the game is fully navigable with no tool. Only the registered **Scanner doors** (`WorldManager.scannerDoors`) render as solid wall until swept / ram-damaged / broken: the **finale door** out of Cold Storage ('5,-5-5,-4'), the **Booth pocket** ('9,4-10,4', '10,4-10,5'), and the **ROM Vault**'s one door ('1,-5-1,-4'). Cadenza, Cache, and Nibble all have guaranteed regular-door corridors (visible), plus whatever the ~55% hash doors organically offer — non-linear by construction. **Cache's corridor doglegs up the x=4 column** ({5,0}→{4,0}→{4,-4}→{5,-4}) precisely so no Ascent fight ever blocks the road to the archivist.
- **The connectivity pass (`WorldManager._ensureConnectivity`).** The per-wall hash seals ~45% of boundaries, which deterministically stranded 27 interior rooms (including a registered lore room) in EVERY playthrough. The constructor now flood-fills the interior and stitches each stranded pocket in with one hidden guaranteed door per pass (never through the Hub's sealed sides, `forcedSolid`, or ROM doors) — "the world is always traversable" is now true by construction, and a test flood-fills to prove it.
- **The Booth pocket** is hash-proof: `forcedSolid` seals {10,5}'s W/E walls and {10,4}'s N/E; `forcedWeak` guarantees {9,4}→{10,4}→{10,5}. The only road to the vault runs through HUSH's post.
- **Motion Carried (`updateWorldMotion`) — RETIMED after playtest:** fires on the **SECOND Gate run-in** (clearing the Override at {5,-3}; the Port 0 reboot is the fallback if the rematch was routed around), with the Architect's committee-memo telegraph ("Motion carried. Unanimous. I am the only member. I abstained."). Glitch patterns are deterministic per room+index (`_glitchMotionFor`), **1 cell every OTHER move-tick** (menace, not a race), bounce on any block, exempt in {5,-5}; **villagers WIGGLE in place** — radius 1 of home, an occasional single-cell home-biased shuffle (every 4th tick, 25%) instead of roaming; one obstacle "lists" every 8th tick, never into a doorway lane (`_inDoorLane`) and never beside the head.
- **HUSH** clamps 2 segments + 2 Data per overlap (coupled), stuns 2 ticks between clamps, never kills (length-1 worms are unclampable), and never steps onto your head (you step onto IT, or it clamps your body). Dormancy keys off `unlocked.musicLayer >= 1` — a state flag, identical for muted/Deaf play. Labels (`HUSH_LABELS`) are the deaf-legible status: ON DUTY/"too loud. TOO LOUD." vs STANDING BY/"...a song. it kept one."
- **Nibble ({11,-4}) — a REAL SHOP now (like 2-Bit's).** `ShopManager` is vendor-aware (`vendors.bite` / `vendors.nibble`, dynamic rows built into `#shop-items`, a warm amber `.nibble` skin). Her lineup (all `spendData`-priced — the cost comes off your body): **Glitch Shunt** (20, `corruptHandler` — your head PUSHES corruption one cell along your heading instead of biting; only bites when the push is blocked); **Salvage Claws** (25, `salvage` — half [capped] of the mass corruption sheds off you drops as re-collectible red Data motes, `dropSalvage`); **Scale Mods** (30, `glitchWard` — the cursed plating eats the FIRST Glitch bite per room for free, `_wardUsedThisRoom`). Buying the Shunt fires her Heur-warning on the way out. The Corruption second-currency stays future.
- **Heur's Decontamination — IN-ROOM BREAKOUT in a DEDICATED BAY (reworked twice per playtest).** NOT a modal minigame, and NOT a random-sector ambush — you play as your **normal snake in a fixed, sealed Bay room** the story funnels you through: **{5,-1}, the first sector up the north spine** (`GameEngine.heurBay`). `_heurInterceptHere` fires ONLY there, while flagged (`corruptHandler && !purgeComplete`). Nibble's buy patter and Cache both direct you; the finale is gated on `purgeComplete` (the checkpoint door won't open contaminated — `CACHE_CHECKPOINT.needPurge`), so the Bay is unavoidable. On entry the room seals and sweeps itself clean; Heur's **scan-ping** (`_heurTick` every move-tick, even a wall-bonk tick) ricochets off **every wall (CONTAINED)**, its **signature-database bricks**, and **YOUR BODY** (a safe deflector; the **head** is the read-head — a read docks `min(2, len−floor)` segments + Data, coupled, floors at length 1, non-lethal). **NO fail/restart** (playtest fix): the ping can't leave, there are no passes/clearances/reseal — you simply keep going, or **RETREAT the way you came** (crossBorder lets the entry/`goal` door through, the fight ends with no penalty; re-entering restarts fresh). Break the whole database (**Heur's own signature unbreakable until last**) to WIN: `openScriptedDoor` opens the **FAR DOOR** (the way you were heading, e.g. north to the rematches), `purgeComplete`. Orientation-agnostic, tick-quantized, reduce-motion-safe; the read-head warning is a steady outline. Architect's `purgeAudit` implies-never-confirms the dispatch.
- **The fight ladder (REWORKED after playtest):** initial run-ins (Denny {1,0}, Gate {3,0}) → ONE rematch each (the Fall-Through {5,-2}, the Override {5,-3}) → the Port 0 finale. The Beat-7 "Quarantine Interchange" gate2 fight was CUT — {5,-1} is a normal room. **Two guaranteed routes to Cache** so the fights never block the save point yet the intended sequence still happens: (a) the **fight gauntlet straight up x=5** (Localhost → {5,-2} Denny → {5,-3} Gate → {5,-4} Cache), every rung carved guaranteed+visible so the rematches are always climbable on the direct line; (b) the **x=4 bypass** dogleg that reaches Cache skipping every fight room (the "just let me save" side door). **The scuffle valve** (`npcGateScuffle`, rematch/finale Gates): bumping a hostile Gate docks 3 segments + 3 Data, knocks him back 3 cells (never onto furniture/corruption), stuns him 3 ticks — a deliberate, priced exception to the "NPC bumps are mass-neutral" law: these are fights, not chats. *(NO LONGER REACHABLE since both fights were rebuilt: in the Override he rides a block of his own ring, so the ring's wall hit resolves before any bump; at Port 0 reaching him is the win and routes to the paradox instead. `npcGateScuffle` is still in `encounters.js`, unused in play.)*
- **The Fall-Through ({5,-2})**: `updateDenny2` stamps the head's previous cell one tick late (`_trailPrev`), TTL 12, decaying — only doubling back kills; the current cell is safe by construction. Stamps are obstacle-lethal, block movers/goalies, are honoured by the Pivot's safety validation, and clear on room exit/death. Bumping Denny flusters the emitter 4 ticks.
- **The Override ({5,-3}) — modes diverge from the free-form list:** a fixed cycle, one override at a time: SEAL (5 ticks — the north weak point bonks, non-lethal) → VELOCITY CAP (5 ticks — `changeGear` clamps to gear 1, so no breach speed) → a scripted safe 180 (the Pivot verb reused — "HEADING INVERTED BY POLICY", can never self-kill) + RECALIBRATING (3 ticks — the window: north open, gears free). Citations are ≥16px in-room banners (`state.citation`), never terminal logs (a printing log would hang the fight).
- **The Checkpoint ({5,-4}) — REWORKED into the Act II Scanner door:** `talkToCacheHome` gets an armed branch (demand → or install-then-demand; brush-off only lacking a Pause Menu). A committed save in her room (`saveGame()` hook) sets `checkpointOpen`, retires her Hub questline, and **lifts the write-protection** (`unsealRomDoor`) — she does NOT open the door ("ROM doesn't do doors"). The seam stays a **hidden Scanner door**: sweep the north wall to light it, then breach it yourself at gear 3 (her lines point at 2-Bit's Topology Scanner; a centre blind-ram also works — the span is deterministic-**centred**). First breach sets `finaleDoorFound`. **One-way:** crossing into {5,-5} re-seals it behind you (pre-finale only). **Checkpoint respawn**: `die()` with `checkpointOpen` respawns you at {5,-4}; the door auto-re-opens ONLY once `finaleDoorFound` (finale retries walk right back in; a score-0 respawn is never asked to re-ram) — same re-derivation on load. **The seam's geometry is owned by `WorldManager.scriptedDoors` (immutable), NOT `romSealed`** — so lifting write-protection can't teleport or delete the door (the review caught that `romSealed`-derived geometry jumped to a hash offset on unseal, a finale soft-lock); `romSealed` now gates only ram-ability.
- **Port 0 ({5,-5})**: `updateGateFinal` audits Gate's four neighbours each tick — body/furniture/stamps block, corruption is refused. Down to ONE clean escape with corruption adjacent → Denny (present, un-acted) stamps it: his single genuine deny. Zero clean + corruption adjacent → the paradox: Gate steps in, is terminated (`playDeath` — the reserved true-termination cue), and the reboot chain fires: `finaleDone`, `era16` (the Renderer's PAL16 — indigo void, warmed hues, deeper glow — a hard cut mid-frame, no fanfare), `musicLayer 2` (Cadenza's second channel — the bassline has an owner), the south door re-opens, Denny becomes the vigil-keeper. The **PORT 0 aperture** in the top coil is a named, sealed port (bonk, never death; "deep sectors still compiling" post-finale). Scripted spine rooms regenerate fresh on entry until resolved (`_maybeRegenerateScriptedRoom`) — clean retries. Hardening from the review pass: the finale's corrupted cell is **indestructible while the fight is live** (a bite or blocked shove is a bonk — the funnel's one lever can't be eaten by accident); the one-way reseal is gated on `!finaleDone` (post-finale visits to Denny's vigil can't trap you); drift never moves the finale glitch; and the **'M' dev key is audition-only** — it cycles the audible layer without writing `unlocked.musicLayer`, which now gates real content (HUSH's dormancy, saves).
- **Discovery layers**: growth caches (`datacache`, +4/+4 one-bite) at {7,-3}/{9,1}/{3,5}/{11,-1} + the Booth + the Vault; lore fragments (`lorefrag`) at {4,-3}/{8,5}/{11,2}/{1,-2}; wandering clue-givers at {6,2}/{2,-3}/{10,-3}/{7,5} (they wiggle post-Motion-Carried). **The ROM Vault {1,-5} is BUILT**: one hidden Scanner door from the south, force-sealed sides, the vault manifest + a mass cache inside; the Corrupted Save File (Trading Step 1) moves in when that chain is built. NOTE: rooms aren't serialized into save files, so caches re-seed across sessions — accepted for v1.
- **The NPC handshake chirp (`Audio.playBump`)**: every conversational NPC bump plays a soft two-tone triangle blip — two processes hailing each other on contact (diegetic cause: a handshake). Contacts with their own dedicated sound (HUSH's clamp, Gate scuffles, pickups) skip it (`Game._silentBumps`).
- **The Kernel releases its tail (the Act II trigger):** the Port 0 paradox now ends with a PERIMETER EVENT — the coil's tension zeroes at the aperture and the Ouroboros lets go. Post-finale the Renderer draws PORT 0 as a TRUE GAP flanked by two blunt tail-ends ("PORT 0 — OPEN"); crossing still soft-blocks on the "deep sectors compiling" line until Act II exists.

### Wilds-found UI / Pause utilities (IMPLEMENTED) & thick walls
- **Found modules (`WILDS_MODULES` / `npcUiModule`, suppressed by `unlocked.modulesFound`):** diagnostic tools scattered in the Wilds, each a `uimodule` pickup. They render as a **cyan diagnostic CHIP** (contact pins + a per-tool glyph — a tachometer dial / address dots / a map pin / a zigzag strut for Crumple II) with NO eyes, so they read as hardware, not an NPC (playtest fix). **Redline** {2,2} — greys out the gears your mass can't license on the ribbon gauge. *(This room used to hold the Gear Meter itself; the gauge is now fitted by 2-Bit with the gearbox and lives in the top ribbon — `Game.refreshGearDisplay` — so a lethal readout is never optional.)* **Sector Readout** {8,2} — the current room's network address on the HUD. **Map Pins** {3,-3} — the Pause-Menu annotation tool: **[M]** while paused cycles the current room's pin through {none, shape0…shapeN-1} (`cycleMapPin`, `this.mapPins` persisted, drawn on the minimap — needs Denny's Topology Map to show). **Extra pin shapes** {2,-4}/{7,4} raise `pinShapes` (diamond → cross → triangle → ring). All persist via `serialize`/`applySave` (mapPins) + `unlocked` (flags/modulesFound). *(Owner-invited: further ideas — a corruption meter, a bestiary, a length/coil-proximity readout — left as future modules.)*
- **Walls that actually block (REWORKED — the render-only version was insufficient):** the playable interior now EXCLUDES the outer 1-cell **wall ring** once borders exist (cells `[1, cols-2] x [1, rows-2]`). `GameEngine.ringLeft/ringRight/ringTop/ringBottom` are the boundary; `_ringGuard` (called from `_moveTick`) stops the worm one cell out of a solid wall, lets it step INTO a doorway cell (then the unchanged off-canvas `crossBorder` finishes the crossing next tick), and non-lethally bonks during a Heur seal (except the retreat door). **Spawns are interior-only** (`RoomGenerator.spawnValidApple` + the Glitch-Minefield glitches clamp to `[1,cols-2]`) — nothing spawns "inside the wall" anymore. All edge helpers (wall-scrape, Scanner adjacency, Pivot, the Motion-Carried movers via `_moverBlocked`) moved to the ring boundary; `Renderer.WALL = 14` (a bolder band; `_cellRect` no longer clamps — the interior model keeps entities off the wall by construction). The off-canvas transition model is untouched (a door is a 2-step doorway walk: step into the ring cell, then cross), so room-crossing, wall-smash, and sub-smash all still work. **Review fix (2 HIGH):** `_ringGuard` for a solid wall now DELEGATES to `crossBorder` (with off-canvas coords) instead of dying directly — so every boundary outcome lives in one place and the non-lethal special cases (the 2-Bit tug-back, Port 0's sealed aperture bonk) aren't bypassed. Plus a LOW: an apple respawn can't seed a Glitch during a Heur fight (`!this.heur` guard), keeping the bay swept clean.
- **Review-found fixes (all confirmed by the adversarial pass, all fixed + regression-tested):** (1) the Heur ping now advances on EVERY move-tick — the tick body was extracted into `_moveTick()` so its early exits (wall-bonk, apple-eat, etc.) no longer skip `_heurTick` (you can't park on a sealed wall to neutralize the ball); (2) Heur never intercepts heading into the coil (the far door could never open there); (3) the Glitch Shunt can't SHOVE the finale's corrupted lever (the indestructible guard runs before the shove); (4) Salvage Claws now drop on a Crumple bounce too (`dropSalvage` runs post-fold, when the shed cells are vacated); (5) `_wardUsedThisRoom` resets on load; (6) the Map-Pins tool grant is additive (`pinShapes += 1`), so the count is order-independent; (7) the gear meter draws 3 pips (max gear is 3), no dead box.
- **Save/load**: all new flags ride `unlocked` wholesale; `applySave` resets the ROM seals to baseline and re-derives the checkpoint door from `checkpointOpen`/`finaleDoorFound` so a load can never strand you (or hand you an unearned open door).

### The Midpoint Pass (IMPLEMENTED) — this sprint's structural retimes
One pass retimed the Act I spine and un-blocked every first meeting. As-built:
- **Motion Carried RETIMED to the act midpoint** (supersedes both earlier triggers — the Beat-5 first fight in §6 and the second-Gate-run-in note above): it now fires on a new **`ascentArmed`** flag, set on reaching **Localhost with the Pause Menu**. The Denny/Gate rematch rooms **{5,-2}/{5,-3}** arm on the same flag, while Heur, the Cache checkpoint, and Port 0 stay gated on `purgeComplete` — so **the spine is climbed twice**: once to meet everyone, once to fight them.
- **Cache's first meeting can never be blocked** — she teaches Save *before* any contamination refusal, so the purge gate can no longer strand a player who has never saved.
- **Cadenza first-contact** now plays a real scene — `CADENZA_SCENE`, gated on a **`cadenzaMet`** flag — instead of the flat placeholder bump.
- **The gear meter is granted with driving** — 2-Bit fits the tach the moment he hooks on — and gear steps are **capped at one per move-tick** (no multi-gear jumps inside a single step).
- **The [DEV] button is gone**; the **P** hotkey remains until ship.
- **2-Bit's gossip is reordered Cache-first** (supersedes the Cadenza-first order in "2-Bit's Drop-Off" above), and with Localhost emptying out (the refugee economy, in progress) **2-Bit + the signpost** now carry the Cadenza/Nibble/Cache leads.

### The Compounding Economy, Hydratia, & the Presentation Pass (IMPLEMENTED)
The sprint that followed the Midpoint Pass. It answers the review's core diagnosis — *nothing compounds after minute three* — without touching **Data = Segments** or the full-wipe death rule. As-built:

**The shared invariant (read this first).** Every off-body reserve — Quantcy's vault, the Mine's ore buffer, Hydratia's shadow copy — lives in the durable `unlocked` set, so it survives death; but **it is never spendable in place**. The only way to *use* stored Data is to withdraw it as `dataMote`s and carry it home on your body, where it is mortal like everything else. So: *value* can persist, *usable wealth* is always your length. Vault, mine, and salvage motes are hard-pinned to **1 Data each regardless of Data Compression** — without that pin, a crumple → re-eat loop mints Data out of nothing (a confirmed +3/bounce perpetual-motion bug, `collectData` ~L1394).

- **The Refugee Economy (the moral engine).** **Localhost now starts EMPTY** (pop. 1 — the signpost says so); its people scattered into the Wilds when the Zones went up. Five refugees wait in fixed rooms ({4,2} {9,-2} {2,4} {10,3} {6,-3}); bumping one puts them **on your tail exactly like 2-Bit** — a real passenger segment with a face and a bindle, protected from every shrink by the **rider floor** (`riderCount`; `Snake.shrink` refuses to pop below `1 + riders` and *returns whether it popped*, so every damage path docks Data by REAL pops and can't desync at the floor). Deliver them at one of two **3×3 damaged buildings**: **THE COMMONS** (freed — they repopulate the town and raise Quantcy's cap/rate) or **THE DATA MINE** (put to work — passive income, the dark tally). `refugeesFreed` / `refugeesMined` are durable and feed the Act II ending. Dying mid-carry loses the passenger but **never the person**: their origin room's cache is invalidated so they respawn home, shaken and carryable again.
- **Quantcy's Trust {7,-2} — active compounding.** A bank deliberately sited **out in the Wilds**: the vault is safe, the walk isn't. Deposits run the normal purchase path, so banking Data **physically shrinks you** (and drops your gear cap with it). Principal compounds **+3%/sector crossed** (+0.5pp per freed refugee), halting at yield == principal so a full vault forces a **withdrawal run**; cap 100 (+50/freed). Withdrawing converts the vault to motes **in his room** — the carry home is the risk.
- **The Data Mines — passive drip.** `mineStockpile += 0.01 × miners` per move-tick (so idling in a menu earns nothing), capped at 20 — **Deep Vein** (≥2 miners) doubles the cap, **Refinery** (≥5) runs 50% hotter. Output collects as motes by the minegate. Miner count gates stock: **Data Compression II** (+3/apple, 60 Data) appears in 2-Bit's shop at ≥3 miners — the act's second income multiplier, and the one the dark path buys.
- **Hydratia — the shy persistence daemon** (the renamed refreshd; see her bible entry). **Caught outside the game loop**: she is glimpsed at the edge of *every* boot screen — the bare cold open included — and a **quick reload** (≤10s) catches her mid-round so she starts closer; four in a row and she holds still. **And she is properly shy now (owner, 2026-08-04): below stage 4 she peeks for ~1s (`HYDRATIA_PEEK_MS`), then visibly dashes back off the edge she came from (`HYDRATIA_DASH_MS`; a hard cut under reduce-motion), leaving only the dashed trace lane — the motionless "something went that way" that makes a player try reloading. At stage 4 she holds still until a non-catch key spooks her into the same visible dash.** The hide timer is the game: a slow, deliberate boot lets her re-hide (stage 4 persists, so no chance is ever lost). Caught, she relocates to Localhost and sells **one rolling Shadow Copy in tiers** — I Auto-Commit (safe zones, 20) → II Last Breath (the instant before a death wipes the run, 25) → III Frequent Commit (every sector, 30), each requiring the last. **The Cache/Hydratia mesh:** Cache = *identity* (manual, named, three FILEs); Hydratia = *continuity* (automatic, one rolling copy, a separate per-slot `-auto` buffer she never clobbers Cache's files with, offered at boot as an opt-in **[R] Warm Restore** when hers is newer). Her autosave writes `serialize()`, which structurally cannot contain score — **she can save your progress, never your carried Data.**
- **The death receipt.** The DEAD overlay gained a second voice: the Architect keeps gloating in the terminal, while a receipt reassures (what persisted) and **coaches** (a hint keyed to the cause — self / border / obstacle / glitch — escalating to a blunter tier once that cause has killed you three times, off `NarrativeManager.deathByCause`). **Her name only appears once she's been caught**; before that it's an unattributed `SYSTEM:` line that quietly plants that *someone* is doing the retaining.
- **Scanner value (the 4-door key became a verb).** Two new hidden pockets — **{0,5}** (pin shape) and **{8,-5}** (the smuggler's hoard + the note that teaches the habit) — plus a real upgrade in the **ROM Vault** (Crumple Buffer II). Both new pockets are `forcedWeak`, **not** `scriptedDoors`, so their doors are hash-*positioned*: a blind ram at the wrong cell hits solid wall and kills you. **Sweep first, then breach.** And the sweep now works on **every** wall: `classifyRoomBeyond` returns a category-only echo of the next room (`[MOD] [DATA] [LOG] [LIFE] [???]`) computed without generating it — so the Scanner is an exploration tool in all ~130 rooms.
- **Presentation (playtest-directed).** The **gear gauge moved off the canvas into the top ribbon**, beside your Data (HUD stats live together; 2-Bit names it when he fits it), and **Redline** now *greys out* gears your mass can't license rather than printing a number. **Boss status moved to the bottom ribbon** (Gate's citations, Heur's signature count) — the play space stays clean during encounters. **The environment's glow now rides your live gear**: gear 0 is a dull, dormant world, gear 3 full bloom (it used to latch on permanently at first max speed). The Pause Menu gained a **Zelda-style inventory** — UPGRADES and MODULES by display name — replacing the "RETAINED" stats framing (game convention: you *list* what you own; nobody calls it "kept"). Apples now **wander**: outside the Hub an eaten apple has a 20% chance of respawning in another sector instead of this one (exploration pressure; the room re-arms on re-entry).
- **Sprite grammar (now a stated law — see §5.5).** One grid cell per entity; **characters get eyes, hardware and architecture never do**; state is coded by shape + position, never colour alone; motion is telegraphed by a notch. Hydratia is a watery droplet **pixel-identical on the boot screen and at her stall** (catching her *there* is finding her *here*); Quantcy wears a vault door; the intake stations are damaged **buildings**, not people.
- **Encounter reworks (supersede the versions above).** **Denny's Fall-Through v3:** he chases on his OWN clock at 40ms/cell — deliberately between gear 2 (50) and gear 3 (30), so **only top speed outruns him** — his DENIED stamps now follow your **tail** and persist until you leave the room (Tron rules: your own path is the maze), and a catch **throws you back toward the door you entered by**, voiding nearby stamps so the throw can never be a forced death. **Gate's Override v2:** the forced-180 was **CUT** (it undid the player's own approach and made the fight read as unwinnable); the cycle became SEAL (5) → CAP (5) → **RECALIBRATING (8 — the breach window)**. ⚠️ *v2 is **superseded** — see "Gate's two fights, rebuilt" below. The timer cycle is gone entirely.*

### Gate's two fights, rebuilt (IMPLEMENTED) — the rotating aperture & the squeeze
**Owner-directed, and it supersedes every earlier version of both fights.** The diagnosis: v2 of the Override was a **timer**. You waited for a banner to say `SEAL DOWN`, then rammed. Waiting is not a Snake verb — the body did nothing, so the fight tested patience rather than driving. Port 0 had the same shape from the other side: a scripted funnel that resolved itself once you stood in the right place.

**Both are now spatial, and both are solved with the body.**

**THE OVERRIDE {5,-3} (v3) — the rotating aperture.** Gate spawns a closed loop of his own firewall-blue blocks that wraps the **interior perimeter** of the room, with a single **gap a little wider than a door** (`GATE3_APERTURE = 7` cells; a door is 5). The whole loop **rotates around the perimeter** at `GATE3_TURN_TICKS = 2` move-ticks per cell of travel. Touching the loop costs exactly what touching a wall costs — no new punishment vocabulary to learn.

So the fight is: *you need gear 3 to breach his north wall, gear 3 needs a run-up, and the only safe run-up is through a hole that is moving.* You must read the loop's rotation, commit to a line early, and arrive at the wall at full speed **with the gap in front of you** — a timing problem solved by route and throttle, which is what the whole game is made of. It also finally makes his mass-vs-speed rule *feel* like an antagonist instead of a status effect.

*Why a loop and not Glitches:* an earlier draft had you herding Glitches into him. Motion Carried makes Glitches **drift**, so the moment the world starts moving they stop being placeable furniture — the trick would have worked before the midpoint and silently broken after it. Gate spawning his own hazard is both stable and better characterisation: he is a firewall; enclosing a space is *literally his job*.

**THE FLEE — and what actually starts the world.** Beating him does not end the scene. His ring collapses, he delivers his line, and he **runs the length of the room and goes out through the side wall** — and it is that **impact**, not your breach, that fires **Motion Carried**. The screen shakes, a `SYSTEM:` line reports the sector-wide knock, and from that moment the world drifts.

This is the causality fix, and it matters more than it looks. Previously the world woke because a flag flipped when you crossed a threshold — a technicality the player could not see. Now the player **watches something shake the world loose.** The largest change in the act has a visible physical cause, and the character who spent two fights insisting nothing may move is the one who breaks it.

*Implementation guard:* three routes now reach the flip (the impact, leaving {5,-3} after he's beaten, and the Port 0 paradox as a last resort) and **all three funnel through one `fireMotionCarried()`**, because the first draft let a player who walked out mid-flee skip it entirely and never wake the world at all.

**PORT 0 {5,-5} (v2) — the squeeze.** Gate spawns walls with a hole or two in them that **advance from the far side toward the door you came in by** (`FINALE_WALL_TICKS = 6` per row, a new one every `FINALE_SPAWN_TICKS = 22`). Behind you, **Denny sweeps** back and forth across the rear (`FINALE_DENNY_TICKS = 4`), laying DENIED stamps as he goes, so the room slowly fills from behind.

**Denny moves boustrophedon, not straight** — he crosses, steps up a row, reverses, and crosses back — per the owner's note that he "snakes." The owner also correctly flagged that the squeeze reads as *pressure*, not panic: at his pace you would have to stall a very long time before the room genuinely closed. That's the intent. The stamps are a **rising floor**, not a timer — they make loitering worse without ever making the fight a race, which keeps it inside the "no set-piece is lethal by construction" rule.

Reach Gate and he **panics backwards into one of Denny's own stamps.** Denny screams `BOSSSSSSSSSSSSS`, catches him, and holds him while he dies. The rulebook kills him — but it's *Denny's* rulebook, wielded by the one character who ever admired him. **The player never lands a blow.**

*Gotcha, from a bug I shipped and had to fix:* the first version of Denny's sweep could spin you into a stamp laid on the very same tick — a forced, unavoidable death. Stamps within range of the player are now voided on placement, and `_stampStun` covers the frame after. **Nothing Denny does may kill you.** He is not a hazard; he is scenery with feelings.

### Heur's Decontamination, rebuilt (IMPLEMENTED) — the ping that needs your signature
**Owner-directed, and it supersedes every earlier description of this fight — including the "5 passes → non-lethal reseal" version in the notes above, which was never as-built.** The owner's report was "it doesn't play like a modern Brick Breaker game at all," and measurement said it was worse than that: the fight was frequently **unwinnable**, and the one instruction the scene gave you was the losing move.

**What was actually wrong** (all measured headlessly, not eyeballed):
- **The ping was a deterministic diagonal billiard.** Its vector was only ever *negated*, so `(c+r)` parity was a permanent invariant and it lived in a finite state space. Parked player, 200,000 steps: **six of eight body-position × entry-direction combinations never finished.** Whether the fight was winnable depended on where your body happened to be, and nothing told you.
- **Obeying the dialogue was the stall.** Bodies shielded the bricks behind them, so laying yourself flat as "the shield" — the literal reading of *"Your body is the shield. Aim with it."* — guaranteed a permanent stall.
- **You could not aim.** Thirteen strike points along a flat body wall, **one outgoing vector, byte-identical.** There was no code path by which contact position could matter, so the line promised a mechanic that was never implemented.
- **The ball rode your gearbox.** 10 steps/sec in gear 0, **33 in gear 3**, from a single direction tap — a fast-forward button, not a difficulty choice. The same mistake the ambient world movers had.
- **The database was a comb, not a wall** — bricks every other cell, so a diagonal walker could never tunnel through it, and tunnelling is Breakout's central pleasure. *(STILL TRUE AS BUILT — the one item on this list the rebuild below did not change: `_heurBuildBricks` lays both depth lines every other cell, on the same columns. Making Heur the win condition replaced "tunnel through the database" as the goal; whether the database should also close up into a wall is open.)*
- The head-read penalty **floored out to a total no-op** after about five hits.

**As rebuilt:**

**The ping keeps its own clock** (`HEUR_PING_MS = 150`), like the ambient world and Denny's chase. Your gear is now an evasion tool inside the fight and nothing more — and that fixed clock is what makes a lethal head fair at any speed.

**It moves in step patterns, not pure diagonals.** `k = 0..3` gives 45° / 2:1 / 3:1 / 4:1, always **one cell per step** whatever the angle, so the reaction window is a constant number of milliseconds at every heading. The straight steps flip parity, which is what permanently breaks the orbit lock.

**You aim with your body, and now that is literally true.** `_heurClassify` was already finding the struck segment and discarding the index; it returns it, and `_heurSpin` maps it to the outgoing angle. **Catch the ping nearer the head and it comes off flatter.** Since the head is the lethal end, *the dangerous end is the powerful end* — and body length becomes the difficulty knob for free, with no `length >= N` check anywhere: a worm under four segments physically cannot produce anything but 45°.

**Heur is the win condition.** He is brick-*shaped* but amber against the database's cold blue, marked with `H` plus **seal pips that extinguish per hit**. Three seals ends it; ordinary signatures still break in one, so there is always visible progress. (He was already the deepest brick in all four orientations — the old name for that line was `frontDepth`, which read as the opposite and misled two passes of design work.)

**THE ARMING RULE — the reason you have to play.** The owner decided the goal wall stays **shut**: the ping is fully contained and can never be lost past you, so "don't miss" cannot be the tension. Instead, **a seal only breaks while the ping is still carrying your contact** (`HEUR_HOT` steps since it last touched your body). Standing back and letting it rattle wins nothing. This is the written fiction doing mechanical work — *"I scan. You block."* — his ping can only flag his own database once it is carrying your signature.

**The stakes are lethal, and that is a deliberate exception to a standing rule.** The read-head hit is a wall touch, and the database is **solid** — you cannot swim through it to the far door. Both route through `die('border')`, so the Crumple Buffer catches them. Retreat out the entry door is always open, so losing is possible but never mandatory. *(Owner: "Your head is a small target, so if the Ping hits it you were playing spectacularly poorly." And on the crumple worry: the ping has to cross the bay and come back, and you re-extrude a segment per move-tick, so you are most of the way back to full length before it returns.)*

**Two gotchas found by building it:**
- **Bricks may never spawn on the worm.** The intercept fires from `crossBorder`, so at that instant your head is at the far wall and your body trails back through exactly the rows the band wants. With solid bricks, materialising one around your body is an unavoidable death on the first move. Heur needed the same guard *and did not get it in the first pass* — a regression test caught him spawning inside a body segment, entombing the player around the objective. He now slides along the rear line to the nearest free cell.
- **Heur's own cell is never masked by your body**, unlike ordinary bricks. He is the scanner; he does not get to hide behind the thing he is scanning, and letting him would make the win condition silently unreachable while you stood on him.

**Orientation is pinned, not inferred.** The first Bay is always **vertical** (a wide, shallow database spanning the room's width); the Act II rematch will be **horizontal** (narrower, a longer tunnel to him). Inferring it from your heading meant approaching from the north built the fight backwards with the far door pointing home.

**The dialogue is now 100% unglossed French**, with the mechanics moved onto the English `SYSTEM:` channel — the bay's annunciator is a different speaker, exactly as `HUSH_INTERCEPT` carries HUSH's whole rule while HUSH never speaks. Better diegesis than an exterminator reciting your control scheme, and §2.6 is satisfied because its actual requirement is that no *load-bearing* signal is lost. `Heur : ` keeps the French space before the colon. Re-entry compresses the whole scene to one word: **"Encore."**

**Constants (playtest placeholders):** `HEUR_PING_MS 150` · `HEUR_SEALS 3` · `HEUR_HOT 16`. Known soft spot: some geometries still resolve with a parked player whose body happens to sit in the ball's path and keeps re-arming it. `HEUR_HOT` is the knob.

### The Text Hold (IMPLEMENTED) — text stops the worm too
**Owner-directed:** "we need a systemic way to keep players from hitting walls and dying after exiting a text box." Decision 5 (text stops the game) only ever froze the SIM — the worm resumed at full momentum, pointed wherever it had been pointed. If that was one cell from a wall at gear 3, no reaction time could save you; no speed-ramp fix can either, because the first resumed step is the lethal one.

**The rule:** when any text surface closes back into play — dialog, shop, pause, options, module install, or the terminal's release latch — **the worm holds: still facing, not moving, until your next steering input.** It's the same contract every spawn and respawn already teaches, so it costs zero tutorial. A tap along your facing axis is consumed as a pure *resume* (never an upshift — a silent speed change at the exact moment the hold exists to protect would be the old F15 bug in a hat). Facing is preserved, so reversal stays illegal and a disoriented post-text press can't 180 into your own neck.

**Systemic by construction:** implemented as a state-transition detector at the top of `update()` (frozen → unfrozen while PLAYING), not as per-dialog wiring — every current and future text source gets it automatically. Room TRANSITIONs and the death screen are deliberately not "text": crossings keep momentum, and the respawn wake-press machinery already owns DEAD. A steer buffered *during* a printing log still releases the hold on the first tick — that preserves the respawn contract (the wake-press direction buffers while the death log types) and deliberate pre-steering.

**While held, the world keeps its own clocks** — bosses turn, drift drifts, Heur's ping flies. Stillness is safe from walls, not from the world, which is consistent with the world-clock rule (speed is evasion; standing still has costs).

### Difficulty policy: buffer the rewards, not the hazards (IMPLEMENTED)
**Owner-directed:** make the game *a little* easier without making it a lot easier. The lever chosen — apples must spawn at least two cells from the wall — is worth generalising, because it is the cleanest statement of where this game's difficulty should and shouldn't come from.

**The principle: the best difficulty to remove is difficulty the player did not CHOOSE.** Every genuinely good hard moment here is opted into — committing to a gear-3 ram, threading Gate's rotating aperture, carrying a refugee across the Wilds instead of banking the run, spending down to 29 Data and losing the gearbox. The player decides, and can decide otherwise.

A wall-adjacent apple is none of those. Measured before the change: **20.9% of spawns landed in the ring-adjacent band and 1.2% in true corners** (two lethal walls, half the escape vectors). More than one apple in five silently converted the single most routine action in the game — feeding — into a turn that had to be executed within one cell of something that kills, which at gear 3 is 30ms. No warning, no decision, no way to play around it, because nobody changes their route on the chance that an apple *might* land badly.

So removing it costs **zero decision space**, which is exactly what "a little easier" should mean. Compare the levers deliberately NOT taken: softening Glitch damage, making sub-max wall hits survivable, or adding grace ticks on wall contact would each erase a *chosen* risk and hollow out the gear system, which is the game's central verb.

**The asymmetry that makes it a rule rather than a patch: buffer the things the player is DRAWN toward, never the things they avoid.** Glitches and listing furniture keep their wall-adjacent spawns on purpose — a hazard by a wall is avoidable, and avoiding it is a choice worth having. An apple by a wall is compulsory. That is the whole difference, and it is why the buffer applies to `spawnValidApple` and nothing else.

**As built:** `APPLE_WALL_BUFFER = 2` in RoomGenerator, tried as a preferred band that **relaxes one ring at a time** rather than failing — a crowded set-piece room or a small canvas must still be able to place an apple (better a wall-adjacent apple than none). Cost: 21% fewer spawn cells at 400×400, 9–12% at realistic canvas sizes; rooms carry 0–19 occupied cells of 324, so the pool is never close to starved.

### Playtest round 3 (IMPLEMENTED, owner-directed 2026-08-04) — the cabinet's furniture
The pass after the fixed logical canvas. Five items, four already folded into their home
sections above (the doorway-silent glide → §4 Wall Friction; install-on-pickup → *Modules*;
Hydratia's peek-and-dash → *the shy persistence daemon*; the Module Slot's retirement →
*Modules*). The two that live here:
- **The terminal could grow without bound** — a percentage height against an auto-sized
  grid row resolves to *content* height, so every Architect log line made the box taller
  until the board left the screen. Fixed with three defences on each ribbon (definite
  height / `min-height: 0` / `overflow: hidden`), a definite grid row, and a ~30-line
  scrollback trim in `NarrativeManager`. Full anatomy in ARCHITECTURE §6.
- **The quarantine walls now VISIBLY extrude** at the 10-Data unlock (`wallsDeployT`,
  ~900ms): the band slides in from beyond the edges — which is what "the system extrudes
  containment barriers" should look like — while the Architect's containment log freezes
  the sim, so the walls can never materialize under a moving worm. Weak points, hatches,
  and beacon cues wait until the band settles. One-time: loads and respawns skip straight
  to settled walls. Reduce-motion fades in place instead of travelling.

### Playtest round 4 (IMPLEMENTED, owner-directed 2026-08-09) — persistence & politeness
Five items. Two folded into their home sections above (the tempo-locked wub → §4
Corruption Wubs; the terminal box growing 100 → 140 → ARCHITECTURE §6, the §2.6 floor
forbids smaller type so the box grew to four lines). The three that live here:
- **Scene persistence is DURABLE-FLAG-gated, not cached-NPC-gated.** Death wipes the room
  cache, and two story anchors lived only in it: Gate's first-encounter memory (`npc.met`)
  — so dying after Localhost replayed his whole Thread Suspension at {3,0} — and 2-Bit's
  stall, which existed only as the NPC live-pushed at the drop-off. Both are now canonical
  in `RoomGenerator`: Gate spawns at {3,0} only until `unlocked.pauseMenu` (his scene's
  durable receipt), and Localhost regenerates the `shop` NPC whenever `biteDroppedOff`.
  **The rule this teaches: anything story-durable must be derivable from `unlocked`, never
  from what happens to be cached in a room.**
- **The intake buildings are ONE object each** (`_intakeRead`): a 3×3 building's nine
  cells share one read per contact episode — re-armed only once the head actually leaves
  the structure — and the extra cells swallow the handshake chirp too. A delivery always
  goes through regardless: the latch guards words, not verbs.
- **Hydratia's Shadow Copy actually writes now.** Two holes: `autoCommit()` refused to
  write without Cache's `saveFunction` (her tiers sell fine without ever meeting Cache —
  every purchase was a paid no-op), and every tier's trigger is an *event* (reach a safe
  zone / die / cross a sector), so a buyer who refreshed before the next trigger had a
  backup that had never once run. Now her buffer is her own machinery (no `saveFunction`
  gate), and **buying a tier writes the first copy on the spot** (`onHydratiaTier` →
  `autoCommit`). The boot menu's `[R]` Warm Restore already handled auto-only slots.

### The review pass (IMPLEMENTED, 2026-10-07) — what a cold read found
Not a playtest round: a full read of the codebase against this document, every finding
reproduced before it was touched. Each one below had a green suite on top of it, and the
reason is the same every time — **the test set a field by hand that a player can only
reach through a path the test skipped.** The new tests go through the real key event,
the real move-tick, or the real 50×28 board.

**The Text Hold never held.** It released on `InputHandler.updateDirection()` returning
true — which it does on *every* tick once you have steered, because `nextDirection` is
not a one-shot buffer; it keeps mirroring your last heading. So the hold engaged and let
go inside one move-tick, and in real play the worm resumed at full momentum after every
text box, exactly as before the feature existed (its tests zeroed `nextDirection` by
hand). It now releases on a **fresh** turn — one that differs from the heading you are
already on — which still honours a steer buffered during a printing log and the respawn
wake-press. A successful **Pivot** releases it too: SHIFT is a steering input. And the
detector is a once-a-frame poll, so a one-line dialog dismissed before the next frame was
invisible to it; `DialogManager.shown` counts every box, so that one holds as well.
*This is the change you will feel first: after any dialog, shop, pause, options screen or
Architect log, the worm now actually waits for you.* Two consequences worth a playtest:
bosses that step on the move-tick keep stepping while you hold (HUSH closes at tick rate;
Gate's ring turns), and you resume in whatever gear you held.

**The throw could kill (Denny's Fall-Through).** The catch re-pointed your heading at the
door you entered by — which is *behind* you whenever you are making progress. Caught
driving for the exit, that was a 180 into your own neck and `die('self')` on the next
tick. Three rules now make "never a death" true by construction:
1. **He crumples you before he throws you** — the body folds under the head (the bounce's
   fold with nothing shed; no Data changes hands) and re-extrudes as you go.
2. **He will not throw you *into* something** — if the cell the throw would land you in is
   wall, furniture, a stamp or corruption, you keep your heading and lose only momentum.
3. **A worm that is holding is not turned or moved.** The head has no face, so a heading
   changed while you stood still is a state you cannot see.

**Port 0: nothing is lethal on the tick it appears.**
- *A new wall is an outline first.* Walls are born on Gate's own row and were solid at
  once — and every third one is born on a march tick, so it first appeared a row further
  south with no warning frame. For its first `FINALE_WALL_TICKS` a wall is now a hollow,
  dashed outline that blocks nothing (`_finaleWallCells(true)`, drawn by the Renderer —
  shape, not colour). The march period is that same constant, so a wall has always left
  his row by the time it sets.
- *Reaching Gate is never a wall hit.* His cell was part of the wall on his row, and the
  move-tick resolves walls before bumps — so the **win** was a wall death on about one
  tick in eleven. His cell is now never wall, whatever the tuning.
- *Denny only hardens floor that is behind you.* "The room fills from behind" was the
  design; the code stamped every cell wherever you were, and his second row runs wall to
  wall — a worm still in the entry strip was sealed off from Gate after 288 ticks (8.6s at
  gear-3 cadence) with the door already re-sealed behind it. A soft-lock, and the hidden
  timer the slow sweep was meant not to be. He now stamps only cells strictly south of
  your head. The last stamp is therefore always laid while you stand in untouched floor
  that runs clear to Gate, and none is laid again until you are back in it — so the way
  you came is still open. The rising floor only ever closes the way *back*.
- *No stamp lands on a cell your head can enter this tick* (`_headCanEnter`, both Denny
  fights). Stamps are laid before you move, so one beside your head could be driven into
  before it had ever been drawn.

**Folded mass is still mass.** Three places asked the *physical* body a question about the
*logical* one — and the physical body is one block for the first tick after every bounce:
- `die()` decided whether you had anything to shed from it, so a second hit in that tick
  (a panic turn in a corner) was a full death that discarded a fold `bounce()` itself
  knows how to shed from.
- `hitGlitch` read a worm with twenty segments folded under it as "drained to nothing"
  and killed it outright; the bite now comes out of the fold.
- `bounce()` only recoiled off obstacles and stamps. Off Gate's ring, a Port 0 wall or a
  Heur brick it left the head *inside* the block and kept the unpaid head segment: one
  segment of mass with no Data behind it per bounce, the mirror of the phantom-Data mint
  it had already fixed. Post-move hits now pass `steppedOn` to `die()`.

**The death screen takes a beat, and a held key is one press.** Nothing checked
`e.repeat`, so a direction held into the wall you died on woke the death screen ~30ms
later (and logged a `·` in the CACHE code), a held Space walked a whole dialog, a held ESC
strobed the pause menu — and a **held DEL on the file menu armed and confirmed the erase
by itself.** Now: every key that *toggles or confirms* ignores auto-repeat (things that
should repeat — volume, steering, gear taps — still do); the death screen also ignores
bare modifiers and anything in its first `DEATH_GRACE_MS` (500ms, the length of the
termination drone), and the PRESS ANY KEY prompt only draws once a key would be honoured.

**Durable things derive from `unlocked` (the round-4 rule, three more cases).**
- *The route map.* It drew "visited" from the room cache, which death and load both wipe —
  so every death blanked the panel and hid your Map Pins until you had walked back to each
  one. `unlocked.visitedRooms` is the record now; a file written before it existed is
  seeded from the walls it opened.
- *Denny's memory.* `npc.met` lived on the cached sprite, so he re-introduced himself from
  the top after every death (Gate's round-4 bug again). First-meet is `dennyMet`. The map
  drop is decoupled from the greeting on purpose: the unclaimed-map rescue used to work
  only *because* he forgot you.
- *Scripted doors.* `openScriptedDoor` re-centred every wall it touched and was never
  saved, so beating Heur moved the Bay's north door six cells sideways and a reload moved
  it back. A wall that already has a door now keeps it; a door conjured on a hash-solid
  wall is world state (saved, loaded, wiped by New Game) — which is what the mobile-Bay
  rematch will need.

**Small ones.** The Encore's soft wall is the wall ring, not the canvas edge (ESC could
hand you back to PLAYING inside the wall band). The dialog's "Press SPACE" prompt is 16px
and stops blinking under Reduce Motion (the setting is mirrored onto the page as
`.reduce-motion`; the canvas had honoured it and the DOM had not). The Redline chip wears
the gauge glyph and Crumple II a strut, instead of both falling through to the map pin.
The M audition survives the next keypress.

**Left alone, on purpose (yours to call):** Quantcy's vault compounds on every crossing,
including pacing one doorway (24 trips doubles it); the mine drip, Gate's ring and Port
0's walls still ride the move-tick, so they run 3.3× faster at gear 3 than gear 0; a load
spawns you at the Hub even with the checkpoint committed; the pause menu paints over the
map it annotates; 2-Bit's `leaveComplaints` tug-back and `QUANTCY.idle` can no longer
play.

### Playtest round 5 (IMPLEMENTED, owner-directed 2026-10-08) — doors, Denny, and Hydratia
The ledger for this round is `BUGLOG.md` (BL-001…006); what follows is the reasoning that
outlives the bugs.

**A doorway has no sides you can die on.** The frame is one ring cell deep and five wide,
with solid wall — a jamb — at either end. Two rules now hold inside it
(`_steerClearOfJamb`, run every move-tick before the boundary check):
- *A turn made in the frame waits until you are out of it.* If you were heading through,
  you carry on through and the turn lands on the next cell; it is still buffered.
- *Sliding along the frame turns you into the room at its end*, instead of into the jamb.

Sideways movement **within** the opening is untouched, so nothing is taken away. A solid
wall is as lethal as ever: this is only the cells a door put you in.

**Too slow is a bounce; nearly fast enough is still a death.** A door hit at gear 0 or
below used to be a bonk — the head stopped in the frame and re-bonked every tick, with a
jamb on either side and a forward tap that upshifted straight into the lethal sub-max ram.
It is now a free `rebound()`: the Crumple fold with nothing shed, heading reversed, back in
the room on the next tick. **Gear 1–2 still destroys you** without a Crumple Buffer. That
is deliberate and is the owner's to overrule: it is the Hub's tutorial (the Architect's
*"it must reach MAXIMUM velocity"* leak fires on that death) and the reason the Buffer is
worth buying. Cache's ROM-sealed door, Heur's seal and Port 0's shut aperture are still
plain bonks — they are locked, not weak.

**Denny's map (three small rules).**
- *He does not walk onto it.* He dropped it into his own column and then tracked your row,
  so on the natural loop back he was standing on it — and a bump resolves to the first NPC
  on a cell, so driving onto the map played his whisper and installed nothing.
- *It lands where you can reach it* (`_mapDropCell`): floor, not the wall ring, not under
  furniture, and not under your own body if there is a choice.
- *He leaves when you do.* He is retired once the map is installed **and** 2-Bit has been
  dropped off, whichever comes second. When the second is the map, you are standing beside
  him — and he was deleted from the live room mid-conversation. He now stays until you
  cross out (`dennyRetired` is derived from the two flags, not remembered; `shiftScreen`
  leaves him out of the room it stores).

**A passenger's line needs the passenger.** 2-Bit named the map twice (when it dropped,
when it installed) whether or not he was on your tail. Both now check `hasBiteSegment`;
without him Denny says it himself and the install is a plain SYSTEM line. (The found-module
scripts already solve this their own way — `2-Bit: (in your memory)` — and are untouched.)

**Hydratia.**
- *Size.* Her droplet was 12px across on a near-black base and read as half of 2-Bit. It
  is 15px now, with the nub and eyes scaled to match the boot-screen silhouette.
- *Where the backup is.* The [R] Warm Restore was announced only by the bottom prompt, for
  the highlighted file. A file whose shadow copy is newer now says so on its own row; her
  stall intro says where it waits; all three tier descriptions carry the key.
- *Her voice.* Redrafted end to end (still DRAFT). The old lines reached for meaning —
  *"your length is your wealth AND your hazard"* — and she has no time for meaning; she
  has rounds. The death hints are also **one line, 60 glyphs or fewer**: the overlay draws
  them centred at 16px on a 1000px board, and 13 of the old 22 ran off both edges. A test
  holds the length.

### Playtest round 6 (IMPLEMENTED, owner-directed 2026-10-12) — two fights, and reasons to explore
The ledger for this round is `BUGLOG.md` (BL-007…016). Three bug fixes, two boss reworks
and three features; what follows is the reasoning that outlives them. **Where this section
disagrees with an earlier one, this one is current** — most visibly: Heur no longer waits
for Nibble, 2-Bit no longer stocks what he sells, and the route map is no longer on the
board.

**The Architect's route logs are per FILE.** `_guided` was a session `Set` that every load
cleared "so the one-shots can replay" — so `{3,0}` and Localhost both re-printed their log
(and re-froze the sim behind a Space-gated line) in every sitting. It is
`unlocked.guidedSectors` now, the round-4 rule again: what he has said to you is progress.
A file from before the change is seeded from where it has been.

**Heur waits for nobody.** His intercept keyed on owning Nibble's Glitch Shunt, which made
a black-market purchase the only way to start a fight the finale requires. It now fires
the first time anyone enters the Bay `{5,-1}`. Two lines of writing still describe the old
world and are **yours to revisit**: `NIBBLE.buy` warns that the Shunt is what flags you,
and Cache's `needPurge` refusal only fires for a Shunt carrier — a clean, un-purged player
who reaches her by the x=4 bypass gets the calm chat and no pointer north.

**Heur's fight, reworked.**
- *Blocks are 4×4 cells* (`HEUR_BLOCK`), in one band: three, Heur, three across the 50-cell
  bay, with a two-cell lane between each (`HEUR_GAP`). They were forty-six single cells for
  a ball that moves a cell at a time. Heur's own block is one of them, initial and seal
  pips sized off the block. A block is never laid on the worm or in the lane it is driving
  down — which mattered the moment the fight could start from the north door.
- *Sealed doors look sealed.* Every door but the way you came in wears a barred plate and
  the word. They always bonked; nothing said so.
- *The Deletion Protocol.* A scan that reaches the **far** wall was blocked by nothing, and
  Heur writes one more block onto the field. So the database you break is also the door
  you open for him. What keeps it lawful: a written block is a dashed outline for
  `HEUR_FORM_STEPS` of the ping's clock and will not set while the worm or the ping is
  inside it; it never lands within two cells of the worm, in the head's lane, within a lane
  of another block, or near the retreat door; and at most `HEUR_WRITE_MAX` exist. The rule
  is spoken once, in the terminal (which stops the fight so it can be read); after that the
  ribbon carries it for two seconds. A log per block would freeze every volley.

**Port 0's walls are solid in both directions.** This is the one fix in the round that
changes what the finale *is*. The walls only ever tested the head stepping onto them. A
wall stepping onto the head was nothing: it passed over you. So a worm heading north on a
march tick swapped places with the wall in front of it; a worm that stood still was walked
over by every wall in the room; and after any hit the next march put you *inside* the
layer, where one tap forward was out the far side. That is the brute force, and it is also
why running out of Data never killed — the walls were not touching you.
- A wall that marches (or sets) onto the head is the same hit as driving into it. Paid
  for, it **shoves** you out on its south side — the side you were on. Unpaid, it is a
  death. If the row south is stamped shut the wall gives instead: Gate's rule cannot close
  on Denny's paperwork, and the worm is never left inside a block.
- *Their own clock* (`FINALE_MARCH_MS`, one beat a frame at most): 450ms a row at every
  gear. They rode the move-tick — 180ms a row at gear 3, 600 at gear 0 — so the fight got
  harder exactly as fast as you tried to win it. Denny's sweep still rides your tick; only
  the rows were asked about.
- *Six rows apart* (`FINALE_SPACING`; it was about 3.7).
- *A new wall is an outline for two beats*, so it sets two rows clear of Gate and the
  outline has always spent a beat on the row directly above where it lands. The two rows
  in front of his door are never walled: past the newest solid wall, you are through.

Expect it to play harder than what you tested — the walls now actually stop you — and
easier per wall, because a wall gap is 2.7 seconds at any speed instead of 22 of your own
ticks. `FINALE_MARCH_MS` is the one number to turn.

**2-Bit fits software; the Wilds hold it.** "The game fails to reward exploration enough":
everything he sold was on the shelf the moment you reached town. Now every upgrade is an
**install disk** lying in a sector (`content/items.js`), and his price is a fitting fee.
- *Redline is the tutorial.* Its disk lies in Localhost, east of the sign, mirroring his
  stall. He points at it as he sets up shop (`TWO_BIT.softwareAsk`, appended to the
  drop-off; a file already past that hears it at the stall, after the visit's gossip —
  never instead of it, because the gossip order is load-bearing). Fee: 5 Data.
- *The other five* are at increasing distance: Crumple Buffer `{6,1}`, Pivot Override
  `{3,-2}`, Data Compression `{8,-2}` (the room behind Quantcy's bank), Topology Scanner
  `{9,3}` (next door to Cadenza), Reinforced Segments `{10,-2}`. **Fees are the old
  prices, untouched** — retuning them is an economy decision, not part of this.
- *The shelf shows what is missing*: a dimmed one-line row whose button reads NO DISK. A
  row you cannot buy does not get its sales pitch; the description arrives with the disk.
- *Residents are the clues.* The i-th refugee you **free** knows where the i-th disk is
  (`RESIDENT_CLUES`): they say so as they settle in, and again when bumped; once you have
  that disk they say something else. A refugee sent to the mines tells you nothing — the
  dark tally now costs you information as well.
- *Data Compression II is the exception.* Its source is the mine, so it stays mine-gated
  with no disk.
- *Old files keep what they had*: anything already fitted counts as found, so no disk for
  it lies in the Wilds and nothing has to be bought twice. `{2,2}` (Redline's old room)
  holds a key instead.

**Keys and locks.** A locked door is a plated door with a keyhole, not a crack: it does not
pulse and it does not break. No gear opens it and no gear is punished for trying — it
throws you back, like any door you were too slow for. With a key it opens at a touch and
stays open (the boundary joins `brokenWalls`, so there is no second ledger to save).
- *Four locked rooms, four keys* (`LOCKED_ROOMS`, `KEY_ROOMS`). Every locked room is a
  dead end that nothing else depends on, so a lock can strand nothing but its own prize;
  every key is reachable without a key. A test walks the real door graph to hold both —
  the graph is a hash, and nothing else would notice a room going unreachable.
- *What is behind them:* `{2,-1}` holds the **Lock Ledger** disk; the other three are
  vaults of three growth caches, which refill with the run like every cache — a key spent
  there is a standing source of mass near a route, not a one-off.
- *The Lock Ledger* (a disk, fitted by 2-Bit) marks every door still locked on the route
  map, visited or not. Hidden doors are never locked doors, so they never appear on it.

**The map left the board.** It was a translucent box over the top-right corner of the play
field, and under the pause menu that annotates it. It has its own canvas in the bottom
ribbon, left of the terminal, with a DOM label — so nothing on it is type under 16px any
more (Cache's marker is a diamond, not a 6px letter), and Map Pins can finally be placed
while looking at the map. The ribbon's side tracks have a floor so a narrow cabinet cannot
squeeze it out; the terminal gives up 4px at 1x.

**Found on the way: the boss status was hanging off the cabinet.** It sat in the bottom
ribbon's right gutter, which was 162px when that was written and became 102px when the
terminal was widened to 760. A screenshot showed `DECONTAMINATION — ARMED` cut off at
`DECONT`. It is in the top ribbon now, between Data and the gear gauge, where it has two
full lines. (This is the first round with screenshots: headless Chrome against a
throwaway probe page. The layout work here was checked by eye at two window sizes, which
is how the shop shelf was caught overflowing its overlay too.)

**Left alone, on purpose (yours to call):** the disk, key and vault placements and the
resident clue order are data in one file; the six clue lines, 2-Bit's ask, the pickup
lines and the Deletion Protocol line are all DRAFT; Denny's sweep and Gate's ring still
ride the move-tick; a written Heur block costs nothing to break and gives nothing either.

### PENDING — Localhost upgrades with Data spent
Still open (owner-flagged): sinking Data in Localhost should visibly **rebuild the village** (more citizens/structures/services), a Phase-4 idle hook and a diegetic reason the Safe Zone matters.

### Build-out order (updated)
1. ✅ Overnight audit + fixes; ✅ a11y pass (redundant coding, volume); ✅ shop redesign (Scanner/Pivot/Rollback).
2. ✅ **NPC interaction registry** (the `npcHandlers` map).
3. ✅ **Dialogue/content extraction** to `src/content/` (pure data).
4. ✅ **Cache = localStorage save/load** (+ the 3-file boot select).
5. ✅ Content: Cadenza's Sound Test minigame; ✅ the finite Wilds + coil; ✅ Motion Carried; ✅ HUSH + the Booth; ✅ Nibble's stall (Glitch Shunt v1); ✅ Heur's Purge; ✅ the Ascent + Port 0 finale (Act I is playable end-to-end).
6. ✅ The Midpoint Pass (`ascentArmed`, the unblocked first meetings, the terminal release latch); ✅ the compounding economy (Quantcy + the Data Mines + the refugee relocation); ✅ Hydratia (the catch, the tiered Shadow Copy, the death receipt); ✅ Scanner value (two upgrade pockets, the ROM-Vault prize, the "beyond" read); ✅ the presentation pass (ribbon HUD, gear-linked glow, the Pause inventory, the sprite grammar).
7. ✅ **Gate's two fights rebuilt** (the rotating aperture, the flee, the Port 0 squeeze) + **Motion Carried retimed to his impact**; ✅ **project health**: the codebase split into prototype mixins, all three I/O boundaries under test, a linter, and CI; ✅ **the world moves on its own clock** (ambient drift decoupled from player speed, with encroachment damage); ✅ **Heur's Decontamination rebuilt** (own ping clock, step patterns, aim-by-segment, 3 seals, the arming rule, lethal head + solid database); ✅ **the Text Hold**; ✅ **the fixed logical canvas + the cabinet** (ARCHITECTURE §6); ✅ **playtest round 3** (terminal growth, doorway-silent glide, the wall extrusion, install-on-pickup, Hydratia's peek-and-dash); ✅ **playtest round 4** (the 140px terminal, durable Gate/shop persistence, one-object intake buildings, the tempo-locked wub, the Shadow Copy that actually writes); ✅ **the review pass** (a Text Hold that actually holds, a throw that cannot kill, Port 0's telegraphed walls and one-way floor, fold-aware damage, the death-screen beat and held-key rule, a route map that remembers). ~520 tests.
8. NEXT: **dialogue punch-up of every DRAFT block** (everything below the `ACT I BUILD-OUT` banner in `dialogue.js`, ~L285 — the owner's pass; keep it *short and subtle*, the mystery unrolls over hours); the Trading-Sequence chain seeded in the ROM vault {1,-5}; Nibble's Corruption currency; Localhost-grows-with-Data; **Encryption Keys** (a carryable key that rides the tail and opens gated doors — the next Zelda verb); Act II (Beat 9+) against the 16-bit era.
