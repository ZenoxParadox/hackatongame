// Proves every level is completable with ONLY its allowed gates.
// Computes the closure of all signals reachable from the inputs under the
// allowed ops (as truth-table bitmasks), then checks each target output is in it.
const fs = require('fs');
eval(fs.readFileSync('js/levels.js', 'utf8'));

const UNARY = { NOT: (a, full) => (~a) & full };
const BIN = {
  AND: (a, b) => a & b,
  OR:  (a, b) => a | b,
  XOR: (a, b) => a ^ b,
  NAND:(a, b, full) => (~(a & b)) & full,
  NOR: (a, b, full) => (~(a | b)) & full,
  XNOR:(a, b, full) => (~(a ^ b)) & full,
};

function solvable(level) {
  const n = level.inputs.length;
  const rows = 1 << n;
  const full = (1 << rows) - 1;
  // value of switch i across all rows -> bitmask
  const inputMask = [];
  for (let i = 0; i < n; i++) {
    let m = 0;
    for (let r = 0; r < rows; r++) {
      const bit = (r >> (n - 1 - i)) & 1;       // same row order as Engine.verify
      if (bit) m |= (1 << r);
    }
    inputMask.push(m);
  }
  // target output masks
  const outs = level.outputs.length;
  const target = [];
  for (let o = 0; o < outs; o++) target.push(0);
  for (let r = 0; r < rows; r++) {
    const varVals = [];
    for (let b = 0; b < n; b++) varVals.push(!!((r >> (n - 1 - b)) & 1));
    const exp = level.fn(varVals);
    for (let o = 0; o < outs; o++) if (exp[o]) target[o] |= (1 << r);
  }
  // closure under allowed gates
  const reach = new Set(inputMask);
  const gates = level.gates || [];
  let grew = true;
  while (grew) {
    grew = false;
    const cur = Array.from(reach);
    for (const g of gates) {
      if (UNARY[g]) for (const a of cur) { const v = UNARY[g](a, full); if (!reach.has(v)) { reach.add(v); grew = true; } }
      if (BIN[g])   for (const a of cur) for (const b of cur) { const v = BIN[g](a, b, full); if (!reach.has(v)) { reach.add(v); grew = true; } }
    }
  }
  const missing = [];
  for (let o = 0; o < outs; o++) if (!reach.has(target[o])) missing.push(level.outputs[o]);
  return { ok: missing.length === 0, missing, reachCount: reach.size };
}

let pass = 0, fail = 0;
console.log('Level solvability (allowed gates only):\n');
for (const lv of LEVELS) {
  const r = solvable(lv);
  const gates = lv.gates.length ? lv.gates.join('/') : '(wire only)';
  if (r.ok) { pass++; console.log(`  ✓ ${lv.name.padEnd(12)} [${gates}]  solvable`); }
  else { fail++; console.log(`  ✗ ${lv.name.padEnd(12)} [${gates}]  IMPOSSIBLE — can't build: ${r.missing.join(', ')}`); }
}
console.log(`\n${pass}/${LEVELS.length} levels solvable, ${fail} impossible`);
process.exit(fail ? 1 : 0);
