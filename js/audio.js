// audio.js — 100% procedural Web Audio. No asset files. Chiptune music + SFX.
var Audio8 = (function () {
  var ctx = null;
  var master = null;
  var musicGain = null;
  var sfxGain = null;
  var drumGain = null;
  var padGain = null;
  var muted = Store.isMuted();
  var musicTimer = null;
  var step = 0;

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    var AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.9;
    master.connect(ctx.destination);

    musicGain = ctx.createGain();
    musicGain.gain.value = 0.16;
    musicGain.connect(master);

    padGain = ctx.createGain();
    padGain.gain.value = 0.09;
    padGain.connect(master);

    drumGain = ctx.createGain();
    drumGain.gain.value = 0.35;
    drumGain.connect(master);

    sfxGain = ctx.createGain();
    sfxGain.gain.value = 0.5;
    sfxGain.connect(master);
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
    win: function () {
      var seq = [523, 659, 784, 1047, 1319];
      for (var i = 0; i < seq.length; i++) tone(seq[i], 0.18, 'square', sfxGain, 0.3, null, i * 0.09);
      tone(1568, 0.4, 'triangle', sfxGain, 0.25, null, seq.length * 0.09);
    }
  };

  function play(name) { if (ctx && SFX[name]) SFX[name](); }

  // --- two distinct background themes: one for menus, one for gameplay ---
  // 16-step loops (4 chords x 4 beats). Each theme is one coherent piece.
  var THEMES = {
    // MENU: slow, dreamy, pad-forward with a soft high lead. Am - F - C - G.
    menu: {
      step: 185,
      bass:  [55, 43.65, 65.41, 49],            // A1 F1 C2 G1
      chord: [[220, 261.63, 329.63],            // Am
              [174.61, 220, 261.63],            // F
              [261.63, 329.63, 392.00],         // C
              [196.00, 246.94, 293.66]],        // G
      arp: [0, 2, 1, 2], kick: [1, 0, 0, 0], hat: 'off', pad: true, lead: true
    },
    // GAME: faster, steadier groove, four-on-floor-ish + hats, no lead. Am - F - G - Am.
    game: {
      step: 120,
      bass:  [55, 43.65, 49, 55],               // A1 F1 G1 A1
      chord: [[220, 261.63, 329.63],            // Am
              [174.61, 220, 261.63],            // F
              [196.00, 246.94, 293.66],         // G
              [220, 261.63, 329.63]],           // Am
      arp: [0, 1, 2, 1], kick: [1, 0, 1, 0], hat: 'all', pad: true, lead: false
    }
  };
  var currentTheme = 'menu';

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
    var T = THEMES[currentTheme];
    var ci = Math.floor(step / 4) % 4;   // chord index (one per group of 4 steps)
    var beat = step % 4;

    // drums
    if (T.kick[beat]) kick(0);
    if (T.hat === 'all') hat(0, beat === 0 ? 0.10 : 0.16);
    else if (T.hat === 'back' && (beat === 1 || beat === 3)) hat(0, 0.14);

    // bass: root on the beat, octave pulse on the &
    if (beat === 0) tone(T.bass[ci], 0.26, 'triangle', musicGain, 0.6);
    if (beat === 2) tone(T.bass[ci] * 2, 0.14, 'triangle', musicGain, 0.28);

    // arpeggio (square, the retro lead voice)
    tone(T.chord[ci][T.arp[beat]], 0.14, 'square', musicGain, 0.26);

    // pad on each chord change
    if (beat === 0 && T.pad) pad(T.chord[ci]);

    // soft high lead (menu theme only)
    if (T.lead && beat === 0) tone(T.chord[ci][2] * 2, 0.6, 'triangle', musicGain, 0.13);
    if (T.lead && beat === 3) tone(T.chord[ci][1] * 2, 0.22, 'square', musicGain, 0.09, null, 0.06);

    step = (step + 1) % 16;
  }

  // start (or switch to) a theme: 'menu' or 'game'
  function startMusic(theme) {
    theme = theme || currentTheme;
    if (!ctx) { currentTheme = theme; return; }
    if (musicTimer && theme === currentTheme) return; // already playing this one
    currentTheme = theme;
    if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
    step = 0;
    tick();
    musicTimer = setInterval(tick, THEMES[theme].step);
  }
  function stopMusic() { if (musicTimer) { clearInterval(musicTimer); musicTimer = null; } }

  function setMuted(m) {
    muted = m; Store.setMuted(m);
    if (master) master.gain.value = m ? 0 : 0.9;
  }
  function toggleMute() { setMuted(!muted); return muted; }

  return {
    init: init, play: play,
    startMusic: startMusic, stopMusic: stopMusic,
    setMuted: setMuted, toggleMute: toggleMute,
    isMuted: function () { return muted; }
  };
})();
