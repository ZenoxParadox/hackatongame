// game.js — state, input, screen flow, main loop.
var GAME = {
  state: { inputs: [], outputs: [], gates: [], wires: [] },
  level: null, levelIdx: 0,
  mode: 'idle',           // idle | dragNew | dragGate | wiring
  dragNew: null, dragGate: null, wiring: null,
  ptr: { x: 0, y: 0 }, downPos: { x: 0, y: 0 }, moved: false,
  pendingToggle: null,
  hoverGate: null, hoverPalette: -1,
  paletteCells: [],
  eval: null, verify: null,
  run: null, results: null,
  runBtnRect: null, resetBtnRect: null,
  timing: false, elapsed: 0, budgetMs: 90000, lastFrame: 0,
  cine: null,
  wasSolved: false, solvedShown: false,
  nextId: 1
};

function fmtTime(ms) {
  var s = Math.floor((ms || 0) / 1000);
  return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
}

function inRect(p, r) { return !!(r && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h); }
function doReset() {
  cancelRun();
  GAME.state.gates = []; GAME.state.wires = [];
  GAME.state.inputs.forEach(function (p) { p.value = false; });
  GAME.solvedShown = false; GAME.wasSolved = false;
  Audio8.play('cut'); recompute();
}

var canvas, ctx, dpr = 1;
var bgCanvas, bgCtx;
var howCanvas, howCtx;
var cineCanvas, cineCtx;

function $(id) { return document.getElementById(id); }
function show(id) {
  var screens = ['boot', 'cinematic', 'menu', 'how', 'levelselect', 'options', 'game'];
  for (var i = 0; i < screens.length; i++) $(screens[i]).classList.add('hidden');
  $(id).classList.remove('hidden');
}

// sync all music/SFX toggle buttons (Options menu + in-game HUD) to current state
function refreshAudioBtns() {
  var m = Audio8.isMusicOn(), s = Audio8.isSfxOn();
  function set(id, label, on) { var e = $(id); if (!e) return; e.textContent = label; e.classList.toggle('off', !on); }
  set('opt-music', 'MUSIC: ' + (m ? 'ON' : 'OFF'), m);
  set('opt-sfx', 'SOUND FX: ' + (s ? 'ON' : 'OFF'), s);
  set('btn-music', '♪ MUSIC ' + (m ? 'ON' : 'OFF'), m);
  set('btn-sfx', '♪ FX ' + (s ? 'ON' : 'OFF'), s);
}

// ---------- canvas sizing ----------
function resize() {
  if (!canvas) return;
  dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
  var w = canvas.clientWidth, h = canvas.clientHeight;
  canvas.width = Math.floor(w * dpr);
  canvas.height = Math.floor(h * dpr);
  if (GAME.level) layoutPins(w, h);
  if (bgCanvas) {
    bgCanvas.width = Math.floor(bgCanvas.clientWidth * dpr);
    bgCanvas.height = Math.floor(bgCanvas.clientHeight * dpr);
  }
  if (howCanvas) {
    howCanvas.width = Math.floor(howCanvas.clientWidth * dpr);
    howCanvas.height = Math.floor(howCanvas.clientHeight * dpr);
  }
  if (cineCanvas) {
    cineCanvas.width = Math.floor(cineCanvas.clientWidth * dpr);
    cineCanvas.height = Math.floor(cineCanvas.clientHeight * dpr);
  }
}

// ---------- abstract circuit-board wallpaper behind the menu ----------
var bgCells = null, bgcW = 0, bgcH = 0;
function buildBg(W, H) {
  bgcW = W; bgcH = H;
  var nodes = [], edges = [], grid = {};
  var sp = 92;
  var cols = Math.ceil(W / sp) + 1, rows = Math.ceil(H / sp) + 1;
  var r, cc;
  for (r = 0; r < rows; r++) for (cc = 0; cc < cols; cc++) {
    var node = {
      x: cc * sp + (Math.random() * 30 - 15),
      y: r * sp + (Math.random() * 30 - 15),
      pulse: Math.random() * 6.28, lit: Math.random() < 0.5
    };
    grid[cc + '_' + r] = node; nodes.push(node);
  }
  for (r = 0; r < rows; r++) for (cc = 0; cc < cols; cc++) {
    var a = grid[cc + '_' + r];
    var right = grid[(cc + 1) + '_' + r], down = grid[cc + '_' + (r + 1)];
    if (right && Math.random() < 0.7) edges.push({ a: a, b: right, live: Math.random() < 0.4, ph: Math.random() });
    if (down && Math.random() < 0.55) edges.push({ a: a, b: down, live: Math.random() < 0.4, ph: Math.random() });
  }
  bgCells = { nodes: nodes, edges: edges };
}
function drawTitle(now) {
  if (!bgCtx) return;
  var W = bgCanvas.clientWidth, H = bgCanvas.clientHeight;
  bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  bgCtx.clearRect(0, 0, W, H);
  if (!bgCells || bgcW !== W || bgcH !== H) buildBg(W, H);
  var c = bgCtx, i;
  c.save();
  c.globalAlpha = 0.13; // barely-there wallpaper, never competes with the UI
  // PCB-style orthogonal traces
  for (i = 0; i < bgCells.edges.length; i++) {
    var e = bgCells.edges[i], n1 = e.a, n2 = e.b;
    c.beginPath();
    c.moveTo(n1.x, n1.y); c.lineTo(n2.x, n1.y); c.lineTo(n2.x, n2.y); // L-shape
    c.lineWidth = 1.5;
    c.strokeStyle = e.live ? COL.cyan : COL.greenDim;
    c.shadowBlur = e.live ? 6 : 0; c.shadowColor = COL.cyan;
    c.stroke();
    if (e.live) {
      var t = ((now / 2600) + e.ph) % 1, px, py;
      if (t < 0.5) { px = n1.x + (n2.x - n1.x) * (t / 0.5); py = n1.y; }
      else { px = n2.x; py = n1.y + (n2.y - n1.y) * ((t - 0.5) / 0.5); }
      c.beginPath(); c.arc(px, py, 2, 0, 6.29);
      c.fillStyle = '#cffaff'; c.shadowBlur = 6; c.shadowColor = COL.cyan; c.fill();
    }
  }
  // tiny nodes, gently pulsing
  for (i = 0; i < bgCells.nodes.length; i++) {
    var nd = bgCells.nodes[i];
    var pulse = 0.5 + 0.5 * Math.sin(now / 700 + nd.pulse);
    c.globalAlpha = nd.lit ? (0.08 + 0.14 * pulse) : 0.06;
    c.fillStyle = nd.lit ? COL.cyan : COL.green;
    c.shadowBlur = nd.lit ? 6 * pulse : 0; c.shadowColor = COL.cyan;
    c.fillRect(nd.x - 2, nd.y - 2, 4, 4);
  }
  c.restore();
}

function W() { return canvas.clientWidth; }
function H() { return canvas.clientHeight; }

// ---------- over-the-top cinematic intro (it's a logic puzzle) ----------
var CINE_END = 21000;
function startCinematic() {
  show('cinematic');
  resize();
  GAME.cine = { start: null, prevE: -1 };
  FX.clear();
}
function endCinematic() {
  if (!GAME.cine) return;
  GAME.cine = null;
  FX.clear();
  gotoMenu();
}
function cineText(c, txt, cx, cy, size, alpha, color) {
  if (alpha <= 0.01) return;
  c.save(); c.globalAlpha = Math.min(1, alpha);
  c.font = size + "px 'PressStart', monospace";
  c.fillStyle = color || '#3bf08a'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.shadowBlur = 14; c.shadowColor = color || '#3bf08a';
  c.fillText(txt, cx, cy); c.restore();
}
// fade-in/out alpha across window [a,b]
function cineWin(e, a, b) {
  if (e < a || e > b) return 0;
  var f = 600;
  if (e < a + f) return (e - a) / f;
  if (e > b - f) return (b - e) / f;
  return 1;
}
function cineStars(c, W, H, now) {
  c.save();
  for (var i = 0; i < 90; i++) {
    var x = (i * 71) % W, y = (i * 127) % H;
    var tw = 0.4 + 0.6 * Math.abs(Math.sin(now / 600 + i));
    c.globalAlpha = tw * 0.55; c.fillStyle = '#9fecff';
    c.fillRect(x, y, 2, 2);
  }
  c.restore();
}
var DCOL = { body: '#ff2e88', edge: '#7a0f3f', glow: '#ff8fbe', far: '#b81e5e', jaw: '#c01f63', claw: '#ffd1e6' };
function cineWing(c, x, y, t, near) {
  var flap = Math.sin(t / 130);
  var up = -64 - flap * 34;
  c.save(); c.translate(x, y);
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(-26, up);
  c.lineTo(-68, up + 22 + flap * 12);
  c.lineTo(-98, up + 60);
  c.lineTo(-58, 6);
  c.lineTo(-18, 12);
  c.closePath();
  c.fillStyle = near ? DCOL.body : DCOL.far; c.globalAlpha = near ? 0.92 : 0.6;
  c.shadowBlur = 12; c.shadowColor = DCOL.body; c.fill(); c.globalAlpha = 1;
  c.strokeStyle = DCOL.edge; c.lineWidth = 2;
  [[-26, up], [-68, up + 22], [-98, up + 60]].forEach(function (p) {
    c.beginPath(); c.moveTo(0, 0); c.lineTo(p[0], p[1]); c.stroke();
  });
  c.restore();
}
function cineLeg(c, p) {
  var lx = p.x, ly = p.y + p.w - 2;
  c.save(); c.strokeStyle = DCOL.edge; c.lineWidth = 5; c.shadowBlur = 8; c.shadowColor = DCOL.body;
  c.beginPath(); c.moveTo(lx, ly); c.lineTo(lx - 7, ly + 22); c.lineTo(lx + 5, ly + 34); c.stroke();
  c.strokeStyle = DCOL.claw; c.lineWidth = 2; c.shadowBlur = 0;
  for (var k = -1; k <= 1; k++) { c.beginPath(); c.moveTo(lx + 5, ly + 34); c.lineTo(lx + 5 + k * 5, ly + 41); c.stroke(); }
  c.restore();
}
function cineHead(c, x, y, ang, t) {
  c.save(); c.translate(x, y); c.rotate(ang); c.shadowBlur = 14; c.shadowColor = DCOL.body;
  // upper skull + snout
  c.fillStyle = DCOL.body;
  c.beginPath(); c.moveTo(-16, -16); c.lineTo(34, -9); c.lineTo(46, -1); c.lineTo(16, 3); c.lineTo(-16, 9); c.closePath(); c.fill();
  c.strokeStyle = DCOL.edge; c.lineWidth = 2; c.stroke();
  // lower jaw (opens/closes)
  var open = 4 + (Math.sin(t / 200) + 1) * 7;
  c.fillStyle = DCOL.jaw;
  c.beginPath(); c.moveTo(-12, 8); c.lineTo(32, 1 + open); c.lineTo(12, 11 + open); c.lineTo(-14, 13); c.closePath(); c.fill(); c.stroke();
  // teeth
  c.fillStyle = '#fff'; c.shadowBlur = 0;
  for (var tx = 6; tx < 34; tx += 9) { c.beginPath(); c.moveTo(tx, 0); c.lineTo(tx + 3, 6); c.lineTo(tx + 6, 0); c.closePath(); c.fill(); }
  // horns
  c.fillStyle = DCOL.edge; c.shadowBlur = 8; c.shadowColor = DCOL.body;
  c.beginPath(); c.moveTo(-8, -13); c.lineTo(-26, -34); c.lineTo(-2, -15); c.closePath(); c.fill();
  c.beginPath(); c.moveTo(2, -13); c.lineTo(-12, -40); c.lineTo(8, -16); c.closePath(); c.fill();
  // eye
  c.fillStyle = '#fff'; c.shadowBlur = 12; c.shadowColor = '#fff';
  c.beginPath(); c.arc(7, -5, 3.4, 0, 6.29); c.fill();
  c.fillStyle = '#000'; c.shadowBlur = 0; c.beginPath(); c.arc(8, -5, 1.5, 0, 6.29); c.fill();
  // fire breath
  c.shadowBlur = 16; c.shadowColor = '#ffae00';
  for (var f = 0; f < 16; f++) {
    var fx = 46 + f * 10 + Math.random() * 7, fy = 4 + open * 0.5 + (Math.random() * 18 - 9);
    c.globalAlpha = 1 - f / 16; c.fillStyle = f < 8 ? '#ffea00' : '#ff7b00';
    c.beginPath(); c.arc(fx, fy, Math.max(1, 9 - f * 0.5), 0, 6.29); c.fill();
  }
  c.globalAlpha = 1; c.restore();
}
function cineDragon(c, hx, baseY, t) {
  c.save();
  var seg = 18, bodyLen = 380, pts = [];
  for (var i = 0; i <= seg; i++) {
    var u = i / seg;                       // 0 tail .. 1 head
    var x = hx - (1 - u) * bodyLen;
    var y = baseY + Math.sin(t / 280 + (1 - u) * 4.5) * 42 * (0.4 + 0.6 * (1 - u));
    var w = Math.max(3, 3 + 17 * Math.sin(u * Math.PI * 0.82 + 0.18));  // thin tail, thick neck
    pts.push({ x: x, y: y, w: w });
  }
  var sh = pts[Math.floor(seg * 0.78)];                 // shoulder
  cineWing(c, sh.x, sh.y - 4, t, false);                // far wing (behind body)
  // body ribbon
  c.beginPath();
  c.moveTo(pts[0].x, pts[0].y - pts[0].w);
  for (i = 1; i <= seg; i++) c.lineTo(pts[i].x, pts[i].y - pts[i].w);
  for (i = seg; i >= 0; i--) c.lineTo(pts[i].x, pts[i].y + pts[i].w);
  c.closePath();
  c.fillStyle = DCOL.body; c.shadowBlur = 16; c.shadowColor = DCOL.body; c.fill();
  c.strokeStyle = DCOL.edge; c.lineWidth = 2; c.shadowBlur = 0; c.stroke();
  // belly highlight
  c.beginPath();
  for (i = 0; i <= seg; i++) { var P = pts[i]; if (i === 0) c.moveTo(P.x, P.y + P.w * 0.4); else c.lineTo(P.x, P.y + P.w * 0.4); }
  c.strokeStyle = DCOL.glow; c.lineWidth = 2; c.globalAlpha = 0.5; c.stroke(); c.globalAlpha = 1;
  // back spikes
  c.fillStyle = DCOL.edge;
  for (i = 2; i <= seg - 1; i += 2) { var p = pts[i]; c.beginPath(); c.moveTo(p.x - 5, p.y - p.w); c.lineTo(p.x, p.y - p.w - 11); c.lineTo(p.x + 5, p.y - p.w); c.closePath(); c.fill(); }
  // tail fin
  var tl = pts[0]; c.fillStyle = DCOL.body; c.shadowBlur = 10; c.shadowColor = DCOL.body;
  c.beginPath(); c.moveTo(tl.x, tl.y); c.lineTo(tl.x - 24, tl.y - 16); c.lineTo(tl.x - 14, tl.y); c.lineTo(tl.x - 24, tl.y + 16); c.closePath(); c.fill();
  // legs
  cineLeg(c, pts[Math.floor(seg * 0.48)]);
  cineLeg(c, pts[Math.floor(seg * 0.64)]);
  // near wing (in front of body)
  cineWing(c, sh.x, sh.y - 4, t, true);
  // head
  var hd = pts[seg], nx = pts[seg - 1];
  cineHead(c, hd.x, hd.y, Math.atan2(hd.y - nx.y, hd.x - nx.x), t);
  c.restore();
}
function cineEvents(e, prev, W, H) {
  function crossed(m) { return prev < m && e >= m; }
  if (crossed(6200)) { Audio8.play('roar'); FX.shake(14); }     // dragon center-stage, big roar
  if (crossed(12000)) { Audio8.play('roar'); FX.shake(10); }    // a parting roar
  if (crossed(4200)) { Audio8.play('boom'); FX.shake(8); }
  var barrage = [7100, 7800, 8500, 9200, 9900, 10600, 11300];
  for (var i = 0; i < barrage.length; i++) if (crossed(barrage[i])) {
    Audio8.play('boom');
    FX.burst(W * (0.2 + Math.random() * 0.6), H * (0.25 + Math.random() * 0.5), '#ff7b00', 26, 280);
    FX.shake(13); FX.flash(0.22);
  }
  if (crossed(14600)) { Audio8.play('boom'); FX.flash(0.95); FX.shake(8); } // the CUT
  if (crossed(18200)) { Audio8.play('win'); FX.shake(7); }                  // logo slam
}
function drawCinematic(now) {
  if (!cineCtx || !GAME.cine) return;
  if (GAME.cine.start == null) GAME.cine.start = now;
  var e = now - GAME.cine.start;
  var W = cineCanvas.clientWidth, H = cineCanvas.clientHeight, cx = W / 2;
  var c = cineCtx;
  c.fillStyle = '#000'; c.fillRect(0, 0, W, H);

  cineEvents(e, GAME.cine.prevE, W, H);
  GAME.cine.prevE = e;

  if (e < 14600) cineStars(c, W, H, now);

  // ACT I — overwrought fantasy narration
  cineText(c, 'LONG AGO, IN THE SILICON REALM…', cx, H * 0.42, 15, cineWin(e, 400, 4000), '#36e0ff');
  cineText(c, 'DARKNESS DEVOURED THE ANCIENT CIRCUITS.', cx, H * 0.5, 13, cineWin(e, 4200, 7000), '#ff2e88');

  // ACT II — dragon + explosions
  if (e > 3200 && e < 12200) {
    var p = (e - 3200) / 9000;            // 0..1 across the screen
    cineDragon(c, -90 + p * (W + 180), H * 0.4, now);
  }
  cineText(c, 'A WAR FOR THE FATE OF ALL COMPUTATION!', cx, H * 0.8, 13, cineWin(e, 7200, 11500), '#ffb000');
  cineText(c, 'ONLY ONE HERO CAN RESTORE THE CURRENT.', cx, H * 0.5, 14, cineWin(e, 11800, 14400), '#3bf08a');

  // ACT III — the deadpan cut
  if (e >= 14700) {
    // a humble switch, a humble lamp, a wire drawing itself between them
    var sy = H * 0.52, lx = cx - 150, rx = cx + 150;
    var wired = Math.min(1, Math.max(0, (e - 15600) / 1400));
    var lit = wired >= 1;
    c.save();
    // switch
    c.shadowBlur = 10; c.shadowColor = '#ffb000'; c.fillStyle = '#0c140c';
    c.strokeStyle = '#ffb000'; c.lineWidth = 3;
    c.fillRect(lx - 30, sy - 16, 60, 32); c.strokeRect(lx - 30, sy - 16, 60, 32);
    c.fillStyle = '#ffb000'; c.beginPath(); c.arc(lx + (lit ? 12 : -12), sy, 11, 0, 6.29); c.fill();
    // wire
    if (wired > 0) {
      c.strokeStyle = lit ? '#36e0ff' : '#1f6b3a'; c.lineWidth = 3; c.shadowBlur = lit ? 12 : 0; c.shadowColor = '#36e0ff';
      c.beginPath(); c.moveTo(lx + 30, sy); c.lineTo(lx + 30 + (rx - 34 - (lx + 30)) * wired, sy); c.stroke();
    }
    // lamp
    c.shadowBlur = lit ? 26 : 6; c.shadowColor = lit ? '#ffe07a' : '#1f6b3a';
    c.fillStyle = lit ? '#ffe680' : '#0c140c'; c.strokeStyle = lit ? '#ffb000' : '#36e0ff'; c.lineWidth = 3;
    c.beginPath(); c.arc(rx, sy, 16, 0, 6.29); c.fill(); c.stroke();
    c.restore();
    cineText(c, 'YOUR EPIC WEAPON:', cx, H * 0.3, 16, cineWin(e, 14900, 18200), '#ffb000');
    cineText(c, '…a wire.', cx, H * 0.72, 13, cineWin(e, 16200, 18200), '#1f6b3a');
  }

  // ACT IV — logo slam
  if (e >= 18000) {
    var st = (e - 18000) / 400;
    var scale = st < 1 ? 1 + (1 - st) * 1.4 : 1;   // overshoot → settle
    cineText(c, 'SILICON', cx, H * 0.44, 56 * scale, cineWin(e, 18000, CINE_END + 600), '#36e0ff');
    cineText(c, '(it’s a logic puzzle)', cx, H * 0.6, 12, cineWin(e, 18700, CINE_END + 600), '#ffb000');
    cineText(c, 'click to begin', cx, H * 0.85, 10, 0.5 + 0.5 * Math.abs(Math.sin(now / 400)), '#1f6b3a');
  }

  if (e >= CINE_END) endCinematic();
}

// ---------- level loading ----------
function spread(n, lo, hi) {
  var arr = [];
  if (n === 1) { arr.push((lo + hi) / 2); return arr; }
  for (var i = 0; i < n; i++) arr.push(lo + (hi - lo) * i / (n - 1));
  return arr;
}

function layoutPins(w, h) {
  var s = GAME.state;
  var inX = PALETTE_W + 96;
  var outX = w - 150;   // leave room on the right for YOUR + GOAL lamps
  var top = h * 0.22, bot = h * 0.82;
  var iy = spread(s.inputs.length, top, bot);
  for (var i = 0; i < s.inputs.length; i++) { s.inputs[i].x = inX; s.inputs[i].y = iy[i]; }
  var oy = spread(s.outputs.length, h * 0.30, h * 0.70);
  for (var k = 0; k < s.outputs.length; k++) { s.outputs[k].x = outX; s.outputs[k].y = oy[k]; }
}

function loadLevel(idx) {
  if (idx < 0 || idx >= LEVELS.length) { gotoMenu(); return; }
  var lv = LEVELS[idx];
  GAME.levelIdx = idx;
  GAME.level = lv;
  GAME.state = { inputs: [], outputs: [], gates: [], wires: [] };
  GAME.mode = 'idle'; GAME.dragNew = GAME.dragGate = GAME.wiring = null;
  GAME.wasSolved = false; GAME.solvedShown = false; GAME.nextId = 1;
  GAME.run = null; GAME.results = null;
  GAME.timing = true; GAME.elapsed = 0; GAME.lastFrame = 0;
  GAME.budgetMs = (lv.time || 90) * 1000;
  if (typeof FX !== 'undefined') FX.clear();

  // variable switches first...
  for (var i = 0; i < lv.inputs.length; i++)
    GAME.state.inputs.push({ id: 'in' + i, name: lv.inputs[i], x: 0, y: 0, value: false, fixed: false });
  // ...then fixed power sources (always on, not a "case")
  var srcs = lv.sources || [];
  for (var s = 0; s < srcs.length; s++)
    GAME.state.inputs.push({ id: 'src' + s, name: srcs[s].name, x: 0, y: 0, value: !!srcs[s].value, fixed: true });
  for (var o = 0; o < lv.outputs.length; o++)
    GAME.state.outputs.push({ id: 'out' + o, name: lv.outputs[o], x: 0, y: 0 });

  $('hud-level').textContent = 'LVL ' + (idx + 1);
  $('hud-name').textContent = lv.name;
  $('level-desc').textContent = '';     // goal now lives visually in the case strip
  $('coach').classList.add('hidden');   // no tutorial — the levels teach themselves
  show('game');      // reveal first so the canvas has real dimensions...
  resize();          // ...then size the backing store + lay out pins
  recompute();
  Audio8.startMusic('game');
}

// ---------- step-by-step coach (first two levels) ----------
function gateFedByInput(s) {
  for (var i = 0; i < s.gates.length; i++) {
    var w = Engine.feedingWire(s, s.gates[i].id, 0);
    if (w && /^in/.test(w.from.node)) return true;
  }
  return false;
}
function lampWired(s) { return !!Engine.feedingWire(s, s.outputs[0].id, 0); }

var COACH_BY_LEVEL = {
  // Level 0 — CONNECT: their intuition ("just wire it") is the whole answer
  0: [
    { manual: true, text: 'Two parts: a SWITCH on the left, a LAMP on the right. GOAL: make the lamp simply COPY the switch. You don’t need any gates — just a wire!' },
    { text: 'Draw a wire: click the switch’s ◉ port (right side), then the lamp’s ◉ port (left side).', done: lampWired },
    { manual: true, text: 'That’s it — the wire carries the switch’s signal to the lamp. Flip the switch a few times: the lamp follows. The GOAL panel shows ✓ for every setting. You win!' }
  ],
  // Level 1 — NOT: a plain wire copies; you need a gate to FLIP
  1: [
    { manual: true, text: 'New GOAL: the lamp must be the OPPOSITE of the switch (ON when the switch is OFF). A plain wire would only copy it — so this time you need a GATE that flips the signal.' },
    { text: 'STEP 1 — Drag the NOT gate from the palette onto the board.', done: function (s) { return s.gates.length > 0; } },
    { text: 'STEP 2 — Wire the switch INTO the gate: switch ◉ port, then the gate’s left port.', done: gateFedByInput },
    { text: 'STEP 3 — Wire the gate’s ◉ output to the LAMP.', done: lampWired },
    { manual: true, text: '⚡ The lamp now shows the OPPOSITE of the switch — the NOT gate flipped it. It matches the goal for every setting. That’s the whole game: wire gates so the lamp obeys the goal!' }
  ]
};

function startCoach(idx) {
  var steps = COACH_BY_LEVEL[idx];
  GAME.tut = { active: !!steps, step: 0, steps: steps || [] };
  refreshCoach();
}

// reactive teaching: catch the exact mistake the player just made
function getReactiveHint(s, level) {
  if (!level) return null;
  // wiring the lamp STRAIGHT from a switch makes it a copy — but some goals need the opposite
  var w = Engine.feedingWire(s, s.outputs[0].id, 0);
  var directCopy = w && /^in/.test(w.from.node);
  if (directCopy && level.id === 'not') {
    return '⚠ A straight wire makes the lamp COPY the switch — but this goal wants the OPPOSITE. ' +
           'Flip the switch: the lamp is wrong BOTH ways (both rows show ✗). ' +
           'Add a NOT gate: wire switch → NOT → lamp. The NOT flips the signal.';
  }
  return null;
}

// single source of truth for what the coach box shows
function refreshCoach() {
  var el = $('coach'), txt = $('coach-text'), btn = $('coach-btn'), skip = $('coach-skip');
  var reactive = getReactiveHint(GAME.state, GAME.level);
  if (reactive) {
    el.classList.remove('hidden');
    txt.textContent = reactive;
    btn.style.display = 'none'; skip.style.display = 'none';
    return;
  }
  if (GAME.tut && GAME.tut.active) {
    var step = GAME.tut.steps[GAME.tut.step];
    if (!step) { el.classList.add('hidden'); txt.textContent = ''; GAME.tut.active = false; return; }
    el.classList.remove('hidden');
    txt.textContent = step.text;
    skip.style.display = '';
    if (step.manual) { btn.textContent = (GAME.tut.step === GAME.tut.steps.length - 1) ? 'GOT IT ✓' : 'NEXT ▸'; btn.style.display = ''; }
    else { btn.style.display = 'none'; }
    return;
  }
  el.classList.add('hidden'); txt.textContent = '';
}

function coachNext() {
  if (!GAME.tut || !GAME.tut.active) return;
  GAME.tut.step++;
  if (GAME.tut.step >= GAME.tut.steps.length) { GAME.tut.active = false; }
  refreshCoach();
}

// auto-advance action steps as the player completes them
function tutCheck() {
  if (GAME.tut && GAME.tut.active) {
    var guard = 0;
    while (guard++ < 10) {
      var step = GAME.tut.steps[GAME.tut.step];
      if (!step || step.manual || !step.done) break;
      if (step.done(GAME.state)) { GAME.tut.step++; Audio8.play('blip'); }
      else break;
    }
  }
  refreshCoach();
}

// ---------- circuit edits ----------
function newId() { return 'g' + (GAME.nextId++); }

function addGate(type, x, y) {
  var b = boardRect(W(), H());
  x = Math.max(b.x + 4, Math.min(b.x + b.w - GW - 4, x));
  y = Math.max(6, Math.min(H() - GH - 6, y));
  GAME.state.gates.push({ id: newId(), type: type, x: x, y: y });
  Audio8.play('place');
  FX.burst(x + GW / 2, y + GH / 2, '#3bf08a', 10, 130);
  FX.shake(3);
  recompute();
}

function removeGate(g) {
  GAME.state.gates = GAME.state.gates.filter(function (x) { return x !== g; });
  GAME.state.wires = GAME.state.wires.filter(function (w) {
    return w.from.node !== g.id && w.to.node !== g.id;
  });
  Audio8.play('cut');
  recompute();
}

function createWire(from, to) {
  // input ports hold a single wire
  GAME.state.wires = GAME.state.wires.filter(function (w) {
    return !(w.to.node === to.node && w.to.port === to.port);
  });
  // no self-loop
  if (from.node === to.node) return;
  GAME.state.wires.push({ id: 'w' + (GAME.nextId++), from: from, to: to });
  Audio8.play('connect');
  var tp = portPos(GAME.state, to, 'in');
  FX.spark(tp.x, tp.y, '#36e0ff');
  recompute();
}

function removeWire(w) {
  GAME.state.wires = GAME.state.wires.filter(function (x) { return x !== w; });
  Audio8.play('cut');
  recompute();
}

function currentInputs() { return GAME.state.inputs.map(function (p) { return p.value; }); }

function recompute() {
  GAME.eval = Engine.evalCircuit(GAME.state, currentInputs());
  GAME.verify = Engine.verify(GAME.state, GAME.level);
  // editing the circuit invalidates the last RUN result
  GAME.results = null;
  updateStatus();

  // the intro (live) level wins instantly; everything else verifies via RUN
  if (GAME.level.live && GAME.verify.solved && !GAME.wasSolved && !GAME.solvedShown) onSolve();
  GAME.wasSolved = GAME.verify.solved;
}

function updateStatus() {
  $('hud-gates').textContent = 'GATES ' + GAME.state.gates.length + ' / PAR ' + GAME.level.par;
  var el = $('hud-status');
  if (GAME.level.live) {
    el.textContent = GAME.verify.solved ? '● LIT' : '○ ...';
    el.style.color = GAME.verify.solved ? '#3bf08a' : '#ffb000';
  } else if (GAME.results) {
    var pass = GAME.results.filter(Boolean).length, tot = GAME.results.length;
    var allOk = pass === tot;
    el.textContent = allOk ? '● VERIFIED' : ('✗ ' + pass + ' / ' + tot + ' PASSED');
    el.style.color = allOk ? '#3bf08a' : '#ff4d4d';
  } else {
    el.textContent = '▶ PRESS RUN';
    el.style.color = '#36e0ff';
  }
}

// ---------- RUN: animate through every case like a test runner ----------
function startRun() {
  if (GAME.run || GAME.level.live) return;
  if (GAME.solvedShown) return;
  // recompute once so verify reflects the current circuit
  GAME.verify = Engine.verify(GAME.state, GAME.level);
  GAME.run = {
    idx: 0, results: [], nextAt: 0,
    saved: GAME.state.inputs.map(function (p) { return p.value; })
  };
  GAME.results = null;
  Audio8.play('blip');
}

function runTick(now) {
  var r = GAME.run; if (!r) return;
  if (now < r.nextAt) return;
  var vars = GAME.state.inputs.filter(function (p) { return !p.fixed; });
  var total = 1 << vars.length;

  if (r.idx < total) {
    // set the switches to this case so the player SEES it being tested
    for (var b = 0; b < vars.length; b++) vars[b].value = !!((r.idx >> (vars.length - 1 - b)) & 1);
    GAME.eval = Engine.evalCircuit(GAME.state, currentInputs());
    var ok = GAME.verify.rows[r.idx] && GAME.verify.rows[r.idx].ok;
    r.results.push(!!ok);
    // juice per case
    var oy = GAME.state.outputs[0] ? GAME.state.outputs[0].y : H() / 2;
    if (ok) { Audio8.play('connect'); FX.burst(W() / 2, 46, '#3bf08a', 8, 120); }
    else { Audio8.play('error'); FX.shake(6); }
    r.idx++;
    r.nextAt = now + 430;
  } else {
    // done — restore the player's switches, then verdict
    var allOk = r.results.every(Boolean);
    GAME.results = r.results.slice();
    for (var i = 0; i < GAME.state.inputs.length; i++) GAME.state.inputs[i].value = r.saved[i];
    GAME.eval = Engine.evalCircuit(GAME.state, currentInputs());
    GAME.run = null;
    updateStatus();
    if (allOk) { onSolve(); } else { Audio8.play('fail'); FX.shake(10); }
  }
}

function cancelRun() { if (GAME.run) { for (var i = 0; i < GAME.state.inputs.length; i++) GAME.state.inputs[i].value = GAME.run.saved[i]; GAME.run = null; } }

// ---------- hit testing ----------
function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

function hitOutputPort(x, y) {
  var s = GAME.state, i;
  for (i = 0; i < s.inputs.length; i++) {
    var p = s.inputs[i];
    if (dist(x, y, p.x, p.y) <= PORT_R + 7) return { node: p.id, port: 'out' };
  }
  for (i = 0; i < s.gates.length; i++) {
    var op = gateOutPortPos(s.gates[i]);
    if (dist(x, y, op.x, op.y) <= PORT_R + 7) return { node: s.gates[i].id, port: 'out' };
  }
  return null;
}

function hitInputPort(x, y) {
  var s = GAME.state, i;
  for (i = 0; i < s.outputs.length; i++) {
    var o = s.outputs[i];
    if (dist(x, y, o.x, o.y) <= PORT_R + 7) return { node: o.id, port: 0 };
  }
  for (i = 0; i < s.gates.length; i++) {
    var g = s.gates[i];
    var n = (g.type === 'NOT') ? 1 : 2;
    for (var p = 0; p < n; p++) {
      var ip = gateInPortPos(g, p);
      if (dist(x, y, ip.x, ip.y) <= PORT_R + 7) return { node: g.id, port: p };
    }
  }
  return null;
}

function hitGate(x, y) {
  var s = GAME.state;
  for (var i = s.gates.length - 1; i >= 0; i--) {
    var g = s.gates[i];
    if (x >= g.x && x <= g.x + GW && y >= g.y && y <= g.y + GH) return g;
  }
  return null;
}

function hitInputPinBody(x, y) {
  var s = GAME.state;
  for (var i = 0; i < s.inputs.length; i++) {
    var p = s.inputs[i];
    if (p.fixed) continue; // power sources can't be toggled
    if (x >= p.x - 80 && x <= p.x - 6 && y >= p.y - 18 && y <= p.y + 18) return p;
  }
  return null;
}

function hitPalette(x, y) {
  for (var i = 0; i < GAME.paletteCells.length; i++) {
    var c = GAME.paletteCells[i];
    if (x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h) return c;
  }
  return null;
}

function hitWire(x, y) {
  var s = GAME.state;
  for (var i = 0; i < s.wires.length; i++) {
    var w = s.wires[i];
    var a = portPos(s, w.from, 'out');
    var z = portPos(s, w.to, 'in');
    var dx = Math.max(30, Math.min(130, Math.abs(z.x - a.x) * 0.5));
    var c1x = a.x + dx, c1y = a.y, c2x = z.x - dx, c2y = z.y;
    for (var t = 0; t <= 1.0001; t += 0.05) {
      var mt = 1 - t;
      var px = mt*mt*mt*a.x + 3*mt*mt*t*c1x + 3*mt*t*t*c2x + t*t*t*z.x;
      var py = mt*mt*mt*a.y + 3*mt*mt*t*c1y + 3*mt*t*t*c2y + t*t*t*z.y;
      if (dist(x, y, px, py) < 8) return w;
    }
  }
  return null;
}

// ---------- pointer events ----------
function ptrPos(e) {
  var r = canvas.getBoundingClientRect();
  var cx = (e.touches ? e.touches[0].clientX : e.clientX) - r.left;
  var cy = (e.touches ? e.touches[0].clientY : e.clientY) - r.top;
  return { x: cx, y: cy };
}

function onDown(e) {
  Audio8.init();
  var p = ptrPos(e); GAME.ptr = p;
  // on-board controls
  if (inRect(p, GAME.runBtnRect)) { if (!GAME.run && !GAME.solvedShown) startRun(); return; }
  if (inRect(p, GAME.resetBtnRect)) { doReset(); return; }
  if (GAME.run) return; // ignore board edits while a RUN is animating
  GAME.downPos = p; GAME.moved = false;
  GAME.pendingToggle = null;

  // palette
  var cell = hitPalette(p.x, p.y);
  if (cell) { GAME.mode = 'dragNew'; GAME.dragNew = { type: cell.type }; Audio8.play('blip'); return; }

  // start wiring from an output port
  var op = hitOutputPort(p.x, p.y);
  if (op) { GAME.mode = 'wiring'; GAME.wiring = { from: op }; Audio8.play('blip'); return; }

  // grab a gate to move
  var g = hitGate(p.x, p.y);
  if (g) { GAME.mode = 'dragGate'; GAME.dragGate = { gate: g, dx: p.x - g.x, dy: p.y - g.y }; return; }

  // toggle an input pin (on release if not dragged)
  var pin = hitInputPinBody(p.x, p.y);
  if (pin) { GAME.pendingToggle = pin; return; }
}

function onMove(e) {
  var p = ptrPos(e); GAME.ptr = p;
  if (dist(p.x, p.y, GAME.downPos.x, GAME.downPos.y) > 5) GAME.moved = true;

  // hovers (with edge-triggered hover blip)
  GAME.hoverGate = (GAME.mode === 'idle') ? hitGate(p.x, p.y) : null;
  GAME.hoverPalette = -1;
  if (GAME.mode === 'idle') {
    for (var i = 0; i < GAME.paletteCells.length; i++) {
      var c = GAME.paletteCells[i];
      if (p.x >= c.x && p.x <= c.x + c.w && p.y >= c.y && p.y <= c.y + c.h) GAME.hoverPalette = i;
    }
  }
  if (GAME.hoverPalette !== GAME._lastHoverPal && GAME.hoverPalette >= 0) Audio8.play('hover');
  if (GAME.hoverGate && GAME.hoverGate !== GAME._lastHoverGate) Audio8.play('hover');
  GAME._lastHoverPal = GAME.hoverPalette;
  GAME._lastHoverGate = GAME.hoverGate;

  if (GAME.mode === 'dragGate') {
    var g = GAME.dragGate.gate;
    var b = boardRect(W(), H());
    g.x = Math.max(b.x + 4, Math.min(b.x + b.w - GW - 4, p.x - GAME.dragGate.dx));
    g.y = Math.max(6, Math.min(H() - GH - 6, p.y - GAME.dragGate.dy));
  }
}

function onUp(e) {
  var p = GAME.ptr;
  if (GAME.mode === 'dragNew') {
    var b = boardRect(W(), H());
    if (p.x >= b.x && p.x <= b.x + b.w) addGate(GAME.dragNew.type, p.x - GW / 2, p.y - GH / 2);
  } else if (GAME.mode === 'wiring') {
    var ip = hitInputPort(p.x, p.y);
    if (ip) createWire(GAME.wiring.from, ip);
  } else if (GAME.pendingToggle && !GAME.moved) {
    GAME.pendingToggle.value = !GAME.pendingToggle.value;
    Audio8.play('toggle');
    recompute();
  }
  GAME.mode = 'idle'; GAME.dragNew = GAME.dragGate = GAME.wiring = null; GAME.pendingToggle = null;
}

function onContext(e) {
  e.preventDefault();
  var p = ptrPos(e);
  var g = hitGate(p.x, p.y);
  if (g) { removeGate(g); return; }
  var w = hitWire(p.x, p.y);
  if (w) { removeWire(w); }
}

// fraction of the fuse remaining (0..1), for the bottom fuse animation
function timeFrac() { return GAME.budgetMs ? Math.max(0, 1 - GAME.elapsed / GAME.budgetMs) : 1; }

// ---------- time up ----------
function onTimeUp() {
  GAME.solvedShown = true;     // locks the board + hides RUN/RESET
  GAME.timing = false;
  Audio8.play('fail'); FX.shake(14); FX.flash(0.3);
  $('win-title').textContent = '✗ TIME UP';
  $('win-stats').innerHTML = 'the fuse burned out!';
  $('win-fact').textContent = 'Take a breath and try again — you’ve got this.';
  $('btn-next').style.display = 'none';
  setTimeout(function () { $('win').classList.remove('hidden'); }, 500);
}

// ---------- win ----------
function onSolve() {
  GAME.solvedShown = true;
  GAME.timing = false;               // freeze the clock
  $('btn-next').style.display = '';  // (may have been hidden by a prior TIME UP)
  Audio8.play('win');
  var gates = GAME.state.gates.length;
  Store.recordSolve(GAME.level.id, gates);
  var perfect = gates <= GAME.level.par;
  var bestBefore = Store.getBestTime(GAME.level.id);
  var newRecord = Store.recordTime(GAME.level.id, GAME.elapsed);
  var best = Store.getBestTime(GAME.level.id);

  // celebrate on the board before the modal covers it
  FX.flash(0.7); FX.shake(16);
  GAME.state.outputs.forEach(function (o) { FX.burst(o.x, o.y, '#36e0ff', 26, 240); });
  var b = boardRect(W(), H());
  FX.burst(b.x + b.w / 2, b.h / 2, '#3bf08a', 30, 280);

  $('win-title').textContent = perfect ? '★ PERFECT CIRCUIT ★' : 'CIRCUIT VERIFIED';
  var line1 = (newRecord && bestBefore != null)
    ? ('TIME ' + fmtTime(GAME.elapsed) + '   ★ NEW BEST!')
    : ('TIME ' + fmtTime(GAME.elapsed) + '   ·   BEST ' + fmtTime(best));
  var line2 = 'GATES ' + gates + ' / PAR ' + GAME.level.par + (perfect ? '   ★ optimal' : '');
  $('win-stats').innerHTML = line1 + '<br>' + line2;
  $('win-fact').textContent = GAME.level.fact;
  // last level: NEXT becomes FINISH (loadLevel past the end returns to the menu)
  $('btn-next').textContent = (GAME.levelIdx < LEVELS.length - 1) ? '▶ NEXT LEVEL' : '≡ FINISH';
  setTimeout(function () { $('win').classList.remove('hidden'); }, 850);
}

// ---------- screens / menu ----------
function gotoMenu() { $('win').classList.add('hidden'); show('menu'); Audio8.startMusic('menu'); }

function buildLevelSelect() {
  var grid = $('level-grid'); grid.innerHTML = '';
  for (var i = 0; i < LEVELS.length; i++) {
    (function (i) {
      var lv = LEVELS[i];
      var solved = Store.isSolved(lv.id);
      var unlocked = (i === 0) || Store.isSolved(LEVELS[i - 1].id);
      var cell = document.createElement('div');
      cell.className = 'lvl-cell' + (solved ? ' solved' : '') + (unlocked ? '' : ' locked');
      var best = Store.getBest(lv.id);
      var star = solved ? (best <= lv.par ? '★ ' + best : '✓ ' + best) : (unlocked ? '· · ·' : '🔒');
      var bt = Store.getBestTime(lv.id);
      var timeLine = (solved && bt != null) ? '<span class="lvl-time">' + fmtTime(bt) + '</span>' : '';
      cell.innerHTML = '<span class="num">' + (i + 1) + '</span>' +
        '<span>' + lv.name + '</span><span class="star">' + star + '</span>' + timeLine;
      if (unlocked) cell.onclick = function () { Audio8.init(); $('win').classList.add('hidden'); loadLevel(i); };
      grid.appendChild(cell);
    })(i);
  }
}

function firstUnsolved() {
  for (var i = 0; i < LEVELS.length; i++) if (!Store.isSolved(LEVELS[i].id)) return i;
  return 0;
}

// ---------- boot sequence ----------
function bootSequence() {
  var lines = [
    'SILICON SYSTEMS (C) 198X',
    '',
    'POWER-ON SELF TEST ......... OK',
    'LOGIC CORE ................. OK',
    'PHOSPHOR DISPLAY ........... OK',
    'TRANSISTOR COUNT ....... 4,004',
    '',
    'LOADING LOGIC-GATE TRAINER...',
    'READY.'
  ];
  var full = lines.join('\n');
  var el = $('boot-text');
  var i = 0;
  function step() {
    el.textContent = full.slice(0, i);
    i++;
    if (i <= full.length) setTimeout(step, 22);
    else $('boot-start').classList.remove('hidden');
  }
  step();
}

// ---------- main loop ----------
function loop(now) {
  // animated demo circuit behind the title/menu screen
  if (bgCtx) {
    if (!$('menu').classList.contains('hidden')) drawTitle(now);
    else { bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0); bgCtx.clearRect(0, 0, bgCanvas.clientWidth, bgCanvas.clientHeight); }
  }
  // illustrated how-to-play guide
  if (howCtx && !$('how').classList.contains('hidden')) {
    howCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    Render.drawHowTo(howCtx, howCanvas.clientWidth, howCanvas.clientHeight, now);
  }
  // cinematic intro (with explosion particles + shake)
  if (cineCtx && GAME.cine && !$('cinematic').classList.contains('hidden')) {
    FX.step(now);
    var co = FX.offset();
    cineCtx.setTransform(dpr, 0, 0, dpr, co.x * dpr, co.y * dpr);
    drawCinematic(now);
    FX.draw(cineCtx);
    cineCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    FX.drawFlash(cineCtx, cineCanvas.clientWidth, cineCanvas.clientHeight);
  }
  if (!$('game').classList.contains('hidden')) {
    // delta-based countdown; pauses during a RUN animation
    var dt = GAME.lastFrame ? Math.min(100, now - GAME.lastFrame) : 0;
    GAME.lastFrame = now;
    if (GAME.timing && !GAME.run) GAME.elapsed += dt;
    var remaining = Math.max(0, GAME.budgetMs - GAME.elapsed);
    $('hud-time').textContent = fmtTime(remaining);
    $('hud-time').style.color = remaining < 10000 ? '#ff4d4d' : (remaining < 20000 ? '#ffb000' : '#fff');
    if (GAME.timing && !GAME.run && remaining <= 0 && !GAME.solvedShown) onTimeUp();
    if (GAME.run) runTick(now);
    FX.step(now);
    var o = FX.offset();
    ctx.setTransform(dpr, 0, 0, dpr, o.x * dpr, o.y * dpr);
    Render.draw(ctx, W(), H(), now);
    FX.draw(ctx);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    FX.drawFlash(ctx, W(), H());
    // cursor hint
    var overBtn = inRect(GAME.ptr, GAME.runBtnRect) || inRect(GAME.ptr, GAME.resetBtnRect);
    canvas.style.cursor = (GAME.mode === 'wiring') ? 'cell'
      : (overBtn || GAME.hoverGate || GAME.hoverPalette >= 0) ? 'pointer' : 'crosshair';
  }
  requestAnimationFrame(loop);
}

// ---------- wiring up the DOM ----------
window.addEventListener('load', function () {
  canvas = $('board'); ctx = canvas.getContext('2d');
  bgCanvas = $('bg'); bgCtx = bgCanvas.getContext('2d');
  howCanvas = $('how-canvas'); howCtx = howCanvas.getContext('2d');
  cineCanvas = $('cine-canvas'); cineCtx = cineCanvas.getContext('2d');

  bootSequence();

  $('boot-start').onclick = function () { Audio8.init(); startCinematic(); };
  $('cine-skip').onclick = function () { endCinematic(); };
  $('cine-canvas').onclick = function () { endCinematic(); };
  window.addEventListener('keydown', function () { if (GAME.cine) endCinematic(); });
  $('btn-play').onclick = function () { Audio8.init(); loadLevel(firstUnsolved()); };
  $('btn-levels').onclick = function () { Audio8.init(); buildLevelSelect(); show('levelselect'); };
  $('btn-how').onclick = function () { show('how'); resize(); };
  var backs = document.querySelectorAll('.back-btn');
  for (var i = 0; i < backs.length; i++) backs[i].onclick = function () { show('menu'); };

  $('btn-quit').onclick = function () { cancelRun(); gotoMenu(); };
  // audio toggles (Options menu + in-game HUD share the same state)
  $('btn-options').onclick = function () { Audio8.init(); refreshAudioBtns(); show('options'); };
  $('opt-music').onclick = function () { Audio8.init(); Audio8.toggleMusic(); refreshAudioBtns(); };
  $('opt-sfx').onclick = function () { Audio8.init(); Audio8.toggleSfx(); Audio8.play('blip'); refreshAudioBtns(); };
  refreshAudioBtns();

  $('btn-next').onclick = function () { $('win').classList.add('hidden'); loadLevel(GAME.levelIdx + 1); };
  $('btn-retry').onclick = function () { $('win').classList.add('hidden'); loadLevel(GAME.levelIdx); };
  $('coach-btn').onclick = function () { coachNext(); };
  $('coach-skip').onclick = function () { $('coach').classList.add('hidden'); if (GAME.tut) GAME.tut.active = false; };

  // canvas pointer events
  canvas.addEventListener('mousedown', onDown);
  canvas.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', onUp);
  canvas.addEventListener('contextmenu', onContext);
  canvas.addEventListener('touchstart', function (e) { e.preventDefault(); onDown(e); }, { passive: false });
  canvas.addEventListener('touchmove', function (e) { e.preventDefault(); onMove(e); }, { passive: false });
  canvas.addEventListener('touchend', function (e) { e.preventDefault(); onUp(e); }, { passive: false });

  window.addEventListener('resize', resize);
  resize();
  requestAnimationFrame(loop);

  // deep-link: ?lvl=N jumps straight into a level (handy for the demo)
  var m = /[?&]lvl=(\d+)/.exec(location.search);
  if (m) {
    var n = parseInt(m[1], 10);
    if (n >= 0 && n < LEVELS.length) loadLevel(n);
  } else if (/[?&]cine/.test(location.search)) {
    startCinematic();
  } else if (/[?&]how/.test(location.search)) {
    show('how'); resize();
  } else if (/[?&]menu/.test(location.search)) {
    show('menu');
  }
});
