// render.js — canvas drawing + shared geometry. Reads the global GAME object.
var PALETTE_W = 152;
var TABLE_W = 0;   // truth-table panel removed — goal now lives in the game area
var GW = 88, GH = 58, PORT_R = 7;

var COL = {
  green: '#3bf08a', greenDim: '#1f6b3a', cyan: '#36e0ff',
  magenta: '#ff2e88', amber: '#ffb000', bg: '#060a06',
  panel: '#0c140c', grid: '#0f2210', red: '#ff4d4d'
};

// ---- geometry (shared with game.js) ----
function boardRect(W, H) { return { x: PALETTE_W, y: 0, w: W - PALETTE_W - TABLE_W, h: H }; }
function gateInPortPos(g, i) {
  var n = (g.type === 'NOT') ? 1 : 2;
  var y = (n === 1) ? g.y + GH / 2 : g.y + GH * (i === 0 ? 0.3 : 0.7);
  return { x: g.x, y: y };
}
function gateOutPortPos(g) { return { x: g.x + GW, y: g.y + GH / 2 }; }
function inPinPort(p) { return { x: p.x, y: p.y }; }   // input pin's output port
function outPinPort(p) { return { x: p.x, y: p.y }; }  // output pin's input port

// returns screen pos of a port given a wire endpoint ref {node, port}
function portPos(state, ref, role) {
  for (var i = 0; i < state.inputs.length; i++) if (state.inputs[i].id === ref.node) return inPinPort(state.inputs[i]);
  for (var k = 0; k < state.outputs.length; k++) if (state.outputs[k].id === ref.node) return outPinPort(state.outputs[k]);
  for (var j = 0; j < state.gates.length; j++) if (state.gates[j].id === ref.node) {
    return role === 'out' ? gateOutPortPos(state.gates[j]) : gateInPortPos(state.gates[j], ref.port);
  }
  return { x: 0, y: 0 };
}

var Render = (function () {

  function font(px) { return px + "px 'PressStart', monospace"; }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function bezier(ctx, x1, y1, x2, y2) {
    var dx = Math.max(30, Math.min(130, Math.abs(x2 - x1) * 0.5));
    ctx.moveTo(x1, y1);
    ctx.bezierCurveTo(x1 + dx, y1, x2 - dx, y2, x2, y2);
  }
  function bezierPoint(x1, y1, x2, y2, t) {
    var dx = Math.max(30, Math.min(130, Math.abs(x2 - x1) * 0.5));
    var c1x = x1 + dx, c1y = y1, c2x = x2 - dx, c2y = y2;
    var mt = 1 - t;
    var x = mt*mt*mt*x1 + 3*mt*mt*t*c1x + 3*mt*t*t*c2x + t*t*t*x2;
    var y = mt*mt*mt*y1 + 3*mt*mt*t*c1y + 3*mt*t*t*c2y + t*t*t*y2;
    return { x: x, y: y };
  }

  function drawGrid(ctx, b) {
    ctx.save();
    ctx.strokeStyle = COL.grid; ctx.lineWidth = 1;
    for (var x = b.x; x < b.x + b.w; x += 28) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, b.h); ctx.stroke();
    }
    for (var y = 0; y < b.h; y += 28) {
      ctx.beginPath(); ctx.moveTo(b.x, y); ctx.lineTo(b.x + b.w, y); ctx.stroke();
    }
    ctx.restore();
  }

  function port(ctx, x, y, on, color) {
    ctx.save();
    ctx.shadowBlur = on ? 14 : 4;
    ctx.shadowColor = color;
    ctx.fillStyle = on ? color : COL.panel;
    ctx.strokeStyle = color; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, PORT_R, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  function label(ctx, txt, x, y, size, color, align) {
    ctx.save();
    ctx.font = font(size || 10);
    ctx.fillStyle = color || COL.green;
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowBlur = 6; ctx.shadowColor = color || COL.green;
    ctx.fillText(txt, x, y);
    ctx.restore();
  }

  function wire(ctx, x1, y1, x2, y2, on, now, color) {
    ctx.save();
    // base line
    ctx.beginPath(); bezier(ctx, x1, y1, x2, y2);
    ctx.lineWidth = on ? 3 : 2;
    ctx.strokeStyle = on ? color : COL.greenDim;
    ctx.shadowBlur = on ? 12 : 0; ctx.shadowColor = color;
    ctx.stroke();
    // electron flow dots when carrying a 1
    if (on) {
      var phase = (now / 600) % 1;
      for (var d = 0; d < 3; d++) {
        var t = (phase + d / 3) % 1;
        var p = bezierPoint(x1, y1, x2, y2, t);
        ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
        ctx.fillStyle = '#fff'; ctx.shadowBlur = 10; ctx.shadowColor = color;
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function gateBox(ctx, g, evalRes, hot) {
    var on = evalRes && evalRes.values[g.id];
    var col = on ? COL.cyan : COL.green;
    ctx.save();
    ctx.shadowBlur = hot ? 18 : (on ? 12 : 6);
    ctx.shadowColor = col;
    ctx.fillStyle = COL.panel;
    ctx.strokeStyle = col; ctx.lineWidth = 3;
    ctx.fillRect(g.x, g.y, GW, GH);
    ctx.strokeRect(g.x, g.y, GW, GH);
    ctx.restore();
    label(ctx, g.type, g.x + GW / 2, g.y + GH / 2, g.type.length > 3 ? 11 : 13, on ? COL.cyan : COL.green);

    var n = (g.type === 'NOT') ? 1 : 2;
    for (var i = 0; i < n; i++) {
      var ip = gateInPortPos(g, i);
      var w = Engine.feedingWire(GAME.state, g.id, i);
      port(ctx, ip.x, ip.y, w && evalRes && evalRes.values[w.from.node], COL.green);
    }
    var op = gateOutPortPos(g);
    port(ctx, op.x, op.y, on, COL.cyan);
  }

  function drawPalette(ctx, H, level) {
    ctx.save();
    ctx.fillStyle = COL.panel; ctx.fillRect(0, 0, PALETTE_W, H);
    ctx.strokeStyle = COL.greenDim; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(PALETTE_W, 0); ctx.lineTo(PALETTE_W, H); ctx.stroke();
    ctx.restore();
    label(ctx, 'PALETTE', PALETTE_W / 2, 26, 11, COL.cyan);
    label(ctx, 'drag onto', PALETTE_W / 2, 44, 7, COL.greenDim);
    label(ctx, 'the board', PALETTE_W / 2, 56, 7, COL.greenDim);

    GAME.paletteCells = [];
    var y = 78;
    for (var i = 0; i < level.gates.length; i++) {
      var type = level.gates[i];
      var cell = { type: type, x: 14, y: y, w: PALETTE_W - 28, h: 50 };
      GAME.paletteCells.push(cell);
      var hover = GAME.hoverPalette === i;
      ctx.save();
      ctx.shadowBlur = hover ? 14 : 5; ctx.shadowColor = COL.green;
      ctx.fillStyle = COL.bg; ctx.strokeStyle = hover ? COL.cyan : COL.green;
      ctx.lineWidth = 2;
      ctx.fillRect(cell.x, cell.y, cell.w, cell.h);
      ctx.strokeRect(cell.x, cell.y, cell.w, cell.h);
      ctx.restore();
      label(ctx, type, cell.x + cell.w / 2, cell.y + cell.h / 2, type.length > 3 ? 11 : 14, COL.green);
      y += 62;
    }
    if (level.gates.length === 0) {
      label(ctx, 'no gates', PALETTE_W / 2, 110, 8, COL.amber);
      label(ctx, 'needed —', PALETTE_W / 2, 124, 8, COL.amber);
      label(ctx, 'just wire!', PALETTE_W / 2, 138, 8, COL.amber);
    }
  }

  // a physical toggle switch (the input)
  function drawSwitch(ctx, p, on) {
    var bx = p.x - 78, by = p.y - 17, bw = 70, bh = 34;
    ctx.save();
    // name above
    label(ctx, p.name, bx + 12, by - 12, 10, COL.amber);
    // track
    ctx.shadowBlur = on ? 14 : 4; ctx.shadowColor = on ? COL.amber : COL.greenDim;
    ctx.fillStyle = COL.bg; ctx.strokeStyle = COL.amber; ctx.lineWidth = 3;
    roundRect(ctx, bx, by, bw, bh, 16); ctx.fill(); ctx.stroke();
    // knob slides right when ON
    var kx = on ? bx + bw - 18 : bx + 18;
    ctx.fillStyle = on ? COL.amber : COL.greenDim;
    ctx.shadowBlur = on ? 16 : 6;
    ctx.beginPath(); ctx.arc(kx, by + bh / 2, 12, 0, Math.PI * 2); ctx.fill();
    // ON/OFF label on the free side
    ctx.restore();
    label(ctx, on ? 'ON' : 'OFF', on ? bx + 16 : bx + bw - 16, p.y, 8, on ? COL.amber : COL.greenDim);
    port(ctx, p.x, p.y, on, COL.amber);
  }

  // a single bulb. ghost=true draws the TARGET (hollow, double-ring) style.
  function bulb(ctx, cx, cy, on, ghost) {
    ctx.save();
    if (on) {
      ctx.strokeStyle = '#ffe07a'; ctx.lineWidth = 2;
      ctx.shadowBlur = 12; ctx.shadowColor = COL.amber; ctx.globalAlpha = ghost ? 0.5 : 1;
      for (var r = 0; r < 8; r++) {
        var a = r * Math.PI / 4;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 18, cy + Math.sin(a) * 18);
        ctx.lineTo(cx + Math.cos(a) * 25, cy + Math.sin(a) * 25);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    ctx.shadowBlur = on ? (ghost ? 10 : 26) : 4;
    ctx.shadowColor = on ? '#ffe07a' : COL.greenDim;
    ctx.fillStyle = ghost ? (on ? 'rgba(255,224,122,0.22)' : COL.panel) : (on ? '#ffe680' : COL.panel);
    ctx.strokeStyle = on ? COL.amber : (ghost ? COL.greenDim : COL.cyan);
    ctx.lineWidth = ghost ? 2 : 3;
    ctx.beginPath(); ctx.arc(cx, cy, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (ghost) { // outer ring marks it as the TARGET
      ctx.globalAlpha = 0.55; ctx.strokeStyle = '#ffe07a'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(cx, cy, 17, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
    }
    ctx.shadowBlur = 0; ctx.fillStyle = on ? COL.amber : COL.greenDim;
    ctx.fillRect(cx - 6, cy + 12, 12, 4);
    ctx.restore();
  }

  // the output: just YOUR lamp. A green/red ring shows if it's right for the
  // current switches; the GOAL itself lives in the (static) case strip up top.
  function drawLamp(ctx, o, on, want, wired) {
    var cx = o.x + 34, cy = o.y;
    bulb(ctx, cx, cy, on, false);
    // correctness ring only while testing / showing results (not mid-build)
    var judging = GAME.run || GAME.results || (GAME.level && GAME.level.live);
    if (judging && wired && want !== undefined && want !== null) {
      var ok = (!!on === !!want);
      ctx.save();
      ctx.strokeStyle = ok ? COL.green : COL.red; ctx.lineWidth = 3;
      ctx.shadowBlur = 14; ctx.shadowColor = ctx.strokeStyle;
      ctx.beginPath(); ctx.arc(cx, cy, 22, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    label(ctx, o.name, cx, cy + 30, 8, COL.cyan);
    port(ctx, o.x, o.y, on, COL.cyan);
  }

  // a fixed power source (battery) — always on, can't be toggled
  function drawPower(ctx, p) {
    var bx = p.x - 78, by = p.y - 16, bw = 64, bh = 32;
    ctx.save();
    ctx.shadowBlur = 14; ctx.shadowColor = COL.amber;
    ctx.fillStyle = COL.bg; ctx.strokeStyle = COL.amber; ctx.lineWidth = 3;
    ctx.fillRect(bx, by, bw, bh); ctx.strokeRect(bx, by, bw, bh);
    ctx.fillRect(bx + bw, p.y - 7, 5, 14); // battery terminal nub
    ctx.restore();
    label(ctx, p.name, bx + bw / 2, p.y - 4, 8, COL.amber);
    label(ctx, 'ON', bx + bw / 2, p.y + 8, 7, COL.amber);
    port(ctx, p.x, p.y, true, COL.amber);
  }

  function drawPins(ctx, state, evalRes) {
    var i, p;
    for (i = 0; i < state.inputs.length; i++) {
      p = state.inputs[i];
      if (p.fixed) drawPower(ctx, p);
      else drawSwitch(ctx, p, evalRes && evalRes.values[p.id]);
    }
    // what each lamp SHOULD be — computed from the VARIABLE switches only
    var want = null;
    if (GAME.level && GAME.level.fn) {
      var varVals = state.inputs.filter(function (q) { return !q.fixed; }).map(function (q) { return !!q.value; });
      want = GAME.level.fn(varVals);
    }
    for (i = 0; i < state.outputs.length; i++) {
      var wired = !!Engine.feedingWire(state, state.outputs[i].id, 0);
      drawLamp(ctx, state.outputs[i], evalRes && evalRes.values[state.outputs[i].id], want ? want[i] : null, wired);
    }
  }

  function drawTable(ctx, W, H, level, verifyRes, state) {
    var x0 = W - TABLE_W;
    ctx.save();
    ctx.fillStyle = COL.panel; ctx.fillRect(x0, 0, TABLE_W, H);
    ctx.strokeStyle = COL.greenDim; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x0, 0); ctx.lineTo(x0, H); ctx.stroke();
    ctx.restore();

    label(ctx, 'GOAL', x0 + TABLE_W / 2, 24, 12, COL.cyan);
    label(ctx, 'for each switch setting,', x0 + TABLE_W / 2, 40, 7, COL.greenDim);
    label(ctx, 'the lamp MUST be:', x0 + TABLE_W / 2, 52, 7, COL.greenDim);

    var table = Engine.targetTable(level);
    var ins = level.inputs, outs = level.outputs;
    var cols = ins.length + outs.length;
    var pad = 16;
    var colW = (TABLE_W - pad * 2) / cols;
    var headY = 78;
    // group labels: switches | lamp(s)
    var gInX = x0 + pad + (colW * ins.length) / 2;
    var gOutX = x0 + pad + colW * ins.length + (colW * outs.length) / 2;
    label(ctx, ins.length > 1 ? 'SWITCHES' : 'SWITCH', gInX, headY - 16, 7, COL.amber);
    label(ctx, outs.length > 1 ? 'LAMPS' : 'LAMP', gOutX, headY - 16, 7, '#ffe07a');
    var rowH = Math.min(34, (H - headY - 60) / table.length);
    rowH = Math.max(20, rowH);

    // current live combo (to highlight matching row)
    var liveKey = state.inputs.map(function (p) { return p.value ? 1 : 0; }).join('');

    var c, x;
    // headers
    for (c = 0; c < ins.length; c++) {
      x = x0 + pad + colW * c + colW / 2;
      label(ctx, ins[c], x, headY, 10, COL.amber);
    }
    for (c = 0; c < outs.length; c++) {
      x = x0 + pad + colW * (ins.length + c) + colW / 2;
      label(ctx, outs[c], x, headY, 9, COL.cyan);
    }
    ctx.save();
    ctx.strokeStyle = COL.greenDim; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x0 + pad, headY + 12); ctx.lineTo(x0 + TABLE_W - pad, headY + 12); ctx.stroke();
    // divider between inputs and outputs
    var divX = x0 + pad + colW * ins.length;
    ctx.beginPath(); ctx.moveTo(divX, headY - 8); ctx.lineTo(divX, headY + 12 + rowH * table.length); ctx.stroke();
    ctx.restore();

    var fsz = cols >= 5 ? 7 : 8; // ON/OFF shrinks a touch when many columns
    for (var r = 0; r < table.length; r++) {
      var ry = headY + 26 + r * rowH;
      var key = table[r].in.map(function (b) { return b ? 1 : 0; }).join('');
      var isLive = key === liveKey;
      if (isLive) {
        ctx.save();
        ctx.fillStyle = 'rgba(54,224,255,0.14)';
        ctx.strokeStyle = COL.cyan; ctx.lineWidth = 1;
        ctx.fillRect(x0 + pad - 6, ry - rowH / 2, TABLE_W - pad * 2 + 12, rowH);
        ctx.strokeRect(x0 + pad - 6, ry - rowH / 2, TABLE_W - pad * 2 + 12, rowH);
        ctx.restore();
        label(ctx, '▶', x0 + 7, ry, 9, COL.cyan); // ▶ marks the player's current switches
      }
      for (c = 0; c < ins.length; c++) {
        x = x0 + pad + colW * c + colW / 2;
        var sv = table[r].in[c];
        label(ctx, sv ? 'ON' : 'OFF', x, ry, fsz, sv ? COL.amber : COL.greenDim);
      }
      // little arrow at the divider: switches -> lamp
      label(ctx, '→', x0 + pad + colW * ins.length, ry, 9, COL.greenDim);
      var rowOk = verifyRes && verifyRes.rows[r] && verifyRes.rows[r].ok;
      for (c = 0; c < outs.length; c++) {
        x = x0 + pad + colW * (ins.length + c) + colW / 2;
        var want = table[r].out[c];
        label(ctx, want ? 'ON' : 'OFF', x, ry, fsz, want ? '#ffe680' : COL.greenDim);
      }
      // status mark at far right: ✓ ok, ✗ wrong (only once you have circuitry), · empty
      var hasCircuit = state.gates.length > 0 || state.wires.length > 0;
      var mark, mcol;
      if (rowOk) { mark = '✓'; mcol = COL.green; }
      else if (hasCircuit) { mark = '✗'; mcol = COL.red; }
      else { mark = '·'; mcol = COL.greenDim; }
      label(ctx, mark, x0 + TABLE_W - 9, ry, 10, mcol);
    }

    // footer: explain the marker + live "cases solved" counter
    var solved = verifyRes && verifyRes.solved;
    var okCount = 0;
    if (verifyRes) for (var rr = 0; rr < verifyRes.rows.length; rr++) if (verifyRes.rows[rr].ok) okCount++;
    var total = table.length;
    label(ctx, '▶ = your switches now', x0 + TABLE_W / 2, H - 56, 7, COL.cyan);
    label(ctx, 'WIN: make EVERY row ✓', x0 + TABLE_W / 2, H - 40, 8, COL.greenDim);
    label(ctx, solved ? '★ ALL ' + total + ' ROWS ✓ ★' : (okCount + ' / ' + total + ' rows ✓'),
          x0 + TABLE_W / 2, H - 22, 10, solved ? COL.green : COL.amber);
  }

  // expanding pulse rings to point at what to click next
  function pulseRing(ctx, x, y, color, now, baseR) {
    for (var k = 0; k < 2; k++) {
      var t = (((now + k * 600) % 1200)) / 1200;
      var r = (baseR || PORT_R) + 2 + t * 16;
      ctx.save();
      ctx.globalAlpha = (1 - t) * 0.9;
      ctx.strokeStyle = color; ctx.lineWidth = 2;
      ctx.shadowBlur = 12; ctx.shadowColor = color;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
  }

  // figure out the next action the player should take, for guided hints
  function nextHint(state) {
    if (state.gates.length === 0) {
      var c = GAME.paletteCells[0];
      if (!c) return null;
      return { step: 'place', text: '① DRAG a gate onto the board',
               targets: [{ x: c.x + c.w / 2, y: c.y + c.h / 2, r: 28 }] };
    }
    // any gate input still unconnected? -> start a wire from a source
    for (var i = 0; i < state.gates.length; i++) {
      var g = state.gates[i];
      var n = (g.type === 'NOT') ? 1 : 2;
      for (var p = 0; p < n; p++) {
        if (!Engine.feedingWire(state, g.id, p)) {
          var srcs = state.inputs.map(function (pin) { return { x: pin.x, y: pin.y, r: PORT_R }; });
          return { step: 'wireSrc', text: '② CLICK a glowing ◉ source, then a gate input', targets: srcs };
        }
      }
    }
    // gate inputs wired, but an output pin still needs connecting
    for (var o = 0; o < state.outputs.length; o++) {
      if (!Engine.feedingWire(state, state.outputs[o].id, 0)) {
        var outs = state.gates.map(function (gg) { return gateOutPortPos(gg); }).map(function (q) { return { x: q.x, y: q.y, r: PORT_R }; });
        return { step: 'wireOut', text: '③ CLICK a gate’s ◉ output, then the result port', targets: outs };
      }
    }
    return null;
  }

  // minimal, non-verbal guidance — the levels do the real teaching
  function drawHints(ctx, W, H, now) {
    var state = GAME.state, level = GAME.level;
    if (GAME.verify && GAME.verify.solved) return;
    var i, o;
    // always: pulse any lamp that still needs a wire
    for (o = 0; o < state.outputs.length; o++) {
      if (!Engine.feedingWire(state, state.outputs[o].id, 0))
        pulseRing(ctx, state.outputs[o].x, state.outputs[o].y, COL.amber, now, PORT_R);
    }
    // if a gate is available but none placed, nudge the palette
    if (level.gates.length > 0 && state.gates.length === 0) {
      for (i = 0; i < GAME.paletteCells.length; i++) {
        var c = GAME.paletteCells[i];
        pulseRing(ctx, c.x + c.w / 2, c.y + c.h / 2, COL.green, now, 26);
      }
    }
    // first two levels only: pulse the sources to invite the first wire
    if (GAME.levelIdx <= 1 && state.wires.length === 0) {
      for (i = 0; i < state.inputs.length; i++)
        pulseRing(ctx, state.inputs[i].x, state.inputs[i].y, COL.magenta, now, PORT_R);
    }
    // intro level: once wired but still off, pulse the switch to invite a flip
    if (level.live && state.wires.length > 0) {
      var off = state.inputs.filter(function (p) { return !p.fixed && !p.value; });
      for (i = 0; i < off.length; i++) pulseRing(ctx, off[i].x, off[i].y, COL.amber, now, PORT_R);
    }
  }

  // the case strip = the fixed GOAL. Each case shows the lamp state it WANTS
  // (● ON / ○ OFF); it glows green once your circuit matches it. A cyan cursor
  // marks the case your switches are currently on (it moves as you flip).
  function drawCaseStrip(ctx, W, H, state, verifyRes) {
    var live = GAME.level && GAME.level.live;
    var vars = state.inputs.filter(function (p) { return !p.fixed; });
    var n = vars.length, total = live ? 1 : (1 << n);
    var no = state.outputs.length;
    var b = boardRect(W, H);
    var cell = 40;
    var stripW = total * cell - (cell - 30);
    var sx = b.x + (b.w - stripW) / 2;
    var cur = 0;
    if (!live) for (var k = 0; k < n; k++) if (vars[k].value) cur |= 1 << (n - 1 - k);
    var run = GAME.run, results = GAME.results;

    // title reflects build / testing / verdict
    var title, tcol = COL.amber;
    if (live) { title = (verifyRes && verifyRes.solved) ? '★ LAMP LIT! ★' : 'THE GOAL'; if (verifyRes && verifyRes.solved) tcol = COL.green; }
    else if (run) { title = 'TESTING…   ' + Math.min(run.idx, total) + ' / ' + total; tcol = COL.cyan; }
    else if (results) {
      var pass = results.filter(Boolean).length;
      if (pass === total) { title = '★ SOLVED ★'; tcol = COL.green; }
      else { title = pass + ' / ' + total + ' PASSED — fix & RUN'; tcol = COL.red; }
    } else { title = 'THE GOAL — press ▶ RUN'; }
    label(ctx, title, b.x + b.w / 2, 18, 9, tcol);

    var r = no > 1 ? 5 : 7, lampCY = 42;
    for (var i = 0; i < total; i++) {
      var cx = sx + i * cell + 15;
      var row = verifyRes && verifyRes.rows[i];
      var exp = row ? row.expected : [];
      // check status for this case comes ONLY from a RUN (or live solve)
      var mark = null; // 'ok' | 'fail'
      if (live) { if (verifyRes && verifyRes.solved) mark = 'ok'; }
      else if (run) { if (i < run.idx) mark = run.results[i] ? 'ok' : 'fail'; }
      else if (results) { mark = results[i] ? 'ok' : 'fail'; }

      // cyan box: the case being TESTED (during run) or your current switches (build)
      var marked = (run && i === run.idx) || (!run && i === cur);
      if (marked) {
        ctx.save();
        ctx.strokeStyle = COL.cyan; ctx.lineWidth = 2;
        ctx.shadowBlur = run ? 12 : 8; ctx.shadowColor = COL.cyan;
        ctx.strokeRect(cx - 15, 24, 30, 40);
        ctx.restore();
      }
      // the desired lamp state(s) for this case — a tiny lamp, lit or dark
      for (var j = 0; j < no; j++) {
        var dy = lampCY + (j - (no - 1) / 2) * (r * 2 + 3);
        ctx.save();
        ctx.lineWidth = 2;
        if (exp[j]) {
          ctx.fillStyle = (mark === 'ok') ? COL.green : '#ffe680';
          ctx.shadowBlur = 10; ctx.shadowColor = (mark === 'ok') ? COL.green : COL.amber;
          ctx.beginPath(); ctx.arc(cx, dy, r, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.strokeStyle = (mark === 'ok') ? COL.green : (mark === 'fail' ? COL.red : COL.greenDim);
          ctx.beginPath(); ctx.arc(cx, dy, r, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.restore();
      }
      if (mark) label(ctx, mark === 'ok' ? '✓' : '✗', cx, 58, 9, mark === 'ok' ? COL.green : COL.red);
    }
  }

  // illustrated HOW TO PLAY — draws the real game pieces with tiny labels
  function drawHowTo(ctx, W, H, now) {
    ctx.clearRect(0, 0, W, H);
    var rows = 6, top = 18, rh = (H - top - 14) / rows, tx = 200, icx = 96;
    function cy(i) { return top + rh * (i + 0.5); }
    function cap(i, head, hcol, sub) {
      label(ctx, head, tx, cy(i) - 9, 11, hcol, 'left');
      label(ctx, sub, tx, cy(i) + 10, 9, COL.greenDim, 'left');
    }

    // 1) switches
    drawSwitch(ctx, { x: 150, y: cy(0), name: 'A', value: false }, false);
    cap(0, 'SWITCHES', COL.amber, 'click them to flip ON / OFF');

    // 2) lamp
    bulb(ctx, icx, cy(1), true, false);
    cap(1, 'THE LAMP', COL.cyan, 'your output — make it match the goal');

    // 3) wire
    wire(ctx, icx - 40, cy(2), icx + 40, cy(2), true, now, COL.cyan);
    port(ctx, icx - 40, cy(2), true, COL.amber);
    port(ctx, icx + 40, cy(2), true, COL.cyan);
    cap(2, 'WIRES', COL.green, 'click one ◉ port then another · glowing = 1, dim = 0');

    // 4) gate
    var gx = icx - 30, gy = cy(3) - 18;
    ctx.save(); ctx.shadowBlur = 8; ctx.shadowColor = COL.green;
    ctx.fillStyle = COL.panel; ctx.strokeStyle = COL.green; ctx.lineWidth = 2;
    ctx.fillRect(gx, gy, 60, 36); ctx.strokeRect(gx, gy, 60, 36); ctx.restore();
    label(ctx, 'AND', gx + 30, gy + 18, 11, COL.green);
    cap(3, 'GATES', COL.green, 'drag from the palette to transform signals');

    // 5) the goal strip (sample ○ ● ● ○)
    var pat = [false, true, true, false];
    for (var k = 0; k < 4; k++) {
      var dx = icx - 45 + k * 28;
      ctx.save();
      if (pat[k]) { ctx.fillStyle = '#ffe680'; ctx.shadowBlur = 8; ctx.shadowColor = COL.amber;
        ctx.beginPath(); ctx.arc(dx, cy(4), 7, 0, 6.29); ctx.fill(); }
      else { ctx.strokeStyle = COL.greenDim; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(dx, cy(4), 7, 0, 6.29); ctx.stroke(); }
      ctx.restore();
    }
    cap(4, 'THE GOAL', COL.amber, 'each box = one switch setting · ● lamp ON  ○ OFF');

    // 6) win
    for (var w = 0; w < 4; w++) label(ctx, '✓', icx - 42 + w * 28, cy(5), 12, COL.green);
    cap(5, 'WIN', COL.green, 'flip switches to visit every case — turn them all green');
  }

  function drawButton(ctx, r, text, color, hot, dim) {
    ctx.save();
    ctx.globalAlpha = dim ? 0.6 : 1;
    ctx.fillStyle = hot ? color : COL.panel;
    ctx.strokeStyle = color; ctx.lineWidth = 2;
    ctx.shadowBlur = hot ? 16 : 8; ctx.shadowColor = color;
    roundRect(ctx, r.x, r.y, r.w, r.h, 6); ctx.fill(); ctx.stroke();
    ctx.restore();
    label(ctx, text, r.x + r.w / 2, r.y + r.h / 2, 11, hot ? '#000' : color);
  }

  // a burning fuse along the bottom = time running out (reuses the wire spark look)
  function drawFuse(ctx, W, H, b, now) {
    if (typeof timeFrac !== 'function' || GAME.solvedShown) return;
    var frac = timeFrac();
    var x0 = b.x + 130, x1 = W - 20, y = H - 12;     // leave room for RESET on the left
    var tipX = x0 + (x1 - x0) * frac;
    var col = frac > 0.33 ? COL.green : (frac > 0.13 ? COL.amber : COL.red);
    ctx.save();
    // charred (spent) part
    ctx.strokeStyle = '#2a1d1d'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
    // lit (remaining) part, glowing
    ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.shadowBlur = 12; ctx.shadowColor = col;
    ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(tipX, y); ctx.stroke();
    // sparks racing toward the ember
    for (var d = 0; d < 6; d++) {
      var t = (((now / 360) + d / 6) % 1);
      var px = x0 + (tipX - x0) * t;
      ctx.beginPath(); ctx.arc(px, y, 1.6, 0, 6.29); ctx.fillStyle = '#fff'; ctx.fill();
    }
    // the burning ember at the tip
    var em = 5 + Math.sin(now / 70) * 1.5;
    ctx.beginPath(); ctx.arc(tipX, y, em, 0, 6.29);
    ctx.fillStyle = col; ctx.shadowBlur = 18; ctx.shadowColor = col; ctx.fill();
    ctx.fillStyle = '#fff'; ctx.shadowBlur = 8; ctx.beginPath(); ctx.arc(tipX, y, 2, 0, 6.29); ctx.fill();
    ctx.restore();
    label(ctx, 'TIME', x0 - 6, y, 7, COL.greenDim, 'right');
  }

  // on-board controls: RUN sits with the goal (top); RESET sits with the board.
  function drawControls(ctx, W, H, b) {
    GAME.runBtnRect = null; GAME.resetBtnRect = null;
    if (GAME.solvedShown) return;
    var inR = (typeof inRect === 'function') ? inRect : function () { return false; };

    // RUN — centered under THE GOAL strip
    var cx = b.x + b.w / 2;
    var failed = GAME.results && GAME.results.indexOf(false) >= 0;
    var runText = GAME.run ? 'TESTING…' : (failed ? '▶ RUN AGAIN' : '▶ RUN');
    var rr = { x: cx - 72, y: 70, w: 144, h: 32 };
    var rhot = !GAME.run && GAME.mode === 'idle' && inR(GAME.ptr, rr);
    drawButton(ctx, rr, runText, GAME.run ? COL.greenDim : COL.cyan, rhot, !!GAME.run);
    GAME.runBtnRect = rr;

    // RESET — bottom-left, part of the board
    var er = { x: b.x + 16, y: H - 44, w: 96, h: 28 };
    var ehot = GAME.mode === 'idle' && inR(GAME.ptr, er);
    drawButton(ctx, er, '⟲ RESET', COL.greenDim, ehot, false);
    GAME.resetBtnRect = er;
  }

  function draw(ctx, W, H, now) {
    var state = GAME.state, level = GAME.level;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = COL.bg; ctx.fillRect(0, 0, W, H);

    var b = boardRect(W, H);
    drawGrid(ctx, b);

    var ev = GAME.eval;

    // wires
    for (var i = 0; i < state.wires.length; i++) {
      var w = state.wires[i];
      var a = portPos(state, w.from, 'out');
      var z = portPos(state, w.to, 'in');
      wire(ctx, a.x, a.y, z.x, z.y, ev && ev.wireOn[w.id], now,
           ev && ev.wireOn[w.id] ? COL.cyan : COL.greenDim);
    }

    // wiring-in-progress preview (with snap-to-port magnetism)
    if (GAME.mode === 'wiring') {
      var src = portPos(state, GAME.wiring.from, 'out');
      var tx = GAME.ptr.x, ty = GAME.ptr.y, snapped = false;
      var snap = (typeof hitInputPort === 'function') ? hitInputPort(GAME.ptr.x, GAME.ptr.y) : null;
      if (snap) { var sp = portPos(state, snap, 'in'); tx = sp.x; ty = sp.y; snapped = true; }
      ctx.save();
      ctx.beginPath(); bezier(ctx, src.x, src.y, tx, ty);
      ctx.strokeStyle = snapped ? COL.cyan : COL.magenta; ctx.lineWidth = snapped ? 3 : 2;
      ctx.setLineDash([6, 6]); ctx.shadowBlur = 12; ctx.shadowColor = ctx.strokeStyle;
      ctx.stroke(); ctx.restore();
      if (snapped) pulseRing(ctx, tx, ty, COL.cyan, now, PORT_R);
    }

    drawPins(ctx, state, ev);
    for (var g = 0; g < state.gates.length; g++) {
      gateBox(ctx, state.gates[g], ev, GAME.hoverGate === state.gates[g]);
    }

    drawPalette(ctx, H, level);
    drawCaseStrip(ctx, W, H, state, GAME.verify);
    drawHints(ctx, W, H, now);
    drawFuse(ctx, W, H, b, now);
    drawControls(ctx, W, H, b);

    // ghost gate being dragged from palette
    if (GAME.mode === 'dragNew') {
      var dn = GAME.dragNew;
      ctx.save(); ctx.globalAlpha = 0.7;
      var gg = { type: dn.type, x: GAME.ptr.x - GW / 2, y: GAME.ptr.y - GH / 2 };
      gateBox(ctx, gg, null, true);
      ctx.restore();
    }
  }

  return { draw: draw, drawHowTo: drawHowTo };
})();
