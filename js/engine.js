// engine.js — circuit graph evaluation + truth-table verification.
var Engine = (function () {

  var GATE_LOGIC = {
    NOT:  function (v) { return !v[0]; },
    AND:  function (v) { return v[0] && v[1]; },
    OR:   function (v) { return v[0] || v[1]; },
    NAND: function (v) { return !(v[0] && v[1]); },
    NOR:  function (v) { return !(v[0] || v[1]); },
    XOR:  function (v) { return v[0] !== v[1]; },
    XNOR: function (v) { return v[0] === v[1]; }
  };

  function inputCount(type) { return type === 'NOT' ? 1 : 2; }

  // Find the wire feeding a given input-type port (node id + port index).
  function feedingWire(state, nodeId, portIndex) {
    for (var i = 0; i < state.wires.length; i++) {
      var w = state.wires[i];
      if (w.to.node === nodeId && w.to.port === portIndex) return w;
    }
    return null;
  }

  function nodeById(state, id) {
    for (var i = 0; i < state.inputs.length; i++) if (state.inputs[i].id === id) return { kind: 'input', node: state.inputs[i] };
    for (var j = 0; j < state.gates.length; j++) if (state.gates[j].id === id) return { kind: 'gate', node: state.gates[j] };
    for (var k = 0; k < state.outputs.length; k++) if (state.outputs[k].id === id) return { kind: 'output', node: state.outputs[k] };
    return null;
  }

  // Evaluate the whole circuit for a given set of input values (array aligned to state.inputs).
  // Returns { ok, values: {nodeId: bool}, wireOn: {wireId: bool} }
  function evalCircuit(state, inputValues) {
    var memo = {};
    var color = {}; // 0=unvisited,1=visiting,2=done
    var cycle = false;

    function valueOf(id) {
      if (memo.hasOwnProperty(id)) return memo[id];
      if (color[id] === 1) { cycle = true; return false; }
      color[id] = 1;

      var ref = nodeById(state, id);
      var result = false;
      if (ref && ref.kind === 'input') {
        var idx = state.inputs.indexOf(ref.node);
        result = !!inputValues[idx];
      } else if (ref && ref.kind === 'gate') {
        var n = inputCount(ref.node.type);
        var vals = [];
        for (var p = 0; p < n; p++) {
          var w = feedingWire(state, id, p);
          vals.push(w ? valueOf(w.from.node) : false);
        }
        result = GATE_LOGIC[ref.node.type](vals);
      } else if (ref && ref.kind === 'output') {
        var fw = feedingWire(state, id, 0);
        result = fw ? valueOf(fw.from.node) : false;
      }
      memo[id] = result;
      color[id] = 2;
      return result;
    }

    // resolve every node
    var i;
    for (i = 0; i < state.inputs.length; i++) valueOf(state.inputs[i].id);
    for (i = 0; i < state.gates.length; i++) valueOf(state.gates[i].id);
    for (i = 0; i < state.outputs.length; i++) valueOf(state.outputs[i].id);

    var wireOn = {};
    for (i = 0; i < state.wires.length; i++) {
      var wi = state.wires[i];
      wireOn[wi.id] = !!memo[wi.from.node];
    }

    return { ok: !cycle, values: memo, wireOn: wireOn };
  }

  // Verify against the level's target across ALL input combinations.
  // Returns { solved, valid, rows:[{in:[],expected:[],got:[],ok}], allConnected }
  function verify(state, level) {
    // all outputs must be wired (shared by both modes)
    var allWired = true;
    for (var ow = 0; ow < state.outputs.length; ow++)
      if (!feedingWire(state, state.outputs[ow].id, 0)) allWired = false;

    // LIVE mode (intro level): only the CURRENT switch setting is a "case"
    if (level.live) {
      var inV = state.inputs.map(function (p) { return !!p.value; });
      var vV = state.inputs.filter(function (p) { return !p.fixed; }).map(function (p) { return !!p.value; });
      var r = evalCircuit(state, inV);
      var exp = level.fn(vV);
      var gg = [], rok = true;
      for (var oz = 0; oz < state.outputs.length; oz++) {
        var gv = !!r.values[state.outputs[oz].id];
        gg.push(gv);
        if (gv !== !!exp[oz]) rok = false;
      }
      var liveSolved = rok && allWired && r.ok;
      return { solved: liveSolved, valid: r.ok, allConnected: allWired, live: true,
               rows: [{ in: vV, expected: exp, got: gg, ok: rok && allWired }] };
    }

    // cases enumerate ONLY the variable switches; fixed power sources stay constant
    var vars = [];
    for (var vi = 0; vi < state.inputs.length; vi++) if (!state.inputs[vi].fixed) vars.push(vi);
    var k = vars.length;
    var rows = [];
    var solved = true;
    var valid = true;

    // all outputs must be wired
    var allConnected = true;
    for (var o = 0; o < state.outputs.length; o++) {
      if (!feedingWire(state, state.outputs[o].id, 0)) allConnected = false;
    }

    for (var combo = 0; combo < (1 << k); combo++) {
      // start from each input's fixed/current value, then set the variable bits
      var inVals = state.inputs.map(function (p) { return !!p.value; });
      var varVals = [];
      for (var b = 0; b < k; b++) {
        var bit = !!((combo >> (k - 1 - b)) & 1);
        inVals[vars[b]] = bit;
        varVals.push(bit);
      }
      var res = evalCircuit(state, inVals);
      if (!res.ok) { valid = false; solved = false; }
      var expected = level.fn(varVals);
      var got = [];
      var rowOk = true;
      for (var oo = 0; oo < state.outputs.length; oo++) {
        var g = !!res.values[state.outputs[oo].id];
        got.push(g);
        if (g !== !!expected[oo]) rowOk = false;
      }
      if (!rowOk) solved = false;
      // a case only counts as "solved/green" once the lamp is actually wired —
      // otherwise an unconnected (off) lamp would pre-satisfy every want-OFF case
      rows.push({ in: varVals, expected: expected, got: got, ok: rowOk && allConnected });
    }
    if (!allConnected) solved = false;
    return { solved: solved && valid, valid: valid, rows: rows, allConnected: allConnected };
  }

  // Build the target truth table (independent of player's circuit) for display.
  function targetTable(level) {
    var n = level.inputs.length;
    var rows = [];
    for (var combo = 0; combo < (1 << n); combo++) {
      var inVals = [];
      for (var b = 0; b < n; b++) inVals.push(!!((combo >> (n - 1 - b)) & 1));
      rows.push({ in: inVals, out: level.fn(inVals) });
    }
    return rows;
  }

  return {
    inputCount: inputCount,
    feedingWire: feedingWire,
    evalCircuit: evalCircuit,
    verify: verify,
    targetTable: targetTable,
    GATE_LOGIC: GATE_LOGIC
  };
})();
