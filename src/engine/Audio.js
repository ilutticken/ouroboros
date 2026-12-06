import { THEME_CHANNELS, BPM, LOOP_BEATS, noteFreq } from '../content/music.js';

export class AudioEngine {
    constructor() {
        this.ctx = null;
        this.initialized = false;
        // Default master volume. Was effectively 0.9 (too loud); dialed to a calmer
        // default. Settable at runtime via setVolume() — the hook for the a11y
        // volume/mute control. 0 = muted, 1 = full.
        this.masterVolume = 0.4;
        this._stemMode = 0;       // Cadenza Soundboard: 0=unlocked, 1=bass solo, 2=3-stem master, 3=muted
        this._timbre = 'studio';  // 'studio' | 'velvet' | 'brass'
        this._mixScale = 1.0;     // accompaniment gain multiplier
    }

    // Adjust overall loudness (a11y). Safe to call before init(); it takes effect on
    // the live master bus once the audio context exists.
    setVolume(v) {
        this.masterVolume = Math.max(0, Math.min(1, v));
        if (this.master && this.ctx) {
            this.master.gain.setValueAtTime(this.masterVolume, this.ctx.currentTime);
        }
    }

    // The coil duck (finite Wilds): 1 = normal, 0 = total held breath. Ramped, not
    // stepped, so approaching the Kernel's body reads as the world fading — never a
    // click. Safe to call before init(). The Renderer carries the deaf-legible twin
    // (the room dims toward the coil + a proximity readout).
    setDuck(v) {
        const t = Math.max(0, Math.min(1, v));
        if (this.duck && this.ctx) {
            this.duck.gain.cancelScheduledValues(this.ctx.currentTime);
            this.duck.gain.setValueAtTime(this.duck.gain.value, this.ctx.currentTime);
            this.duck.gain.linearRampToValueAtTime(Math.max(0.0001, t), this.ctx.currentTime + 0.25);
        }
    }

    init() {
        if (this.initialized) return;

        // Create audio context on first user gesture
        window.AudioContext = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioContext();

        // Master bus: every voice routes through one gain -> compressor -> speakers.
        // The compressor acts as a limiter so overlapping voices (e.g. rapid-fire
        // wubs while dragging a long body past a Glitch) can't sum past 1.0 and
        // hard-clip the destination.
        this.master = this.ctx.createGain();
        this.master.gain.setValueAtTime(this.masterVolume, this.ctx.currentTime);
        // The coil duck: in boundary sectors, EVERY sound (music included) fades toward
        // silence as the head nears the Kernel's coil — the world holds its breath.
        // Sits after the master (so the a11y volume stays independent) and before the
        // limiter. 1 = normal, 0 = held breath. Driven by setDuck().
        this.duck = this.ctx.createGain();
        this.duck.gain.setValueAtTime(1, this.ctx.currentTime);
        this.limiter = this.ctx.createDynamicsCompressor();
        this.limiter.threshold.setValueAtTime(-14, this.ctx.currentTime);
        this.limiter.knee.setValueAtTime(12, this.ctx.currentTime);
        this.limiter.ratio.setValueAtTime(6, this.ctx.currentTime);
        this.limiter.attack.setValueAtTime(0.003, this.ctx.currentTime);
        this.limiter.release.setValueAtTime(0.12, this.ctx.currentTime);
        this.master.connect(this.duck);
        this.duck.connect(this.limiter);
        this.limiter.connect(this.ctx.destination);

        this._lastWubAt = -1; // throttle guard for retriggered wubs
        this.initialized = true;
    }

    // Lazily-built white-noise buffer, reused by friction/scrape voices.
    _noiseBuffer() {
        if (this._noise) return this._noise;
        const len = Math.floor(this.ctx.sampleRate * 0.3);
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        this._noise = buf;
        return buf;
    }
    
    playBeep() {
        if (!this.initialized) return;
        
        const osc = this.ctx.createOscillator();
        const gainNode = this.ctx.createGain();
        
        osc.type = 'square';
        osc.frequency.setValueAtTime(440, this.ctx.currentTime); // A4
        osc.frequency.exponentialRampToValueAtTime(880, this.ctx.currentTime + 0.1);
        
        gainNode.gain.setValueAtTime(0.1, this.ctx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.1);
        
        osc.connect(gainNode);
        gainNode.connect(this.master);
        
        osc.start();
        osc.stop(this.ctx.currentTime + 0.1);
    }

    // The handshake chirp: two processes touching hail each other — a soft, quick
    // two-tone blip whenever you bump an NPC (contacts with their own dedicated
    // sound — clamps, scuffles, pickups — skip it). Gentle triangle voice so it
    // never reads as a data-write (playBeep) or an alarm.
    playBump() {
        if (!this.initialized) return;
        const t = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gainNode = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(540, t);
        osc.frequency.setValueAtTime(700, t + 0.05);
        gainNode.gain.setValueAtTime(0.0001, t);
        gainNode.gain.exponentialRampToValueAtTime(0.12, t + 0.012);
        gainNode.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
        osc.connect(gainNode);
        gainNode.connect(this.master);
        osc.start(t);
        osc.stop(t + 0.12);
    }

    playDoot() {
        if (!this.initialized) return;
        
        const osc = this.ctx.createOscillator();
        const gainNode = this.ctx.createGain();
        
        osc.type = 'square';
        osc.frequency.setValueAtTime(800, this.ctx.currentTime);
        
        gainNode.gain.setValueAtTime(0.05, this.ctx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.05);
        
        osc.connect(gainNode);
        gainNode.connect(this.master);
        
        osc.start();
        osc.stop(this.ctx.currentTime + 0.05);
    }
    
    playDeath() {
        if (!this.initialized) return;
        
        const osc = this.ctx.createOscillator();
        const gainNode = this.ctx.createGain();
        
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(150, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(40, this.ctx.currentTime + 0.5);

        gainNode.gain.setValueAtTime(0.2, this.ctx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.5);

        osc.connect(gainNode);
        gainNode.connect(this.master);

        osc.start();
        osc.stop(this.ctx.currentTime + 0.5);
    }

    // Diegetic: the sound of corrupted Data bleeding into your body as you slither
    // past a Glitch. An ominous dubstep "wub" — a resonant low-pass filter wobbled
    // by an LFO over a detuned sub-bass. TEMPO-LOCKED to the theme (owner): one voice
    // per beat of Cadenza's 88 BPM, each wobbling exactly twice — an eighth-note
    // "wub-wub" — so corruption throbs in the soundtrack's own metre (whether or not
    // a layer is audible yet; the tempo is the world's, not the speakers'). Proximity
    // no longer speeds the wobble: it drives pitch, brightness, resonance, and
    // loudness, so closer still reads as MORE dread, just never as a different song.
    // `intensity` in (0, 1]; 1 == the Glitch is one tile from your body.
    playWub(intensity = 1) {
        if (!this.initialized) return;

        const now = this.ctx.currentTime;
        // Throttle to the beat: while a long body drags past a Glitch this can
        // retrigger every 30ms (gear 3) — admit one voice per beat so the drag reads
        // as a pulse in tempo, not a smear. (0.95: a hair early beats a dropped beat.)
        const spb = 60 / BPM;
        if (now - this._lastWubAt < spb * 0.95) return;
        this._lastWubAt = now;

        const amt = Math.max(0.05, Math.min(1, intensity));
        const dur = spb; // one full beat — the envelope hands off to the next voice

        // Detuned sub-bass: the "voice" of the corruption
        const osc1 = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        osc1.type = 'sawtooth';
        osc2.type = 'square';
        const fundamental = 44 + amt * 26; // 44 - 70 Hz, felt more than heard
        osc1.frequency.setValueAtTime(fundamental, now);
        osc2.frequency.setValueAtTime(fundamental, now);
        osc2.detune.setValueAtTime(-14, now); // grit

        // Resonant low-pass filter — this is what makes it a "wub"
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.Q.setValueAtTime(9 + amt * 6, now); // 9 - 15 resonance

        // Center the sweep so the cutoff stays ABOVE zero across the whole LFO
        // cycle. If the trough went negative the BiquadFilter would clamp to 0 and
        // gate the bass silent for part of every wobble — a chop, not a "wob".
        const centre = 320 + amt * 430; // 320 - 750 Hz
        const depth = 240 + amt * 380;  // 240 - 620 Hz  (< centre, so trough > 0)
        filter.frequency.setValueAtTime(centre, now);

        // LFO wobbles the filter cutoff open/closed -> the "wub-wub". Rate is the
        // theme's eighth note (2 cycles per beat at 88 BPM ≈ 2.9 Hz — was a frantic
        // 9-18 Hz), and the beat-long voice completes exactly two wobbles.
        const lfo = this.ctx.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.setValueAtTime(2 * BPM / 60, now);
        const lfoDepth = this.ctx.createGain();
        lfoDepth.gain.setValueAtTime(depth, now);
        lfo.connect(lfoDepth);
        lfoDepth.connect(filter.frequency);

        // Amp envelope
        const gainNode = this.ctx.createGain();
        const peak = 0.04 + amt * 0.11; // kept modest; sub-bass + limiter carry it
        gainNode.gain.setValueAtTime(0.0001, now);
        gainNode.gain.exponentialRampToValueAtTime(peak, now + 0.02);
        gainNode.gain.exponentialRampToValueAtTime(0.0001, now + dur);

        osc1.connect(filter);
        osc2.connect(filter);
        filter.connect(gainNode);
        gainNode.connect(this.master);

        osc1.start(now); osc2.start(now); lfo.start(now);
        osc1.stop(now + dur); osc2.stop(now + dur); lfo.stop(now + dur);
    }

    // Diegetic: the friction of your mass scraping the neon quarantine barrier as
    // you glide along a wall. A real scrape is broadband noise, so this is filtered
    // white noise (not a tuned oscillator) through a band-pass that brightens with
    // speed. `intensity` in (0, 1]; scales with gear/velocity.
    playGlide(intensity = 0.5) {
        if (!this.initialized) return;

        const now = this.ctx.currentTime;
        const amt = Math.max(0.1, Math.min(1, intensity));
        const dur = 0.09;

        const src = this.ctx.createBufferSource();
        src.buffer = this._noiseBuffer();

        // Band-pass centre rises with speed -> a faster scrape sounds brighter/thinner.
        const band = this.ctx.createBiquadFilter();
        band.type = 'bandpass';
        band.frequency.setValueAtTime(1200 + amt * 2600, now); // 1.2k - 3.8k Hz
        band.Q.setValueAtTime(0.7, now); // wide, so it reads as abrasive noise not a pitch

        // High-pass above the band strips any low-end rumble, keeping it thin.
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(700, now);

        const gainNode = this.ctx.createGain();
        gainNode.gain.setValueAtTime(0.0001, now);
        gainNode.gain.exponentialRampToValueAtTime(0.04 + amt * 0.04, now + 0.008);
        gainNode.gain.exponentialRampToValueAtTime(0.0001, now + dur);

        src.connect(band);
        band.connect(hp);
        hp.connect(gainNode);
        gainNode.connect(this.master);

        src.start(now);
        src.stop(now + dur);
    }

    // Diegetic: the system EXTRUDING quarantine walls into existence (score 10).
    // A rising pitch sweep (barriers growing) capped by a bright "lock" click as
    // they snap into place. The opposite gesture to the descending death drone.
    playMaterialize() {
        if (!this.initialized) return;

        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(120, now);
        osc.frequency.exponentialRampToValueAtTime(900, now + 0.22); // walls extruding
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(0.14, now + 0.05);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
        osc.connect(g); g.connect(this.master);
        osc.start(now); osc.stop(now + 0.3);

        // Bright click: the barriers locking into place.
        const click = this.ctx.createOscillator();
        click.type = 'square';
        click.frequency.setValueAtTime(1400, now + 0.22);
        const cg = this.ctx.createGain();
        cg.gain.setValueAtTime(0.0001, now + 0.22);
        cg.gain.exponentialRampToValueAtTime(0.08, now + 0.23);
        cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
        click.connect(cg); cg.connect(this.master);
        click.start(now + 0.22); click.stop(now + 0.3);
    }

    // Diegetic: corrupted Data BITING into you on Glitch contact (you usually
    // survive, losing segments) — a short harsh dissonant gnash + noise scratch,
    // deliberately NOT the death drone.
    playCorruptHit() {
        if (!this.initialized) return;

        const now = this.ctx.currentTime;
        const dur = 0.18;
        const osc1 = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        osc1.type = 'sawtooth'; osc2.type = 'square';
        osc1.frequency.setValueAtTime(240, now);
        osc1.frequency.exponentialRampToValueAtTime(90, now + dur);
        osc2.frequency.setValueAtTime(240 * 1.06, now); // dissonant detune -> harsh
        osc2.frequency.exponentialRampToValueAtTime(95, now + dur);

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(600, now);
        filter.Q.setValueAtTime(3, now);

        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(0.16, now + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

        // Noise scratch transient on the bite.
        const noise = this.ctx.createBufferSource();
        noise.buffer = this._noiseBuffer();
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.12, now);
        ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);

        osc1.connect(filter); osc2.connect(filter); filter.connect(g); g.connect(this.master);
        noise.connect(ng); ng.connect(this.master);
        osc1.start(now); osc2.start(now); noise.start(now);
        osc1.stop(now + dur); osc2.stop(now + dur); noise.stop(now + 0.05);
    }

    // Diegetic: 2-Bit yanking you back when you try to abandon him — a soft
    // rubber-band tug (bend down, spring back). Nobody dies; nothing terminates.
    playDenied() {
        if (!this.initialized) return;

        const now = this.ctx.currentTime;
        const dur = 0.16;
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(300, now);
        osc.frequency.linearRampToValueAtTime(180, now + 0.06); // tug down
        osc.frequency.linearRampToValueAtTime(240, now + dur);  // spring back
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(0.09, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        osc.connect(g); g.connect(this.master);
        osc.start(now); osc.stop(now + dur);
    }

    // Diegetic: the violent IMPACT of ramming through the quarantine wall — a
    // filtered noise burst (debris) over a low thud, not a process termination.
    playCrash() {
        if (!this.initialized) return;

        const now = this.ctx.currentTime;
        const dur = 0.35;

        const noise = this.ctx.createBufferSource();
        noise.buffer = this._noiseBuffer();
        noise.loop = true; // fill the full crash duration
        const nf = this.ctx.createBiquadFilter();
        nf.type = 'lowpass';
        nf.frequency.setValueAtTime(2000, now);
        nf.frequency.exponentialRampToValueAtTime(200, now + dur); // debris settling
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.3, now);
        ng.gain.exponentialRampToValueAtTime(0.0001, now + dur);

        const thud = this.ctx.createOscillator();
        thud.type = 'sine';
        thud.frequency.setValueAtTime(120, now);
        thud.frequency.exponentialRampToValueAtTime(45, now + 0.2);
        const tg = this.ctx.createGain();
        tg.gain.setValueAtTime(0.0001, now);
        tg.gain.exponentialRampToValueAtTime(0.25, now + 0.01);
        tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);

        noise.connect(nf); nf.connect(ng); ng.connect(this.master);
        thud.connect(tg); tg.connect(this.master);
        noise.start(now); noise.stop(now + dur);
        thud.start(now); thud.stop(now + 0.25);
    }

    // Diegetic: subterranean piston thud from Localhost's Data Mine once miners are
    // working down the shaft. Muffled low-end drop + metallic hoist click, tempo-locked
    // by the caller to Cadenza's 88 BPM and paired visually with the lift cage (§2.6).
    playMineThud(miners = 1) {
        if (!this.initialized) return;
        const now = this.ctx.currentTime;
        const m = Math.max(1, Math.min(5, miners));
        const level = 0.05 + 0.01 * m;

        const osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(76 + m * 3, now);
        osc.frequency.exponentialRampToValueAtTime(34, now + 0.16);
        const og = this.ctx.createGain();
        og.gain.setValueAtTime(0.0001, now);
        og.gain.exponentialRampToValueAtTime(level, now + 0.012);
        og.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);

        const clank = this.ctx.createBufferSource();
        clank.buffer = this._noiseBuffer();
        const cf = this.ctx.createBiquadFilter();
        cf.type = 'bandpass';
        cf.frequency.setValueAtTime(240, now);
        cf.Q.setValueAtTime(4, now);
        const cg = this.ctx.createGain();
        cg.gain.setValueAtTime(0.0001, now);
        cg.gain.exponentialRampToValueAtTime(level * 0.45, now + 0.006);
        cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);

        osc.connect(og); og.connect(this.master);
        clank.connect(cf); cf.connect(cg); cg.connect(this.master);
        osc.start(now); osc.stop(now + 0.19);
        clank.start(now); clank.stop(now + 0.07);
    }

    // Diegetic: Cadenza's distant singing bleeding through the sealed sectors — a
    // soft, pretty two-note vocal motif with a singer's vibrato. Unlike every harsh
    // system voice, this one is MUSICAL on purpose: she's a person, not a process.
    // A sonar-style homing beacon (the closer you are the more often Game re-triggers
    // it). `proximity` in (0, 1]: louder, brighter and less muffled the nearer you
    // get — 1 == you're in her sector.
    playCadenzaSong(proximity = 0.5) {
        if (!this.initialized) return;

        const now = this.ctx.currentTime;
        const p = Math.max(0.05, Math.min(1, proximity));

        // A gentle rising minor-third motif (two sung notes). The PITCH is constant;
        // only clarity and volume track distance, so you read "warmer" by ear.
        const notes = [523.25, 622.25]; // C5 -> Eb5
        const noteDur = 0.34;

        // Distance muffles her: a low-pass that opens as you approach (far = boxy and
        // faint, near = clear and present).
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(500 + p * 3500, now); // ~500Hz far -> ~4kHz near
        lp.Q.setValueAtTime(0.7, now);
        lp.connect(this.master);

        notes.forEach((freq, i) => {
            const t0 = now + i * noteDur;
            const osc = this.ctx.createOscillator();
            osc.type = 'triangle'; // soft, voice-like
            osc.frequency.setValueAtTime(freq, t0);

            // Vibrato — a singer's wavering pitch, wider the closer you can hear her.
            const vib = this.ctx.createOscillator();
            vib.type = 'sine';
            vib.frequency.setValueAtTime(5.5, t0);
            const vibDepth = this.ctx.createGain();
            vibDepth.gain.setValueAtTime(4 + p * 4, t0);
            vib.connect(vibDepth);
            vibDepth.connect(osc.frequency);

            const g = this.ctx.createGain();
            const peak = 0.015 + p * 0.06; // faint when far, present when near
            g.gain.setValueAtTime(0.0001, t0);
            g.gain.exponentialRampToValueAtTime(peak, t0 + 0.06);
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + noteDur);

            osc.connect(g);
            g.connect(lp);
            osc.start(t0); osc.stop(t0 + noteDur);
            vib.start(t0); vib.stop(t0 + noteDur);
        });
    }

    // Diegetic: the Topology Scanner catching a hidden weak point as your mass sweeps
    // the wall — a clean two-tone sonar "bloop" (rising), deliberately musical and
    // distinct from the abrasive wall-scrape / corruption wub so a detection is
    // unmistakable (and doubles the visual sonar outline for a11y).
    playScannerPing() {
        if (!this.initialized) return;
        const now = this.ctx.currentTime;
        const freqs = [660, 990]; // rising interval
        freqs.forEach((f, i) => {
            const t0 = now + i * 0.08;
            const osc = this.ctx.createOscillator();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(f, t0);
            const g = this.ctx.createGain();
            g.gain.setValueAtTime(0.0001, t0);
            g.gain.exponentialRampToValueAtTime(0.08, t0 + 0.01);
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.14);
            osc.connect(g); g.connect(this.master);
            osc.start(t0); osc.stop(t0 + 0.14);
        });
    }

    // Diegetic: a partial hit on a weak wall — a sharp fracture crackle, lighter
    // than the full breach (playCrash). Sub-max ramming chips the barrier.
    playCrack() {
        if (!this.initialized) return;

        const now = this.ctx.currentTime;
        const dur = 0.12;
        const noise = this.ctx.createBufferSource();
        noise.buffer = this._noiseBuffer();
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1800, now);
        bp.Q.setValueAtTime(1.2, now);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.2, now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        noise.connect(bp); bp.connect(g); g.connect(this.master);
        noise.start(now); noise.stop(now + dur);
    }

    // Diegetic: a single TUNED note struck during Cadenza's DA CAPO Encore — the game's
    // first musical pitches (every prior SFX is atonal). A clean square-wave tone from a
    // rising C-major-pentatonic scale, ringing out ~0.5s so a held chord accumulates.
    // `index` selects the scale degree (0..7 around her 8-node ring).
    playEncoreNote(index = 0) {
        if (!this.initialized) return;
        const scale = [523.25, 587.33, 659.25, 783.99, 880.00, 1046.50, 1174.66, 1318.51]; // C5 D5 E5 G5 A5 C6 D6 E6
        const f = scale[((index % scale.length) + scale.length) % scale.length];
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        osc.type = 'square';
        osc.frequency.setValueAtTime(f, now);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(0.09, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.5); // rings out — the "sustain"
        osc.connect(g); g.connect(this.master);
        osc.start(now); osc.stop(now + 0.5);
    }

    // ---- The layered soundtrack (Cadenza's theme) --------------------------------------
    // Plays THEME_CHANNELS (the shared note-data — same as the WAV demos) via a lookahead
    // scheduler, gating channels by the current music layer: 1 = bass groove (the Locked
    // Groove), 2 = + arpeggiated pulse, 3 = + melody + percussion (full symphony). Layer
    // changes take effect within the ~0.5s lookahead. Idempotent; no-op before init.
    setMusicLayer(layer) {
        this._musicLayer = Math.max(0, Math.min(3, layer | 0));
        if (this._musicLayer <= 0) { this.stopMusic(); return; }
        if (this.initialized && !this._music) this._startMusic();
    }
    // Back-compat aliases (the design's "Layer 1" language / older callers).
    startMusicLayer1() { this.setMusicLayer(Math.max(1, this._musicLayer || 0)); }
    stopMusicLayer() { this.stopMusic(); }

    // Cadenza Studio 07 Soundboard controls (BL-030 — safe before init).
    setMusicStemMode(mode = 0) {
        this._stemMode = mode;
        if (this._stemMode === 3) return;
        if (this.initialized && !this._music && ((this._musicLayer || 0) > 0 || mode === 2)) {
            this._startMusic();
        }
    }
    setMusicTimbre(mode = 'studio') {
        this._timbre = (mode === 'velvet' || mode === 'brass') ? mode : 'studio';
    }
    setMusicMix(scale = 1.0) {
        this._mixScale = Math.max(0.1, Math.min(2.0, Number(scale) || 1.0));
    }

    _channelAudible(layer) {
        const base = this._musicLayer || 0;
        if (base <= 0) return false;
        if (this._stemMode === 3) return false;             // Groove Muted (standby)
        if (this._stemMode === 1) return layer === 1;       // Bassline Stem Solo
        if (this._stemMode === 2) return layer <= 3;        // Studio 3-Stem Master
        return layer <= base;                               // Standard unlocked layers
    }

    _startMusic() {
        if (!this.initialized || this._music) return;
        const spb = 60 / BPM;
        const loopLen = LOOP_BEATS * spb;
        const channels = THEME_CHANNELS.map(ch => {
            const events = []; let t = 0;
            for (const [note, beats] of ch.seq) { if (note != null) events.push({ off: t, dur: beats * spb, note }); t += beats * spb; }
            return { synth: ch, events, idx: 0, loop: 0 };
        }).filter(c => c.events.length);
        const m = { loopLen, channels, loopBase: this.ctx.currentTime + 0.15, timer: null, voices: [] };
        const absOf = (c) => m.loopBase + c.loop * loopLen + c.events[c.idx].off;
        const schedule = () => {
            if (!this.ctx) return;
            const now = this.ctx.currentTime;
            m.voices = m.voices.filter(v => v.end > now); // prune finished voices
            const ahead = now + 1.0; // > the ~1s background-tab setInterval throttle, so no gap forms
            for (const c of m.channels) {
                while (absOf(c) < ahead) {
                    const t0 = absOf(c);
                    // Skip events already in the past (e.g. after a backgrounded tab throttled the
                    // timer) — resync to the next future beat instead of dumping the whole backlog.
                    if (t0 >= now - 0.02 && this._channelAudible(c.synth.layer)) {
                        this._playThemeNote(c.synth, t0, c.events[c.idx].dur, c.events[c.idx].note, m);
                    }
                    c.idx++;
                    if (c.idx >= c.events.length) { c.idx = 0; c.loop++; }
                }
            }
        };
        schedule();
        m.timer = setInterval(schedule, 200);
        this._music = m;
    }

    // Band-limited pulse wave of the given duty (native 'square' is a fixed 50%). Cached.
    _pulseWave(duty) {
        this._pw = this._pw || {};
        const key = duty.toFixed(3);
        if (this._pw[key]) return this._pw[key];
        const M = 1024, N = 48;
        const real = new Float32Array(N), imag = new Float32Array(N);
        for (let n = 1; n < N; n++) {
            let re = 0, im = 0;
            for (let i = 0; i < M; i++) {
                const s = (i / M < duty) ? 1 : -1;
                const ph = 2 * Math.PI * n * i / M;
                re += s * Math.cos(ph); im -= s * Math.sin(ph);
            }
            real[n] = (2 / M) * re; imag[n] = (2 / M) * im;
        }
        this._pw[key] = this.ctx.createPeriodicWave(real, imag);
        return this._pw[key];
    }

    _playThemeNote(synth, t0, dur, note, m) {
        if (synth.type === 'noise') { this._percNote(note, t0, m); return; }
        const osc = this.ctx.createOscillator();
        if (this._timbre === 'velvet') {
            osc.type = synth.layer === 1 ? 'sine' : 'triangle';
        } else if (this._timbre === 'brass') {
            osc.type = synth.layer === 1 ? 'sawtooth' : 'square';
        } else if (synth.type === 'pulse') {
            osc.setPeriodicWave(this._pulseWave(synth.duty));
        } else {
            osc.type = 'triangle';
        }
        const f = noteFreq(note);
        osc.frequency.setValueAtTime(f, t0);
        const e = synth.env || {};
        let a = e.a || 0.01, d = e.d || 0.06, r = e.r || 0.06;
        const s = (e.s == null ? 0.7 : e.s);
        // Keep A+D+R within the note so the gain automation stays strictly in time order for
        // ANY duration (a very short note just compresses the envelope) — no out-of-order jumps.
        if (a + d + r > dur) { const k = dur / (a + d + r + 1e-6); a *= k; d *= k; r *= k; }
        const mix = this._mixScale ?? 1.0;
        const peak = Math.max(0.0001, synth.vol * mix), sus = Math.max(0.0001, peak * s);
        const tD = t0 + a + d, tR = t0 + dur - r;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(peak, t0 + a);
        g.gain.exponentialRampToValueAtTime(sus, tD);
        if (tR > tD) g.gain.setValueAtTime(sus, tR); // hold sustain
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(g); g.connect(this.master);
        osc.start(t0); osc.stop(t0 + dur + 0.05);
        m.voices.push({ osc, g, end: t0 + dur + 0.05 });
        if (synth.vib) {
            const lfo = this.ctx.createOscillator();
            lfo.type = 'sine'; lfo.frequency.setValueAtTime(synth.vib.rate, t0);
            const lg = this.ctx.createGain(); lg.gain.setValueAtTime(f * synth.vib.depth, t0);
            lfo.connect(lg); lg.connect(osc.frequency);
            lfo.start(t0); lfo.stop(t0 + dur + 0.05);
            m.voices.push({ osc: lfo, g: lg, end: t0 + dur + 0.05 });
        }
    }

    _percNote(hit, t0, m) {
        const isK = hit === 'k';
        const len = isK ? 0.11 : 0.03;
        const mix = this._mixScale ?? 1.0;
        if (isK) {
            const osc = this.ctx.createOscillator();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(120, t0);
            osc.frequency.exponentialRampToValueAtTime(45, t0 + len);
            const g = this.ctx.createGain();
            g.gain.setValueAtTime(Math.max(0.0001, 0.12 * mix), t0);
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
            osc.connect(g); g.connect(this.master);
            osc.start(t0); osc.stop(t0 + len + 0.02);
            m.voices.push({ osc, g, end: t0 + len + 0.02 });
        } else {
            const src = this.ctx.createBufferSource();
            src.buffer = this._noiseBuffer();
            const hp = this.ctx.createBiquadFilter();
            hp.type = 'highpass'; hp.frequency.setValueAtTime(6000, t0);
            const g = this.ctx.createGain();
            g.gain.setValueAtTime(Math.max(0.0001, 0.05 * mix), t0);
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
            src.connect(hp); hp.connect(g); g.connect(this.master);
            src.start(t0); src.stop(t0 + len + 0.02);
            m.voices.push({ osc: src, g, end: t0 + len + 0.02 });
        }
    }

    // Stop the soundtrack: halt scheduling and fast-fade any sounding/scheduled voices.
    stopMusic() {
        this._musicLayer = 0;
        if (!this._music) return;
        clearInterval(this._music.timer);
        const now = this.ctx ? this.ctx.currentTime : 0;
        for (const v of this._music.voices) {
            try {
                v.g.gain.cancelScheduledValues(now);
                v.g.gain.setValueAtTime(Math.max(0.0001, v.g.gain.value || 0.0001), now);
                v.g.gain.exponentialRampToValueAtTime(0.0001, now + 0.10);
                v.osc.stop(now + 0.12);
            } catch (e) { /* already stopped */ }
        }
        this._music = null;
    }

    // The Void Ambient — a soft, looping Am-F-C-G pad + bass, scheduled one chord at a time
    // via a lookahead timer. Cadenza's "somber piece": plays under the title screen once the
    // Encore is done. Idempotent; no-ops before init (needs a user gesture). stopVoidAmbient() ends it.
    startVoidAmbient() {
        if (!this.initialized || this._ambient) return;
        const CHORDS = [
            { bass: 110.00, pad: [220.00, 329.63] }, // Am
            { bass: 87.31,  pad: [174.61, 261.63] }, // F
            { bass: 65.41,  pad: [130.81, 196.00] }, // C
            { bass: 98.00,  pad: [196.00, 293.66] }, // G
        ];
        const DUR = 2.2; // seconds per chord
        const amb = { i: 0, next: this.ctx.currentTime + 0.06, timer: null, voices: [] };
        const schedule = () => {
            if (!this.ctx) return;
            const now = this.ctx.currentTime;
            amb.voices = amb.voices.filter(v => v.end > now); // prune finished voices
            while (amb.next < now + 1.0) { // > the ~1s background-tab throttle, so no gap forms
                if (amb.next >= now - 0.05) this._ambientChord(CHORDS[amb.i % CHORDS.length], amb.next, DUR, amb); // skip past-due
                amb.next += DUR;
                amb.i++;
            }
        };
        schedule();
        amb.timer = setInterval(schedule, 200);
        this._ambient = amb;
    }
    _ambientChord(c, t0, dur, amb) {
        const voice = (freq, peak) => {
            const osc = this.ctx.createOscillator();
            osc.type = 'triangle'; // soft pad
            osc.frequency.setValueAtTime(freq, t0);
            const g = this.ctx.createGain();
            g.gain.setValueAtTime(0.0001, t0);
            g.gain.exponentialRampToValueAtTime(peak, t0 + 0.6);   // slow swell
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur); // release
            osc.connect(g); g.connect(this.master);
            osc.start(t0); osc.stop(t0 + dur + 0.05);
            amb.voices.push({ osc, g, end: t0 + dur + 0.05 });
        };
        voice(c.bass, 0.06);
        for (const f of c.pad) voice(f, 0.035);
    }
    // End the ambient: stop scheduling AND fast-fade any voice already sounding or scheduled,
    // so no chord swells in after a run has begun.
    stopVoidAmbient() {
        if (!this._ambient) return;
        clearInterval(this._ambient.timer);
        const now = this.ctx ? this.ctx.currentTime : 0;
        for (const v of this._ambient.voices) {
            try {
                v.g.gain.cancelScheduledValues(now);
                v.g.gain.setValueAtTime(Math.max(0.0001, v.g.gain.value || 0.0001), now);
                v.g.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
                v.osc.stop(now + 0.14);
            } catch (e) { /* already stopped */ }
        }
        this._ambient = null;
    }
}
