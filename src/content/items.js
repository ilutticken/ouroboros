// WHERE THINGS ARE — install disks, keys and locked rooms, as data (BUGLOG BL-014/016).
//
// The game "failed to reward exploration enough" (owner): everything 2-Bit sold was on his
// shelf the moment you reached Localhost, so the Wilds held leads, lore and mass but no
// reason to go and look. Now his shelf is a list of what he can FIT, and the Wilds hold
// what he fits. Rooms are 'x,y' sector keys (north is negative y); every one of them is
// an otherwise-empty room on the 12 x 11 map, reachable from the Hub through ordinary
// visible doors (tests/Round6.test.js checks that against the real door graph, because
// the graph is a hash and nothing else would notice a room silently going unreachable).

// INSTALL DISKS. Pick one up, carry it to 2-Bit, pay his fitting fee.
//   room: where the disk lies. Redline's is IN Localhost — the loop taught where it is safe.
export const SOFTWARE = {
    redline:            { name: 'Redline',             room: '5,0' },
    crumple:            { name: 'Crumple Buffer',      room: '6,1' },   // 2 sectors from town
    pivot:              { name: 'Pivot Override',      room: '3,-2' },  // 4 — the dead end above Gate's post
    dataCompression:    { name: 'Data Compression',    room: '8,-2' },  // 5 — the room behind Quantcy's bank
    scanner:            { name: 'Topology Scanner',    room: '9,3' },   // 7 — next door to Cadenza
    reinforcedSegments: { name: 'Reinforced Segments', room: '10,-2' }, // 9 — far east, toward Nibble
    lockMap:            { name: 'Lock Ledger',         room: '2,-1' },  // behind the first locked door
};

// The five disks the people of Localhost know about, in the order they come home: the
// i-th resident you free knows where the i-th of these is (see SOFTWARE_CLUES). Nearest
// first, with the Scanner pulled forward — it is the one the story eventually needs.
export const RESIDENT_CLUES = ['crumple', 'scanner', 'pivot', 'dataCompression', 'reinforcedSegments'];

// KEYS. One per room, gone for good once taken. Any key fits any lock.
export const KEY_ROOMS = ['4,-2', '8,1', '9,-1', '2,2']; // ({2,2} was Redline's room: the west keeps a find)

// LOCKED ROOMS — dead ends whose only door takes a key (WorldManager locks every door a
// listed room has). Never a room anything else depends on: locking one can strand
// nothing but its own prize.
//   'software'    — holds the disk whose SOFTWARE.room names it (the Lock Ledger).
//   'vault'       — municipal bullion reserve: three growth caches (refill per run).
//   'studiovault' — Soundstage Prop Vault: 4-cache speaker stack + Cadenza's stage rider.
//   'evidence'    — Confiscated Firewall Evidence Locker: extra Pin Shape + 2 caches + log.
export const LOCKED_ROOMS = {
    '2,-1': 'software',
    '7,2':  'vault',
    '11,1': 'studiovault',
    '4,5':  'evidence',
};

/** The id of the disk that lies in room `key`, or null. */
export function softwareInRoom(key) {
    return Object.keys(SOFTWARE).find(id => SOFTWARE[id].room === key) || null;
}

// CADENZA'S STUDIO 07 SOUNDBOARD MODULES (BL-035). Picked up in the Wilds, towed on
// your tail, and slotted into Cadenza's console in Sound Test 07 [8,3].
export const CADENZA_MODULES = {
    stemFader:  { name: '4-Track Stem Fader',       room: '7,3' },  // 1W of Cadenza's hall
    synthPatch: { name: 'Oscillator Patch Cart',    room: '10,2' }, // East Sound Wing
    mixKnob:    { name: 'Stage Monitor Attenuator', room: '6,4' },  // South acoustic corridor
};

export function cadenzaModuleInRoom(key) {
    return Object.keys(CADENZA_MODULES).find(id => CADENZA_MODULES[id].room === key) || null;
}

// THE HARMONIC LOCK CHAMBER (BL-036) — {11,4} -> {11,5} opens ONLY when Cadenza's
// broadcast is active and all three installed Soundboard controls match this exact,
// non-default Lullaby Calibration pattern:
export const HARMONIC_LOCK_ROOM = '11,5';
export const HARMONIC_LOCK_PATTERN = {
    stemMode: 1,       // Bassline Stem Solo
    timbre: 'velvet',  // Velvet Flute
    mixMode: 2,        // 55% Subtle Background
};
