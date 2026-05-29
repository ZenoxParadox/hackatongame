// audio.js — 100% procedural Web Audio. No asset files. Chiptune music + SFX.
var Audio8 = (function () {
  var ctx = null;
  var master = null;
  var musicGain = null;
  var sfxGain = null;
  var drumGain = null;
  var padGain = null;
  var musicOn = Store.musicOn();
  var sfxOn = Store.sfxOn();
  var musicTimer = null;
  var step = 0;

  // base levels for each bus (0 = muted)
  var LVL = { music: 0.16, pad: 0.09, drum: 0.35, sfx: 0.5 };

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    var AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);

    musicGain = ctx.createGain(); musicGain.connect(master);
    padGain = ctx.createGain(); padGain.connect(master);
    drumGain = ctx.createGain(); drumGain.connect(master);
    sfxGain = ctx.createGain(); sfxGain.connect(master);
    applyLevels();
  }

  function applyLevels() {
    if (!ctx) return;
    musicGain.gain.value = musicOn ? LVL.music : 0;
    padGain.gain.value = musicOn ? LVL.pad : 0;
    drumGain.gain.value = musicOn ? LVL.drum : 0;
    sfxGain.gain.value = sfxOn ? LVL.sfx : 0;
  }

  // --- one-shot tone helper ---
  function tone(freq, dur, type, gainNode, vol, slideTo, delay) {
    if (!ctx) return;
    var t0 = ctx.currentTime + (delay || 0);
    var osc = ctx.createOscillator();
    var g = ctx.createGain();
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.3, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(gainNode || sfxGain);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol) {
    if (!ctx) return;
    var t0 = ctx.currentTime;
    var n = Math.floor(ctx.sampleRate * dur);
    var buf = ctx.createBuffer(1, n, ctx.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    var src = ctx.createBufferSource(); src.buffer = buf;
    var g = ctx.createGain(); g.gain.value = vol || 0.3;
    var f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 800;
    src.connect(f); f.connect(g); g.connect(sfxGain);
    src.start(t0);
  }

  // --- SFX ---
  var SFX = {
    blip:    function () { tone(660, 0.06, 'square', sfxGain, 0.25); },
    toggle:  function () { tone(440, 0.05, 'square', sfxGain, 0.25, 880); },
    place:   function () { tone(180, 0.10, 'triangle', sfxGain, 0.35, 90); },
    connect: function () { tone(520, 0.05, 'square', sfxGain, 0.3); tone(780, 0.07, 'square', sfxGain, 0.2, null, 0.05); },
    cut:     function () { tone(200, 0.08, 'sawtooth', sfxGain, 0.25, 80); noise(0.08, 0.12); },
    error:   function () { tone(140, 0.22, 'sawtooth', sfxGain, 0.3, 70); },
    hover:   function () { tone(900, 0.03, 'square', sfxGain, 0.12); },
    // cinematic explosion
    boom: function () {
      tone(120, 0.45, 'sine', sfxGain, 0.55, 38);
      tone(70, 0.5, 'sawtooth', sfxGain, 0.4, 30);
      noise(0.45, 0.5);
    },
    // dragon roar — big "RRRAAAWWR": growl down, then a snarl up, gritty + loud
    roar: function () {
      tone(150, 0.5, 'sawtooth', sfxGain, 0.7, 60);          // growl down
      tone(95, 0.55, 'sawtooth', sfxGain, 0.6, 52);
      tone(58, 0.6, 'square', sfxGain, 0.45, 46);            // sub-rumble
      tone(80, 0.55, 'sawtooth', sfxGain, 0.65, 230, 0.45);  // snarl rising (delayed)
      tone(130, 0.45, 'square', sfxGain, 0.5, 340, 0.48);
      noise(0.6, 0.5);
      noise(0.45, 0.35);
    },
    // verdict when a RUN finishes with failures — a descending "wah-wah", distinct
    // from the short per-case buzz
    fail: function () {
      tone(311.13, 0.20, 'square', sfxGain, 0.30, 277.18);          // Eb -> Db
      tone(233.08, 0.50, 'sawtooth', sfxGain, 0.32, 174.61, 0.20);  // Bb -> F, longer
    },
    win: function () {
      var seq = [523, 659, 784, 1047, 1319];
      for (var i = 0; i < seq.length; i++) tone(seq[i], 0.18, 'square', sfxGain, 0.3, null, i * 0.09);
      tone(1568, 0.4, 'triangle', sfxGain, 0.25, null, seq.length * 0.09);
    }
  };

  function play(name) { if (ctx && SFX[name]) SFX[name](); }

  // --- ONE continuous background tune: a composed 8-bar chiptune melody ---
  // staccato square "pings" with rests for phrasing (Mario-ish), bouncing bass,
  // light drums. 128 sixteenth-steps (~19s loop) so it's long & varied.
  var STEP_MS = 150;
  var N = { r: null,
    B3: 246.94, C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.00,
    A4: 440, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99 };
  var R = null;
  // phrase A — rising, over Am - F - C - G
  var barA1 = [N.E4, R, N.A4, R, N.C5, R, N.B4, R, N.A4, R, N.G4, R, N.A4, R, R, R];
  var barA2 = [N.F4, R, N.A4, R, N.C5, R, N.A4, R, N.F4, R, N.E4, R, N.F4, R, R, R];
  var barA3 = [N.G4, R, N.C5, R, N.E5, R, N.D5, R, N.C5, R, N.G4, R, N.E4, R, R, R];
  var barA4 = [N.D4, R, N.G4, R, N.B4, R, N.A4, R, N.G4, R, N.D4, R, N.G4, R, R, R];
  // phrase B — descending, over Am - G - F - E
  var barB1 = [N.A4, R, N.E4, R, N.A4, R, N.C5, R, N.B4, R, N.A4, R, N.E4, R, R, R];
  var barB2 = [N.G4, R, N.D4, R, N.G4, R, N.B4, R, N.A4, R, N.G4, R, N.D4, R, R, R];
  var barB3 = [N.F4, R, N.C4, R, N.F4, R, N.A4, R, N.G4, R, N.F4, R, N.C4, R, R, R];
  var barB4 = [N.E4, R, N.B3, R, N.E4, R, N.G4, R, N.B4, R, N.E4, R, N.E4, R, R, R];
  // phrase C — bright & high, over C - G - Am - F
  var barC1 = [N.C5, R, N.E5, R, N.G5, R, N.E5, R, N.C5, R, N.G4, R, N.C5, R, R, R];
  var barC2 = [N.D5, R, N.G5, R, N.B4, R, N.D5, R, N.G4, R, N.D5, R, N.G4, R, R, R];
  var barC3 = [N.A4, R, N.C5, R, N.E5, R, N.C5, R, N.A4, R, N.E4, R, N.A4, R, R, R];
  var barC4 = [N.F4, R, N.A4, R, N.C5, R, N.A4, R, N.F4, R, N.C5, R, N.F4, R, R, R];
  // FILL — 16th-note run (notes on EVERY step = twice as fast), launches the loop
  var barFILL = [N.A4, N.B4, N.C5, N.D5, N.E5, N.D5, N.C5, N.B4,
                 N.A4, N.G4, N.F4, N.E4, N.F4, N.G4, N.A4, N.B4];
  // 16 bars: A(4) + B(4) + C(4) + B-reprise(3) + FILL(1)  ~38s loop
  var MELODY = barA1.concat(barA2, barA3, barA4, barB1, barB2, barB3, barB4,
                            barC1, barC2, barC3, barC4, barB1, barB2, barB3, barFILL);
  // bass root per bar (16)
  var BASS_ROOTS = [55, 43.65, 65.41, 49, 55, 49, 43.65, 41.20,
                    65.41, 49, 55, 43.65, 55, 49, 43.65, 55];
  var FILL_BAR = 15;
  var TAIL = 3;                       // ~0.45s of silence after the fill, before looping
  var LOOP = 256 + TAIL;              // MELODY is 256 steps; the rest is the breath

  // soft kick: pitch-drop sine thump
  function kick(delay) {
    if (!ctx) return;
    var t0 = ctx.currentTime + (delay || 0);
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(135, t0);
    o.frequency.exponentialRampToValueAtTime(45, t0 + 0.12);
    g.gain.setValueAtTime(0.9, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.18);
    o.connect(g); g.connect(drumGain); o.start(t0); o.stop(t0 + 0.2);
  }
  // soft hi-hat: short filtered noise
  function hat(delay, vol) {
    if (!ctx) return;
    var t0 = ctx.currentTime + (delay || 0);
    var n = Math.floor(ctx.sampleRate * 0.03);
    var buf = ctx.createBuffer(1, n, ctx.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    var src = ctx.createBufferSource(); src.buffer = buf;
    var f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7000;
    var g = ctx.createGain(); g.gain.value = vol || 0.18;
    src.connect(f); f.connect(g); g.connect(drumGain); src.start(t0);
  }
  // sustained pad chord via lowpass-filtered detuned saws
  function pad(freqs) {
    if (!ctx) return;
    var t0 = ctx.currentTime;
    var f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400; f.Q.value = 2;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(1.0, t0 + 0.25);
    g.gain.linearRampToValueAtTime(0.0001, t0 + 1.9);
    f.connect(g); g.connect(padGain);
    for (var i = 0; i < freqs.length; i++) {
      var o = ctx.createOscillator(); o.type = 'sawtooth';
      o.frequency.value = freqs[i]; o.detune.value = (i - 1) * 6;
      o.connect(f); o.start(t0); o.stop(t0 + 2.0);
    }
  }

  function tick() {
    if (!ctx) return;
    // steps past the melody are the silent tail — play nothing, just count down
    if (step < MELODY.length) {
      var inBar = step % 16;       // position within the current bar
      var bar = Math.floor(step / 16) % 16;
      var beat = Math.floor(inBar / 4);
      var isFill = (bar === FILL_BAR);

      // drums: kick on downbeats, soft offbeat hats — fill bar adds a hat roll
      if (inBar === 0 || inBar === 8 || (isFill && inBar === 4) || (isFill && inBar === 12)) kick(0);
      if (isFill) { if (inBar % 2 === 1) hat(0, 0.12); }
      else if (inBar % 4 === 2) hat(0, 0.11);

      // bouncing bass: root - fifth - octave - fifth across the bar
      if (inBar % 4 === 0) {
        var root = BASS_ROOTS[bar];
        var bf = [root, root * 1.5, root * 2, root * 1.5][beat];
        tone(bf, 0.22, 'triangle', musicGain, 0.5);
      }

      // the melody: staccato square "pings". Fill bar = fast 16ths, no breath.
      var note = MELODY[step];
      if (note) {
        var dur = isFill ? 0.11 : (inBar === 12 ? 0.34 : 0.16);
        tone(note, dur, 'square', musicGain, 0.26);
      }
    }

    step = (step + 1) % LOOP;
  }

  // one continuous track — start once, never restart (so it plays nonstop)
  function startMusic() {
    if (!ctx || musicTimer) return;
    step = 0;
    tick();
    musicTimer = setInterval(tick, STEP_MS);
  }
  function stopMusic() { if (musicTimer) { clearInterval(musicTimer); musicTimer = null; } }

  function setMusicOn(b) { musicOn = !!b; Store.setMusicOn(musicOn); applyLevels(); }
  function setSfxOn(b) { sfxOn = !!b; Store.setSfxOn(sfxOn); applyLevels(); }
  function toggleMusic() { setMusicOn(!musicOn); return musicOn; }
  function toggleSfx() { setSfxOn(!sfxOn); return sfxOn; }

  return {
    init: init, play: play,
    startMusic: startMusic, stopMusic: stopMusic,
    setMusicOn: setMusicOn, setSfxOn: setSfxOn,
    toggleMusic: toggleMusic, toggleSfx: toggleSfx,
    isMusicOn: function () { return musicOn; },
    isSfxOn: function () { return sfxOn; }
  };
})();
