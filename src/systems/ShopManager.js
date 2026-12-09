export class ShopManager {
    constructor(stateManager, audio) {
        this.state = stateManager;
        this.audio = audio;
        this.overlay = document.getElementById('shop-overlay');
        this.titleEl = document.getElementById('shop-title');
        this.itemsEl = document.getElementById('shop-items');
        this.noteEl = document.getElementById('shop-note');
        const st = this.state; // closured for dynamic desc getters below

        // Vendors. Each has a title, an optional CSS class (Nibble's black-market skin),
        // and a data-driven item list — {key, name, price, desc, owned(), buy()}. The
        // rows are built into #shop-items on open(), so one overlay hosts both stalls and
        // adding an item is one entry here. Every lookup stays null-safe (a trimmed test
        // fixture can omit the container without crashing the GameEngine constructor).
        this.vendors = {
            // 2-BIT FITS SOFTWARE; HE DOES NOT STOCK IT (owner, BUGLOG BL-014). Every row
            // with a `software` id needs its install disk found first (content/items.js
            // says where each one lies) — until then the row is on the shelf, greyed, so
            // you can see what you are looking for. `price` is his fitting fee. The one
            // row without a disk is the mine-gated tier: its source is the mine.
            bite: {
                title: "2-Bit's Node Shop",
                cls: null,
                // One line under the title, so a greyed row explains itself.
                note: "You find the disks in the Wilds; 2-Bit charges union labor to wire them in.",
                items: [
                    { key: '1', name: 'Redline', price: 5, software: 'redline', desc: "The gear gauge greys out gears your mass can't reach.",
                      owned: () => this.state.unlocked.redline, buy: () => { this.state.unlocked.redline = true; } },
                    { key: '2', name: 'Pivot Override', price: 8, software: 'pivot', desc: 'Press SHIFT for a safe 180 — reverse without eating your own tail.',
                      owned: () => this.state.upgrades.pivot, buy: () => { this.state.upgrades.pivot = true; } },
                    { key: '3', name: 'Data Compression', price: 10, software: 'dataCompression', desc: 'Data packets give +2 Data instead of +1.',
                      owned: () => this.state.upgrades.dataCompression, buy: () => { this.state.upgrades.dataCompression = true; } },
                    { key: '4', name: 'Reinforced Segments', price: 12, software: 'reinforcedSegments', desc: 'Hitting a Glitch costs 1 segment instead of 3.',
                      owned: () => this.state.upgrades.reinforcedSegments, buy: () => { this.state.upgrades.reinforcedSegments = true; } },
                    { key: '5', name: 'Topology Scanner', price: 15, software: 'scanner', desc: 'Scrape walls to reveal hidden doors and ping what kind of sector sits next door.',
                      owned: () => this.state.upgrades.scanner, buy: () => { this.state.upgrades.scanner = true; } },
                    { key: '6', name: 'Crumple Buffer', price: 12, software: 'crumple', desc: 'Survive a fatal hit: shed 10 Data and rebound instead of resetting to loopback.',
                      owned: () => this.state.upgrades.crumpleLevel > 0, buy: () => { this.state.upgrades.crumpleLevel = Math.max(this.state.upgrades.crumpleLevel, 1); } },
                    // The Lock Ledger (BL-016): its disk is behind the first locked door.
                    { key: '7', name: 'Lock Ledger', price: 8, software: 'lockMap', desc: 'Your route map marks all unopened doors on visited sectors, plus keyed vaults map-wide. (Hidden doors keep their secrets.)',
                      owned: () => this.state.unlocked.lockMap, buy: () => { this.state.unlocked.lockMap = true; } },
                    // Mine-gated stock tier: appears once the Data Mines run >= 3 miners
                    // (2-Bit doesn't ask where the ore comes from). The economy's second
                    // income multiplier.
                    { key: '8', name: 'Data Compression II', price: 50, desc: "Industrial mine-grade packing: Data packets give +3 Data. (Don't ask how they refine it.)",
                      avail: () => (this.state.unlocked.refugeesMined || 0) >= 3,
                      owned: () => this.state.upgrades.dataCompression2, buy: () => { this.state.upgrades.dataCompression2 = true; } },
                ],
                bouts: [
                    { key: 'b', name: 'BATCH COMPILE — Friendly Bout', price: 0, actionLabel: 'Play',
                      get desc() {
                          return st.unlocked.cardTutorialDone
                              ? "Link ribbon cables with 2-Bit's Back-Alley Broker Rig (0 Data). First win takes his Jury-Rig Turbo CPU!"
                              : "FIRST GAME TUTORIAL (0 Data): 2-Bit walks you step-by-step through RAM, Install Queue, Bloatware, & ~ROT!";
                      },
                      avail: () => !!this.state.unlocked.cardDeckUnlocked,
                      owned: () => false,
                      buy: () => { if (this.onStartCardMatch) this.onStartCardMatch('bite', 0, false); } },
                    { key: 't', name: 'BATCH COMPILE — Replay Tutorial', price: 0, actionLabel: 'Tutorial',
                      desc: 'Step-by-step hands-on coaching round with 2-Bit (0 Data).',
                      avail: () => !!(this.state.unlocked.cardDeckUnlocked && this.state.unlocked.cardTutorialDone),
                      owned: () => false,
                      buy: () => { if (this.onStartCardMatch) this.onStartCardMatch('bite', 0, true); } },
                    { key: 'h', name: 'BATCH COMPILE — Broker Stakes', price: 5, actionLabel: 'Ante 5',
                      desc: 'Shed 5 Data onto the counter; win 100% Compile to spill 10 Data motes onto Localhost floor.',
                      avail: () => !!this.state.unlocked.cardDeckUnlocked,
                      owned: () => false,
                      buy: () => { if (this.onStartCardMatch) this.onStartCardMatch('bite', 5, false); } },
                ],
            },
            // Nibble's Black Market — heat-lamp grey-market grafts in freed heap {11,-4}.
            nibble: {
                title: "Nibble's Freed-Heap Boutique",
                cls: 'nibble',
                note: "Aftermarket corruption grafts — zero checksums, zero refunds, warm lighting.",
                items: [
                    { key: '1', name: 'Glitch Shunt', price: 20, desc: "Nose-mounted insulated plough: your head SHOVES live Glitches along your heading instead of getting chewed.",
                      owned: () => this.state.upgrades.corruptHandler, buy: () => { this.state.upgrades.corruptHandler = true; } },
                    { key: '2', name: 'Salvage Claws', price: 25, desc: "Magnetic tail-rakes: when corruption or a crash sheds segments, part of the spill drops as re-edible Data motes.",
                      owned: () => this.state.upgrades.salvage, buy: () => { this.state.upgrades.salvage = true; } },
                    { key: '3', name: 'Scale Mods', price: 30, desc: "Ablative hex-plating: eats the FIRST Glitch bite in every sector for free before needing a room reset.",
                      owned: () => this.state.upgrades.glitchWard, buy: () => { this.state.upgrades.glitchWard = true; } },
                    { key: '4', name: 'Scorched Overclock CPU', price: 18, desc: 'BATCH COMPILE .HW Component: 2 Launches/cy! (Your 2nd Launch in a cycle injects +2 ROT onto your rig.)',
                      avail: () => !!this.state.unlocked.cardDeckUnlocked,
                      owned: () => (this.state.unlocked.hardwareOwned || []).includes('scorched_overclock'),
                      buy: () => {
                          if (!Array.isArray(this.state.unlocked.hardwareOwned)) this.state.unlocked.hardwareOwned = [];
                          if (!this.state.unlocked.hardwareOwned.includes('scorched_overclock')) this.state.unlocked.hardwareOwned.push('scorched_overclock');
                      } },
                ],
                bouts: [
                    { key: 'b', name: 'BATCH COMPILE — Heap Hustle', price: 10, actionLabel: 'Ante 10',
                      desc: "Shed 10 Data; out-compile Nibble's scorched rig to win 20 Data + HEAP_LEECH.SYS (first win).",
                      avail: () => !!this.state.unlocked.cardDeckUnlocked,
                      owned: () => false,
                      buy: () => { if (this.onStartCardMatch) this.onStartCardMatch('nibble', 10); } },
                ],
            },
        };

        // QUANTCY'S TRUST — the Wilds bank. Deposits are REPEATABLE rows (owned() only
        // trips at the vault cap) that run through the normal purchase/spend path, so
        // Data = segments holds: banking Data physically shrinks you. The vault cap and
        // interest both grow with FREED refugees (the light-side synergy), and interest
        // compounds per DISTINCT sector explored during the deposit.
        const vaultCap = () => 100 + 50 * (st.unlocked.refugeesFreed || 0);
        const yieldPct = () => (3 + 0.5 * (st.unlocked.refugeesFreed || 0)).toFixed(1);
        const mkDeposit = (key, amt) => ({
            key, name: `Deposit ${amt}`, price: amt,
            get desc() { return `Shed ${amt} Data into the vault (+${yieldPct()}% per new sector charted; cap ${vaultCap()}).`; },
            owned: () => (st.unlocked.quantcyPrincipal || 0) + amt > vaultCap(),
            ownedLabel: 'VAULT FULL',
            buy: () => {
                if ((st.unlocked.quantcyPrincipal || 0) === 0) st.unlocked.quantcySectors = ['7,-2'];
                st.unlocked.quantcyPrincipal = (st.unlocked.quantcyPrincipal || 0) + amt;
            },
        });
        this.vendors.quantcy = {
            title: "Quantcy's Trust",
            cls: null,
            note: "Off-body reserves survive death; interest compounds for each new sector you chart.",
            items: [
                mkDeposit('1', 10),
                mkDeposit('2', 25),
                mkDeposit('3', 50),
                {
                    key: '4', name: 'Withdraw everything', price: 0,
                    get desc() {
                        const p = st.unlocked.quantcyPrincipal || 0, y = Math.floor(st.unlocked.quantcyYield || 0);
                        const pending = Math.floor(st.unlocked.quantcyPayout || 0);
                        const full = p > 0 && (st.unlocked.quantcyYield || 0) >= p ? ' VAULT FULL — collect!' : '';
                        return `Held: ${p} principal + ${y} yield.${pending ? ` (${pending} still on the floor.)` : ''}${full} Withdrawn Data lands HERE as motes — carry it home alive.`;
                    },
                    owned: () => Math.floor((st.unlocked.quantcyPrincipal || 0) + (st.unlocked.quantcyYield || 0)) < 1,
                    ownedLabel: 'EMPTY',
                    buy: () => { if (this.onQuantcyWithdraw) this.onQuantcyWithdraw(); },
                },
            ],
            bouts: [
                { key: 'b', name: 'BATCH COMPILE — Fiduciary Audit', price: 5, actionLabel: 'Ante 5',
                  desc: 'Shed 5 Data; beat Quantcy\'s compounding rig to win 10 Data + ECC_VAULT_6MB.HW (first win).',
                  avail: () => !!st.unlocked.cardDeckUnlocked,
                  owned: () => false,
                  buy: () => { if (this.onStartCardMatch) this.onStartCardMatch('quantcy', 5); } },
            ],
        };

        // HYDRATIA'S STALL — the autosave machinery (Localhost, post-catch). Each item is
        // a real code delta in Game.js (autoCommit hooks); all write her SHADOW buffer,
        // never Cache's manual file. All DRAFT copy.
        // ONE rolling shadow copy, upgraded in TIERS (owner direction: Hydratia = the
        // single evolving autosave; Cache = the manual named FILES). Each tier requires
        // the last, so her stall always shows exactly the NEXT step of the same product.
        this.vendors.hydratia = {
            title: "Hydratia's Shadow Bucket",
            cls: null,
            note: "Rolling off-book progress backups — never overwrites Cache's manual ROM file.",
            items: [
                { key: '1', name: 'Shadow Copy I — Auto-Commit', price: 20, desc: 'Quietly copies your progress each time you enter Localhost. Restore from the file menu with [R].',
                  owned: () => this.state.unlocked.autosaveSafe, buy: () => { this.state.unlocked.autosaveSafe = true; } },
                { key: '2', name: 'Shadow Copy II — Last Breath', price: 25, desc: 'Also copies your progress the split-second before a fatal crash (carried Data still spills). Restore via [R].',
                  avail: () => this.state.unlocked.autosaveSafe,
                  owned: () => this.state.unlocked.autosaveDeath, buy: () => { this.state.unlocked.autosaveDeath = true; } },
                { key: '3', name: 'Shadow Copy III — Frequent Commit', price: 30, desc: 'Copies your progress on every single sector crossing — twice the mopping, zero lost errands. Restore via [R].',
                  avail: () => this.state.unlocked.autosaveDeath,
                  owned: () => this.state.unlocked.autosaveEvery, buy: () => { this.state.unlocked.autosaveEvery = true; } },
            ],
            bouts: [
                { key: 'b', isBout: true, name: 'BATCH COMPILE — Quiet Pass', price: 0, actionLabel: 'Play',
                  desc: "Link cables across Hydratia's mopped counter (0 Data). First win awards SHADOW_COMMIT.SYS!",
                  avail: () => !!st.unlocked.cardDeckUnlocked,
                  owned: () => false,
                  buy: () => { if (this.onStartCardMatch) this.onStartCardMatch('hydratia', 0); } },
                { key: 'h', isBout: true, name: 'BATCH COMPILE — Bucket Stakes', price: 5, actionLabel: 'Ante 5',
                  desc: 'Shed 5 Data; win 100% Compile to spill 10 Data motes beside the counter.',
                  avail: () => !!st.unlocked.cardDeckUnlocked,
                  owned: () => false,
                  buy: () => { if (this.onStartCardMatch) this.onStartCardMatch('hydratia', 5); } },
            ],
        };

        // CADENZA'S STUDIO 07 SOUNDBOARD (BL-030 — post-Encore stem mixer + synth bench).
        const STEM_LABELS = [
            'Unlocked Broadcast Mix (plays active world layers)',
            'Bassline Stem Solo (isolates 88-BPM Locked Groove)',
            'Studio 3-Stem Master (Bass + Arpeggio + Lead/Drums)',
            'Groove Muted — Standby (silences loop; HUSH stays asleep)',
        ];
        const TIMBRE_ORDER = ['studio', 'velvet', 'brass'];
        const TIMBRE_LABELS = {
            studio: 'Studio Pulse (crisp 8-bit duty-cycle pulse + triangle)',
            velvet: 'Velvet Flute (warm sine sub-bass + mellow triangle lead)',
            brass: 'Brass Sawtooth (bright analog sawtooth + square choir)',
        };
        const MIX_LABELS = [
            '100% Concert Standard',
            '135% Front-Row Boost',
            '55% Subtle Background',
        ];
        this.vendors.cadenza = {
            title: "Cadenza's Studio 07 Soundboard",
            cls: null,
            note: 'Recover Studio 07 console modules from the Wilds and bring them to Cadenza to unlock remix controls.',
            items: [
                { key: '1', name: 'Stem Arrangement', price: 0, actionLabel: 'Cycle', cadenzaModule: 'stemFader',
                  get desc() { return `Active Stem: ${STEM_LABELS[st.unlocked.musicStemMode || 0]}`; },
                  owned: () => false,
                  buy: () => {
                      st.unlocked.musicStemMode = ((st.unlocked.musicStemMode || 0) + 1) % STEM_LABELS.length;
                      if (this.onSoundboardChange) this.onSoundboardChange();
                  } },
                { key: '2', name: 'Synth Voicing', price: 0, actionLabel: 'Switch', cadenzaModule: 'synthPatch',
                  get desc() { return `Oscillator Rack: ${TIMBRE_LABELS[st.unlocked.musicTimbre || 'studio'] || TIMBRE_LABELS.studio}`; },
                  owned: () => false,
                  buy: () => {
                      const idx = TIMBRE_ORDER.indexOf(st.unlocked.musicTimbre || 'studio');
                      st.unlocked.musicTimbre = TIMBRE_ORDER[(idx + 1) % TIMBRE_ORDER.length];
                      if (this.onSoundboardChange) this.onSoundboardChange();
                  } },
                { key: '3', name: 'Accompaniment Balance', price: 0, actionLabel: 'Adjust', cadenzaModule: 'mixKnob',
                  get desc() { return `Monitor Level: ${MIX_LABELS[st.unlocked.musicMixMode || 0]}`; },
                  owned: () => false,
                  buy: () => {
                      st.unlocked.musicMixMode = ((st.unlocked.musicMixMode || 0) + 1) % MIX_LABELS.length;
                      if (this.onSoundboardChange) this.onSoundboardChange();
                  } },
            ],
            bouts: [
                { key: 'b', isBout: true, name: 'BATCH COMPILE — Studio Jam', price: 0, actionLabel: 'Play',
                  desc: "Duet with Cadenza's Studio 07 Harmonic Rig (0 Data). First win awards DA_CAPO_ARIA.EXE!",
                  avail: () => !!st.unlocked.cardDeckUnlocked,
                  owned: () => false,
                  buy: () => { if (this.onStartCardMatch) this.onStartCardMatch('cadenza', 0); } },
                { key: 'h', isBout: true, name: 'BATCH COMPILE — Backstage Stakes', price: 5, actionLabel: 'Ante 5',
                  desc: 'Shed 5 Data; win 100% Compile to spill 10 Data motes onto Sound Test 07.',
                  avail: () => !!st.unlocked.cardDeckUnlocked,
                  owned: () => false,
                  buy: () => { if (this.onStartCardMatch) this.onStartCardMatch('cadenza', 5); } },
            ],
        };

        this.btnClose = document.getElementById('btn-close-shop');
        this.onClose = null;
        this.onSpend = null;   // Data = segments: set by Game to shrink the body when you spend
        this.onQuantcyWithdraw = null; // set by Game: converts the vault to motes in his room
        this.onHydratiaTier = null;    // set by Game: a bought Shadow Copy tier commits immediately
        this.onSoundboardChange = null; // set by Game: syncs Cadenza's Soundboard settings to AudioEngine
        this.onStartCardMatch = null;  // set by Game: closes shop and boots BATCH COMPILE match
        this.activeVendor = 'bite';
        this.rows = [];        // live {item, el, btn} for the open vendor

        this.bindEvents();
    }

    get items() {
        // Back-compat: the currently-active vendor's item list (the dev cheat / tests
        // call updateUI against "the shop").
        return this.vendors[this.activeVendor] ? this.vendors[this.activeVendor].items : [];
    }

    get activeRows() {
        const v = this.vendors[this.activeVendor];
        if (!v) return [];
        return [...(v.items || []), ...(v.bouts || [])];
    }

    purchase(it) {
        // avail() must gate the PURCHASE, not just the shelf: the keydown handler finds
        // items in the raw vendor list, so a hidden (mine-gated) row was silently
        // buyable by pressing its number key.
        if (!it || (it.avail && !it.avail()) || it.owned() || this.state.score < it.price) return;
        if (this.missingSoftware(it) || this.missingCadenzaModule(it)) return;
        this.state.score -= it.price;
        if (this.onSpend) this.onSpend(it.price); // Data = segments: spending Data shrinks your body
        it.buy();
        // Buying a Shadow Copy tier writes the FIRST copy on the spot. Every tier's
        // trigger is an event (reach a safe zone / die / cross a sector) — a buyer who
        // refreshed the page before the next trigger had paid for a backup that had
        // never once run (playtest round 4). The purchase is the first commit.
        if (this.activeVendor === 'hydratia' && !it.isBout && this.onHydratiaTier) this.onHydratiaTier();
        this.audio.playBeep();
        // Vendors with LIVE row text (Quantcy's holdings, Cadenza's Soundboard) re-render
        // so the numbers/labels are honest immediately, not on the next open.
        if (this.activeVendor === 'quantcy' || this.activeVendor === 'cadenza') this._renderRows();
        this.updateUI();
    }

    // Does this row need an install disk the player has not found yet?
    missingSoftware(it) {
        return !!(it && it.software) && !(this.state.unlocked.softwareFound || []).includes(it.software) && !it.owned();
    }

    // BL-035: Does this Soundboard control need a Studio 07 hardware module brought from the Wilds?
    missingCadenzaModule(it) {
        return !!(it && it.cadenzaModule) && !(this.state.unlocked.cadenzaModulesFitted || []).includes(it.cadenzaModule);
    }

    bindEvents() {
        if (this.btnClose) this.btnClose.addEventListener('click', () => this.close());

        window.addEventListener('keydown', (e) => {
            if (!this.overlay || this.overlay.classList.contains('hidden')) return;
            // While the shop is open it OWNS the keyboard: stop the event reaching the
            // later window listeners (pause toggle, movement buffering, pivot).
            e.stopImmediatePropagation();
            // A held key is ONE press. Most rows can only be bought once, but Quantcy's
            // deposits repeat by design — and auto-repeat on a held '1' banked your whole
            // body ten Data at a time before you could let go.
            if (e.repeat) return;

            if (e.key === 'Escape') { this.close(); return; }
            // A long shelf scrolls (the overlay is overflow-y: auto) — and the shop owns
            // the keyboard, so the arrows have to be the ones to do it.
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                this.overlay.scrollTop += e.key === 'ArrowDown' ? 60 : -60;
                return;
            }
            const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
            const it = this.activeRows.find(i => (i.key.length === 1 ? i.key.toLowerCase() : i.key) === k);
            if (it) this.purchase(it);
        });
    }

    // Build the vendor's item rows into #shop-items (clearing any prior vendor's).
    _renderRows() {
        this.rows = [];
        if (!this.itemsEl) return;
        this.itemsEl.innerHTML = '';
        for (const item of this.activeRows) {
            if (item.avail && !item.avail()) continue; // gated stock (e.g. mine tiers) stays off the shelf
            const row = document.createElement('div');
            row.className = 'shop-item';
            const text = document.createElement('div');
            text.className = 'shop-item-text';
            const name = document.createElement('span');
            const desc = document.createElement('small');
            if (this.missingSoftware(item) || this.missingCadenzaModule(item)) {
                row.classList.add('no-software');
                name.innerText = item.name;
            } else {
                name.innerText = item.software
                    ? (item.owned() ? item.name : `${item.name} (fit: ${item.price} Data)`)
                    : (item.actionLabel && item.price === 0 ? item.name : `${item.name} (${item.price} Data)`);
                desc.innerText = item.desc;
            }
            text.appendChild(name);
            if (desc.innerText) text.appendChild(desc);
            const btn = document.createElement('button');
            const keyDisp = item.key.toUpperCase();
            btn.innerText = item.actionLabel ? `[${keyDisp}] ${item.actionLabel}` : `[${keyDisp}] Buy`;
            btn.addEventListener('click', () => this.purchase(item));
            row.appendChild(text); row.appendChild(btn);
            this.itemsEl.appendChild(row);
            this.rows.push({ item, btn });
        }
    }

    // open(vendorId, onClose) — vendorId defaults to 'bite' for back-compat.
    open(vendorId, onCloseCallback) {
        if (typeof vendorId === 'function') { onCloseCallback = vendorId; vendorId = 'bite'; }
        this.activeVendor = this.vendors[vendorId] ? vendorId : 'bite';
        const v = this.vendors[this.activeVendor];
        this.onClose = onCloseCallback;
        if (this.titleEl) this.titleEl.innerText = v.title;
        if (this.noteEl) {
            this.noteEl.innerText = v.note || '';
            this.noteEl.classList.toggle('hidden', !v.note);
        }
        if (this.overlay) {
            this.overlay.classList.toggle('nibble', v.cls === 'nibble');
        }
        this._renderRows();
        this.updateUI();
        if (this.overlay) this.overlay.classList.remove('hidden');
    }

    close() {
        if (this.overlay) this.overlay.classList.add('hidden');
        // Drop focus off any (now-hidden) shop button so a stray Space/Enter can't
        // re-click it from the game, and null the callback so it can't double-fire.
        if (document.activeElement && typeof document.activeElement.blur === 'function') {
            document.activeElement.blur();
        }
        const cb = this.onClose;
        this.onClose = null;
        if (cb) cb();
    }

    updateUI() {
        const scoreEl = document.getElementById('score-value');
        if (scoreEl) scoreEl.innerText = this.state.score.toString();

        for (const { item, btn } of this.rows) {
            if (!btn) continue;
            if (item.owned()) {
                btn.innerText = item.ownedLabel || (item.software ? 'FITTED' : 'OWNED'); // repeatable rows label their own cap ('VAULT FULL', 'EMPTY')
                btn.disabled = true;
                btn.style.opacity = 0.5;
            } else if (this.missingSoftware(item)) {
                btn.innerText = 'NO DISK';
                btn.disabled = true;
                btn.style.opacity = 0.5;
            } else if (this.missingCadenzaModule(item)) {
                btn.innerText = 'MISSING PART';
                btn.disabled = true;
                btn.style.opacity = 0.5;
            } else {
                const keyDisp = item.key.toUpperCase();
                btn.innerText = item.actionLabel
                    ? `[${keyDisp}] ${item.actionLabel}`
                    : (item.software ? `[${keyDisp}] Fit` : `[${keyDisp}] Buy`);
                btn.disabled = this.state.score < item.price;
                btn.style.opacity = this.state.score < item.price ? 0.6 : 1;
            }
        }
    }
}
