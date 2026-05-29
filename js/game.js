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
  wasSolved: false, solvedShown: false,
  nextId: 1
};

var canvas, ctx, dpr = 1;
var bgCanvas, bgCtx;

function $(id) { return document.getElementById(id); }
function show(id) {
  var screens = ['boot', 'menu', 'how', 'levelselect', 'game'];
  for (var i = 0; i < screens.length; i++) $(screens[i]).classList.add('hidden');
  $(id).classList.remove('hidden');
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
}

// ---------- animated title-screen demo circuit (a live half-adder) ----------
function tBezier(c, x1, y1, x2, y2) {
  var dx = Math.max(24, Math.min(90, Math.abs(x2 - x1) * 0.5));
  c.moveTo(x1, y1); c.bezierCurveTo(x1 + dx, y1, x2 - dx, y2, x2, y2);
}
function tBezPt(x1, y1, x2, y2, t) {
  var dx = Math.max(24, Math.min(90, Math.abs(x2 - x1) * 0.5));
  var mt = 1 - t;
  return {
    x: mt*mt*mt*x1 + 3*mt*mt*t*(x1+dx) + 3*mt*t*t*(x2-dx) + t*t*t*x2,
    y: mt*mt*mt*y1 + 3*mt*mt*t*y1 + 3*mt*t*t*y2 + t*t*t*y2
  };
}
function tWire(c, x1, y1, x2, y2, on, now) {
  c.save();
  c.beginPath(); tBezier(c, x1, y1, x2, y2);
  c.lineWidth = on ? 2.5 : 1.5;
  c.strokeStyle = on ? COL.cyan : COL.greenDim;
  c.shadowBlur = on ? 10 : 0; c.shadowColor = COL.cyan; c.stroke();
  if (on) {
    var ph = (now / 600) % 1;
    for (var d = 0; d < 2; d++) {
      var p = tBezPt(x1, y1, x2, y2, (ph + d / 2) % 1);
      c.beginPath(); c.arc(p.x, p.y, 2.5, 0, 6.29);
      c.fillStyle = '#fff'; c.shadowBlur = 8; c.shadowColor = COL.cyan; c.fill();
    }
  }
  c.restore();
}
function tNode(c, x, y, w, h, txt, on, col, sz) {
  c.save();
  c.shadowBlur = on ? 14 : 5; c.shadowColor = col;
  c.fillStyle = '#0c140c'; c.strokeStyle = col; c.lineWidth = 2;
  c.fillRect(x, y, w, h); c.strokeRect(x, y, w, h);
  c.fillStyle = on ? col : col; c.font = (sz || 11) + "px 'PressStart', monospace";
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(txt, x + w / 2, y + h / 2);
  c.restore();
}
function tDot(c, x, y, on, col) {
  c.save(); c.shadowBlur = on ? 12 : 3; c.shadowColor = col;
  c.fillStyle = on ? col : '#0c140c'; c.strokeStyle = col; c.lineWidth = 2;
  c.beginPath(); c.arc(x, y, 5, 0, 6.29); c.fill(); c.stroke(); c.restore();
}
function drawTitle(now) {
  if (!bgCtx) return;
  var W = bgCanvas.clientWidth, H = bgCanvas.clientHeight;
  bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  bgCtx.clearRect(0, 0, W, H);

  // auto-cycle the input combo: 00 -> 01 -> 10 -> 11
  var combo = Math.floor(now / 1500) % 4;
  var A = (combo >> 1) & 1, B = combo & 1;
  var sum = A ^ B, carry = A & B;

  // layout: a half-adder band in the lower portion
  var cx = W / 2;
  var ay = H * 0.70, by = H * 0.86;
  var inX = cx - 250, gX = cx - 30, outX = cx + 170, gw = 84, gh = 38;
  var c = bgCtx;
  c.globalAlpha = 0.6;

  // wires (inputs -> gates)
  tWire(c, inX + 46, ay, gX, ay + gh / 2, A, now);          // A -> XOR in0
  tWire(c, inX + 46, by, gX, ay + gh / 2 + 12, B, now);     // B -> XOR in1
  tWire(c, inX + 46, ay, gX, by + gh / 2 - 12, A, now);     // A -> AND in0
  tWire(c, inX + 46, by, gX, by + gh / 2, B, now);          // B -> AND in1
  tWire(c, gX + gw, ay + gh / 2, outX, ay + gh / 2, sum, now);    // XOR -> SUM
  tWire(c, gX + gw, by + gh / 2, outX, by + gh / 2, carry, now);  // AND -> CARRY

  // input pins
  tNode(c, inX, ay - gh / 2, 46, gh, 'A=' + A, !!A, COL.amber, 10);
  tNode(c, inX, by - gh / 2, 46, gh, 'B=' + B, !!B, COL.amber, 10);
  // gates
  tNode(c, gX, ay, gw, gh, 'XOR', !!sum, COL.green, 12);
  tNode(c, gX, by, gw, gh, 'AND', !!carry, COL.green, 12);
  // output pins
  tNode(c, outX, ay - gh / 2, 70, gh, 'SUM ' + sum, !!sum, COL.cyan, 9);
  tNode(c, outX, by - gh / 2, 78, gh, 'CRY ' + carry, !!carry, COL.cyan, 9);

  // caption
  c.globalAlpha = 0.5;
  c.fillStyle = COL.greenDim; c.font = "9px 'PressStart', monospace";
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText('LIVE: a half-adder computing ' + A + '+' + B + ' = ' + (A + B) + ' in binary', cx, H * 0.95);
  c.globalAlpha = 1;
}

function W() { return canvas.clientWidth; }
function H() { return canvas.clientHeight; }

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
  $('level-desc').textContent = 'GOAL: ' + lv.goal;
  $('coach').classList.add('hidden');   // no tutorial — the levels teach themselves
  show('game');      // reveal first so the canvas has real dimensions...
  resize();          // ...then size the backing store + lay out pins
  recompute();
  Audio8.startMusic();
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
  Audio8.nextVariation();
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
  // HUD
  var g = GAME.state.gates.length;
  $('hud-gates').textContent = 'GATES ' + g + ' / PAR ' + GAME.level.par;
  $('hud-status').textContent = GAME.verify.solved ? '● VERIFIED' : '○ INCOMPLETE';
  $('hud-status').style.color = GAME.verify.solved ? '#3bf08a' : '#ffb000';

  if (GAME.verify.solved && !GAME.wasSolved && !GAME.solvedShown) onSolve();
  GAME.wasSolved = GAME.verify.solved;
}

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
  var p = ptrPos(e); GAME.ptr = p; GAME.downPos = p; GAME.moved = false;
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

// ---------- win ----------
function onSolve() {
  GAME.solvedShown = true;
  Audio8.play('win');
  var gates = GAME.state.gates.length;
  Store.recordSolve(GAME.level.id, gates);
  var perfect = gates <= GAME.level.par;

  // celebrate on the board before the modal covers it
  FX.flash(0.7); FX.shake(16);
  GAME.state.outputs.forEach(function (o) { FX.burst(o.x, o.y, '#36e0ff', 26, 240); });
  var b = boardRect(W(), H());
  FX.burst(b.x + b.w / 2, b.h / 2, '#3bf08a', 30, 280);

  $('win-title').textContent = perfect ? '★ PERFECT CIRCUIT ★' : 'CIRCUIT VERIFIED';
  $('win-stats').textContent = 'GATES USED: ' + gates + '   PAR: ' + GAME.level.par +
    (perfect ? '   (optimal!)' : '   (try to beat par!)');
  $('win-fact').textContent = GAME.level.fact;
  $('btn-next').style.display = (GAME.levelIdx < LEVELS.length - 1) ? '' : 'none';
  setTimeout(function () { $('win').classList.remove('hidden'); }, 850);
}

// ---------- screens / menu ----------
function gotoMenu() { $('win').classList.add('hidden'); show('menu'); Audio8.startMusic(); }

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
      cell.innerHTML = '<span class="num">' + (i + 1) + '</span>' +
        '<span>' + lv.name + '</span><span class="star">' + star + '</span>';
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
  if (!$('game').classList.contains('hidden')) {
    FX.step(now);
    var o = FX.offset();
    ctx.setTransform(dpr, 0, 0, dpr, o.x * dpr, o.y * dpr);
    Render.draw(ctx, W(), H(), now);
    FX.draw(ctx);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    FX.drawFlash(ctx, W(), H());
    // cursor hint
    canvas.style.cursor = (GAME.mode === 'wiring') ? 'cell'
      : (GAME.hoverGate || GAME.hoverPalette >= 0) ? 'pointer' : 'crosshair';
  }
  requestAnimationFrame(loop);
}

// ---------- wiring up the DOM ----------
window.addEventListener('load', function () {
  canvas = $('board'); ctx = canvas.getContext('2d');
  bgCanvas = $('bg'); bgCtx = bgCanvas.getContext('2d');

  bootSequence();

  $('boot-start').onclick = function () { Audio8.init(); Audio8.startMusic(); show('menu'); };
  $('btn-play').onclick = function () { Audio8.init(); loadLevel(firstUnsolved()); };
  $('btn-levels').onclick = function () { Audio8.init(); buildLevelSelect(); show('levelselect'); };
  $('btn-how').onclick = function () { show('how'); };
  var backs = document.querySelectorAll('.back-btn');
  for (var i = 0; i < backs.length; i++) backs[i].onclick = function () { show('menu'); };

  $('btn-quit').onclick = function () { gotoMenu(); };
  $('btn-reset').onclick = function () {
    GAME.state.gates = []; GAME.state.wires = [];
    GAME.state.inputs.forEach(function (p) { p.value = false; });
    GAME.solvedShown = false; GAME.wasSolved = false;
    Audio8.play('cut'); recompute();
  };
  $('btn-mute').onclick = function () {
    var m = Audio8.toggleMute();
    $('btn-mute').textContent = m ? '♪ OFF' : '♪ ON';
  };
  $('btn-mute').textContent = Audio8.isMuted() ? '♪ OFF' : '♪ ON';

  $('btn-next').onclick = function () { $('win').classList.add('hidden'); loadLevel(GAME.levelIdx + 1); };
  $('btn-retry').onclick = function () {
    $('win').classList.add('hidden');
    GAME.state.gates = []; GAME.state.wires = [];
    GAME.state.inputs.forEach(function (p) { p.value = false; });
    GAME.solvedShown = false; GAME.wasSolved = false; recompute();
  };
  $('btn-tomenu').onclick = function () { gotoMenu(); };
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
  } else if (/[?&]menu/.test(location.search)) {
    show('menu');
  }
});
