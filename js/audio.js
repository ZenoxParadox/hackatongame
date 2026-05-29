// audio.js — 100% procedural Web Audio. No asset files. Chiptune music + SFX.
var Audio8 = (function () {
  var ctx = null;
  var master = null;
  var musicGain = null;
  var sfxGain = null;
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
    musicGain.gain.value = 0.18;
    musicGain.connect(master);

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

  // --- background music: a calm synthwave-ish loop ---
  // Notes in Hz. A minor-ish progression, arpeggio + bass.
  var BASS = [110, 110, 87.31, 98]; // A2 A2 F2 G2  (per bar)
  var ARP = [
    [220, 261.63, 329.63, 392],   // Am
    [220, 261.63, 329.63, 392],
    [174.61, 220, 261.63, 349.23],// F
    [196, 246.94, 293.66, 392]    // G
  ];
  var STEP_MS = 200; // 16th-ish

  function tick() {
    if (!ctx) return;
    var bar = Math.floor(step / 4) % 4;
    var beat = step % 4;
    // bass on each beat
    tone(BASS[bar], 0.22, 'triangle', musicGain, 0.55, null, 0);
    // arpeggio
    var arp = ARP[bar][beat];
    tone(arp, 0.16, 'square', musicGain, 0.30, null, 0);
    // sparkle on top occasionally
    if (beat === 2) tone(ARP[bar][1] * 2, 0.12, 'square', musicGain, 0.12, null, 0.1);
    step = (step + 1) % 16;
  }

  function startMusic() {
    if (!ctx || musicTimer) return;
    step = 0;
    tick();
    musicTimer = setInterval(tick, STEP_MS);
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
